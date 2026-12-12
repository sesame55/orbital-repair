// 關卡 3-2 氣密艙門：關隔離閥把管路分段、用壓力錶找出漏的那段，隔離後換密封圈，閥全開加壓測試。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, toggleValve, measure, replaceSeal, test, complete, component, isolated, repairHint,
} from '../src/levels/3-2/state.js';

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
