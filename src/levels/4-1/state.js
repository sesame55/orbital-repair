// 關卡 4-1 雙轉子同步：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 轉軌站的舊轉子（左）和新轉子（右）要接合在一起送電。轉子一圈 12 格刻線，兩個轉子的相位要
// 完全一樣才能接軌；差一格，保護裝置就跳脫（04:12 的事故就是這樣）。
//
// 相位錶（Q）裝在中間的聯軸器上，只有在空載試轉（兩個轉子各自空轉、不接合）時讀得到相位差。
// 要調整相位：先關掉試轉，分離那一側的離合器，用手輪一格一格轉（E 正轉、Q 反轉）。
// 離合器分離時，轉子最多只能從原位轉 ±2 格（再多就卡住），所以差 3、4 格時兩個轉子都要轉。
// 轉好後把離合器接回去、再試轉，相位錶讀到 0 才在接軌桿按 E 接軌。
//
// 老維修機 灰-03 在兩個轉子上留了粉筆記號，但新轉子那一道畫偏了一格：照粉筆對齊，
// 相位錶還是差 1 格。這就是事故的真相。

export const DIVS = 12;
export const RANGE = 2; // 離合器分離時，每個轉子最多能從原位轉幾格
export const ROTORS = ['w', 'e'];
export const ROTOR_NAME = { w: '舊轉子', e: '新轉子' };
export const SPOT_ROTOR = { 'w-clutch': 'w', 'w-wheel': 'w', 'e-clutch': 'e', 'e-wheel': 'e' };

/** 相位差換成 -5 到 +6 格（正的是新轉子超前）。 */
export const wrapDiv = (d) => ((((d + 5) % DIVS) + DIVS) % DIVS) - 5;

/**
 * puzzle：{ diff: 開局相位差（新轉子超前幾格，±3 或 ±4）, chalk: 新轉子粉筆記號偏幾格（±1） }；
 * 不給就用 random 產生。
 */
export function createState({ puzzle, random = Math.random } = {}) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const diff = puzzle?.diff ?? pick([-4, -3, 3, 4]);
  const chalk = puzzle?.chalk ?? pick([-1, 1]);
  return {
    diff0: diff,
    chalk,
    turn: { w: 0, e: 0 }, // 各轉子從原位轉了幾格（正轉為正）
    clutch: { w: true, e: true }, // true 是接合
    trial: false, // 空載試轉
    trials: 0,
    reading: null, // 最近一次相位錶讀數（試轉中量的）
    readings: 0,
    trips: 0, // 接軌失敗（保護跳脫）次數
    chalkNoted: false, // 已經發現粉筆記號畫偏
    coupled: false, // 接軌成功
    touched: false,
    done: false,
    log: ['委託單（調度機 藍-01）：轉軌站的新舊轉子一接合，保護裝置就跳脫。04:12 那晚也是這樣。'],
  };
}

/** 現在的相位差（新轉子超前幾格）。 */
export const phaseDiff = (state) => wrapDiv(state.diff0 + state.turn.e - state.turn.w);
/** 照粉筆記號看起來差幾格（新轉子的記號畫偏了 chalk 格）。 */
export const chalkDiff = (state) => wrapDiv(phaseDiff(state) + state.chalk);

export function diffText(d) {
  if (d === 0) return '0 格，同步';
  return `新轉子${d > 0 ? '超前' : '落後'} ${Math.abs(d)} 格`;
}

/**
 * 機器人站在某個定點、按 E 或 Q 時會做什麼。
 * 回傳 { kind, label, ok }；ok 為 false 時只顯示原因。沒有可做的事回傳 null。
 */
