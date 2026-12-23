// 關卡 4-2 離合器組：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 4-1 接軌後，聯軸器的離合器組一出力就打滑。離合器組套在一根朝前的軸上，從裡到外五層：
// 摩擦片、鋼片、摩擦片、壓板、端蓋。拆要從最外層（端蓋）開始，一層一層往外抽，掛到零件架上；
// 裝回去要照原本的順序從最裡層開始。
//
// 摩擦片用久了會變薄，新品 3.00 mm，低於 2.60 mm 就要換。測厚規（Q）只能量掛在零件架上的
// 摩擦片（裝在軸上量不到）。開局兩片裡有一片或兩片磨薄了；零件架上有三片備品，但其中一片是
// 混進來的舊品，也低於容許值：備品也要量。量出太薄的丟進報廢箱，換上量過的好片，順序裝回，
// 在控制台試接合，不打滑就修好了。

export const LIMIT = 2.6; // 摩擦片容許的最小厚度（mm）
export const NEW_THICK = 3.0;
export const LAYERS = ['l1', 'l2', 'l3', 'l4', 'l5']; // l1 最裡層，l5 最外層
export const ORDER = { l1: 'friction', l2: 'steel', l3: 'friction', l4: 'plate', l5: 'cover' };
export const LAYER_NO = Object.fromEntries(LAYERS.map((l, i) => [l, i + 1]));
export const RACK = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'];
export const RACK_NO = Object.fromEntries(RACK.map((r, i) => [r, i + 1]));
export const PLACES = [...LAYERS, ...RACK];
export const KIND_NAME = { friction: '摩擦片', steel: '鋼片', plate: '壓板', cover: '端蓋' };
const isLayer = (p) => LAYERS.includes(p);

const WORN = [2.31, 2.38, 2.44, 2.49];
const GOOD = [2.72, 2.78, 2.84];

/**
 * puzzle：{ a, b: 開局兩片摩擦片的厚度（a 在第 3 層、b 在第 1 層）, spares: 三片備品的厚度（零件架第 6–8 格） }；
 * 不給就用 random 產生：一片或兩片磨薄，備品兩片好的、一片混進來的舊品。
 */
export function createState({ puzzle, random = Math.random } = {}) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  let a = puzzle?.a, b = puzzle?.b, spares = puzzle?.spares;
  if (a == null || b == null) {
    const worn = pick(['a', 'b', 'ab']);
    a = worn.includes('a') ? pick(WORN) : pick(GOOD);
    b = worn.includes('b') ? pick(WORN) : pick(GOOD);
  }
  if (!spares) {
    spares = [NEW_THICK, 2.97, pick(WORN)];
    for (let i = spares.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [spares[i], spares[j]] = [spares[j], spares[i]];
    }
  }

  const items = {};
  const at = Object.fromEntries(PLACES.map((p) => [p, null]));
  const add = (id, kind, place, name, thick = null) => {
    items[id] = { kind, name, thick, measured: false };
    at[place] = id;
  };
  add('fa', 'friction', 'l3', '摩擦片 A', a);
  add('st', 'steel', 'l2', '鋼片');
  add('fb', 'friction', 'l1', '摩擦片 B', b);
  add('pl', 'plate', 'l4', '壓板');
  add('cv', 'cover', 'l5', '端蓋');
  spares.forEach((t, i) => add(`s${i + 1}`, 'friction', RACK[5 + i], `備品 ${i + 1}`, t));

  return {
    items,
    at,
    bin: [], // 報廢箱裡的摩擦片
    hand: null,
    tests: 0,
    result: null, // 最近一次試接合：'slip' 打滑、'jam' 順序錯卡住、'ok'
    fixed: false,
    touched: false,
    done: false,
    log: ['委託單（老維修機 灰-03）：轉子接上了，可是聯軸器的離合器組一出力就打滑，送不出電。'],
  };
}

export const isWorn = (item) => item.kind === 'friction' && item.thick < LIMIT - 1e-9;
export const thickText = (t) => `${t.toFixed(2)} mm`;
export const placeName = (p) => (isLayer(p) ? `離合器組第 ${LAYER_NO[p]} 層` : `零件架第 ${RACK_NO[p]} 格`);

