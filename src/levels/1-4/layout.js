// 關卡 1-4 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
//
// 站體裡 1-4 在上層最右邊（欄 4），正下方是 1-3：1-3 的升降平台從右後方的地板開口冒上來，機器人搭它上樓。
// 下一間 2-1 在左邊。所以由左到右是：通往 2-1 的左側門（就是這一關的「閘門」）、維修溝和磁浮平台、
// 後牆中間的切換箱、右後方的升降平台開口；充電推車在右前方。
// 切換箱送電打開的「閘門」是左側牆上的側門（站體外殼 023 的門板），全開後卡住，走過平台、穿過側門到 2-1。
import { HOLD } from '../../robot.js';

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95, edgeZ: 3.1 };
// 維修溝沿 Z 貫穿整間，中心在 x −2.2（右邊要留給切換箱和平台開口）
export const TRENCH = { x: -2.2, halfWidth: 1.22, depth: 0.75 };
export const PLATFORM = { halfDepth: 0.75, lowY: -0.55, travel: 0.55 };

// 切換箱（規格 013）：靠後牆，正面左邊電池槽、右邊切換開關
export const SWITCHBOX = { x: 0.15, z: -2.45, halfW: 0.8, halfD: 0.35 };
// 1-3 的升降平台（規格 011）：模型放在下層 1-3 的 (x, LIFT.z)，上升 4 m 後甲板和這裡的地板齊平。
// 要和 1-3 的 LIFT 一致（tests/level-1-4.test.js 會檢查）。
export const LIFT = { x: 3.5, z: -2.05, deck: { x0: -2.3, x1: 2.3, z0: 0.05, z1: 1.95 }, deckTop: 0.028, rise: 4 };
/** 地板開口：平台（含後面的軸承座）上下穿過的地方。 */
export const FLOOR_HOLE = { x0: LIFT.x + LIFT.deck.x0 - 0.1, x1: ROOM.halfWidth, z0: ROOM.wallZ, z1: LIFT.z + LIFT.deck.z1 + 0.1 };
/**
 * 開口邊的護欄（023 deck-slab-lift 的 lift-rail）：左邊一道、前緣兩道，前緣中間（對著平台中心）留缺口給機器人走上平台。
 * 座標照模型（左邊那道在開口左緣外 0.1，前緣那道在開口前緣外 0.12）。
 */
export const LIFT_RAILS = [
  { x0: FLOOR_HOLE.x0 - 0.1, z0: ROOM.wallZ, x1: FLOOR_HOLE.x0 - 0.1, z1: FLOOR_HOLE.z1 + 0.12 },
  { x0: FLOOR_HOLE.x0 - 0.1, z0: FLOOR_HOLE.z1 + 0.12, x1: LIFT.x - 0.87, z1: FLOOR_HOLE.z1 + 0.12 },
  { x0: LIFT.x + 0.87, z0: FLOOR_HOLE.z1 + 0.12, x1: ROOM.halfWidth, z1: FLOOR_HOLE.z1 + 0.12 },
];
// 充電推車（沿用 004）：左格是充電格
export const CHARGE_CART = { x: 4.6, z: 0.75, halfX: 0.55, halfZ: 0.33 };
// 通往 2-1 的左側門：z 由站體程式依兩邊房間的可走範圍決定（stationScene 的 doorZ），這裡寫死同一個值，
// tests/level-1-4.test.js 會比對兩者
export const SIDE_DOOR = { x: -ROOM.halfWidth - 0.1, z: 1.35 };
export const START = { x: 2.3, z: 1.4 };
/** 側門全開後走到這裡按 E 出去。 */
export const EXIT = { x: -4.7, z: SIDE_DOOR.z };

export const WINDOW = [-5.0, -1.4];
// 地上的導引虛線：開場指向切換箱；閘門和平台都到位後指向側門
export const GUIDE_BOX = [[START.x, START.z - 0.4], [SWITCHBOX.x, SWITCHBOX.z + 1.3]];
export const GUIDE_EXIT = [[SWITCHBOX.x, -0.2], [TRENCH.x, 0], [TRENCH.x - 1.6, 0.4], [EXIT.x + 0.4, EXIT.z]];

// 護欄：維修溝兩側（平台通道 |z| < RAIL_GAP 留空）與月台前緣
const RAIL_X = TRENCH.halfWidth + 0.14, RAIL_GAP = 1.0, FRONT_Z = 3.05;
export const RAILS = [
  ...[-1, 1].flatMap((s) => [
    { x0: TRENCH.x + s * RAIL_X, z0: -3.0, x1: TRENCH.x + s * RAIL_X, z1: -RAIL_GAP },
    { x0: TRENCH.x + s * RAIL_X, z0: RAIL_GAP, x1: TRENCH.x + s * RAIL_X, z1: FRONT_Z },
  ]),
  { x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: TRENCH.x - RAIL_X, z1: FRONT_Z },
  { x0: TRENCH.x + RAIL_X, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z },
];
export const PROPS = [
  { x: -5.25, z: -2.15, halfX: 0.32, halfZ: 0.3, h: 0.5 },
];

