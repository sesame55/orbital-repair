// 關卡 2-3 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
// 貨運層：中間偏後是分揀機械臂（底座前面三個接線盒），右邊是取件台，
// 後方一圈三個籃子；右前方是校準盤和控制台。
//
// 角度 θ 從 +X 往後（-Z）量：位置 = 底座 + R ×（cos θ, -sin θ）；底座 rotation.y = θ 時手臂朝那個方向。

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95 };
const FRONT_Z = 3.05;

const DEG = Math.PI / 180;
export const ARM = { x: 0.6, z: -1.4, half: 0.6, reach: 1.4 };
export const polar = (deg, r) => ({ x: ARM.x + r * Math.cos(deg * DEG), z: ARM.z - r * Math.sin(deg * DEG) });

// 取件台在 θ = 0，三個籃子在 θ = 60、120、180（每個貨箱顏色對一個籃子）
export const PICKUP = { deg: 0, ...polar(0, ARM.reach), half: 0.32, top: 0.5 };
export const BINS = [60, 120, 180].map((deg, i) => ({ id: i, deg, ...polar(deg, ARM.reach), half: 0.28, h: 0.55 }));
// 接線盒在底座前方三個方向（模型裡的角度）
export const JUNCTION_DEG = { j1: -130, j2: -90, j3: -50 };

// 校準盤（規格 019）與試運轉控制台（沿用 006）
export const PANEL = { x: 2.7, z: 0.2, half: 0.2 };
export const CONSOLE = { x: 3.6, z: 0.2, half: 0.2 };
export const START = { x: -4.0, z: 1.6 };

export const WINDOW = [-5.4, -3.4];
export const GUIDE_CONSOLE = [[START.x + 0.6, START.z - 0.1], [1.2, 1.5], [CONSOLE.x, CONSOLE.z + 1.0]];
export const RAILS = [{ x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z }];
export const PROPS = [
  { x: 5.25, z: 2.3, halfX: 0.42, halfZ: 0.36, h: 0.62 },
  { x: 4.45, z: 2.42, halfX: 0.3, halfZ: 0.28, h: 0.45 },
];

/** 定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E／Q。 */
const J_REACH = 1.45;
export const SPOTS = [
  ...Object.entries(JUNCTION_DEG).map(([id, deg]) => ({ id, ...polar(deg, J_REACH), faceX: ARM.x, faceZ: ARM.z })),
  { id: 'thermal', x: ARM.x, z: ARM.z + 2.4, faceX: ARM.x, faceZ: ARM.z },
  { id: 'zero', x: PANEL.x, z: PANEL.z + 0.75, faceX: PANEL.x, faceZ: PANEL.z },
  { id: 'console', x: CONSOLE.x, z: CONSOLE.z + 0.75, faceX: CONSOLE.x, faceZ: CONSOLE.z },
];
const SPOT_RADIUS = 0.35;

export function nearestSpot(pos) {
  let best = null, bestD = SPOT_RADIUS;
  for (const spot of SPOTS) {
    const d = Math.hypot(pos.x - spot.x, pos.z - spot.z);
    if (d < bestD) [best, bestD] = [spot, d];
  }
  return best;
}

// 維修區：機械臂前面（拉近看馬達溫度）
export const ZONES = [{ x: ARM.x + 0.4, z: -0.3, radius: 3.0, focus: { x: ARM.x, z: -1.2 } }];
export const zoneAt = (pos) => ZONES.find((zn) => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.radius) ?? null;

const ROBOT_R = 0.38;
const OBSTACLES = [
  { x: ARM.x, z: ARM.z, halfX: ARM.half, halfZ: ARM.half },
  { x: PICKUP.x, z: PICKUP.z, halfX: PICKUP.half, halfZ: PICKUP.half },
  ...BINS.map((b) => ({ x: b.x, z: b.z, halfX: b.half, halfZ: b.half })),
  { x: PANEL.x, z: PANEL.z, halfX: PANEL.half, halfZ: PANEL.half },
  { x: CONSOLE.x, z: CONSOLE.z, halfX: CONSOLE.half, halfZ: CONSOLE.half },
  ...PROPS,
];

/** 接觸陰影：每件設備在地上的底面。最後三塊是後牆和兩面側牆的牆腳。 */
export const FOOTPRINTS = [
  { ...ARM, halfX: ARM.half, halfZ: ARM.half, round: 0.35, soft: 0.5, strength: 0.7 },
  ...[PICKUP, ...BINS, PANEL, CONSOLE].map(({ x, z, half }) => ({ x, z, halfX: half, halfZ: half })),
  ...PROPS.map(({ x, z, halfX, halfZ }) => ({ x, z, halfX, halfZ })),
  { x: 0, z: ROOM.wallZ - 0.1, halfX: ROOM.halfWidth, halfZ: 0.1, soft: 0.8, strength: 0.5 },
  ...[-1, 1].map((s) => ({ x: s * ROOM.halfWidth, z: 0, halfX: 0.05, halfZ: 3.0, soft: 0.6, strength: 0.5 })),
];

export function walkable(x, z) {
  if (x < ROOM.minX || x > ROOM.maxX || z < ROOM.minZ || z > ROOM.maxZ) return false;
  for (const o of OBSTACLES) {
    if (Math.abs(x - o.x) < o.halfX + ROBOT_R && Math.abs(z - o.z) < o.halfZ + ROBOT_R) return false;
  }
  return true;
}
