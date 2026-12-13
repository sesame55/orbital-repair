// 關卡 3-1 中繼天線：方位 8 格、仰角 5 格，依訊號強弱逐步逼近；擋住遠站方向的遮板要移開。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, turnAz, turnEl, removeShutter, lock, signal, repairHint, stepsToTarget, LOCK_MIN, AZ, EL,
} from '../src/levels/3-1/state.js';

// 固定題目：遠站在東（2）、仰角 3 格；從北（0）、仰角 0 開始；東、南、西北的遮板立著
const fresh = () => createState({ puzzle: { target: { az: 2, el: 3 }, start: { az: 0, el: 0 }, closed: [2, 4, 7] } });

it('隨機產生的題目：起點離遠站夠遠，遠站方向一定被遮板擋住，共 3 片遮板', () => {
  let seed = 5;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 50; i++) {
    const s = createState({ random });
    assert.ok(s.closed[s.target.az]);
    assert.equal(s.closed.filter(Boolean).length, 3);
    const st = stepsToTarget(s);
    assert.ok(Math.abs(st.az) + Math.abs(st.el) >= 3);
    assert.ok(signal(s) < LOCK_MIN);
  }
});

it('訊號越接近越強；只有對準遠站、遮板移開才有 90% 以上', () => {
  const s = fresh();
  const a0 = signal(s);
  turnAz(s, 1); // 東北
  assert.ok(signal(s) > a0);
  turnAz(s, 1); // 東：遮板擋住，反而掉下來
  assert.ok(signal(s) < s.prev);
  assert.match(repairHint(s), /天線朝東，那一側的遮板立著/);
  assert.ok(removeShutter(s, 's2'));
  for (let i = 0; i < 3; i++) turnEl(s, 1);
  assert.equal(signal(s), 100);
  // 旁邊一格都不到 90%
  turnEl(s, 1);
  assert.ok(signal(s) < LOCK_MIN);
  turnEl(s, -1);
  turnAz(s, 1);
  assert.ok(signal(s) < LOCK_MIN);
});

it('鎖定：不到 90% 失敗；對準後成功、完成', () => {
  const s = fresh();
  assert.equal(lock(s), false);
  assert.equal(s.fails, 1);
  turnAz(s, 1); turnAz(s, 1);
  removeShutter(s, 's2');
  turnEl(s, 1); turnEl(s, 1); turnEl(s, 1);
  assert.equal(lock(s), true);
  assert.equal(s.done, true);
  assert.equal(actionAt(s, 'az', 'e'), null);
});

it('按鍵：旋鈕 E 正轉、Q 反轉；方位繞一圈；仰角有上下限；只有立著的遮板能移開', () => {
  const s = fresh();
  turnAz(s, -1);
  assert.equal(s.az, 7);
  assert.equal(actionAt(s, 'el', 'q').ok, false);
  assert.equal(actionAt(s, 's1', 'e'), null, '東北沒有遮板');
  assert.equal(actionAt(s, 's4', 'e').kind, 'shutter');
  assert.equal(actionAt(s, 'lock', 'q'), null);
  for (let i = 0; i < EL - 1; i++) turnEl(s, 1);
  assert.equal(actionAt(s, 'el', 'e').ok, false);
});

it('照提示操作，各種題目都能鎖定', () => {
  for (let t = 0; t < AZ; t++) {
    for (let e = 0; e < EL; e++) {
      const s = createState({ puzzle: { target: { az: t, el: e }, start: { az: (t + 4) % AZ, el: e > 2 ? 0 : 4 }, closed: [t, (t + 1) % AZ, (t + 5) % AZ] } });
      for (let step = 0; step < 60 && !s.done; step++) {
        const h = repairHint(s);
        const sh = h.match(/走到天線圍欄的(\S+?)側/);
        if (sh) removeShutter(s, `s${['北', '東北', '東', '東南', '南', '西南', '西', '西北'].indexOf(sh[1])}`);
        else if (/鎖定/.test(h) && signal(s) >= LOCK_MIN) lock(s);
        else {
          // 玩家照「變強繼續、變弱換方向」的做法：沒有明確指示時先調方位再調仰角，轉不到 16 次就會拿到明確指示
          const m = h.match(/試試(?:方位(順|逆)時針轉 (\d) 格)?、?(?:仰角(抬高|壓低) (\d) 格)?/);
          if (m && (m[1] || m[3])) {
            if (m[1]) turnAz(s, m[1] === '順' ? 1 : -1);
            else turnEl(s, m[3] === '抬高' ? 1 : -1);
          } else if (!actionAt(s, 'az', 'e') || s.turns % 2 === 0) turnAz(s, 1);
          else turnEl(s, actionAt(s, 'el', 'e').ok ? 1 : -1);
        }
      }
      assert.ok(s.done, `遠站 ${t}/${e} 沒有鎖定`);
    }
  }
});

it('從 2-4 搭艙口升降台上來：艙口和 2-4 的升降台對齊，2-4 走得到台子上，出了護欄走得到起點', async () => {
  const { hatchUp, HATCH_RADIUS } = await import('../src/station.js');
  const L31 = await import('../src/levels/3-1/layout.js');
  const L24 = await import('../src/levels/2-4/layout.js');
  const { findPath } = await import('../src/pathfind.js');
  const up = hatchUp('2-4', '3-1');
  assert.deepEqual(up, { at: { x: L31.HATCH.x, z: L31.HATCH.z }, rise: 4 });
  assert.equal(hatchUp('3-1', '2-4'), null);
  // 2-4：從起點走得到艙口正下方（升降台上）
  assert.ok(L24.walkable(up.at.x, up.at.z));
  assert.ok(findPath(L24.START, up.at, L24.walkable));
  // 3-1：艙口和護欄擋路，出口在護欄外，從那裡走得到起點；艙口不壓到控制台和天線圍欄
  assert.ok(!L31.walkable(L31.HATCH.x, L31.HATCH.z));
  assert.ok(L31.walkable(L31.HATCH_EXIT.x, L31.HATCH_EXIT.z));
  assert.ok(findPath(L31.HATCH_EXIT, L31.START, L31.walkable));
  assert.ok(L31.HATCH.halfX >= HATCH_RADIUS);
  for (const s of L31.SPOTS) assert.ok(L31.walkable(s.x, s.z), `定點 ${s.id} 被艙口擋住`);
});
