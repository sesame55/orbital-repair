// 關卡 4-2 離合器組：從最外層拆起，摩擦片掛到零件架用測厚規量，太薄的報廢（備品也要量），照順序裝回試接合。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, take, put, scrap, measure, test, complete, repairHint,
  LAYERS, RACK, ORDER, LIMIT, topLayer, nextLayer, isWorn,
} from '../src/levels/4-2/state.js';

// 固定題目：A（第 3 層）磨薄，B（第 1 層）還好；備品第 7 格是舊品
const fresh = () => createState({ puzzle: { a: 2.38, b: 2.78, spares: [3.0, 2.44, 2.97] } });
const rackOf = (s, id) => RACK.find((r) => s.at[r] === id);
const emptyRack = (s) => RACK.find((r) => !s.at[r]);

/** 全部拆下掛到零件架。 */
function strip(s) {
  while (topLayer(s)) {
    assert.ok(take(s, 'pack'));
    assert.ok(put(s, emptyRack(s)));
  }
}

it('開局五層照順序，試接合打滑；備品有一片太薄', () => {
  const s = fresh();
  assert.deepEqual(LAYERS.map((l) => s.items[s.at[l]].kind), LAYERS.map((l) => ORDER[l]));
  assert.equal(test(s), 'slip');
  assert.ok(s.log.at(-1).includes('打滑'));
  assert.equal(RACK.slice(5).filter((r) => isWorn(s.items[s.at[r]])).length, 1);
  for (let i = 0; i < 30; i++) {
    const r = createState();
    const worn = ['fa', 'fb'].filter((id) => isWorn(r.items[id])).length;
    assert.ok(worn >= 1 && worn <= 2);
    assert.equal(['s1', 's2', 's3'].filter((id) => !isWorn(r.items[id])).length, 2);
  }
});

it('從最外層拆起；裝在軸上量不到，零件架上才量得到，而且只量摩擦片', () => {
  const s = fresh();
  assert.match(actionAt(s, 'pack').label, /拆下端蓋（第 5 層）/);
  assert.equal(actionAt(s, 'pack', 'q').ok, false);
  strip(s);
  assert.equal(nextLayer(s), 'l1');
  assert.equal(actionAt(s, rackOf(s, 'cv'), 'q').ok, false);
  assert.equal(measure(s, rackOf(s, 'fa')), 2.38);
  assert.ok(s.items.fa.measured);
  assert.match(s.log.at(-1), /低於容許值/);
});

it('報廢箱只收量過、太薄的摩擦片；少一層不能試接合', () => {
  const s = fresh();
  strip(s);
  take(s, rackOf(s, 'fa'));
  assert.match(actionAt(s, 'bin').label, /還沒量過/);
  put(s, emptyRack(s));
  measure(s, rackOf(s, 'fa'));
  measure(s, rackOf(s, 'fb'));
  take(s, rackOf(s, 'fb'));
  assert.match(actionAt(s, 'bin').label, /容許值內/);
  put(s, emptyRack(s));
  take(s, rackOf(s, 'fa'));
  assert.equal(scrap(s), 'fa');
  assert.deepEqual(s.bin, ['fa']);
  assert.equal(actionAt(s, 'console').ok, false);
});

it('順序裝錯會卡住；用沒量過的舊備品會打滑；量過的好片照順序裝回就修好', () => {
  const s = fresh();
  strip(s);
  // 先把鋼片裝在最裡層：卡住
  take(s, rackOf(s, 'st'));
  put(s, 'pack');
  for (const id of ['fb', 'fa', 'pl', 'cv']) {
    take(s, rackOf(s, id));
    put(s, 'pack');
  }
  assert.equal(test(s), 'jam');
  assert.match(s.log.at(-1), /第 1 層應該是摩擦片，裝成了鋼片/);
  strip(s);
  // 順序對，但第 3 層換成舊備品 s2（2.44）
  for (const id of ['fb', 'st', 's2', 'pl', 'cv']) {
    take(s, rackOf(s, id));
    put(s, 'pack');
  }
  assert.equal(test(s), 'slip');
  strip(s);
  for (const id of ['fb', 'st', 's1', 'pl', 'cv']) {
    take(s, rackOf(s, id));
    put(s, 'pack');
  }
  assert.equal(test(s), 'ok');
  assert.ok(s.fixed);
  assert.equal(actionAt(s, 'pack'), null);
  assert.ok(complete(s));
  assert.ok(s.done);
  assert.ok(LIMIT > 2.44);
});

it('照著提示做，各種題目都修得好', () => {
  const thick = { worn: 2.31, good: 2.84 };
  const puzzles = [];
  for (const a of ['worn', 'good']) for (const b of ['worn', 'good']) {
    if (a === 'good' && b === 'good') continue;
    for (const bad of [0, 1, 2]) {
      const spares = [3.0, 2.97, 2.97];
      spares[bad] = 2.49;
      puzzles.push({ a: thick[a], b: thick[b], spares });
    }
  }
  for (const puzzle of puzzles) {
    const s = createState({ puzzle });
    let steps = 0;
    for (; steps < 80 && !s.fixed; steps++) {
      const h = repairHint(s);
      let m;
      if (/控制台按 E 試接合/.test(h)) test(s);
      else if (/丟進離合器組右邊的報廢箱/.test(h)) assert.ok(scrap(s), h);
      else if ((m = h.match(/^手上的.*?(?:掛到零件架第 (\d) 格|先掛到零件架第 (\d) 格)/))) assert.ok(put(s, `r${m[1] ?? m[2]}`), h);
      else if (/^手上的.*裝回離合器組/.test(h)) assert.ok(put(s, 'pack'), h);
      else if (/從最外層拆起/.test(h)) assert.ok(take(s, 'pack'), h);
      else if ((m = h.match(/零件架第 (\d) 格的.*還沒量/))) assert.ok(measure(s, `r${m[1]}`) != null, h);
      else if ((m = h.match(/零件架第 (\d) 格的.*太薄：拿起來/))) assert.ok(take(s, `r${m[1]}`), h);
      else if ((m = h.match(/拿零件架第 (\d) 格/))) assert.ok(take(s, `r${m[1]}`), h);
      else assert.fail(`看不懂的提示：${h}`);
    }
    assert.ok(s.fixed, `題目 ${JSON.stringify(puzzle)} 沒修好：${repairHint(s)}`);
  }
});
