// 關卡 4-1 雙轉子同步：試轉中讀相位錶，分離離合器用手輪轉（每個轉子最多 ±2 格），相位差 0 才能接軌。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, toggleClutch, turn, toggleTrial, readMeter, couple, complete,
  phaseDiff, chalkDiff, wrapDiv, turnPlan, repairHint,
} from '../src/levels/4-1/state.js';

// 固定題目：新轉子超前 3 格，新轉子的粉筆記號偏 +1
const fresh = () => createState({ puzzle: { diff: 3, chalk: 1 } });

it('相位差換算到 -5 到 +6；隨機題目差 3 或 4 格，粉筆記號偏一格', () => {
  assert.equal(wrapDiv(8), -4);
  assert.equal(wrapDiv(-7), 5);
  assert.equal(wrapDiv(6), 6);
  let seed = 9;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 30; i++) {
    const s = createState({ random });
    assert.ok([3, 4].includes(Math.abs(phaseDiff(s))));
    assert.equal(Math.abs(chalkDiff(s) - phaseDiff(s)), 1);
  }
});

it('相位錶要在試轉中讀；試轉要兩個離合器都接合；手輪要離合器分離、試轉關著', () => {
  const s = fresh();
  assert.equal(actionAt(s, 'meter', 'q').ok, false);
  assert.equal(actionAt(s, 'e-wheel', 'q').ok, false); // 離合器接合著
  toggleClutch(s, 'e-clutch');
  assert.equal(actionAt(s, 'console').ok, false);
  toggleClutch(s, 'e-clutch');
  toggleTrial(s);
  assert.equal(readMeter(s), 3);
  assert.equal(actionAt(s, 'e-clutch').ok, false); // 試轉中
  assert.equal(actionAt(s, 'lever').ok, true);
});

it('每個轉子最多從原位轉 ±2 格，差 3 格要兩個都轉', () => {
  const s = fresh();
  toggleClutch(s, 'e-clutch');
  assert.ok(turn(s, 'e-wheel', 'q'));
  assert.ok(turn(s, 'e-wheel', 'q'));
  assert.equal(actionAt(s, 'e-wheel', 'q').ok, false);
  assert.equal(phaseDiff(s), 1);
  toggleClutch(s, 'w-clutch');
  turn(s, 'w-wheel', 'e');
  assert.equal(phaseDiff(s), 0);
});

it('照粉筆記號對齊還差一格，相位錶會揭穿；差一格接軌會跳脫', () => {
  const s = fresh();
  // 照粉筆對齊：粉筆看起來差 4 格，轉成粉筆 0
  toggleClutch(s, 'e-clutch');
  turn(s, 'e-wheel', 'q');
  turn(s, 'e-wheel', 'q');
  toggleClutch(s, 'w-clutch');
  turn(s, 'w-wheel', 'e');
  turn(s, 'w-wheel', 'e');
  assert.equal(chalkDiff(s), 0);
  assert.equal(phaseDiff(s), -1);
  toggleClutch(s, 'e-clutch');
  toggleClutch(s, 'w-clutch');
  toggleTrial(s);
  readMeter(s);
  assert.ok(s.chalkNoted);
  assert.match(s.log.at(-1), /粉筆記號畫偏了一格/);
  assert.equal(couple(s), false);
  assert.equal(s.trial, false);
  assert.equal(s.trips, 1);
});

it('相位差 0 接軌成功，完成後揭曉 04:12', () => {
  const s = fresh();
  toggleClutch(s, 'e-clutch');
  turn(s, 'e-wheel', 'q');
  turn(s, 'e-wheel', 'q');
  toggleClutch(s, 'e-clutch');
  toggleClutch(s, 'w-clutch');
  turn(s, 'w-wheel', 'e');
  toggleClutch(s, 'w-clutch');
  toggleTrial(s);
  assert.equal(readMeter(s), 0);
  assert.equal(couple(s), true);
  assert.ok(complete(s));
  assert.match(s.log.at(-1), /04:12/);
});

it('轉錯方向到繞過一圈，計畫還是找得到解', () => {
  const s = createState({ puzzle: { diff: 4, chalk: -1 } });
  s.turn = { e: 2, w: -2 }; // 相位差 8，換算成 -4
  const p = turnPlan(s);
  assert.equal(wrapDiv(s.diff0 + s.turn.e + p.e - s.turn.w - p.w), 0);
  assert.ok(Math.abs(s.turn.e + p.e) <= 2 && Math.abs(s.turn.w + p.w) <= 2);
});

it('照著提示做，各種題目都同步得了', () => {
  for (const diff of [-4, -3, 3, 4]) for (const chalk of [-1, 1]) {
    const s = createState({ puzzle: { diff, chalk } });
    let steps = 0;
    for (; steps < 40 && !s.coupled; steps++) {
      const h = repairHint(s);
      let m;
      if (/控制台按 E 打開|回控制台打開|回控制台關閉/.test(h)) assert.ok(toggleTrial(s), h);
      else if (/按 Q，讀|再到相位錶前按 Q/.test(h)) readMeter(s);
      else if (/接軌桿按 E/.test(h)) couple(s);
      else if ((m = h.match(/(分離|接合回去)?.*(新轉子|舊轉子)的離合器/)) && /分離|接合/.test(h) && !/手輪前/.test(h)) {
        assert.ok(toggleClutch(s, `${m[2] === '新轉子' ? 'e' : 'w'}-clutch`), h);
      } else if ((m = h.match(/在(新轉子|舊轉子)的手輪前按 (E|Q)/))) {
        assert.ok(turn(s, `${m[1] === '新轉子' ? 'e' : 'w'}-wheel`, m[2].toLowerCase()), h);
      } else assert.fail(`看不懂的提示：${h}`);
    }
    assert.ok(s.coupled, `題目 ${diff} ${chalk} 沒同步：${repairHint(s)}`);
  }
});

it('從轉軌站艙頂的艙口降下來：艙口正下方站得下、走得到起點，不壓到定點', async () => {
  const L = await import('../src/levels/4-1/layout.js');
  const { LINKS, HATCH_RADIUS } = await import('../src/station.js');
  const { findPath } = await import('../src/pathfind.js');
  const at = LINKS.find((l) => l.to === '4-1').at;
  assert.ok(L.walkable(at.x, at.z));
  assert.ok(findPath(at, L.START, L.walkable));
  // 升降台（半徑約 0.6）不蓋到任何定點；爬梯貼右牆，在可走範圍外
  for (const s of L.SPOTS) assert.ok(Math.hypot(s.x - at.x, s.z - at.z) > HATCH_RADIUS + 0.3, `定點 ${s.id} 太靠近艙口`);
  assert.ok(at.x + 0.5 > L.ROOM.maxX);
});
