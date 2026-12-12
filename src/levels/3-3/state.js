// 關卡 3-3 太陽板追日馬達：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 外壁的太陽板靠一台馬達經過兩段齒輪減速來追日：馬達 → A 段（主動 A1 → 從動 A2）→ 連軸 →
// B 段（主動 B1 → 從動 B2）→ 太陽板。總減速比 = (A2 ÷ A1) × (B2 ÷ B1)，要剛好 12 才跟得上光。
// 每段兩軸的距離固定，所以咬合的兩顆齒數加起來一定要 60（少了咬不到、多了卡死）。
//
// 開局一段是 15 → 45（3 倍，是對的），另一段被換成錯的組合（2、1.5 或 1 倍），太陽板轉太快。
// 齒輪架上有 12、48 和幾顆干擾用的齒輪：要想出 4 倍 × 3 倍 = 12，而且 12 + 48 = 60。
// 第二處故障：對的那段裡有一顆齒輪磨損。速度不對時被蓋過去；速度對了以後追日一頓一頓的，
// 試運轉中用聽診器（Q）聽四顆齒輪，喀啦聲最大的那顆就是，齒輪架上有同齒數的備品。

export const SUM = 60; // 每段咬合的兩顆齒數和
export const TARGET = 12; // 總減速比
export const SEATS = ['a1', 'a2', 'b1', 'b2'];
export const SEAT_NAME = { a1: 'A 段主動軸', a2: 'A 段從動軸', b1: 'B 段主動軸', b2: 'B 段從動軸' };
export const SEAT_SHORT = { a1: 'A1', a2: 'A2', b1: 'B1', b2: 'B2' };
export const STAGES = { a: ['a1', 'a2'], b: ['b1', 'b2'] };
export const RACK = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7'];
export const RACK_NO = Object.fromEntries(RACK.map((r, i) => [r, i + 1]));
export const PLACES = [...SEATS, ...RACK];
const isSeat = (spot) => SEATS.includes(spot);

/** 開局時錯的那一段可能是哪一組（都是和 60，但倍數不對）。 */
export const WRONG = [[20, 40], [24, 36], [30, 30]];

export const SOUND = {
  smooth: { text: '平順', cls: 'ok', log: '咬合平順' },
  faint: { text: '雜音', cls: '', log: '有一點雜音，好像是從隔壁那顆傳過來的' },
  click: { text: '喀啦', cls: 'bad', log: '每轉一圈喀啦一聲，齒面有缺角' },
};

export const placeName = (place) => (isSeat(place) ? SEAT_NAME[place] : `齒輪架第 ${RACK_NO[place]} 格`);

/**
 * puzzle：{ keep: 'a'|'b'（15→45 在哪一段）, wrong: [主動, 從動], worn: 15|45 } 指定題目（測試用）；
 * 不給就用 random 產生。
 */
export function createState({ puzzle, random = Math.random } = {}) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const keep = puzzle?.keep ?? pick(['a', 'b']);
  const wrong = puzzle?.wrong ?? pick(WRONG);
  const worn = puzzle?.worn ?? pick([15, 45]);
  const other = keep === 'a' ? 'b' : 'a';

  const items = {};
  const at = Object.fromEntries(PLACES.map((p) => [p, null]));
  let n = 0;
  const add = (teeth, place, isWorn = false) => {
    const id = `g${++n}`;
    items[id] = { teeth, worn: isWorn };
    if (place) at[place] = id;
    return id;
  };
  add(15, STAGES[keep][0], worn === 15);
  add(45, STAGES[keep][1], worn === 45);
  add(wrong[0], STAGES[other][0]);
  add(wrong[1], STAGES[other][1]);
  // 齒輪架：12、48、同齒數的備品、另外兩顆干擾的（和開局裝錯的不同組），最後兩格空著
  const decoy = WRONG.find((w) => w[0] !== wrong[0]);
  const rack = [12, 48, ...decoy, worn].sort((x, y) => x - y);
  rack.forEach((t, i) => add(t, RACK[i]));

  return {
    keep,
    worn,
    items,
    at,
    hand: null,
    run: false, // 試運轉
    ran: false,
    runs: 0,
    speed: null, // 最近一次試運轉量到的追日速度（需要的幾倍）；null 是還沒量或咬不到
    readings: Object.fromEntries(SEATS.map((s) => [s, null])),
    found: null, // 聽出磨損的齒輪 id
    fixed: false,
    touched: false,
    done: false,
    log: ['委託單（集光機 綠-20）：太陽板轉太快，一下就轉過頭，對不準行星背面的光。'],
  };
}