export function actionAt(state, spot, key = 'e') {
  if (state.coupled || state.done) return null;
  const r = SPOT_ROTOR[spot];
  if (spot === 'meter') {
    if (key !== 'q') return null;
    if (!state.trial) return { kind: 'meter', label: '轉子沒在轉，相位錶讀不到：先空載試轉', ok: false };
    return { kind: 'meter', label: '讀相位錶', ok: true };
  }
  if (spot === 'console') {
    if (key !== 'e') return null;
    if (state.trial) return { kind: 'trial', label: '關閉空載試轉', ok: true };
    const loose = ROTORS.find((x) => !state.clutch[x]);
    if (loose) return { kind: 'trial', label: `${ROTOR_NAME[loose]}的離合器分離著，轉不起來：先接合`, ok: false };
    return { kind: 'trial', label: '打開空載試轉', ok: true };
  }
  if (spot === 'lever') {
    if (key !== 'e') return null;
    if (!state.trial) return { kind: 'couple', label: '要在空載試轉中才能接軌', ok: false };
    return { kind: 'couple', label: '拉下接軌桿', ok: true };
  }
  if (spot.endsWith('clutch')) {
    if (key !== 'e') return null;
    if (state.trial) return { kind: 'clutch', label: '試轉中不能動離合器：先關閉試轉', ok: false };
    return { kind: 'clutch', label: `${state.clutch[r] ? '分離' : '接合'}${ROTOR_NAME[r]}的離合器`, ok: true };
  }
  if (spot.endsWith('wheel')) {
    const dir = key === 'q' ? -1 : 1;
    const word = dir > 0 ? '正轉' : '反轉';
    if (state.trial) return { kind: 'turn', label: '試轉中不能轉手輪：先關閉試轉', ok: false };
    if (state.clutch[r]) return { kind: 'turn', label: `${ROTOR_NAME[r]}的離合器接合著，手輪轉不動：先分離`, ok: false };
    if (Math.abs(state.turn[r] + dir) > RANGE) {
      return { kind: 'turn', label: `卡住了：離合器分離時最多從原位轉 ${RANGE} 格`, ok: false };
    }
    return { kind: 'turn', label: `${ROTOR_NAME[r]}${word} 1 格`, ok: true };
  }
  return null;
}

export function toggleClutch(state, spot) {
  const a = actionAt(state, spot, 'e');
  if (!a?.ok) return false;
  const r = SPOT_ROTOR[spot];
  state.clutch[r] = !state.clutch[r];
  state.touched = true;
  state.log.push(`${state.clutch[r] ? '接合' : '分離'}${ROTOR_NAME[r]}的離合器。`);
  return true;
}

export function turn(state, spot, key) {
  const a = actionAt(state, spot, key);
  if (!a?.ok) return false;
  const r = SPOT_ROTOR[spot];
  const dir = key === 'q' ? -1 : 1;
  state.turn[r] += dir;
  state.reading = null;
  state.touched = true;
  state.log.push(`${ROTOR_NAME[r]}${dir > 0 ? '正轉' : '反轉'} 1 格（離原位 ${state.turn[r] > 0 ? '+' : ''}${state.turn[r]}）。`);
  return true;
}

export function toggleTrial(state) {
  const a = actionAt(state, 'console', 'e');
  if (!a?.ok) return false;
  state.trial = !state.trial;
  state.touched = true;
  if (state.trial) state.trials++;
  else state.reading = null;
  state.log.push(state.trial ? '空載試轉：兩個轉子各自空轉，還沒接合。' : '空載試轉：關閉。');
  return true;
}

export function readMeter(state) {
  const a = actionAt(state, 'meter', 'q');
  if (!a?.ok) return null;
  const d = phaseDiff(state);
  state.reading = d;
  state.readings++;
  state.touched = true;
  state.log.push(`相位錶：${diffText(d)}。`);
  if (d !== 0 && chalkDiff(state) === 0 && !state.chalkNoted) {
    state.chalkNoted = true;
    state.log.push(`粉筆記號明明對齊了，相位錶還差 ${Math.abs(d)} 格：新轉子上的粉筆記號畫偏了一格。`);
  }
  return d;
}

