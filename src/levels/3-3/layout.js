// 關卡 3-3 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
// 外壁甲板：後牆左邊是齒輪架（七格），中間偏右是追日齒輪箱（A、B 兩段，四根軸），
// 右邊是試運轉控制台和太陽板的支柱。
import { HOLD } from '../../robot.js';

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95 };
const FRONT_Z = 3.05;

// 齒輪的大小：半徑 = 齒數 × 0.0075 m（48 齒半徑 0.36）；咬合的兩軸距離 = 60 齒 × 0.0075 = 0.45
export const GEAR_R = 0.0075;
export const SHAFT_GAP = 60 * GEAR_R;
// 追日齒輪箱（規格 024）：原點在箱底正面中心；四根軸的軸端（齒輪背面貼的位置）
export const GEARBOX = { x: 1.6, z: -2.6, halfX: 1.55, halfZ: 0.32 };
export const SHAFT_Y = 0.62;
export const SHAFT_Z = -2.24;
export const SHAFT_X = { a1: GEARBOX.x - 1.05, a2: GEARBOX.x - 1.05 + SHAFT_GAP, b1: GEARBOX.x + 0.6, b2: GEARBOX.x + 0.6 + SHAFT_GAP };
// 齒輪架：七根掛鉤沿後牆排一排
export const RACK = { x: -2.7, z: -2.75, halfX: 2.45, halfZ: 0.2, pitch: 0.72, y: 0.52, hookZ: -2.5 };
export const RACK_X = Array.from({ length: 7 }, (_, i) => RACK.x + (i - 3) * RACK.pitch);
// 試運轉控制台（沿用 006）、太陽板支柱
export const CONSOLE = { x: 3.95, z: -2.35, half: 0.2 };
export const MAST = { x: 4.95, z: -2.45, half: 0.3 };
export const START = { x: -4.0, z: 1.7 };

export const WINDOW = [-4.6, -0.8];
export const GUIDE_CONSOLE = [[START.x + 0.6, START.z - 0.2], [1.6, 0.4], [CONSOLE.x, CONSOLE.z + 1.1]];
export const RAILS = [{ x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z }];
export const PROPS = [
  { x: 5.0, z: 2.25, halfX: 0.42, halfZ: 0.36, h: 0.62, top: 'toolbox' },
  { x: -5.0, z: 2.3, halfX: 0.3, halfZ: 0.28, h: 0.45 },
];

/** 定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E／Q。全部面向後牆。 */
const SEAT_SPOT_Z = SHAFT_Z + 1.15;
const RACK_SPOT_Z = RACK.hookZ + 1.3;
export const SPOTS = [
  ...Object.entries(SHAFT_X).map(([id, x]) => ({ id, x, z: SEAT_SPOT_Z, faceX: x, faceZ: SHAFT_Z - 0.3 })),
  ...RACK_X.map((x, i) => ({ id: `r${i + 1}`, x, z: RACK_SPOT_Z, faceX: x, faceZ: RACK.z })),
  { id: 'console', x: CONSOLE.x, z: CONSOLE.z + 0.75, faceX: CONSOLE.x, faceZ: CONSOLE.z },
];
const SPOT_RADIUS = 0.21;

export function nearestSpot(pos) {
  let best = null, bestD = SPOT_RADIUS;
  for (const spot of SPOTS) {
    const d = Math.hypot(pos.x - spot.x, pos.z - spot.z);
    if (d < bestD) [best, bestD] = [spot, d];
  }
  return best;
}

// 維修區：齒輪箱、齒輪架
export const ZONES = [
  { x: GEARBOX.x, z: -1.1, radius: 1.9, focus: { x: GEARBOX.x, z: -2.2, y: 0.65, zoom: 0.4 } },
  { x: RACK.x, z: -1.1, radius: 2.4, focus: { x: RACK.x, z: -2.3, y: 0.6, zoom: 0.32 } },
];
export const zoneAt = (pos) => ZONES.find((zn) => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.radius) ?? null;

const ROBOT_R = 0.38;
const OBSTACLES = [
  { x: GEARBOX.x, z: GEARBOX.z, halfX: GEARBOX.halfX, halfZ: GEARBOX.halfZ + 0.12 }, // 箱體加上軸上的齒輪
  { x: RACK.x, z: RACK.z, halfX: RACK.halfX, halfZ: RACK.halfZ + 0.1 },
  { x: CONSOLE.x, z: CONSOLE.z, halfX: CONSOLE.half, halfZ: CONSOLE.half },
  { x: MAST.x, z: MAST.z, halfX: MAST.half, halfZ: MAST.half },
  ...PROPS,
];
const RAIL_HALF = 0.05;
const railBoxes = RAILS.map((r) => ({
  x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2,
  halfX: Math.abs(r.x1 - r.x0) / 2 + RAIL_HALF, halfZ: Math.abs(r.z1 - r.z0) / 2 + RAIL_HALF,
}));

export function walkable(x, z) {
  if (x < ROOM.minX || x > ROOM.maxX || z < ROOM.minZ || z > ROOM.maxZ) return false;
  for (const o of OBSTACLES) {
    if (Math.abs(x - o.x) < o.halfX + ROBOT_R && Math.abs(z - o.z) < o.halfZ + ROBOT_R) return false;
  }
  return true;
}

/** 拿著齒輪時，齒輪會不會撞到牆、護欄、貨箱或設備（和 1-3 同一套檢查）。 */
export function carryClear(x, z, heading) {
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const r = HOLD.radius;
  const machines = OBSTACLES.length - PROPS.length;
  for (const d of [HOLD.center - HOLD.half, HOLD.center, HOLD.center + HOLD.half]) {
    const px = x + fx * d, pz = z + fz * d;
    if (Math.abs(px) > ROOM.halfWidth - r || pz < ROOM.wallZ + r || pz > FRONT_Z - r) return false;
    for (const o of OBSTACLES.slice(0, machines)) {
      if (Math.abs(px - o.x) < o.halfX + r * 0.5 && Math.abs(pz - o.z) < o.halfZ + r * 0.5) return false;
    }
    for (const o of [...railBoxes, ...PROPS]) {
      if (Math.abs(px - o.x) < o.halfX + r && Math.abs(pz - o.z) < o.halfZ + r) return false;
    }
  }
  return true;
}

/** 站在地上的設備：畫接觸陰影用（貨箱和牆腳由 room.js 加）。 */
export const FOOTPRINTS = [GEARBOX, RACK, CONSOLE, MAST];
