// 汐環站點結構：每一關在站體剖面上的位置、從一間走到下一間的通道、過關進度。
// 這個檔案不碰 three.js，也不碰 DOM（進度的讀寫由呼叫端給 storage），可以單獨測試。
//
// 剖面（從正面看進去，和遊戲鏡頭同一個方向）：
//
//              ┌──────────── 汐環主艙 ────────────┐  ┌─ 轉軌站 ─┐
//   外壁甲板  [3-1]→[3-2]→[3-3]→[3-4]→[步橋]→[艙頂]→[艙口]
//               ↑ 爬梯、艙頂艙口                         ↓ 爬梯
//   上層      [2-4]←[2-3]←[2-2]←[2-1]←[1-4]   [4-2]←[4-1]
//                                       ↑ 升降平台 ↓ 升降平台
//   下層      [機房] [服務艙]→[1-1]→[1-2]→[1-3]   [4-3]→[4-4]
//
// 同一層靠前方走道旁的側門相連；↑ ↓ 是升降平台和爬梯。
// 轉軌站是接在主艙右邊的另一個艙段（MODULES），外壁甲板經過步橋走到它的艙頂，從艙口爬下去。
//
// 配置以概念圖 docs/handoff/reference/scene-previews/01-station-overview.png 為準。
// 房間規格（docs/handoff/station-layout.md）：每間寬 12 m（牆內 ±5.9），一欄一間，
// 相鄰房間共用側牆；一層高 4 m。

export const COLS = 7;
export const ROOM_PITCH = 12; // 相鄰兩間的中心距（公尺）
export const DECK_HEIGHT = 4;

export const DECKS = [
  { id: 'outer', name: '外壁甲板', row: 0, outside: true },
  { id: 'upper', name: '上層', row: 1 },
  { id: 'lower', name: '下層', row: 2 },
];

/** 艙段：剖面上各自包一個外殼的幾欄（外壁甲板在殼頂上，不算在殼裡）。 */
export const MODULES = [
  { id: 'main', name: '汐環主艙', cols: [0, 4] },
  // gap：和左邊艙段之間往右多空幾公尺（031：兩個端殼外側之間空 3 m，外壁甲板用連絡步橋接起來）
  { id: 'transfer', name: '轉軌站', cols: [5, 6], gap: 5.2 },
];

/**
 * 房間：有 level 的是關卡；沒有的是背景房間（不能玩）。
 * planned：企劃中、還沒做的關卡，地圖上畫虛線。
 */
export const ROOMS = [
  { id: 'machine', deck: 'lower', col: 0, name: '機房' },
  { id: 'service', deck: 'lower', col: 1, name: '服務艙' },
  { id: '1-1', level: true, deck: 'lower', col: 2 },
  { id: '1-2', level: true, deck: 'lower', col: 3 },
  { id: '1-3', level: true, deck: 'lower', col: 4 },
  { id: '1-4', level: true, deck: 'upper', col: 4 },
  { id: '2-1', level: true, deck: 'upper', col: 3 },
  { id: '2-2', level: true, deck: 'upper', col: 2 },
  { id: '2-3', level: true, deck: 'upper', col: 1 },
  { id: '2-4', level: true, deck: 'upper', col: 0 },
  { id: '3-1', level: true, deck: 'outer', col: 0 },
  { id: '3-2', level: true, deck: 'outer', col: 1 },
  { id: '3-3', level: true, deck: 'outer', col: 2 },
  { id: '3-4', level: true, deck: 'outer', col: 3 },
  { id: 'catwalk', deck: 'outer', col: 4, name: '連絡步橋' },
  { id: 'roof', deck: 'outer', col: 5, name: '轉軌站艙頂' },
  { id: 'hatch', deck: 'outer', col: 6, name: '艙頂艙口' },
  { id: '4-1', level: true, deck: 'upper', col: 6 },
  { id: '4-2', level: true, deck: 'upper', col: 5 },
  { id: '4-3', level: true, planned: true, deck: 'lower', col: 5, name: '轉軌橋液壓' },
  { id: '4-4', level: true, planned: true, deck: 'lower', col: 6, name: '轉軌控制板' },
];

/**
 * 路線：依遊玩順序，每一段是相鄰的兩間（同一層左右相鄰，或同一欄上下相鄰）。
 * 照概念圖 docs/handoff/reference/scene-previews/01-station-overview.png：同一層的房間靠前方走道旁
 * 的側門相連（下層、外壁往右走，上層往左走）；1-3 的升降平台上到上層，2-4 左端的爬梯爬上艙頂。
 * kind：door 側門、lift 升降平台、ladder 艙口（爬梯，有 at 的另有艙口升降台）、walk 外壁甲板步道（沒有門）。
 * via 是通往下一間的東西；側門在上一間修好後才打開。
 */
