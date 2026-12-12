// 關卡 3-2 氣密艙門：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 外壁的氣密艙門關上後氣壓一直掉。供氣管從儲氣槽經過四段管路接到艙門：
//   儲氣槽 ─V1─ 第 1 段 ─V2─ 第 2 段 ─V3─ 第 3 段 ─V4─ 第 4 段（接艙門）
// 每局隨機一段的法蘭密封圈壞了在漏。關上隔離閥把管路分開，用壓力錶（Q）量各段：
// 和漏的那段連在一起的都會「下降」，其他「穩定」。逐步縮小範圍找到漏的那段，
// 關上它兩邊的閥再換密封圈（帶壓不能拆）。閥全部打開後加壓測試，氣壓穩住才過關。

export const SEGS = [1, 2, 3, 4];
export const VALVES = [1, 2, 3, 4]; // Vk 在第 k-1 段（0 是儲氣槽）和第 k 段之間
export const PORT = { p1: 1, p2: 2, p3: 3, p4: 4 };
export const VALVE = { v1: 1, v2: 2, v3: 3, v4: 4 };
export const READING = {
  falling: { text: '下降', cls: 'bad' },
  steady: { text: '穩定', cls: 'ok' },
};

/** puzzle：{ leak: 1–4 } 指定題目（測試用）；不給就用 random 產生。 */
export function createState({ puzzle, random = Math.random } = {}) {
  const leak = puzzle?.leak ?? 1 + Math.floor(random() * 4);
  return {
    leak,
    fixed: false,
    open: Object.fromEntries(VALVES.map((v) => [v, true])), // 隔離閥打開
    readings: {}, // 壓力錶讀數 { 段: 'falling'／'steady' }；動過閥就清掉
    cands: new Set(SEGS), // 量測推得出「可能在漏」的段（提示用）
    replaced: [], // 換過密封圈的段
    tests: 0,
    fails: 0,
    pressurized: false, // 加壓測試成功
    touched: false,
    done: false,
    log: ['委託單（調度機 藍-01）：外壁的氣密艙門關上後氣壓一直掉，巡檢機沒辦法出去。'],
  };
}

/** 第 k 段（0 是儲氣槽）連在一起的段：往兩邊走，碰到關著的閥就停。 */
export function component(state, k) {
  let lo = k, hi = k;
  while (lo > 0 && state.open[lo]) lo--;
  while (hi < 4 && state.open[hi + 1]) hi++;
  const out = [];
  for (let s = lo; s <= hi; s++) out.push(s);
  return out;
}

const leaking = (state, comp) => !state.fixed && comp.includes(state.leak);
/** 第 k 段兩邊的閥都關著（第 4 段另一頭是艙門，只看 V4）。 */
export const isolated = (state, k) => !state.open[k] && (k === 4 || !state.open[k + 1]);
const segRange = (comp) => {
  const segs = comp.filter((s) => s > 0);
  return segs.length === 1 ? `第 ${segs[0]} 段` : `第 ${segs[0]}–${segs.at(-1)} 段`;
};

/**
 * 機器人站在某個定點按 E 或 Q 時會做什麼。
 * 回傳 { kind, label, ok }；ok 為 false 時只顯示原因。沒有可做的事回傳 null。
 */
export function actionAt(state, spot, key = 'e') {
  if (state.done || state.pressurized) return null;
  if (spot === 'door') {
    if (key !== 'e') return null;
    const shut = VALVES.filter((v) => !state.open[v]);
    if (shut.length) return { kind: 'test', label: `V${shut.join('、V')} 還關著，艙門送不到氣`, ok: false };
    return { kind: 'test', label: '關門加壓測試', ok: true };
  }
  if (VALVE[spot]) {
    if (key !== 'e') return null;
    const v = VALVE[spot];
    return { kind: 'valve', label: `${state.open[v] ? '關上' : '打開'} V${v} 隔離閥`, ok: true };
  }
  if (PORT[spot]) {
    const k = PORT[spot];
    if (key === 'q') return { kind: 'measure', label: `用壓力錶量第 ${k} 段`, ok: true };
    if (state.replaced.includes(k)) return { kind: 'seal', label: `第 ${k} 段的密封圈已經換過了`, ok: false };
    if (!isolated(state, k)) {
      const need = k === 4 ? 'V4' : `V${k} 和 V${k + 1}`;
      return { kind: 'seal', label: `第 ${k} 段還有壓力：先關上 ${need}`, ok: false };
    }
    return { kind: 'seal', label: `換第 ${k} 段法蘭的密封圈`, ok: true };
  }
  return null;
}

