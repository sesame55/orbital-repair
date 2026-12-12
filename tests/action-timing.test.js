// 各關動作的 at 是「動作進行到幾成時生效」（0–1）。main.js 的 action.t 最多到 1，
// 寫成秒數（例如 1.9）的話動作永遠不會生效（2-4 清散熱片、3-2 換密封圈、3-4 修接線盒都踩過）。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../src/levels/', import.meta.url);

it('每一關動作的 at 都在 0 到 1 之間', () => {
  const levels = readdirSync(dir).filter((d) => /^\d-\d$/.test(d));
  assert.ok(levels.length >= 12);
  let count = 0;
  for (const id of levels) {
    const src = readFileSync(new URL(`${id}/index.js`, dir), 'utf8');
    for (const m of src.matchAll(/(\w+): \{ duration: ([\d.]+), at: ([\d.]+)/g)) {
      const at = Number(m[3]);
      assert.ok(at > 0 && at <= 1, `${id} 的 ${m[1]}：at ${at} 不在 0–1 之間（是比例，不是秒數）`);
      count++;
    }
  }
  assert.ok(count > 20, `只找到 ${count} 個動作，格式可能變了`);
});
