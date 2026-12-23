// 關卡 1-3 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
// 1-2 月台旁的升降平台間：後牆右邊是升降平台和四根導軌，左邊是控制台，前方兩台推車。
import { HOLD } from '../../robot.js';

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95 };
const FRONT_Z = 3.05;

// 升降平台（規格 011）：模型原點在四座軸承座正面那條線的中點，地面上。
// 四根導軌沿後牆排成一排，軸承座正面朝 +Z；平台甲板在軸承座前面，平常和地板齊平，機器人可以走上去。
export const LIFT = {
  x: 3.5, z: -2.05, // 靠右：上到 1-4 時開口在右後方，左邊留給 1-4 的維修溝和切換箱
  columnX: [-1.8, -0.6, 0.6, 1.8], // 相對 LIFT.x
  seatHalf: 0.27, seatDepth: 0.36, // 軸承座外框半寬、往後的深度
  deck: { x0: -2.3, x1: 2.3, z0: 0.05, z1: 1.95 }, // 相對 (LIFT.x, LIFT.z)
  rise: 4, // 完成演出時平台上升的高度：一層樓，甲板和 1-4 的地板齊平
  deckTop: 0.028, // 甲板面高度：機器人站上去時墊高（011 v0.1 交付紀錄）
};
export const COLUMN_POS = Object.fromEntries(['c1', 'c2', 'c3', 'c4'].map((c, i) => [c, { x: LIFT.x + LIFT.columnX[i], z: LIFT.z }]));
// 試運轉控制台（沿用 006 測試台）
export const CONSOLE = { x: -1.2, z: -2.35, half: 0.2 };
// 兩台推車（沿用 004）：工作推車放拆下的護蓋、固定環；零件推車放備品軸承和換下的軸承
export const WORK_CART = { x: -4.3, z: 0.55, halfX: 0.55, halfZ: 0.33 };
export const PARTS_CART = { x: -2.8, z: 0.55, halfX: 0.55, halfZ: 0.33 };
export const START = { x: -3.6, z: -1.2 };

export const WINDOW = [-4.9, -2.4];
// 地上的導引虛線：開場指向控制台；修好後指向平台
export const GUIDE_CONSOLE = [[START.x + 0.5, START.z], [CONSOLE.x, CONSOLE.z + 1.0]];
export const GUIDE_DECK = [[CONSOLE.x + 0.6, -0.4], [LIFT.x - 0.8, -0.6], [LIFT.x, -1.0]];
/** 完成時要站上平台的位置（點平台時走到這裡）。 */
export const EXIT = { x: LIFT.x, z: LIFT.z + 1.15 };
// 護欄：月台前緣
export const RAILS = [{ x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z }];
export const PROPS = [
  { x: 5.25, z: 2.3, halfX: 0.42, halfZ: 0.36, h: 0.62 },
  { x: 4.45, z: 2.42, halfX: 0.3, halfZ: 0.28, h: 0.45, kind: 'barrel' },
];

/**
 * 定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E／Q。
 * 軸承座的站位讓手上零件的插入端剛好在軸承座口外（和 1-2 的槽位同一套距離）。
 */
const cartSpots = (id, cart) => [
  { id: `${id}L`, x: cart.x - 0.275, z: cart.z + 1.35, faceX: cart.x - 0.275, faceZ: cart.z },
  { id: `${id}R`, x: cart.x + 0.275, z: cart.z + 1.35, faceX: cart.x + 0.275, faceZ: cart.z },
];
export const SPOTS = [
  ...Object.entries(COLUMN_POS).map(([id, p]) => ({ id, x: p.x, z: p.z + 1.15, faceX: p.x, faceZ: p.z - 0.3 })),
  { id: 'console', x: CONSOLE.x, z: CONSOLE.z + 0.75, faceX: CONSOLE.x, faceZ: CONSOLE.z },
  ...cartSpots('work', WORK_CART),
  ...cartSpots('parts', PARTS_CART),
];
const SPOT_RADIUS = 0.5;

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
  { x: LIFT.x, z: -1.0, radius: 2.6, focus: { x: LIFT.x, z: -1.4 } }, // 四座軸承座
  { x: -3.5, z: 1.2, radius: 1.7, focus: { x: -3.5, z: 0.6 } }, // 兩台推車
];
export const zoneAt = (pos) => ZONES.find((zn) => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.radius) ?? null;

/** 機器人在不在平台甲板上（完成時要站上去）。 */
export function onDeck(pos) {
  const d = LIFT.deck;
  return pos.x > LIFT.x + d.x0 + 0.3 && pos.x < LIFT.x + d.x1 - 0.3 && pos.z > LIFT.z + d.z0 && pos.z < LIFT.z + d.z1 - 0.3;
}

const ROBOT_R = 0.38;
const SEATS = Object.values(COLUMN_POS).map((p) => ({
  x: p.x, z: p.z - LIFT.seatDepth / 2, halfX: LIFT.seatHalf, halfZ: LIFT.seatDepth / 2,
}));
const OBSTACLES = [
  ...SEATS,
  { x: CONSOLE.x, z: CONSOLE.z, halfX: CONSOLE.half, halfZ: CONSOLE.half },
  WORK_CART,
  PARTS_CART,
  ...PROPS,
];
const RAIL_HALF = 0.05;
const railBoxes = RAILS.map((r) => ({
  x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2,
  halfX: Math.abs(r.x1 - r.x0) / 2 + RAIL_HALF, halfZ: Math.abs(r.z1 - r.z0) / 2 + RAIL_HALF,
}));

/** 機器人中心點能不能站在 (x, z)。平台甲板和地板齊平，可以走上去。 */
export function walkable(x, z) {
  if (x < ROOM.minX || x > ROOM.maxX || z < ROOM.minZ || z > ROOM.maxZ) return false;
  for (const o of OBSTACLES) {
    if (Math.abs(x - o.x) < o.halfX + ROBOT_R && Math.abs(z - o.z) < o.halfZ + ROBOT_R) return false;
  }
  return true;
}

/** 拿著零件時，零件會不會撞到牆、護欄、貨箱或設備。 */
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

export function near(pos, target, radius) {
  return Math.hypot(pos.x - target.x, pos.z - target.z) < radius;
}

/** 站在地上的設備：畫接觸陰影用（貨箱和牆腳由 room.js 加；升降平台會升走，不加）。 */
export const FOOTPRINTS = [CONSOLE, WORK_CART, PARTS_CART];

/** 牆上的裝飾掛件（env-kit）：[零件, x, 底邊 y]。 */
export const DECOR = { tray: [-2.2, 1.3, 2.62], items: [['breaker-box', 0.3, 1.2], ['warning-sign', 1.0, 1.5]] };
