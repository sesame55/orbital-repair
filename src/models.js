// 模型載入：先找 Codex 交付的 .glb，找不到或缺節點時改用同名節點的占位模型。
// 節點名稱與原點規則見 docs/handoff/specs/。
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export const MODEL_NODES = {
  'control-box': ['lid', 'socket-left', 'socket-right', 'coil-left', 'coil-right', 'lamp-left', 'lamp-right'],
  'lift-platform': ['platform-deck', 'edge-light-front', 'edge-light-back', 'coil-pad-left', 'coil-pad-right'],
  'robot-y07': [
    'chassis', 'track-left', 'track-right', 'shell', 'head',
    'eye-left', 'eye-right', 'arm-left', 'arm-right', 'antenna-lamp',
    'arm-left-extend', 'arm-right-extend', 'gripper-left', 'gripper-right',
    'arm-left-stage-1', 'arm-left-stage-2', 'arm-left-stage-3',
    'arm-right-stage-1', 'arm-right-stage-2', 'arm-right-stage-3',
  ],
  'parts-cart': ['slot-spare', 'slot-removed', 'tray-lamp-spare', 'tray-lamp-removed'],
  'exit-door': ['door-frame', 'door-left', 'door-right', 'door-lamp'],
  'test-console': ['console-button', 'console-lamp'],
  'power-cabinet': ['bay-fuse', 'bay-relay', 'tp-1', 'tp-2', 'tp-3'],
  'platform-gate': ['gate-left', 'gate-right', 'gate-lamp', 'motor-box', 'motor-connector', 'tp-4'],
  'parts-modules': ['fuse-module', 'relay-module'],
  'guide-rail-lift': ['lift-carriage', 'lift-deck', 'seat-1', 'seat-2', 'seat-3', 'seat-4', 'lift-lamp'],
  'bearing-parts': ['bearing-unit', 'retaining-ring', 'bearing-cover'],
  'battery-switch-box': ['bay-battery', 'selector-knob', 'lamp-gate', 'lamp-platform', 'charge-1', 'charge-2'],
  'backup-battery': ['backup-battery'],
  'freight-lift': ['lift-deck', 'slot-L3', 'slot-L2', 'slot-L1', 'slot-R1', 'slot-R2', 'slot-R3', 'gauge-left', 'gauge-right', 'lift-lamp'],
  'cargo-crates': ['cargo-crate', 'counterweight'],
  conveyor: ['belt-surface', 'drive-roller', 'idler-roller', 'adjuster-front', 'adjuster-back', 'belt-lamp'],
  'sorting-arm': ['arm-base', 'arm-shoulder', 'arm-elbow', 'arm-gripper', 'arm-lamp', 'motor-1', 'motor-2', 'motor-3', 'cover-1', 'cover-2', 'cover-3', 'plug-1', 'plug-2', 'plug-3'],
  'sort-station': ['sort-bin', 'bin-stripe', 'pickup-pad', 'zero-panel', 'zero-dial', 'zero-lamp'],
  'battery-cooler': ['cooler-cabinet', 'cooler-display', 'condenser-unit', 'service-panel', 'fin-1', 'fin-2', 'fin-3', 'dust-1', 'dust-2', 'dust-3', 'fan-a', 'fan-b', 'blade-a', 'blade-b'],
  'relay-antenna': ['antenna', 'antenna-yaw', 'antenna-pitch', 'feed-lamp', 'shutter-post', 'shutter-plate', 'antenna-console', 'az-crank', 'el-crank', 'lock-button', 'signal-meter'],
  'airlock-line': ['air-tank', 'pipe-straight', 'pipe-valve', 'valve-handle', 'valve-lamp', 'pipe-flange', 'seal-ring', 'port-lamp', 'airlock-door', 'door-left', 'door-right', 'door-lamp', 'door-panel', 'door-button', 'pressure-gauge'],
  'sun-tracker': ['tracker-gearbox', 'shaft-a1', 'shaft-a2', 'shaft-b1', 'shaft-b2', 'gearbox-lamp', 'gear-rack', 'rack-hook-1', 'rack-hook-2', 'rack-hook-3', 'rack-hook-4', 'rack-hook-5', 'rack-hook-6', 'rack-hook-7', 'solar-panel', 'panel-yaw', 'panel-lamp', 'gear-12', 'gear-15', 'gear-20', 'gear-24', 'gear-30', 'gear-36', 'gear-40', 'gear-45', 'gear-48', 'gear-15-worn', 'gear-45-worn'],
  'wall-harness': ['harness-source', 'harness-cable', 'junction-box', 'box-lid', 'box-lamp', 'connector-a', 'connector-b', 'lamp-panel', 'panel-switch', 'panel-lamp', 'wall-lamp', 'wall-lamp-light'],
  'rotor-sync': ['rotor-frame', 'rotor-w', 'rotor-e', 'chalk-w', 'chalk-e', 'clutch-w', 'clutch-e', 'wheel-w', 'wheel-e', 'sleeve-w', 'sleeve-e', 'phase-meter', 'meter-needle', 'meter-lamp', 'sync-console', 'trial-button', 'trial-lamp', 'couple-lever', 'lever-arm', 'lever-lamp'],
  'clutch-pack': ['clutch-housing', 'pack-shaft', 'pack-lamp', 'layer-1', 'layer-2', 'layer-3', 'layer-4', 'layer-5', 'parts-rack', 'rack-hook-1', 'rack-hook-2', 'rack-hook-3', 'rack-hook-4', 'rack-hook-5', 'rack-hook-6', 'rack-hook-7', 'rack-hook-8', 'scrap-bin', 'bin-drop', 'clutch-cover', 'pressure-plate', 'friction-disc', 'steel-plate'],
  'station-shell': ['side-wall', 'side-wall-door', 'door-a', 'door-b', 'door-lamp', 'hull-end', 'hull-edge', 'hull-edge-roof'],
  'outer-deck': ['airlock-hut', 'hut-lamp', 'deck-rail', 'deck-lamp-post', 'post-lamp', 'deck-mast'],
  'room-structure': ['back-wall-1m', 'back-wall-header-1m', 'window-sill-1m', 'window-head-1m', 'window-mullion', 'floor-tile', 'floor-slab-1m', 'trench-wall-1m', 'trench-edge-1m', 'trench-light', 'trench-floor-1m', 'trench-guide', 'rail-1m', 'rail-post-end', 'track-6m', 'maglev-car', 'car-windows', 'car-headlight'],
  'env-kit': ['pipe-run-1m', 'pipe-elbow-down', 'pipe-riser-1m', 'pipe-floor-flange', 'cable-tray-1m', 'breaker-box', 'gauge-panel', 'vent-grille', 'wall-lamp', 'warning-sign', 'crate-large', 'crate-small', 'wood-crate', 'barrel', 'toolbox', 'cable-coil', 'work-lamp', 'floor-grate'],
  'catwalk-roof': ['catwalk-bridge', 'bridge-lamp', 'bridge-head', 'head-sign', 'head-lamp', 'roof-radiator', 'signal-mast', 'mast-beacon'],
  'station-backdrops': ['generator', 'generator-rotor', 'generator-lamp', 'charge-pad', 'pad-lamp', 'charger-kiosk', 'charger-screen', 'service-door', 'service-door-lamp', 'battery-cabinet', 'cabinet-lamp'],
};

const PLACEHOLDERS = {
  'control-box': controlBoxPlaceholder,
  'lift-platform': platformPlaceholder,
  'robot-y07': robotPlaceholder,
  'parts-cart': partsCartPlaceholder,
  'exit-door': exitDoorPlaceholder,
  'test-console': testConsolePlaceholder,
  'power-cabinet': powerCabinetPlaceholder,
  'platform-gate': platformGatePlaceholder,
  'parts-modules': partsModulesPlaceholder,
  'guide-rail-lift': guideRailLiftPlaceholder,
  'bearing-parts': bearingPartsPlaceholder,
  'battery-switch-box': batterySwitchBoxPlaceholder,
  'backup-battery': backupBatteryPlaceholder,
  'freight-lift': freightLiftPlaceholder,
  'cargo-crates': cargoCratesPlaceholder,
  conveyor: conveyorPlaceholder,
  'sorting-arm': sortingArmPlaceholder,
  'sort-station': sortStationPlaceholder,
  'battery-cooler': batteryCoolerPlaceholder,
  'relay-antenna': relayAntennaPlaceholder,
  'airlock-line': airlockLinePlaceholder,
  'sun-tracker': sunTrackerPlaceholder,
  'wall-harness': wallHarnessPlaceholder,
  'rotor-sync': rotorSyncPlaceholder,
  'clutch-pack': clutchPackPlaceholder,
  'station-backdrops': stationBackdropsPlaceholder,
  'station-shell': () => new THREE.Group(), // 沒有外殼模型時，房間保留程式畫的低側牆
  'outer-deck': () => new THREE.Group(), // 沒有外壁甲板模型時，外壁房間保留原本的後牆
  'room-structure': () => new THREE.Group(), // 沒有房間結構模型時，房間用程式畫的（src/room.js）
  'env-kit': () => new THREE.Group(), // 沒有環境套件時，管線、牆燈、貨箱、格柵用程式畫的（src/room.js）
  'catwalk-roof': () => new THREE.Group(), // 沒有步橋模型時，步橋、門架、散熱鰭片、桅杆用程式畫的
};

const loader = new GLTFLoader();
// 模型可能用 meshopt 壓縮過形狀資料；貼圖的 WebP 由 GLTFLoader 直接支援
loader.setMeshoptDecoder(MeshoptDecoder);

/** 回傳 { root, source }；source 是 'glb' 或 'placeholder'。 */
export async function loadModel(name) {
  const url = `${import.meta.env.BASE_URL}models/${name}.glb`;
  try {
    const gltf = await loader.loadAsync(url);
    const missing = MODEL_NODES[name].filter((n) => !gltf.scene.getObjectByName(n));
    if (missing.length) {
      console.warn(`[模型] ${name}.glb 缺少節點：${missing.join(', ')}，改用占位模型。`);
    } else {
      console.info(`[模型] 已載入 ${name}.glb`);
      gltf.scene.traverse((o) => {
        if (o.isMesh) o.castShadow = o.receiveShadow = true;
      });
      layerBySize(gltf.scene);
      return { root: gltf.scene, source: 'glb', animations: gltf.animations };
    }
  } catch {
    console.info(`[模型] 找不到 ${name}.glb，使用占位模型。`);
  }
  return { root: PLACEHOLDERS[name](), source: 'placeholder', animations: [] };
}

