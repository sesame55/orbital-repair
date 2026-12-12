// 站點圖用到的 station.js 函式都要有 import（漏了的話「下一關」按下去會丟 ReferenceError，畫面卡在完成卡）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as station from '../src/station.js';

test('stationMap.js 用到的 station.js 名稱都有 import', () => {
  const src = readFileSync(new URL('../src/stationMap.js', import.meta.url), 'utf8');
  const m = src.match(/import\s*\{([^}]*)\}\s*from\s*'\.\/station\.js'/);
  assert.ok(m, '找不到 station.js 的 import');
  const imported = new Set(m[1].split(',').map((s) => s.trim()).filter(Boolean));
  const body = src.slice(m.index + m[0].length);
  for (const name of Object.keys(station)) {
    if (new RegExp(`\\b${name}\\b`).test(body)) assert.ok(imported.has(name), `用到了 ${name} 卻沒有 import`);
  }
});
