// 關卡 1-2 月台閘門馬達：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 閘門的供電路線：電源 → 保險絲匣 → 繼電器匣（閘門開關打開時才導通）→ 馬達接頭 → 馬達。
// 每次開局隨機一處故障：保險絲燒毀、繼電器故障、或馬達接頭鬆脫。
// 玩家用測電筆（Q）沿線逐點量電，找出「前一點有電、這一點沒電」的位置，就知道斷在中間哪個零件。
// 保險絲匣和繼電器匣跟 1-1 的線圈一樣從配電櫃正面抽出；備品在備品推車上，拆下的放回收推車。

/** 可以放零件匣的位置：配電櫃的兩個槽、備品推車兩格、回收推車兩格。 */
export const PLACES = ['fuseBay', 'relayBay', 'spareL', 'spareR', 'binL', 'binR'];
export const PLACE_NAME = {
  fuseBay: '保險絲槽', relayBay: '繼電器槽',
  spareL: '備品推車左格', spareR: '備品推車右格',
  binL: '回收推車左格', binR: '回收推車右格',
};
/** 配電櫃的槽只收對應種類的零件匣。 */
export const BAY_TYPE = { fuseBay: 'fuse', relayBay: 'relay' };
export const TYPE_NAME = { fuse: '保險絲匣', relay: '繼電器匣' };
const isBay = (place) => place in BAY_TYPE;

/** 測電筆量測點，依供電順序排列。 */
export const POINTS = ['T1', 'T2', 'T3', 'T4'];
export const POINT_NAME = { T1: '電源入口', T2: '保險絲出口', T3: '繼電器出口', T4: '馬達端子' };
/** 站在哪個定點按 Q 會量哪一點。 */
export const POINT_AT = { tp1: 'T1', fuseBay: 'T2', relayBay: 'T3', motor: 'T4' };

export const FAULTS = ['fuse', 'relay', 'connector'];
const FAULT_PART = { fuse: '保險絲匣 F1', relay: '繼電器匣 R1', connector: '馬達接頭' };

/** fault 不給就隨機挑一處。 */
export function createState({ fault, random = Math.random } = {}) {
  const f = fault ?? FAULTS[Math.floor(random() * FAULTS.length)];
  return {
    fault: f,
    at: { fuseBay: 'F1', relayBay: 'R1', spareL: 'F2', spareR: 'R2', binL: null, binR: null },
    items: {
      F1: { type: 'fuse', ok: f !== 'fuse' },
      R1: { type: 'relay', ok: f !== 'relay' },
      F2: { type: 'fuse', ok: true },
      R2: { type: 'relay', ok: true },
    },
    connector: f === 'connector' ? 'loose' : 'ok',
    hand: null,
    switchOn: false,
    tried: false, // 打開過閘門開關
    // 測電筆最近一次的讀數：true 有電、false 沒電、null 還沒量或電路動過之後失效
    readings: { T1: null, T2: null, T3: null, T4: null },
    lastPoint: null,
    found: null, // 量出來的斷點零件：'fuse'／'relay'／'connector'
    touched: false,
    open: false, // 閘門打開
    gate: 0, // 閘門開啟進度 0–1（畫面推進）
    done: false,
    log: ['委託單（調度機 藍-01）：七號月台閘門完全不動，首班車不能靠站，旅客下不來。'],
  };
}

export const itemName = (state, id) => `${TYPE_NAME[state.items[id].type]} ${id}`;

/** 目前每個量測點實際有沒有電。 */
export function livePower(state) {
  const fuse = state.at.fuseBay, relay = state.at.relayBay;
  const T1 = true;
  const T2 = T1 && !!fuse && state.items[fuse].ok;
  const T3 = T2 && state.switchOn && !!relay && state.items[relay].ok;
  const T4 = T3 && state.connector === 'ok';
  return { T1, T2, T3, T4 };
}

/**
 * 機器人站在某個定點、按某個鍵（'e' 操作、'q' 量電）時會做什麼。
 * 回傳 { kind, label, ok }；ok 為 false 時只顯示原因。沒有可做的事回傳 null。
 */