/**
 * Codex 的硬表面模型常把細節（孔、色條、鎖、斜紋、管座）貼在面板上的同一個平面（相距 0 到 1 mm），
 * 鏡頭一動就互相閃爍（z-fighting）。依零件大小分層：越小的零件深度往前推一點，固定畫在它貼著的面板上面。
 * 推的量很小（約 1 mm 上下），只影響幾乎貼在一起的面。材質依層級各複製一份，同一層的零件仍共用。
 */
const sizeBox = new THREE.Box3();
const sizeVec = new THREE.Vector3();
export function layerBySize(root) {
  root.updateMatrixWorld(true);
  const copies = new Map();
  const layered = (m, level) => {
    const key = `${m.uuid}:${level}`;
    if (!copies.has(key)) {
      const c = m.clone();
      c.polygonOffset = true;
      c.polygonOffsetFactor = -0.1 * level;
      c.polygonOffsetUnits = -level;
      copies.set(key, c);
    }
    return copies.get(key);
  };
  root.traverse((o) => {
    if (!o.isMesh) return;
    const d = sizeBox.setFromObject(o).getSize(sizeVec).length();
    // 4 m 以上是第 0 層，每小一半多兩層，最多 12 層（約 6 cm 以下）
    const level = Math.max(0, Math.min(12, Math.round(-Math.log2(Math.max(d, 1e-3) / 4) * 2)));
    if (!level) return;
    o.material = Array.isArray(o.material) ? o.material.map((m) => layered(m, level)) : layered(o.material, level);
  });
}

/** 讓節點擁有自己的材質副本，改顏色時不會影響共用同一材質的其他部件。 */
export function ownMaterials(node) {
  node.traverse((o) => {
    if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
  });
}

/** 對節點底下所有材質設定發光色。 */
export function setEmissive(node, color, intensity = 1) {
  node.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [o.material].flat()) {
      if (!m.emissive) continue;
      m.emissive.set(color);
      m.emissiveIntensity = intensity;
    }
  });
}

/** 狀態燈整體亮度：intensity 1 實際發光 LIGHT_GAIN（不經過色調映射，太亮會刺眼、泛光太大）。 */
export const LIGHT_GAIN = 0.65;

/** 狀態燈：底色壓暗、只靠發光，且不經過色調映射，琥珀和青色才不會被洗成米白。 */
export function setLight(node, color, intensity = 1) {
  node.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [o.material].flat()) {
      if (m.toneMapped) {
        m.toneMapped = false;
        m.needsUpdate = true;
      }
      m.color?.set('#000000');
      m.emissive?.set(color);
      if (m.emissive) m.emissiveIntensity = intensity * LIGHT_GAIN;
    }
  });
}

// ---------- 占位模型 ----------

export const mat = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.15, ...opts });

export function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** 看不見但點得到的方塊：把一小區（例如螺絲和它的固定座）整塊當成同一個點擊目標。 */
export function pickBox(w, h, d, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
  );
  m.position.set(x, y, z);
  m.name = 'pick-box';
  return m;
}

/** 看不見但點得到的平面（例如打開的閘門開口），讓滑鼠點那一塊也算點到它的父物件。 */
export function pickPlane(w, h, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false, side: THREE.DoubleSide }),
  );
  m.position.set(x, y, z);
  m.name = 'pick-plane';
  return m;
}

function named(name, ...children) {
  const g = new THREE.Group();
  g.name = name;
  if (children.length) g.add(...children);
  return g;
}

const C = {
  graphite: '#263c4c', teal: '#3b7f88', cream: '#d9d4ba', amber: '#ffb84d',
  yellow: '#efae48', dark: '#10212e', copper: '#b8733a',
};

function coilMesh() {
  // 原點在插入端（後端），沿 +Z 延伸 0.55 m。
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.5, 24).rotateX(Math.PI / 2),
    mat(C.copper, { metalness: 0.8, roughness: 0.35 }),
  );
  body.position.z = 0.28;
  const capMat = mat('#2a3640', { metalness: 0.5 });
  const capBack = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 24).rotateX(Math.PI / 2), capMat);
  capBack.position.z = 0.025;
  const capFront = capBack.clone();
  capFront.position.z = 0.53;
  const handle = box(0.24, 0.05, 0.06, capMat, 0, 0, 0.58);
  for (const m of [body, capBack, capFront]) m.castShadow = m.receiveShadow = true;
  g.add(body, capBack, capFront, handle);
  return g;
}

export function controlBoxPlaceholder() {
  const root = new THREE.Group();
  root.name = 'control-box';
  const body = mat(C.teal), base = mat(C.graphite), side = mat(C.cream);
  root.add(
    box(2.2, 0.2, 1.0, base, 0, 0.1, 0),
    box(2.2, 0.9, 0.12, body, 0, 0.65, -0.44), // 背板
    box(0.14, 0.95, 1.0, side, -1.03, 0.675, 0), // 側板
    box(0.14, 0.95, 1.0, side, 1.03, 0.675, 0),
    box(0.08, 0.6, 0.45, body, 0, 0.5, -0.17), // 中隔板（只到插槽口，線圈抽出後不會撞到）
    box(2.2, 0.17, 0.12, body, 0, 1.065, 0.44), // 前飾條，狀態燈在這裡
  );
  for (const [sx, name] of [[-0.5, 'left'], [0.5, 'right']]) {
    const sock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.32, 24, 1, true).rotateX(Math.PI / 2),
      mat('#1c2a33', { side: THREE.DoubleSide, metalness: 0.5 }),
    );
    sock.position.set(0, 0, -0.22);
    const socket = named(`socket-${name}`, sock);
    socket.position.set(sx, 0.62, 0);
    const coil = named(`coil-${name}`, coilMesh());
    coil.position.set(sx, 0.62, -0.38);
    const lamp = named(
      `lamp-${name}`,
      box(0.36, 0.09, 0.04, mat('#555', { emissive: '#000', roughness: 0.3 })),
    );
    lamp.position.set(sx, 1.065, 0.51);
    root.add(socket, coil, lamp);
  }
  // 上蓋：原點在後緣鉸鏈線，往 +Z 延伸。
  const lid = named('lid', box(2.24, 0.1, 1.04, mat(C.teal), 0, 0.05, 0.52), box(0.5, 0.03, 0.2, mat(C.amber), 0, 0.11, 0.8));
  lid.position.set(0, 1.15, -0.52);
  root.add(lid);
  return root;
}

export function platformPlaceholder() {
  const root = new THREE.Group();
  root.name = 'lift-platform';
  const deck = named(
    'platform-deck',
    box(2.4, 0.2, 1.5, mat(C.teal), 0, -0.1, 0),
  );
  for (let i = 0; i < 4; i++) deck.add(box(0.55, 0.02, 1.3, mat('#617585'), -0.9 + i * 0.6, 0.0, 0));
  const front = named('edge-light-front', box(2.4, 0.06, 0.07, mat(C.amber, { emissive: C.amber })));
  front.position.set(0, -0.02, 0.73);
  const back = named('edge-light-back', box(2.4, 0.06, 0.07, mat(C.amber, { emissive: C.amber })));
  back.position.set(0, -0.02, -0.73);
  deck.add(front, back);
  for (const [x, name] of [[-0.8, 'left'], [0.8, 'right']]) {
    const pad = named(`coil-pad-${name}`, box(0.6, 0.08, 1.1, mat('#1d3340', { emissive: '#000' })));
    pad.position.set(x, -0.24, 0);
    deck.add(pad);
  }
  root.add(deck);
  return root;
}

export function robotPlaceholder() {
  const root = new THREE.Group();
  root.name = 'robot-y07';
  const dark = mat('#172733'), shell = mat(C.yellow, { name: 'shell-mat' });
  const chassis = named('chassis', box(0.54, 0.28, 0.63, mat('#c98a34'), 0, 0.35, 0));
  const tl = named('track-left', box(0.2, 0.28, 0.83, dark, 0, 0.14, 0));
  tl.position.x = -0.31;
  const tr = named('track-right', box(0.2, 0.28, 0.83, dark, 0, 0.14, 0));
  tr.position.x = 0.31;
  const shellNode = named('shell', box(0.62, 0.42, 0.52, shell, 0, 0.82, 0.04));
  const head = named('head', box(0.5, 0.28, 0.05, mat(C.dark), 0, 0, 0.32));
  head.position.set(0, 0.86, 0);
  const eyeL = named('eye-left', box(0.07, 0.12, 0.03, mat('#62f3eb', { emissive: '#62f3eb' })));
  eyeL.position.set(-0.11, 0.0, 0.35);
  const eyeR = named('eye-right', box(0.07, 0.12, 0.03, mat('#62f3eb', { emissive: '#62f3eb' })));
  eyeR.position.set(0.11, 0.0, 0.35);
  head.add(eyeL, eyeR);
  // 伸縮夾臂：節點結構同 v0.2（肩下三節滑套、extend 伸縮、extend 下的夾爪）
  const arm = (side, s) => {
    const orange = mat('#dd9a3d'), steel = mat(C.graphite);
    const root = named(`arm-${side}`, box(0.08, 0.1, 0.18, orange, 0, 0, 0.06));
    root.position.set(s * 0.237, 0.405, 0.088);
    for (const k of [1, 2, 3]) {
      const w = 0.06 - 0.01 * k;
      root.add(named(`arm-${side}-stage-${k}`, box(w, w, 0.19, steel, s * 0.032, 0.015, 0.111)));
    }
    const gripper = named(`gripper-${side}`,
      box(0.022, 0.046, 0.074, steel, 0, 0, 0.033),
      box(0.014, 0.06, 0.03, mat('#2a2f33'), -s * 0.003, 0, 0.064));
    gripper.position.set(s * 0.037, 0.015, 0.211);
    root.add(named(`arm-${side}-extend`, box(0.03, 0.036, 0.19, steel, s * 0.032, 0.015, 0.117), gripper));
    return root;
  };
  const armL = arm('left', -1);
  const armR = arm('right', 1);
  const antenna = named(
    'antenna-lamp',
    box(0.04, 0.14, 0.04, mat(C.graphite), 0, 0.07, 0),
    box(0.08, 0.05, 0.08, mat(C.amber, { emissive: C.amber }), 0, 0.17, 0),
  );
  antenna.position.set(0.2, 1.03, -0.05);
  root.add(chassis, tl, tr, shellNode, head, armL, armR, antenna);
  return root;
}

