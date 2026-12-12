// 點設備自動走路用的尋路：兩關從起點都走得到每個定點，拿著零件時也繞得過設備。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import { findPath, pathClear } from '../src/pathfind.js';
import * as L11 from '../src/levels/1-1/layout.js';
import * as L12 from '../src/levels/1-2/layout.js';

/** 沿著路線每 5 cm 檢查一次，整條路都能走。 */
function walkAlong(from, path, clear) {
  let at = from;
  for (const p of path) {
    const dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(d / 0.05));
    for (let s = 1; s <= n; s++) {
      const x = at.x + (dx * s) / n, z = at.z + (dz * s) / n;
      if (!clear(x, z, Math.atan2(dx, dz))) return false;
    }
    at = p;
  }
  return true;
}

function reachAll(L, walk, from) {
  for (const spot of L.SPOTS) {
    const path = findPath(from, spot, walk);
    const clear = pathClear(from, spot, walk);
    assert.ok(path, `走不到 ${spot.id}`);
    const end = path.at(-1);
    assert.ok(Math.hypot(end.x - spot.x, end.z - spot.z) < 1e-6, `${spot.id} 終點不對`);
    assert.ok(walkAlong(from, path, clear), `${spot.id} 路線穿過東西`);
  }
}

it('1-1：空手從起點走得到每個定點', () => {
  reachAll(L11, (x, z) => L11.walkable(x, z, false), L11.START);
});

it('1-1：拿著線圈從控制箱走得到推車，平台升起後也走得到對岸艙門', () => {
  const walk = (x, z) => L11.walkable(x, z, true);
  const from = L11.SPOTS.find((s) => s.id === 'right');
  for (const id of ['cartL', 'cartR', 'left']) {
    const spot = L11.SPOTS.find((s) => s.id === id);
    const path = findPath(from, spot, walk, L11.coilClear);
    assert.ok(path && walkAlong(from, path, pathClear(from, spot, walk, L11.coilClear)), `拿著線圈走不到 ${id}`);
  }
  assert.ok(findPath(L11.START, L11.EXIT, (x, z) => L11.walkable(x, z, true)), '走不到艙門');
  assert.equal(findPath(L11.START, L11.EXIT, (x, z) => L11.walkable(x, z, false)), null, '平台沒升起不該走得過去');
});

it('1-2：空手從起點走得到每個定點', () => {
  reachAll(L12, (x, z) => L12.walkable(x, z, false), L12.START);
});

it('1-2：拿著零件匣在配電櫃和兩台推車之間走得到', () => {
  const walk = (x, z) => L12.walkable(x, z, false);
  const byId = Object.fromEntries(L12.SPOTS.map((s) => [s.id, s]));
  for (const [a, b] of [['fuseBay', 'binL'], ['spareL', 'fuseBay'], ['relayBay', 'binR'], ['spareR', 'relayBay']]) {
    const path = findPath(byId[a], byId[b], walk, L12.carryClear);
    assert.ok(path && walkAlong(byId[a], path, pathClear(byId[a], byId[b], walk, L12.carryClear)), `拿著零件匣從 ${a} 走不到 ${b}`);
  }
});

it('1-3：空手走得到每個定點，拿著零件在軸承座和推車之間走得到', async () => {
  const L13 = await import('../src/levels/1-3/layout.js');
  reachAll(L13, L13.walkable, L13.START);
  const byId = Object.fromEntries(L13.SPOTS.map((s) => [s.id, s]));
  for (const [a, b] of [['c1', 'workL'], ['c4', 'partsR'], ['partsL', 'c3'], ['workR', 'c2']]) {
    const path = findPath(byId[a], byId[b], L13.walkable, L13.carryClear);
    assert.ok(path && walkAlong(byId[a], path, pathClear(byId[a], byId[b], L13.walkable, L13.carryClear)), `拿著零件從 ${a} 走不到 ${b}`);
  }
  assert.ok(L13.onDeck(L13.EXIT), '出口要在平台上');
});

