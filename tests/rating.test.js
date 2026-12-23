// 維修評等：星等門檻和最佳紀錄的存取。
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEST_KEY, loadBest, saveBest, starsFor, starText } from '../src/rating.js';

const memory = (init) => {
  const m = new Map(init ? [[BEST_KEY, init]] : []);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

test('星等門檻', () => {
  assert.deepEqual([0, 1, 2, 3, 9].map(starsFor), [3, 2, 2, 1, 1]);
  assert.equal(starText(2), '★★☆');
});

test('最佳紀錄只會變好，重新載入後還在', () => {
  const st = memory();
  let r = saveBest(st, loadBest(st), '3-2', 4);
  assert.ok(r.improved);
  r = saveBest(st, r.best, '3-2', 6);
  assert.equal(r.improved, false);
  r = saveBest(st, r.best, '3-2', 1);
  assert.ok(r.improved);
  assert.deepEqual(loadBest(st), { '3-2': { stars: 2, penalty: 1 } });
});

test('存檔壞掉或不能存：當作沒有紀錄，不會出錯', () => {
  for (const bad of ['{', 'null', '[]', '3', '{"3-2":{"stars":9}}', '{"3-2":null}']) assert.deepEqual(loadBest(memory(bad)), {});
  assert.deepEqual(loadBest(null), {});
  assert.ok(saveBest(null, {}, '3-2', 0).improved);
});
