// 點設備時機器人自己走過去用的尋路：在地板上鋪 0.1 m 的格子，用 A* 找一條繞過設備、護欄的路，
// 再把路拉直（看得到的轉折點就直接走過去），回傳要依序走到的點。
const STEP = 0.1;
const BOUNDS = { minX: -7, maxX: 7, minZ: -5, maxZ: 4 };
const COLS = Math.round((BOUNDS.maxX - BOUNDS.minX) / STEP) + 1;
const ROWS = Math.round((BOUNDS.maxZ - BOUNDS.minZ) / STEP) + 1;
// 起點和終點附近這個距離內只檢查機器人本身，不檢查手上的東西：
// 站在定點面向設備時，手上的零件本來就伸到設備前面（鍵盤操作的自動靠近也是這樣走進去）。
const RELAX = 0.8;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

const cellX = (i) => BOUNDS.minX + (i % COLS) * STEP;
const cellZ = (i) => BOUNDS.minZ + Math.floor(i / COLS) * STEP;

/**
 * 從 from 走到 to 的路線點 [{ x, z }]（不含起點，最後一點就是 to）；走不到回傳 null。
 * walk(x, z)：機器人中心能不能站在這裡；carry(x, z, heading)：面向 heading 時手上的東西會不會撞到。
 */
export function findPath(from, to, walk, carry = () => true) {
  const ok = pathClear(from, to, walk, carry);
  if (lineClear(from, to, ok)) return [{ x: to.x, z: to.z }];
  const start = nearestCell(from, ok);
  const goal = nearestCell(to, ok);
  if (start < 0 || goal < 0) return null;

  // A*：g 是走過的距離，f = g + 到終點的直線距離
  const g = new Float32Array(COLS * ROWS).fill(Infinity);
  const prev = new Int32Array(COLS * ROWS).fill(-1);
  const closed = new Uint8Array(COLS * ROWS);
  const heap = new Heap();
  const gx = cellX(goal), gz = cellZ(goal);
  const h = (i) => Math.hypot(cellX(i) - gx, cellZ(i) - gz);
  g[start] = 0;
  heap.push(start, h(start));
  let found = false;
  while (heap.size) {
    const i = heap.pop();
    if (closed[i]) continue;
    closed[i] = 1;
    if (i === goal) {
      found = true;
      break;
    }
    const c = i % COLS, r = Math.floor(i / COLS);
    for (const [dc, dr] of DIRS) {
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
      const n = nr * COLS + nc;
      if (closed[n]) continue;
      const nx = cellX(n), nz = cellZ(n);
      if (!ok(nx, nz, Math.atan2(dc, dr))) continue;
      // 斜走不能切過角落
      if (dc && dr && (!ok(cellX(i) + dc * STEP, cellZ(i), Math.atan2(dc, 0)) || !ok(cellX(i), cellZ(i) + dr * STEP, Math.atan2(0, dr)))) continue;
      const cost = g[i] + (dc && dr ? Math.SQRT2 : 1) * STEP;
      if (cost < g[n]) {
        g[n] = cost;
        prev[n] = i;
        heap.push(n, cost + h(n));
      }
    }
  }
  if (!found) return null;

  const cells = [];
  for (let i = goal; i >= 0; i = prev[i]) cells.unshift({ x: cellX(i), z: cellZ(i) });
  cells.push({ x: to.x, z: to.z });

  // 拉直：從目前的點看出去，能直接走到的最遠點就是下一個轉折點
  const path = [];
  let at = from;
  let k = 0;
  while (k < cells.length) {
    let far = k;
    for (let j = cells.length - 1; j > k; j--) {
      if (lineClear(at, cells[j], ok)) {
        far = j;
        break;
      }
    }
    path.push(cells[far]);
    at = cells[far];
    k = far + 1;
  }
  return path;
}

/** 尋路用的通行判斷（起點、終點附近不檢查手上的東西）。 */
export function pathClear(from, to, walk, carry = () => true) {
  return (x, z, h) => walk(x, z)
    && (Math.hypot(x - from.x, z - from.z) < RELAX || Math.hypot(x - to.x, z - to.z) < RELAX || carry(x, z, h));
}

/** 兩點之間的直線每 5 cm 檢查一次能不能走。 */
function lineClear(a, b, ok) {
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
  if (d < 1e-6) return true;
  const heading = Math.atan2(dx, dz);
  const n = Math.ceil(d / 0.05);
  for (let s = 1; s <= n; s++) {
    const t = s / n;
    if (!ok(a.x + dx * t, a.z + dz * t, heading)) return false;
  }
  return true;
}

/** 離某點最近、可以站的格子（找不到回傳 -1）。 */
function nearestCell(p, ok) {
  const c0 = Math.round((p.x - BOUNDS.minX) / STEP), r0 = Math.round((p.z - BOUNDS.minZ) / STEP);
  let best = -1, bestD = Infinity;
  for (let dr = -3; dr <= 3; dr++) {
    for (let dc = -3; dc <= 3; dc++) {
      const c = c0 + dc, r = r0 + dr;
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) continue;
      const i = r * COLS + c;
      const x = cellX(i), z = cellZ(i);
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < bestD && ok(x, z, Math.atan2(x - p.x, z - p.z)) && lineClear(p, { x, z }, ok)) [best, bestD] = [i, d];
    }
  }
  return best;
}

/** 最小堆積（依 f 取出格子）。 */
class Heap {
  constructor() {
    this.items = [];
    this.keys = [];
  }
  get size() {
    return this.items.length;
  }
  push(item, key) {
    const { items, keys } = this;
    let i = items.length;
    items.push(item);
    keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= keys[i]) break;
      [items[p], items[i]] = [items[i], items[p]];
      [keys[p], keys[i]] = [keys[i], keys[p]];
      i = p;
    }
  }
  pop() {
    const { items, keys } = this;
    const top = items[0];
    const lastItem = items.pop(), lastKey = keys.pop();
    if (items.length) {
      items[0] = lastItem;
      keys[0] = lastKey;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < items.length && keys[l] < keys[m]) m = l;
        if (r < items.length && keys[r] < keys[m]) m = r;
        if (m === i) break;
        [items[m], items[i]] = [items[i], items[m]];
        [keys[m], keys[i]] = [keys[i], keys[m]];
        i = m;
      }
    }
    return top;
  }
}