it('1-4：空手走得到切換箱和推車；平台升好、閘門全開後走得到閘門口', async () => {
  const L14 = await import('../src/levels/1-4/layout.js');
  reachAll(L14, (x, z) => L14.walkable(x, z, false, false), L14.START);
  const byId = Object.fromEntries(L14.SPOTS.map((s) => [s.id, s]));
  const walk = (x, z) => L14.walkable(x, z, false, false);
  for (const [a, b] of [['chargeL', 'bay'], ['bay', 'chargeL']]) {
    const path = findPath(byId[a], byId[b], walk, L14.carryClear);
    assert.ok(path && walkAlong(byId[a], path, pathClear(byId[a], byId[b], walk, L14.carryClear)), `拿著電池從 ${a} 走不到 ${b}`);
  }
  assert.equal(findPath(L14.START, L14.EXIT, (x, z) => L14.walkable(x, z, false, true)), null, '平台沒升起不該過得去');
  assert.ok(findPath(L14.START, L14.EXIT, (x, z) => L14.walkable(x, z, true, true)), '走不到閘門');
});

it('2-1：空手走得到每個定點，拿著貨箱在平台各格和配重推車之間走得到', async () => {
  const L21 = await import('../src/levels/2-1/layout.js');
  reachAll(L21, L21.walkable, L21.START);
  const byId = Object.fromEntries(L21.SPOTS.map((s) => [s.id, s]));
  for (const [a, b] of [['L3', 'R3'], ['R2', 'L1'], ['cwL', 'R1'], ['L2', 'cwR']]) {
    const path = findPath(byId[a], byId[b], L21.walkable, L21.carryClear);
    assert.ok(path && walkAlong(byId[a], path, pathClear(byId[a], byId[b], L21.walkable, L21.carryClear)), `拿著貨箱從 ${a} 走不到 ${b}`);
  }
});

it('2-2：從起點走得到每個定點，各定點之間也走得到', async () => {
  const L22 = await import('../src/levels/2-2/layout.js');
  reachAll(L22, L22.walkable, L22.START);
  const byId = Object.fromEntries(L22.SPOTS.map((s) => [s.id, s]));
  for (const [a, b] of [['ruler', 'adjF'], ['adjB', 'belt'], ['console', 'ruler'], ['adjF', 'adjB']]) {
    assert.ok(findPath(byId[a], byId[b], L22.walkable), `從 ${a} 走不到 ${b}`);
  }
  for (const s of L22.SPOTS) assert.equal(L22.nearestSpot(s)?.id, s.id, `${s.id} 站上去認不出來`);
});

it('2-3：從起點走得到每個定點，三個接線盒、熱像儀、校準盤、控制台之間也走得到', async () => {
  const L23 = await import('../src/levels/2-3/layout.js');
  reachAll(L23, L23.walkable, L23.START);
  const byId = Object.fromEntries(L23.SPOTS.map((s) => [s.id, s]));
  for (const [a, b] of [['j1', 'j3'], ['thermal', 'j2'], ['console', 'j1'], ['zero', 'thermal']]) {
    assert.ok(findPath(byId[a], byId[b], L23.walkable), `從 ${a} 走不到 ${b}`);
  }
  for (const s of L23.SPOTS) assert.equal(L23.nearestSpot(s)?.id, s.id, `${s.id} 站上去認不出來`);
});

it('2-4：從起點走得到冷凝器前每個定點，散熱片、風扇、熱像儀站位之間也走得到', async () => {
  const L24 = await import('../src/levels/2-4/layout.js');
  reachAll(L24, L24.walkable, L24.START);
  const byId = Object.fromEntries(L24.SPOTS.map((s) => [s.id, s]));
  for (const [a, b] of [['fin1', 'fanB'], ['thermal', 'fin2'], ['fanA', 'thermal']]) {
    assert.ok(findPath(byId[a], byId[b], L24.walkable), `從 ${a} 走不到 ${b}`);
  }
  for (const s of L24.SPOTS) assert.equal(L24.nearestSpot(s)?.id, s.id, `${s.id} 站上去認不出來`);
});

it('3-1：從起點走得到控制台三個位置和圍欄 8 個方向的遮板定點', async () => {
  const L31 = await import('../src/levels/3-1/layout.js');
  reachAll(L31, L31.walkable, L31.START);
  const byId = Object.fromEntries(L31.SPOTS.map((s) => [s.id, s]));
  for (const [a, b] of [['s0', 's4'], ['az', 's2'], ['lock', 's7'], ['s6', 'el']]) {
    assert.ok(findPath(byId[a], byId[b], L31.walkable), `從 ${a} 走不到 ${b}`);
  }
  for (const s of L31.SPOTS) assert.equal(L31.nearestSpot(s)?.id, s.id, `${s.id} 站上去認不出來`);
});

