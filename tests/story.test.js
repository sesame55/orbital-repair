// 主線故事：線路進度、調度紀錄、每關文字齊全、開場只播一次。
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS } from '../src/station.js';
import { cuesOf, truth, AREAS, INTRO_KEY, SPEAKERS, STORY, speakerOf, introSeen, lineView, markIntroSeen, records, repairedRun } from '../src/story.js';

const REGION1 = ['1-1', '1-2', '1-3', '1-4'];
const WRITTEN = [...REGION1, '2-1', '2-2', '2-3', '2-4', '3-1', '3-2', '3-3', '3-4', '4-1', '4-2'];

test('路線包含每一關，順序和站點圖一樣', () => {
  const rooms = ROOMS.filter((r) => r.level).map((r) => r.id);
  const order = AREAS.flatMap((a) => a.levels);
  assert.deepEqual(order.slice(0, rooms.length), rooms);
});

test('首班車：1-1 滑到月台邊、1-2 靠站，之後整區修好才往前一站', () => {
  const at = (done) => Math.round(lineView(done).train * 100) / 100;
  assert.equal(at([]), 0);
  assert.equal(at(['1-1']), 0.1);
  assert.equal(at(['1-1', '1-2']), 0.2);
  assert.equal(at(REGION1), 0.2);
  assert.equal(at([...REGION1, '2-1', '2-2', '2-3']), 0.2);
  assert.equal(at([...REGION1, ...AREAS[1].levels]), 0.4);
  assert.equal(at(WRITTEN.slice(0, 13)), 0.6);
  assert.equal(at(WRITTEN), 0.7); // 修好 4-2：開進轉軌站，停在轉軌橋前面
  assert.equal(at(AREAS.flatMap((a) => a.levels)), 1);
});

test('線路圖說明首班車在等什麼：每修好外壁一關就換一件事', () => {
  const texts = [8, 9, 10, 11, 12].map((n) => lineView(WRITTEN.slice(0, n)).status);
  assert.equal(new Set(texts).size, 5);
  assert.match(texts[4], /開上外壁/);
});

test('04:12 的真相修好 4-1 才揭曉，之前的紀錄都沒說破', () => {
  assert.equal(truth(WRITTEN.slice(0, 12)), null);
  assert.match(truth(WRITTEN.slice(0, 13)), /相位錶/);
  for (const id of WRITTEN.slice(0, 12)) assert.doesNotMatch(STORY[id].record.text + STORY[id].after, /差一格|差了一格|灰-03/, id);
});

test('跳著修：線路沒接上，列車不動，並說明要先修哪一關', () => {
  const v = lineView(['1-2', '3-2']);
  assert.equal(repairedRun(['1-2', '3-2']), 0);
  assert.equal(v.train, 0);
  assert.ok(v.segments.every((s) => !s.lit));
  assert.match(v.status, /先修好 1-1/);
  assert.doesNotMatch(lineView(['1-1']).status, /先修好/);
});

test('調度紀錄依時間排列，缺的寫出在哪一關', () => {
  const r = records(REGION1);
  assert.deepEqual(r.found.map((x) => x.id), ['1-3', '1-1', '1-2', '1-4']);
  assert.deepEqual(r.missing, WRITTEN.slice(4));
  assert.deepEqual(records(['1-1', '4-3']), { found: [{ id: '1-1', ...STORY['1-1'].record }], missing: WRITTEN.slice(1), total: 14 });
  // 全部找到：缺人手、沒有複查 → 對位只看粉筆記號 → 切換 → 相位錶差一格、沒人看就接合 → 轉軌站跳脫 → 往下游一站站停電 → 復電失敗 → 藍-01 呼叫沒人回應 → 切離主電源
  assert.deepEqual(records(WRITTEN).found.map((x) => x.id), ['4-2', '3-1', '1-3', '4-1', '3-4', '2-2', '1-1', '1-2', '3-2', '2-1', '2-3', '3-3', '2-4', '1-4']);
});

test('寫好的每一關故事都齊全，委託單和對講機是同一個人；修到一半的那句話開局不會說', async () => {
  assert.deepEqual(Object.keys(STORY), WRITTEN);
  for (const id of WRITTEN) {
    const s = STORY[id];
    for (const t of [s.call, ...cuesOf(id).map((c) => c.text), s.after, s.next, s.record.text, s.record.from]) assert.ok(t.length > 2, id);
    assert.match(s.record.time, /^04:1\d:\d\d$/);
    const { createState } = await import(`../src/levels/${id}/state.js`);
    const state = createState();
    assert.ok(cuesOf(id).length && cuesOf(id).every((c) => !c.when(state)), id);
    assert.ok(state.log[0].startsWith(`委託單（${SPEAKERS[speakerOf(id)]}）`), id);
    assert.ok(SPEAKERS[speakerOf(id, 'after')], id);
  }
});

test('開場只播一次；不能存的時候不出錯', () => {
  const m = new Map();
  const st = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.equal(introSeen(st), false);
  markIntroSeen(st);
  assert.equal(introSeen(st), true);
  assert.equal(m.get(INTRO_KEY), '1');
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.equal(introSeen(broken), false);
  markIntroSeen(broken);
  assert.equal(introSeen(null), false);
});
