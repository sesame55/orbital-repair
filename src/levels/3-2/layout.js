// 關卡 3-2 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
// 外壁的艙門間：沿後牆一條供氣管，左邊是儲氣槽，往右經過四段管路（中間有隔離閥 V1–V4、
// 每段一個法蘭和量測口）接到右邊的氣密艙門；艙門右邊是控制盤。

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95 };
const FRONT_Z = 3.05;

// 供氣管（規格 022）：管中心沿 x，z = -2.7、高 0.95
export const PIPE = { z: -2.7, y: 0.95, x0: -4.6, x1: 2.95 };
export const VALVE_X = { v1: -4.0, v2: -2.0, v3: 0.0, v4: 2.0 };
export const PORT_X = { p1: -3.0, p2: -1.0, p3: 1.0, p4: 2.55 };
export const TANK = { x: -4.95, z: -2.5, half: 0.4 };
// 氣密艙門：門框 x 2.95–4.65，門板往左右滑開；控制盤在右邊牆上
export const DOOR = { x: 3.8, z: -2.85, halfX: 0.85, halfZ: 0.25 };
export const PANEL = { x: 5.0, z: -2.8, halfX: 0.2, halfZ: 0.15 };
export const START = { x: -4.2, z: 2.0 };

export const WINDOW = [-1.6, 0.4];
export const GUIDE_DOOR = [[START.x + 0.6, START.z - 0.2], [1.5, 0.6], [PANEL.x, -1.6]];
export const RAILS = [{ x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z }];
export const PROPS = [
  { x: 5.0, z: 2.25, halfX: 0.42, halfZ: 0.36, h: 0.62 },
  { x: 4.2, z: 2.4, halfX: 0.3, halfZ: 0.28, h: 0.45 },
];

/** 定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E／Q。全部面向後牆。 */
const SPOT_Z = -1.9;
export const SPOTS = [
  ...Object.entries({ ...VALVE_X, ...PORT_X }).map(([id, x]) => ({ id, x, z: SPOT_Z, faceX: x, faceZ: PIPE.z })),
  { id: 'door', x: PANEL.x, z: SPOT_Z, faceX: PANEL.x, faceZ: PANEL.z },
].sort((a, b) => a.x - b.x);
const SPOT_RADIUS = 0.26;

export function nearestSpot(pos) {
  let best = null, bestD = SPOT_RADIUS;
  for (const spot of SPOTS) {
    const d = Math.hypot(pos.x - spot.x, pos.z - spot.z);
    if (d < bestD) [best, bestD] = [spot, d];
  }
  return best;
}

// 維修區：沿著管路（管路很長，鏡頭拉得比較遠）
export const ZONES = [{ x: 0.4, z: -1.0, radius: 4.9, focus: { x: 0.4, z: -2.2, y: 0.9, zoom: 0.28 } }];
export const zoneAt = (pos) => ZONES.find((zn) => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.radius) ?? null;

const ROBOT_R = 0.38;
const OBSTACLES = [
  { x: (PIPE.x0 + PIPE.x1) / 2, z: -2.7, halfX: (PIPE.x1 - PIPE.x0) / 2, halfZ: 0.25 }, // 管路、閥、法蘭
  { x: TANK.x, z: TANK.z, halfX: TANK.half, halfZ: TANK.half },
  DOOR,
  PANEL,
  ...PROPS,
];

export function walkable(x, z) {
  if (x < ROOM.minX || x > ROOM.maxX || z < ROOM.minZ || z > ROOM.maxZ) return false;
  for (const o of OBSTACLES) {
    if (Math.abs(x - o.x) < o.halfX + ROBOT_R && Math.abs(z - o.z) < o.halfZ + ROBOT_R) return false;
  }
  return true;
}

/** 站在地上的設備：畫接觸陰影用（貨箱和牆腳由 room.js 加；管路架高、控制盤掛在牆上，不加）。 */
export const FOOTPRINTS = [TANK, DOOR];