export function partsCartPlaceholder() {
  // 原點在底面中心；托架頂面 0.58 m，碰撞框 1.1 × 0.66 m。
  const root = new THREE.Group();
  root.name = 'parts-cart';
  const top = 0.58, hx = 0.55, hz = 0.33;
  const trim = mat(C.graphite);
  root.add(box(hx * 2, 0.06, hz * 2, mat(C.teal), 0, top - 0.03, 0));
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    root.add(box(0.05, top - 0.06, 0.05, trim, dx * (hx - 0.04), (top - 0.06) / 2, dz * (hz - 0.04)));
  }
  root.add(box(0.03, 0.08, hz * 2, trim, 0, top + 0.04, 0));
  root.add(box(hx * 2, 0.1, 0.02, mat(C.amber), 0, top - 0.12, hz + 0.01));
  // 格位定位點：線圈原點（軸心後端）放好時的位置
  for (const [x, name] of [[-0.275, 'spare'], [0.275, 'removed']]) {
    const slot = named(`slot-${name}`);
    slot.position.set(x, top + 0.25, -0.28);
    const lamp = named(`tray-lamp-${name}`, box(0.16, 0.05, 0.02, mat('#555', { emissive: '#000' })));
    lamp.position.set(x, top - 0.12, hz + 0.03);
    root.add(slot, lamp);
  }
  return root;
}

export function exitDoorPlaceholder() {
  // 原點在門洞底邊中心、門框正面；門框後方是一段暗色通道。
  const root = new THREE.Group();
  root.name = 'exit-door';
  const frameMat = mat(C.cream, { roughness: 0.7 });
  const dark = mat('#0b151d', { roughness: 0.9 });
  const frame = named(
    'door-frame',
    box(0.4, 2.6, 0.1, frameMat, -0.9, 1.3, -0.05),
    box(0.4, 2.6, 0.1, frameMat, 0.9, 1.3, -0.05),
    box(2.2, 0.6, 0.1, frameMat, 0, 2.3, -0.05),
    box(1.4, 2.0, 0.05, dark, 0, 1.0, -0.5), // 通道底
    box(0.05, 2.0, 0.5, dark, -0.72, 1.0, -0.27),
    box(0.05, 2.0, 0.5, dark, 0.72, 1.0, -0.27),
    box(1.4, 0.05, 0.5, dark, 0, 2.0, -0.27),
  );
  const panel = mat(C.graphite, { metalness: 0.4, name: 'door-panel-mat' });
  const left = named('door-left', box(0.7, 2.0, 0.08, panel, 0, 1.0, 0));
  left.position.set(-0.351, 0, -0.15);
  const right = named('door-right', box(0.7, 2.0, 0.08, panel, 0, 1.0, 0));
  right.position.set(0.351, 0, -0.15);
  const lamp = named('door-lamp', box(0.7, 0.12, 0.06, mat(C.amber, { emissive: C.amber })));
  lamp.position.set(0, 2.3, 0.03);
  root.add(frame, left, right, lamp);
  return root;
}

export function testConsolePlaceholder() {
  // 原點在底面中心；底座 0.4 × 0.4 m，頂面約 0.9 m，正面朝 +Z。
  const root = new THREE.Group();
  root.name = 'test-console';
  const w = 0.4;
  root.add(
    box(w, 0.12, w, mat(C.graphite), 0, 0.06, 0),
    box(w * 0.7, 0.7, w * 0.7, mat(C.teal), 0, 0.47, 0),
    box(w, 0.08, w, mat(C.cream), 0, 0.86, 0),
    box(w * 0.9, 0.04, 0.04, mat(C.yellow), 0, 0.72, w * 0.36),
  );
  const button = named('console-button', box(0.16, 0.06, 0.16, mat('#555', { emissive: '#000' }), 0, 0.03, 0));
  button.position.set(0, 0.9, 0.03);
  const lamp = named('console-lamp', box(0.24, 0.05, 0.03, mat('#555', { emissive: '#000' })));
  lamp.position.set(0, 0.62, w * 0.36);
  root.add(button, lamp);
  return root;
}

const lampMat = () => mat('#555', { emissive: '#000' });

export function powerCabinetPlaceholder() {
  // 原點在底面中心；寬 2.2 × 高 1.4 × 深 1.0 m，正面朝 +Z。
  // 正面兩個零件匣槽，槽口中心 x = ±0.5、高 0.42；槽位定位點是零件匣插好時的原點（插入端）。
  const root = new THREE.Group();
  root.name = 'power-cabinet';
  const body = mat(C.teal), trim = mat(C.graphite), dark = mat('#0b1419');
  root.add(
    box(2.2, 0.2, 1.0, trim, 0, 0.1, 0), // 底座
    box(2.2, 0.72, 1.0, body, 0, 1.04, 0), // 上半部
    box(2.2, 1.4, 0.08, body, 0, 0.7, -0.46), // 背板
    box(0.1, 0.5, 1.0, body, -1.05, 0.43, 0), // 左側
    box(0.1, 0.5, 1.0, body, 1.05, 0.43, 0), // 右側
    box(0.12, 0.5, 1.0, body, 0, 0.43, 0), // 中間隔板
    box(0.46, 0.36, 0.86, dark, -0.5, 0.42, -0.02), // 槽內
    box(0.46, 0.36, 0.86, dark, 0.5, 0.42, -0.02),
    box(2.24, 0.05, 0.04, mat(C.yellow), 0, 1.2, 0.51),
  );
  for (const x of [-0.5, 0.5]) root.add(box(0.52, 0.42, 0.03, trim, x, 0.42, 0.5)); // 槽口框
  for (const [x, name] of [[-0.5, 'fuse'], [0.5, 'relay']]) {
    const bay = named(`bay-${name}`);
    bay.position.set(x, 0.42, -0.05);
    root.add(bay);
  }
  // 量測點：T1 在左側面，T2／T3 在各自槽口上方
  const tp = (name, w, h, d) => named(name, box(w, h, d, lampMat()));
  const tp1 = tp('tp-1', 0.03, 0.12, 0.12);
  tp1.position.set(-1.11, 0.9, 0.05);
  const tp2 = tp('tp-2', 0.12, 0.12, 0.03);
  tp2.position.set(-0.5, 0.82, 0.51);
  const tp3 = tp('tp-3', 0.12, 0.12, 0.03);
  tp3.position.set(0.5, 0.82, 0.51);
  root.add(tp1, tp2, tp3);
  return root;
}

export function platformGatePlaceholder() {
  // 原點在閘門開口底邊中心、牆面上（z = 0 是後牆正面），+Z 朝房間。
  // 開口寬 2.7 × 高 2.6 m；兩扇門各寬 1.35，往兩側滑開 1.35 m。馬達箱在開口右邊 x = +2.15。
  const root = new THREE.Group();
  root.name = 'platform-gate';
  const frame = mat(C.graphite), leafMat = mat('#4a5257', { metalness: 0.6, roughness: 0.5 });
  root.add(
    box(0.2, 2.75, 0.3, frame, -1.45, 1.375, 0.05),
    box(0.2, 2.75, 0.3, frame, 1.45, 1.375, 0.05),
    box(3.1, 0.2, 0.3, frame, 0, 2.7, 0.05),
  );
  for (const [name, s] of [['gate-left', -1], ['gate-right', 1]]) {
    const leaf = named(name,
      box(1.33, 2.55, 0.08, leafMat, 0, 1.3, 0),
      box(1.33, 0.18, 0.09, mat(C.yellow), 0, 0.35, 0),
      box(0.06, 2.4, 0.1, mat('#1b2328'), -s * 0.62, 1.3, 0));
    leaf.position.set(s * 0.675, 0, -0.05);
    root.add(leaf);
  }
  const gateLamp = named('gate-lamp', box(0.6, 0.08, 0.06, lampMat()));
  gateLamp.position.set(0, 2.62, 0.22);
  root.add(gateLamp);
  // 馬達箱：接頭在正面，插好時原點在插座口；鬆脫時程式沿 +Z 拉出一點
  const motor = named('motor-box',
    box(0.8, 1.0, 0.5, mat(C.teal), 0, 0.5, 0.25),
    box(0.84, 0.08, 0.54, frame, 0, 1.02, 0.25),
    new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 20).rotateZ(Math.PI / 2), mat(C.copper, { metalness: 0.8 })).translateY(1.25).translateZ(0.2));
  motor.position.set(2.15, 0, 0);
  const plug = named('motor-connector',
    box(0.18, 0.12, 0.1, mat('#1b2328'), 0, 0, 0.05),
    box(0.06, 0.06, 0.18, mat('#2a2a2a'), 0, 0, 0.18));
  plug.position.set(2.0, 0.62, 0.5);
  const tp4 = named('tp-4', box(0.12, 0.12, 0.03, lampMat()));
  tp4.position.set(2.3, 0.78, 0.51);
  root.add(motor, plug, tp4);
  return root;
}

export function partsModulesPlaceholder() {
  // 兩個零件匣，原點都在插入端（後端）中心，沿 +Z 延伸 0.5 m；寬 0.44 × 高 0.34。
  const root = new THREE.Group();
  root.name = 'parts-modules';
  const make = (name, accent, top) => {
    const g = named(name,
      box(0.44, 0.34, 0.48, mat('#5b6468', { metalness: 0.5 }), 0, 0, 0.24),
      box(0.46, 0.36, 0.04, mat(C.graphite), 0, 0, 0.5),
      box(0.22, 0.05, 0.05, mat(accent), 0, 0, 0.54),
      top);
    return g;
  };
  const cartridge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 16).rotateX(Math.PI / 2), mat('#d9c9a0'));
  cartridge.position.set(0, 0.19, 0.24);
  const coilBox = box(0.26, 0.1, 0.26, mat(C.copper, { metalness: 0.7 }), 0, 0.2, 0.24);
  root.add(make('fuse-module', C.amber, cartridge), make('relay-module', '#62f3eb', coilBox));
  return root;
}

export function guideRailLiftPlaceholder() {
  // 原點在地面、四座軸承座正面那條線的中點；+Z 朝房間。
  // 四根導軌在 x = -1.8、-0.6、0.6、1.8，軸承座正面在 z = 0，座口中心高 0.42 m（機器人夾臂高度）。
  // lift-carriage（甲板加四座軸承座）在完成時整組往上升；導軌和頂梁不動。
  const root = new THREE.Group();
  root.name = 'guide-rail-lift';
  const steel = mat('#4a5257', { metalness: 0.6, roughness: 0.45 }), trim = mat(C.graphite), dark = mat('#0b1419');
  const xs = [-1.8, -0.6, 0.6, 1.8];
  for (const x of xs) {
    root.add(box(0.16, 3.6, 0.14, steel, x, 1.8, -0.46)); // 導軌
    root.add(box(0.3, 0.06, 0.2, trim, x, 0.03, -0.46)); // 導軌底座
  }
  root.add(box(4.2, 0.24, 0.3, trim, 0, 3.6, -0.46)); // 頂梁
  const lamp = named('lift-lamp', box(3.6, 0.06, 0.04, lampMat()));
  lamp.position.set(0, 3.45, -0.29);
  root.add(lamp);

  const carriage = named('lift-carriage');
  root.add(carriage);
  // 甲板：和地板齊平，前緣黃色警示條
  const deck = named('lift-deck',
    box(4.6, 0.024, 1.9, mat('#3a4247', { metalness: 0.5, roughness: 0.6 }), 0, 0.012, 1.0),
    box(4.6, 0.026, 0.1, mat(C.yellow), 0, 0.013, 1.9));
  carriage.add(deck);
  carriage.add(box(4.2, 0.14, 0.12, trim, 0, 0.1, -0.1)); // 連接四座軸承座的橫梁
  xs.forEach((x, i) => {
    // 軸承座：方形座體，正面是圓形座口（裡面暗色）
    carriage.add(box(0.54, 0.54, 0.34, mat(C.teal), x, 0.42, -0.19));
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 24).rotateX(Math.PI / 2), dark);
    bore.position.set(x, 0.42, -0.16);
    carriage.add(bore);
    carriage.add(box(0.08, 0.3, 0.3, steel, x, 0.42, -0.42)); // 和導軌接觸的滑塊
    const seat = named(`seat-${i + 1}`);
    seat.position.set(x, 0.42, 0);
    carriage.add(seat);
  });
  return root;
}

