// 關卡 2-2 輸送帶：調兩支螺絲，讓張力 45–55 N、兩輪平行，試運轉貨箱才送得到。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, turn, measureTension, measureAlign, testRun, stop, complete,
  tensionOf, skewOf, repairHint, alignText, LIMIT,
} from '../src/levels/2-2/state.js';

// 固定題目：前 -3、後 +1 → 張力 42 N（太鬆）、對位 -12 mm（後側超前）
const fresh = () => createState({ puzzle: { F: -3, B: 1 } });
function turns(s, spot, n) {
  for (let i = 0; i < Math.abs(n); i++) assert.ok(turn(s, spot, Math.sign(n)), `${spot} 轉不動`);
}
function run(s) {
  const r = testRun(s);
  assert.ok(r);
  if (r.result === 'ok') complete(s);
  else stop(s);
  return r;
}

it('隨機產生的題目：鬆緊不對、兩輪也不平行', () => {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 50; i++) {
    const s = createState({ random });
    const t = tensionOf(s);
    assert.ok(t < 45 || t > 55, `張力 ${t} 一開始就對了`);
    assert.notEqual(skewOf(s), 0);
    assert.ok(Math.abs(s.screw.F) <= LIMIT && Math.abs(s.screw.B) <= LIMIT);
  }
});

it('張力計和對位尺的讀數；量過之後轉螺絲讀數即時更新', () => {
  const s = fresh();
  turn(s, 'adjB', 1);
  assert.equal(s.tension, null, '還沒量過就沒有讀數');
  turn(s, 'adjB', -1);
  assert.equal(measureTension(s), 42);
  assert.equal(measureAlign(s), -12);
  assert.equal(alignText(-12), '後側超前 12 mm');
  turn(s, 'adjF', 1);
  assert.equal(s.tension, 46);
  assert.equal(s.align, -9);
});

it('提示照讀數算出兩支各要轉幾圈，照做能過關（各種起始位置）', () => {
  for (let F = -4; F <= 4; F++) {
    for (let B = -4; B <= 4; B++) {
      if (Math.abs(F + B) < 2 || F === B) continue;
      const s = createState({ puzzle: { F, B } });
      run(s);
      measureTension(s);
      measureAlign(s);
      const m = repairHint(s).match(/照讀數算：前側調整螺絲(推出|收回|不用動) ?(\d*)[^、]*、後側調整螺絲(推出|收回|不用動) ?(\d*)/);
      assert.ok(m, `提示沒有給圈數：${repairHint(s)}`);
      const n = (verb, k) => (verb === '推出' ? +k : verb === '收回' ? -k : 0);
      turns(s, 'adjF', n(m[1], m[2]));
      turns(s, 'adjB', n(m[3], m[4]));
      assert.equal(s.tension, 50, `前 ${F} 後 ${B}`);
      assert.equal(s.align, 0);
      assert.equal(run(s).result, 'ok');
    }
  }
});

it('按鍵：螺絲 E 推出、Q 收回；張力計和對位尺都是 Q；控制台是 E', () => {
  const s = fresh();
  assert.equal(actionAt(s, 'adjF', 'e').kind, 'turn');
  assert.equal(actionAt(s, 'adjB', 'q').kind, 'turn');
  assert.equal(actionAt(s, 'belt', 'q').kind, 'tension');
  assert.equal(actionAt(s, 'belt', 'e'), null);
  assert.equal(actionAt(s, 'ruler', 'q').kind, 'align');
  assert.equal(actionAt(s, 'console', 'e').kind, 'run');
  assert.equal(actionAt(s, 'console', 'q'), null);
});

it('螺絲最多推出／收回 5 圈', () => {
  const s = createState({ puzzle: { F: 5, B: -5 } });
  assert.equal(actionAt(s, 'adjF', 'e').ok, false);
  assert.equal(actionAt(s, 'adjB', 'q').ok, false);
  assert.equal(turn(s, 'adjF', 1), false);
  assert.equal(s.screw.F, 5);
});

it('試運轉：太鬆打滑、太緊過載、不平行偏一邊；跑的時候不能調', () => {
  const s = fresh();
  assert.equal(testRun(s).result, 'slip');
  assert.equal(actionAt(s, 'adjF', 'e').ok, false, '運轉中不該能調螺絲');
  assert.equal(actionAt(s, 'console', 'e').ok, false);
  stop(s);
  turns(s, 'adjF', 8); // 前 5、後 1 → 74 N
  assert.equal(run(s).result, 'overload');
  turns(s, 'adjF', -4); // 前 1、後 1 → 58 N 仍太緊
  assert.equal(run(s).result, 'overload');
  turns(s, 'adjB', -2); // 前 1、後 -1 → 50 N，前側超前
  const r = run(s);
  assert.equal(r.result, 'drift');
  assert.equal(r.side, 'B');
  assert.equal(s.fails, 4);
  assert.equal(s.done, false);
});

it('兩支都回到 0：張力 50 N、平行，貨箱送到，過關', () => {
  const s = fresh();
  turns(s, 'adjF', 3);
  turns(s, 'adjB', -1);
  assert.equal(measureTension(s), 50);
  assert.equal(measureAlign(s), 0);
  assert.match(repairHint(s), /試運轉/);
  assert.equal(run(s).result, 'ok');
  assert.equal(s.done, true);
  assert.equal(actionAt(s, 'adjF', 'e'), null);
});

it('提示：還沒試運轉先叫玩家試；失敗兩次後直接說各轉幾圈', () => {
  const s = fresh();
  assert.match(repairHint(s), /控制台/);
  run(s);
  assert.match(repairHint(s), /張力計/);
  measureTension(s);
  assert.match(repairHint(s), /對位尺/);
  measureAlign(s);
  assert.match(repairHint(s), /太鬆/);
  assert.match(repairHint(s), /前側調整螺絲推出 3 圈.*後側調整螺絲收回 1 圈/);
  assert.match(repairHint(s), /一支推出、一支收回/);
});

it('螺絲圈數：只顯示從開始轉了幾圈，不透露正確位置', async () => {
  const { turnedText } = await import('../src/levels/2-2/state.js');
  const s = fresh(); // 前 -3、後 +1
  assert.equal(turnedText(s, 'F'), '還沒轉');
  turns(s, 'adjF', 2);
  turns(s, 'adjB', -1);
  assert.equal(turnedText(s, 'F'), '已推出 2 圈');
  assert.equal(turnedText(s, 'B'), '已收回 1 圈');
  assert.match(actionAt(s, 'adjF', 'e').label, /已推出 2 圈/);
});
