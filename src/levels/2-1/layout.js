// 關卡 2-1 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
// 貨運層：後牆中間是貨運升降機的平台（左右各三格），右邊控制台，左前方配重推車。
import { HOLD } from '../../robot.js';

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95 };
const FRONT_Z = 3.05;

// 貨運升降機（規格 015）：模型原點在地面、平台中心正下方往後 0.3 m 那條「格位原點線」上。
// 平台頂面 0.58 m（和推車托架一樣高），六格在 x = ±0.4、±1.2、±2.0，格位原點 z = 0。
export const LIFT = {
  x: 0.6, z: -2.1,
  slotX: { L3: -2.0, L2: -1.2, L1: -0.4, R1: 0.4, R2: 1.2, R3: 2.0 },
  // 平台前後範圍（相對格位原點線）：貨箱從原點往 +Z 延伸 0.5，前緣留 0.1；機器人手的位置剛好在前緣外
  halfW: 2.45, deckZ0: -0.3, deckZ1: 0.6,
  top: 0.58,
  rise: 3.4,
};
// 試升控制台（沿用 006 測試台）
export const CONSOLE = { x: 4.3, z: -2.35, half: 0.2 };
// 配重推車（沿用 004）
export const CW_CART = { x: -4.3, z: 0.6, halfX: 0.55, halfZ: 0.33 };
export const START = { x: -3.2, z: 1.6 };

export const WINDOW = [-5.4, -3.4];
export const GUIDE_CONSOLE = [[START.x + 0.5, START.z - 0.2], [CONSOLE.x - 0.6, 0.0], [CONSOLE.x, CONSOLE.z + 1.0]];
export const RAILS = [{ x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z }];
export const PROPS = [
  { x: 5.25, z: 2.3, halfX: 0.42, halfZ: 0.36, h: 0.62 },
  { x: 4.45, z: 2.42, halfX: 0.3, halfZ: 0.28, h: 0.45, kind: 'barrel' },
];

/** 定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E。平台格位和推車格位同一套距離。 */
const SLOT_REACH = 1.63; // 格位原點到站位的距離（和推車一樣）
export const SPOTS = [
  ...Object.entries(LIFT.slotX).map(([id, dx]) => ({ id, x: LIFT.x + dx, z: LIFT.z + SLOT_REACH, faceX: LIFT.x + dx, faceZ: LIFT.z })),
  { id: 'cwL', x: CW_CART.x - 0.275, z: CW_CART.z + 1.35, faceX: CW_CART.x - 0.275, faceZ: CW_CART.z },
  { id: 'cwR', x: CW_CART.x + 0.275, z: CW_CART.z + 1.35, faceX: CW_CART.x + 0.275, faceZ: CW_CART.z },
  { id: 'console', x: CONSOLE.x, z: CONSOLE.z + 0.75, faceX: CONSOLE.x, faceZ: CONSOLE.z },
];
const SPOT_RADIUS = 0.38;

export function nearestSpot(pos) {
  let best = null, bestD = SPOT_RADIUS;
  for (const spot of SPOTS) {
    const d = Math.hypot(pos.x - spot.x, pos.z - spot.z);
    if (d < bestD) [best, bestD] = [spot, d];
  }
  return best;
}

// 維修區：平台前面（拉近看負載表）
export const ZONES = [{ x: LIFT.x, z: -0.2, radius: 2.9, focus: { x: LIFT.x, z: -1.2 } }];
export const zoneAt = (pos) => ZONES.find((zn) => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.radius) ?? null;

const ROBOT_R = 0.38;
const DECK = {
  x: LIFT.x, z: LIFT.z + (LIFT.deckZ0 + LIFT.deckZ1) / 2,
  halfX: LIFT.halfW, halfZ: (LIFT.deckZ1 - LIFT.deckZ0) / 2,
};
const OBSTACLES = [
  DECK,
  { x: CONSOLE.x, z: CONSOLE.z, halfX: CONSOLE.half, halfZ: CONSOLE.half },
  CW_CART,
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

/** 拿著貨箱時，貨箱會不會撞到牆、護欄、貨箱堆、平台或控制台（推車托架比手高，貨箱從下面過）。 */
export function carryClear(x, z, heading) {
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const r = HOLD.radius;
  for (const d of [HOLD.center - HOLD.half, HOLD.center, HOLD.center + HOLD.half]) {
    const px = x + fx * d, pz = z + fz * d;
    if (Math.abs(px) > ROOM.halfWidth - r || pz < ROOM.wallZ + r || pz > FRONT_Z - r) return false;
    for (const o of OBSTACLES.slice(0, 2)) {
      if (Math.abs(px - o.x) < o.halfX + r * 0.5 && Math.abs(pz - o.z) < o.halfZ + r * 0.5) return false;
    }
    for (const o of [...railBoxes, ...PROPS]) {
      if (Math.abs(px - o.x) < o.halfX + r && Math.abs(pz - o.z) < o.halfZ + r) return false;
    }
  }
  return true;
}

/** 站在地上的設備：畫接觸陰影用（貨箱和牆腳由 room.js 加；升降平台會升走，不加）。 */
export const FOOTPRINTS = [CONSOLE, CW_CART];

/** 牆上的裝飾掛件（env-kit）：[零件, x, 底邊 y]。升降架擋住中間；不放錶板，免得和負載表混淆。 */
export const DECOR = { items: [['breaker-box', -2.6, 1.15], ['vent-grille', 3.5, 1.3], ['warning-sign', 5.4, 1.45]] };