export const teethOf = (state, id) => state.items[id]?.teeth ?? null;
export const gearAt = (state, place) => state.at[place];
export const itemName = (state, id) => `${state.items[id].teeth} 齒齒輪${id === state.found ? '（磨損）' : ''}`;

/** 一段的狀況：缺齒輪、咬不到、卡死，或是減速比。 */
export function stage(state, s) {
  const [d, v] = STAGES[s].map((p) => state.at[p]);
  if (!d || !v) return { ok: false, missing: true };
  const td = teethOf(state, d), tv = teethOf(state, v);
  const sum = td + tv;
  if (sum < SUM) return { ok: false, gap: true, sum };
  if (sum > SUM) return { ok: false, jam: true, sum };
  return { ok: true, ratio: tv / td, sum };
}

/** 總減速比（兩段都咬合才算）。 */
export function totalRatio(state) {
  const a = stage(state, 'a'), b = stage(state, 'b');
  return a.ok && b.ok ? a.ratio * b.ratio : null;
}

/** 追日速度是需要的幾倍（> 1 太快）。 */
export const speedOf = (ratio) => (ratio ? TARGET / ratio : null);
const wornInstalled = (state) => SEATS.find((p) => state.at[p] && state.items[state.at[p]].worn) ?? null;

/** 聽診某一軸（試運轉中）。 */
export function soundAt(state, seat) {
  const id = state.at[seat];
  if (!id) return null;
  if (state.items[id].worn) return 'click';
  const s = seat[0];
  const partner = STAGES[s].find((p) => p !== seat);
  const pid = state.at[partner];
  return pid && state.items[pid].worn ? 'faint' : 'smooth';
}

const fmt = (x) => (Math.abs(x - Math.round(x)) < 0.01 ? String(Math.round(x)) : x.toFixed(x < 1 ? 2 : 1));
export const ratioText = (r) => `${fmt(r)} 倍`;
export function speedText(speed) {
  if (speed == null) return '—';
  if (Math.abs(speed - 1) < 0.001) return '剛好';
  return speed > 1 ? `快 ${fmt(speed)} 倍` : `慢（只有 ${fmt(speed)} 倍）`;
}

/**
 * 機器人站在某個定點、按 E 或 Q 時會做什麼。
 * 回傳 { kind, label, ok }；ok 為 false 時只顯示原因。沒有可做的事回傳 null。
 */
export function actionAt(state, spot, key = 'e') {
  if (state.fixed || state.done) return null;
  const hold = state.hand ? itemName(state, state.hand) : null;
  if (key === 'q') {
    if (!isSeat(spot)) return null;
    if (hold) return { kind: 'listen', label: `先放下${hold}才能聽診`, ok: false };
    if (!state.run) return { kind: 'listen', label: '試運轉沒開，齒輪沒在轉', ok: false };
    if (!state.at[spot]) return { kind: 'listen', label: `${SEAT_NAME[spot]}上沒有齒輪`, ok: false };
    return { kind: 'listen', label: `聽診 ${SEAT_SHORT[spot]} 的齒輪`, ok: true };
  }
  if (spot === 'console') {
    if (hold) return { kind: 'run', label: `先放下${hold}`, ok: false };
    if (state.run) return { kind: 'run', label: '關閉試運轉', ok: true };
    const empty = SEATS.find((p) => !state.at[p]);
    if (empty) return { kind: 'run', label: `${SEAT_NAME[empty]}沒有齒輪，不能試運轉`, ok: false };
    return { kind: 'run', label: '打開試運轉', ok: true };
  }
  if (isSeat(spot) && state.run) return { kind: 'take', label: '先關閉試運轉才能換齒輪', ok: false };
  if (!PLACES.includes(spot)) return null;
  const here = state.at[spot];
  const where = isSeat(spot) ? SEAT_SHORT[spot] : `第 ${RACK_NO[spot]} 格`;
  if (!hold) {
    if (!here) return { kind: 'take', label: `${placeName(spot)}是空的`, ok: false };
    return { kind: 'take', label: `${isSeat(spot) ? '拆下' : '拿起'}${itemName(state, here)}（${where}）`, ok: true };
  }
  if (here) return { kind: 'put', label: `${placeName(spot)}已經有${itemName(state, here)}`, ok: false };
  return { kind: 'put', label: `${isSeat(spot) ? '裝上' : '掛回'}${hold}（${where}）`, ok: true };
}

