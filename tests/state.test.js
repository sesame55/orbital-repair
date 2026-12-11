// 對照企劃〈關卡 01 開發與驗收〉的驗收場景。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, test, swap, replace, replaceableSide, activate, complete, bridgePassable, repairHint,
} from '../src/state.js';

it('第一次啟動：右通道異常，平台離線且不能通行', () => {
  const s = createState();
  assert.equal(s.lamps.right, 'fail');
  assert.equal(s.powered, false);
  assert.equal(bridgePassable(s), false);
  assert.equal(activate(s), false);
});

it('送電、交換、再送電：故障跟著線圈移動，可以判斷並更換', () => {
  const s = createState();
  test(s);
  assert.deepEqual(s.lastTest.fail, ['right']);
  assert.equal(s.diagnosed, false);
  assert.equal(replaceableSide(s), null);
  swap(s);
  test(s);
  assert.deepEqual(s.lastTest.fail, ['left']);
  assert.equal(s.diagnosed, true);
  assert.equal(replaceableSide(s), 'left');
  assert.match(repairHint(s), /跟著線圈移動/);
});

it('反覆測同一配置，診斷不會提前完成', () => {
  const s = createState();
  test(s);
  test(s);
  test(s);
  assert.equal(s.diagnosed, false);
  assert.match(repairHint(s), /同樣的配置/);
  // 交換兩次回到原配置也一樣
  swap(s);
  swap(s);
  test(s);
  assert.equal(s.diagnosed, false);
});

it('交換後還沒重測，不能更換', () => {
  const s = createState();
  test(s);
  swap(s);
  test(s);
  swap(s);
  assert.equal(replaceableSide(s), null);
  test(s);
  assert.equal(replaceableSide(s), 'right');
});

it('更換後要重新測試，兩側通過才可啟動；之間平台保持離線', () => {
  const s = createState();
  test(s);
  swap(s);
  test(s);
  const r = replace(s);
  assert.deepEqual(r, { side: 'left', oldId: 'B', newId: 'S' });
  assert.equal(s.ready, false);
  assert.equal(activate(s), false);
  assert.equal(s.powered, false);
  test(s);
  assert.equal(s.ready, true);
  assert.equal(activate(s), true);
});

it('平台升到位前不能通行，到位後到對岸完成', () => {
  const s = createState();
  test(s); swap(s); test(s); replace(s); test(s); activate(s);
  s.bridge = 0.6;
  assert.equal(complete(s), false);
  s.bridge = 1;
  assert.equal(complete(s), true);
  assert.equal(s.done, true);
});

it('通過測試後再交換，需要重新測試才能啟動', () => {
  const s = createState();
  test(s); swap(s); test(s); replace(s); test(s);
  swap(s);
  assert.equal(activate(s), false);
});

it('只有一個備品', () => {
  const s = createState();
  test(s); swap(s); test(s); replace(s);
  assert.equal(s.spares.length, 0);
  test(s);
  assert.equal(replaceableSide(s), null);
});

it('重玩回到初始故障狀態', () => {
  const s = createState();
  test(s); swap(s); test(s); replace(s);
  const fresh = createState();
  assert.deepEqual(fresh.slots, { left: 'A', right: 'B' });
  assert.equal(fresh.coils.B.ok, false);
  assert.equal(fresh.spares.length, 1);
});
