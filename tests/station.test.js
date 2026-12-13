// 站點結構：每一關在剖面上都有位置，路線一間接一間相鄰，進度存得起來也讀得回來。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ROOMS, LINKS, COLS, DECKS, MODULES, moduleOf, levelBefore, roomById, sideRooms, doorBetween, walkBetween, pickDoorZ, DOOR, adjacent, roomsBetween, routePoints, worldOffset, linkInto, loadProgress, markDone, PROGRESS_KEY,
} from '../src/station.js';

// 從關卡清單的 import 讀出已經做好的關卡（不載入 three.js）
const levelIds = [...readFileSync(new URL('../src/levels/index.js', import.meta.url), 'utf8').matchAll(/from '\.\/(\d-\d)\/index\.js'/g)].map((m) => m[1]);

it('做好的每一關都在站點圖上，而且不是「企劃中」', () => {
  assert.ok(levelIds.length >= 10);
  for (const id of levelIds) {
    const r = roomById(id);
    assert.ok(r?.level, `${id} 不在站點圖上`);
    assert.ok(!r.planned, `${id} 已經做好了，不該標成企劃中`);
  }
});

it('每格最多一間房，都在剖面範圍內', () => {
  const seen = new Set();
  for (const r of ROOMS) {
    assert.ok(r.col >= 0 && r.col < COLS, r.id);
    assert.ok(DECKS.some((d) => d.id === r.deck), r.id);
    const key = `${r.deck}:${r.col}`;
    assert.ok(!seen.has(key), `${key} 有兩間房`);
    seen.add(key);
  }
});

it('路線照關卡順序一間接一間，每段都是相鄰的兩間', () => {
  for (let i = 1; i < LINKS.length; i++) assert.equal(LINKS[i].from, LINKS[i - 1].to);
  for (const l of LINKS) assert.ok(adjacent(l.from, l.to), `${l.from} → ${l.to} 不相鄰`);
  const order = roomsBetween('service', LINKS.at(-1).to).filter((id) => roomById(id).level && !roomById(id).planned);
  assert.deepEqual(order, levelIds);
});

it('地圖路線：同層左右走、換層垂直走', () => {
  const pts = routePoints('1-2', '2-1');
  assert.equal(pts.length, 4); // 1-2 → 1-3 → 上樓到 1-4 → 2-1
  for (let i = 1; i < pts.length; i++) assert.ok(pts[i].x === pts[i - 1].x || pts[i].y === pts[i - 1].y);
  assert.equal(routePoints('2-1', '1-2'), null);
});

it('連續場景的偏移：相鄰兩間差 12 m，上下層差 4 m', () => {
  const a = worldOffset('1-1'), b = worldOffset('1-2'), up = worldOffset('1-4'), low = worldOffset('1-3');
  assert.equal(b.x - a.x, 12);
  assert.equal(up.y - low.y, 4);
  assert.equal(up.x, low.x);
});

it('過關進度：存進去讀得回來，壞掉的資料和不存在的關卡會略過', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.deepEqual(loadProgress(storage), []);
  markDone(storage, '1-1');
  markDone(storage, '1-1');
  markDone(storage, 'service');
  assert.deepEqual(markDone(storage, '1-2'), ['1-1', '1-2']);
  assert.deepEqual(loadProgress(storage), ['1-1', '1-2']);
  mem.set(PROGRESS_KEY, '{壞掉');
  assert.deepEqual(loadProgress(storage), []);
  mem.set(PROGRESS_KEY, '["9-9","2-1"]');
  assert.deepEqual(loadProgress(storage), ['2-1']);
  assert.deepEqual(loadProgress(null), []);
});

it('通道照概念圖：下層、外壁往右走，上層往左走；換層是升降平台或爬梯', () => {
  for (const l of LINKS) {
    const a = roomById(l.from), b = roomById(l.to);
    if (a.deck !== b.deck) {
      assert.ok(['lift', 'ladder'].includes(l.kind), `${l.from} → ${l.to} 換層要用升降平台或爬梯`);
      assert.equal(a.col, b.col);
      continue;
    }
    assert.equal(l.kind, a.deck === 'outer' ? 'walk' : 'door', `${l.from} → ${l.to}`);
    assert.equal(b.col - a.col, a.deck === 'upper' ? -1 : 1, `${l.from} → ${l.to} 方向不對`);
  }
  assert.equal(LINKS.find((l) => l.to === '1-4').kind, 'lift');
  assert.equal(LINKS.find((l) => l.to === '3-1').kind, 'ladder');
});

it('艙段：每一欄剛好屬於一個艙段；轉軌站從外壁甲板經艙口爬下去，地圖路線照上一關點亮', () => {
  for (let c = 0; c < COLS; c++) assert.equal(MODULES.filter((m) => c >= m.cols[0] && c <= m.cols[1]).length, 1, `第 ${c} 欄`);
  assert.equal(moduleOf(roomById('4-1')).id, 'transfer');
  assert.equal(moduleOf(roomById('3-4')).id, 'main');
  assert.equal(linkInto('4-1').kind, 'ladder');
  assert.equal(levelBefore('service'), null);
  assert.equal(levelBefore('hatch'), '3-4');
  assert.equal(levelBefore('4-1'), '4-1');
});

it('連續場景：同層左右鄰房不跨艙段；每一扇側門、每一段外壁步道都找得到兩邊都站得下的位置', async () => {
  assert.deepEqual(sideRooms('1-2'), { '-1': '1-1', '1': '1-3' });
  assert.deepEqual(sideRooms('1-1'), { '-1': 'service', '1': '1-2' });
  assert.equal(sideRooms('1-3')['1'], null); // 主艙右端，旁邊的 4-3 在另一個艙段
  assert.equal(sideRooms('4-3')['-1'], null);
  assert.ok(doorBetween('1-2', '1-1'));
  assert.equal(doorBetween('machine', 'service'), null);
  assert.equal(doorBetween('1-3', '1-4'), null); // 換層是升降平台，不是側門
  // 外壁甲板沒有側門，3-1 到 3-4 沿步道直接走過去，跨過去的 z 也要兩邊都站得下
  assert.ok(walkBetween('3-2', '3-1'));
  assert.equal(walkBetween('2-4', '2-3'), null);
  for (const l of LINKS.filter((x) => x.kind === 'door' || (x.kind === 'walk' && roomById(x.from).level && roomById(x.to).level))) {
    const a = roomById(l.from), b = roomById(l.to);
    assert.equal(a.deck, b.deck);
    const [left, right] = a.col < b.col ? [a, b] : [b, a];
    const lay = async (r) => (r.level && !r.planned ? import(`../src/levels/${r.id}/layout.js`) : null);
    const [La, Lb] = await Promise.all([lay(left), lay(right)]);
    const free = (L, x) => (L ? (z) => L.walkable(x, z) : () => true);
    const z = pickDoorZ(free(La, DOOR.inside), free(Lb, -DOOR.inside));
    assert.ok(z != null, `${left.id} | ${right.id} 找不到側門位置`);
    if (La) assert.ok(La.walkable(DOOR.inside, z));
    if (Lb) assert.ok(Lb.walkable(-DOOR.inside, z));
  }
});

it('側門位置：從前面往後找第一個兩邊都站得下的 z', () => {
  assert.equal(pickDoorZ(() => true, () => true), 2.2);
  assert.equal(pickDoorZ((z) => z < 1, (z) => z < 0), -0.25); // 門口前後各留 0.2
  assert.equal(pickDoorZ(() => false, () => true), null);
});
