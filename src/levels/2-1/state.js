// 關卡 2-1 貨運升降機：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 貨運升降機的平台左右各三格，上面放著四個貨箱 A–D，重量看不出來，只能看兩側的負載表。
// 平台一試升就往重的一側傾斜。玩家要重排貨箱（四個都要留在平台上），必要時從配重推車
// 拿配重塊（重 1、重 2）補上，讓左右負載差 1 以內，試升時平台才會平穩上升。
// 拿起一個貨箱時，那一側的負載表會掉下來，看掉多少就知道那個貨箱多重。

export const SLOTS = ['L3', 'L2', 'L1', 'R1', 'R2', 'R3']; // 由左到右
export const CART_SLOTS = ['cwL', 'cwR'];
export const PLACES = [...SLOTS, ...CART_SLOTS];
const SIDE_NAME = { L: '左側', R: '右側' };
export const PLACE_NAME = {
  ...Object.fromEntries(SLOTS.map((s) => [s, `平台${SIDE_NAME[s[0]]}${['內', '中', '外'][s[1] - 1]}格`])),
  cwL: '配重推車左格', cwR: '配重推車右格',
};
export const CRATES = ['A', 'B', 'C', 'D'];
const isSlot = (p) => SLOTS.includes(p);
const sideOf = (p) => (isSlot(p) ? p[0] : null);

/** 由 random 產生一題：貨箱重 1–5，一開始左右差至少 3，而且有解。 */
function makePuzzle(random) {
  for (let tries = 0; tries < 500; tries++) {
    const w = CRATES.map(() => 1 + Math.floor(random() * 5));
    const order = [...SLOTS].sort(() => random() - 0.5);
    const at = Object.fromEntries(PLACES.map((p) => [p, null]));
    CRATES.forEach((c, i) => (at[order[i]] = c));
    at.cwL = 'W1';
    at.cwR = 'W2';
    const items = {
      ...Object.fromEntries(CRATES.map((c, i) => [c, { type: 'crate', w: w[i] }])),
      W1: { type: 'weight', w: 1 },
      W2: { type: 'weight', w: 2 },
    };
    const s = { at, items, hand: null };
    const { left, right } = load(s);
    if (Math.abs(left - right) >= 3 && solve(s)) return { at, items };
  }
  // 備用：固定一題
  return {
    at: { L3: 'A', L2: 'B', L1: null, R1: 'C', R2: null, R3: 'D', cwL: 'W1', cwR: 'W2' },
    items: {
      A: { type: 'crate', w: 4 }, B: { type: 'crate', w: 3 }, C: { type: 'crate', w: 1 }, D: { type: 'crate', w: 2 },
      W1: { type: 'weight', w: 1 }, W2: { type: 'weight', w: 2 },
    },
  };
}

/** puzzle：{ at, items } 指定題目（測試用）；不給就用 random 產生。 */
export function createState({ puzzle, random = Math.random } = {}) {
  const p = puzzle ?? makePuzzle(random);
  return {
    at: { ...p.at },
    items: structuredClone(p.items),
    hand: null,
    tests: 0, // 試升次數
    fails: 0,
    lastTest: null, // { result: 'tilt'／'missing'／'ok', side, left, right }
    touched: false,
    lifted: false, // 試升成功，平台上升
    done: false,
    log: ['委託單（搬運機 紫-08）：貨運升降機一試升就往一側傾斜，貨送不上去。'],
  };
}

export function itemName(state, id) {
  return state.items[id].type === 'crate' ? `貨箱 ${id}` : `配重塊（重 ${state.items[id].w}）`;
}

/** 兩側負載表的讀數。 */
export function load(state) {
  let left = 0, right = 0;
  for (const p of SLOTS) {
    const id = state.at[p];
    if (!id) continue;
    if (sideOf(p) === 'L') left += state.items[id].w;
    else right += state.items[id].w;
  }
  return { left, right };
}

const cratesOnDeck = (state) => CRATES.filter((c) => SLOTS.some((p) => state.at[p] === c));

