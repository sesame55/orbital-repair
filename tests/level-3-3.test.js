// 關卡 3-3 太陽板追日馬達：兩段齒輪減速比要 12、每段齒數和 60；對的那段有一顆磨損，速度對了才聽得出來。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, actionAt, take, put, toggleRun, listen, complete, stage, totalRatio, repairHint, plan,
  SEATS, RACK, WRONG, TARGET,
} from '../src/levels/3-3/state.js';

// 固定題目：A 段 15→45（3 倍，45 齒磨損），B 段裝錯成 20→40（2 倍）
const fresh = () => createState({ puzzle: { keep: 'a', wrong: [20, 40], worn: 45 } });
const teeth = (s, place) => s.items[s.at[place]]?.teeth;
const rackWith = (s, t, worn = false) => RACK.find((r) => s.at[r] && s.items[s.at[r]].teeth === t && s.items[s.at[r]].worn === worn);
const free = (s) => RACK.find((r) => !s.at[r]);

it('隨機題目：一段 15→45、另一段裝錯但齒數和 60，總減速比不是 12；齒輪架有 12、48 和備品', () => {
  let seed = 3;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 40; i++) {
    const s = createState({ random });
    assert.equal(stage(s, s.keep).ratio, 3);
    const other = s.keep === 'a' ? 'b' : 'a';
    assert.ok(stage(s, other).ok);
    assert.notEqual(totalRatio(s), TARGET);
    const inRack = RACK.map((r) => s.at[r] && s.items[s.at[r]].teeth).filter(Boolean);
    for (const t of [12, 48, s.worn]) assert.ok(inRack.includes(t), `齒輪架少了 ${t}`);
    assert.equal(RACK.filter((r) => !s.at[r]).length, 2);
    assert.ok(Object.values(s.items).filter((g) => g.worn).length === 1);
  }
});

it('試運轉：太快時寫出減速比算式；齒數和不是 60 會咬不到或卡死', () => {
  const s = fresh();
  assert.equal(actionAt(s, 'a1', 'q').ok, false); // 沒在轉
  toggleRun(s);
  assert.equal(s.speed, 2);
  assert.match(s.log.at(-1), /A 段 3 倍 × B 段 2 倍 = 6 倍/);
  assert.equal(actionAt(s, 'b1').ok, false); // 轉著不能拆
  toggleRun(s);
  // B1 換成 12：12 + 40 = 52，咬不到
  take(s, 'b1');
  put(s, free(s));
  take(s, rackWith(s, 12));
  put(s, 'b1');
  toggleRun(s);
  assert.equal(s.run, false);
  assert.match(s.log.at(-1), /B 段咬不到.*齒數和 52/);
  // 少一顆不能試運轉
  take(s, 'b2');
  assert.equal(actionAt(s, 'console').ok, false);
});

it('比例對了才聽得出磨損：速度剛好但一頓一頓，聽診找到喀啦的那顆，換備品才修好', () => {
  const s = fresh();
  toggleRun(s);
  toggleRun(s);
  for (const [seat, t] of [['b1', 12], ['b2', 48]]) {
    take(s, seat);
    put(s, free(s));
    take(s, rackWith(s, t));
    put(s, seat);
  }
  toggleRun(s);
  assert.equal(s.speed, 1);
  assert.equal(s.fixed, false);
  assert.match(s.log.at(-1), /一頓一頓/);
  assert.equal(listen(s, 'a1'), 'faint');
  assert.equal(listen(s, 'b2'), 'smooth');
  assert.equal(listen(s, 'a2'), 'click');
  assert.equal(teeth(s, 'a2'), 45);
  assert.ok(s.found);
  toggleRun(s);
  take(s, 'a2');
  put(s, free(s));
  take(s, rackWith(s, 45));
  put(s, 'a2');
  toggleRun(s);
  assert.ok(s.fixed);
  assert.ok(complete(s));
});

it('主動、從動裝反：減速比變成 0.25 倍，反而更快', () => {
  const s = fresh();
  take(s, 'b1');
  put(s, free(s));
  take(s, 'b2');
  put(s, free(s));
  take(s, rackWith(s, 48));
  put(s, 'b1');
  take(s, rackWith(s, 12));
  put(s, 'b2');
  toggleRun(s);
  assert.ok(s.speed > 1);
  assert.equal(totalRatio(s), 0.75);
});

it('解法：改動最少，聽出磨損後改用備品', () => {
  const s = fresh();
  const p = plan(s);
  assert.deepEqual(SEATS.map((x) => s.items[p[x]].teeth), [15, 45, 12, 48]);
  s.found = s.at.a2;
  assert.notEqual(plan(s).a2, s.at.a2);
});

it('照著提示做，各種題目都修得好', () => {
  for (const keep of ['a', 'b']) for (const wrong of WRONG) for (const worn of [15, 45]) {
    const s = createState({ puzzle: { keep, wrong, worn } });
    for (let step = 0; step < 80 && !s.fixed; step++) {
      const h = repairHint(s);
      let m;
      if (/控制台按 E 打開試運轉|回控制台|打開試運轉/.test(h) && !/按 Q 聽診/.test(h.split('打開試運轉')[0] + '')) {
        toggleRun(s);
      } else if (/按 Q/.test(h)) {
        if (!s.run) toggleRun(s);
        else for (const x of SEATS) listen(s, x);
      } else if ((m = h.match(/手上的 \d+ 齒裝到.*（(A|B)(\d)）/))) {
        assert.ok(put(s, `${m[1].toLowerCase()}${m[2]}`), h);
      } else if ((m = h.match(/(A|B)(\d) 的 \d+ 齒.*先拆下來/))) {
        assert.ok(take(s, `${m[1].toLowerCase()}${m[2]}`), h);
      } else if (/掛回齒輪架|掛到齒輪架空格/.test(h)) {
        assert.ok(put(s, free(s)), h);
      } else if ((m = h.match(/在齒輪架第 (\d) 格/))) {
        assert.ok(take(s, RACK[+m[1] - 1]), h);
      } else assert.fail(`看不懂的提示：${h}`);
    }
    assert.ok(s.fixed, `題目 ${keep} ${wrong} ${worn} 沒修好：${repairHint(s)}`);
  }
});
