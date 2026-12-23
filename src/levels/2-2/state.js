// 關卡 2-2 輸送帶：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 貨運層的輸送帶一開就出問題：貨箱走到一半打滑、或往一邊偏卡在側欄上。
// 皮帶右端的從動輪前後各有一支調整螺絲：推出（E）讓那一端往外、收回（Q）往內。
// 兩支一起轉只改鬆緊；只轉一支，鬆緊和兩輪平行都會變。
//   張力 = 50 + 4 ×（前 + 後）N，標準 45–55 N；
//   對位 = 3 ×（前 − 後）mm，要 0 mm。
// 用張力計（皮帶前 Q）和對位尺（驅動輪那端 Q）量，兩項都對了試運轉才送得到。
// 儀器量過一次就夾在原位，之後轉螺絲時讀數即時更新，不用來回走。

export const SCREWS = { adjF: 'F', adjB: 'B' };
export const SCREW_NAME = { F: '前側調整螺絲', B: '後側調整螺絲' };
export const LIMIT = 5; // 螺絲最多推出／收回 5 圈
export const TENSION = { base: 50, perTurn: 4, min: 45, max: 55 };
export const ALIGN_PER_TURN = 3; // mm

export const tensionOf = (state) => TENSION.base + TENSION.perTurn * (state.screw.F + state.screw.B);
export const skewOf = (state) => state.screw.F - state.screw.B;
export const tensionOk = (n) => n >= TENSION.min && n <= TENSION.max;

/** 對位尺讀數的文字：正值是前側超前（前端離驅動輪比較遠）。 */
export function alignText(mm) {
  if (mm === 0) return '平行 0 mm';
  return `${mm > 0 ? '前側' : '後側'}超前 ${Math.abs(mm)} mm`;
}

/** 這支螺絲從開始到現在轉了幾圈的文字（推出為正）。 */
export function turnedText(state, s) {
  const d = state.screw[s] - state.start[s];
  return d > 0 ? `已推出 ${d} 圈` : d < 0 ? `已收回 ${-d} 圈` : '還沒轉';
}

/** 由 random 產生一題：鬆緊不對（差至少 2 圈），兩輪也不平行。 */
function makePuzzle(random) {
  for (let tries = 0; tries < 500; tries++) {
    const F = Math.floor(random() * 9) - 4;
    const B = Math.floor(random() * 9) - 4;
    if (Math.abs(F + B) >= 2 && F !== B) return { F, B };
  }
  return { F: -3, B: 1 };
}

/** puzzle：{ F, B } 指定兩支螺絲一開始的位置（測試用）；不給就用 random 產生。 */
export function createState({ puzzle, random = Math.random } = {}) {
  const p = puzzle ?? makePuzzle(random);
  return {
    screw: { F: p.F, B: p.B },
    start: { F: p.F, B: p.B }, // 開局的位置：畫面只顯示「從開始轉了幾圈」，不透露正確位置
    tension: null, // 張力計讀數（N）；量過一次之後即時更新
    align: null, // 對位尺讀數（mm）；量過一次之後即時更新
    runs: 0,
    fails: 0,
    running: false, // 試運轉中（演出結束由控制器呼叫 stop）
    lastRun: null, // { result: 'slip'／'overload'／'drift'／'ok', side }
    touched: false,
    delivered: false,
    done: false,
    log: ['委託單（搬運機 紫-08）：貨運層輸送帶的貨箱老是送不到另一端。'],
  };
}

/**
 * 機器人站在某個定點按 E 或 Q 時會做什麼。
 * 回傳 { kind, label, ok }；ok 為 false 時只顯示原因。沒有可做的事回傳 null。
 */
export function actionAt(state, spot, key = 'e') {
  if (state.delivered || state.done) return null;
  const wait = (kind, label) => ({ kind, label: state.running ? '等輸送帶停下' : label, ok: !state.running });
  if (spot === 'console') {
    if (key !== 'e') return null;
    return { kind: 'run', label: state.running ? '輸送帶運轉中' : '試運轉輸送帶', ok: !state.running };
  }
  if (SCREWS[spot]) {
    const s = SCREWS[spot];
    const dir = key === 'e' ? 1 : -1;
    const verb = dir > 0 ? '推出' : '收回';
    if (Math.abs(state.screw[s] + dir) > LIMIT) return { kind: 'turn', label: `${SCREW_NAME[s]}已經${dir > 0 ? '推到底' : '收到底'}`, ok: false };
    return wait('turn', `${verb}${SCREW_NAME[s]}一圈（${turnedText(state, s)}）`);
  }
  if (key !== 'q') return null;
  if (spot === 'belt') return wait('tension', '用張力計量皮帶鬆緊');
  if (spot === 'ruler') return wait('align', '用對位尺量兩輪平行');
  return null;
}

/** 轉一圈調整螺絲：dir = 1 推出、-1 收回。已經夾上的儀器讀數跟著更新。 */
export function turn(state, spot, dir) {
  const a = actionAt(state, spot, dir > 0 ? 'e' : 'q');
  if (!a?.ok || a.kind !== 'turn') return false;
  const s = SCREWS[spot];
  state.screw[s] += dir;
  if (state.tension !== null) state.tension = tensionOf(state);
  if (state.align !== null) state.align = ALIGN_PER_TURN * skewOf(state);
  state.touched = true;
  const read = [
    state.tension !== null ? `張力 ${state.tension} N` : null,
    state.align !== null ? `對位 ${alignText(state.align)}` : null,
  ].filter(Boolean);
  state.log.push(`${SCREW_NAME[s]}${dir > 0 ? '推出' : '收回'}一圈（從開始算${turnedText(state, s)}）。${read.length ? `${read.join('、')}。` : ''}`);
  return true;
}

