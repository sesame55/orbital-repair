// 環境套件（010）的擺放：只檢查各關 layout.js 的資料，不載入模型。
import test from 'node:test';
import assert from 'node:assert/strict';
import { KIT_SIZE, propKind, propScale } from '../src/envKit.js';

const IDS = ['1-1', '1-2', '1-3', '1-4', '2-1', '2-2', '2-3', '2-4', '3-1', '3-2', '3-3', '3-4', '4-1', '4-2'];
const layouts = await Promise.all(IDS.map(async (id) => [id, await import(`../src/levels/${id}/layout.js`)]));

test('擺設的模型不超出碰撞框，疊在上面的東西放得下', () => {
  for (const [id, { PROPS }] of layouts) {
    for (const p of PROPS) {
      const [w, , d] = KIT_SIZE[propKind(p)], k = propScale(p);
      assert.ok(w * k.sx <= p.halfX * 2 + 1e-6 && d * k.sz <= p.halfZ * 2 + 1e-6, `${id} ${propKind(p)} 超出碰撞框`);
      if (!p.top) continue;
      const [tw, , td] = KIT_SIZE[p.top];
      assert.ok(tw <= p.halfX * 2 && td <= p.halfZ * 2, `${id} 的 ${p.top} 比底下的箱子大`);
    }
  }
});

test('牆上的掛件都在實牆上：不壓到舷窗、開口、側牆，也不互相重疊', () => {
  for (const [id, { DECOR, ROOM, WINDOW, GATE }] of layouts) {
    if (!DECOR) continue;
    const boxes = DECOR.items.map(([name, x, y]) => {
      const [w, h, d] = KIT_SIZE[name];
      assert.ok(d <= 0.3, `${name} 凸出太多`);
      assert.ok(y >= 1.1, `${id} ${name} 太低，機器人會擦到`);
      return { name, x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h };
    });
    if (DECOR.tray) boxes.push({ name: 'tray', x0: DECOR.tray[0], x1: DECOR.tray[1], y0: DECOR.tray[2] - 0.07, y1: DECOR.tray[2] + 0.07 });
    const holes = [WINDOW, ...(GATE ? [[GATE.x - GATE.holeW / 2, GATE.x + GATE.holeW / 2]] : [])];
    for (const b of boxes) {
      assert.ok(b.x0 > -ROOM.halfWidth && b.x1 < ROOM.halfWidth && b.y1 < 2.88, `${id} ${b.name} 超出牆面`);
      for (const [h0, h1] of holes) assert.ok(b.x1 <= h0 || b.x0 >= h1, `${id} ${b.name} 壓到舷窗或開口`);
      for (const o of boxes) if (o !== b) assert.ok(b.x1 <= o.x0 || o.x1 <= b.x0 || b.y1 <= o.y0 || o.y1 <= b.y0, `${id} ${b.name} 和 ${o.name} 重疊`);
    }
  }
});
