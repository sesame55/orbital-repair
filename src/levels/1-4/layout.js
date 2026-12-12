// 關卡 1-4 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
// 和 1-1 一樣中間有維修溝和磁浮平台；右邊是切換箱和充電推車，對岸（左邊）後牆是閘門（沿用 008）。
// 站體裡 1-4 的下一間 2-1 在左邊（上層往左走），所以閘門在左、靠往 2-1 的側門；右邊是從 1-3 上來的那一側。
import { HOLD } from '../../robot.js';

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95, edgeZ: 3.1 };
export const TRENCH = { halfWidth: 1.22, depth: 0.75 };
export const PLATFORM = { halfDepth: 0.75, lowY: -0.55, travel: 0.55 };

// 切換箱（規格 013）：靠後牆，正面左邊電池槽、右邊切換開關
export const SWITCHBOX = { x: 3.3, z: -2.45, halfW: 0.8, halfD: 0.35 };
// 充電推車（沿用 004）：左格是充電格
export const CHARGE_CART = { x: 4.85, z: 0.55, halfX: 0.55, halfZ: 0.33 };
// 閘門（沿用 008）：後牆開口；馬達箱在閘門右邊（模型裡固定在右邊 2.15，所以閘門放 x −4.0，馬達才不會壓到維修溝）
export const GATE = { x: -4.0, z: -2.95, holeW: 2.7, holeH: 2.6 };
export const MOTOR = { x: GATE.x + 2.15, z: -2.7, half: 0.3 };
export const START = { x: 3.0, z: 1.4 };
/** 閘門全開後走到這裡按 E 出去。 */
export const EXIT = { x: GATE.x, z: -2.25 };

export const WINDOW = [-1.3, 2.3];
// 地上的導引虛線：開場指向切換箱；閘門和平台都到位後指向閘門
export const GUIDE_BOX = [[START.x, START.z - 0.4], [SWITCHBOX.x, SWITCHBOX.z + 1.3]];
export const GUIDE_EXIT = [[2.4, 0], [-2.0, 0], [GATE.x, -0.6], [EXIT.x, EXIT.z + 0.4]];

// 護欄：維修溝兩側（平台通道 |z| < RAIL_GAP 留空）與月台前緣
const RAIL_X = TRENCH.halfWidth + 0.14, RAIL_GAP = 1.0, FRONT_Z = 3.05;
export const RAILS = [-1, 1].flatMap((s) => [
  { x0: s * RAIL_X, z0: -3.0, x1: s * RAIL_X, z1: -RAIL_GAP },
  { x0: s * RAIL_X, z0: RAIL_GAP, x1: s * RAIL_X, z1: FRONT_Z },
  { x0: s * RAIL_X, z0: FRONT_Z, x1: s * (ROOM.halfWidth - 0.05), z1: FRONT_Z },
]);
export const PROPS = [
  { x: -5.25, z: 2.3, halfX: 0.42, halfZ: 0.36, h: 0.62 },
  { x: 5.25, z: -2.15, halfX: 0.32, halfZ: 0.3, h: 0.5 },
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

const ROBOT_R = 0.38;
const OBSTACLES = [
  { x: SWITCHBOX.x, z: SWITCHBOX.z, halfX: SWITCHBOX.halfW, halfZ: SWITCHBOX.halfD },
  { x: MOTOR.x, z: MOTOR.z, halfX: MOTOR.half + 0.1, halfZ: MOTOR.half },
  CHARGE_CART,
  ...PROPS,
];
const RAIL_HALF = 0.05;
const railBoxes = RAILS.map((r) => ({
  x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2,
  halfX: Math.abs(r.x1 - r.x0) / 2 + RAIL_HALF, halfZ: Math.abs(r.z1 - r.z0) / 2 + RAIL_HALF,
}));

/** 機器人中心點能不能站在 (x, z)。passable：平台升好；gateOpen：閘門全開，可以走進閘門口。 */
export function walkable(x, z, passable, gateOpen) {
  const inGate = gateOpen && Math.abs(x - GATE.x) < GATE.holeW / 2 - ROBOT_R && z < ROOM.minZ && z > GATE.z - 0.6;
  if (!inGate && (x < ROOM.minX || x > ROOM.maxX || z < ROOM.minZ || z > ROOM.maxZ)) return false;
  if (Math.abs(x) < TRENCH.halfWidth + ROBOT_R) {
    if (!passable || Math.abs(z) > PLATFORM.halfDepth - ROBOT_R) return false;
  }
  for (const o of OBSTACLES) {
    if (Math.abs(x - o.x) < o.halfX + ROBOT_R && Math.abs(z - o.z) < o.halfZ + ROBOT_R) return false;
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
