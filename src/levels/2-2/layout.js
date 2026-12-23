// 關卡 2-2 的空間配置（公尺，three.js 座標：+Y 朝上，+Z 朝鏡頭）。
// 貨運層：房間中間一條沿 x 方向的輸送帶，左端驅動輪（馬達），右端從動輪（兩支調整螺絲）；
// 控制台在右前方。

export const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95 };
const FRONT_Z = 3.05;

// 輸送帶（規格 017）：模型原點在地面、皮帶正中央下方。皮帶 x = -2.6..2.6、寬 0.8，頂面 0.85 m。
// 驅動輪在 -x 端（馬達再往外到 -3.15），從動輪在 +x 端，調整螺絲到 +3.05。
export const BELT = {
  x: 0, z: -0.9,
  x0: -2.6, x1: 2.6, halfW: 0.4, top: 0.85,
  frameX0: -3.15, frameX1: 3.05, frameHalfZ: 0.5,
  screwZ: 0.32, // 兩支調整螺絲在 z = ±0.32（相對皮帶中線）
};
// 試運轉控制台（沿用 006 測試台）
export const CONSOLE = { x: 3.2, z: 1.3, half: 0.2 };
export const START = { x: -4.0, z: 1.6 };

export const WINDOW = [-5.4, -3.4];
export const GUIDE_CONSOLE = [[START.x + 0.6, START.z - 0.1], [0.6, 1.0], [CONSOLE.x - 0.2, CONSOLE.z + 0.8]];
export const RAILS = [{ x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z }];
export const PROPS = [
  { x: 5.25, z: 2.3, halfX: 0.42, halfZ: 0.36, h: 0.62, top: 'toolbox' },
  { x: 4.45, z: 2.42, halfX: 0.3, halfZ: 0.28, h: 0.45, kind: 'work-lamp', ry: Math.PI },
];

/** 定點：機器人站在 (x, z)、面向 (faceX, faceZ) 時可以按 E／Q。 */
const SCREW_X = BELT.x + BELT.frameX1 - 0.1;
export const SPOTS = [
  { id: 'adjF', x: BELT.x + BELT.frameX1 + 0.7, z: BELT.z + BELT.screwZ, faceX: SCREW_X, faceZ: BELT.z + BELT.screwZ },
  { id: 'adjB', x: BELT.x + BELT.frameX1 + 0.7, z: BELT.z - BELT.screwZ, faceX: SCREW_X, faceZ: BELT.z - BELT.screwZ },
  { id: 'belt', x: BELT.x + 0.6, z: BELT.z + 1.15, faceX: BELT.x + 0.6, faceZ: BELT.z },
  { id: 'ruler', x: BELT.x + BELT.frameX0 - 0.7, z: BELT.z, faceX: BELT.x + BELT.x0, faceZ: BELT.z },
  { id: 'console', x: CONSOLE.x, z: CONSOLE.z + 0.75, faceX: CONSOLE.x, faceZ: CONSOLE.z },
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

// 維修區：輸送帶周圍（拉近看張力和對位讀數）
export const ZONES = [{ x: 0.2, z: -0.4, radius: 4.5, focus: { x: 0.2, z: -0.9 } }];
export const zoneAt = (pos) => ZONES.find((zn) => Math.hypot(pos.x - zn.x, pos.z - zn.z) < zn.radius) ?? null;

// 站在調整螺絲前：鏡頭再拉近到從動輪，看得清楚螺絲頭和從動輪歪斜
export const SCREW_VIEW = { x: BELT.x + BELT.x1 + 0.2, z: BELT.z, y: 0.75, zoom: 0.68, radius: 0.9 };
export const atScrews = (pos) => Math.hypot(pos.x - (BELT.x + BELT.frameX1 + 0.7), pos.z - BELT.z) < SCREW_VIEW.radius;

const ROBOT_R = 0.38;
const FRAME = {
  x: BELT.x + (BELT.frameX0 + BELT.frameX1) / 2, z: BELT.z,
  halfX: (BELT.frameX1 - BELT.frameX0) / 2, halfZ: BELT.frameHalfZ,
};
const OBSTACLES = [
  FRAME,
  { x: CONSOLE.x, z: CONSOLE.z, halfX: CONSOLE.half, halfZ: CONSOLE.half },
  ...PROPS,
];

export function walkable(x, z) {
  if (x < ROOM.minX || x > ROOM.maxX || z < ROOM.minZ || z > ROOM.maxZ) return false;
  for (const o of OBSTACLES) {
    if (Math.abs(x - o.x) < o.halfX + ROBOT_R && Math.abs(z - o.z) < o.halfZ + ROBOT_R) return false;
  }
  return true;
}

/** 站在地上的設備：畫接觸陰影用（貨箱和牆腳由 room.js 加；輸送帶是架高的，淡一點）。 */
export const FOOTPRINTS = [{ ...FRAME, strength: 0.4 }, CONSOLE];

/** 牆上的裝飾掛件（env-kit）：[零件, x, 底邊 y]。 */
export const DECOR = { tray: [-3.2, 5.8, 2.62], items: [['breaker-box', -2.7, 1.2], ['warning-sign', -2.0, 1.5], ['gauge-panel', 2.7, 1.3]] };
