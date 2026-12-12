// 關卡 3-4 外壁線束：導通測試器沿線束量，前一站好、這一站不好就是壞在這個盒子；一個接頭鬆、一條線斷。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, measure, fix, power, complete, wireAt, lampState, located, summary, repairHint,
  BOXES, GROUP, PANEL_POS,
} from '../src/levels/3-4/state.js';

// 固定題目：J3 的接頭 B 鬆了（7–12 時通時斷），J2 的第 4 條斷了
const fresh = () => createState({ puzzle: { loose: { box: 3, group: 'B' }, broken: { box: 2, wire: 4 } } });

it('隨機題目：鬆的接頭一組六條，斷的那條在另一組', () => {
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const boxes = new Set();
  for (let i = 0; i < 60; i++) {
    const s = createState({ random });
    assert.ok(!GROUP[s.loose.group].includes(s.broken.wire));
    boxes.add(s.loose.box);
    boxes.add(s.broken.box);
  }
  assert.deepEqual([...boxes].sort(), BOXES);
});

it('燈號：六盞一閃一閃、一盞不亮；導通從壞的盒子之後才不好', () => {
  const s = fresh();
  assert.equal(lampState(s, 8), 'flaky');
  assert.equal(lampState(s, 4), 'open');
  assert.equal(lampState(s, 1), 'ok');
  assert.equal(wireAt(s, 4, 1), 'ok');
  assert.equal(wireAt(s, 4, 2), 'open');
  assert.equal(wireAt(s, 9, 2), 'ok');
  assert.equal(wireAt(s, 9, 3), 'flaky');
  assert.equal(summary(measure(s, 'panel')), '斷 4 · 時通時斷 7–12');
});

it('沒量過不能修；前一站好、這一站不好才確定在這個盒子', () => {
  const s = fresh();
  assert.equal(actionAt(s, 'j3').ok, false);
  measure(s, 'j3');
  assert.equal(located(s, 'loose'), null); // J2 還沒量
  assert.equal(actionAt(s, 'j3').ok, false);
  measure(s, 'j2');
  assert.equal(located(s, 'loose'), 3);
  assert.equal(located(s, 'broken'), null); // J2 就斷了，J1 還沒量
  assert.ok(fix(s, 'j3'));
  assert.ok(s.looseFixed);
  assert.deepEqual(s.readings, {});
  measure(s, 'j2');
  measure(s, 'j1');
  assert.equal(located(s, 'broken'), 2);
  assert.match(actionAt(s, 'j2').label, /重新壓接第 4 條/);
});

it('第 1 個盒子：配電端子算是好的；同一個盒子兩處故障要修兩次', () => {
  const s = createState({ puzzle: { loose: { box: 1, group: 'A' }, broken: { box: 1, wire: 9 } } });
  measure(s, 'j1');
  assert.equal(located(s, 'loose'), 1);
  assert.equal(located(s, 'broken'), 1);
  assert.ok(fix(s, 'j1'));
  assert.equal(actionAt(s, 'j1').ok, false); // 讀數清掉了，要再量
  measure(s, 'j1');
  assert.ok(fix(s, 'j1'));
  assert.equal(power(s), true);
  assert.ok(complete(s));
});

it('送電：修好一處症狀會變，兩處都好才過關', () => {
  const s = fresh();
  assert.equal(power(s), false);
  assert.match(s.log.at(-1), /第 7–12 盞一閃一閃，第 4 盞完全不亮/);
  s.looseFixed = true;
  power(s);
  assert.match(s.log.at(-1), /第 4 盞完全不亮/);
  assert.doesNotMatch(s.log.at(-1), /一閃/);
  s.brokenFixed = true;
  assert.equal(power(s), true);
});

it('照著提示做，各種題目都修得好', () => {
  for (const lb of BOXES) for (const bb of BOXES) for (const g of ['A', 'B']) {
    const wire = g === 'A' ? 10 : 2;
    const s = createState({ puzzle: { loose: { box: lb, group: g }, broken: { box: bb, wire } } });
    let steps = 0;
    for (; steps < 40 && !s.fixed; steps++) {
      const h = repairHint(s);
      let m;
      if (/燈號盤按 E/.test(h)) power(s);
      else if (/燈號盤前按 Q/.test(h)) measure(s, 'panel');
      else if ((m = h.match(/到 J(\d) 前按 E/))) assert.ok(fix(s, `j${m[1]}`), h);
      else if ((m = h.match(/到 J(\d) 前按 Q/))) measure(s, `j${m[1]}`);
      else assert.fail(`看不懂的提示：${h}`);
    }
    assert.ok(s.fixed, `題目 ${lb} ${bb} ${g} 沒修好：${repairHint(s)}`);
    assert.ok(steps <= 14, `題目 ${lb} ${bb} ${g} 走了 ${steps} 步`);
  }
});

it('兩處都修好後，在接線盒前按 E 不再說「先量」，而是說去送電', () => {
  const s = createState({ puzzle: { loose: { box: 2, group: 'B' }, broken: { box: 3, wire: 3 } } });
  s.looseFixed = true;
  s.brokenFixed = true;
  const a = actionAt(s, 'j3');
  assert.equal(a.ok, false);
  assert.match(a.label, /兩處都修好了/);
  assert.doesNotMatch(a.label, /先按 Q/);
});
