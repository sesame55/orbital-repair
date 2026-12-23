// 關卡 2-4 電池冷藏櫃壓縮機：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 補給亭 橘-12 的電池冷藏櫃越來越熱。冷藏櫃旁邊的冷凝器有三片散熱片、兩個風扇，前面蓋著檢修面板。
// 每局隨機一片散熱片髒了、一個風扇鬆了，兩處都要修好：
//   熱像儀（站在冷凝器前 Q）：看三片散熱片的出口溫度。髒的那片特別燙；風扇鬆了風量不夠，整排都偏熱。
//   聽診器（站在風扇前 Q）：鬆脫的風扇喀啦喀啦響。
// 打開檢修面板（E）後清散熱片、鎖緊風扇（E），兩處都好了蓋回面板，櫃內才會降溫。

export const FINS = ['fin1', 'fin2', 'fin3'];
export const FANS = ['fanA', 'fanB'];
export const FRONT = [...FINS, ...FANS];
export const PART_NAME = { fin1: '第 1 片散熱片', fin2: '第 2 片散熱片', fin3: '第 3 片散熱片', fanA: '風扇 A', fanB: '風扇 B' };
export const TEMP = { fin: 36, dirty: 24, weakFan: 10, hot: 55, warm: 42 };
export const CABINET = { start: 26, max: 31, rise: 0.02, cold: 6 };

/** 由 random 產生一題：哪一片散熱片髒、哪一個風扇鬆。 */
function makePuzzle(random) {
  return { dirty: FINS[Math.floor(random() * 3)], loose: FANS[Math.floor(random() * 2)] };
}

/** puzzle：{ dirty: 'fin1'–'fin3', loose: 'fanA'／'fanB' } 指定題目（測試用）；不給就用 random 產生。 */
export function createState({ puzzle, random = Math.random } = {}) {
  const p = puzzle ?? makePuzzle(random);
  return {
    dirty: Object.fromEntries(FINS.map((f) => [f, f === p.dirty])),
    loose: Object.fromEntries(FANS.map((f) => [f, f === p.loose])),
    open: false, // 檢修面板
    thermal: null, // 熱像儀讀數 { fin1, fin2, fin3 }；修過東西就要重拍
    measured: false, // 拍過熱像（修過東西後清掉讀數時，提示要說「再看一次」）
    sounds: {}, // 聽診結果 { fanA: 'rattle'／'smooth' }
    cabinet: CABINET.start, // 櫃內溫度（控制器每格更新）
    cooling: false, // 兩處都修好、面板蓋回：櫃內降溫中
    touched: false,
    done: false,
    log: ['委託單（補給亭 橘-12）：電池冷藏櫃越來越熱，首班車要的備用電池快要過熱了。'],
  };
}

export const fixed = (state) => !FINS.some((f) => state.dirty[f]) && !FANS.some((f) => state.loose[f]);

/** 三片散熱片現在的出口溫度：髒的那片多 24°C；風扇鬆了整排多 10°C。 */
export function finTemps(state) {
  const weak = FANS.some((f) => state.loose[f]) ? TEMP.weakFan : 0;
  return Object.fromEntries(FINS.map((f) => [f, TEMP.fin + weak + (state.dirty[f] ? TEMP.dirty : 0)]));
}

export const SOUND = {
  rattle: { text: '喀啦喀啦', cls: 'bad' },
  smooth: { text: '平順', cls: 'ok' },
};

/**
 * 機器人站在某個定點按 E 或 Q 時會做什麼。
 * 回傳 { kind, label, ok }；ok 為 false 時只顯示原因。沒有可做的事回傳 null。
 */
export function actionAt(state, spot, key = 'e') {
  if (state.cooling || state.done) return null;
  if (spot === 'thermal') return key === 'q' ? { kind: 'thermal', label: '用熱像儀看散熱片溫度', ok: true } : null;
  if (!FRONT.includes(spot)) return null;
  const isFan = FANS.includes(spot);
  if (key === 'q') return isFan ? { kind: 'listen', label: `用聽診器聽${PART_NAME[spot]}`, ok: true } : null;
  if (!state.open) return { kind: 'open', label: '打開檢修面板', ok: true };
  if (isFan && state.loose[spot]) return { kind: 'tighten', label: `鎖緊${PART_NAME[spot]}的固定螺絲`, ok: true };
  if (!isFan && state.dirty[spot]) return { kind: 'clean', label: `清掉${PART_NAME[spot]}上的灰塵`, ok: true };
  return { kind: 'close', label: '蓋回檢修面板', ok: true };
}

export function openPanel(state) {
  if (state.open || state.cooling || state.done) return false;
  state.open = true;
  state.touched = true;
  state.log.push('打開冷凝器的檢修面板。');
  return true;
}

/** 蓋回面板；兩處都修好的話，冷藏櫃開始降溫。 */
export function closePanel(state) {
  if (!state.open || state.cooling || state.done) return false;
  state.open = false;
  state.touched = true;
  if (fixed(state)) {
    state.cooling = true;
    state.log.push('蓋回檢修面板。冷凝器恢復正常，冷藏櫃開始降溫。');
  } else {
    state.log.push('蓋回檢修面板。');
  }
  return true;
}

