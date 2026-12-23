// 背景收斂：把房間的牆、護欄、殼邊壓暗，拿掉牆腳的黃黑斜紋，讓設備從背景跳出來；再替設備加貼地的接觸陰影。
// 目前只有關卡定義寫了 quietBackdrop: true 的關卡會用（先在 2-3 試）。只改房間結構（030）和外殼（023）的材質，設備不動。
import * as THREE from 'three';

// 材質名稱 → 顏色要乘多少（線性空間）；'plain' 是拿掉貼圖花紋，換成石墨色
const WALL = { 'shell-ivory': [0.12, 0.15, 0.18], 'shell-paint': [0.5, 0.54, 0.58], 'shell-red': [0.16, 0.16, 0.16], 'shell-yellow': 'plain' };
const TRIM = { 'shell-ivory': [0.2, 0.24, 0.28], 'shell-red': [0.2, 0.2, 0.2], 'shell-copper': [0.12, 0.12, 0.12], 'shell-yellow': 'plain' };
const PLAIN = '#2b333c';
// 維修溝邊（trench-edge-1m）、樓板開口、艙口是真的危險邊緣，不在表裡，斜紋保留
const RULES = {
  'room-structure': {
    'back-wall-1m': WALL, 'back-wall-header-1m': WALL, 'window-sill-1m': WALL, 'window-head-1m': WALL, 'window-mullion': WALL,
    'rail-1m': TRIM, 'rail-post-end': TRIM,
  },
  'station-shell': { 'side-wall': WALL, 'side-wall-door': WALL, 'hull-end': WALL, 'hull-edge': TRIM },
};

let quiet = false;
export const isQuiet = () => quiet;
export function setQuiet(on) {
  quiet = !!on;
}

const originals = new WeakMap(); // 網格 → 原本的材質
const muted = new WeakMap(); // 原本的材質 → { 規則 → 壓暗的材質 }

function mute(m, rules) {
  const rule = rules[m.name];
  if (!rule) return m;
  if (!muted.has(m)) muted.set(m, new Map());
  const made = muted.get(m);
  if (!made.has(rule)) {
    const c = m.clone();
    if (rule === 'plain') {
      c.map = null;
      c.color.set(PLAIN);
    } else c.color.multiply(new THREE.Color(...rule));
    made.set(rule, c);
  }
  return made.get(rule);
}

/** 依目前的設定換掉（或換回）模型母檔的材質。要在蓋房間、外殼之前呼叫；重複呼叫沒關係。 */
export function applyBackdrop(assets) {
  for (const [name, nodes] of Object.entries(RULES)) {
    if (assets[name]?.source !== 'glb') continue;
    for (const [nodeName, rules] of Object.entries(nodes)) {
      assets[name].root.getObjectByName(nodeName)?.traverse((o) => {
        if (!o.isMesh) return;
        if (!originals.has(o)) originals.set(o, o.material);
        const base = originals.get(o);
        if (!quiet) o.material = base;
        else o.material = Array.isArray(base) ? base.map((m) => mute(m, rules)) : mute(base, rules);
      });
    }
  }
}

// ---------- 接觸陰影 ----------
const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/**
 * 貼在地上的一塊柔邊暗影：底面 halfX × halfZ 的範圍最暗，往外 soft 公尺淡掉。
 * 直接用著色器算到長方形邊緣的距離，不用貼圖，也不用多畫一次場景。
 */
export function contactShadow({ x = 0, z = 0, halfX, halfZ, round = 0.05, soft = 0.35, strength = 0.6, y = 0.006 }) {
  const w = halfX + soft, d = halfZ + soft;
  const m = new THREE.Mesh(shadowGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -14,
    uniforms: { size: { value: new THREE.Vector2(w, d) }, half_: { value: new THREE.Vector2(halfX, halfZ) }, p: { value: new THREE.Vector3(round, soft, strength) } },
    vertexShader: 'uniform vec2 size; varying vec2 q; void main() { q = position.xz * 2.0 * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec2 half_; uniform vec3 p; varying vec2 q;
      void main() {
        vec2 e = abs(q) - half_ + p.x;
        float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - p.x;
        float k = 1.0 - clamp(d / p.y, 0.0, 1.0);
        gl_FragColor = vec4(0.0, 0.0, 0.0, p.z * k * k);
      }`,
  }));
  m.scale.set(w * 2, 1, d * 2);
  m.position.set(x, y, z);
  m.raycast = () => {};
  m.name = 'contact-shadow';
  return m;
}