export function bearingPartsPlaceholder() {
  // 三種零件，原點都在插入端（後端）中心，沿 +Z 延伸；裝進軸承座時由內到外：軸承、固定環、護蓋。
  const root = new THREE.Group();
  root.name = 'bearing-parts';
  const cyl = (r, len, material, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 28).rotateX(Math.PI / 2), material);
    m.position.z = z;
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const steel = mat('#b8bfc4', { metalness: 0.8, roughness: 0.3 });
  // 軸承：直徑 0.36、長 0.26，外環鋼、內環黃銅、中間軸孔暗色
  const bearing = named('bearing-unit',
    cyl(0.18, 0.26, steel, 0.13),
    cyl(0.11, 0.27, mat(C.copper, { metalness: 0.8, roughness: 0.35 }), 0.13),
    cyl(0.05, 0.28, mat('#0b1419'), 0.13));
  // 固定環：外徑 0.38、厚 0.04 的開口環
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.025, 10, 32, Math.PI * 1.85), mat(C.yellow, { metalness: 0.5 }));
  ringMesh.position.z = 0.02;
  ringMesh.castShadow = true;
  const ring = named('retaining-ring', ringMesh);
  // 護蓋：0.44 × 0.44、厚 0.05 的方板，四角螺栓、中間圓形觀察窗
  const cover = named('bearing-cover',
    box(0.44, 0.44, 0.05, mat(C.teal), 0, 0, 0.025),
    cyl(0.1, 0.055, mat('#1b2a33'), 0.03));
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) cover.add(box(0.04, 0.04, 0.02, steel, dx * 0.17, dy * 0.17, 0.06));
  root.add(bearing, ring, cover);
  return root;
}

export function batterySwitchBoxPlaceholder() {
  // 原點在底面中心；寬 1.6 × 高 1.3 × 深 0.7 m，正面朝 +Z（正面在 z = 0.35）。
  // 正面左邊電池槽（槽口中心 x = -0.45、高 0.42），右邊切換開關旋鈕（x = 0.45、高 0.85）。
  const root = new THREE.Group();
  root.name = 'battery-switch-box';
  const body = mat(C.teal), trim = mat(C.graphite), dark = mat('#0b1419');
  root.add(
    box(1.6, 0.2, 0.7, trim, 0, 0.1, 0), // 底座
    box(1.6, 0.66, 0.7, body, 0, 0.97, 0), // 上半部
    box(1.6, 1.3, 0.06, body, 0, 0.65, -0.32), // 背板
    box(0.1, 0.44, 0.7, body, -0.75, 0.42, 0), // 左側
    box(0.1, 0.44, 0.7, body, 0.75, 0.42, 0), // 右側
    box(0.12, 0.44, 0.7, body, -0.12, 0.42, 0), // 隔板
    box(0.46, 0.36, 0.56, dark, -0.45, 0.42, 0.04), // 電池槽內
    box(0.52, 0.42, 0.03, trim, -0.45, 0.42, 0.35), // 槽口框
    box(0.6, 0.44, 0.64, mat('#3a4247', { metalness: 0.5 }), 0.36, 0.42, 0), // 開關下方的機箱
    box(1.64, 0.05, 0.04, mat(C.yellow), 0, 1.24, 0.36),
  );
  const bay = named('bay-battery');
  bay.position.set(-0.45, 0.42, -0.15);
  // 切換開關：旋鈕往左是「閘門」、往右是「平台」，朝上是「關」
  const knob = named('selector-knob',
    new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 20).rotateX(Math.PI / 2), mat(C.graphite)),
    box(0.03, 0.12, 0.04, mat(C.cream), 0, 0.05, 0.04));
  knob.position.set(0.45, 0.85, 0.38);
  const lamp = (name, x, y) => {
    const n = named(name, box(0.1, 0.06, 0.02, lampMat()));
    n.position.set(x, y, 0.36);
    return n;
  };
  root.add(bay, knob,
    lamp('lamp-gate', 0.25, 1.06), lamp('lamp-platform', 0.65, 1.06),
    lamp('charge-1', -0.6, 1.06), lamp('charge-2', -0.45, 1.06));
  return root;
}

export function backupBatteryPlaceholder() {
  // 原點在插入端（後端）中心，沿 +Z 延伸 0.5 m；寬 0.44 × 高 0.34（和 009 零件匣同外框）。
  const root = new THREE.Group();
  root.name = 'backup-battery-src';
  const battery = named('backup-battery',
    box(0.44, 0.34, 0.48, mat('#2b3338', { metalness: 0.4 }), 0, 0, 0.24),
    box(0.46, 0.08, 0.49, mat(C.yellow), 0, 0.06, 0.24),
    box(0.46, 0.36, 0.04, mat(C.graphite), 0, 0, 0.5),
    box(0.06, 0.06, 0.04, mat(C.copper, { metalness: 0.8 }), -0.1, 0, -0.01),
    box(0.06, 0.06, 0.04, mat(C.copper, { metalness: 0.8 }), 0.1, 0, -0.01));
  root.add(battery);
  return root;
}

export function freightLiftPlaceholder() {
  // 原點在地面、六個格位原點那條線的中點；+Z 朝房間。
  // 平台頂面 0.58 m，前後從 z = -0.3 到 +0.6，左右 ±2.45。六格的定位點在 x = ±0.4、±1.2、±2.0，
  // 高 0.75（貨箱中心）、z = 0（貨箱插入端，貨箱往 +Z 延伸 0.5）。
  // lift-deck（平台加六格）會傾斜、上升；井架和負載表不動。
  const root = new THREE.Group();
  root.name = 'freight-lift';
  const steel = mat('#4a5257', { metalness: 0.6, roughness: 0.45 }), trim = mat(C.graphite);
  for (const x of [-2.6, 2.6]) root.add(box(0.2, 4.2, 0.2, steel, x, 2.1, -0.55)); // 井架立柱
  root.add(box(5.4, 0.3, 0.3, trim, 0, 4.1, -0.55)); // 頂梁
  root.add(box(5.0, 0.12, 0.6, trim, 0, 0.06, 0.15)); // 平台下的井口框
  // 負載表：左右各一面，裝在井架上
  for (const [name, x] of [['gauge-left', -1.2], ['gauge-right', 1.2]]) {
    root.add(box(0.9, 0.5, 0.08, trim, x, 2.5, -0.6));
    const g = named(name, box(0.7, 0.3, 0.02, lampMat()));
    g.position.set(x, 2.5, -0.55);
    root.add(g);
  }
  const lamp = named('lift-lamp', box(4.4, 0.06, 0.04, lampMat()));
  lamp.position.set(0, 3.9, -0.38);
  root.add(lamp);

  const deck = named('lift-deck',
    box(4.9, 0.1, 0.9, mat('#3a4247', { metalness: 0.5, roughness: 0.6 }), 0, 0.53, 0.15),
    box(4.9, 0.45, 0.8, trim, 0, 0.25, 0.15),
    box(4.9, 0.03, 0.06, mat(C.yellow), 0, 0.595, 0.57),
    box(0.06, 0.12, 0.9, mat(C.yellow), 0, 0.64, 0.15)); // 中線：分左右兩側
  root.add(deck);
  for (const [id, x] of [['L3', -2.0], ['L2', -1.2], ['L1', -0.4], ['R1', 0.4], ['R2', 1.2], ['R3', 2.0]]) {
    const slot = named(`slot-${id}`);
    slot.position.set(x, 0.75, 0);
    deck.add(slot, box(0.5, 0.01, 0.56, mat('#2b3338'), x, 0.585, 0.25));
  }
  return root;
}

export function cargoCratesPlaceholder() {
  // 兩種，原點都在後端中心、離底面 0.17 m（物件中心高），沿 +Z 延伸 0.5；寬 0.44 × 高 0.34（和 009 零件匣同外框）。
  const root = new THREE.Group();
  root.name = 'cargo-crates';
  const crate = named('cargo-crate',
    box(0.44, 0.34, 0.5, mat('#8a6a42', { roughness: 0.8 }), 0, 0, 0.25),
    box(0.46, 0.05, 0.52, mat(C.graphite), 0, 0.15, 0.25),
    box(0.46, 0.05, 0.52, mat(C.graphite), 0, -0.15, 0.25),
    box(0.2, 0.12, 0.01, mat(C.cream), 0, 0, 0.505));
  const weight = named('counterweight',
    box(0.44, 0.34, 0.5, mat('#30363a', { metalness: 0.7, roughness: 0.4 }), 0, 0, 0.25),
    box(0.45, 0.06, 0.51, mat('#da4d16'), 0, 0.08, 0.25),
    box(0.16, 0.06, 0.12, mat(C.graphite), 0, 0.2, 0.25)); // 吊環座
  root.add(crate, weight);
  return root;
}