/** 定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E。電池槽的站位和 1-2 配電櫃的槽同一套距離。 */
const FRONT = SWITCHBOX.z + SWITCHBOX.halfD;
export const SPOTS = [
  { id: 'bay', x: SWITCHBOX.x - 0.45, z: FRONT + 1.05, faceX: SWITCHBOX.x - 0.45, faceZ: SWITCHBOX.z },
  { id: 'selector', x: SWITCHBOX.x + 0.45, z: FRONT + 0.85, faceX: SWITCHBOX.x + 0.45, faceZ: SWITCHBOX.z },
  { id: 'chargeL', x: CHARGE_CART.x - 0.275, z: CHARGE_CART.z + 1.35, faceX: CHARGE_CART.x - 0.275, faceZ: CHARGE_CART.z },
  { id: 'chargeR', x: CHARGE_CART.x + 0.275, z: CHARGE_CART.z + 1.35, faceX: CHARGE_CART.x + 0.275, faceZ: CHARGE_CART.z },
];
const SPOT_RADIUS = 0.45;

export function nearestSpot(pos) {
  let best = null, bestD = SPOT_RADIUS;
  for (const spot of SPOTS) {
    const d = Math.hypot(pos.x - spot.x, pos.z - spot.z);
    if (d < bestD) [best, bestD] = [spot, d];
  }
  return best;
}

// 維修區：切換箱、充電推車各一區（和 1-2、1-3 一樣，起點在維修區外，開場說明和標籤才看得到）
export const ZONES = [
  { x: SWITCHBOX.x, z: -1.1, radius: 1.9, focus: { x: SWITCHBOX.x, z: -1.6 } }, // 切換箱
  { x: CHARGE_CART.x, z: 1.5, radius: 1.5, focus: { x: CHARGE_CART.x, z: 0.9 } }, // 充電推車
];
export const zoneAt = (pos) => ZONES.find((zn) => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.radius) ?? null;

/** 機器人在不在平台甲板上（站上去要墊高到甲板面）。 */
export function onDeck(pos) {
  const d = LIFT.deck;
  return pos.x > LIFT.x + d.x0 && pos.x < LIFT.x + d.x1 && pos.z > LIFT.z + d.z0 && pos.z < LIFT.z + d.z1;
}

const ROBOT_R = 0.38;
const OBSTACLES = [
  { x: SWITCHBOX.x, z: SWITCHBOX.z, halfX: SWITCHBOX.halfW, halfZ: SWITCHBOX.halfD },
  // 平台後面四座軸承座和頂梁（1-3 的導軌穿上來）
  { x: LIFT.x, z: LIFT.z - 0.2, halfX: 2.0, halfZ: 0.2 },
  CHARGE_CART,
  ...PROPS,
];
const RAIL_HALF = 0.05;
const toBox = (r) => ({
  x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2,
  halfX: Math.abs(r.x1 - r.x0) / 2 + RAIL_HALF, halfZ: Math.abs(r.z1 - r.z0) / 2 + RAIL_HALF,
});
const railBoxes = [...RAILS, ...LIFT_RAILS].map(toBox);
const liftRailBoxes = LIFT_RAILS.map(toBox);
// 開口護欄只用車身半寬擋（ROBOT_R 比車身寬），切換箱旋鈕前的站位才站得到
const BODY_R = 0.3;

/** 機器人中心點能不能站在 (x, z)。passable：平台升好，可以過溝。 */
export function walkable(x, z, passable) {
  if (x < ROOM.minX || x > ROOM.maxX || z < ROOM.minZ || z > ROOM.maxZ) return false;
  if (Math.abs(x - TRENCH.x) < TRENCH.halfWidth + ROBOT_R) {
    if (!passable || Math.abs(z) > PLATFORM.halfDepth - ROBOT_R) return false;
  }
  for (const o of OBSTACLES) {
    if (Math.abs(x - o.x) < o.halfX + ROBOT_R && Math.abs(z - o.z) < o.halfZ + ROBOT_R) return false;
  }
  for (const o of liftRailBoxes) {
    if (Math.abs(x - o.x) < o.halfX + BODY_R && Math.abs(z - o.z) < o.halfZ + BODY_R) return false;
  }
  return true;
}

/** 拿著電池時，電池會不會撞到牆、護欄、貨箱或設備。 */
export function carryClear(x, z, heading) {
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const r = HOLD.radius;
  for (const d of [HOLD.center - HOLD.half, HOLD.center, HOLD.center + HOLD.half]) {
    const px = x + fx * d, pz = z + fz * d;
    if (Math.abs(px) > ROOM.halfWidth - r || pz < ROOM.wallZ + r || pz > FRONT_Z - r) return false;
    for (const o of OBSTACLES.slice(0, 3)) {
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
export const FOOTPRINTS = [SWITCHBOX, CHARGE_CART];

/** 牆上的裝飾掛件（env-kit）：[零件, x, 底邊 y]。 */
export const DECOR = { items: [['warning-sign', 1.75, 1.45], ['gauge-panel', 2.75, 1.3]] };
