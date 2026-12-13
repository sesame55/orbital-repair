// 關卡 1-4 備援電池切換箱：一顆電池輪流供電，閘門開了會卡住，平台要一直有電。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, take, put, turnSelector, tick, complete, bridgePassable, chargeCells, repairHint, FULL,
} from '../src/levels/1-4/state.js';
import { START, SPOTS, zoneAt } from '../src/levels/1-4/layout.js';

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

it('閘門打開中：提示叫玩家等，不會叫玩家拔電池', () => {
  const s = createState();
  insert(s);
  turnTo(s, 'gate');
  run(s, 1);
  assert.ok(s.gateMoving);
  assert.match(repairHint(s), /閘門正在打開/);
  assert.doesNotMatch(repairHint(s), /不夠了|取出電池/);
});

it('先升平台再開閘門：閘門打開中也先叫玩家等它全開', () => {
  const s = createState();
  insert(s);
  turnTo(s, 'platform');
  run(s, 2.5);
  turnTo(s, 'gate');
  run(s, 0.5);
  assert.ok(s.gateMoving);
  assert.match(repairHint(s), /閘門正在打開.*電池也不要拔/);
});

it('手上的電池電不夠：提示叫玩家先去充電，不是裝回切換箱', () => {
  // 閘門已卡住、電用光
  const s = createState();
  insert(s);
  turnTo(s, 'platform');
  run(s, 2.5);
  turnTo(s, 'gate');
  run(s, 3);
  assert.ok(s.latched);
  assert.ok(take(s, 'bay'));
  assert.equal(chargeCells(s), 0);
  assert.match(repairHint(s), /充電格/);
  // 閘門還關著、只剩 1 格
  const t = createState();
  insert(t);
  turnTo(t, 'platform');
  run(t, 2.5);
  assert.ok(take(t, 'bay'));
  assert.equal(chargeCells(t), 1);
  assert.match(repairHint(t), /充電格/);
  // 電量夠：照常叫玩家裝進切換箱
  const u = createState();
  assert.ok(take(u, 'chargeL'));
  assert.match(repairHint(u), /裝進切換箱/);
});

it('沒電的電池放在不會充電的右格：提示叫玩家移到充電格', () => {
  const s = createState();
  insert(s);
  turnTo(s, 'platform');
  run(s, 2.5);
  turnTo(s, 'gate');
  run(s, 3);
  assert.ok(take(s, 'bay'));
  assert.ok(put(s, 'chargeR'));
  run(s, 5);
  assert.equal(chargeCells(s), 0);
  assert.match(repairHint(s), /充電格/);
});

it('起點在維修區外（開場說明和標籤看得到），每個定點都在維修區內', () => {
  assert.equal(zoneAt(START), null);
  for (const spot of SPOTS) assert.ok(zoneAt(spot), spot.id);
});

it('站體：1-4 的升降平台開口和 1-3 的平台對得上，升上來的甲板走得到起點', async () => {
  const L13 = await import('../src/levels/1-3/layout.js');
  const L14 = await import('../src/levels/1-4/layout.js');
  assert.equal(L14.LIFT.x, L13.LIFT.x);
  assert.equal(L14.LIFT.z, L13.LIFT.z);
  assert.deepEqual(L14.LIFT.deck, L13.LIFT.deck);
  assert.equal(L14.LIFT.deckTop, L13.LIFT.deckTop);
  assert.equal(L14.LIFT.rise, L13.LIFT.rise);
  assert.equal(L13.LIFT.rise, 4, '平台要升一整層（4 m）');
  // 1-3 完成時站的位置，在 1-4 也是甲板上、站得住
  assert.ok(L14.onDeck(L13.EXIT));
  assert.ok(L14.walkable(L13.EXIT.x, L13.EXIT.z, false));
  // 開口不壓到維修溝、切換箱
  const h = L14.FLOOR_HOLE;
  assert.ok(h.x0 > L14.TRENCH.x + L14.TRENCH.halfWidth + 0.14);
  assert.ok(h.x0 > L14.SWITCHBOX.x + L14.SWITCHBOX.halfW);
  assert.ok(h.x0 <= L14.LIFT.x + L14.LIFT.deck.x0 && h.x1 >= L14.LIFT.x + L14.LIFT.deck.x1);
});

it('站體：1-4 的左側門（閘門）z 和站體程式算的一樣', async () => {
  const { pickDoorZ, DOOR } = await import('../src/station.js');
  const L21 = await import('../src/levels/2-1/layout.js');
  const L14 = await import('../src/levels/1-4/layout.js');
  const z = pickDoorZ((zz) => L21.walkable(DOOR.inside, zz), (zz) => L14.walkable(-DOOR.inside, zz, false));
  assert.equal(z, L14.SIDE_DOOR.z);
  assert.ok(Math.abs(L14.EXIT.z - z) < 0.01);
});

it('開口護欄（023 lift-rail）：從平台走得到起點、要從前緣缺口出去，各站位站得到', async () => {
  const L13 = await import('../src/levels/1-3/layout.js');
  const L14 = await import('../src/levels/1-4/layout.js');
  const { findPath } = await import('../src/pathfind.js');
  const walk = (x, z) => L14.walkable(x, z, false);
  const path = findPath(L13.EXIT, L14.START, walk, () => true);
  assert.ok(path && path.length, '平台上走不到起點');
  // 前緣那道護欄的高度（z）上，路線要在缺口裡
  const front = L14.LIFT_RAILS[1].z0;
  const pts = [L13.EXIT, ...path];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    if ((a.z - front) * (b.z - front) > 0) continue;
    const x = a.x + ((b.x - a.x) * (front - a.z)) / (b.z - a.z);
    assert.ok(x > L14.LIFT_RAILS[1].x1 && x < L14.LIFT_RAILS[2].x0, `穿過護欄 x ${x}`);
  }
  // 左邊那道護欄擋住：開口左邊走不進平台
  assert.ok(!walk(L14.LIFT_RAILS[0].x0, -1.0));
  for (const spot of L14.SPOTS) assert.ok(walk(spot.x, spot.z), spot.id);
});
