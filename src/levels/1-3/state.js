// 關卡 1-3 平台導軌軸承：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 升降平台靠後牆的四根導軌上下，每根導軌有一座軸承座。每次開局隨機一座的軸承磨損，
// 平台運轉時發出刺耳的摩擦聲。玩家在控制台打開「試運轉」（導軌滾輪原地空轉，平台不升降），
// 站在每座軸承座前用聽診器（Q）聽，找出磨損的那座。
//
// 軸承座由外到內是：護蓋 → 固定環 → 軸承。拆的時候從外往內一件一件拿下來，裝回時反過來。
// 護蓋只要有軸承就裝得上，所以可能漏裝固定環；這時試運轉會出現喀啦喀啦的鬆動聲，
// 聽診器聽得出是哪一座，要拆開補裝。拆裝時試運轉必須關著。
//
// 拆下來的護蓋、固定環放工作推車；零件推車上有一顆備品軸承，另一格空著放換下來的軸承。
// 推車的四個格位什麼零件都能放。

export const COLUMNS = ['c1', 'c2', 'c3', 'c4'];
export const COLUMN_NO = { c1: 1, c2: 2, c3: 3, c4: 4 };
/** 軸承座裡由內到外的三層。 */
export const LAYERS = ['bearing', 'ring', 'cover'];
export const LAYER_NAME = { bearing: '軸承', ring: '固定環', cover: '護蓋' };
export const CARTS = ['workL', 'workR', 'partsL', 'partsR'];
export const CART_NAME = {
  workL: '工作推車左格', workR: '工作推車右格',
  partsL: '零件推車左格', partsR: '零件推車右格',
};
/** 所有放零件的位置：每座軸承座三層（例如 'c2.ring'）加上推車四格。 */
export const PLACES = [...COLUMNS.flatMap((c) => LAYERS.map((l) => `${c}.${l}`)), ...CARTS];
const slot = (col, layer) => `${col}.${layer}`;
const isColumn = (spot) => COLUMNS.includes(spot);

export const placeName = (place) => {
  if (CART_NAME[place]) return CART_NAME[place];
  const [col, layer] = place.split('.');
  return `第 ${COLUMN_NO[col]} 座的${LAYER_NAME[layer]}位置`;
};

/** 聽診結果。 */
export const SOUND = {
  smooth: { text: '平順', cls: 'ok', log: '運轉平順，振動很小' },
  grind: { text: '摩擦', cls: 'bad', log: '刺耳的摩擦聲，振動很大' },
  loose: { text: '鬆動', cls: 'bad', log: '喀啦喀啦的鬆動聲，振動變大' },
};

/** worn：磨損的是第幾座（1–4），不給就隨機。 */
export function createState({ worn, random = Math.random } = {}) {
  const w = worn ?? 1 + Math.floor(random() * 4);
  const at = Object.fromEntries(PLACES.map((p) => [p, null]));
  const items = {};
  for (const col of COLUMNS) {
    const n = COLUMN_NO[col];
    at[slot(col, 'bearing')] = `B${n}`;
    at[slot(col, 'ring')] = `R${n}`;
    at[slot(col, 'cover')] = `C${n}`;
    items[`B${n}`] = { type: 'bearing', worn: n === w };
    items[`R${n}`] = { type: 'ring' };
    items[`C${n}`] = { type: 'cover' };
  }
  at.partsL = 'S';
  items.S = { type: 'bearing', worn: false };
  return {
    worn: w,
    at,
    items,
    hand: null,
    drive: false, // 試運轉（導軌滾輪原地空轉）
    ran: false, // 打開過試運轉
    // 最近一次聽診結果：'smooth'／'grind'／'loose'；null 還沒聽或拆裝過之後失效
    readings: { c1: null, c2: null, c3: null, c4: null },
    found: null, // 聽出磨損的軸承編號
    looseFound: null, // 聽出少了固定環的那座
    touched: false,
    fixed: false, // 試運轉確認四座都正常
    lift: 0, // 完成演出：平台上升進度（畫面推進）
    done: false,
    log: ['委託單（調度機 藍-01）：通往上層的升降平台一升降就發出刺耳的摩擦聲。'],
  };
}

export function itemName(state, id) {
  if (id === 'S') return '備品軸承 S';
  const type = state.items[id].type;
  return `${LAYER_NAME[type]} ${id}`;
}

