// 關卡 1-2 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
// 1-1 艙門後的下一間：沒有維修溝；後牆左邊是配電櫃，中間舷窗，右邊是月台閘門和馬達箱。
import { HOLD } from '../../robot.js';

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95 };
const FRONT_Z = 3.05;

// 配電櫃（規格 007）：靠後牆，正面兩個零件匣槽，左側面是電源入口量測點 T1
export const CABINET = { x: -2.3, z: -2.4, halfW: 1.1, halfD: 0.5 };
// 月台閘門（規格 008）：後牆開口；馬達箱在閘門右邊
export const GATE = { x: 2.9, z: -2.95, holeW: 2.7, holeH: 2.6 };
export const MOTOR = { x: GATE.x + 2.15, z: -2.7, half: 0.3 };
// 閘門開關（沿用 006 測試台）
export const SWITCH = { x: 0.55, z: -2.35, half: 0.2 };
// 兩台零件推車（沿用 004）：備品推車、回收推車
export const SPARE_CART = { x: -4.85, z: 0.55, halfX: 0.55, halfZ: 0.33 };
export const BIN_CART = { x: -3.35, z: 0.55, halfX: 0.55, halfZ: 0.33 };
export const START = { x: -0.6, z: 1.9 };
/** 閘門打開後走到這裡按 E 上月台。 */
export const EXIT = { x: GATE.x, z: -2.25 };

export const WINDOW = [-0.45, 1.35];
// 地上的導引虛線：開場指向閘門開關；閘門全開後指向閘門口
export const GUIDE_SWITCH = [[START.x, START.z - 0.4], [SWITCH.x, SWITCH.z + 0.9]];
export const GUIDE_EXIT = [[0.4, 0.5], [GATE.x, -0.5], [EXIT.x, EXIT.z + 0.4]];
// 護欄：月台前緣
export const RAILS = [{ x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z }];
export const PROPS = [
  { x: 5.25, z: 2.3, halfX: 0.42, halfZ: 0.36, h: 0.62, top: 'cable-coil' },
  { x: 4.45, z: 2.42, halfX: 0.3, halfZ: 0.28, h: 0.45 },
];

/**
 * 定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E／Q。
 * 槽位和推車格位的站位讓手上的零件匣剛好在槽口前方或格位前上方（和 1-1 的線圈同一套尺寸）。
 */
export const SPOTS = [
  { id: 'tp1', x: CABINET.x - CABINET.halfW - 0.68, z: CABINET.z + 0.05, faceX: CABINET.x - CABINET.halfW, faceZ: CABINET.z + 0.05 },
  { id: 'fuseBay', x: CABINET.x - 0.5, z: CABINET.z + 1.55, faceX: CABINET.x - 0.5, faceZ: CABINET.z },
  { id: 'relayBay', x: CABINET.x + 0.5, z: CABINET.z + 1.55, faceX: CABINET.x + 0.5, faceZ: CABINET.z },
  { id: 'spareL', x: SPARE_CART.x - 0.275, z: SPARE_CART.z + 1.35, faceX: SPARE_CART.x - 0.275, faceZ: SPARE_CART.z },
  { id: 'spareR', x: SPARE_CART.x + 0.275, z: SPARE_CART.z + 1.35, faceX: SPARE_CART.x + 0.275, faceZ: SPARE_CART.z },
  { id: 'binL', x: BIN_CART.x - 0.275, z: BIN_CART.z + 1.35, faceX: BIN_CART.x - 0.275, faceZ: BIN_CART.z },
  { id: 'binR', x: BIN_CART.x + 0.275, z: BIN_CART.z + 1.35, faceX: BIN_CART.x + 0.275, faceZ: BIN_CART.z },
  { id: 'switch', x: SWITCH.x, z: SWITCH.z + 0.75, faceX: SWITCH.x, faceZ: SWITCH.z },
  { id: 'motor', x: MOTOR.x, z: MOTOR.z + 1.05, faceX: MOTOR.x, faceZ: MOTOR.z },
];
const SPOT_RADIUS = 0.55;

