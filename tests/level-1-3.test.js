// 關卡 1-3 平台導軌軸承：聽診找磨損的軸承，依序拆裝，漏裝固定環會鬆動。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, take, put, toggleDrive, listen, complete, columnSound, repairHint, COLUMNS,
} from '../src/levels/1-3/state.js';

/** 把第 n 座拆到只剩空座：護蓋、固定環放工作推車，軸承放零件推車右格。 */
function strip(s, col) {
  for (const to of ['workL', 'workR']) {
    assert.ok(take(s, col), `第 ${col} 座拆不下`);
    assert.ok(put(s, to), `放不到 ${to}`);
  }
  assert.ok(take(s, col), '抽不出軸承');
  assert.ok(put(s, 'partsR'), '軸承放不到零件推車右格');
}

function move(s, from, to) {
  assert.ok(take(s, from), `拿不起 ${from}`);
  assert.ok(put(s, to), `放不進 ${to}`);
}

it('開局：每次隨機一座軸承磨損，四座都裝好，試運轉關著', () => {
  const seen = new Set();
  for (let i = 0; i < 4; i++) seen.add(createState({ random: () => i / 4 + 0.01 }).worn);
  assert.equal(seen.size, 4);
  const s = createState({ worn: 2 });
  assert.equal(s.drive, false);
  assert.equal(columnSound(s, 'c2'), 'grind');
  assert.equal(columnSound(s, 'c1'), 'smooth');
  assert.equal(s.at.partsL, 'S');
});

it('聽診要先打開試運轉、手上不能拿東西', () => {
  const s = createState({ worn: 3 });
  assert.equal(actionAt(s, 'c3', 'q').ok, false);
  assert.ok(toggleDrive(s));
  assert.equal(s.drive, true);
  assert.equal(s.fixed, false);
  assert.equal(listen(s, 'c1'), 'smooth');
  assert.equal(listen(s, 'c3'), 'grind');
  assert.equal(s.found, 'B3');
});

it('試運轉中不能拆裝，拆裝時從外往內', () => {
  const s = createState({ worn: 1 });
  toggleDrive(s);
  assert.equal(actionAt(s, 'c1').ok, false);
  toggleDrive(s);
  assert.match(actionAt(s, 'c1').label, /護蓋/);
  assert.equal(take(s, 'c1').place, 'c1.cover');
  put(s, 'workL');
  assert.match(actionAt(s, 'c1').label, /固定環/);
  assert.equal(take(s, 'c1').place, 'c1.ring');
  put(s, 'workR');
  assert.equal(take(s, 'c1').place, 'c1.bearing');
});

it('裝回要反序：軸承 → 固定環 → 護蓋；擋住或缺內層時裝不上', () => {
  const s = createState({ worn: 4 });
  strip(s, 'c4');
  // 先拿護蓋：沒有軸承裝不上
  assert.ok(take(s, 'workL'));
  assert.equal(actionAt(s, 'c4').ok, false);
  put(s, 'workL');
  move(s, 'partsL', 'c4'); // 備品軸承
  // 固定環裝得上；裝了護蓋之後就不能再裝軸承
  move(s, 'workR', 'c4');
  move(s, 'workL', 'c4');
  assert.equal(s.at['c4.bearing'], 'S');
  assert.equal(s.at['c4.ring'], 'R4');
  assert.equal(s.at['c4.cover'], 'C4');
});

it('換好軸承、反序裝回、試運轉平順就修好，站上平台完成', () => {
  const s = createState({ worn: 2 });
  toggleDrive(s);
  listen(s, 'c2');
  toggleDrive(s);
  strip(s, 'c2');
  move(s, 'partsL', 'c2');
  move(s, 'workR', 'c2');
  move(s, 'workL', 'c2');
  assert.ok(toggleDrive(s));
  assert.equal(s.fixed, true);
  assert.equal(actionAt(s, 'c1'), null);
  assert.ok(complete(s));
  assert.equal(s.done, true);
});

it('漏裝固定環：護蓋裝得上，但試運轉出現鬆動聲，聽得出是哪一座', () => {
  const s = createState({ worn: 1 });
  strip(s, 'c1');
  move(s, 'partsL', 'c1');
  move(s, 'workL', 'c1'); // 直接裝護蓋，跳過固定環
  toggleDrive(s);
  assert.equal(s.fixed, false);
  assert.match(s.log.at(-1), /鬆動/);
  assert.equal(listen(s, 'c1'), 'loose');
  assert.equal(s.looseFound, 'c1');
  toggleDrive(s);
  assert.match(repairHint(s), /固定環/);
  move(s, 'c1', 'workL'); // 拆下護蓋
  move(s, 'workR', 'c1');
  move(s, 'workL', 'c1');
  toggleDrive(s);
  assert.equal(s.fixed, true);
});

it('護蓋沒裝回不能試運轉；修好前不能完成', () => {
  const s = createState({ worn: 3 });
  move(s, 'c2', 'workL');
  const a = actionAt(s, 'console');
  assert.equal(a.ok, false);
  assert.match(a.label, /第 2 座/);
  assert.equal(complete(s), false);
});

it('把磨損的軸承裝回去還是會摩擦；換成任何一顆好軸承都可以', () => {
  const s = createState({ worn: 3 });
  strip(s, 'c3');
  move(s, 'partsR', 'c3'); // 磨損的 B3 裝回去
  move(s, 'workR', 'c3');
  move(s, 'workL', 'c3');
  toggleDrive(s);
  assert.equal(s.fixed, false);
  assert.equal(listen(s, 'c3'), 'grind');
  toggleDrive(s);
  strip(s, 'c3');
  move(s, 'partsL', 'c3'); // 備品 S
  move(s, 'workR', 'c3');
  move(s, 'workL', 'c3');
  toggleDrive(s);
  assert.equal(s.fixed, true);
});

it('每一步都有提示', () => {
  const s = createState({ worn: 2 });
  assert.match(repairHint(s), /試運轉/);
  toggleDrive(s);
  assert.match(repairHint(s), /聽診/);
  for (const c of COLUMNS) listen(s, c);
  assert.match(repairHint(s), /關閉試運轉/);
  toggleDrive(s);
  assert.match(repairHint(s), /護蓋/);
});

it('拆磨損那座時，拿在手上的護蓋和固定環提示放推車，不是裝回去', () => {
  const s = createState({ worn: 2 });
  toggleDrive(s);
  listen(s, 'c2');
  toggleDrive(s);
  take(s, 'c2'); // 護蓋
  assert.match(repairHint(s), /推車空格（工作推車左格）/);
  assert.doesNotMatch(repairHint(s), /裝到第 2 座/);
  put(s, 'workL');
  take(s, 'c2'); // 固定環
  assert.match(repairHint(s), /推車空格（工作推車右格）/);
  put(s, 'workR');
  take(s, 'c2'); // 磨損的軸承
  assert.match(repairHint(s), /磨損的軸承/);
  put(s, 'partsR');
  take(s, 'partsL'); // 備品
  assert.match(repairHint(s), /裝到第 2 座/);
  put(s, 'c2');
  take(s, 'workR'); // 固定環：這時要裝回去
  assert.match(repairHint(s), /裝到第 2 座/);
});
