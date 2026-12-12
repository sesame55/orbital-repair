// 關卡 2-3 分揀機械臂：熱像儀找出接反的馬達、反插接頭，再把零點調回 0°。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, setCover, flip, measureHeat, turnZero, testRun, stop, complete,
  zeroReading, repairHint, wiringOk, TEMP,
} from '../src/levels/2-3/state.js';

// 固定題目：M2 接反，零點 +2 格（+50°）
const fresh = () => createState({ puzzle: { reversed: 2, zero: 2 } });
function run(s) {
  const r = testRun(s);
  assert.ok(r);
  if (r.result === 'ok') complete(s);
  else stop(s);
  return r;
}
function fix(s, spot) {
  assert.ok(setCover(s, spot, true));
  assert.ok(flip(s, spot));
  assert.ok(setCover(s, spot, false));
}

it('隨機產生的題目：一顆馬達接反、零點偏', () => {
  let seed = 3;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const s = createState({ random });
    assert.equal(Object.values(s.rev).filter(Boolean).length, 1);
    assert.notEqual(s.zero, 0);
    seen.add(Object.keys(s.rev).find((m) => s.rev[m]));
  }
  assert.equal(seen.size, 3, '三顆馬達都可能接反');
});

it('還沒運轉時熱像儀看到的都是室溫；運轉後接反的那顆特別燙', () => {
  const s = fresh();
  assert.deepEqual(measureHeat(s), { 1: TEMP.room, 2: TEMP.room, 3: TEMP.room });
  const r = run(s);
  assert.deepEqual([r.result, r.motor], ['reversed', 2]);
  assert.equal(s.thermal, null, '運轉後要重拍');
  const t = measureHeat(s);
  assert.ok(t[2] >= TEMP.warn && t[1] < TEMP.warn && t[3] < TEMP.warn);
  assert.match(repairHint(s), /M2 74°C/);
});

it('接線盒：要先打開護蓋才能反插；護蓋開著控制台不運轉', () => {
  const s = fresh();
  assert.equal(actionAt(s, 'j2', 'q').ok, false);
  assert.ok(setCover(s, 'j2', true));
  assert.equal(actionAt(s, 'j2', 'e').kind, 'close');
  assert.equal(actionAt(s, 'console', 'e').ok, false);
  assert.equal(testRun(s), null);
  assert.ok(flip(s, 'j2'));
  assert.ok(wiringOk(s));
});

it('接線不對時校準盤亂跳、不能調；接線對了才讀得到零點', () => {
  const s = fresh();
  assert.equal(zeroReading(s), null);
  assert.equal(actionAt(s, 'zero', 'e').ok, false);
  fix(s, 'j2');
  assert.equal(zeroReading(s), 50);
  assert.ok(turnZero(s, -1));
  assert.equal(zeroReading(s), 25);
});

it('反插錯的接頭：兩顆都接反，運轉後兩顆都燙', () => {
  const s = fresh();
  run(s);
  fix(s, 'j1');
  assert.match(repairHint(s), /接頭改過了/);
  const r = run(s);
  assert.equal(r.result, 'reversed');
  const t = measureHeat(s);
  assert.ok(t[1] >= TEMP.warn && t[2] >= TEMP.warn);
});

it('接線對、零點偏 → 每箱都偏；零點調回 0 → 三箱都放對，過關', () => {
  const s = fresh();
  run(s);
  fix(s, 'j2');
  const r = run(s);
  assert.deepEqual([r.result, r.zero], ['offset', 2]);
  assert.match(repairHint(s), /校準盤/);
  turnZero(s, -1);
  turnZero(s, -1);
  assert.equal(zeroReading(s), 0);
  assert.match(repairHint(s), /試運轉/);
  assert.equal(run(s).result, 'ok');
  assert.equal(s.done, true);
  assert.equal(actionAt(s, 'j1', 'e'), null);
});

it('運轉中不能開護蓋、拍熱像、調校準盤；校準盤最多 ±3 格', () => {
  const s = createState({ puzzle: { reversed: 1, zero: -2 } });
  testRun(s);
  assert.equal(actionAt(s, 'j1', 'e').ok, false);
  assert.equal(actionAt(s, 'thermal', 'q').ok, false);
  stop(s);
  fix(s, 'j1');
  assert.ok(turnZero(s, -1));
  assert.equal(actionAt(s, 'zero', 'q').ok, false);
});
