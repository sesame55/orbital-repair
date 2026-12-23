// 關卡 3-1 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
// 外壁維修甲板：中間是中繼天線，四周一圈圍欄分成 8 個方向（北朝後牆、東朝 +X），
// 圍欄上有幾片立著的遮板；左前方是天線控制台（方位、仰角、鎖定）。

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95 };
const FRONT_Z = 3.05;

// 中繼天線（規格 021）：方位 k 的方向 = (sin 45k°, -cos 45k°)，北（k = 0）朝後牆
export const ANT = { x: 0, z: -0.1, ring: 1.5, fence: 0.2 };
export const dirVec = (k) => ({ x: Math.sin((k * Math.PI) / 4), z: -Math.cos((k * Math.PI) / 4) });
export const ringPoint = (k, r) => ({ x: ANT.x + r * dirVec(k).x, z: ANT.z + r * dirVec(k).z });

// 天線控制台（規格 021）：三個位置由左到右是方位、仰角、鎖定
export const CONSOLE = { x: -3.7, z: 1.4, halfX: 1.0, halfZ: 0.3, partX: { az: -0.7, el: 0, lock: 0.7 } };
export const START = { x: 3.6, z: 1.6 };
// 左後方的艙口（從 2-4 爬梯上來，位置同 station.js 的 LINKS）：三邊護欄，出口朝 +X
export const HATCH = { x: -5.1, z: -1.6, halfX: 0.75, halfZ: 0.75 };
export const HATCH_EXIT = { x: HATCH.x + 1.3, z: HATCH.z };

export const WINDOW = [-1.6, 1.6];
export const GUIDE_CONSOLE = [[START.x - 0.6, START.z + 0.2], [0, 2.3], [CONSOLE.x, CONSOLE.z + 0.75]];
export const RAILS = [{ x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z }];
export const PROPS = [
  { x: 5.0, z: -2.0, halfX: 0.42, halfZ: 0.36, h: 0.62 },
  { x: 4.2, z: -2.1, halfX: 0.3, halfZ: 0.28, h: 0.45 },
];

/** 定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E／Q。 */
const SHUTTER_REACH = 2.25;
export const SPOTS = [
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ id: `s${k}`, ...ringPoint(k, SHUTTER_REACH), faceX: ANT.x, faceZ: ANT.z })),
  ...Object.entries(CONSOLE.partX).map(([id, dx]) => ({
    id, x: CONSOLE.x + dx, z: CONSOLE.z + CONSOLE.halfZ + 0.75, faceX: CONSOLE.x + dx, faceZ: CONSOLE.z,
  })),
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

// 維修區：天線圍欄四周、控制台前
export const ZONES = [
  { x: ANT.x, z: ANT.z, radius: 2.7, focus: { x: ANT.x, z: ANT.z, y: 0.8 } },
  { x: CONSOLE.x, z: CONSOLE.z + 0.9, radius: 1.5, focus: { x: CONSOLE.x + 0.8, z: 0.4, y: 0.9, zoom: 0.25 } },
];
export const zoneAt = (pos) => ZONES.find((zn) => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.radius) ?? null;

const ROBOT_R = 0.38;
const BOXES = [CONSOLE, HATCH, ...PROPS];

export function walkable(x, z) {
  if (x < ROOM.minX || x > ROOM.maxX || z < ROOM.minZ || z > ROOM.maxZ) return false;
  // 天線圍欄是一圈圓：機器人不能進到圈裡
  if (Math.hypot(x - ANT.x, z - ANT.z) < ANT.ring + ANT.fence + ROBOT_R) return false;
  for (const o of BOXES) {
    if (Math.abs(x - o.x) < o.halfX + ROBOT_R && Math.abs(z - o.z) < o.halfZ + ROBOT_R) return false;
  }
  return true;
}

/** 站在地上的設備：畫接觸陰影用（貨箱和牆腳由 room.js 加）。 */
export const FOOTPRINTS = [CONSOLE, { ...ANT, half: 0.45, round: 0.45, soft: 0.5 }];