/**
 * 找一個「移動次數最少」的擺法：四個貨箱都在平台上、每側最多三格、左右差 1 以內。
 * 回傳 { assign: { id: 'L'／'R'／null }, moves } 或 null。null 表示配重留在推車上。
 */
export function solve(state) {
  const ids = [...CRATES, 'W1', 'W2'];
  const current = Object.fromEntries(ids.map((id) => [id, sideOf(PLACES.find((p) => state.at[p] === id) ?? '') ?? null]));
  let best = null;
  const sides = [['L', 'R'], ['L', 'R'], ['L', 'R'], ['L', 'R'], ['L', 'R', null], ['L', 'R', null]];
  const pick = (i, assign) => {
    if (i === ids.length) {
      const n = { L: 0, R: 0 }, w = { L: 0, R: 0 };
      for (const id of ids) {
        const s = assign[id];
        if (!s) continue;
        n[s]++;
        w[s] += state.items[id].w;
      }
      if (n.L > 3 || n.R > 3 || Math.abs(w.L - w.R) > 1) return;
      const moves = ids.filter((id) => assign[id] !== current[id]).length;
      if (!best || moves < best.moves) best = { assign: { ...assign }, moves };
      return;
    }
    for (const s of sides[i]) {
      assign[ids[i]] = s;
      pick(i + 1, assign);
    }
  };
  pick(0, {});
  return best;
}

/**
 * 機器人站在某個定點按 E 時會做什麼（這一關沒有 Q 工具）。
 * 回傳 { kind, label, ok }；ok 為 false 時只顯示原因。沒有可做的事回傳 null。
 */
export function actionAt(state, spot, key = 'e') {
  if (state.lifted || state.done || key !== 'e') return null;
  if (spot === 'console') {
    if (state.hand) return { kind: 'test', label: `先放下${itemName(state, state.hand)}`, ok: false };
    return { kind: 'test', label: '試升平台', ok: true };
  }
  if (!PLACES.includes(spot)) return null;
  const here = state.at[spot];
  const name = PLACE_NAME[spot];
  if (!state.hand) {
    if (!here) return { kind: 'take', label: `${name}是空的`, ok: false };
    return { kind: 'take', label: `拿起${itemName(state, here)}`, ok: true };
  }
  if (here) return { kind: 'put', label: `${name}已經有${itemName(state, here)}`, ok: false };
  return { kind: 'put', label: `放下${itemName(state, state.hand)}（${name}）`, ok: true };
}

export function take(state, place) {
  const a = actionAt(state, place);
  if (!a?.ok || a.kind !== 'take') return null;
  const id = state.at[place];
  state.at[place] = null;
  state.hand = id;
  state.touched = true;
  return id;
}

export function put(state, place) {
  const a = actionAt(state, place);
  if (!a?.ok || a.kind !== 'put') return null;
  const id = state.hand;
  state.at[place] = id;
  state.hand = null;
  if (isSlot(place)) {
    const { left, right } = load(state);
    state.log.push(`${itemName(state, id)} → ${PLACE_NAME[place]}。負載：左 ${left}、右 ${right}。`);
  }
  return id;
}

/** 試升：四個貨箱都在平台上、左右差 1 以內才平穩上升；不然往重的一側傾斜落回。 */
export function testLift(state) {
  const a = actionAt(state, 'console');
  if (!a?.ok) return null;
  state.tests++;
  state.touched = true;
  const { left, right } = load(state);
  const missing = CRATES.filter((c) => !cratesOnDeck(state).includes(c));
  if (missing.length) {
    state.fails++;
    state.lastTest = { result: 'missing', side: null, left, right };
    state.log.push(`試升：貨箱 ${missing.join('、')} 還沒放上平台，控制台拒絕上升。`);
    return state.lastTest;
  }
  if (Math.abs(left - right) <= 1) {
    state.lifted = true;
    state.lastTest = { result: 'ok', side: null, left, right };
    state.log.push(`試升：左 ${left}、右 ${right}，平台平穩上升。`);
    return state.lastTest;
  }
  state.fails++;
  const side = left > right ? 'L' : 'R';
  state.lastTest = { result: 'tilt', side, left, right };
  state.log.push(`試升：左 ${left}、右 ${right}，平台往${SIDE_NAME[side]}傾斜，落回原位。`);
  return state.lastTest;
}

