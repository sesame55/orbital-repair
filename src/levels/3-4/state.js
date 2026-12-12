// 關卡 3-4 外壁線束：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 外壁的十二盞燈號由一條十二芯線束供電：配電端子 → 接線盒 J1 → J2 → J3 → J4 → 燈號盤。
// 每個接線盒裡有兩個六芯接頭（A：第 1–6 條，B：第 7–12 條）把前後兩段線束接起來。
// 每局兩處故障，在不同或同一個接線盒裡：
//   1. 一個接頭鬆了：那一組六條「時通時斷」，六盞燈一閃一閃（燈號一半時好時壞）。
//   2. 一條線的壓接端子斷了：那一條「斷」，一盞燈完全不亮。
// 導通測試器（Q）站在接線盒或燈號盤前量：從配電端子量到這裡，十二條各是通、斷或時通時斷。
// 故障在某個盒子裡，就是「前一站量起來好、這一站開始不好」。找到後在那個盒子前按 E：
// 鬆的接頭重新插緊，斷的那條重新壓接。兩處都修好，到燈號盤按 E 送電，十二盞都穩定才過關。

export const WIRES = Array.from({ length: 12 }, (_, i) => i + 1);
export const BOXES = [1, 2, 3, 4];
export const BOX = { j1: 1, j2: 2, j3: 3, j4: 4 };
export const PANEL_POS = 5; // 燈號盤在線束最後面
export const GROUP = { A: [1, 2, 3, 4, 5, 6], B: [7, 8, 9, 10, 11, 12] };
export const groupOf = (w) => (w <= 6 ? 'A' : 'B');
export const posName = (p) => (p === PANEL_POS ? '燈號盤' : `J${p}`);

export const READING = {
  ok: { text: '通', cls: 'ok' },
  open: { text: '斷', cls: 'bad' },
  flaky: { text: '時通時斷', cls: 'bad' },
};

/** puzzle：{ loose: { box, group }, broken: { box, wire } } 指定題目（測試用）；不給就用 random 產生。 */
export function createState({ puzzle, random = Math.random } = {}) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const loose = puzzle?.loose ?? { box: pick(BOXES), group: pick(['A', 'B']) };
  // 斷的那條在另一組，燈號才看得出兩種症狀（六盞閃、另外一盞不亮）
  const other = loose.group === 'A' ? 'B' : 'A';
  const broken = puzzle?.broken ?? { box: pick(BOXES), wire: pick(GROUP[other]) };
  return {
    loose,
    broken,
    looseFixed: false,
    brokenFixed: false,
    readings: {}, // { 位置: [十二條的 'ok'／'open'／'flaky'] }，修過東西就清掉
    powered: false, // 送電看過燈號
    tests: 0,
    fixed: false,
    touched: false,
    done: false,
    log: ['委託單（巡檢機 白-11）：外壁的燈號一半不亮，時好時壞，晚上看不到步道。'],
  };
}

/** 從配電端子量到位置 p（1–4 是接線盒、5 是燈號盤），第 w 條的結果。 */
export function wireAt(state, w, p) {
  const { broken, loose } = state;
  if (!state.brokenFixed && broken.wire === w && broken.box <= p) return 'open';
  if (!state.looseFixed && groupOf(w) === loose.group && loose.box <= p) return 'flaky';
  return 'ok';
}

/** 燈號：第 w 盞現在是亮、不亮，還是一閃一閃。 */
export const lampState = (state, w) => wireAt(state, w, PANEL_POS);

/** 一站的讀數摘要（標籤、紀錄用），例如「斷 3 · 時通時斷 7–12」。 */
export function summary(reading) {
  const bad = (k) => WIRES.filter((w) => reading[w - 1] === k);
  const span = (list) => (list.length > 1 && list.at(-1) - list[0] === list.length - 1 ? `${list[0]}–${list.at(-1)}` : list.join('、'));
  const parts = [];
  const open = bad('open'), flaky = bad('flaky');
  if (open.length) parts.push(`斷 ${span(open)}`);
  if (flaky.length) parts.push(`時通時斷 ${span(flaky)}`);
  return parts.length ? parts.join(' · ') : '12 條都通';
}