export function conveyorPlaceholder() {
  // 原點在地面、皮帶正中央下方；皮帶沿 x，+Z 朝房間。皮帶 x = -2.6..2.6、寬 0.8，頂面 0.85 m。
  // 驅動輪在 -x 端（馬達裝在外側，最遠到 x = -3.15），從動輪在 +x 端；
  // 兩支調整螺絲在從動輪外側 z = ±0.32，螺絲頭最遠到 x = +3.05。
  // belt-surface 的貼圖沿 x 捲動表示皮帶在跑；drive-roller、idler-roller 繞自己的 z 軸轉；
  // adjuster-front／back 沿 x 前後移動；idler-roller 也會沿 x 移動、繞 y 微歪。
  const root = new THREE.Group();
  root.name = 'conveyor';
  const steel = mat('#4a5257', { metalness: 0.6, roughness: 0.45 }), trim = mat(C.graphite);
  for (const z of [-0.45, 0.45]) {
    root.add(box(5.5, 0.16, 0.08, trim, 0, 0.74, z)); // 側框
    root.add(box(5.2, 0.1, 0.03, mat(C.yellow), 0, 0.92, z)); // 側欄
  }
  for (const x of [-2.3, -0.8, 0.8, 2.3]) for (const z of [-0.4, 0.4]) root.add(box(0.08, 0.68, 0.08, steel, x, 0.34, z));
  root.add(box(5.2, 0.06, 0.8, mat('#30363a'), 0, 0.77, 0)); // 皮帶下的承板
  const surface = named('belt-surface', box(5.2, 0.03, 0.8, mat('#2a3034', { roughness: 0.9 }), 0, 0.835, 0));
  root.add(surface);
  const roller = (name, x) => {
    const g = named(name, new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.84, 16).rotateX(Math.PI / 2), steel));
    for (const m of [-0.38, -0.1, 0.18]) g.add(box(0.03, 0.17, 0.05, mat(C.cream), 0, 0, m)); // 看得出在轉的記號
    g.position.set(x, 0.77, 0);
    return g;
  };
  root.add(roller('drive-roller', -2.6), roller('idler-roller', 2.6));
  // 驅動端馬達
  root.add(box(0.45, 0.5, 0.5, mat(C.teal), -2.92, 0.55, -0.25));
  const lamp = named('belt-lamp', box(0.3, 0.06, 0.03, lampMat()));
  lamp.position.set(-2.92, 0.7, 0.01);
  root.add(lamp);
  // 從動端：調整座和兩支螺絲
  for (const [name, z] of [['adjuster-front', 0.32], ['adjuster-back', -0.32]]) {
    root.add(box(0.12, 0.22, 0.14, trim, 2.78, 0.77, z)); // 調整座
    const screw = named(name,
      new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 10).rotateZ(Math.PI / 2), steel),
      box(0.05, 0.09, 0.09, mat(C.yellow), 0.12, 0, 0)); // 螺絲頭
    screw.position.set(2.9, 0.77, z);
    root.add(screw);
  }
  return root;
}

export function sortingArmPlaceholder() {
  // 原點在地面、底座中心。底座高 0.6、半徑 0.45；arm-base 在 y = 0.6，繞 Y 轉（0 時手臂朝 +X）。
  // arm-shoulder 在 arm-base 上 0.25（離地 0.85），arm-elbow 在肩往 +X 0.8，arm-gripper 在肘往 +X 0.8；
  // 三個都繞自己的 Z 轉。夾爪沿 +X 長 0.2（程式會轉成朝下）。
  // 底座前方三個接線盒 junction-1..3 在 θ = -130°、-90°、-50°（θ 從 +X 往 -Z 量），正面朝外；
  // 每個裡面有 plug-k（繞自己的 Z 轉 180° 表示反插）和 cover-k（左緣鉸鏈，繞 Y 往外打開）。
  const root = new THREE.Group();
  root.name = 'sorting-arm';
  const steel = mat('#4a5257', { metalness: 0.6, roughness: 0.45 }), trim = mat(C.graphite), body = mat(C.teal);
  const cyl = (r, h, m) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), m);
  const ped = cyl(0.45, 0.6, trim);
  ped.position.y = 0.3;
  root.add(ped);
  const m1 = named('motor-1', cyl(0.32, 0.12, mat('#3a4247', { metalness: 0.5 })));
  m1.position.y = 0.52;
  root.add(m1);
  const baseNode = named('arm-base', box(0.5, 0.25, 0.42, body, 0, 0.125, 0));
  baseNode.position.y = 0.6;
  const lamp = named('arm-lamp', box(0.04, 0.05, 0.2, lampMat()));
  lamp.position.set(-0.26, 0.15, 0);
  baseNode.add(lamp);
  const motorZ = (name, r) => {
    const m = cyl(r, 0.32, mat('#3a4247', { metalness: 0.5 }));
    m.rotation.x = Math.PI / 2;
    return named(name, m);
  };
  const sh = named('arm-shoulder', motorZ('motor-2', 0.13), box(0.8, 0.13, 0.16, mat(C.yellow), 0.4, 0, 0));
  sh.position.y = 0.25;
  const el = named('arm-elbow', motorZ('motor-3', 0.1), box(0.8, 0.1, 0.13, mat(C.yellow), 0.4, 0, 0));
  el.position.x = 0.8;
  const gr = named('arm-gripper', box(0.1, 0.12, 0.14, trim, 0.05, 0, 0),
    box(0.12, 0.03, 0.5, steel, 0.16, 0, 0)); // 夾板（貨箱寬 0.44）
  gr.position.x = 0.8;
  el.add(gr);
  sh.add(el);
  baseNode.add(sh);
  root.add(baseNode);
  [-130, -90, -50].forEach((deg, i) => {
    const k = i + 1;
    const a = (deg * Math.PI) / 180;
    const j = named(`junction-${k}`,
      box(0.24, 0.22, 0.1, trim, 0, 0, 0.05),
      box(0.12, 0.12, 0.02, mat('#0b1419'), 0, 0, 0.1),
      box(0.12, 0.02, 0.02, mat(C.yellow), 0, 0.075, 0.1)); // 插座上緣的色條
    j.position.set(0.5 * Math.cos(a), 0.32, -0.5 * Math.sin(a));
    j.rotation.y = a + Math.PI / 2;
    const plug = named(`plug-${k}`, box(0.1, 0.1, 0.06, mat('#2b3338'), 0, 0, 0.03),
      box(0.1, 0.02, 0.065, mat(C.yellow), 0, 0.04, 0.03)); // 接頭上的色條：和插座對齊才是插對
    plug.position.z = 0.1;
    const cover = named(`cover-${k}`, box(0.24, 0.22, 0.02, body, 0.12, 0, 0));
    cover.position.set(-0.12, 0, 0.18);
    j.add(plug, cover);
    root.add(j);
  });
  return root;
}

export function sortStationPlaceholder() {
  // 三種，程式各自複製來擺：
  // sort-bin：籃子，原點在底面中心，0.56 × 0.55（高）× 0.56；bin-stripe 是 +Z 面上的色條（程式染色）。
  // pickup-pad：取件台，原點在底面中心，0.64 × 0.5 × 0.64，頂面 0.5。
  // zero-panel：校準盤，原點在底面中心，正面朝 +Z；zero-dial 繞 Z 轉（指針朝上是 0°），zero-lamp 是燈。
  const root = new THREE.Group();
  const trim = mat(C.graphite), body = mat(C.teal);
  const bin = named('sort-bin',
    box(0.56, 0.12, 0.56, trim, 0, 0.06, 0),
    box(0.56, 0.55, 0.04, body, 0, 0.275, -0.26),
    box(0.56, 0.55, 0.04, body, 0, 0.275, 0.26),
    box(0.04, 0.55, 0.56, body, -0.26, 0.275, 0),
    box(0.04, 0.55, 0.56, body, 0.26, 0.275, 0));
  const stripe = named('bin-stripe', box(0.5, 0.06, 0.02, lampMat()));
  stripe.position.set(0, 0.45, 0.29);
  bin.add(stripe);
  const pad = named('pickup-pad',
    box(0.64, 0.46, 0.64, trim, 0, 0.23, 0),
    box(0.6, 0.04, 0.6, mat('#4a5257', { metalness: 0.6 }), 0, 0.48, 0),
    box(0.64, 0.03, 0.04, mat(C.yellow), 0, 0.47, 0.31));
  const panel = named('zero-panel',
    box(0.3, 0.8, 0.25, trim, 0, 0.4, 0),
    box(0.4, 0.4, 0.3, body, 0, 1.0, 0),
    box(0.3, 0.3, 0.01, mat(C.cream), 0, 1.0, 0.155));
  const dial = named('zero-dial',
    new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20).rotateX(Math.PI / 2), mat(C.graphite)),
    box(0.02, 0.1, 0.02, mat(C.amber), 0, 0.05, 0.02));
  dial.position.set(0, 1.0, 0.17);
  const zl = named('zero-lamp', box(0.2, 0.04, 0.02, lampMat()));
  zl.position.set(0, 0.75, 0.13);
  panel.add(dial, zl);
  pad.position.x = 1;
  panel.position.x = 2;
  root.add(bin, pad, panel);
  return root;
}

export function batteryCoolerPlaceholder() {
  // 兩個根節點，程式各自複製來擺：
  // cooler-cabinet：電池冷藏櫃，原點在底面中心，2.0 × 2.0（高）× 0.9，正面朝 +Z；cooler-display 是櫃門上方的溫度燈。
  // condenser-unit：冷凝器，原點在底面中心（機身中心），3.6 × 1.3（高）× 0.8，正面在 z = +0.4。
  //   正面由左到右：fin-1..3（x = -1.35、-0.65、0.05，寬 0.62）、fan-a、fan-b（x = 0.75、1.45，直徑 0.56），中心高 0.65。
  //   dust-k 是 fin-k 前面的灰塵層（程式顯示／隱藏）；blade-k 是風扇葉片，繞自己的 Z 轉。
  //   service-panel 的原點在正面上緣（y = 1.3、z = 0.42），面板往下垂，程式繞 X 往上掀到 -1.9 rad。
  const root = new THREE.Group();
  const trim = mat(C.graphite), body = mat(C.teal), steel = mat('#4a5257', { metalness: 0.6, roughness: 0.45 });

  const cooler = named('cooler-cabinet',
    box(2.0, 2.0, 0.9, mat('#cfd6d6', { roughness: 0.5 }), 0, 1.0, 0),
    box(1.7, 1.55, 0.02, mat('#1d3640', { metalness: 0.2, roughness: 0.15, transparent: true, opacity: 0.85 }), 0, 0.95, 0.46),
    box(1.8, 0.05, 0.03, mat(C.graphite), 0, 1.75, 0.46));
  for (const y of [0.45, 0.95, 1.45]) {
    for (const x of [-0.55, 0, 0.55]) cooler.add(box(0.36, 0.22, 0.3, mat('#2b3338', { metalness: 0.4 }), x, y, 0.2)); // 架上的電池
  }
  const display = named('cooler-display', box(0.5, 0.12, 0.02, lampMat()));
  display.position.set(0, 1.86, 0.46);
  cooler.add(display);

  const unit = named('condenser-unit',
    box(3.6, 0.1, 0.8, trim, 0, 0.05, 0),
    box(3.6, 0.1, 0.8, trim, 0, 1.25, 0),
    box(3.6, 1.3, 0.05, trim, 0, 0.65, -0.375),
    box(0.05, 1.3, 0.8, body, -1.775, 0.65, 0),
    box(0.05, 1.3, 0.8, body, 1.775, 0.65, 0),
    box(3.5, 0.1, 0.5, mat('#3a4247', { metalness: 0.5 }), 0, 0.15, -0.05)); // 底下的壓縮機
  [-1.35, -0.65, 0.05].forEach((x, i) => {
    const fin = named(`fin-${i + 1}`, box(0.62, 0.9, 0.1, steel, 0, 0, 0));
    for (let k = -4; k <= 4; k++) fin.add(box(0.6, 0.015, 0.11, mat('#6a7378', { metalness: 0.7 }), 0, k * 0.1, 0)); // 鰭片
    fin.position.set(x, 0.65, 0.3);
    const dust = named(`dust-${i + 1}`, box(0.6, 0.86, 0.01, mat('#6b5a3e', { roughness: 1, transparent: true, opacity: 0.85 })));
    dust.position.z = 0.06;
    fin.add(dust);
    unit.add(fin);
  });
  for (const [k, x] of [['a', 0.75], ['b', 1.45]]) {
    const fan = named(`fan-${k}`,
      box(0.6, 0.6, 0.08, trim, 0, 0, -0.02),
      new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.09, 24).rotateX(Math.PI / 2), mat('#0b1419')));
    const blade = named(`blade-${k}`, box(0.5, 0.08, 0.02, mat(C.cream), 0, 0, 0), box(0.08, 0.5, 0.02, mat(C.cream), 0, 0, 0));
    blade.position.z = 0.05;
    fan.add(blade);
    fan.position.set(x, 0.65, 0.3);
    unit.add(fan);
  }
  const panel = named('service-panel', box(3.5, 1.15, 0.03, mat(C.teal, { metalness: 0.3 }), 0, -0.6, 0),
    box(0.4, 0.05, 0.04, mat(C.yellow), 0, -1.1, 0.03)); // 把手
  panel.position.set(0, 1.3, 0.42);
  unit.add(panel);
  unit.position.x = 3;
  root.add(cooler, unit);
  return root;
}