/** 零件的名稱；量過的摩擦片帶厚度。 */
export function itemName(state, id) {
  const it = state.items[id];
  if (it.kind !== 'friction' || !it.measured) return it.name;
  return `${it.name}（${thickText(it.thick)}${isWorn(it) ? '，太薄' : ''}）`;
}

/** 離合器組最外面的一層（拆的時候拿這層）；空的回傳 null。 */
export const topLayer = (state) => [...LAYERS].reverse().find((l) => state.at[l]) ?? null;
/** 下一個要裝的位置（最裡面的空層）；裝滿回傳 null。 */
export const nextLayer = (state) => LAYERS.find((l) => !state.at[l]) ?? null;
const emptyRack = (state) => RACK.find((r) => !state.at[r]) ?? null;

/** 機器人站在某個定點、按 E 或 Q 時會做什麼。回傳 { kind, label, ok }；沒事可做回傳 null。 */
export function actionAt(state, spot, key = 'e') {
  if (state.fixed || state.done) return null;
  const hold = state.hand ? itemName(state, state.hand) : null;
  if (key === 'q') {
    if (spot === 'pack') return { kind: 'measure', label: '裝在軸上量不到：先拆下來掛到零件架', ok: false };
    if (!RACK.includes(spot)) return null;
    const id = state.at[spot];
    if (hold) return { kind: 'measure', label: `先放下${hold}才能量`, ok: false };
    if (!id) return { kind: 'measure', label: `零件架第 ${RACK_NO[spot]} 格是空的`, ok: false };
    if (state.items[id].kind !== 'friction') return { kind: 'measure', label: `${state.items[id].name}不用量厚度，只量摩擦片`, ok: false };
    return { kind: 'measure', label: `用測厚規量${state.items[id].name}`, ok: true };
  }
  if (spot === 'console') {
    if (hold) return { kind: 'test', label: `先放下${hold}`, ok: false };
    const miss = nextLayer(state);
    if (miss) return { kind: 'test', label: `離合器組少了第 ${LAYER_NO[miss]} 層，不能試接合`, ok: false };
    return { kind: 'test', label: '試接合', ok: true };
  }
  if (spot === 'bin') {
    if (!hold) return { kind: 'scrap', label: '報廢箱：把量過太薄的摩擦片丟進來', ok: false };
    const it = state.items[state.hand];
    if (it.kind !== 'friction') return { kind: 'scrap', label: `${it.name}沒有壞，不用報廢`, ok: false };
    if (!it.measured) return { kind: 'scrap', label: `${it.name}還沒量過：先掛到零件架用測厚規量`, ok: false };
    if (!isWorn(it)) return { kind: 'scrap', label: `${it.name}還在容許值內（${thickText(LIMIT)} 以上），不用報廢`, ok: false };
    return { kind: 'scrap', label: `把${it.name}丟進報廢箱`, ok: true };
  }
  if (spot === 'pack') {
    if (!hold) {
      const top = topLayer(state);
      if (!top) return { kind: 'take', label: '離合器組拆空了', ok: false };
      return { kind: 'take', label: `拆下${state.items[state.at[top]].name}（第 ${LAYER_NO[top]} 層）`, ok: true };
    }
    const next = nextLayer(state);
    if (!next) return { kind: 'put', label: '離合器組已經裝滿了', ok: false };
    return { kind: 'put', label: `把${hold}裝到第 ${LAYER_NO[next]} 層`, ok: true };
  }
  if (!RACK.includes(spot)) return null;
  const here = state.at[spot];
  if (!hold) {
    if (!here) return { kind: 'take', label: `零件架第 ${RACK_NO[spot]} 格是空的`, ok: false };
    return { kind: 'take', label: `拿起${itemName(state, here)}（第 ${RACK_NO[spot]} 格）`, ok: true };
  }
  if (here) return { kind: 'put', label: `第 ${RACK_NO[spot]} 格已經有${itemName(state, here)}`, ok: false };
  return { kind: 'put', label: `把${hold}掛到第 ${RACK_NO[spot]} 格`, ok: true };
}

