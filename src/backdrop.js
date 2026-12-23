// 背景收斂：把房間的牆、護欄、殼邊壓暗，拿掉牆腳的黃黑斜紋，讓設備從背景跳出來；再替設備加貼地的接觸陰影。
// 只改房間結構（030）、外殼（023）、外壁甲板（027）、步橋和艙頂（031）、環境套件（010）的材質，設備不動。
import * as THREE from 'three';

// 材質名稱 → 顏色要乘多少（線性空間）；'plain' 是拿掉貼圖花紋，換成石墨色
const WALL = { 'shell-ivory': [0.12, 0.15, 0.18], 'shell-paint': [0.5, 0.54, 0.58], 'shell-red': [0.16, 0.16, 0.16], 'shell-yellow': 'plain' };
const TRIM = { 'shell-ivory': [0.2, 0.24, 0.28], 'shell-red': [0.2, 0.2, 0.2], 'shell-copper': [0.12, 0.12, 0.12], 'shell-yellow': 'plain' };
// 真的危險邊緣旁邊的外殼：顏色壓暗，黃黑斜紋留著
const EDGE = { ...TRIM, 'shell-yellow': null };
// 環境套件（010）：全是裝飾，壓到和牆差不多，不和可操作的設備搶。模型還是舊配色，倍率是照舊色算到目標色；
// 之後照回饋改成 shell-* 材質時，自動改用 WALL、TRIM 的倍率
const KIT = {
  ...TRIM, graphite: [0.32, 0.37, 0.47], 'teal-enamel': [0.65, 0.4, 0.43], 'bare-steel': [0.24, 0.24, 0.27], 'bare-copper': [0.13, 0.22, 0.4],
  'bare-brass': [0.15, 0.18, 0.4], 'oxide-red-paint': [0.5, 0.6, 0.7], 'engineering-yellow': [0.17, 0.18, 0.35], 'ivory-ceramic': [0.44, 0.49, 0.58], 'weathered-wood': [0.32, 0.36, 0.42],
};
const KIT_CRATE = { ...KIT, 'teal-enamel': [0.83, 0.51, 0.58], graphite: [1.28, 1.35, 1.42] }; // 地上的箱子、油桶：藍灰，比牆亮一點
const PLAIN = '#2b333c';
// 維修溝邊（trench-edge-1m）不在表裡、樓板開口（deck-slab-*）用 EDGE：是真的危險邊緣，斜紋保留
const RULES = {
  'room-structure': {
    'back-wall-1m': WALL, 'back-wall-header-1m': WALL, 'window-sill-1m': WALL, 'window-head-1m': WALL, 'window-mullion': WALL,
    'rail-1m': TRIM, 'rail-post-end': TRIM,
  },
  'station-shell': { 'side-wall': WALL, 'side-wall-door': WALL, 'hull-end': WALL, 'hull-edge': TRIM, 'hull-edge-roof': TRIM, 'deck-slab-lift': EDGE },
  'outer-deck': { 'airlock-hut': WALL, 'equipment-wall': TRIM, 'deck-rail': TRIM },
  'catwalk-roof': { 'roof-radiator': TRIM, 'catwalk-bridge': TRIM, 'bridge-head': TRIM },
  // 小節點寫前面：先處理過的就不再套外層的規則
  'env-kit': {
    'large-shell': KIT_CRATE, 'large-lid': KIT_CRATE, 'small-shell': KIT_CRATE, 'small-lid': KIT_CRATE, 'drum-steel': KIT_CRATE,
    ...Object.fromEntries(['pipe-run-1m', 'pipe-elbow-down', 'pipe-riser-1m', 'pipe-floor-flange', 'cable-tray-1m', 'breaker-box', 'gauge-panel', 'vent-grille', 'wall-lamp', 'warning-sign',
      'crate-large', 'crate-small', 'wood-crate', 'barrel', 'toolbox', 'cable-coil', 'work-lamp', 'floor-grate'].map((n) => [n, KIT])),
  },
};