export function relayAntennaPlaceholder() {
  // 三個根節點，程式各自複製來擺：
  // antenna：天線，原點在地面、圍欄圓心。圍欄半徑 1.5（只有低矮的環和短柱，遮板另外擺）。
  //   antenna-yaw 在 (0, 1.6, 0)，繞 Y 轉（0 時碟面朝 -Z）；antenna-pitch 是它的子節點，繞 X 轉（正值往上仰）。
  //   碟面直徑約 1.8，feed-lamp 是饋源頭上的燈。
  // shutter-post：圍欄上的遮板座，原點在地面、座的中心，正面朝 +Z（朝外）；shutter-plate 往下收進底座（程式移動 y）。
  // antenna-console：天線控制台，原點在底面中心，2.0 × 1.0 × 0.6，正面朝 +Z；
  //   az-crank（x = -0.7）、el-crank（x = 0）是旋鈕，繞自己的 Z 轉；lock-button（x = 0.7）往下按；signal-meter 是訊號燈條。
  const root = new THREE.Group();
  const trim = mat(C.graphite), body = mat(C.teal), steel = mat('#4a5257', { metalness: 0.6, roughness: 0.45 });

  const antenna = named('antenna');
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.04, 8, 48).rotateX(Math.PI / 2), mat(C.yellow));
  ring.position.y = 0.55;
  antenna.add(ring);
  for (let k = 0; k < 16; k++) {
    const a = ((k + 0.5) * Math.PI) / 8;
    antenna.add(box(0.06, 0.55, 0.06, trim, 1.5 * Math.sin(a), 0.275, -1.5 * Math.cos(a)));
  }
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.4, 16), trim);
  ped.position.y = 0.7;
  antenna.add(ped);
  const yawNode = named('antenna-yaw', box(0.5, 0.3, 0.5, body, 0, 0.05, 0));
  yawNode.position.y = 1.6;
  const pitchNode = named('antenna-pitch');
  pitchNode.position.y = 0.3;
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 10, 0, Math.PI * 2, 0, 0.62).rotateX(Math.PI / 2),
    mat('#d9d4ba', { side: THREE.DoubleSide, roughness: 0.5 }));
  dish.position.z = -0.78; // 碟面凹面朝 -Z，背面頂點在樞軸後方一點
  const feedArm = box(0.05, 0.05, 0.75, steel, 0, 0, -0.3);
  const lamp = named('feed-lamp', box(0.12, 0.12, 0.08, lampMat()));
  lamp.position.z = -0.7;
  pitchNode.add(dish, feedArm, lamp, box(0.3, 0.3, 0.2, trim, 0, 0, 0.05));
  yawNode.add(pitchNode);
  antenna.add(yawNode);

  const post = named('shutter-post',
    box(0.8, 0.15, 0.22, trim, 0, 0.075, 0),
    box(0.06, 1.25, 0.08, steel, -0.4, 0.625, 0),
    box(0.06, 1.25, 0.08, steel, 0.4, 0.625, 0));
  const plate = named('shutter-plate', box(0.74, 1.1, 0.04, mat('#8a8f80', { metalness: 0.5 }), 0, 0, 0),
    box(0.74, 0.08, 0.05, mat(C.yellow), 0, 0.5, 0.005));
  plate.position.y = 0.7;
  post.add(plate);
  post.position.x = 3;

  const panel = named('antenna-console',
    box(2.0, 0.9, 0.6, body, 0, 0.45, 0),
    box(2.0, 0.08, 0.62, trim, 0, 0.94, 0),
    box(2.0, 0.5, 0.08, trim, 0, 1.2, -0.27));
  const crank = (name, x) => {
    const g = named(name, new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 20).rotateX(Math.PI / 2), mat(C.graphite)),
      box(0.03, 0.12, 0.03, mat(C.yellow), 0, 0.06, 0.04));
    g.position.set(x, 1.15, -0.2);
    return g;
  };
  const button = named('lock-button', box(0.18, 0.06, 0.18, lampMat()));
  button.position.set(0.7, 1.0, 0.05);
  const meter = named('signal-meter', box(1.6, 0.08, 0.02, lampMat()));
  meter.position.set(0, 1.38, -0.22);
  panel.add(crank('az-crank', -0.7), crank('el-crank', 0), button, meter);
  panel.position.x = 6;

  root.add(antenna, post, panel);
  return root;
}

export function airlockLinePlaceholder() {
  // 六個根節點，程式各自複製來擺（管路沿 x、靠後牆，正面朝 +Z）：
  // air-tank：儲氣槽，原點在底面中心，直徑 0.76、高 1.7，出氣口在右側（+X）高 0.95。
  // pipe-straight：直管，原點在左端管中心，沿 +X 長 1 m、直徑 0.12（程式拉長 x）。
  // pipe-valve：隔離閥，原點在管中心；valve-handle 在上方，和管子平行是開，程式繞 Y 轉 90° 是關；valve-lamp 在正面。
  // pipe-flange：法蘭，原點在管中心；seal-ring 是兩片法蘭中間的密封圈；port-lamp 是正面量測口上的燈。
  // airlock-door：氣密艙門，原點在門口底面中心，門框 1.7 × 2.4；door-left、door-right 是關著時的位置，程式往兩側滑開。
  // door-panel：控制盤，原點在底面中心；door-button 加壓鈕、pressure-gauge 氣壓表燈。
  const root = new THREE.Group();
  const trim = mat(C.graphite), body = mat(C.teal), steel = mat('#4a5257', { metalness: 0.6, roughness: 0.45 });
  const cylX = (r, len, m) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16).rotateZ(Math.PI / 2), m);

  const tankBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.6, 20), mat('#b8bdb0', { metalness: 0.5 }));
  tankBody.position.y = 0.85;
  const tankOut = cylX(0.06, 0.4, steel);
  tankOut.position.set(0.5, 0.95, 0.2);
  const tank = named('air-tank', tankBody, tankOut, box(0.5, 0.06, 0.5, mat(C.yellow), 0, 1.4, 0));

  const pipeMesh = cylX(0.06, 1, steel);
  pipeMesh.position.x = 0.5;
  const pipe = named('pipe-straight', pipeMesh);
  pipe.position.x = 1;

  const handle = named('valve-handle', box(0.32, 0.03, 0.05, mat('#c0392b'), 0, 0, 0), box(0.04, 0.1, 0.04, trim, 0, -0.05, 0));
  handle.position.y = 0.17;
  const vLamp = named('valve-lamp', box(0.1, 0.05, 0.02, lampMat()));
  vLamp.position.set(0, -0.02, 0.12);
  const valve = named('pipe-valve', box(0.2, 0.22, 0.22, body, 0, 0, 0), handle, vLamp);
  valve.position.x = 2;

  const seal = named('seal-ring', new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 8, 20).rotateY(Math.PI / 2), mat('#1f1f1f')));
  const port = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10).rotateX(Math.PI / 2), steel);
  port.position.set(0.06, 0, 0.12);
  const pLamp = named('port-lamp', box(0.06, 0.06, 0.02, lampMat()));
  pLamp.position.set(0.06, 0, 0.19);
  const fl1 = cylX(0.14, 0.04, steel), fl2 = cylX(0.14, 0.04, steel);
  fl1.position.x = -0.04;
  fl2.position.x = 0.04;
  const flange = named('pipe-flange', fl1, fl2, seal, port, pLamp);
  flange.position.x = 3;

  const leaf = (name, x) => {
    const g = named(name, box(0.8, 2.1, 0.08, mat('#8f9a94', { metalness: 0.5 }), 0, 1.05, 0),
      box(0.8, 0.08, 0.09, mat(C.yellow), 0, 1.6, 0));
    g.position.x = x;
    return g;
  };
  const dLamp = named('door-lamp', box(0.6, 0.08, 0.04, lampMat()));
  dLamp.position.set(0, 2.3, 0.16);
  const door = named('airlock-door',
    box(0.12, 2.4, 0.3, trim, -0.85, 1.2, 0),
    box(0.12, 2.4, 0.3, trim, 0.85, 1.2, 0),
    box(1.82, 0.2, 0.3, trim, 0, 2.5, 0),
    box(1.6, 0.04, 0.3, mat(C.yellow), 0, 0.02, 0),
    leaf('door-left', -0.4), leaf('door-right', 0.4), dLamp);
  door.position.x = 5;

  const btn = named('door-button', box(0.12, 0.05, 0.12, lampMat()));
  btn.position.set(0, 1.05, 0.12);
  const gauge = named('pressure-gauge', box(0.22, 0.1, 0.02, lampMat()));
  gauge.position.set(0, 1.3, 0.12);
  const panel = named('door-panel', box(0.3, 1.45, 0.2, body, 0, 0.725, 0), btn, gauge);
  panel.position.x = 7;

  root.add(tank, pipe, valve, flange, door, panel);
  return root;
}