/** 接軌：相位差 0 才成功，不然保護跳脫、試轉停下來。 */
export function couple(state) {
  const a = actionAt(state, 'lever', 'e');
  if (!a?.ok) return null;
  const d = phaseDiff(state);
  state.touched = true;
  if (d === 0) {
    state.coupled = true;
    state.log.push('接軌：聯軸器咬合，兩個轉子一起轉，電送出去了。');
    return true;
  }
  state.trips++;
  state.trial = false;
  state.reading = null;
  state.log.push(`接軌：相位差 ${Math.abs(d)} 格，保護裝置跳脫，轉子停下來。`);
  return false;
}

export function complete(state) {
  if (!state.coupled || state.done) return false;
  state.done = true;
  state.log.push(`調度紀錄 04:12：新舊轉子接合時相位差了一格（新轉子的粉筆記號畫偏了），保護跳脫，電力一段段斷掉。`);
  return true;
}

/**
 * 兩個轉子各要再轉幾格才同步：在 ±2 的範圍內找轉動最少的組合（同樣少就先轉新轉子）。
 * 新轉子正轉、舊轉子反轉都會讓相位差變大。
 */
export function turnPlan(state) {
  let best = null;
  for (let e = -RANGE; e <= RANGE; e++) for (let w = -RANGE; w <= RANGE; w++) {
    if (wrapDiv(state.diff0 + e - w) !== 0) continue;
    const plan = { e: e - state.turn.e, w: w - state.turn.w };
    const cost = Math.abs(plan.e) + Math.abs(plan.w);
    if (!best || cost < best.cost) best = { ...plan, cost };
  }
  return { e: best.e, w: best.w };
}

/** 維修提示：依目前進度，告訴玩家下一步。 */
export function repairHint(state) {
  if (state.done || state.coupled) return '轉子同步了。';
  const d = phaseDiff(state);
  if (!state.trials) return '先到左前方的控制台按 E 打開空載試轉，讓兩個轉子空轉。';
  if (state.trial && state.reading == null) return '到中間聯軸器的相位錶前按 Q，讀兩個轉子差幾格。';
  if (state.trial && d === 0) return '相位差 0。到右前方的接軌桿按 E 接軌。';
  if (state.readings === 0) return '回控制台打開空載試轉，再到相位錶前按 Q 讀相位差。';
  // 已經知道相位差：照計畫轉
  const plan = turnPlan(state);
  const chalk = state.chalkNoted ? '粉筆記號不可靠，以相位錶為準。' : '';
  if (d === 0) {
    const loose = ROTORS.find((x) => !state.clutch[x]);
    if (loose) return `相位差應該是 0 了。把${ROTOR_NAME[loose]}的離合器接合回去，再試轉、讀相位錶確認。`;
    return '相位差應該是 0 了。回控制台打開空載試轉，讀相位錶確認後接軌。';
  }
  const lead = `${chalk}相位差：${diffText(d)}（新轉子正轉、舊轉子反轉會讓它變大）。`;
  if (state.trial) return `${lead}回控制台關閉試轉，再分離離合器轉手輪。`;
  const which = plan.e ? 'e' : 'w';
  const n = plan[which];
  // 另一個轉子不用轉，離合器分離著就先接回去（不影響，但提醒一次）
  if (state.clutch[which]) return `${lead}分離${ROTOR_NAME[which]}的離合器（${which === 'e' ? '右' : '左'}邊的離合器前按 E）。`;
  return `${lead}在${ROTOR_NAME[which]}的手輪前按 ${n > 0 ? 'E 正轉' : 'Q 反轉'}，還要 ${Math.abs(n)} 格。`;
}

export function objective(state, { nearMachine }) {
  if (state.done || state.coupled) return { title: '轉子同步了', hint: '新舊轉子接合，轉軌站恢復供電。' };
  if (nearMachine || state.touched) return { title: '讓新舊轉子同步', hint: repairHint(state) };
  return { title: '查看一接合就跳脫的轉子', hint: '委託單：新舊轉子一接合，保護裝置就跳脫。控制台在左前方。' };
}