// 開發時網址加 ?look=off 可以看收斂之前的樣子（對照用）；打包後一律收斂
const OFF = !!import.meta.env?.DEV && new URL(location.href).searchParams.get('look') === 'off';

/** 模型載好後呼叫一次：把這個模型裡屬於背景的節點換成壓暗的材質（母檔直接改，之後複製出去的都一樣）。 */
export function quietAsset(name, asset) {
  if (OFF || asset.source !== 'glb') return asset;
  const made = new Map(); // `${原材質}:${規則}` → 壓暗的材質
  const done = new Set();
  const mute = (m, rules) => {
    if (done.has(m)) return m;
    const rule = rules[m.name];
    if (!rule) return m;
    const key = `${m.uuid}:${rule}`;
    if (!made.has(key)) {
      const c = m.clone();
      if (rule === 'plain') {
        c.map = null;
        c.color.set(PLAIN);
      } else c.color.multiply(new THREE.Color(...rule));
      made.set(key, c);
      done.add(c);
    }
    return made.get(key);
  };
  for (const [nodeName, rules] of Object.entries(RULES[name] ?? {})) {
    asset.root.getObjectByName(nodeName)?.traverse((o) => {
      if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map((m) => mute(m, rules)) : mute(o.material, rules);
    });
  }
  return asset;
}
/** 程式畫的背景零件用的顏色：平常用 quiet，對照時用原色。 */
export const backdropColor = (original, quiet) => (OFF ? original : quiet);

// ---------- 接觸陰影 ----------
const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/**
 * 貼在地上的一塊柔邊暗影：底面 halfX × halfZ 的範圍最暗，往外 soft 公尺淡掉。
 * 尺寸可以直接給 layout.js 的設備（half、halfW／halfD 或 halfX／halfZ）。gaps：地板的洞 { x0, x1, z0, z1 }（最多兩個），不畫在洞上。
 * 直接用著色器算到長方形邊緣的距離，不用貼圖，也不用多畫一次場景。
 */
export function contactShadow({ x = 0, z = 0, half, halfW = half, halfD = half, halfX = halfW, halfZ = halfD, round = 0.05, soft = 0.35, strength = 0.6, gaps = [] }) {
  if (OFF) return new THREE.Object3D();
  const w = halfX + soft, d = halfZ + soft;
  const m = new THREE.Mesh(shadowGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -14,
    uniforms: {
      gaps: { value: [0, 1].map((i) => (gaps[i] ? new THREE.Vector4(gaps[i].x0 - x, gaps[i].x1 - x, gaps[i].z0 - z, gaps[i].z1 - z) : new THREE.Vector4())) },
      size: { value: new THREE.Vector2(w, d) }, half_: { value: new THREE.Vector2(halfX, halfZ) }, p: { value: new THREE.Vector3(round, soft, strength) }, fade: { value: 1 },
    },
    vertexShader: 'uniform vec2 size; varying vec2 q; void main() { q = position.xz * 2.0 * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec2 half_; uniform vec3 p; uniform float fade; uniform vec4 gaps[2]; varying vec2 q;
      void main() {
        for (int i = 0; i < 2; i++) if (q.x > gaps[i].x && q.x < gaps[i].y && q.y > gaps[i].z && q.y < gaps[i].w) discard;
        vec2 e = abs(q) - half_ + p.x;
        float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - p.x;
        float k = 1.0 - clamp(d / p.y, 0.0, 1.0);
        gl_FragColor = vec4(0.0, 0.0, 0.0, p.z * k * k * fade);
      }`,
  }));
  m.scale.set(w * 2, 1, d * 2);
  m.position.set(x, 0.006, z);
  m.raycast = () => {};
  // 換層淡入時站體程式改的是材質的 opacity（stationScene fadeAbove），帶進著色器
  m.onBeforeRender = (r, sc, cam, geo, own) => {
    own.uniforms.fade.value = own.opacity;
    own.uniformsNeedUpdate = true;
  };
  m.name = 'contact-shadow';
  return m;
}