export const LINKS = [
  { from: 'service', to: '1-1', kind: 'door', via: '服務艙的側門' },
  { from: '1-1', to: '1-2', kind: 'door', via: '側門（1-1 的平台升起、過得了維修溝才到得了）' },
  { from: '1-2', to: '1-3', kind: 'door', via: '側門（閘門修好、月台送電後打開）' },
  // slab：上面那間地板下的樓板（023 deck-slab-lift，開口給平台穿過，開口邊有護欄）
  { from: '1-3', to: '1-4', kind: 'lift', via: '升降平台，載機器人上到上層', slab: 'deck-slab-lift' },
  { from: '1-4', to: '2-1', kind: 'door', via: '側門（備援電池供電後打開）' },
  { from: '2-1', to: '2-2', kind: 'door', via: '側門（貨運升降機恢復後打開）' },
  { from: '2-2', to: '2-3', kind: 'door', via: '側門（輸送帶恢復後打開）' },
  { from: '2-3', to: '2-4', kind: 'door', via: '側門（分揀機械臂恢復後打開）' },
  // at：艙口中心（房間座標，上下兩間同一個 x、z；023 deck-slab-hatch）。機器人搭艙口升降台（hatch-lift）上去，爬梯給人用
  { from: '2-4', to: '3-1', kind: 'ladder', via: '左端的艙口升降台，上到外壁', at: { x: -5.1, z: -1.6 } },
  { from: '3-1', to: '3-2', kind: 'walk', via: '外壁甲板步道' },
  { from: '3-2', to: '3-3', kind: 'walk', via: '外壁甲板步道' },
  { from: '3-3', to: '3-4', kind: 'walk', via: '外壁甲板步道' },
  { from: '3-4', to: 'catwalk', kind: 'walk', via: '連絡步橋（外壁線束修好、步橋的燈亮起後）' },
  { from: 'catwalk', to: 'roof', kind: 'walk', via: '連絡步橋，走到轉軌站的艙頂' },
  { from: 'roof', to: 'hatch', kind: 'walk', via: '艙頂步道' },
  // 轉軌站艙頂右端的艙口：023 的艙口組件左右鏡像（mirror），升降台往下開到 4-1
  { from: 'hatch', to: '4-1', kind: 'ladder', via: '艙頂艙口的升降台，下到轉軌站', at: { x: 5.1, z: -0.4 }, mirror: true },
  { from: '4-1', to: '4-2', kind: 'door', via: '側門（兩組轉子同步接軌後打開）' },
  { from: '4-2', to: '4-3', kind: 'lift', via: '升降平台，下到轉軌站下層' },
  { from: '4-3', to: '4-4', kind: 'door', via: '側門（轉軌橋推到底後打開）' },
];

export const roomById = (id) => ROOMS.find((r) => r.id === id) ?? null;
export const moduleOf = (room) => MODULES.find((m) => room.col >= m.cols[0] && room.col <= m.cols[1]);

/** 路線上 id 以前（含 id）最近的一關；走到這段路要先修好它。開頭的服務艙回傳 null。 */
export function levelBefore(id) {
  const order = [LINKS[0].from, ...LINKS.map((l) => l.to)];
  for (let i = order.indexOf(id); i >= 0; i--) if (roomById(order[i]).level) return order[i];
  return null;
}
const deckOf = (room) => DECKS.find((d) => d.id === room.deck);

/** 房間在剖面格子上的位置：x 是欄、y 是列（外壁在最上面），單位是格。 */
export function cell(room) {
  return { x: room.col, y: deckOf(room).row };
}

/** 每間房在站體座標裡的偏移（公尺）：x 往右、y 往上。連續場景時各關的 group 擺在這裡。 */
export function worldOffset(id) {
  const r = roomById(id);
  if (!r) return null;
  const rows = DECKS.length - 1;
  return { x: colX(r.col), y: (rows - deckOf(r).row) * DECK_HEIGHT };
}

/** 第 col 欄的中心在站體座標的 x（欄 3 在 0；艙段之間有 gap 的往右多移）。 */
export function colX(col) {
  const gaps = MODULES.reduce((s, m) => s + (m.gap && col >= m.cols[0] ? m.gap : 0), 0);
  return (col - (COLS - 1) / 2) * ROOM_PITCH + gaps;
}

/** 兩間房是不是相鄰（共用一面側牆，或上下同一欄）。 */
export function adjacent(a, b) {
  const ca = cell(roomById(a)), cb = cell(roomById(b));
  return (ca.y === cb.y && Math.abs(ca.x - cb.x) === 1) || (ca.x === cb.x && Math.abs(ca.y - cb.y) === 1);
}

/** 從 a 走到 b 經過的房間（照 LINKS 的順序往後走）；走不到回傳 null。 */
export function roomsBetween(a, b) {
  const order = [LINKS[0].from, ...LINKS.map((l) => l.to)];
  const i = order.indexOf(a), j = order.indexOf(b);
  if (i < 0 || j < 0 || j < i) return null;
  return order.slice(i, j + 1);
}

/**
 * 地圖上的路線：沿著每間房的地板走（格子座標，地板在格子下緣往上 floor 的位置）。
 * 同層左右走，換層在同一欄垂直走。
 */
