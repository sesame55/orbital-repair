// 關卡 1-1 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。

// minX…maxZ：機器人中心可以到的範圍（機身斜著時四角也不會碰到牆）；wallZ：後牆正面
export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.7, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95, edgeZ: 3.1 };
export const TRENCH = { halfWidth: 1.22, depth: 0.75 };
export const PLATFORM = { halfDepth: 0.75, lowY: -0.55, travel: 0.55 };

export const BOX = { x: -3.55, z: -1.6, halfW: 1.1, halfD: 0.5 };
export const CART = { x: -5.0, z: -0.5, halfX: 0.55, halfZ: 0.33, top: 0.58 };
// faceZ：後牆正面，艙門模型原點對齊這裡；holeW／holeH：牆上門洞（含門框）的寬高
export const EXIT = { x: 4.55, z: -2.3, doorZ: -3.05, faceZ: -2.97, holeW: 2.2, holeH: 2.64 };
export const START = { x: -4.3, z: 1.6 };

// 控制箱右邊的測試台：送電測試、啟動平台
export const CONSOLE = { x: BOX.x + 1.6, z: BOX.z - 0.1, half: 0.2 };
// 維修區：機器人在這個範圍內時，控制箱開蓋、鏡頭拉近、顯示維修面板
export const WORK = { x: BOX.x - 0.3, z: BOX.z + 1.4, radius: 2.4 };

/**
 * 維修定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E。
 * 插槽和推車格位的站位，讓手上的線圈剛好在插槽口前方或格位前上方。
 */
export const SPOTS = [
  { id: 'left', x: BOX.x - 0.5, z: BOX.z + 1.55, faceX: BOX.x - 0.5, faceZ: BOX.z },
  { id: 'right', x: BOX.x + 0.5, z: BOX.z + 1.55, faceX: BOX.x + 0.5, faceZ: BOX.z },
  { id: 'cartL', x: CART.x - 0.275, z: CART.z + 1.35, faceX: CART.x - 0.275, faceZ: CART.z },
  { id: 'cartR', x: CART.x + 0.275, z: CART.z + 1.35, faceX: CART.x + 0.275, faceZ: CART.z },
  { id: 'console', x: CONSOLE.x, z: CONSOLE.z + 0.75, faceX: CONSOLE.x, faceZ: CONSOLE.z },
];
const SPOT_RADIUS = 0.55;

/** 機器人附近最近的維修定點；都不夠近時回傳 null。 */
export function nearestSpot(pos) {
  let best = null, bestD = SPOT_RADIUS;
  for (const spot of SPOTS) {
    const d = Math.hypot(pos.x - spot.x, pos.z - spot.z);
    if (d < bestD) [best, bestD] = [spot, d];
  }
  return best;
}

const ROBOT_R = 0.38;

/** 機器人中心點能不能站在 (x, z)。 */
export function walkable(x, z, passable) {
  if (x < ROOM.minX || x > ROOM.maxX || z < ROOM.minZ || z > ROOM.maxZ) return false;
  if (Math.abs(x) < TRENCH.halfWidth + ROBOT_R) {
    if (!passable || Math.abs(z) > PLATFORM.halfDepth - ROBOT_R) return false;
  }
  if (Math.abs(x - BOX.x) < BOX.halfW + ROBOT_R && Math.abs(z - BOX.z) < BOX.halfD + ROBOT_R) return false;
  if (Math.abs(x - CART.x) < CART.halfX + ROBOT_R && Math.abs(z - CART.z) < CART.halfZ + ROBOT_R) return false;
  if (Math.abs(x - CONSOLE.x) < CONSOLE.half + ROBOT_R && Math.abs(z - CONSOLE.z) < CONSOLE.half + ROBOT_R) return false;
  return true;
}

// 機器人拿線圈的位置：夾在兩支夾臂之間，軸向朝前。center 是線圈中心在機身前方的距離。
export const HOLD = { center: 0.7, up: 0.42, half: 0.272, radius: 0.24 };

/** 機器人在 (x, z)、朝向 heading 時，手上的線圈會不會撞到牆、控制箱、推車或測試台。 */
export function coilClear(x, z, heading) {
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const r = HOLD.radius;
  // 檢查線圈中心和最前端兩個點
  for (const d of [HOLD.center, HOLD.center + HOLD.half]) {
    const px = x + fx * d, pz = z + fz * d;
    if (Math.abs(px) > ROOM.halfWidth - r || pz < ROOM.wallZ + r || pz > ROOM.edgeZ) return false;
    for (const [o, hx, hz] of [[BOX, BOX.halfW, BOX.halfD], [CART, CART.halfX, CART.halfZ], [CONSOLE, CONSOLE.half, CONSOLE.half]]) {
      if (Math.abs(px - o.x) < hx + r * 0.5 && Math.abs(pz - o.z) < hz + r * 0.5) return false;
    }
  }
  return true;
}

export function near(pos, target, radius) {
  return Math.hypot(pos.x - target.x, pos.z - target.z) < radius;
}
