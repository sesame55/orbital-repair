// 關卡 2-4 電池冷藏櫃壓縮機：熱像儀和聽診器交叉比對，散熱片髒、風扇鬆兩處都修好才降溫。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, openPanel, closePanel, clean, tighten, measureHeat, listen, tick,
  finTemps, fixed, repairHint, TEMP, FINS, FANS,
} from '../src/levels/2-4/state.js';

// 固定題目：第 2 片髒、風扇 B 鬆
const fresh = () => createState({ puzzle: { dirty: 'fin2', loose: 'fanB' } });

it('隨機產生的題目：一片散熱片髒、一個風扇鬆，各種組合都會出現', () => {
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    const s = createState({ random });
    const d = FINS.filter((f) => s.dirty[f]), l = FANS.filter((f) => s.loose[f]);
    assert.equal(d.length, 1);
    assert.equal(l.length, 1);
    seen.add(d[0] + l[0]);
  }
  assert.equal(seen.size, 6);
});

it('熱像儀：髒的那片特別燙，風扇鬆了整排偏熱；兩處都修好才正常', () => {
  const s = fresh();
  assert.deepEqual(finTemps(s), { fin1: 46, fin2: 70, fin3: 46 });
  openPanel(s);
  assert.ok(clean(s, 'fin2'));
  assert.deepEqual(finTemps(s), { fin1: 46, fin2: 46, fin3: 46 }, '清完散熱片：一樣溫但都偏熱');
  assert.ok(tighten(s, 'fanB'));
  assert.deepEqual(finTemps(s), { fin1: TEMP.fin, fin2: TEMP.fin, fin3: TEMP.fin });
});

it('聽診器：鬆的風扇喀啦喀啦，另一個平順', () => {
  const s = fresh();
  assert.equal(listen(s, 'fanA'), 'smooth');
  assert.equal(listen(s, 'fanB'), 'rattle');
  assert.equal(actionAt(s, 'fin1', 'q'), null, '散熱片前沒有 Q 動作');
});

it('面板：關著時 E 是打開；打開後 E 清髒的、鎖鬆的，好的那處 E 是蓋回', () => {
  const s = fresh();
  assert.equal(actionAt(s, 'fin1', 'e').kind, 'open');
  assert.equal(clean(s, 'fin2'), false, '面板關著不能清');
  openPanel(s);
  assert.equal(actionAt(s, 'fin2', 'e').kind, 'clean');
  assert.equal(actionAt(s, 'fanB', 'e').kind, 'tighten');
  assert.equal(actionAt(s, 'fin1', 'e').kind, 'close');
  assert.equal(actionAt(s, 'fanA', 'e').kind, 'close');
});

it('只修一處就蓋回面板：不會降溫；兩處都修好再蓋回才降溫、過關', () => {
  const s = fresh();
  openPanel(s);
  clean(s, 'fin2');
  closePanel(s);
  assert.equal(s.cooling, false);
  for (let i = 0; i < 100; i++) tick(s, 0.1);
  assert.equal(s.done, false);
  assert.ok(s.cabinet > 26);
  openPanel(s);
  tighten(s, 'fanB');
  assert.ok(fixed(s));
  assert.match(repairHint(s), /蓋回檢修面板/);
  closePanel(s);
  assert.equal(s.cooling, true);
  let done = false;
  for (let i = 0; i < 100 && !done; i++) done = tick(s, 0.1);
  assert.ok(done);
  assert.equal(s.done, true);
  assert.equal(s.cabinet, 6);
});

it('提示：先叫玩家拍熱像；整排偏熱時叫玩家聽風扇；修過東西要重拍', () => {
  const s = fresh();
  assert.match(repairHint(s), /熱像儀/);
  measureHeat(s);
  assert.match(repairHint(s), /第 2 片散熱片 70°C 特別燙/);
  assert.match(repairHint(s), /聽診器/);
  listen(s, 'fanB');
  openPanel(s);
  assert.match(repairHint(s), /風扇 B喀啦喀啦響/);
  tighten(s, 'fanB');
  assert.equal(s.thermal, null);
  assert.match(repairHint(s), /再用熱像儀看一次/);
  measureHeat(s);
  assert.match(repairHint(s), /第 2 片/);
  assert.doesNotMatch(repairHint(s), /風量不夠/);
});

it('照提示操作，六種題目都能過關', () => {
  for (const dirty of FINS) {
    for (const loose of FANS) {
      const s = createState({ puzzle: { dirty, loose } });
      for (let step = 0; step < 30 && !s.cooling; step++) {
        const h = repairHint(s);
        const fin = h.match(/第 (\d) 片散熱片 \d+°C 特別燙/);
        if (/再用熱像儀|先站到冷凝器正前方/.test(h)) measureHeat(s);
        else if (/喀啦喀啦響/.test(h)) {
          const f = /風扇 A/.test(h) ? 'fanA' : 'fanB';
          if (!s.open) openPanel(s);
          tighten(s, f);
        } else if (fin) {
          if (!s.open) openPanel(s);
          clean(s, `fin${fin[1]}`);
        } else if (/用聽診器聽/.test(h)) FANS.forEach((f) => listen(s, f));
        else if (/蓋回檢修面板/.test(h)) closePanel(s);
        else assert.fail(`提示看不懂：${h}`);
      }
      assert.ok(s.cooling, `${dirty} ${loose} 沒有修好`);
    }
  }
});

it('提示：只打開面板、還沒拍過熱像時，不說「修過東西了」', () => {
  const s = createState({ puzzle: { dirty: 'fin2', loose: 'fanB' } });
  openPanel(s);
  assert.match(repairHint(s), /先站到冷凝器正前方按 Q/);
  assert.doesNotMatch(repairHint(s), /修過東西/);
});
