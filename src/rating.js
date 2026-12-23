// 維修評等：過關時依扣分給 1–3 顆星，每關的最佳紀錄存在瀏覽器。扣多少由各關 state.js 的 report() 決定。
// 這個檔案不碰 DOM。

export const RATING_NAME = { 3: '精準維修', 2: '順利修好', 1: '總算修好' };
export const BEST_KEY = 'orbital-repair.best';
/** 看提示扣幾分：方向 1，再看答案多扣 2。 */
export const HINT_COST = { direction: 1, answer: 2 };

export const starsFor = (penalty) => (penalty <= 0 ? 3 : penalty <= 2 ? 2 : 1);
export const starText = (stars) => '★'.repeat(stars) + '☆'.repeat(3 - stars);

const valid = (r) => [1, 2, 3].includes(r?.stars) && Number.isFinite(r.penalty);

/** { 關卡 id: { stars, penalty } } */
export function loadBest(storage) {
  try {
    const all = JSON.parse(storage?.getItem(BEST_KEY) ?? '{}');
    return Object.fromEntries(Object.entries(all ?? {}).filter(([, r]) => valid(r)));
  } catch {
    return {};
  }
}

/** 記下這次的結果，比以前好才更新。回傳 { best: 全部紀錄, improved: 是否刷新 }（第一次過關也算刷新）。 */
export function saveBest(storage, best, id, penalty) {
  if (best[id] && best[id].penalty <= penalty) return { best, improved: false };
  const next = { ...best, [id]: { stars: starsFor(penalty), penalty } };
  try {
    storage?.setItem(BEST_KEY, JSON.stringify(next));
  } catch {
    // 無痕模式或存不了：這次遊玩仍然記得
  }
  return { best: next, improved: true };
}
