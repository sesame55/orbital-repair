// 關卡 1-2 月台閘門馬達：沿線量電找斷點，換零件或插緊接頭，閘門打開。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, take, put, measure, toggleSwitch, reseat, complete, livePower, findBreak, repairHint, FAULTS,
} from '../src/levels/1-2/state.js';

function move(s, from, to) {
  assert.ok(take(s, from), `拿不起 ${from}`);
  assert.ok(put(s, to), `放不進 ${to}`);
}

/** 打開開關後沿線量到出現斷點為止。 */
function measureLine(s) {
  for (const spot of ['tp1', 'fuseBay', 'relayBay', 'motor']) {
    if (measure(s, spot) === false) break;
  }
}

it('隨機故障：三種都會出現，給 fault 就固定', () => {
  const seen = new Set();
  for (let i = 0; i < 3; i++) seen.add(createState({ random: () => i / 3 + 0.01 }).fault);
  assert.deepEqual([...seen].sort(), [...FAULTS].sort());
  assert.equal(createState({ fault: 'relay' }).fault, 'relay');
});

it('開場：閘門開關打開也不動，提示改成沿線量電', () => {
  for (const fault of FAULTS) {
    const s = createState({ fault });
    assert.match(repairHint(s), /打開閘門開關/);
    toggleSwitch(s);
    assert.equal(s.open, false);
    assert.match(s.log.at(-1), /閘門沒有動作/);
    assert.match(repairHint(s), /從電源開始.*按 Q 量電源入口（T1）/);
  }
});

it('保險絲燒毀：T1 有電、T2 沒電 → 換保險絲匣，閘門打開', () => {
  const s = createState({ fault: 'fuse' });
  toggleSwitch(s);
  measureLine(s);
  assert.deepEqual(findBreak(s), { from: 'T1', to: 'T2' });
  assert.equal(s.found, 'fuse');
  assert.match(repairHint(s), /電斷在保險絲匣/);
  take(s, 'fuseBay');
  assert.match(repairHint(s), /這是壞掉的保險絲匣。放到回收推車/);
  put(s, 'binL');
  assert.match(repairHint(s), /從備品推車左格拿起保險絲匣 F2，插進保險絲槽/);
  move(s, 'spareL', 'fuseBay');
  assert.equal(s.open, true); // 開關開著，修好就動
  assert.match(repairHint(s), /走到閘門前按 E/);
});

it('繼電器故障：T2 有電、T3 沒電 → 換繼電器匣', () => {
  const s = createState({ fault: 'relay' });
  toggleSwitch(s);
  measureLine(s);
  assert.deepEqual(findBreak(s), { from: 'T2', to: 'T3' });
  assert.equal(s.found, 'relay');
  take(s, 'relayBay');
  put(s, 'binR');
  move(s, 'spareR', 'relayBay');
  assert.equal(s.open, true);
});

it('接頭鬆脫：T3 有電、T4 沒電 → 插緊接頭', () => {
  const s = createState({ fault: 'connector' });
  toggleSwitch(s);
  measureLine(s);
  assert.deepEqual(findBreak(s), { from: 'T3', to: 'T4' });
  assert.match(repairHint(s), /馬達箱按 E/);
  assert.equal(reseat(s), true);
  assert.equal(s.open, true);
});

it('開關關著量繼電器出口一定沒電，提示先打開開關，不會誤判', () => {
  const s = createState({ fault: 'connector' });
  toggleSwitch(s);
  toggleSwitch(s); // 又關掉
  measure(s, 'tp1');
  measure(s, 'fuseBay');
  assert.equal(measure(s, 'relayBay'), false);
  assert.match(s.log.at(-1), /閘門開關關著/);
  assert.equal(s.found, null);
  assert.match(repairHint(s), /先打開閘門開關/);
});

it('電路一動，之前的讀數就失效', () => {
  const s = createState({ fault: 'relay' });
  toggleSwitch(s);
  measure(s, 'tp1');
  assert.equal(s.readings.T1, true);
  take(s, 'fuseBay');
  assert.equal(s.readings.T1, null);
  put(s, 'fuseBay');
  measure(s, 'tp1');
  toggleSwitch(s);
  assert.equal(s.readings.T1, null);
});

it('槽只收對應的零件匣；一次只能拿一個；拿著東西不能量電或撥開關', () => {
  const s = createState({ fault: 'fuse' });
  take(s, 'spareR'); // 備品繼電器
  assert.equal(actionAt(s, 'fuseBay').ok, false); // 保險絲槽有東西
  assert.equal(actionAt(s, 'tp1', 'q').ok, false);
  assert.equal(actionAt(s, 'switch').ok, false);
  assert.equal(take(s, 'spareL'), null);
  put(s, 'spareR');
  move(s, 'fuseBay', 'binL');
  take(s, 'spareR');
  assert.equal(actionAt(s, 'fuseBay').ok, false);
  assert.match(actionAt(s, 'fuseBay').label, /只能插保險絲匣/);
});

it('換錯零件也不會卡死：拆下的好零件可以插回去，提示會引導', () => {
  const s = createState({ fault: 'connector' });
  toggleSwitch(s);
  move(s, 'relayBay', 'binL'); // 沒量就先拆繼電器
  assert.match(repairHint(s), /繼電器槽空著。從回收推車左格拿起繼電器匣 R1/);
  take(s, 'binL');
  assert.match(repairHint(s), /插進配電櫃的繼電器槽/);
  put(s, 'relayBay');
  measureLine(s);
  reseat(s);
  assert.equal(s.open, true);
});

it('閘門完全打開後才能完成', () => {
  const s = createState({ fault: 'connector' });
  toggleSwitch(s);
  reseat(s);
  assert.equal(s.open, true);
  assert.equal(actionAt(s, 'motor'), null); // 打開後不能再動
  s.gate = 0.5;
  assert.equal(complete(s), false);
  s.gate = 1;
  assert.equal(complete(s), true);
});

it('三種故障各自照提示操作都能過關', () => {
  for (const fault of FAULTS) {
    const s = createState({ fault });
    toggleSwitch(s);
    measureLine(s);
    if (s.found === 'connector') reseat(s);
    else {
      const bay = s.found === 'fuse' ? 'fuseBay' : 'relayBay';
      const spare = s.found === 'fuse' ? 'spareL' : 'spareR';
      move(s, bay, 'binL');
      move(s, spare, bay);
    }
    assert.equal(s.open, true, fault);
    assert.equal(livePower(s).T4, true);
  }
});