export function clean(state, spot) {
  const a = actionAt(state, spot, 'e');
  if (!a?.ok || a.kind !== 'clean') return false;
  state.dirty[spot] = false;
  state.thermal = null;
  state.touched = true;
  state.log.push(`${PART_NAME[spot]}的灰塵清乾淨了。`);
  return true;
}

export function tighten(state, spot) {
  const a = actionAt(state, spot, 'e');
  if (!a?.ok || a.kind !== 'tighten') return false;
  state.loose[spot] = false;
  state.sounds[spot] = 'smooth';
  state.thermal = null;
  state.touched = true;
  state.log.push(`${PART_NAME[spot]}的固定螺絲鎖緊了。`);
  return true;
}

export function measureHeat(state) {
  const a = actionAt(state, 'thermal', 'q');
  if (!a?.ok) return null;
  state.thermal = finTemps(state);
  state.measured = true;
  state.touched = true;
  state.log.push(`熱像儀：${FINS.map((f, i) => `第 ${i + 1} 片 ${state.thermal[f]}°C`).join('、')}（正常約 ${TEMP.fin}°C）。`);
  return state.thermal;
}

export function listen(state, spot) {
  const a = actionAt(state, spot, 'q');
  if (!a?.ok || a.kind !== 'listen') return null;
  const s = state.loose[spot] ? 'rattle' : 'smooth';
  state.sounds[spot] = s;
  state.touched = true;
  state.log.push(`聽診 ${PART_NAME[spot]}：${SOUND[s].text}${s === 'rattle' ? '，固定螺絲鬆了' : ''}。`);
  return s;
}

/** 每格更新櫃內溫度：沒修好慢慢升到 31°C；降溫中 4 秒降到 6°C。回傳 true 表示降溫完成。 */
export function tick(state, dt) {
  if (state.done) return false;
  if (state.cooling) {
    state.cabinet = Math.max(CABINET.cold, state.cabinet - dt * 6);
    if (state.cabinet <= CABINET.cold) {
      state.done = true;
      state.log.push('完成：冷藏櫃降到 6°C，電池保住了。');
      return true;
    }
    return false;
  }
  state.cabinet = Math.min(CABINET.max, state.cabinet + dt * CABINET.rise);
  return false;
}

const finNo = (f) => f.slice(-1);

/** 維修提示：依目前進度，告訴玩家下一步。 */
export function repairHint(state) {
  if (state.done) return '冷藏櫃恢復正常。';
  if (state.cooling) return '櫃內降溫中。';
  if (fixed(state)) return '散熱片和風扇都修好了。在冷凝器前按 E 蓋回檢修面板，冷藏櫃才會降溫。';
  const rattling = FANS.filter((f) => state.sounds[f] === 'rattle' && state.loose[f]);
  if (state.open && rattling.length) return `${PART_NAME[rattling[0]]}喀啦喀啦響：站到它前面按 E 鎖緊固定螺絲。`;
  if (!state.thermal) {
    // 只打開面板還沒拍過熱像，不算「修過東西」
    if (!state.measured) return '先站到冷凝器正前方按 Q，用熱像儀看三片散熱片的溫度。';
    return '修過東西了，溫度會變：站到冷凝器正前方按 Q，再用熱像儀看一次。';
  }
  const t = state.thermal;
  const hot = FINS.filter((f) => t[f] >= TEMP.hot);
  const allWarm = FINS.every((f) => t[f] >= TEMP.warm);
  const parts = [];
  if (hot.length) {
    const f = hot[0];
    parts.push(`第 ${finNo(f)} 片散熱片 ${t[f]}°C 特別燙：散熱片髒了，熱散不掉。${state.open ? '站到它前面按 E 清乾淨' : '在冷凝器前按 E 打開檢修面板，再把它清乾淨'}。`);
  }
  if (allWarm) {
    const unheard = FANS.filter((f) => !state.sounds[f]);
    const coolest = Math.min(...FINS.map((f) => t[f]));
    parts.push(`整排都偏熱（最低 ${coolest}°C，正常約 ${TEMP.fin}°C）：風量不夠。${
      rattling.length ? `${PART_NAME[rattling[0]]}喀啦喀啦響，打開面板把它鎖緊。`
        : unheard.length ? `站到風扇前按 Q，用聽診器聽${unheard.map((f) => PART_NAME[f]).join('、')}。` : ''}`);
  }
  if (!parts.length) return '溫度看起來正常。在冷凝器前按 E 蓋回檢修面板。';
  return parts.join('');
}

export function objective(state, { nearMachine }) {
  if (state.done || state.cooling) return { title: '冷藏櫃降溫中', hint: '電池保住了。' };
  if (nearMachine || state.touched) return { title: '找出冷凝器的兩處毛病', hint: repairHint(state) };
  return { title: '查看越來越熱的電池冷藏櫃', hint: '委託單：冷藏櫃越來越熱。冷藏櫃右邊是壓縮機和冷凝器。' };
}
