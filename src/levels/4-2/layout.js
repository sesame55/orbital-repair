// 關卡 4-2 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
// 轉軌站上層：後牆左邊是零件架（八格，第 6–8 格掛備品），中間偏右是離合器組（軸朝前，五層往前抽），
// 右邊是報廢箱和試接合控制台。
import { HOLD } from '../../robot.js';

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95 };
const FRONT_Z = 3.05;

// 離合器組（規格 029）：原點在機座底面中心；軸高 0.8 朝 +Z，五層從裡（第 1 層）到外（第 5 層）
export const PACK = { x: 1.5, z: -2.4, halfX: 0.55, halfZ: 0.6 }; // 連同往前伸的軸和五層
export const SHAFT_Y = 0.8;
export const LAYER_Z0 = -2.12; // 第 1 層的中心
export const LAYER_STEP = 0.075;
// 零件架：八根掛鉤沿後牆排一排
export const RACK = { x: -2.65, z: -2.75, halfX: 2.6, halfZ: 0.2, pitch: 0.64, y: 0.6, hookZ: -2.5 };
export const RACK_X = Array.from({ length: 8 }, (_, i) => RACK.x + (i - 3.5) * RACK.pitch);
// 報廢箱、試接合控制台（沿用 006）
export const BIN = { x: 3.15, z: -2.35, half: 0.35 };
export const CONSOLE = { x: 4.45, z: -2.35, half: 0.2 };
export const START = { x: -4.0, z: 1.7 };

export const WINDOW = [-4.6, -0.8];
export const GUIDE_CONSOLE = [[START.x + 0.6, START.z - 0.2], [1.5, 0.6], [CONSOLE.x, CONSOLE.z + 1.1]];
export const RAILS = [{ x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z }];
export const PROPS = [
  { x: 5.0, z: 2.25, halfX: 0.42, halfZ: 0.36, h: 0.62, top: 'toolbox' },
  { x: -5.0, z: 2.3, halfX: 0.3, halfZ: 0.28, h: 0.45, kind: 'barrel' },
];

/** 定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E／Q。全部面向後牆。 */
const RACK_SPOT_Z = RACK.hookZ + 1.3;
export const SPOTS = [
  { id: 'pack', x: PACK.x, z: PACK.z + PACK.halfZ + 1.05, faceX: PACK.x, faceZ: PACK.z },
  ...RACK_X.map((x, i) => ({ id: `r${i + 1}`, x, z: RACK_SPOT_Z, faceX: x, faceZ: RACK.z })),
  { id: 'bin', x: BIN.x, z: BIN.z + 1.05, faceX: BIN.x, faceZ: BIN.z },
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

// 維修區：離合器組（含報廢箱）、零件架
export const ZONES = [
  { x: 2.3, z: -1.0, radius: 2.0, focus: { x: 2.2, z: -2.2, y: 0.7, zoom: 0.38 } },
  { x: RACK.x, z: -1.1, radius: 2.5, focus: { x: RACK.x, z: -2.3, y: 0.6, zoom: 0.32 } },
];
export const zoneAt = (pos) => ZONES.find((zn) => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.radius) ?? null;

const ROBOT_R = 0.38;
const OBSTACLES = [
  PACK,
  { x: RACK.x, z: RACK.z, halfX: RACK.halfX, halfZ: RACK.halfZ + 0.1 },
  { x: BIN.x, z: BIN.z, halfX: BIN.half, halfZ: BIN.half },
  { x: CONSOLE.x, z: CONSOLE.z, halfX: CONSOLE.half, halfZ: CONSOLE.half },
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

/** 拿著零件時，零件會不會撞到牆、護欄、貨箱或設備（和 3-3 同一套檢查）。 */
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
export const FOOTPRINTS = [PACK, RACK, BIN, CONSOLE];

/** 牆上的裝飾掛件（env-kit）：[零件, x, 底邊 y]。 */
export const DECOR = { tray: [-0.6, 5.8, 2.62], items: [['breaker-box', 0.2, 1.25], ['gauge-panel', 2.9, 1.4], ['warning-sign', 5.6, 1.4]] };
