// 關卡 1-1 雙線圈控制箱：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM，探索畫面和維修畫面都讀同一份狀態。

export const SIDES = ['left', 'right'];
export const SIDE_NAME = { left: '左', right: '右' };

export function createState() {
  return {
    // 哪一枚線圈插在哪一側。A 正常、B 損壞，對應原型裡「右側線圈故障」。
    slots: { left: 'A', right: 'B' },
    coils: { A: { ok: true }, B: { ok: false } },
    spares: ['S'],
    removed: [],
    // 狀態燈：ok／fail／unknown。開場的失敗啟動會先點亮右側琥珀燈。
    lamps: { left: 'ok', right: 'fail' },
    tests: [],
    lastTest: null,
    lastAction: null,
    diagnosed: false,
    ready: false,
    powered: false,
    bridge: 0,
    done: false,
    log: ['啟動紀錄：平台升起時向右偏斜，保護裝置停機。右通道異常。'],
  };
}

function config(state) {
  return `${state.slots.left}|${state.slots.right}`;
}

function failingSides(result) {
  return SIDES.filter((side) => !result[side]);
}

/** 同一枚線圈在左右兩側都測到失效，代表故障跟著線圈移動。 */
function faultFollowsCoil(tests) {
  const failedOn = {};
  for (const t of tests) {
    for (const side of t.fail) (failedOn[t.slots[side]] ??= new Set()).add(side);
  }
  return Object.values(failedOn).some((sides) => sides.size === 2);
}

export function test(state) {
  if (state.powered) return false;
  const result = {};
  for (const side of SIDES) result[side] = state.coils[state.slots[side]].ok;
  const fail = failingSides(result);
  state.lastTest = { result, fail, config: config(state) };
  state.tests.push({ slots: { ...state.slots }, fail });
  for (const side of SIDES) state.lamps[side] = result[side] ? 'ok' : 'fail';
  state.ready = fail.length === 0;
  if (!state.ready && faultFollowsCoil(state.tests)) state.diagnosed = true;
  state.lastAction = 'test';
  const parts = SIDES.map(
    (side) => `${SIDE_NAME[side]} ${result[side] ? '正常' : '失效'}（線圈 ${state.slots[side]}）`,
  );
  state.log.push(`送電測試：${parts.join('／')}`);
  return true;
}

export function swap(state) {
  if (state.powered) return false;
  state.slots = { left: state.slots.right, right: state.slots.left };
  invalidate(state);
  state.lastAction = 'swap';
  state.log.push(`交換線圈：左 線圈 ${state.slots.left}／右 線圈 ${state.slots.right}`);
  return true;
}

/** 可以換備品的那一側；不能換時回傳 null。 */
export function replaceableSide(state) {
  if (state.powered || !state.diagnosed || !state.lastTest || state.spares.length === 0) return null;
  const side = state.lastTest.fail[0];
  if (!side) return null;
  return state.coils[state.slots[side]].ok ? null : side;
}

export function replace(state) {
  const side = replaceableSide(state);
  if (!side) return null;
  const oldId = state.slots[side];
  const newId = state.spares.shift();
  state.coils[newId] = { ok: true };
  state.removed.push(oldId);
  state.slots[side] = newId;
  invalidate(state);
  state.lastAction = 'replace';
  state.log.push(`更換：${SIDE_NAME[side]}側拆下線圈 ${oldId}，換上備品線圈 ${newId}`);
  return { side, oldId, newId };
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

/** 維修面板上的說明文字。 */
export function repairHint(state) {
  if (state.powered) return '平台已啟動。回到月台，穿過平台到對岸艙門。';
  if (state.ready) return '左右兩側都正常。可以啟動磁浮平台。';
  const t = state.lastTest;
  if (!t) {
    if (state.lastAction === 'replace') return '已換上備品。再送電測一次，確認兩側都正常。';
    if (state.lastAction === 'swap') return '線圈已交換。再送電測一次，看故障有沒有跟著線圈移動。';
    return '先送電測一次，看是哪一側失效。';
  }
  const side = SIDE_NAME[t.fail[0]];
  const coil = state.slots[t.fail[0]];
  if (state.diagnosed) {
    return `線圈 ${coil} 在左右兩側都失效：故障跟著線圈移動，是這枚線圈壞了。換上備品。`;
  }
  const prev = state.tests.at(-2);
  if (prev && `${prev.slots.left}|${prev.slots.right}` === t.config) {
    return `結果和上次一樣，${side}側失效。同樣的配置再測也分不出來，交換左右線圈再測。`;
  }
  return `測得${side}側失效。可能是線圈壞了，也可能是插槽壞了。交換左右線圈後再測一次。`;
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
  if (nearBox) return { title: '按 E 檢查雙線圈控制箱', hint: '右側燈號亮琥珀色。' };
  return {
    title: '前往有琥珀燈的控制箱',
    hint: '平台試著升起，卻向右偏斜後停機，維修溝過不去。',
  };
}
