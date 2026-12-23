// 環境套件（規格 010）：牆上的銅管、線槽、配電箱、錶板、警示牌、牆燈，地上的貨箱、油桶、工具、格柵。
// 全部是裝飾，不能操作：顏色跟著背景壓暗（backdrop.js 的 env-kit 規則），碰撞照各關 layout.js 的 PROPS，不看模型。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { setLight } from './models.js';
import { instancesOf, place, segs } from './instancing.js';

export const ENV_KIT = 'env-kit';

/** 零件的外框（公尺，寬 × 高 × 深）。 */
export const KIT_SIZE = {
  'crate-large': [0.836, 0.618, 0.716], 'crate-small': [0.598, 0.449, 0.556], 'wood-crate': [0.592, 0.5, 0.588],
  barrel: [0.494, 0.8, 0.494], 'work-lamp': [0.54, 1.39, 0.5], toolbox: [0.494, 0.246, 0.248], 'cable-coil': [0.73, 0.134, 0.7],
  'breaker-box': [0.59, 0.8, 0.243], 'gauge-panel': [0.89, 0.59, 0.202], 'vent-grille': [0.6, 0.4, 0.061], 'warning-sign': [0.4, 0.3, 0.026],
};
const ROUND = new Set(['barrel', 'work-lamp']); // 不能壓扁的：等比縮小，不照碰撞框拉長
const WALL_GAP = 0.03; // 牆板和窗柱比後牆正面凸出約 3 cm，掛件往前放這麼多才不會陷進去

let kit = null; // 零件名稱 → 合併好的節點

/** main 載完模型後呼叫。同一個零件裡材質相同的網格合併成一個：錶板有 55 個網格，一間房會放好幾種。 */
export function setEnvKit(asset) {
  if (kit || asset?.source !== 'glb') return;
  setLight(lightOf(asset.root, 'wall-lamp-mat'), '#ffb054', 1.7);
  setLight(lightOf(asset.root, 'work-lamp-mat'), '#ffb054', 0.7);
  kit = {};
  for (const node of asset.root.children) kit[node.name] = merged(node);
}

/** 用到某個材質的網格（燈面）。 */
function lightOf(root, material) {
  let found = null;
  root.traverse((o) => o.isMesh && o.material.name === material && (found = o));
  return found;
}

function merged(node) {
  node.updateWorldMatrix(true, true);
  const inv = node.matrixWorld.clone().invert();
  const byMaterial = new Map();
  node.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld));
    if (!byMaterial.has(o.material)) byMaterial.set(o.material, []);
    byMaterial.get(o.material).push(g);
  });
  const out = new THREE.Group();
  for (const [material, list] of byMaterial) out.add(new THREE.Mesh(mergeGeometries(list), material));
  return out;
}

export const hasKit = () => !!kit;
const part = (name, list, opts) => instancesOf(kit[name], list, opts);

/** 這個擺設用哪種零件：PROPS 可以寫 kind 指定，沒寫就看高度。 */
export const propKind = (p) => p.kind ?? (p.h >= 0.6 ? 'crate-large' : p.h >= 0.5 ? 'wood-crate' : 'crate-small');

/** 擺設縮放多少：貨箱剛好填滿碰撞框；圓的等比縮小到放得進去。 */
export function propScale(p) {
  const kind = propKind(p), [w, h, d] = KIT_SIZE[kind];
  if (ROUND.has(kind)) {
    const k = Math.min(1, (p.halfX * 2) / w, (p.halfZ * 2) / d);
    return { sx: k, sy: k, sz: k };
  }
  return { sx: (p.halfX * 2) / w, sy: p.h / h, sz: (p.halfZ * 2) / d };
}

/** 地上的擺設（PROPS）：{ x, z, halfX, halfZ, h, kind, ry, top }，top 是疊在上面的小東西（工具箱、電線圈）。 */
export function kitProps(props) {
  const g = new THREE.Group();
  for (const p of props) {
    g.add(part(propKind(p), [place(p.x, 0, p.z, { ...propScale(p), ry: p.ry ?? 0 })]));
    if (p.top) g.add(part(p.top, [place(p.x, p.h, p.z, { ry: p.top === 'toolbox' ? 0.25 : 0 })]));
  }
  return g;
}

export const kitGrates = (grates) => part('floor-grate', grates.map(([x, z]) => place(x, 0, z)), { cast: false });

/** 牆燈：[x, y] 是燈的中心。 */
export const kitLamps = (lamps, wallZ) => part('wall-lamp', lamps.map(([x, y]) => place(x, y - 0.126, wallZ + WALL_GAP)), { cast: false });

/** 牆上的掛件：decor = { tray: [x0, x1, y]，items: [[零件, x, 底邊 y]] }。 */
export function kitDecor({ tray, items = [] }, wallZ) {
  const g = new THREE.Group();
  const z = wallZ + WALL_GAP;
  if (tray) g.add(part('cable-tray-1m', segs(tray[0], tray[1]).map((s) => place(s.x, tray[2], z, { sx: s.w })), { cast: false }));
  for (const [name, x, y] of items) g.add(part(name, [place(x, y, name === 'vent-grille' ? z - 0.027 : z)]));
  return g;
}

/**
 * 舷窗上方的兩條管（粗的銅管、細的鋼管），兩端在窗柱前面彎下去落地。floorAt(x)：那個位置的地面高度（維修溝裡比較低）。
 * 模型只有往右彎的彎頭；左端整組鏡像（放在 scale.x = -1 的群組裡，three 會自己翻面）。
 */
const PIPE_Y = 2.6, BEND = { x: 0.117, y: -0.329 }, FLANGE_TOP = 0.1;
export function kitPipes(winL, winR, wallZ, floorAt) {
  const g = new THREE.Group();
  const z = wallZ + WALL_GAP + 0.015; // 窗柱再凸出一點
  const left = winL + 0.21, right = winR - 0.14; // 兩端粗管落下的 x：一粗一細兩條的中間對準窗柱
  g.add(part('pipe-run-1m', segs(left + BEND.x, right - BEND.x).map((s) => place(s.x, PIPE_Y, z, { sx: s.w }))));
  for (const [x, dir] of [[left, -1], [right, 1]]) {
    const end = new THREE.Group();
    end.position.set(x, 0, z);
    end.scale.x = dir;
    const floor = floorAt(x), top = PIPE_Y + BEND.y, n = Math.round(top - floor), len = (top - floor - FLANGE_TOP) / n;
    end.add(part('pipe-elbow-down', [place(-BEND.x, PIPE_Y, 0)]));
    end.add(part('pipe-riser-1m', Array.from({ length: n }, (_, i) => place(0, top - i * len, 0, { sy: len }))));
    end.add(part('pipe-floor-flange', [place(0, floor, 0)]));
    g.add(end);
  }
  return g;
}