/** 定點換成實際的位置：離合器組前拿最外層、放最裡面的空層。 */
export function placeOf(state, spot, kind) {
  if (spot !== 'pack') return spot;
  return kind === 'take' ? topLayer(state) : nextLayer(state);
}

/** 拿起零件。成功回傳 { id, place }。 */
export function take(state, spot) {
  const a = actionAt(state, spot);
  if (!a?.ok || a.kind !== 'take') return null;
  const place = placeOf(state, spot, 'take');
  const id = state.at[place];
  state.at[place] = null;
  state.hand = id;
  state.touched = true;
  if (isLayer(place)) state.log.push(`拆下：第 ${LAYER_NO[place]} 層 ${state.items[id].name}。`);
  return { id, place };
}

/** 放下手上的零件。成功回傳 { id, place }。 */
export function put(state, spot) {
  const a = actionAt(state, spot);
  if (!a?.ok || a.kind !== 'put') return null;
  const place = placeOf(state, spot, 'put');
  const id = state.hand;
  state.at[place] = id;
  state.hand = null;
  if (isLayer(place)) state.log.push(`裝上：第 ${LAYER_NO[place]} 層 ${state.items[id].name}。`);
  return { id, place };
}

/** 丟進報廢箱。成功回傳零件 id。 */
export function scrap(state) {
  const a = actionAt(state, 'bin');
  if (!a?.ok) return null;
  const id = state.hand;
  state.bin.push(id);
  state.hand = null;
  state.log.push(`報廢：${state.items[id].name}（${thickText(state.items[id].thick)}）。`);
  return id;
}

/** 測厚規量零件架上的摩擦片。回傳厚度。 */
export function measure(state, spot) {
  const a = actionAt(state, spot, 'q');
  if (!a?.ok) return null;
  const it = state.items[state.at[spot]];
  it.measured = true;
  state.touched = true;
  const verdict = isWorn(it) ? `低於容許值 ${thickText(LIMIT)}，要換` : '在容許值內';
  const odd = it.name.startsWith('備品') && isWorn(it) ? '這片備品是混進來的舊品。' : '';
  state.log.push(`測厚：${it.name} ${thickText(it.thick)}，${verdict}。${odd}`);
  return it.thick;
}

/** 順序哪裡不對：回傳第一個裝錯的層；都對回傳 null。 */
export const misplaced = (state) => LAYERS.find((l) => state.at[l] && state.items[state.at[l]].kind !== ORDER[l]) ?? null;
const wornIn = (state) => LAYERS.filter((l) => state.at[l] && isWorn(state.items[state.at[l]]));

/** 控制台試接合。 */
export function test(state) {
  const a = actionAt(state, 'console');
  if (!a?.ok) return null;
  state.tests++;
  state.touched = true;
  const bad = misplaced(state);
  if (bad) {
    state.result = 'jam';
    state.log.push(`試接合：咔一聲卡住。第 ${LAYER_NO[bad]} 層應該是${KIND_NAME[ORDER[bad]]}，裝成了${KIND_NAME[state.items[state.at[bad]].kind]}。`);
    return state.result;
  }
  const worn = wornIn(state);
  if (worn.length) {
    state.result = 'slip';
    const grip = Math.round(100 - worn.length * 22 - (LIMIT - Math.min(...worn.map((l) => state.items[state.at[l]].thick))) * 60);
    state.log.push(`試接合：打滑，輸出軸只跟上 ${grip}% 的轉速，聞得到摩擦片燒焦的味道。`);
    return state.result;
  }
  state.result = 'ok';
  state.fixed = true;
  state.log.push('試接合：咬得很緊，輸出軸和轉子一起轉，不打滑。');
  return state.result;
}

/** 完成演出結束。 */
export function complete(state) {
  if (!state.fixed || state.done) return false;
  state.done = true;
  state.log.push('完成：離合器組接合，新轉子的電送進轉軌站。');
  return true;
}

