// 汐環站點結構：每一關在站體剖面上的位置、從一間走到下一間的通道、過關進度。
// 這個檔案不碰 three.js，也不碰 DOM（進度的讀寫由呼叫端給 storage），可以單獨測試。
//
// 剖面（從正面看進去，和遊戲鏡頭同一個方向）：
//
//   外壁甲板  [3-1]→[3-2]→[3-3]→[3-4]→ 轉軌站
//               ↑ 爬梯、艙頂艙口
//   上層      [2-4]←[2-3]←[2-2]←[2-1]←[1-4]
//                                       ↑ 升降平台
//   下層      [機房] [服務艙]→[1-1]→[1-2]→[1-3]
//
// 同一層靠前方走道旁的側門相連；↑ 是升降平台和爬梯。
//
// 配置以概念圖 docs/handoff/reference/scene-previews/01-station-overview.png 為準。
// 房間規格（docs/handoff/station-layout.md）：每間寬 12 m（牆內 ±5.9），一欄一間，
// 相鄰房間共用側牆；一層高 4 m。

export const COLS = 5;
export const ROOM_PITCH = 12; // 相鄰兩間的中心距（公尺）
export const DECK_HEIGHT = 4;

export const DECKS = [
  { id: 'outer', name: '外壁甲板', row: 0, outside: true },
  { id: 'upper', name: '上層', row: 1 },
  { id: 'lower', name: '下層', row: 2 },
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
];

/**
 * 路線：依遊玩順序，每一段是相鄰的兩間（同一層左右相鄰，或同一欄上下相鄰）。
 * 照概念圖 docs/handoff/reference/scene-previews/01-station-overview.png：同一層的房間靠前方走道旁
 * 的側門相連（下層、外壁往右走，上層往左走）；1-3 的升降平台上到上層，2-4 左端的爬梯爬上艙頂。
 * kind：door 側門、lift 升降平台、ladder 爬梯與艙口、walk 外壁甲板步道（沒有門）。
 * via 是通往下一間的東西；側門在上一間修好後才打開。
 */
export const LINKS = [
  { from: 'service', to: '1-1', kind: 'door', via: '服務艙的側門' },
  { from: '1-1', to: '1-2', kind: 'door', via: '側門（1-1 的平台升起、過得了維修溝才到得了）' },
  { from: '1-2', to: '1-3', kind: 'door', via: '側門（閘門修好、月台送電後打開）' },
  { from: '1-3', to: '1-4', kind: 'lift', via: '升降平台，載機器人上到上層' },
  { from: '1-4', to: '2-1', kind: 'door', via: '側門（備援電池供電後打開）' },
  { from: '2-1', to: '2-2', kind: 'door', via: '側門（貨運升降機恢復後打開）' },
  { from: '2-2', to: '2-3', kind: 'door', via: '側門（輸送帶恢復後打開）' },
  { from: '2-3', to: '2-4', kind: 'door', via: '側門（分揀機械臂恢復後打開）' },
  { from: '2-4', to: '3-1', kind: 'ladder', via: '左端的爬梯和艙頂艙口，爬上外壁' },
  { from: '3-1', to: '3-2', kind: 'walk', via: '外壁甲板步道' },
  { from: '3-2', to: '3-3', kind: 'walk', via: '外壁甲板步道' },
  { from: '3-3', to: '3-4', kind: 'walk', via: '外壁甲板步道' },
];

export const roomById = (id) => ROOMS.find((r) => r.id === id) ?? null;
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
  return { x: (r.col - (COLS - 1) / 2) * ROOM_PITCH, y: (rows - deckOf(r).row) * DECK_HEIGHT };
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
