// 關卡 3-2 氣密艙門：關隔離閥把管路分段、用壓力錶找出漏的那段，隔離後換密封圈，閥全開加壓測試。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, toggleValve, measure, replaceSeal, test, complete, component, isolated, repairHint,
  facts, hintView, askHint, report,
} from '../src/levels/3-2/state.js';
import { starsFor } from '../src/rating.js';

const fresh = (leak = 3) => createState({ puzzle: { leak } });

it('隨機產生的題目：四段都會出現', () => {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const seen = new Set();
  for (let i = 0; i < 60; i++) seen.add(createState({ random }).leak);
  assert.deepEqual([...seen].sort(), [1, 2, 3, 4]);
});

it('關上的閥把管路分開；量測時連在一起的段讀數一樣', () => {
  const s = fresh(3);
  assert.deepEqual(component(s, 2), [0, 1, 2, 3, 4]);
  assert.equal(measure(s, 'p1'), 'falling');
  assert.ok(toggleValve(s, 'v3'));
  assert.deepEqual(s.readings, {}); // 動過閥讀數清掉
  assert.deepEqual(component(s, 1), [0, 1, 2]);
  assert.deepEqual(component(s, 4), [3, 4]);
  assert.equal(measure(s, 'p1'), 'steady');
  assert.equal(s.readings[2], 'steady');
  assert.equal(measure(s, 'p4'), 'falling');
  assert.deepEqual([...s.cands].sort(), [3, 4]);
});

it('換密封圈前要先把那段兩邊的閥關上；第 4 段只要關 V4', () => {
  const s = fresh(2);
  let a = actionAt(s, 'p2', 'e');
  assert.equal(a.ok, false);
  assert.match(a.label, /V2 和 V3/);
  toggleValve(s, 'v2');
  assert.equal(replaceSeal(s, 'p2'), false);
  toggleValve(s, 'v3');
  assert.ok(isolated(s, 2));
  assert.ok(replaceSeal(s, 'p2'));
  assert.ok(s.fixed);
  assert.equal(actionAt(s, 'p2', 'e').ok, false); // 換過了

  const t = fresh(4);
  toggleValve(t, 'v4');
  assert.ok(isolated(t, 4));
  assert.ok(replaceSeal(t, 'p4'));
});

it('加壓測試要閥全開；沒修好會失敗，修好才完成', () => {
  const s = fresh(1);
  assert.equal(test(s), false);
  toggleValve(s, 'v1');
  assert.equal(actionAt(s, 'door', 'e').ok, false);
  toggleValve(s, 'v2');
  replaceSeal(s, 'p1');
  assert.equal(test(s), null);
  assert.match(repairHint(s), /把 V1、V2 打開/);
  toggleValve(s, 'v1');
  toggleValve(s, 'v2');
  assert.equal(test(s), true);
  assert.equal(complete(s), true);
  assert.ok(s.done);
});

it('照著提示做，四種漏法都修得好', () => {
  for (const leak of [1, 2, 3, 4]) {
    const s = fresh(leak);
    for (let step = 0; step < 40 && !s.done; step++) {
      const h = repairHint(s);
      let m;
      if (/控制盤按 E/.test(h) && !/打開/.test(h)) {
        test(s);
        if (s.pressurized) complete(s);
      } else if ((m = h.match(/把 (V[\d、V]+) 打開/))) {
        for (const v of m[1].split('、')) toggleValve(s, `v${v.slice(1)}`);
      } else if ((m = h.match(/還要關 ([V\d、]+)/))) {
        for (const v of m[1].split('、')) toggleValve(s, `v${v.slice(1)}`);
      } else if ((m = h.match(/到第 (\d) 段的法蘭前按 E/))) {
        assert.ok(replaceSeal(s, `p${m[1]}`), h);
      } else if ((m = h.match(/關上 V(\d) 把它分成兩半/)) || (m = h.match(/V(\d) 已經關著/))) {
        const v = +m[1];
        if (s.open[v]) toggleValve(s, `v${v}`);
        measure(s, `p${v}`); // 量閥右邊那半
        if (s.readings[v] === 'steady') measure(s, `p${v - 1}`);
      } else assert.fail(`看不懂的提示：${h}`);
    }
    assert.ok(s.done, `漏在第 ${leak} 段沒修好`);
  }
});