export function routePoints(a, b, floor = 0.78) {
  const rooms = roomsBetween(a, b);
  if (!rooms) return null;
  const pts = [];
  for (const id of rooms) {
    const c = cell(roomById(id));
    const p = { x: c.x + 0.5, y: c.y + floor };
    const prev = pts.at(-1);
    if (prev && prev.x === p.x && prev.y === p.y) continue;
    pts.push(p);
  }
  return pts;
}

export function linkInto(id) {
  return LINKS.find((l) => l.to === id) ?? null;
}

// ---------- 連續場景：同一層左右相鄰的房間 ----------

/** 同一層、同一個艙段裡左右相鄰的房間：{ '-1': 左邊那間, '1': 右邊那間 }（沒有是 null）。 */
export function sideRooms(id) {
  const r = roomById(id);
  if (!r) return { '-1': null, '1': null };
  const m = moduleOf(r);
  const at = (col) => (col < m.cols[0] || col > m.cols[1] ? null : ROOMS.find((o) => o.deck === r.deck && o.col === col) ?? null);
  return { '-1': at(r.col - 1)?.id ?? null, '1': at(r.col + 1)?.id ?? null };
}

/** 兩間相鄰房間之間有沒有側門（同一層的 door 通道，哪個方向都算）。 */
export function doorBetween(a, b) {
  return LINKS.find((l) => l.kind === 'door' && ((l.from === a && l.to === b) || (l.from === b && l.to === a))) ?? null;
}

/** 兩間相鄰房間之間是不是外壁步道（沒有門，直接走過去）。 */
export function walkBetween(a, b) {
  return LINKS.find((l) => l.kind === 'walk' && ((l.from === a && l.to === b) || (l.from === b && l.to === a))) ?? null;
}

export const DOOR = { width: 1.3, x: 6.0, inside: 5.1 }; // 側門寬、側牆中心 x、門內側站的位置 |x|
export const HATCH_RADIUS = 0.65; // 爬梯艙口半徑（023：直徑 1.3）

/**
 * 從關卡 a 沿外壁步道走過幾間背景房間，再從艙口下到（或上到）關卡 b：
 * { rooms: 經過的背景房間, hatch: { room: 艙口在哪一間, at, mirror, rise: b 比艙口那間高幾公尺（往下是負的） } }；走不到回傳 null。
 */
export function trekTo(a, b) {
  const rooms = [];
  let cur = a;
  for (let i = 0; i < COLS; i++) {
    const hatch = rooms.length ? LINKS.find((l) => l.kind === 'ladder' && l.at && l.from === cur && l.to === b) : null;
    if (hatch) return { rooms, hatch: { room: cur, at: hatch.at, mirror: !!hatch.mirror, rise: worldOffset(b).y - worldOffset(cur).y } };
    const next = LINKS.find((l) => l.kind === 'walk' && l.from === cur);
    if (!next || roomById(next.to)?.level) return null;
    rooms.push(next.to);
    cur = next.to;
  }
  return null;
}

/** 艙口通道上下兩間：{ upper, lower }（高的那間是艙口，低的那間放爬梯和升降台）。 */
export function hatchEnds(link) {
  const up = worldOffset(link.to).y > worldOffset(link.from).y;
  return up ? { upper: link.to, lower: link.from } : { upper: link.from, lower: link.to };
}

/** 從 a 搭艙口升降台上到 b：{ at: 艙口中心, rise: b 高幾公尺 }；不是往上的艙口回傳 null。 */
export function hatchUp(a, b) {
  const l = LINKS.find((k) => k.kind === 'ladder' && k.from === a && k.to === b && k.at);
  if (!l) return null;
  const rise = worldOffset(b).y - worldOffset(a).y;
  return rise > 0 ? { at: l.at, rise } : null;
}

/**
 * 側門開在側牆的哪個 z：左房間在 x +inside、右房間在 x −inside 都要站得下，門口前後各留 margin。
 * 照概念圖，門靠前方走道，所以從前面（z 大）往後找。freeLeft／freeRight：(z) => 站不站得下。
 */
export function pickDoorZ(freeLeft, freeRight, { from = 2.2, to = -2.2, margin = 0.2 } = {}) {
  const ok = (z) => [z - margin, z, z + margin].every((q) => freeLeft(q) && freeRight(q));
  for (let z = from; z >= to - 1e-9; z -= 0.05) {
    const zz = Math.round(z * 100) / 100;
    if (ok(zz)) return zz;
  }
  return null;
}

// ---------- 過關進度（存在瀏覽器的 localStorage） ----------

export const PROGRESS_KEY = 'orbital-repair.progress';

export function loadProgress(storage) {
  try {
    const list = JSON.parse(storage?.getItem(PROGRESS_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((id) => roomById(id)?.level) : [];
  } catch {
    return [];
  }
}

export function markDone(storage, id) {
  const list = loadProgress(storage);
  if (!roomById(id)?.level || list.includes(id)) return list;
  list.push(id);
  try {
    storage?.setItem(PROGRESS_KEY, JSON.stringify(list));
  } catch {
    // 無痕模式或存不了：這次遊玩仍然記得
  }
  return list;
}
