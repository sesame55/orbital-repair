// 關卡 1-1 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.55, maxZ: 2.7, halfWidth: 5.9, backZ: -3.1 };
export const TRENCH = { halfWidth: 1.22, depth: 0.75 };
export const PLATFORM = { halfDepth: 0.75, lowY: -0.55, travel: 0.55 };

export const BOX = { x: -3.55, z: -1.6, halfW: 1.1, halfD: 0.5 };
export const CART = { x: -5.0, z: -0.5, halfX: 0.55, halfZ: 0.33, top: 0.58 };
// faceZ：後牆正面，艙門模型原點對齊這裡；holeW／holeH：牆上門洞（含門框）的寬高
export const EXIT = { x: 4.55, z: -2.3, doorZ: -3.05, faceZ: -2.97, holeW: 2.2, holeH: 2.64 };
export const START = { x: -4.3, z: 1.6 };

export const BOX_USE = { x: BOX.x, z: BOX.z + 1.1 };
const ROBOT_R = 0.38;

/** 機器人中心點能不能站在 (x, z)。 */
export function walkable(x, z, passable) {
  if (x < ROOM.minX || x > ROOM.maxX || z < ROOM.minZ || z > ROOM.maxZ) return false;
  if (Math.abs(x) < TRENCH.halfWidth + ROBOT_R) {
    if (!passable || Math.abs(z) > PLATFORM.halfDepth - ROBOT_R) return false;
  }
  if (Math.abs(x - BOX.x) < BOX.halfW + ROBOT_R && Math.abs(z - BOX.z) < BOX.halfD + ROBOT_R) return false;
  if (Math.abs(x - CART.x) < CART.halfX + ROBOT_R && Math.abs(z - CART.z) < CART.halfZ + ROBOT_R) return false;
  return true;
}

export function near(pos, target, radius) {
  return Math.hypot(pos.x - target.x, pos.z - target.z) < radius;
}