/** 先測一次、照對半分量兩次，再修好。answer：每一步都把提示看到底。 */
function solve(leak, { answer = false } = {}) {
  const s = fresh(leak);
  const ask = () => answer && (askHint(s), askHint(s));
  test(s);
  ask();
  toggleValve(s, 'v3');
  measure(s, 'p1');
  ask();
  const v = leak <= 2 ? 2 : 4;
  toggleValve(s, `v${v}`);
  measure(s, `p${leak <= 2 ? 1 : 3}`);
  ask();
  for (const n of [leak, leak + 1]) if (n <= 4 && s.open[n]) toggleValve(s, `v${n}`);
  assert.ok(replaceSeal(s, `p${leak}`));
  for (const n of [1, 2, 3, 4]) if (!s.open[n]) toggleValve(s, `v${n}`);
  assert.equal(test(s), true);
  return s;
}

it('平常顯示的文字不洩漏答案：漏在哪一段看不出來，也不說下一步', () => {
  for (const leak of [1, 2, 3, 4]) {
    const s = fresh(leak);
    test(s);
    assert.equal(facts(s), facts((() => { const t = fresh(1); test(t); return t; })()));
    toggleValve(s, 'v3');
    measure(s, 'p1');
    toggleValve(s, 'v2');
    measure(s, 'p1');
    assert.doesNotMatch(facts(s), /漏的是|按 [EQ]|分成兩半|先關|打開/);
  }
});

it('提示分兩段：先方向、再答案；換一步就重新收起來', () => {
  const s = fresh(3);
  assert.equal(hintView(s).note, '不影響評等'); // 一開始只是操作步驟
  assert.ok(askHint(s));
  assert.match(hintView(s).text, /加壓/);
  assert.equal(report(s).penalty, 0);
  test(s);
  assert.equal(hintView(s).level, 0);
  askHint(s);
  assert.match(hintView(s).text, /連在一起/);
  assert.doesNotMatch(hintView(s).text, /V\d/); // 方向不說是哪個閥
  askHint(s);
  assert.equal(hintView(s).text, repairHint(s));
  assert.equal(askHint(s), false); // 沒有更多了，不再扣
  assert.equal(report(s).penalty, 3);
  toggleValve(s, 'v3');
  assert.equal(hintView(s).level, 2); // 還在同一步：答案留著，不重複扣
  measure(s, 'p1');
  assert.equal(hintView(s).level, 0);
});

it('評等：對半分兩次、沒看提示是三星，四種漏法都做得到', () => {
  for (const leak of [1, 2, 3, 4]) {
    const r = report(solve(leak));
    assert.equal(r.penalty, 0, `漏在第 ${leak} 段`);
    assert.ok(r.rows.every((x) => x.ok));
  }
  assert.equal(starsFor(report(solve(2, { answer: true })).penalty), 1);
});

it('評等：不量測直接一段一段換，拿不到三星', () => {
  for (const leak of [1, 2, 3, 4]) {
    const s = fresh(leak);
    test(s);
    for (let k = 1; k <= 4 && !s.fixed; k++) {
      for (const n of [k, k + 1]) if (n <= 4 && s.open[n]) toggleValve(s, `v${n}`);
      replaceSeal(s, `p${k}`);
    }
    for (const n of [1, 2, 3, 4]) if (!s.open[n]) toggleValve(s, `v${n}`);
    assert.equal(test(s), true);
    assert.equal(starsFor(report(s).penalty), leak === 1 ? 2 : 1); // 第一段就猜中也只有兩星
    assert.ok(report(s).rows.filter((x) => !x.ok).length >= 2); // 沒量測、沒確定就換都要列出來
  }
});

it('已經顯示的讀數再量一次不算次數', () => {
  const s = fresh(1);
  measure(s, 'p1');
  measure(s, 'p4');
  assert.equal(s.measures, 1);
  toggleValve(s, 'v2');
  measure(s, 'p4');
  assert.equal(s.measures, 2);
});
