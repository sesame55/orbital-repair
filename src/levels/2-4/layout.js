// 關卡 2-4 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
// 貨運層：後牆左邊是電池冷藏櫃，右邊靠牆是冷凝器（三片散熱片、兩個風扇，前面蓋著檢修面板）。

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95 };
const FRONT_Z = 3.05;

// 冷藏櫃與冷凝器（規格 020）。冷凝器原點在地面、正面中心往後 0.4（機身中心）；正面在 z = +0.4。
export const COOLER = { x: -3.3, z: -2.45, halfX: 1.0, halfZ: 0.45 };
export const UNIT = {
  x: 0.6, z: -2.25, halfX: 1.8, halfZ: 0.4,
  // 散熱片三片、風扇兩個在正面的 x 位置（相對機身中心）
  partX: { fin1: -1.35, fin2: -0.65, fin3: 0.05, fanA: 0.75, fanB: 1.45 },
};
export const START = { x: -4.0, z: 1.6 };

// 舷窗在冷凝器右邊的空牆：過關時首班車停在窗外，前面沒有設備擋住
export const WINDOW = [2.7, 5.7];
export const GUIDE_UNIT = [[START.x + 0.6, START.z - 0.1], [-0.5, 0.6], [UNIT.x, 0.6]];
export const RAILS = [{ x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z }];
export const PROPS = [
  { x: 5.25, z: 2.3, halfX: 0.42, halfZ: 0.36, h: 0.62 },
  { x: 4.45, z: 2.42, halfX: 0.3, halfZ: 0.28, h: 0.45, kind: 'barrel' },
];

/** 定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E／Q。 */
const FRONT_FACE = UNIT.z + UNIT.halfZ;
export const SPOTS = [
  ...Object.entries(UNIT.partX).map(([id, dx]) => ({ id, x: UNIT.x + dx, z: FRONT_FACE + 0.75, faceX: UNIT.x + dx, faceZ: UNIT.z })),
  { id: 'thermal', x: UNIT.x - 0.3, z: FRONT_FACE + 2.3, faceX: UNIT.x - 0.3, faceZ: UNIT.z },
];
const SPOT_RADIUS = 0.3;

export function nearestSpot(pos) {
  let best = null, bestD = SPOT_RADIUS;
  for (const spot of SPOTS) {
    const d = Math.hypot(pos.x - spot.x, pos.z - spot.z);
    if (d < bestD) [best, bestD] = [spot, d];
  }
  return best;
}

// 維修區：冷凝器前面（拉近看散熱片溫度）
export const ZONES = [{ x: UNIT.x, z: -0.2, radius: 2.8, focus: { x: UNIT.x, z: -1.6, y: 0.5 } }];
export const zoneAt = (pos) => ZONES.find((zn) => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.radius) ?? null;

const ROBOT_R = 0.38;
const OBSTACLES = [COOLER, UNIT, ...PROPS];

export function walkable(x, z) {
  if (x < ROOM.minX || x > ROOM.maxX || z < ROOM.minZ || z > ROOM.maxZ) return false;
  for (const o of OBSTACLES) {
    if (Math.abs(x - o.x) < o.halfX + ROBOT_R && Math.abs(z - o.z) < o.halfZ + ROBOT_R) return false;
  }
  return true;
}

/** 站在地上的設備：畫接觸陰影用（貨箱和牆腳由 room.js 加）。 */
export const FOOTPRINTS = [COOLER, UNIT];

/** 牆上的裝飾掛件（env-kit）：[零件, x, 底邊 y]。 */
export const DECOR = { tray: [-5.6, 2.4, 2.62], items: [['gauge-panel', 1.75, 1.45], ['breaker-box', -5.0, 1.2], ['warning-sign', -1.75, 1.45]] };