/** 某座軸承座目前的狀況：缺什麼、軸承好不好。 */
export function columnSound(state, col) {
  const b = state.at[slot(col, 'bearing')];
  if (b && state.items[b].worn) return 'grind';
  if (!state.at[slot(col, 'ring')]) return 'loose';
  return 'smooth';
}

const missingCover = (state) => COLUMNS.find((c) => !state.at[slot(c, 'cover')]);
const topLayer = (state, col) => [...LAYERS].reverse().find((l) => state.at[slot(col, l)]) ?? null;

/**
 * 機器人站在某個定點、按某個鍵（'e' 操作、'q' 聽診）時會做什麼。
 * 回傳 { kind, label, ok }；ok 為 false 時只顯示原因。沒有可做的事回傳 null。
 */
export function actionAt(state, spot, key = 'e') {
  if (state.fixed || state.done) return null;
  const hold = state.hand ? itemName(state, state.hand) : null;
  if (key === 'q') {
    if (!isColumn(spot)) return null;
    if (hold) return { kind: 'listen', label: `先放下${hold}才能聽診`, ok: false };
    if (!state.drive) return { kind: 'listen', label: '試運轉沒開，聽不到聲音', ok: false };
    return { kind: 'listen', label: `聽診第 ${COLUMN_NO[spot]} 座軸承`, ok: true };
  }
  if (spot === 'console') {
    if (hold) return { kind: 'drive', label: `先放下${hold}`, ok: false };
    if (state.drive) return { kind: 'drive', label: '關閉試運轉', ok: true };
    const open = missingCover(state);
    if (open) return { kind: 'drive', label: `第 ${COLUMN_NO[open]} 座的護蓋還沒裝回，不能試運轉`, ok: false };
    return { kind: 'drive', label: '打開試運轉', ok: true };
  }
  if (isColumn(spot)) {
    const no = COLUMN_NO[spot];
    if (state.drive) return { kind: 'take', label: '先關閉試運轉才能拆裝', ok: false };
    if (!hold) {
      const layer = topLayer(state, spot);
      if (!layer) return { kind: 'take', label: `第 ${no} 座已經拆空了`, ok: false };
      return { kind: 'take', label: `拆下${layer === 'bearing' ? '軸承' : LAYER_NAME[layer]}（第 ${no} 座）`, ok: true };
    }
    const type = state.items[state.hand].type;
    const has = (l) => !!state.at[slot(spot, l)];
    const why = (() => {
      if (has(type)) return `第 ${no} 座已經有${LAYER_NAME[type]}`;
      if (type === 'bearing') return has('cover') ? '護蓋擋住了，先拆下護蓋' : has('ring') ? '固定環擋住了，先拆下固定環' : null;
      if (type === 'ring') return !has('bearing') ? '先裝軸承' : has('cover') ? '護蓋擋住了，先拆下護蓋' : null;
      return !has('bearing') ? '先裝軸承' : null; // 護蓋：有軸承就裝得上（可能漏裝固定環）
    })();
    if (why) return { kind: 'put', label: why, ok: false };
    return { kind: 'put', label: `裝上${hold}（第 ${no} 座）`, ok: true };
  }
  if (!CARTS.includes(spot)) return null;
  const here = state.at[spot];
  if (!hold) {
    if (!here) return { kind: 'take', label: `${CART_NAME[spot]}是空的`, ok: false };
    return { kind: 'take', label: `拿起${itemName(state, here)}`, ok: true };
  }
  if (here) return { kind: 'put', label: `${CART_NAME[spot]}已經有${itemName(state, here)}`, ok: false };
  return { kind: 'put', label: `放下${hold}（${CART_NAME[spot]}）`, ok: true };
}

/** 拿起零件：在軸承座拿最外層，在推車拿那一格。成功回傳 { id, place }。 */
export function take(state, spot) {
  const a = actionAt(state, spot);
  if (!a?.ok || a.kind !== 'take') return null;
  const place = isColumn(spot) ? slot(spot, topLayer(state, spot)) : spot;
  const id = state.at[place];
  state.at[place] = null;
  state.hand = id;
  state.touched = true;
  if (isColumn(spot)) {
    state.readings[spot] = null;
    state.log.push(`拆下：第 ${COLUMN_NO[spot]} 座的${LAYER_NAME[state.items[id].type]} ${id}`);
  }
  return { id, place };
}