/** 上升演出結束：完成。 */
export function complete(state) {
  if (!state.lifted || state.done) return false;
  state.done = true;
  state.log.push('完成：貨物送上樓了。');
  return true;
}

export function whereIs(state, id) {
  if (state.hand === id) return '機器人手上';
  const place = PLACES.find((p) => state.at[p] === id);
  return place ? PLACE_NAME[place] : '';
}

/** 某一側平台還有幾個空格。 */
const freeSlots = (state, side) => SLOTS.filter((p) => p[0] === side && !state.at[p]).length;

/** 維修提示：依目前進度，告訴玩家下一步。 */
export function repairHint(state) {
  if (state.lifted) return '平台平穩上升中。';
  const { left, right } = load(state);
  const diff = Math.abs(left - right);
  const reading = `負載：左 ${left}、右 ${right}（差 ${diff}）。`;
  if (state.hand) {
    const it = state.items[state.hand];
    const base = `${reading}手上拿著${itemName(state, state.hand)}${it.type === 'crate' ? '，看負載表掉了多少就知道它多重' : ''}。`;
    // 失敗兩次以上：拿著東西時也繼續說要放哪一邊
    if (state.fails >= 2) {
      const plan = solve(state);
      if (plan) {
        const to = plan.assign[state.hand];
        if (to && freeSlots(state, to)) return `${base}放到平台${SIDE_NAME[to]}的空格。`;
        if (!to) return `${base}放回配重推車。`;
      }
    }
    return `${base}放到平台的空格${it.type === 'weight' ? '或配重推車' : ''}。`;
  }
  if (!state.tests) return `${reading}先到控制台按 E 試升一次，看平台往哪邊歪。`;
  const missing = CRATES.filter((c) => !cratesOnDeck(state).includes(c));
  if (missing.length) return `${reading}貨箱 ${missing.join('、')} 要放回平台上，四個都要送上去。`;
  if (diff <= 1) return `${reading}兩側差 1 以內了。到控制台按 E 試升。`;
  // 失敗兩次以上：直接建議下一步
  if (state.fails >= 2) {
    const plan = solve(state);
    if (plan) {
      const ids = [...CRATES, 'W1', 'W2'];
      const cur = (id) => sideOf(PLACES.find((p) => state.at[p] === id) ?? '') ?? null;
      // 只建議現在做得到的一步：目標那一側還有空格（或放回推車）。
      // 例如要左右交換時，左側已經滿了，就先建議把左側的移出去。
      const todo = ids.filter((x) => plan.assign[x] !== cur(x));
      const id = todo.find((x) => !plan.assign[x] || freeSlots(state, plan.assign[x])) ?? todo[0];
      if (id) {
        const to = plan.assign[id];
        return `${reading}試試把${itemName(state, id)}${to ? `移到${SIDE_NAME[to]}` : '放回配重推車'}。`;
      }
    }
  }
  const heavy = left > right ? '左側' : '右側';
  return `${reading}${heavy}比較重。把${heavy}的貨箱移到另一側，差奇數時用配重推車上的配重塊補。拿起貨箱時看負載表掉多少，就知道它多重。`;
}

export function objective(state, { nearMachine }) {
  if (state.done || state.lifted) return { title: '平台上升中', hint: '貨物正在送上樓。' };
  if (nearMachine || state.touched) return { title: '讓平台兩側平衡', hint: repairHint(state) };
  return { title: '查看會傾斜的升降機', hint: '委託單：平台一試升就往一側傾斜。控制台在平台右邊。' };
}