export function actionAt(state, spot, key = 'e') {
  if (state.open || state.done) return null;
  if (key === 'q') {
    const point = POINT_AT[spot];
    if (!point) return null;
    if (state.hand) return { kind: 'measure', label: `先放下${itemName(state, state.hand)}才能量電`, ok: false };
    return { kind: 'measure', label: `量${POINT_NAME[point]}（${point}）`, ok: true, point };
  }
  if (spot === 'switch') {
    if (state.hand) return { kind: 'switch', label: `先放下${itemName(state, state.hand)}`, ok: false };
    return { kind: 'switch', label: state.switchOn ? '關閉閘門開關' : '打開閘門開關', ok: true };
  }
  if (spot === 'motor') {
    if (state.hand) return { kind: 'reseat', label: `先放下${itemName(state, state.hand)}`, ok: false };
    return { kind: 'reseat', label: '拔下再插緊馬達接頭', ok: true };
  }
  if (!PLACES.includes(spot)) return null;
  const here = state.at[spot];
  const name = PLACE_NAME[spot];
  if (!state.hand) {
    if (!here) return { kind: 'take', label: `${name}是空的`, ok: false };
    return { kind: 'take', label: `${isBay(spot) ? '抽出' : '拿起'}${itemName(state, here)}`, ok: true };
  }
  if (here) return { kind: 'put', label: `${name}已經有${itemName(state, here)}`, ok: false };
  const type = state.items[state.hand].type;
  if (isBay(spot) && BAY_TYPE[spot] !== type) {
    return { kind: 'put', label: `${name}只能插${TYPE_NAME[BAY_TYPE[spot]]}`, ok: false };
  }
  return { kind: 'put', label: `${isBay(spot) ? '插入' : '放下'}${itemName(state, state.hand)}（${name}）`, ok: true };
}

/** 電路有變動：之前的讀數都不算數了；開關開著而且馬達有電，閘門就打開。 */
function circuitChanged(state) {
  for (const p of POINTS) state.readings[p] = null;
  state.lastPoint = null;
  if (state.switchOn && livePower(state).T4) {
    state.open = true;
    state.log.push('閘門馬達轉動，閘門打開了。');
  }
}

export function take(state, place) {
  const a = actionAt(state, place);
  if (!a?.ok || a.kind !== 'take') return null;
  const id = state.at[place];
  state.at[place] = null;
  state.hand = id;
  state.touched = true;
  if (isBay(place)) {
    state.log.push(`抽出：${PLACE_NAME[place]}的${itemName(state, id)}`);
    circuitChanged(state);
  }
  return id;
}

export function put(state, place) {
  const a = actionAt(state, place);
  if (!a?.ok || a.kind !== 'put') return null;
  const id = state.hand;
  state.at[place] = id;
  state.hand = null;
  if (isBay(place)) {
    state.log.push(`插入：${itemName(state, id)}插進${PLACE_NAME[place]}`);
    circuitChanged(state);
  }
  return id;
}

/** 用測電筆量一點，回傳 true／false（有電／沒電）。 */
export function measure(state, spot) {
  const a = actionAt(state, spot, 'q');
  if (!a?.ok) return null;
  const v = livePower(state)[a.point];
  state.readings[a.point] = v;
  state.lastPoint = a.point;
  state.touched = true;
  const note = !v && !state.switchOn && (a.point === 'T3' || a.point === 'T4') ? '（閘門開關關著）' : '';
  state.log.push(`測電筆：${POINT_NAME[a.point]} ${a.point} ${v ? '有電' : '沒電'}${note}`);
  const brk = findBreak(state);
  if (brk && !(brk.to === 'T3' && !state.switchOn) && state.found !== SEGMENT[brk.to].part) {
    state.found = SEGMENT[brk.to].part;
    state.log.push(`判斷：${POINT_NAME[brk.from]}有電、${POINT_NAME[brk.to]}沒電，電斷在${SEGMENT[brk.to].name}。`);
  }
  return v;
}

export function toggleSwitch(state) {
  const a = actionAt(state, 'switch');
  if (!a?.ok) return false;
  state.switchOn = !state.switchOn;
  state.touched = true;
  if (state.switchOn) state.tried = true;
  state.log.push(`閘門開關：${state.switchOn ? '打開' : '關閉'}`);
  circuitChanged(state);
  if (state.switchOn && !state.open) state.log.push('閘門沒有動作，馬達也沒有聲音。');
  return true;
}

export function reseat(state) {
  const a = actionAt(state, 'motor');
  if (!a?.ok) return false;
  state.connector = 'ok';
  state.touched = true;
  state.log.push('拔下再插緊馬達接頭。');
  circuitChanged(state);
  return true;
}

export function complete(state) {
  if (!state.open || state.gate < 1 || state.done) return false;
  state.done = true;
  state.log.push('完成：閘門開啟，首班車靠站，旅客可以下車了。');
  return true;
}

/** 依讀數找出斷點：前一點有電、這一點沒電。回傳斷掉的那一段，例如 { from:'T2', to:'T3' }。 */
export function findBreak(state) {
  for (let i = 1; i < POINTS.length; i++) {
    const prev = state.readings[POINTS[i - 1]], here = state.readings[POINTS[i]];
    if (prev === true && here === false) return { from: POINTS[i - 1], to: POINTS[i] };
  }
  return null;
}

/** 斷在哪一段，就是那段中間的零件；T2→T3 這段在開關關著時本來就沒電。 */
const SEGMENT = {
  T2: { part: 'fuse', name: '保險絲匣' },
  T3: { part: 'relay', name: '繼電器匣' },
  T4: { part: 'connector', name: '馬達接頭' },
};

/** 零件匣在哪裡（給滑鼠指向的提示用）。 */
export function whereIs(state, id) {
  if (state.hand === id) return '機器人手上';
  const place = PLACES.find((p) => state.at[p] === id);
  return place ? PLACE_NAME[place] : '';
}