export function whereIs(state, id) {
  if (state.hand === id) return '機器人手上';
  if (state.bin.includes(id)) return '報廢箱';
  const place = PLACES.find((p) => state.at[p] === id);
  return place ? placeName(place) : '';
}

// ---------- 提示 ----------

const usable = (state, id, layer) => {
  const it = state.items[id];
  if (it.kind !== ORDER[layer]) return false;
  return it.kind !== 'friction' || (it.measured && !isWorn(it));
};
/** 離合器組裡有沒有還要拆的：裝錯順序、沒量過或太薄的摩擦片在裡面（它上面的層都要先拆）。 */
const needStrip = (state) => LAYERS.some((l) => state.at[l] && !usable(state, state.at[l], l));
const unmeasured = (state) => RACK.find((r) => state.at[r] && state.items[state.at[r]].kind === 'friction' && !state.items[state.at[r]].measured);
const wornOnRack = (state) => RACK.find((r) => state.at[r] && isWorn(state.items[state.at[r]]) && state.items[state.at[r]].measured);

/** 維修提示：依目前進度，告訴玩家下一步。 */
export function repairHint(state) {
  if (state.done || state.fixed) return '離合器組不打滑了。';
  if (!state.tests && !state.touched) return '先到右邊的控制台按 E 試接合，看離合器組怎麼了。';
  const strip = needStrip(state);
  const next = nextLayer(state);
  if (state.hand) {
    const id = state.hand, it = state.items[id], r = emptyRack(state);
    const toRack = `掛到零件架${r ? `第 ${RACK_NO[r]} 格` : '的空格'}`;
    if (it.kind === 'friction' && !it.measured) return `手上的${it.name}還沒量過：先${toRack}，再按 Q 用測厚規量。`;
    if (isWorn(it)) return `手上的${it.name}只有 ${thickText(it.thick)}，低於 ${thickText(LIMIT)}：丟進離合器組右邊的報廢箱。`;
    if (!strip && next && usable(state, id, next)) return `手上的${itemName(state, id)}裝回離合器組第 ${LAYER_NO[next]} 層。`;
    return `手上的${it.name}先${toRack}。`;
  }
  if (strip) {
    const top = topLayer(state);
    return `摩擦片要拆下來才量得到。離合器組前按 E 從最外層拆起：先拆${state.items[state.at[top]].name}（第 ${LAYER_NO[top]} 層），掛到零件架。`;
  }
  const um = unmeasured(state);
  if (um) return `零件架第 ${RACK_NO[um]} 格的${state.items[state.at[um]].name}還沒量：站到那一格前按 Q 用測厚規量（容許值 ${thickText(LIMIT)} 以上）。`;
  const wr = wornOnRack(state);
  if (wr) return `零件架第 ${RACK_NO[wr]} 格的${state.items[state.at[wr]].name}太薄：拿起來丟進報廢箱。`;
  if (next) {
    const src = RACK.find((r) => state.at[r] && usable(state, state.at[r], next));
    const need = KIND_NAME[ORDER[next]];
    const order = '從裡到外是摩擦片、鋼片、摩擦片、壓板、端蓋。';
    if (src) return `照順序裝回（${order}）第 ${LAYER_NO[next]} 層要裝${need}：拿零件架第 ${RACK_NO[src]} 格的${state.items[state.at[src]].name}。`;
    return `第 ${LAYER_NO[next]} 層要裝${need}，但零件架上沒有量過的好片。`;
  }
  return '五層都照順序裝好了。到控制台按 E 試接合。';
}

export function objective(state, { nearMachine }) {
  if (state.done || state.fixed) return { title: '離合器組接合了', hint: '新轉子的電送進轉軌站。' };
  if (nearMachine || state.touched) return { title: '修好打滑的離合器組', hint: repairHint(state) };
  return { title: '查看打滑的離合器組', hint: '委託單：聯軸器的離合器組一出力就打滑。控制台在離合器組右邊。' };
}
