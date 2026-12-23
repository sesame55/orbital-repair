// 關卡 2-3 分揀機械臂：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 分揀機械臂把貨箱放錯籃子。三顆馬達（M1 底座旋轉、M2 肩、M3 肘）裡有一顆的接頭接反了：
// 那顆馬達往反方向轉，一直跟煞車頂著，運轉後特別燙。用熱像儀看溫度找出它，
// 到它的接線盒打開護蓋、把接頭反過來插、蓋回護蓋。接線都對了，校準盤的零點讀數才會穩定，
// 再把零點轉回 0°，三個貨箱才會各自放進對的籃子。

export const MOTORS = [1, 2, 3];
export const MOTOR_NAME = { 1: 'M1 底座馬達', 2: 'M2 肩馬達', 3: 'M3 肘馬達' };
export const JUNCTIONS = { j1: 1, j2: 2, j3: 3 };
export const ZERO_STEP = 25; // 校準盤每轉一格幾度
export const ZERO_LIMIT = 3; // 最多偏 ±3 格
export const TEMP = { room: 28, normal: 38, hot: 74, warn: 60 };

/** 由 random 產生一題：一顆馬達接反，零點偏 ±1 或 ±2 格。 */
function makePuzzle(random) {
  const motor = 1 + Math.floor(random() * 3);
  const zero = [-2, -1, 1, 2][Math.floor(random() * 4)];
  return { reversed: motor, zero };
}

/** puzzle：{ reversed: 1–3, zero: 格數 } 指定題目（測試用）；不給就用 random 產生。 */
export function createState({ puzzle, random = Math.random } = {}) {
  const p = puzzle ?? makePuzzle(random);
  return {
    rev: Object.fromEntries(MOTORS.map((m) => [m, m === p.reversed])), // 接頭接反
    open: Object.fromEntries(MOTORS.map((m) => [m, false])), // 接線盒護蓋打開
    zero: p.zero, // 零點偏幾格
    heat: Object.fromEntries(MOTORS.map((m) => [m, TEMP.room])), // 上次運轉後各馬達的溫度
    thermal: null, // 熱像儀讀數（上次量的時候的 heat）
    flipsSinceRun: 0, // 上次運轉後反插過幾次接頭
    runs: 0,
    fails: 0,
    running: false,
    lastRun: null, // { result: 'reversed'／'offset'／'ok', motor, zero }
    touched: false,
    delivered: false,
    done: false,
    log: ['委託單（調度機 藍-01）：分揀機械臂老是把貨箱放錯籃子。'],
  };
}

export const wiringOk = (state) => MOTORS.every((m) => !state.rev[m]);
export const anyOpen = (state) => MOTORS.some((m) => state.open[m]);
/** 校準盤讀數：接線不對時亂跳（null）。 */
export const zeroReading = (state) => (wiringOk(state) ? state.zero * ZERO_STEP : null);
export const zeroText = (deg) => (deg === null ? '亂跳' : `${deg > 0 ? '+' : ''}${deg}°`);

/**
 * 機器人站在某個定點按 E 或 Q 時會做什麼。
 * 回傳 { kind, label, ok }；ok 為 false 時只顯示原因。沒有可做的事回傳 null。
 */
export function actionAt(state, spot, key = 'e') {
  if (state.delivered || state.done) return null;
  const busy = (kind, label) => ({ kind, label: state.running ? '等機械臂停下' : label, ok: !state.running });
  if (spot === 'console') {
    if (key !== 'e') return null;
    if (state.running) return { kind: 'run', label: '機械臂運轉中', ok: false };
    const open = MOTORS.find((m) => state.open[m]);
    if (open) return { kind: 'run', label: `M${open} 接線盒護蓋還開著`, ok: false };
    return { kind: 'run', label: '試運轉分揀', ok: true };
  }
  if (spot === 'thermal') {
    if (key !== 'q') return null;
    return busy('thermal', '用熱像儀看馬達溫度');
  }
  if (JUNCTIONS[spot]) {
    const m = JUNCTIONS[spot];
    if (key === 'e') return busy(state.open[m] ? 'close' : 'open', `${state.open[m] ? '蓋回' : '打開'} M${m} 接線盒護蓋`);
    if (!state.open[m]) return { kind: 'flip', label: `先按 E 打開 M${m} 接線盒護蓋`, ok: false };
    return busy('flip', `把 M${m} 的接頭反過來插`);
  }
  if (spot === 'zero') {
    const dir = key === 'e' ? 1 : -1;
    if (!wiringOk(state)) return { kind: 'zero', label: '零點讀數亂跳，馬達方向不對', ok: false };
    if (Math.abs(state.zero + dir) > ZERO_LIMIT) return { kind: 'zero', label: '校準盤轉到底了', ok: false };
    return busy('zero', `校準盤${dir > 0 ? '順' : '逆'}轉 ${ZERO_STEP}°`);
  }
  return null;
}

export function setCover(state, spot, open) {
  const a = actionAt(state, spot, 'e');
  if (!a?.ok || a.kind !== (open ? 'open' : 'close')) return false;
  const m = JUNCTIONS[spot];
  state.open[m] = open;
  state.touched = true;
  state.log.push(`${open ? '打開' : '蓋回'} M${m} 接線盒護蓋。`);
  return true;
}