export function sunTrackerPlaceholder() {
  // 根節點（程式各自複製來擺，正面朝 +Z）：
  // tracker-gearbox：追日齒輪箱，原點在箱底正面中心往後 0.36（箱體中心線）。四個 shaft-* 是軸端
  //   （齒輪背面貼的位置），高 0.62、z +0.36；A1 x -1.05、A2 x -0.6、B1 x +0.6、B2 x +1.05。
  // gear-NN：NN 齒的齒輪，原點在背面的軸孔中心，往 +Z 厚 0.07，半徑 NN × 0.0075。gear-15-worn、gear-45-worn 是磨損版。
  // gear-rack：齒輪架，原點在底面中心；rack-hook-1…7 是掛鉤（齒輪背面貼的位置），間距 0.72、高 0.52、z +0.25。
  // solar-panel：太陽板支柱，原點在底面中心；panel-yaw 在柱頂繞 Y 轉，panel-lamp 是板上的燈。
  const root = new THREE.Group();
  const trim = mat(C.graphite), body = mat(C.teal), steel = mat('#4a5257', { metalness: 0.6, roughness: 0.45 });
  const brass = mat('#b48a3c', { metalness: 0.7, roughness: 0.4 });

  // ---- 齒輪箱 ----
  const shaft = (name, x) => {
    const n = named(name);
    n.position.set(x, 0.62, 0.36);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.26, 12).rotateX(Math.PI / 2), steel);
    rod.position.z = -0.08;
    n.add(rod);
    return n;
  };
  const lamp = named('gearbox-lamp', box(0.5, 0.06, 0.03, lampMat()));
  lamp.position.set(0, 1.32, 0.2);
  const gearbox = named('tracker-gearbox',
    box(3.1, 0.3, 0.6, trim, 0, 0.15, 0),
    box(3.1, 1.25, 0.12, body, 0, 0.88, -0.24),
    box(0.5, 0.5, 0.5, mat(C.copper, { metalness: 0.6 }), -1.55, 0.62, 0.02),
    box(1.2, 0.08, 0.08, steel, 0, 0.62, 0.2),
    lamp,
    shaft('shaft-a1', -1.05), shaft('shaft-a2', -0.6), shaft('shaft-b1', 0.6), shaft('shaft-b2', 1.05));
  gearbox.position.x = 0;

  // ---- 齒輪：圓盤加一圈齒，背面原點 ----
  const gear = (teeth, worn) => {
    const r = teeth * 0.0075;
    const g = named(`gear-${teeth}${worn ? '-worn' : ''}`);
    const m = worn ? mat('#8a6a35', { metalness: 0.6, roughness: 0.6 }) : brass;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.02, r - 0.02, 0.07, 32).rotateX(Math.PI / 2), m);
    disc.position.z = 0.035;
    g.add(disc);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 12).rotateX(Math.PI / 2), steel);
    hub.position.z = 0.045;
    g.add(hub);
    for (let i = 0; i < teeth; i++) {
      if (worn && i % 7 === 3) continue; // 缺角
      const a = (i / teeth) * Math.PI * 2;
      const tooth = box(0.03, 0.035, 0.07, m, Math.cos(a) * (r - 0.005), Math.sin(a) * (r - 0.005), 0.035);
      tooth.rotation.z = a;
      g.add(tooth);
    }
    g.position.set(3 + teeth * 0.02, 1, 0);
    return g;
  };
  const gears = [12, 15, 20, 24, 30, 36, 40, 45, 48].map((t) => gear(t, false));
  gears.push(gear(15, true), gear(45, true));

  // ---- 齒輪架 ----
  const hooks = Array.from({ length: 7 }, (_, i) => {
    const h = named(`rack-hook-${i + 1}`);
    h.position.set((i - 3) * 0.72, 0.52, 0.25);
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8).rotateX(Math.PI / 2), steel);
    peg.position.z = -0.05;
    h.add(peg);
    return h;
  });
  const rack = named('gear-rack',
    box(4.9, 0.08, 0.4, trim, 0, 0.04, 0),
    box(4.9, 1.0, 0.06, mat('#3b4449'), 0, 0.55, 0.1),
    box(0.08, 1.1, 0.3, trim, -2.45, 0.55, 0), box(0.08, 1.1, 0.3, trim, 2.45, 0.55, 0),
    ...hooks);
  rack.position.x = -6;

  // ---- 太陽板 ----
  const pLamp = named('panel-lamp', box(0.14, 0.06, 0.03, lampMat()));
  pLamp.position.set(0, 0.05, 0.12);
  const panelYaw = named('panel-yaw',
    box(1.8, 1.1, 0.06, mat('#1d3a5c', { metalness: 0.3, roughness: 0.3 }), 0, 0.3, 0.05),
    box(1.86, 0.06, 0.08, steel, 0, 0.86, 0.05), pLamp);
  panelYaw.position.y = 2.2;
  panelYaw.children[0].rotation.x = -0.5;
  const solar = named('solar-panel',
    box(0.4, 0.1, 0.4, trim, 0, 0.05, 0),
    new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 12), steel).translateY(1.1),
    panelYaw);
  solar.position.x = 8;

  root.add(gearbox, rack, solar, ...gears);
  return root;
}

export function wallHarnessPlaceholder() {
  // 根節點（程式各自複製來擺，正面朝 +Z，貼後牆）：
  // harness-source：配電端子箱，原點在底面中心。harness-cable：線束，原點在左端、高度中心，沿 +X 長 1 m（程式拉長）。
  // junction-box：接線盒，原點在底面中心；box-lid 鉸鏈在上緣，程式繞 X 往上掀；裡面 connector-a、connector-b 兩個六芯接頭；box-lamp 是正面的燈。
  // lamp-panel：燈號盤，原點在底面中心；panel-switch 送電開關、panel-lamp 狀態燈。
  // wall-lamp：牆上的燈號，原點在背面中心；wall-lamp-light 是燈罩（單獨材質）。
  const root = new THREE.Group();
  const trim = mat(C.graphite), body = mat(C.teal), steel = mat('#4a5257', { metalness: 0.6, roughness: 0.45 });
  const rubber = mat('#24272a', { roughness: 0.8 });

  const source = named('harness-source',
    box(0.7, 1.4, 0.4, trim, 0, 0.7, 0), box(0.6, 0.5, 0.04, body, 0, 1.0, 0.21),
    box(0.4, 0.06, 0.05, mat(C.yellow), 0, 1.32, 0.22));

  const cableMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 12).rotateZ(Math.PI / 2), rubber);
  cableMesh.position.x = 0.5;
  const cable = named('harness-cable', cableMesh);
  cable.position.x = 2;

  const lid = named('box-lid', box(0.56, 0.5, 0.05, body, 0, -0.25, 0.025));
  lid.position.set(0, 1.27, 0.2);
  const bLamp = named('box-lamp', box(0.12, 0.05, 0.02, lampMat()));
  bLamp.position.set(0, 1.35, 0.23);
  const connA = named('connector-a', box(0.16, 0.12, 0.1, mat('#d9d4ba'), -0.12, 1.0, 0.1));
  const connB = named('connector-b', box(0.16, 0.12, 0.1, mat('#d9d4ba'), 0.12, 1.0, 0.1));
  const jbox = named('junction-box',
    box(0.6, 0.56, 0.36, trim, 0, 1.0, 0),
    box(0.1, 0.72, 0.1, steel, 0, 0.36, -0.05),
    lid, bLamp, connA, connB);
  jbox.position.x = 4;

  const swNode = named('panel-switch', box(0.14, 0.08, 0.1, lampMat()));
  swNode.position.set(0, 1.05, 0.22);
  const pLamp = named('panel-lamp', box(0.5, 0.08, 0.03, lampMat()));
  pLamp.position.set(0, 1.45, 0.21);
  const panel = named('lamp-panel', box(0.8, 1.6, 0.4, body, 0, 0.8, 0), box(0.82, 0.08, 0.42, mat(C.yellow), 0, 1.62, 0), swNode, pLamp);
  panel.position.x = 6;

  const light = named('wall-lamp-light', new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), lampMat()));
  light.position.z = 0.08;
  const wallLamp = named('wall-lamp', box(0.26, 0.26, 0.08, trim, 0, 0, 0.04), light);
  wallLamp.position.x = 8;

  root.add(source, cable, jbox, panel, wallLamp);
  return root;
}

