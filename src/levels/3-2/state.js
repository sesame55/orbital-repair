// 關卡 3-2 氣密艙門：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 外壁的氣密艙門關上後氣壓一直掉。供氣管從儲氣槽經過四段管路接到艙門：
//   儲氣槽 ─V1─ 第 1 段 ─V2─ 第 2 段 ─V3─ 第 3 段 ─V4─ 第 4 段（接艙門）
// 每局隨機一段的法蘭密封圈壞了在漏。關上隔離閥把管路分開，用壓力錶（Q）量各段：
// 和漏的那段連在一起的都會「下降」，其他「穩定」。逐步縮小範圍找到漏的那段，
// 關上它兩邊的閥再換密封圈（帶壓不能拆）。閥全部打開後加壓測試，氣壓穩住才過關。
//
// 畫面平常只說量到了什麼（facts），不說下一步；提示要玩家自己按（askHint），先給方向、再給答案。
// 過關時依量測次數、多換的密封圈、有沒有用猜的、看了幾次提示給評等（report）。

import { HINT_COST } from '../../rating.js';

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
    measures: 0, // 量測次數（已經顯示的讀數再量一次不算）
    guessed: false, // 還沒確定是哪一段就換，剛好換對
    hint: { step: '', level: 0 }, // 目前這一步看到第幾段提示（換一步就重來）
    directions: 0, // 看過幾次方向、答案（扣評等的才算）
    answers: 0,
    touched: false,
    done: false,
    log: ['委託單（巡檢機 白-11）：外壁的氣密艙門關上後氣壓一直掉，我沒辦法出去看軌道。'],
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
  if (!state.readings[k]) state.measures++;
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
    state.guessed = state.cands.size > 1;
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

/** 量得最準的玩家也要量幾次：四段對半分兩次。 */
export const PAR = 2;

/** 目前知道的事：只說症狀和讀數，不說下一步。 */
export function facts(state) {
  if (state.done || state.pressurized) return '氣壓穩住了。';
  if (!state.touched) return '艙門關上後氣壓一直掉。';
  const shut = VALVES.filter((v) => !state.open[v]);
  const valves = shut.length ? `V${shut.join('、V')} 關著。` : '隔離閥全開。';
  const read = SEGS.filter((s) => state.readings[s]);
  const text = ['falling', 'steady']
    .map((r) => [r, read.filter((s) => state.readings[s] === r)])
    .filter(([, segs]) => segs.length)
    .map(([r, segs]) => `第 ${segs.join('、')} 段${READING[r].text}`)
    .join('，');
  const now = text ? `現在的讀數：${text}。` : state.measures ? '閥動過了，讀數要重新量；之前量到的在維修紀錄裡。' : '還沒量過各段的壓力。';
  if (state.fixed) return `找到裂開的舊密封圈，換好了。${valves}`;
  return `${state.fails ? '加壓測試失敗：四段管路裡有一段在漏。' : ''}${valves}${now}`;
}

/** 目前卡在哪一步。free：只是操作步驟，看提示不扣評等。 */
function hintStep(state) {
  if (state.fixed) return { key: 'open', free: true };
  if (!state.tests && !state.measures && !state.replaced.length) return { key: 'test', free: true };
  const c = [...state.cands].sort();
  if (c.length === 1) return { key: `seal-${c[0]}`, direction: '量到的讀數已經夠推出是哪一段了。回頭看維修紀錄：哪幾段量過是穩定的？' };
  return {
    key: `find-${c.join('')}`,
    direction: VALVES.every((v) => state.open[v])
      ? '閥全開的時候四段連在一起，量哪一段都一樣。先用隔離閥把管路分開。'
      : `還有 ${c.length} 段有嫌疑。關哪個閥，量一次就能排除最多段？`,
  };
}

/** 提示現在顯示什麼、按鈕寫什麼。level：0 沒看、1 方向、2 答案。 */
export function hintView(state) {
  if (state.done || state.pressurized) return null;
  const step = hintStep(state);
  const level = state.hint.step === step.key ? state.hint.level : 0;
  return {
    level,
    text: level === 2 ? repairHint(state) : level === 1 ? step.direction : '',
    button: level === 2 ? '' : step.free ? '接下來要做什麼？' : level === 1 ? '直接告訴我下一步' : '給我一點方向',
    note: level === 2 ? '' : step.free ? '不影響評等' : '會影響評等',
  };
}

/** 玩家要提示：先給方向，再要才給答案。純操作步驟直接說。 */
export function askHint(state) {
  const view = hintView(state);
  if (!view || view.level === 2) return false;
  const step = hintStep(state);
  const level = step.free ? 2 : view.level + 1;
  state.hint = { step: step.key, level };
  if (!step.free) state[level === 1 ? 'directions' : 'answers']++;
  return true;
}

/** 過關評等的明細。penalty 扣分；rows 顯示在過關卡片，ok 為 false 是有扣分的項目。 */
export function report(state) {
  const over = Math.max(0, state.measures - PAR);
  const wasted = state.replaced.filter((k) => k !== state.leak).length;
  const retests = Math.max(0, state.fails - 1); // 第一次失敗是確認症狀，不扣
  const hints = [state.directions && `方向 ${state.directions} 次`, state.answers && `答案 ${state.answers} 次`].filter(Boolean).join('、');
  const rows = [
    state.measures ? { text: `量測 ${state.measures} 次（目標 ${PAR} 次以內）`, ok: !over } : { text: '完全沒有量測', ok: false },
    { text: wasted ? `多換了 ${wasted} 個好的密封圈` : '沒有浪費密封圈', ok: !wasted },
    { text: state.guessed || wasted ? '還沒確定位置就動手換' : '確定位置才動手', ok: !state.guessed && !wasted },
    { text: hints ? `看了提示：${hints}` : '沒有看提示', ok: !hints },
  ];
  if (retests) rows.push({ text: `沒修好又加壓測試 ${retests} 次`, ok: false });
  return {
    penalty: over + wasted * 2 + (state.guessed ? 1 : 0) + state.directions * HINT_COST.direction + state.answers * HINT_COST.answer + retests,
    rows,
  };
}

/** 維修提示的「答案」：依目前進度，告訴玩家下一步。 */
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
  if (nearMachine || state.touched) return { title: '找出漏氣的那段管路', hint: facts(state) };
  return { title: '查看氣壓一直掉的氣密艙門', hint: '委託單：艙門關上後氣壓一直掉。控制盤在艙門右邊。' };
}