export function toggleValve(state, spot) {
  const a = actionAt(state, spot, 'e');
  if (!a?.ok || a.kind !== 'valve') return false;
  const v = VALVE[spot];
  state.open[v] = !state.open[v];
  state.readings = {};
  state.touched = true;
  state.log.push(`${state.open[v] ? '打開' : '關上'} V${v} 隔離閥。`);
  return true;
}

export function measure(state, spot) {
  const a = actionAt(state, spot, 'q');
  if (!a?.ok) return null;
  const k = PORT[spot];
  const comp = component(state, k);
  const r = leaking(state, comp) ? 'falling' : 'steady';
  // 同一個連通段的讀數都一樣，一起記下來
  for (const s of comp) if (s > 0) state.readings[s] = r;
  if (!state.fixed) {
    const segs = comp.filter((s) => s > 0);
    if (r === 'steady') for (const s of segs) state.cands.delete(s);
    else state.cands = new Set([...state.cands].filter((s) => segs.includes(s)));
  }
  state.touched = true;
  state.log.push(`壓力錶：第 ${k} 段${READING[r].text}（${segRange(comp)}連在一起${comp.includes(0) ? '，接著儲氣槽' : ''}）。`);
  return r;
}

export function replaceSeal(state, spot) {
  const a = actionAt(state, spot, 'e');
  if (!a?.ok || a.kind !== 'seal') return false;
  const k = PORT[spot];
  state.replaced.push(k);
  state.touched = true;
  if (k === state.leak) {
    state.fixed = true;
    state.log.push(`第 ${k} 段的舊密封圈裂開了，換上新的。`);
  } else {
    state.cands.delete(k);
    state.log.push(`第 ${k} 段的舊密封圈看起來還好，還是換上新的。`);
  }
  return true;
}

/** 加壓測試：閥全開、漏的那段修好了，氣壓才穩住。 */
export function test(state) {
  const a = actionAt(state, 'door', 'e');
  if (!a?.ok) return null;
  state.tests++;
  state.touched = true;
  if (state.fixed) {
    state.pressurized = true;
    state.log.push('加壓測試：艙門關緊，氣壓穩住了。');
    return true;
  }
  state.fails++;
  state.log.push('加壓測試：氣壓一直掉，管路有一段在漏。');
  return false;
}

/** 加壓演出結束：完成。 */
export function complete(state) {
  if (!state.pressurized || state.done) return false;
  state.done = true;
  state.log.push('完成：氣密艙門恢復，巡檢機可以出去了。');
  return true;
}

/** 維修提示：依目前進度，告訴玩家下一步。 */
export function repairHint(state) {
  if (state.done || state.pressurized) return '氣壓穩住了。';
  if (!state.tests) return '先到艙門右邊的控制盤按 E 關門加壓，看氣壓會不會掉。';
  if (state.fixed) {
    const shut = VALVES.filter((v) => !state.open[v]);
    return shut.length
      ? `密封圈換好了。把 V${shut.join('、V')} 打開，再到艙門控制盤加壓測試。`
      : '密封圈換好了。到艙門控制盤按 E 再加壓測試一次。';
  }
  const c = [...state.cands].sort();
  if (c.length === 1) {
    const k = c[0];
    if (!isolated(state, k)) {
      const need = k === 4 ? ['V4'] : [`V${k}`, `V${k + 1}`];
      const still = need.filter((n) => state.open[+n.slice(1)]);
      return `漏的是第 ${k} 段。換密封圈前要先關上它兩邊的閥（還要關 ${still.join('、')}），再到第 ${k} 段的法蘭前按 E。`;
    }
    return `漏的是第 ${k} 段，兩邊的閥都關了。到第 ${k} 段的法蘭前按 E 換密封圈。`;
  }
  const range = `第 ${c[0]}–${c.at(-1)} 段`;
  const mid = c[Math.floor(c.length / 2)];
  const steady = SEGS.filter((s) => !state.cands.has(s));
  const known = steady.length ? `第 ${steady.join('、')} 段量過是穩定的，沒漏。` : '';
  const split = state.open[mid] ? `關上 V${mid} 把它分成兩半，再到` : `V${mid} 已經關著，把它分成兩半了。到`;
  return `${known}漏的在${range}之間。${split}其中一邊的量測口按 Q 用壓力錶量：下降的那半邊有漏。`;
}

export function objective(state, { nearMachine }) {
  if (state.done || state.pressurized) return { title: '氣壓穩住了', hint: '氣密艙門恢復正常。' };
  if (nearMachine || state.touched) return { title: '找出漏氣的那段管路', hint: repairHint(state) };
  return { title: '查看氣壓一直掉的氣密艙門', hint: '委託單：艙門關上後氣壓一直掉。控制盤在艙門右邊。' };
}