/** 放下手上的零件：在軸承座裝到對應的那一層，在推車放到那一格。成功回傳 { id, place }。 */
export function put(state, spot) {
  const a = actionAt(state, spot);
  if (!a?.ok || a.kind !== 'put') return null;
  const id = state.hand;
  const place = isColumn(spot) ? slot(spot, state.items[id].type) : spot;
  state.at[place] = id;
  state.hand = null;
  if (isColumn(spot)) {
    state.readings[spot] = null;
    state.log.push(`裝上：第 ${COLUMN_NO[spot]} 座的${LAYER_NAME[state.items[id].type]} ${id}`);
  }
  return { id, place };
}

/** 控制台：打開／關閉試運轉。打開時四座都正常就算修好。 */
export function toggleDrive(state) {
  const a = actionAt(state, 'console');
  if (!a?.ok) return false;
  state.drive = !state.drive;
  if (!state.drive) {
    state.log.push('試運轉：關閉');
    return true;
  }
  state.ran = true;
  for (const c of COLUMNS) state.readings[c] = null;
  const sounds = COLUMNS.map((c) => columnSound(state, c));
  if (sounds.every((s) => s === 'smooth')) {
    state.fixed = true;
    state.log.push('試運轉：導軌安靜平順，四座軸承都正常。升降平台恢復運作。');
    return true;
  }
  const heard = [];
  if (sounds.includes('grind')) heard.push('刺耳的摩擦聲');
  if (sounds.includes('loose')) heard.push('喀啦喀啦的鬆動聲');
  state.log.push(`試運轉：導軌傳出${heard.join('，還有')}。`);
  return true;
}

/** 聽診某座軸承（試運轉中）。 */
export function listen(state, col) {
  const a = actionAt(state, col, 'q');
  if (!a?.ok) return null;
  const s = columnSound(state, col);
  state.readings[col] = s;
  state.touched = true;
  state.log.push(`聽診：第 ${COLUMN_NO[col]} 座，${SOUND[s].log}。`);
  if (s === 'grind') {
    state.found = state.at[slot(col, 'bearing')];
    state.log.push(`判斷：第 ${COLUMN_NO[col]} 座的軸承 ${state.found} 磨損，要換備品。`);
  }
  if (s === 'loose') {
    state.looseFound = col;
    state.log.push(`判斷：第 ${COLUMN_NO[col]} 座的軸承沒有固定好，少了固定環。`);
  }
  return s;
}

/** 修好之後站上平台按 E：平台上升，完成。 */
export function complete(state) {
  if (!state.fixed || state.done || state.hand) return false;
  state.done = true;
  state.log.push('完成：升降平台恢復運作，搭平台上樓。');
  return true;
}

/** 零件在哪裡（給滑鼠指向的提示用）。 */
export function whereIs(state, id) {
  if (state.hand === id) return '機器人手上';
  const place = PLACES.find((p) => state.at[p] === id);
  return place ? placeName(place) : '';
}

const emptyCart = (state) => CARTS.find((p) => !state.at[p]);
const freeBearing = (state) => {
  const p = CARTS.find((c) => state.at[c] && state.items[state.at[c]].type === 'bearing' && !state.items[state.at[c]].worn);
  return p ? { place: p, id: state.at[p] } : null;
};
const cartWith = (state, type) => CARTS.find((c) => state.at[c] && state.items[state.at[c]].type === type);