const emptyPlace = (state, places) => places.find((p) => !state.at[p]);

/** 維修提示：依目前進度，告訴玩家下一步。 */
export function repairHint(state) {
  if (state.open) return '閘門打開了。走到閘門前按 E 上月台。';
  const hold = state.hand ? `手上拿著${itemName(state, state.hand)}。` : '';

  // 手上拿著零件匣：壞的放回收推車，好的插回槽裡
  if (state.hand) {
    const type = state.items[state.hand].type;
    const bay = type === 'fuse' ? 'fuseBay' : 'relayBay';
    const original = type === 'fuse' ? 'F1' : 'R1';
    if (state.found === type && state.hand === original) {
      return `${hold}這是壞掉的${TYPE_NAME[type]}。放到回收推車的空格，再從備品推車拿新的${TYPE_NAME[type]}插進${PLACE_NAME[bay]}。`;
    }
    if (!state.at[bay]) return `${hold}插進配電櫃的${PLACE_NAME[bay]}。`;
    return `${hold}${PLACE_NAME[bay]}已經有零件匣了，先放到推車的空格。`;
  }

  // 槽空著：補上零件匣（確定壞的是這種零件就用備品，不然插回原本那個）
  for (const bay of ['fuseBay', 'relayBay']) {
    if (state.at[bay]) continue;
    const type = BAY_TYPE[bay];
    const original = type === 'fuse' ? 'F1' : 'R1';
    const ready = PLACES.filter((p) => !isBay(p) && state.at[p] && state.items[state.at[p]].type === type);
    const want = state.found === type
      ? ready.find((p) => state.at[p] !== original)
      : ready.find((p) => state.at[p] === original) ?? ready[0];
    return `${PLACE_NAME[bay]}空著。${want ? `從${PLACE_NAME[want]}拿起${itemName(state, state.at[want])}，插進${PLACE_NAME[bay]}。` : ''}`;
  }

  if (!state.tried) return '先到閘門旁的開關台按 E 打開閘門開關，看看閘門會不會動。';

  const brk = findBreak(state);
  if (brk) {
    const seg = SEGMENT[brk.to];
    const between = `${POINT_NAME[brk.from]}有電、${POINT_NAME[brk.to]}沒電`;
    if (brk.to === 'T3' && !state.switchOn) {
      return `${between}，但閘門開關關著，繼電器本來就不會導通。先打開閘門開關，再量一次${POINT_NAME.T3}。`;
    }
    if (seg.part === 'connector') {
      return `${between}：電斷在繼電器和馬達之間的接頭。到馬達箱按 E，把馬達接頭拔下再插緊。`;
    }
    const bay = seg.part === 'fuse' ? 'fuseBay' : 'relayBay';
    return `${between}：電斷在${seg.name}。到配電櫃抽出${PLACE_NAME[bay]}的${seg.name}，放到回收推車，換上備品推車上的新${seg.name}。`;
  }

  if (!state.switchOn) {
    return '閘門開關關著，繼電器不會導通。量電之前先到開關台打開閘門開關。';
  }
  // 沿線往下量：找第一個還沒量、或前一點有電的點
  const next = POINTS.find((p) => state.readings[p] === null);
  if (state.readings.T4 === true) return '馬達端子有電，閘門應該要動了。再到開關台關掉、重新打開開關試試。';
  if (next) {
    const spotName = { T1: '配電櫃左端的電源入口', T2: '保險絲槽前', T3: '繼電器槽前', T4: '閘門右邊的馬達箱' }[next];
    const lead = next === 'T1'
      ? '閘門不動，表示電在半路斷了。用測電筆沿線逐點量，從電源開始。'
      : `${POINT_NAME[POINTS[POINTS.indexOf(next) - 1]]}有電，繼續往下一點量。`;
    return `${lead}走到${spotName}按 Q 量${POINT_NAME[next]}（${next}）。`;
  }
  return '沿線逐點按 Q 量電，找出「前一點有電、這一點沒電」的位置。';
}

/** 畫面上方的目標與提示。 */
export function objective(state, { nearMachine, nearExit }) {
  if (state.done) return { title: '閘門已開啟', hint: '首班車正在靠站。' };
  if (state.open && state.gate < 1) return { title: '閘門開啟中', hint: '等閘門完全打開。' };
  if (state.open) {
    return nearExit
      ? { title: '按 E 走上月台', hint: '' }
      : { title: '走到打開的閘門', hint: '閘門已經打開，可以上月台了。' };
  }
  if (nearMachine || state.touched) return { title: '修好月台閘門', hint: repairHint(state) };
  return { title: '查看不動的月台閘門', hint: '委託單：閘門完全不動。電從左邊的配電櫃沿著牆上的線槽送到閘門馬達。' };
}

/** 故障的零件名稱（完成後在紀錄頁顯示）。 */
export const faultPart = (state) => FAULT_PART[state.fault];
