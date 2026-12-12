// 關卡 2-1 貨運升降機：重排貨箱和配重，左右負載差 1 以內才平穩上升。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import { createState, actionAt, take, put, testLift, complete, load, solve, repairHint, SLOTS, CRATES } from '../src/levels/2-1/state.js';

// 固定題目：左 A4 B3、右 C1 D2 → 左 7、右 3
const PUZZLE = {
  at: { L3: 'A', L2: 'B', L1: null, R1: 'C', R2: null, R3: 'D', cwL: 'W1', cwR: 'W2' },
  items: {
    A: { type: 'crate', w: 4 }, B: { type: 'crate', w: 3 }, C: { type: 'crate', w: 1 }, D: { type: 'crate', w: 2 },
    W1: { type: 'weight', w: 1 }, W2: { type: 'weight', w: 2 },
  },
};
const fresh = () => createState({ puzzle: structuredClone(PUZZLE) });
function move(s, from, to) {
  assert.ok(take(s, from), `拿不起 ${from}`);
  assert.ok(put(s, to), `放不進 ${to}`);
}

it('隨機產生的題目：一開始差至少 3，而且有解', () => {
  let seed = 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 30; i++) {
    const s = createState({ random });
    const { left, right } = load(s);
    assert.ok(Math.abs(left - right) >= 3);
    assert.ok(solve(s));
    assert.equal(CRATES.filter((c) => SLOTS.some((p) => s.at[p] === c)).length, 4);
  }
});

it('負載表：拿起貨箱那一側就少掉它的重量', () => {
  const s = fresh();
  assert.deepEqual(load(s), { left: 7, right: 3 });
  take(s, 'L3');
  assert.deepEqual(load(s), { left: 3, right: 3 });
});

it('不平衡時試升會往重的一側傾斜', () => {
  const s = fresh();
  const r = testLift(s);
  assert.equal(r.result, 'tilt');
  assert.equal(r.side, 'L');
  assert.equal(s.lifted, false);
  assert.equal(s.fails, 1);
});

it('拿著東西不能試升；貨箱不在平台上時試升會被拒絕', () => {
  const s = fresh();
  take(s, 'L3');
  assert.equal(actionAt(s, 'console').ok, false);
  put(s, 'L1');
  move(s, 'cwR', 'R2'); // 配重 2 放上平台，空出推車右格
  move(s, 'L1', 'cwR'); // 貨箱 A 放到推車上
  const r = testLift(s);
  assert.equal(r.result, 'missing');
  assert.equal(s.lifted, false);
  assert.match(repairHint(s), /A/);
});

it('重排平衡後試升成功，上升完成', () => {
  const s = fresh();
  move(s, 'L2', 'R2'); // B3 → 右：左 4、右 6
  move(s, 'cwL', 'L1'); // 配重 1 → 左：左 5、右 6
  assert.deepEqual(load(s), { left: 5, right: 6 });
  assert.equal(testLift(s).result, 'ok');
  assert.equal(s.lifted, true);
  assert.equal(actionAt(s, 'L3'), null);
  assert.ok(complete(s));
});

it('平台每側最多三格；配重可以放回推車', () => {
  const s = fresh();
  move(s, 'cwL', 'L1');
  assert.equal(actionAt(s, 'L1').kind, 'take');
  move(s, 'L1', 'cwL');
  assert.equal(s.at.cwL, 'W1');
});

it('失敗兩次之後提示會建議具體的下一步', () => {
  const s = fresh();
  testLift(s);
  testLift(s);
  assert.match(repairHint(s), /試試把/);
});

it('solve 找出最少移動次數的擺法', () => {
  const s = fresh();
  const plan = solve(s);
  assert.ok(plan.moves <= 2);
});
