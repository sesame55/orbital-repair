// 關卡 3-4 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
// 外壁甲板：線束沿後牆從左邊的配電端子箱，經過四個接線盒 J1–J4，接到右邊的燈號盤；
// 十二盞燈號沿後牆上方排一排。

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95 };
const FRONT_Z = 3.05;

// 線束（規格 025）：沿 x，貼後牆，高 1.0
export const HARNESS = { z: -2.82, y: 1.0, x0: -4.5, x1: 3.9 };
export const SOURCE = { x: -4.85, z: -2.75, halfX: 0.35, halfZ: 0.2 };
export const BOX_X = { j1: -3.0, j2: -1.2, j3: 0.6, j4: 2.4 };
export const JBOX = { z: -2.72, halfX: 0.3, halfZ: 0.22 };
export const PANEL = { x: 4.3, z: -2.72, halfX: 0.4, halfZ: 0.22 };
// 十二盞燈號：後牆上方
export const LAMP_Y = 2.55;
export const LAMP_X = Array.from({ length: 12 }, (_, i) => -4.4 + i * 0.8);
export const START = { x: -4.0, z: 1.8 };

export const WINDOW = [-0.4, 1.6];
export const GUIDE_PANEL = [[START.x + 0.6, START.z - 0.2], [1.5, 0.5], [PANEL.x, -1.6]];
export const RAILS = [{ x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z }];
export const PROPS = [
  { x: 5.0, z: 2.25, halfX: 0.42, halfZ: 0.36, h: 0.62 },
  { x: -5.0, z: 2.35, halfX: 0.3, halfZ: 0.28, h: 0.45 },
];

/** 定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E／Q。全部面向後牆。 */
const SPOT_Z = -1.85;
export const SPOTS = [
  ...Object.entries(BOX_X).map(([id, x]) => ({ id, x, z: SPOT_Z, faceX: x, faceZ: JBOX.z })),
  { id: 'panel', x: PANEL.x, z: SPOT_Z, faceX: PANEL.x, faceZ: PANEL.z },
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

// 維修區：沿著線束（很長，鏡頭拉得比較遠，看得到上方的燈號）
export const ZONES = [{ x: 0.0, z: -1.0, radius: 5.2, focus: { x: 0.0, z: -2.3, y: 1.4, zoom: 0.26 } }];
export const zoneAt = (pos) => ZONES.find((zn) => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.radius) ?? null;

const ROBOT_R = 0.38;
const OBSTACLES = [
  { x: (HARNESS.x0 + HARNESS.x1) / 2, z: HARNESS.z, halfX: (HARNESS.x1 - HARNESS.x0) / 2, halfZ: 0.12 },
  SOURCE,
  ...Object.values(BOX_X).map((x) => ({ x, z: JBOX.z, halfX: JBOX.halfX, halfZ: JBOX.halfZ })),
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

/** 站在地上的設備：畫接觸陰影用（貨箱和牆腳由 room.js 加；線束架在接線盒上，不加）。 */
export const FOOTPRINTS = [SOURCE, ...Object.values(BOX_X).map((x) => ({ ...JBOX, x })), PANEL];