/** 拿起齒輪：從軸上拆下或從齒輪架拿起。成功回傳 { id, place }。 */
export function take(state, spot) {
  const a = actionAt(state, spot);
  if (!a?.ok || a.kind !== 'take') return null;
  const id = state.at[spot];
  state.at[spot] = null;
  state.hand = id;
  state.touched = true;
  if (isSeat(spot)) {
    clearReadings(state);
    state.log.push(`拆下：${SEAT_NAME[spot]}的 ${state.items[id].teeth} 齒齒輪。`);
  }
  return { id, place: spot };
}

/** 放下手上的齒輪：裝到軸上或掛回齒輪架。成功回傳 { id, place }。 */
export function put(state, spot) {
  const a = actionAt(state, spot);
  if (!a?.ok || a.kind !== 'put') return null;
  const id = state.hand;
  state.at[spot] = id;
  state.hand = null;
  if (isSeat(spot)) {
    clearReadings(state);
    state.log.push(`裝上：${SEAT_NAME[spot]}換成 ${state.items[id].teeth} 齒。`);
  }
  return { id, place: spot };
}

function clearReadings(state) {
  for (const s of SEATS) state.readings[s] = null;
}

/** 控制台：打開／關閉試運轉。打開時兩段要咬合；速度對、沒有磨損的齒輪就修好了。 */
export function toggleRun(state) {
  const a = actionAt(state, 'console');
  if (!a?.ok) return false;
  if (state.run) {
    state.run = false;
    state.log.push('試運轉：關閉。');
    return true;
  }
  state.ran = true;
  state.runs++;
  state.touched = true;
  clearReadings(state);
  // 咬不到或卡死：馬達一下就跳停
  for (const s of ['a', 'b']) {
    const st = stage(state, s);
    if (st.gap || st.jam) {
      state.speed = null;
      state.log.push(`試運轉：${s.toUpperCase()} 段${st.gap ? '咬不到，馬達空轉' : '卡死，馬達跳停'}（齒數和 ${st.sum}，要 ${SUM}）。`);
      return true;
    }
  }
  state.run = true;
  const ratio = totalRatio(state);
  state.speed = speedOf(ratio);
  const a2 = stage(state, 'a'), b2 = stage(state, 'b');
  const math = `A 段 ${ratioText(a2.ratio)} × B 段 ${ratioText(b2.ratio)} = ${ratioText(ratio)}，要 ${TARGET} 倍`;
  if (Math.abs(state.speed - 1) > 0.001) {
    state.log.push(`試運轉：太陽板${state.speed > 1 ? '轉太快，一下就轉過頭' : '轉太慢，跟不上光'}（追日速度${speedText(state.speed)}；${math}）。`);
    return true;
  }
  if (wornInstalled(state)) {
    state.log.push(`試運轉：速度對了（${math}），但太陽板一頓一頓的，齒輪箱傳出喀啦聲。`);
    return true;
  }
  state.fixed = true;
  state.log.push(`試運轉：太陽板穩穩跟著光轉（${math}）。`);
  return true;
}

/** 聽診某一軸的齒輪（試運轉中）。 */
export function listen(state, seat) {
  const a = actionAt(state, seat, 'q');
  if (!a?.ok) return null;
  const s = soundAt(state, seat);
  state.readings[seat] = s;
  state.touched = true;
  const id = state.at[seat];
  state.log.push(`聽診：${SEAT_SHORT[seat]} 的 ${state.items[id].teeth} 齒，${SOUND[s].log}。`);
  if (s === 'click' && state.found !== id) {
    state.found = id;
    state.log.push(`判斷：${SEAT_SHORT[seat]} 的 ${state.items[id].teeth} 齒齒輪磨損，要換同齒數的備品。`);
  }
  return s;
}

/** 完成演出結束。 */
export function complete(state) {
  if (!state.fixed || state.done) return false;
  state.done = true;
  state.log.push('完成：太陽板對準行星背面的光，集光機群的電力恢復。');
  return true;
}

export function whereIs(state, id) {
  if (state.hand === id) return '機器人手上';
  const place = PLACES.find((p) => state.at[p] === id);
  return place ? placeName(place) : '';
}

/**
 * 要怎麼裝才對：四軸各裝哪一顆（齒輪 id），改動最少。已經聽出磨損的那顆不用。
 * 找不到（不應該發生）回傳 null。
 */