export function rotorSyncPlaceholder() {
  // 根節點（程式各自複製來擺，正面朝 +Z）：
  // rotor-frame：雙轉子，原點在地面、轉軸正下方的中點；轉軸沿 X、高 1.1。
  //   rotor-w、rotor-e：轉子鼓（中心 x ∓2.3，半徑 0.8，長 1.6），程式繞 X 轉；鼓上 12 道刻線，
  //   chalk-w、chalk-e 是鼓頂的粉筆記號（鼓的子節點，程式會轉 chalk-e 偏一格）；
  //   clutch-w、clutch-e：兩端的離合器套環（x ∓4.0），分離時程式往外滑 0.12；
  //   wheel-w、wheel-e：鼓前方的手輪（轉軸沿 Z），程式繞 Z 轉；
  //   sleeve-w、sleeve-e：中間聯軸器的兩半套筒，沒接合時往兩側退開 0.16；
  //   phase-meter：聯軸器上方的相位錶，meter-needle 繞 Z 轉，meter-lamp 是燈。
  // sync-console：空載試轉控制台，trial-button、trial-lamp。couple-lever：接軌桿，lever-arm 繞 X 往前拉下、lever-lamp。
  const root = new THREE.Group();
  const trim = mat(C.graphite), body = mat(C.teal), steel = mat('#4a5257', { metalness: 0.6, roughness: 0.45 });
  const copper = mat(C.copper, { metalness: 0.6, roughness: 0.4 });
  const cylX = (r, len, m) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 28).rotateZ(Math.PI / 2), m);
  const Y = 1.1;

  const drum = (side, x) => {
    const g = named(`rotor-${side}`, cylX(0.8, 1.6, copper));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const tick = box(1.62, 0.03, 0.05, trim, 0, Math.cos(a) * 0.8, Math.sin(a) * 0.8);
      tick.rotation.x = -a;
      g.add(tick);
    }
    const chalk = named(`chalk-${side}`, box(0.5, 0.04, 0.12, mat('#f2f0e6'), 0, 0.81, 0));
    g.add(chalk);
    g.position.set(x, Y, 0);
    return g;
  };
  const clutch = (side, x) => {
    const g = named(`clutch-${side}`, cylX(0.42, 0.3, body), box(0.08, 0.5, 0.08, mat(C.yellow), 0, 0.5, 0.3));
    g.position.set(x, Y, 0);
    return g;
  };
  const wheel = (side, x) => {
    const g = named(`wheel-${side}`);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 24), mat('#c0392b'));
    g.add(rim, box(0.44, 0.04, 0.04, mat('#c0392b')), box(0.06, 0.06, 0.12, mat(C.yellow), 0.22, 0, 0.04));
    g.position.set(x, 0.55, 0.95);
    return g;
  };
  const sleeve = (side, x) => {
    const g = named(`sleeve-${side}`, cylX(0.32, 0.4, steel));
    g.position.set(x, Y, 0);
    return g;
  };
  const needle = named('meter-needle', box(0.03, 0.2, 0.02, mat('#f2f0e6'), 0, 0.1, 0));
  needle.position.set(0, 0, 0.06);
  const mLamp = named('meter-lamp', box(0.3, 0.05, 0.03, lampMat()));
  mLamp.position.set(0, -0.22, 0.06);
  const meter = named('phase-meter', box(0.55, 0.5, 0.1, trim, 0, 0, 0), new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), mat('#d9d4ba')).translateZ(0.051), needle, mLamp);
  meter.position.set(0, Y + 0.75, 0.15);
  const pedestal = (x) => box(0.3, Y, 0.6, trim, x, Y / 2, 0);
  const frame = named('rotor-frame',
    box(9.4, 0.2, 1.3, trim, 0, 0.1, 0),
    pedestal(-4.5), pedestal(-0.9), pedestal(0.9), pedestal(4.5),
    cylX(0.12, 9.0, steel).translateY(Y),
    box(0.06, 0.25, 0.06, mat('#f2f0e6'), -2.3, Y + 0.95, 0), box(0.06, 0.25, 0.06, mat('#f2f0e6'), 2.3, Y + 0.95, 0),
    box(0.08, 0.6, 0.08, trim, 0, Y + 0.3, 0.15),
    drum('w', -2.3), drum('e', 2.3), clutch('w', -4.0), clutch('e', 4.0),
    wheel('w', -2.3), wheel('e', 2.3), box(0.1, 0.5, 0.5, trim, -2.3, 0.3, 0.75), box(0.1, 0.5, 0.5, trim, 2.3, 0.3, 0.75),
    sleeve('w', -0.24), sleeve('e', 0.24), meter);

  const btn = named('trial-button', box(0.14, 0.05, 0.14, lampMat()));
  btn.position.set(0, 1.02, 0.08);
  const tLamp = named('trial-lamp', box(0.4, 0.08, 0.03, lampMat()));
  tLamp.position.set(0, 1.3, 0.21);
  const sc = named('sync-console', box(0.6, 1.0, 0.45, body, 0, 0.5, 0), box(0.6, 0.4, 0.06, trim, 0, 1.25, 0.18), btn, tLamp);
  sc.position.x = 7;

  const arm = named('lever-arm', box(0.06, 0.7, 0.06, steel, 0, 0.35, 0), box(0.16, 0.1, 0.1, mat('#c0392b'), 0, 0.72, 0));
  arm.position.set(0, 0.9, 0.12);
  arm.rotation.x = 0.0;
  const lLamp = named('lever-lamp', box(0.3, 0.06, 0.03, lampMat()));
  lLamp.position.set(0, 0.75, 0.24);
  const lv = named('couple-lever', box(0.5, 0.9, 0.45, trim, 0, 0.45, 0), arm, lLamp);
  lv.position.x = 9;

  root.add(frame, sc, lv);
  return root;
}

export function clutchPackPlaceholder() {
  // 根節點（程式各自複製來擺，正面朝 +Z）：
  // clutch-housing：離合器組機座，原點在底面中心。軸高 0.8、朝 +Z 伸出；pack-shaft 是軸（程式繞 Z 轉）。
  //   layer-1…5：五層零件的位置（零件背面貼的地方），從裡到外 z +0.28 起每層 +0.075；pack-lamp 是燈。
  // parts-rack：零件架，原點在底面中心；rack-hook-1…8 是掛鉤（零件背面貼的位置），間距 0.64、高 0.6、z +0.25。
  // scrap-bin：報廢箱，原點在底面中心，上面開口；bin-drop 是丟進去的零件落下的位置。
  // clutch-cover、pressure-plate、friction-disc、steel-plate：零件，原點在背面中心，厚度往 +Z。
  const root = new THREE.Group();
  const trim = mat(C.graphite), body = mat(C.teal), steel = mat('#8a949a', { metalness: 0.7, roughness: 0.35 });
  const disc = (r, t, m, z = 0) => {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, t, 32).rotateX(Math.PI / 2), m);
    d.position.z = z + t / 2;
    d.castShadow = d.receiveShadow = true;
    return d;
  };
  const Y = 0.8;

  // ---- 機座 ----
  const shaft = named('pack-shaft', disc(0.07, 0.86, steel, -0.2), disc(0.14, 0.08, trim, 0.18));
  shaft.position.y = Y;
  const layers = Array.from({ length: 5 }, (_, i) => {
    const l = named(`layer-${i + 1}`);
    l.position.set(0, Y, 0.28 + i * 0.075);
    return l;
  });
  const pLamp = named('pack-lamp', box(0.3, 0.06, 0.03, lampMat()));
  pLamp.position.set(0, 1.42, -0.14);
  const housing = named('clutch-housing',
    box(1.1, 0.12, 1.2, trim, 0, 0.06, 0),
    box(0.9, 1.3, 0.38, body, 0, 0.71, -0.36),
    box(0.95, 0.1, 0.42, mat(C.yellow), 0, 1.4, -0.36),
    shaft, pLamp, ...layers);
  housing.position.x = -4;

  // ---- 零件架 ----
  const hooks = Array.from({ length: 8 }, (_, i) => {
    const h = named(`rack-hook-${i + 1}`);
    h.position.set((i - 3.5) * 0.64, 0.6, 0.25);
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8).rotateX(Math.PI / 2), steel);
    peg.position.z = -0.05;
    h.add(peg);
    return h;
  });
  const rack = named('parts-rack',
    box(5.2, 0.08, 0.4, trim, 0, 0.04, 0),
    box(5.2, 1.1, 0.06, mat('#3b4449'), 0, 0.6, 0.1),
    box(0.08, 1.2, 0.3, trim, -2.6, 0.6, 0), box(0.08, 1.2, 0.3, trim, 2.6, 0.6, 0),
    box(1.92, 0.05, 0.02, mat(C.yellow), 1.6, 1.12, 0.14), // 備品區（第 6–8 格）的黃色標示
    ...hooks);
  rack.position.x = 3;

  // ---- 報廢箱 ----
  const red = mat('#8c3a2e');
  const drop = named('bin-drop');
  drop.position.set(0, 0.22, 0);
  const bin = named('scrap-bin',
    box(0.68, 0.06, 0.68, trim, 0, 0.03, 0),
    box(0.68, 0.62, 0.05, red, 0, 0.31, -0.315), box(0.68, 0.62, 0.05, red, 0, 0.31, 0.315),
    box(0.05, 0.62, 0.68, red, -0.315, 0.31, 0), box(0.05, 0.62, 0.68, red, 0.315, 0.31, 0),
    box(0.4, 0.08, 0.01, mat(C.yellow), 0, 0.45, 0.345),
    drop);
  bin.position.x = 7;

  // ---- 零件（一片片沿 +Z 疊） ----
  const mark = (r, t, m) => box(0.05, 0.08, 0.01, m, 0, r - 0.06, t + 0.005); // 看得出轉動的記號
  const cover = named('clutch-cover', disc(0.3, 0.06, trim), disc(0.1, 0.03, steel, 0.06), mark(0.3, 0.06, mat(C.yellow)));
  const plate = named('pressure-plate', disc(0.29, 0.05, steel), mark(0.29, 0.05, trim));
  const friction = named('friction-disc', disc(0.28, 0.035, mat('#5a4636', { roughness: 0.9 })), disc(0.12, 0.037, steel), mark(0.28, 0.035, mat(C.cream)));
  const steelPlate = named('steel-plate', disc(0.27, 0.025, mat('#b5bcc0', { metalness: 0.8, roughness: 0.3 })), mark(0.27, 0.025, trim));
  [cover, plate, friction, steelPlate].forEach((m, i) => m.position.set(9 + i * 0.8, 1, 0));

  root.add(housing, rack, bin, cover, plate, friction, steelPlate);
  return root;
}

export function stationBackdropsPlaceholder() {
  // 背景房間的佈景（規格 026）。根節點：generator（原點底面中心，沿 X 3.2 長）、charge-pad（原點頂面中心）、
  // charger-kiosk、service-door（原點門口底面中心）、battery-cabinet（原點底面中心）。
  const root = new THREE.Group();
  const body = mat(C.teal), trim = mat(C.graphite), copper = mat(C.copper, { metalness: 0.8, roughness: 0.35 });
  const cylX = (r, len, m) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 24).rotateZ(Math.PI / 2), m);
  const lamp = (name, w, h, x, y, z) => {
    const l = named(name, box(w, h, 0.03, lampMat()));
    l.position.set(x, y, z);
    return l;
  };
  const rotor = named('generator-rotor', cylX(0.5, 1.2, copper));
  rotor.position.y = 0.85;
  const generator = named('generator',
    box(3.2, 0.2, 1.5, trim, 0, 0.1, 0),
    box(0.9, 1.5, 1.3, body, -1.1, 0.85, 0), box(0.9, 1.5, 1.3, body, 1.1, 0.85, 0),
    rotor, lamp('generator-lamp', 0.4, 0.08, -1.1, 1.45, 0.66));
  generator.position.x = -6;
  const pad = named('charge-pad', box(1.2, 0.06, 1.2, trim, 0, -0.03, 0));
  const padLamp = named('pad-lamp', box(1.24, 0.02, 1.24, lampMat()));
  padLamp.position.y = -0.04;
  pad.add(padLamp);
  pad.position.x = -2;
  const kiosk = named('charger-kiosk', box(0.55, 1.3, 0.45, body, 0, 0.65, 0), lamp('charger-screen', 0.3, 0.22, 0, 1.0, 0.235));
  kiosk.position.x = 0;
  const door = named('service-door', box(1.4, 2.2, 0.1, trim, 0, 1.1, 0), box(1.0, 1.9, 0.12, mat('#4a5257'), 0, 0.95, 0.02), lamp('service-door-lamp', 0.5, 0.08, 0, 2.1, 0.07));
  door.position.x = 2;
  const cabinet = named('battery-cabinet', box(0.8, 1.8, 0.6, mat('#5a646b'), 0, 0.9, 0), lamp('cabinet-lamp', 0.4, 0.4, 0, 1.35, 0.31));
  cabinet.position.x = 4;
  root.add(generator, pad, kiosk, door, cabinet);
  return root;
}