/**
 * 某個故障目前能確定在哪個盒子：前一站（配電端子算第 0 站、一定好）量起來好、這一站不好。
 * kind：'loose'（看那一組）或 'broken'（看那一條）。確定了回傳盒子編號，不然 null。
 */
export function located(state, kind) {
  const bad = badRange(state, kind);
  return bad && bad.hi - bad.lo === 1 && bad.hi <= 4 ? bad.hi : null;
}

/** 某個故障的可能範圍：lo 是量過「好」的最後一站，hi 是量過「不好」的第一站。還沒量到不好回傳 null。 */
export function badRange(state, kind) {
  const isBad = (p) => {
    const r = state.readings[p];
    if (!r) return null;
    if (kind === 'loose') return GROUP[state.loose.group].some((w) => r[w - 1] === 'flaky');
    return r[state.broken.wire - 1] === 'open';
  };
  const measured = Object.keys(state.readings).map(Number).sort((a, b) => a - b);
  const hi = measured.find((p) => isBad(p));
  if (hi == null) return null;
  const lo = Math.max(0, ...measured.filter((p) => p < hi && isBad(p) === false));
  return { lo, hi };
}

const posOf = (spot) => (spot === 'panel' ? PANEL_POS : BOX[spot] ?? null);

/**
 * 機器人站在某個定點、按 E 或 Q 時會做什麼。
 * 回傳 { kind, label, ok }；ok 為 false 時只顯示原因。沒有可做的事回傳 null。
 */
export function actionAt(state, spot, key = 'e') {
  if (state.fixed || state.done) return null;
  const p = posOf(spot);
  if (p == null) return null;
  if (key === 'q') return { kind: 'measure', label: `用導通測試器從配電端子量到${posName(p)}`, ok: true };
  if (spot === 'panel') return { kind: 'power', label: state.powered ? '再送電看燈號' : '送電看燈號', ok: true };
  // 接線盒：修這個盒子裡找到的故障
  const fix = boxFix(state, p);
  if (fix === 'loose') return { kind: 'fix', label: `打開 J${p}，重新插緊接頭 ${state.loose.group}`, ok: true };
  if (fix === 'broken') return { kind: 'fix', label: `打開 J${p}，重新壓接第 ${state.broken.wire} 條`, ok: true };
  if (!state.readings[p]) return { kind: 'fix', label: `還不知道 J${p} 裡哪裡壞：先按 Q 量導通`, ok: false };
  return { kind: 'fix', label: `J${p} 裡看不出要修什麼（前一站還沒量，或故障在別的盒子）`, ok: false };
}

/** 這個盒子裡現在可以修什麼：已經確定在這裡、還沒修好的故障（鬆的接頭先）。 */
function boxFix(state, p) {
  if (!state.looseFixed && state.loose.box === p && located(state, 'loose') === p) return 'loose';
  if (!state.brokenFixed && state.broken.box === p && located(state, 'broken') === p) return 'broken';
  return null;
}

export function measure(state, spot) {
  const a = actionAt(state, spot, 'q');
  if (!a?.ok) return null;
  const p = posOf(spot);
  const r = WIRES.map((w) => wireAt(state, w, p));
  state.readings[p] = r;
  state.touched = true;
  state.log.push(`導通：配電端子 → ${posName(p)}，${summary(r)}。`);
  for (const kind of ['loose', 'broken']) {
    const box = located(state, kind);
    if (box && box === p) {
      state.log.push(kind === 'loose'
        ? `判斷：${box > 1 ? `J${box - 1} 還好、` : ''}到 J${box} 才時通時斷，J${box} 的接頭 ${state.loose.group} 鬆了。`
        : `判斷：第 ${state.broken.wire} 條到 J${box} 才斷，斷在 J${box} 裡。`);
    }
  }
  return r;
}