export function plan(state) {
  const pool = Object.keys(state.items).filter((id) => id !== state.found);
  const t = (id) => state.items[id].teeth;
  let best = null, bestCost = Infinity;
  for (const a1 of pool) for (const a2 of pool) {
    if (a2 === a1 || t(a1) + t(a2) !== SUM) continue;
    for (const b1 of pool) for (const b2 of pool) {
      if (new Set([a1, a2, b1, b2]).size < 4 || t(b1) + t(b2) !== SUM) continue;
      if (Math.abs((t(a2) / t(a1)) * (t(b2) / t(b1)) - TARGET) > 1e-9) continue;
      const pick = { a1, a2, b1, b2 };
      // 改動：每一軸裝的齒數不同算 1；同齒數但換了另一顆不算（磨損還沒聽出來時，玩家分不出兩顆）
      const cost = SEATS.reduce((c, s) => c + (state.at[s] && t(state.at[s]) === t(pick[s]) ? 0 : 1), 0);
      if (cost < bestCost) [best, bestCost] = [pick, cost];
    }
  }
  return best;
}

const emptyRack = (state) => RACK.find((r) => !state.at[r]);

/** 維修提示：依目前進度，告訴玩家下一步。 */
export function repairHint(state) {
  if (state.done || state.fixed) return '太陽板跟上光了。';
  if (!state.ran) return '先到控制台按 E 打開試運轉，看太陽板轉得怎麼樣。';
  const p = plan(state);
  const t = (id) => state.items[id].teeth;
  // 該裝哪一顆：同齒數就好；已經聽出磨損的那顆不行
  const fits = (seat, id) => id && id !== state.found && t(id) === t(p[seat]);
  const wrongSeat = SEATS.find((s) => !fits(s, state.at[s]));

  if (state.run) {
    if (state.speed != null && Math.abs(state.speed - 1) < 0.001) {
      if (state.found) {
        const seat = SEATS.find((s) => state.at[s] === state.found);
        return `${SEAT_SHORT[seat]} 的 ${t(state.found)} 齒磨損了。回控制台關掉試運轉，換上齒輪架上同齒數的備品。`;
      }
      return '速度對了，但一頓一頓的。到四顆齒輪前按 Q（或右鍵點齒輪）聽診，找出喀啦聲最大的那顆。';
    }
    return `追日速度${speedText(state.speed)}。回控制台關掉試運轉，再換齒輪。`;
  }

  const sp = state.speed;
  const speedOk = sp != null && Math.abs(sp - 1) < 0.001;
  const why = speedOk ? '' : `總減速比要 ${TARGET} 倍（從動齒數 ÷ 主動齒數，兩段相乘），每段兩顆加起來要 ${SUM} 齒。`;

  if (state.hand) {
    const id = state.hand;
    const need = SEATS.find((s) => !state.at[s] && t(id) === t(p[s]) && id !== state.found);
    if (need) return `${why}手上的 ${t(id)} 齒裝到${SEAT_NAME[need]}（${SEAT_SHORT[need]}）。`;
    const later = id !== state.found && SEATS.find((s) => state.at[s] && !fits(s, state.at[s]) && t(id) === t(p[s]));
    if (later) {
      return `${why}手上的 ${t(id)} 齒要裝到 ${SEAT_SHORT[later]}，但那裡還有 ${t(state.at[later])} 齒：先把手上的掛到齒輪架空格，拆下 ${SEAT_SHORT[later]} 再裝。`;
    }
    const r = emptyRack(state);
    return `${why}手上的 ${t(id)} 齒用不到，掛回齒輪架${r ? `第 ${RACK_NO[r]} 格` : '的空格'}。`;
  }
  if (wrongSeat) {
    const cur = state.at[wrongSeat];
    if (cur) {
      const reason = cur === state.found ? '磨損了' : `要換成 ${t(p[wrongSeat])} 齒`;
      return `${why}${SEAT_SHORT[wrongSeat]} 的 ${t(cur)} 齒${reason}：先拆下來，掛回齒輪架的空格。`;
    }
    const src = PLACES.find((pl) => !isSeat(pl) && state.at[pl] && fits(wrongSeat, state.at[pl]));
    return `${why}${SEAT_NAME[wrongSeat]}（${SEAT_SHORT[wrongSeat]}）要裝 ${t(p[wrongSeat])} 齒${src ? `，在齒輪架第 ${RACK_NO[src]} 格` : ''}。`;
  }
  if (speedOk && !state.found) return '速度對了，但一頓一頓的。打開試運轉，到四顆齒輪前按 Q 聽診，找出喀啦聲最大的那顆。';
  return '齒輪都裝好了。回控制台打開試運轉確認。';
}

export function objective(state, { nearMachine }) {
  if (state.done || state.fixed) return { title: '太陽板跟上光了', hint: '追日馬達恢復正常。' };
  if (nearMachine || state.touched) return { title: '修好追日齒輪箱', hint: repairHint(state) };
  return { title: '查看轉太快的太陽板', hint: '委託單：太陽板一下就轉過頭，對不準光。控制台在齒輪箱右邊。' };
}
