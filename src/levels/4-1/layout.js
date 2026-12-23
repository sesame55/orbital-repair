// 關卡 4-1 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
// 轉軌站的轉子間：後牆前面一組沿 x 同軸的雙轉子——左邊舊轉子、右邊新轉子，中間聯軸器和相位錶，
// 兩端各一個離合器。左前方是空載試轉控制台，右前方是接軌桿。

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95 };
const FRONT_Z = 3.05;

// 雙轉子（規格 028）：轉軸沿 x，高 1.1、z −2.3；轉子鼓半徑 0.8
export const ROTOR = { y: 1.1, z: -2.3, radius: 0.8 };
export const ROTOR_X = { w: -2.3, e: 2.3 }; // 兩個轉子鼓的中心
export const PART_X = { 'w-clutch': -4.25, 'w-wheel': -2.3, meter: 0, 'e-wheel': 2.3, 'e-clutch': 4.25 };
export const UNIT = { x: 0, z: -2.25, halfX: 4.75, halfZ: 0.7 }; // 整組（含離合器、手輪）的碰撞範圍
export const CONSOLE = { x: -4.1, z: 1.0, half: 0.3 };
export const LEVER = { x: 4.1, z: 1.0, half: 0.3 };
export const START = { x: -2.2, z: 1.9 };

export const WINDOW = [-1.4, 1.4];
export const GUIDE_CONSOLE = [[START.x - 0.4, START.z - 0.5], [CONSOLE.x + 0.6, CONSOLE.z + 0.9]];
export const RAILS = [{ x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z }];
export const PROPS = [
  { x: 0.6, z: 2.35, halfX: 0.42, halfZ: 0.3, h: 0.62 },
  { x: -0.4, z: 2.4, halfX: 0.3, halfZ: 0.25, h: 0.45 },
];

/** 定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E／Q。轉子那排面向後牆，控制台和接軌桿面向前方的設備。 */
const UNIT_SPOT_Z = UNIT.z + UNIT.halfZ + 0.55;
export const SPOTS = [
  ...Object.entries(PART_X).map(([id, x]) => ({ id, x, z: UNIT_SPOT_Z, faceX: x, faceZ: ROTOR.z })),
  { id: 'console', x: CONSOLE.x, z: CONSOLE.z + 0.8, faceX: CONSOLE.x, faceZ: CONSOLE.z },
  { id: 'lever', x: LEVER.x, z: LEVER.z + 0.8, faceX: LEVER.x, faceZ: LEVER.z },
];
const SPOT_RADIUS = 0.4;

export function nearestSpot(pos) {
  let best = null, bestD = SPOT_RADIUS;
  for (const spot of SPOTS) {
    const d = Math.hypot(pos.x - spot.x, pos.z - spot.z);
    if (d < bestD) [best, bestD] = [spot, d];
  }
  return best;
}

// 維修區：整組轉子加上前方的控制台和接軌桿
export const ZONES = [{ x: 0, z: -0.4, radius: 5.4, focus: { x: 0, z: -1.6, y: 1.0, zoom: 0.28 } }];
export const zoneAt = (pos) => ZONES.find((zn) => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.radius) ?? null;

const ROBOT_R = 0.38;
const OBSTACLES = [
  UNIT,
  { x: CONSOLE.x, z: CONSOLE.z, halfX: CONSOLE.half, halfZ: CONSOLE.half },
  { x: LEVER.x, z: LEVER.z, halfX: LEVER.half, halfZ: LEVER.half },
  ...PROPS,
];

export function walkable(x, z) {
  if (x < ROOM.minX || x > ROOM.maxX || z < ROOM.minZ || z > ROOM.maxZ) return false;
  for (const o of OBSTACLES) {
    if (Math.abs(x - o.x) < o.halfX + ROBOT_R && Math.abs(z - o.z) < o.halfZ + ROBOT_R) return false;
  }
  return true;
}

/** 站在地上的設備：畫接觸陰影用（貨箱和牆腳由 room.js 加）。 */
export const FOOTPRINTS = [UNIT, CONSOLE, LEVER];

/** 牆上的裝飾掛件（env-kit）：[零件, x, 底邊 y]。轉子擋住大半面牆。 */
export const DECOR = { items: [['warning-sign', -3.35, 2.15], ['warning-sign', 3.35, 2.15]] };