export function flip(state, spot) {
  const a = actionAt(state, spot, 'q');
  if (!a?.ok || a.kind !== 'flip') return false;
  const m = JUNCTIONS[spot];
  state.rev[m] = !state.rev[m];
  state.flipsSinceRun++;
  state.touched = true;
  state.log.push(`M${m} 的接頭反過來插了。`);
  return true;
}

export function measureHeat(state) {
  const a = actionAt(state, 'thermal', 'q');
  if (!a?.ok) return null;
  state.thermal = { ...state.heat };
  state.touched = true;
  state.log.push(`熱像儀：${MOTORS.map((m) => `M${m} ${state.thermal[m]}°C`).join('、')}。`);
  return state.thermal;
}

export function turnZero(state, dir) {
  const a = actionAt(state, 'zero', dir > 0 ? 'e' : 'q');
  if (!a?.ok) return false;
  state.zero += dir;
  state.touched = true;
  state.log.push(`校準盤${dir > 0 ? '順' : '逆'}轉 ${ZERO_STEP}°，零點 ${zeroText(zeroReading(state))}。`);
  return true;
}

/**
 * 試運轉：三個貨箱依序分揀。有馬達接反 → 那顆的動作反了、運轉後很燙；
 * 接線都對但零點偏 → 每一箱都偏同一個角度；都對 → 三箱都放進對的籃子。
 */
export function testRun(state) {
  const a = actionAt(state, 'console', 'e');
  if (!a?.ok) return null;
  state.runs++;
  state.touched = true;
  state.running = true;
  state.flipsSinceRun = 0;
  state.thermal = null;
  for (const m of MOTORS) state.heat[m] = state.rev[m] ? TEMP.hot : TEMP.normal;
  const motor = MOTORS.find((m) => state.rev[m]) ?? null;
  let r;
  if (motor) r = { result: 'reversed', motor, zero: state.zero };
  else if (state.zero) r = { result: 'offset', motor: null, zero: state.zero };
  else r = { result: 'ok', motor: null, zero: 0 };
  state.lastRun = r;
  if (r.result === 'ok') state.delivered = true;
  else state.fails++;
  state.log.push({
    reversed: {
      1: '試運轉：機械臂往反方向轉，貨箱掉在前面地上。',
      2: '試運轉：機械臂抬不起來，貨箱掉在底座旁邊。',
      3: '試運轉：前臂往反方向折，貨箱甩到籃子旁邊。',
    }[motor],
    offset: `試運轉：每一箱都偏了同一個角度，沒放進對的籃子。`,
    ok: '試運轉：三個貨箱都放進對的籃子。',
  }[r.result]);
  return r;
}

/** 試運轉演出結束。 */
export function stop(state) {
  state.running = false;
}

/** 分揀演出結束：完成。 */
export function complete(state) {
  if (!state.delivered || state.done) return false;
  state.running = false;
  state.done = true;
  state.log.push('完成：分揀機械臂恢復運作。');
  return true;
}

/** 維修提示：依目前進度，告訴玩家下一步。 */
export function repairHint(state) {
  if (state.delivered) return '貨箱都分好了。';
  if (state.running) return '機械臂分揀中，看貨箱放到哪裡。';
  if (!state.runs) return '先到控制台按 E 試運轉，看機械臂把貨箱放到哪。';
  const open = MOTORS.filter((m) => state.open[m]);
  if (open.length) return `M${open.join('、M')} 接線盒開著：按 Q 把接頭反插，改好後按 E 蓋回護蓋。護蓋沒蓋好控制台不會運轉。`;
  const r = state.lastRun;
  if (state.flipsSinceRun) return '接頭改過了，到控制台再試運轉一次，再用熱像儀看溫度有沒有降下來。';
  if (r.result === 'reversed') {
    if (!state.thermal) return '動作不對勁。站到機械臂前按 Q，用熱像儀看三顆馬達的溫度。';
    const hot = MOTORS.filter((m) => state.thermal[m] >= TEMP.warn);
    const list = hot.map((m) => `M${m} ${state.thermal[m]}°C`).join('、');
    return `${list} 特別燙：接頭接反的馬達會往反方向轉，一直跟煞車頂著發熱。到它的接線盒按 E 打開護蓋，按 Q 把接頭反過來插，再按 E 蓋回。`;
  }
  const z = zeroReading(state);
  if (z === 0) return '零點 0°。到控制台按 E 試運轉。';
  return `馬達溫度都正常了，但每一箱都偏同一個角度：感測器零點跑掉了。到校準盤看零點（現在 ${zeroText(z)}），按 E 順轉、Q 逆轉，每格 ${ZERO_STEP}°，調到 0°。`;
}

export function objective(state, { nearMachine }) {
  if (state.done || state.delivered) return { title: '分揀中', hint: '機械臂把貨箱放進對的籃子。' };
  if (nearMachine || state.touched) return { title: '讓機械臂放對籃子', hint: repairHint(state) };
  return { title: '查看放錯籃子的機械臂', hint: '委託單：機械臂老是把貨箱放錯籃子。控制台在機械臂右前方。' };
}