export function fix(state, spot) {
  const a = actionAt(state, spot, 'e');
  if (!a?.ok || a.kind !== 'fix') return false;
  const p = posOf(spot);
  const what = boxFix(state, p);
  if (what === 'loose') {
    state.looseFixed = true;
    state.log.push(`J${p}：接頭 ${state.loose.group} 的卡榫沒卡上，重新插緊。`);
  } else {
    state.brokenFixed = true;
    state.log.push(`J${p}：第 ${state.broken.wire} 條的壓接端子裂開了，剪掉重新壓接。`);
  }
  state.readings = {}; // 修過東西，之前量的不準了
  state.touched = true;
  return true;
}

/** 燈號盤送電：看十二盞燈；兩處都修好就過關。 */
export function power(state) {
  const a = actionAt(state, 'panel', 'e');
  if (!a?.ok) return null;
  state.powered = true;
  state.tests++;
  state.touched = true;
  const flaky = WIRES.filter((w) => lampState(state, w) === 'flaky');
  const dark = WIRES.filter((w) => lampState(state, w) === 'open');
  if (!flaky.length && !dark.length) {
    state.fixed = true;
    state.log.push('送電：十二盞燈號都穩定亮著。');
    return true;
  }
  const parts = [];
  if (flaky.length) parts.push(`第 ${flaky[0]}–${flaky.at(-1)} 盞一閃一閃`);
  if (dark.length) parts.push(`第 ${dark.join('、')} 盞完全不亮`);
  state.log.push(`送電：${parts.join('，')}。`);
  return false;
}

export function complete(state) {
  if (!state.fixed || state.done) return false;
  state.done = true;
  state.log.push('完成：外壁燈號全亮，步道看得清楚了。');
  return true;
}

/** 維修提示：依目前進度，告訴玩家下一步。 */
export function repairHint(state) {
  if (state.done || state.fixed) return '十二盞燈號都亮了。';
  if (!state.powered) return '先到右邊的燈號盤按 E 送電，看哪幾盞燈有問題。';
  const todo = [];
  if (!state.looseFixed) todo.push('loose');
  if (!state.brokenFixed) todo.push('broken');
  if (!todo.length) return '兩處都修好了。到燈號盤按 E 送電確認。';
  const kind = todo[0];
  const what = kind === 'loose' ? `第 ${GROUP[state.loose.group][0]}–${GROUP[state.loose.group].at(-1)} 條時通時斷（一個接頭鬆了）` : `第 ${state.broken.wire} 條斷了`;
  const box = located(state, kind);
  if (box) {
    return `${what}，在 J${box} 裡：${box > 1 ? `J${box - 1} 量起來還好，` : ''}到 J${box} 才不好。到 J${box} 前按 E 修。`;
  }
  const range = badRange(state, kind);
  if (!range) return '到燈號盤前按 Q 用導通測試器量，看十二條哪幾條斷、哪幾條時通時斷。';
  const mid = Math.floor((range.lo + range.hi) / 2);
  const from = range.lo ? `${posName(range.lo)} 量起來好` : '配電端子是好的';
  return `${what}：${from}、${posName(range.hi)} 不好，壞在中間某個接線盒。到 J${mid} 前按 Q 量，對半縮小範圍。`;
}

export function objective(state, { nearMachine }) {
  if (state.done || state.fixed) return { title: '燈號全亮了', hint: '外壁步道恢復照明。' };
  if (nearMachine || state.touched) return { title: '找出線束的兩處故障', hint: repairHint(state) };
  return { title: '查看一半不亮的外壁燈號', hint: '委託單：燈號一半不亮、時好時壞。燈號盤在右邊。' };
}
