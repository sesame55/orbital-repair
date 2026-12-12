// 關卡 1-4 備援電池切換箱：一顆電池輪流供電，閘門開了會卡住，平台要一直有電。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, take, put, turnSelector, tick, complete, bridgePassable, chargeCells, repairHint, FULL,
} from '../src/levels/1-4/state.js';

/** 推進時間（每次 0.1 秒）。 */
function run(s, seconds) {
  for (let t = 0; t < seconds; t += 0.1) tick(s, 0.1);
}
function insert(s) {
  assert.ok(take(s, 'chargeL'));
  assert.ok(put(s, 'bay'));
}
/** 把開關轉到指定位置：E 轉閘門、Q 轉平台，同一邊再按一次轉回關。 */
function turnTo(s, want) {
  const key = want === 'gate' ? 'e' : want === 'platform' ? 'q' : s.selector === 'gate' ? 'e' : 'q';
  if (s.selector !== want) assert.ok(turnSelector(s, key));
  assert.equal(s.selector, want);
}

it('開局：電池在充電推車上、充飽 2 格，閘門關、平台在溝底', () => {
  const s = createState();
  assert.equal(s.at.chargeL, 'BAT');
  assert.equal(chargeCells(s), FULL);
  assert.equal(s.latched, false);
  assert.equal(bridgePassable(s), false);
});

it('沒有電池時轉開關什麼都不動', () => {
  const s = createState();
  turnTo(s, 'gate');
  run(s, 3);
  assert.equal(s.gate, 0);
  assert.match(s.log.at(-1), /沒有電池/);
});

it('正確順序：先開閘門（全開卡住），再升平台，電剛好夠', () => {
  const s = createState();
  insert(s);
  turnTo(s, 'gate');
  run(s, 2.5);
  assert.equal(s.latched, true);
  turnTo(s, 'platform');
  run(s, 2.5);
  assert.equal(bridgePassable(s), true);
  assert.equal(s.latched, true, '閘門卡住不會關');
  assert.equal(chargeCells(s), 0);
  assert.ok(complete(s));
});

it('平台要一直有電：開關轉走就降回溝底', () => {
  const s = createState();
  insert(s);
  turnTo(s, 'platform');
  run(s, 2.5);
  assert.equal(bridgePassable(s), true);
  turnTo(s, 'off');
  run(s, 2.5);
  assert.equal(s.plat, 0);
});

it('順序錯了電會用光，放回充電格充飽就能再試', () => {
  const s = createState();
  insert(s);
  turnTo(s, 'platform'); // 1 格
  run(s, 2.5);
  turnTo(s, 'off');
  turnTo(s, 'gate'); // 1 格，平台降回去
  run(s, 2.5);
  assert.equal(s.latched, true);
  assert.equal(bridgePassable(s), false);
  turnTo(s, 'platform'); // 沒電
  run(s, 2.5);
  assert.equal(bridgePassable(s), false);
  assert.match(repairHint(s), /充電/);
  // 取出、充電、裝回
  assert.ok(take(s, 'bay'));
  assert.ok(put(s, 'chargeL'));
  run(s, 7);
  assert.equal(chargeCells(s), FULL);
  assert.ok(take(s, 'chargeL'));
  assert.ok(put(s, 'bay')); // 開關還在「平台」，裝上就送電
  run(s, 2.5);
  assert.equal(bridgePassable(s), true);
});

it('閘門開到一半就斷電會停住，要再用一格電才開得完', () => {
  const s = createState();
  insert(s);
  turnTo(s, 'gate');
  run(s, 1);
  turnTo(s, 'platform');
  const g = s.gate;
  run(s, 2);
  assert.equal(s.gate, g);
  assert.equal(s.latched, false);
  assert.equal(chargeCells(s), 0);
});

it('拔掉電池平台也會降下；閘門沒卡住前不能完成', () => {
  const s = createState();
  insert(s);
  turnTo(s, 'platform');
  run(s, 2.5);
  take(s, 'bay');
  run(s, 2.5);
  assert.equal(s.plat, 0);
  assert.equal(complete(s), false);
});

it('閘門直接轉到平台不會經過別的位置；同一邊再按一次轉回關', () => {
  const s = createState();
  insert(s);
  turnSelector(s, 'q');
  assert.equal(s.selector, 'platform');
  assert.equal(chargeCells(s), 1);
  turnSelector(s, 'q');
  assert.equal(s.selector, 'off');
  assert.equal(actionAt(s, 'selector', 'e').label, '把開關轉到「閘門」');
});

it('拿著電池不能轉開關；放不進有東西的格子', () => {
  const s = createState();
  take(s, 'chargeL');
  assert.equal(actionAt(s, 'selector').ok, false);
  put(s, 'chargeR');
  take(s, 'chargeR');
  assert.equal(actionAt(s, 'chargeR').ok, true);
  put(s, 'bay');
  take(s, 'bay');
  put(s, 'chargeL');
  assert.equal(actionAt(s, 'chargeL').kind, 'take');
});
