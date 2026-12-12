// 關卡 1-1 雙線圈控制箱：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 玩家操控機器人親手維修：走到定點按 E，抽出、插入、拿起、放下線圈，
// 或在測試台送電測試、啟動平台。機器人一次只能拿一枚線圈，
// 所以要對調左右線圈時，得先把其中一枚暫放到推車空格。

export const SIDES = ['left', 'right'];
export const SIDE_NAME = { left: '左', right: '右' };
/** 線圈可以放的位置：控制箱左右插槽、推車左右格。 */
export const PLACES = ['left', 'right', 'cartL', 'cartR'];
export const PLACE_NAME = { left: '左插槽', right: '右插槽', cartL: '推車左格', cartR: '推車右格' };
const isSlot = (place) => SIDES.includes(place);
/** 備品線圈。找出哪一枚線圈壞了之前，不能從推車上拿它（教學重點是先診斷再換零件）。 */
export const SPARE = 'S';

export function createState() {
  return {
    // 每個位置放著哪一枚線圈（null 表示空著）。A 正常、B 損壞，備品 S 在推車左格。
    at: { left: 'A', right: 'B', cartL: 'S', cartR: null },
    hand: null,
    coils: { A: { ok: true }, B: { ok: false }, S: { ok: true } },
    // 狀態燈：ok／fail／unknown。開場的失敗啟動會先點亮右側琥珀燈。
    lamps: { left: 'ok', right: 'fail' },
    tests: [],
    lastTest: null,
    lastAction: null,
    touched: false,
    diagnosed: false,
    ready: false,
    powered: false,
    bridge: 0,
    done: false,
    log: ['啟動紀錄：平台升起時向右偏斜，保護裝置停機。右通道異常。'],
  };
}

const slotsOf = (state) => ({ left: state.at.left, right: state.at.right });
const config = (slots) => `${slots.left}|${slots.right}`;
const bothFilled = (state) => SIDES.every((side) => state.at[side]);

/** 在左右兩側都測到失效的線圈，代表故障跟著線圈移動。沒有就回傳 null。 */
export function faultyCoil(tests) {
  const failedOn = {};
  for (const t of tests) {
    for (const side of t.fail) (failedOn[t.slots[side]] ??= new Set()).add(side);
  }
  return Object.keys(failedOn).find((id) => failedOn[id].size === 2) ?? null;
}

/**
 * 機器人站在某個定點時，按 E 會做什麼。
 * 回傳 { kind, label, ok }；ok 為 false 時只顯示原因、不能執行。沒有可做的事回傳 null。
 */
export function actionAt(state, spot) {
  if (state.powered || state.done) return null;
  if (spot === 'console') {
    if (state.hand) return { kind: 'test', label: `先放下手上的線圈 ${state.hand}`, ok: false };
    if (state.ready) return { kind: 'activate', label: '啟動磁浮平台', ok: true };
    if (!bothFilled(state)) return { kind: 'test', label: '兩側都插上線圈才能測試', ok: false };
    return { kind: 'test', label: '送電測試', ok: true };
  }
  if (!PLACES.includes(spot)) return null;
  const here = state.at[spot];
  const name = PLACE_NAME[spot];
  if (!state.hand) {
    if (!here) return { kind: 'take', label: `${name}是空的`, ok: false };
    if (here === SPARE && !isSlot(spot) && !state.diagnosed) {
      return { kind: 'take', label: `備品 ${SPARE}：先找出哪一枚線圈壞了才能用`, ok: false };
    }
    return { kind: 'take', label: `${isSlot(spot) ? '抽出' : '拿起'}線圈 ${here}（${name}）`, ok: true };
  }
  if (here) return { kind: 'put', label: `${name}已經有線圈 ${here}`, ok: false };
  return { kind: 'put', label: `${isSlot(spot) ? '插入' : '放下'}線圈 ${state.hand}（${name}）`, ok: true };
}

/** 從某個位置拿起線圈。成功回傳線圈編號。 */
export function take(state, place) {
  const a = actionAt(state, place);
  if (!a?.ok || a.kind !== 'take') return null;
  const id = state.at[place];
  state.at[place] = null;
  state.hand = id;
  state.touched = true;
  if (isSlot(place)) {
    invalidate(state);
    state.log.push(`抽出：${PLACE_NAME[place]}的線圈 ${id}`);
  }
  state.lastAction = 'take';
  return id;
}

/** 把手上的線圈放到某個位置。成功回傳線圈編號。 */
export function put(state, place) {
  const a = actionAt(state, place);
  if (!a?.ok || a.kind !== 'put') return null;
  const id = state.hand;
  state.at[place] = id;
  state.hand = null;
  if (isSlot(place)) {
    invalidate(state);
    state.log.push(`插入：線圈 ${id} 插進${PLACE_NAME[place]}`);
  }
  state.lastAction = 'put';
  return id;
}