export function measureTension(state) {
  const a = actionAt(state, 'belt', 'q');
  if (!a?.ok) return null;
  state.tension = tensionOf(state);
  state.touched = true;
  const word = state.tension < TENSION.min ? '太鬆' : state.tension > TENSION.max ? '太緊' : '正常';
  state.log.push(`張力計：${state.tension} N（${word}，標準 ${TENSION.min}–${TENSION.max} N）。`);
  return state.tension;
}

export function measureAlign(state) {
  const a = actionAt(state, 'ruler', 'q');
  if (!a?.ok) return null;
  state.align = ALIGN_PER_TURN * skewOf(state);
  state.touched = true;
  state.log.push(`對位尺：${alignText(state.align)}。`);
  return state.align;
}

/**
 * 試運轉：太鬆打滑、太緊過載、不平行就偏一邊卡住；都對了貨箱送到另一端。
 * side：偏移的方向，'B' 往後、'F' 往前（前側超前時貨箱往後偏）。
 */
export function testRun(state) {
  const a = actionAt(state, 'console', 'e');
  if (!a?.ok) return null;
  state.runs++;
  state.touched = true;
  state.running = true;
  const t = tensionOf(state);
  const skew = skewOf(state);
  let r;
  if (t < TENSION.min) r = { result: 'slip', side: null };
  else if (t > TENSION.max) r = { result: 'overload', side: null };
  else if (skew) r = { result: 'drift', side: skew > 0 ? 'B' : 'F' };
  else r = { result: 'ok', side: null };
  state.lastRun = r;
  if (r.result === 'ok') state.delivered = true;
  else state.fails++;
  state.log.push({
    slip: '試運轉：皮帶太鬆，驅動輪空轉打滑，貨箱停在半路。',
    overload: '試運轉：皮帶太緊，馬達過載跳停。',
    drift: `試運轉：貨箱一路往${r.side === 'B' ? '後' : '前'}偏，卡在側欄上。`,
    ok: '試運轉：貨箱筆直地送到另一端。',
  }[r.result]);
  return r;
}

/** 試運轉演出結束。 */
export function stop(state) {
  state.running = false;
}

/** 運送演出結束：完成。 */
export function complete(state) {
  if (!state.delivered || state.done) return false;
  state.running = false;
  state.done = true;
  state.log.push('完成：輸送帶恢復運作。');
  return true;
}

const turnsText = (s, n) => (n > 0 ? `${SCREW_NAME[s]}推出 ${n} 圈（E）` : n < 0 ? `${SCREW_NAME[s]}收回 ${-n} 圈（Q）` : `${SCREW_NAME[s]}不用動`);
const RUN_NOTE = {
  slip: '上次試運轉打滑：皮帶太鬆。',
  overload: '上次試運轉過載：皮帶太緊。',
  drift: '上次試運轉貨箱偏到一邊：兩個輪子不平行。',
};

/** 維修提示：依目前進度，告訴玩家下一步。 */
export function repairHint(state) {
  if (state.delivered) return '貨箱正在送往另一端。';
  if (state.running) return '試運轉中，看貨箱怎麼走。';
  if (!state.runs) return '先到控制台按 E 試運轉一次，看貨箱怎麼走。';
  const note = state.lastRun && RUN_NOTE[state.lastRun.result] ? RUN_NOTE[state.lastRun.result] : '';
  const rule = '兩支同方向轉只改鬆緊（每圈 4 N）；一支推出、一支收回同樣圈數只改對位（每對 6 mm），鬆緊不變。';
  if (state.tension === null) {
    return `${note}站到皮帶前按 Q，用張力計量鬆緊（標準 ${TENSION.min}–${TENSION.max} N）。量過之後讀數會一直顯示。`;
  }
  if (state.align === null) return `${note}張力 ${state.tension} N。到驅動輪那一端按 Q，用對位尺量兩輪平不平行。量過之後讀數會一直顯示。`;
  const tOk = tensionOk(state.tension);
  if (tOk && state.align === 0) return `張力 ${state.tension} N、兩輪平行。到控制台按 E 試運轉。`;
  // 兩個讀數都有了：由讀數算出兩支各要轉幾圈（前 + 後 = 張力差 ÷ 4，前 − 後 = 對位 ÷ 3）
  const sum = (state.tension - TENSION.base) / TENSION.perTurn;
  const diff = state.align / ALIGN_PER_TURN;
  const F = (sum + diff) / 2, B = (sum - diff) / 2;
  const word = state.tension < TENSION.min ? '太鬆' : state.tension > TENSION.max ? '太緊' : '正常';
  return `張力 ${state.tension} N（${word}）、對位 ${alignText(state.align)}。照讀數算：${turnsText('F', -F)}、${turnsText('B', -B)}。${rule}`;
}

export function objective(state, { nearMachine }) {
  if (state.done || state.delivered) return { title: '貨箱運送中', hint: '輸送帶把貨箱送到另一端。' };
  if (nearMachine || state.touched) return { title: '調好輸送帶的鬆緊和對位', hint: repairHint(state) };
  return { title: '查看出問題的輸送帶', hint: '委託單：貨箱老是送不到另一端。控制台在輸送帶右前方。' };
}