it('3-2：從起點走得到四個隔離閥、四個量測口和艙門控制盤', async () => {
  const L32 = await import('../src/levels/3-2/layout.js');
  reachAll(L32, L32.walkable, L32.START);
  const byId = Object.fromEntries(L32.SPOTS.map((s) => [s.id, s]));
  for (const [a, b] of [['v1', 'door'], ['p4', 'v2'], ['door', 'p1']]) {
    assert.ok(findPath(byId[a], byId[b], L32.walkable), `從 ${a} 走不到 ${b}`);
  }
  for (const s of L32.SPOTS) assert.equal(L32.nearestSpot(s)?.id, s.id, `${s.id} 站上去認不出來`);
});

it('3-3：從起點走得到四根軸、齒輪架七格和控制台，拿著齒輪在齒輪架和齒輪箱之間走得到', async () => {
  const L33 = await import('../src/levels/3-3/layout.js');
  reachAll(L33, L33.walkable, L33.START);
  const byId = Object.fromEntries(L33.SPOTS.map((s) => [s.id, s]));
  for (const [a, b] of [['r1', 'b2'], ['a1', 'r7'], ['r4', 'a2'], ['b1', 'r2']]) {
    const path = findPath(byId[a], byId[b], L33.walkable, L33.carryClear);
    assert.ok(path && walkAlong(byId[a], path, pathClear(byId[a], byId[b], L33.walkable, L33.carryClear)), `拿著齒輪從 ${a} 走不到 ${b}`);
  }
  assert.ok(findPath(byId.b2, byId.console, L33.walkable));
  for (const s of L33.SPOTS) assert.equal(L33.nearestSpot(s)?.id, s.id, `${s.id} 站上去認不出來`);
});

it('3-4：從起點走得到四個接線盒和燈號盤，各站之間也走得到', async () => {
  const L34 = await import('../src/levels/3-4/layout.js');
  reachAll(L34, L34.walkable, L34.START);
  const byId = Object.fromEntries(L34.SPOTS.map((s) => [s.id, s]));
  for (const [a, b] of [['j1', 'panel'], ['panel', 'j2'], ['j4', 'j1']]) {
    assert.ok(findPath(byId[a], byId[b], L34.walkable), `從 ${a} 走不到 ${b}`);
  }
  for (const s of L34.SPOTS) assert.equal(L34.nearestSpot(s)?.id, s.id, `${s.id} 站上去認不出來`);
});

it('4-1：從起點走得到兩個離合器、兩個手輪、相位錶、控制台和接軌桿，各站之間也走得到', async () => {
  const L41 = await import('../src/levels/4-1/layout.js');
  reachAll(L41, L41.walkable, L41.START);
  const byId = Object.fromEntries(L41.SPOTS.map((s) => [s.id, s]));
  for (const [a, b] of [['console', 'e-clutch'], ['w-clutch', 'lever'], ['meter', 'console'], ['e-wheel', 'w-wheel']]) {
    assert.ok(findPath(byId[a], byId[b], L41.walkable), `從 ${a} 走不到 ${b}`);
  }
  for (const s of L41.SPOTS) assert.equal(L41.nearestSpot(s)?.id, s.id, `${s.id} 站上去認不出來`);
});

it('4-2：從起點走得到離合器組、零件架八格、報廢箱和控制台；拿著零件在各站之間走得到', async () => {
  const L42 = await import('../src/levels/4-2/layout.js');
  reachAll(L42, L42.walkable, L42.START);
  const byId = Object.fromEntries(L42.SPOTS.map((s) => [s.id, s]));
  for (const [a, b] of [['pack', 'r1'], ['r8', 'pack'], ['r4', 'bin'], ['bin', 'pack']]) {
    const path = findPath(byId[a], byId[b], L42.walkable, L42.carryClear);
    assert.ok(path && walkAlong(byId[a], path, pathClear(byId[a], byId[b], L42.walkable, L42.carryClear)), `拿著零件從 ${a} 走不到 ${b}`);
  }
  assert.ok(findPath(byId.r1, byId.console, L42.walkable));
  for (const s of L42.SPOTS) assert.equal(L42.nearestSpot(s)?.id, s.id, `${s.id} 站上去認不出來`);
});
