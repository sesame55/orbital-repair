// 對照企劃〈關卡 01 開發與驗收〉的驗收場景，玩法改為親手搬運線圈。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, take, put, test, activate, complete, bridgePassable, repairHint, faultyCoil,
} from '../src/levels/1-1/state.js';

/** 把一枚線圈從 from 搬到 to。 */
function move(s, from, to) {
  assert.ok(take(s, from), `拿不起 ${from}`);
  assert.ok(put(s, to), `放不進 ${to}`);
}

/** 透過推車右格對調左右線圈。 */
function swapViaCart(s) {
  move(s, 'left', 'cartR');
  move(s, 'right', 'left');
  move(s, 'cartR', 'right');
}

/** 找出壞線圈並換上備品，回到可以測試的狀態。 */
function diagnoseAndReplace(s) {
  test(s);
  swapViaCart(s);
  test(s); // 線圈 B 換到左邊後仍失效
  move(s, 'left', 'cartR'); // 拆下 B
  move(s, 'cartL', 'left'); // 插上備品 S
}

it('第一次啟動：右通道異常，平台離線且不能通行', () => {
  const s = createState();
  assert.equal(s.lamps.right, 'fail');
  assert.equal(s.powered, false);
  assert.equal(bridgePassable(s), false);
  assert.equal(activate(s), false);
});

it('一次只能拿一枚線圈', () => {
  const s = createState();
  assert.equal(take(s, 'left'), 'A');
  assert.equal(s.hand, 'A');
  assert.equal(actionAt(s, 'right').ok, false);
  assert.equal(take(s, 'right'), null);
  // 也不能放進已經有線圈的位置
  assert.equal(put(s, 'cartL'), null);
  assert.equal(put(s, 'cartR'), 'A');
  assert.equal(s.hand, null);
});

it('抽出失效側的線圈、換上已知正常的備品再測：變正常就表示插槽沒問題、壞的是線圈', () => {
  const s = createState();
  test(s);
  assert.equal(s.diagnosed, false);
  assert.match(repairHint(s), /可能是線圈 B 壞了，也可能是右插槽壞了。抽出右插槽的線圈 B/);
  assert.equal(take(s, 'right'), 'B');
  assert.match(repairHint(s), /手上拿著線圈 B。先放到推車空格，再從推車左格拿起備品 S，插進右插槽/);
  put(s, 'cartR');
  assert.match(repairHint(s), /從推車左格拿起備品 S，插進右插槽/);
  assert.equal(take(s, 'cartL'), 'S'); // 備品隨時可以拿
  assert.match(repairHint(s), /插進右插槽，再到測試台送電/);
  put(s, 'right');
  test(s);
  assert.equal(s.diagnosed, true);
  assert.equal(faultyCoil(s.tests), 'B');
  assert.match(s.log.at(-1), /壞的是線圈 B/);
  assert.equal(s.ready, true);
  assert.match(repairHint(s), /啟動磁浮平台/);
});

it('只換上備品、沒測過原本的配置，也能直接通過測試', () => {
  const s = createState();
  move(s, 'right', 'cartR');
  move(s, 'cartL', 'right');
  test(s);
  assert.equal(s.ready, true);
});

it('左右對調後照提示換備品也能完成', () => {
  const s = createState();
  test(s);
  swapViaCart(s);
  assert.match(repairHint(s), /到測試台再送電測一次/);
  test(s);
  assert.equal(s.diagnosed, true);
  assert.match(repairHint(s), /抽出左插槽的線圈 B/);
  move(s, 'left', 'cartR');
  assert.match(repairHint(s), /從推車左格拿起備品 S，插進左插槽/);
  move(s, 'cartL', 'left');
  test(s);
  assert.equal(s.ready, true);
});

it('手上拿著線圈時不能按測試台', () => {
  const s = createState();
  test(s);
  swapViaCart(s);
  test(s);
  take(s, 'cartL'); // 兩個插槽都滿，手上再拿著備品
  assert.equal(actionAt(s, 'console').ok, false);
  assert.equal(test(s), false);
  put(s, 'cartL');
  assert.equal(test(s), true);
});

it('插槽空著不能測試；抽出或插入線圈都要重測', () => {
  const s = createState();
  test(s);
  take(s, 'right');
  assert.equal(actionAt(s, 'console').ok, false);
  assert.equal(test(s), false);
  assert.equal(s.lastTest, null);
  assert.equal(s.lamps.left, 'unknown');
  assert.match(repairHint(s), /手上拿著線圈 B/);
  put(s, 'right');
  assert.equal(test(s), true);
});

it('送電、對調、再送電：故障跟著線圈移動，可以判斷是哪枚壞了', () => {
  const s = createState();
  test(s);
  assert.deepEqual(s.lastTest.fail, ['right']);
  assert.equal(s.diagnosed, false);
  swapViaCart(s);
  assert.deepEqual(s.at, { left: 'B', right: 'A', cartL: 'S', cartR: null });
  test(s);
  assert.deepEqual(s.lastTest.fail, ['left']);
  assert.equal(s.diagnosed, true);
  assert.equal(faultyCoil(s.tests), 'B');
  assert.match(repairHint(s), /能正常送電的插槽上失效/);
});

it('反覆測同一配置，診斷不會提前完成', () => {
  const s = createState();
  test(s);
  test(s);
  test(s);
  assert.equal(s.diagnosed, false);
  assert.match(repairHint(s), /同樣的配置/);
  // 抽出再插回原位也一樣
  move(s, 'right', 'right');
  test(s);
  assert.equal(s.diagnosed, false);
});

it('換上備品後要重新測試，兩側通過才可啟動；之間平台保持離線', () => {
  const s = createState();
  diagnoseAndReplace(s);
  assert.deepEqual(s.at, { left: 'S', right: 'A', cartL: null, cartR: 'B' });
  assert.equal(s.ready, false);
  assert.equal(actionAt(s, 'console').kind, 'test');
  assert.equal(activate(s), false);
  assert.equal(s.powered, false);
  test(s);
  assert.equal(s.ready, true);
  assert.equal(actionAt(s, 'console').kind, 'activate');
  assert.equal(activate(s), true);
  // 啟動後不能再動線圈
  assert.equal(actionAt(s, 'left'), null);
});

it('平台升到位前不能通行，到位後到對岸完成', () => {
  const s = createState();
  diagnoseAndReplace(s);
  test(s);
  activate(s);
  s.bridge = 0.6;
  assert.equal(complete(s), false);
  s.bridge = 1;
  assert.equal(complete(s), true);
  assert.equal(s.done, true);
});

it('通過測試後再動線圈，需要重新測試才能啟動', () => {
  const s = createState();
  diagnoseAndReplace(s);
  test(s);
  move(s, 'right', 'right');
  assert.equal(s.ready, false);
  assert.equal(activate(s), false);
});

it('只記錄插槽的抽出與插入，推車上的拿放不寫進維修紀錄', () => {
  const s = createState();
  const before = s.log.length;
  move(s, 'left', 'cartR');
  assert.equal(s.log.length, before + 1);
  assert.match(s.log.at(-1), /抽出：左插槽的線圈 A/);
  take(s, 'cartR');
  put(s, 'cartR');
  assert.equal(s.log.length, before + 1);
});

it('重玩回到初始故障狀態', () => {
  const s = createState();
  diagnoseAndReplace(s);
  const fresh = createState();
  assert.deepEqual(fresh.at, { left: 'A', right: 'B', cartL: 'S', cartR: null });
  assert.equal(fresh.hand, null);
  assert.equal(fresh.coils.B.ok, false);
});