export function test(state) {
  const a = actionAt(state, 'console');
  if (!a?.ok || a.kind !== 'test') return false;
  const slots = slotsOf(state);
  const result = {};
  for (const side of SIDES) result[side] = state.coils[slots[side]].ok;
  const fail = SIDES.filter((side) => !result[side]);
  state.lastTest = { result, fail, config: config(slots) };
  state.tests.push({ slots, fail });
  for (const side of SIDES) state.lamps[side] = result[side] ? 'ok' : 'fail';
  state.ready = fail.length === 0;
  if (!state.ready && faultyCoil(state.tests)) state.diagnosed = true;
  state.touched = true;
  state.lastAction = 'test';
  const parts = SIDES.map((side) => `${SIDE_NAME[side]} ${result[side] ? '正常' : '失效'}（線圈 ${slots[side]}）`);
  state.log.push(`送電測試：${parts.join('／')}`);
  return true;
}

export function activate(state) {
  if (!state.ready || state.powered) return false;
  state.powered = true;
  state.log.push('啟動：磁浮平台上線，升至月台高度。');
  return true;
}

/** 平台升到位、與地面齊平之後才可以通行。 */
export function bridgePassable(state) {
  return state.powered && state.bridge >= 1;
}

export function complete(state) {
  if (!bridgePassable(state) || state.done) return false;
  state.done = true;
  state.log.push('完成：對岸艙門開啟，磁浮線恢復通車。');
  return true;
}

function invalidate(state) {
  state.lastTest = null;
  state.ready = false;
  for (const side of SIDES) state.lamps[side] = 'unknown';
}

/** 線圈現在在哪裡（給滑鼠指向的提示用）。 */
export function whereIs(state, id) {
  if (state.hand === id) return '機器人手上';
  const place = PLACES.find((p) => state.at[p] === id);
  return place ? PLACE_NAME[place] : '';
}

/** 維修提示。 */
export function repairHint(state) {
  if (state.powered) return '平台已啟動。穿過平台到對岸艙門。';
  if (state.ready) return '左右兩側都正常。到測試台按 E 啟動磁浮平台。';
  const bad = state.diagnosed ? faultyCoil(state.tests) : null;
  if (state.hand) {
    if (state.hand === bad) return `手上是壞掉的線圈 ${bad}。先放到推車空格，再把備品插進空的插槽。`;
    const empty = SIDES.find((side) => !state.at[side]);
    return empty
      ? `手上拿著線圈 ${state.hand}。可以插進${PLACE_NAME[empty]}，或先放到推車空格。`
      : `手上拿著線圈 ${state.hand}。兩個插槽都滿了，先放到推車空格。`;
  }
  const empty = SIDES.find((side) => !state.at[side]);
  if (empty) return `${PLACE_NAME[empty]}空著。插回一枚線圈，兩側都有線圈才能測試。`;
  const t = state.lastTest;
  if (!t) {
    if (state.tests.length) return '線圈的位置變了。到測試台再送電測一次。';
    return '到控制箱右邊的測試台按 E，先送電測一次，看是哪一側失效。';
  }
  const side = SIDE_NAME[t.fail[0]];
  const coil = state.at[t.fail[0]];
  if (bad) {
    return `線圈 ${bad} 在左右兩側都失效：故障跟著線圈移動，是這枚線圈壞了。拆下它，換上推車上的備品。`;
  }
  const prev = state.tests.at(-2);
  if (prev && config(prev.slots) === t.config) {
    return `結果和上次一樣，${side}側失效。同樣的配置再測也分不出來，把左右線圈對調再測。`;
  }
  return `測得${side}側失效（線圈 ${coil}）。可能是線圈壞了，也可能是插槽壞了。把左右線圈對調再測：一次只能拿一枚，可以先放到推車空格。`;
}

/** 畫面下方的目標與提示。 */
export function objective(state, { nearBox, nearExit }) {
  if (state.done) return { title: '月台已恢復通車', hint: '首班補給車正在進站。' };
  if (state.powered && state.bridge < 1) return { title: '平台升起中', hint: '等平台與月台齊平再通過。' };
  if (state.powered) {
    return nearExit
      ? { title: '按 E 打開對岸艙門', hint: '' }
      : { title: '穿過磁浮平台，到達對岸艙門', hint: '平台已經到位，可以通行。' };
  }
  if (nearBox || state.touched) return { title: '修好雙線圈控制箱', hint: repairHint(state) };
  return {
    title: '前往有琥珀燈的控制箱',
    hint: '平台試著升起，卻向右偏斜後停機，維修溝過不去。',
  };
}