export function nearestSpot(pos) {
  let best = null, bestD = SPOT_RADIUS;
  for (const spot of SPOTS) {
    const d = Math.hypot(pos.x - spot.x, pos.z - spot.z);
    if (d < bestD) [best, bestD] = [spot, d];
  }
  return best;
}

// 維修區：機器人在範圍內時鏡頭拉近、顯示維修面板
export const ZONES = [
  { x: -3.4, z: -0.6, radius: 3.2, focus: { x: -3.3, z: -0.7 } }, // 配電櫃與推車
  { x: 2.8, z: -1.4, radius: 2.6, focus: { x: 2.8, z: -1.6 } }, // 閘門、馬達箱與開關
];
export const zoneAt = (pos) => ZONES.find((zn) => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.radius) ?? null;

const ROBOT_R = 0.38;
const OBSTACLES = [
  { x: CABINET.x, z: CABINET.z, halfX: CABINET.halfW, halfZ: CABINET.halfD },
  { x: MOTOR.x, z: MOTOR.z, halfX: MOTOR.half + 0.1, halfZ: MOTOR.half },
  { x: SWITCH.x, z: SWITCH.z, halfX: SWITCH.half, halfZ: SWITCH.half },
  SPARE_CART,
  BIN_CART,
  ...PROPS,
];
const RAIL_HALF = 0.05;
const railBoxes = RAILS.map((r) => ({
  x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2,
  halfX: Math.abs(r.x1 - r.x0) / 2 + RAIL_HALF, halfZ: Math.abs(r.z1 - r.z0) / 2 + RAIL_HALF,
}));

/** 機器人中心點能不能站在 (x, z)。閘門打開後可以走進閘門口。 */
export function walkable(x, z, gateOpen) {
  const inGate = gateOpen && Math.abs(x - GATE.x) < GATE.holeW / 2 - ROBOT_R && z < ROOM.minZ && z > GATE.z - 0.6;
  if (!inGate && (x < ROOM.minX || x > ROOM.maxX || z < ROOM.minZ || z > ROOM.maxZ)) return false;
  for (const o of OBSTACLES) {
    if (Math.abs(x - o.x) < o.halfX + ROBOT_R && Math.abs(z - o.z) < o.halfZ + ROBOT_R) return false;
  }
  return true;
}

/** 拿著零件匣時，零件匣會不會撞到牆、護欄、貨箱或設備。 */
export function carryClear(x, z, heading) {
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const r = HOLD.radius;
  for (const d of [HOLD.center - HOLD.half, HOLD.center, HOLD.center + HOLD.half]) {
    const px = x + fx * d, pz = z + fz * d;
    if (Math.abs(px) > ROOM.halfWidth - r || pz < ROOM.wallZ + r || pz > FRONT_Z - r) return false;
    for (const o of OBSTACLES.slice(0, 5)) {
      if (Math.abs(px - o.x) < o.halfX + r * 0.5 && Math.abs(pz - o.z) < o.halfZ + r * 0.5) return false;
    }
    for (const o of [...railBoxes, ...PROPS]) {
      if (Math.abs(px - o.x) < o.halfX + r && Math.abs(pz - o.z) < o.halfZ + r) return false;
    }
  }
  return true;
}

export function near(pos, target, radius) {
  return Math.hypot(pos.x - target.x, pos.z - target.z) < radius;
}

/** 站在地上的設備：畫接觸陰影用（貨箱和牆腳由 room.js 加）。 */
export const FOOTPRINTS = [CABINET, MOTOR, SWITCH, SPARE_CART, BIN_CART];

/** 牆上的裝飾掛件（env-kit）：[零件, x, 底邊 y]。右邊的線槽、配電櫃是謎題，不放配電箱和線槽，免得混在一起。 */
export const DECOR = { items: [['warning-sign', -4.0, 1.45]] };