/** 維修提示：依目前進度，告訴玩家下一步。 */
export function repairHint(state) {
  if (state.fixed) return '修好了。走上升降平台，在平台上按 E 搭平台上樓。';
  const hold = state.hand ? `手上拿著${itemName(state, state.hand)}。` : '';

  // 拿著東西
  if (state.hand) {
    const it = state.items[state.hand];
    if (it.type === 'bearing' && it.worn && state.found === state.hand) {
      return `${hold}這是磨損的軸承。放到推車的空格（${CART_NAME[emptyCart(state)] ?? '先騰出一格'}），再拿備品軸承裝回去。`;
    }
    // 正在拆磨損那座：拆下來的護蓋、固定環先放工作推車，不是裝回去
    const wornCol = COLUMNS.find((c) => state.found && state.at[slot(c, 'bearing')] === state.found);
    if (wornCol && it.type !== 'bearing' && !state.at[slot(wornCol, it.type)]) {
      const free = ['workL', 'workR'].find((p) => !state.at[p]) ?? emptyCart(state);
      return `${hold}第 ${COLUMN_NO[wornCol]} 座還要繼續拆，先放到推車空格（${free ? CART_NAME[free] : '先騰出一格'}）。`;
    }
    const open = COLUMNS.find((c) => !state.at[slot(c, 'bearing')] || !state.at[slot(c, 'ring')] || !state.at[slot(c, 'cover')]);
    if (open) {
      const n = COLUMN_NO[open];
      const want = !state.at[slot(open, 'bearing')] ? 'bearing' : !state.at[slot(open, 'ring')] ? 'ring' : 'cover';
      if (it.type === want) return `${hold}裝到第 ${n} 座。`;
      return `${hold}第 ${n} 座現在要裝的是${LAYER_NAME[want]}，先把手上的放到推車空格。`;
    }
    return `${hold}放到推車的空格。`;
  }

  // 試運轉開著：還沒找到就聽診，找到了就關掉去拆
  if (state.drive) {
    const bad = COLUMNS.find((c) => state.readings[c] && state.readings[c] !== 'smooth');
    if (bad) return `第 ${COLUMN_NO[bad]} 座有問題。回控制台關閉試運轉，再到第 ${COLUMN_NO[bad]} 座依序拆開。`;
    return '導軌在響。到四座軸承座前按 Q（或右鍵點軸承座）聽診，找出聲音不對的那座。';
  }
  if (!state.ran) return '先到控制台按 E 打開試運轉，聽聽看導軌哪裡有聲音。';

  // 有一座沒裝好：缺什麼補什麼（由內往外）
  for (const col of COLUMNS) {
    const n = COLUMN_NO[col];
    const b = state.at[slot(col, 'bearing')];
    const needBearingOut = b && state.items[b].worn && state.found === b;
    if (needBearingOut) {
      const top = topLayer(state, col);
      if (top !== 'bearing') return `第 ${n} 座的軸承磨損。先拆下最外面的${LAYER_NAME[top]}，放到工作推車。`;
      return `第 ${n} 座的護蓋和固定環拆下來了。現在抽出磨損的軸承 ${b}。`;
    }
    if (!b) {
      const spare = freeBearing(state);
      return `第 ${n} 座沒有軸承。${spare ? `到${CART_NAME[spare.place]}拿起${itemName(state, spare.id)}，裝進第 ${n} 座。` : ''}`;
    }
    if (!state.at[slot(col, 'ring')] && !state.at[slot(col, 'cover')]) {
      const p = cartWith(state, 'ring');
      return `第 ${n} 座要反序裝回：先裝固定環${p ? `（在${CART_NAME[p]}）` : ''}，再裝護蓋。`;
    }
    if (!state.at[slot(col, 'ring')] && state.looseFound === col) {
      return `第 ${n} 座少了固定環。拆下護蓋，裝上固定環，再把護蓋裝回去。`;
    }
    if (!state.at[slot(col, 'cover')]) {
      const p = cartWith(state, 'cover');
      return `第 ${n} 座還沒裝護蓋${p ? `，護蓋在${CART_NAME[p]}` : ''}。`;
    }
  }
  return state.found || state.looseFound
    ? '四座都裝好了。回控制台打開試運轉確認。'
    : '回控制台打開試運轉，再到軸承座前按 Q 聽診。';
}

export function objective(state, { nearMachine, onDeck }) {
  if (state.done) return { title: '平台上升中', hint: '升降平台恢復運作。' };
  if (state.fixed) {
    return onDeck
      ? { title: '按 E 搭平台上樓', hint: '' }
      : { title: '走上升降平台', hint: '導軌修好了，站上平台就能搭上樓。' };
  }
  if (nearMachine || state.touched || state.ran) return { title: '修好平台導軌', hint: repairHint(state) };
  return { title: '查看會響的升降平台', hint: '委託單：平台一升降就發出刺耳的摩擦聲。控制台在平台左邊。' };
}

/** 磨損的軸承（完成後在紀錄頁顯示）。 */
export const faultPart = (state) => `第 ${state.worn} 座的軸承 B${state.worn}`;
