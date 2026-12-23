// 關卡 3-1 中繼天線：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 調度塔收不到遠站訊號。外壁上的中繼天線方位 8 格（每格 45°）、仰角 5 格（每格 15°，0°–60°），
// 遠站在哪個方向看不出來，只能看訊號強弱一格一格逼近。天線四周的圍欄上立著幾片遮板，
// 其中一片剛好擋在遠站方向：轉到那裡訊號反而掉下來，要用夾臂把遮板移開。訊號 90% 以上才鎖得住。

export const DIRS = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
export const AZ = 8, EL = 5, EL_STEP = 15;
export const LOCK_MIN = 90;
const AZ_FALL = [1, 0.72, 0.45, 0.25, 0.12]; // 方位差 0–4 格
const EL_FALL = [1, 0.78, 0.55, 0.35, 0.2]; // 仰角差 0–4 格
const BLOCKED = 0.2; // 遮板擋住時剩幾成
export const SHUTTER_SPOTS = DIRS.map((_, k) => `s${k}`);

const azDist = (a, b) => Math.min((a - b + AZ) % AZ, (b - a + AZ) % AZ);

/** 由 random 產生一題：遠站方向、起始方向（離遠站夠遠）、立著的遮板（一片擋遠站，另兩片隨機）。 */
function makePuzzle(random) {
  const pick = (n) => Math.floor(random() * n);
  const target = { az: pick(AZ), el: pick(EL) };
  let start;
  do start = { az: pick(AZ), el: pick(EL) };
  while (azDist(start.az, target.az) + Math.abs(start.el - target.el) < 3);
  const closed = new Set([target.az]);
  while (closed.size < 3) closed.add(pick(AZ));
  return { target, start, closed: [...closed] };
}

/** puzzle：{ target: {az, el}, start: {az, el}, closed: [方位] } 指定題目（測試用）；不給就用 random 產生。 */
export function createState({ puzzle, random = Math.random } = {}) {
  const p = puzzle ?? makePuzzle(random);
  const state = {
    target: { ...p.target },
    az: p.start.az,
    el: p.start.el,
    closed: DIRS.map((_, k) => p.closed.includes(k)), // 立著的遮板
    prev: null, // 上一次轉動前的訊號（比較強弱用）
    turns: 0,
    fails: 0,
    touched: false,
    done: false,
    log: ['委託單（調度機 藍-01）：調度塔收不到遠站訊號，不知道前面有沒有車，首班車不能開。'],
  };
  return state;
}

/** 訊號強度 0–100：離遠站方向越近越強；天線朝向的那一格遮板立著時被擋掉大半。 */
export function signal(state) {
  const s = AZ_FALL[azDist(state.az, state.target.az)] * EL_FALL[Math.abs(state.el - state.target.el)];
  return Math.round(100 * s * (state.closed[state.az] ? BLOCKED : 1));
}

export const dirText = (az) => DIRS[az];
export const elText = (el) => `${el * EL_STEP}°`;

/**
 * 機器人站在某個定點按 E 或 Q 時會做什麼。
 * 回傳 { kind, label, ok }；ok 為 false 時只顯示原因。沒有可做的事回傳 null。
 */
export function actionAt(state, spot, key = 'e') {
  if (state.done) return null;
  if (spot === 'az') {
    const d = key === 'e' ? 1 : -1;
    return { kind: 'az', label: `方位${d > 0 ? '順' : '逆'}時針轉一格（→ ${DIRS[(state.az + d + AZ) % AZ]}）`, ok: true };
  }
  if (spot === 'el') {
    const d = key === 'e' ? 1 : -1;
    const to = state.el + d;
    if (to < 0 || to >= EL) return { kind: 'el', label: d > 0 ? '仰角已經最高' : '仰角已經最低', ok: false };
    return { kind: 'el', label: `仰角${d > 0 ? '抬高' : '壓低'}一格（→ ${elText(to)}）`, ok: true };
  }
  if (spot === 'lock') {
    if (key !== 'e') return null;
    return { kind: 'lock', label: `鎖定訊號（現在 ${signal(state)}%）`, ok: true };
  }
  const k = SHUTTER_SPOTS.indexOf(spot);
  if (k >= 0) {
    if (key !== 'e' || !state.closed[k]) return null;
    return { kind: 'shutter', label: `把${DIRS[k]}側的遮板移開`, ok: true };
  }
  return null;
}

function after(state, what) {
  const s = signal(state);
  const cmp = state.prev === null ? '' : s > state.prev ? '，比剛才強' : s < state.prev ? '，比剛才弱' : '，和剛才一樣';
  state.log.push(`${what}：方位 ${DIRS[state.az]}、仰角 ${elText(state.el)}，訊號 ${s}%${cmp}。`);
}

export function turnAz(state, dir) {
  const a = actionAt(state, 'az', dir > 0 ? 'e' : 'q');
  if (!a?.ok) return false;
  state.prev = signal(state);
  state.az = (state.az + dir + AZ) % AZ;
  state.turns++;
  state.touched = true;
  after(state, `方位${dir > 0 ? '順' : '逆'}時針一格`);
  return true;
}

export function turnEl(state, dir) {
  const a = actionAt(state, 'el', dir > 0 ? 'e' : 'q');
  if (!a?.ok) return false;
  state.prev = signal(state);
  state.el += dir;
  state.turns++;
  state.touched = true;
  after(state, `仰角${dir > 0 ? '抬高' : '壓低'}一格`);
  return true;
}

export function removeShutter(state, spot) {
  const a = actionAt(state, spot, 'e');
  if (!a?.ok) return false;
  const k = SHUTTER_SPOTS.indexOf(spot);
  state.prev = signal(state);
  state.closed[k] = false;
  state.touched = true;
  after(state, `移開${DIRS[k]}側的遮板`);
  return true;
}

/** 鎖定：訊號 90% 以上才鎖得住，完成。 */
export function lock(state) {
  const a = actionAt(state, 'lock', 'e');
  if (!a?.ok) return null;
  state.touched = true;
  const s = signal(state);
  if (s >= LOCK_MIN) {
    state.done = true;
    state.log.push(`鎖定：訊號 ${s}%，收到遠站訊號，時刻表開始更新。`);
    state.log.push('收到一則求援：光電農場的集光機群說校時訊號斷了，集光板不知道該朝哪裡轉。');
    return true;
  }
  state.fails++;
  state.log.push(`鎖定失敗：訊號只有 ${s}%，要 ${LOCK_MIN}% 以上。`);
  return false;
}

/** 從現在的方向到遠站要轉幾格：{ az: 順時針為正, el: 抬高為正 }（提示用）。 */
export function stepsToTarget(state) {
  let d = (state.target.az - state.az + AZ) % AZ;
  if (d > AZ / 2) d -= AZ;
  return { az: d, el: state.target.el - state.el };
}

/** 維修提示：依目前進度，告訴玩家下一步。 */
export function repairHint(state) {
  if (state.done) return '訊號鎖定了。';
  const s = signal(state);
  if (!state.touched) return '到左前方的天線控制台：站在方位、仰角旋鈕前按 E／Q 轉一格，看訊號變強還是變弱。';
  if (state.closed[state.az]) {
    return `訊號 ${s}%。天線朝${DIRS[state.az]}，那一側的遮板立著，訊號被擋住了。走到天線圍欄的${DIRS[state.az]}側，按 E 用夾臂把遮板移開。`;
  }
  if (s >= LOCK_MIN) return `訊號 ${s}%，夠強了。到控制台右邊按 E 鎖定。`;
  // 轉了很多次還沒找到，或鎖定失敗兩次：直接說要往哪轉
  if (state.fails >= 2 || state.turns >= 16) {
    const st = stepsToTarget(state);
    const parts = [];
    if (st.az) parts.push(`方位${st.az > 0 ? '順' : '逆'}時針轉 ${Math.abs(st.az)} 格`);
    if (st.el) parts.push(`仰角${st.el > 0 ? '抬高' : '壓低'} ${Math.abs(st.el)} 格`);
    if (parts.length) return `訊號 ${s}%。試試${parts.join('、')}。`;
  }
  const cmp = state.prev === null ? '' : s > state.prev ? '（比剛才強，同方向繼續）' : s < state.prev ? '（比剛才弱，換個方向）' : '';
  return `訊號 ${s}%${cmp}。一次轉一格：變強就照同方向繼續，變弱就換方向。方位和仰角分開調，一個調到最強再調另一個；轉到某個方向訊號突然掉下來，看看那一側的遮板。`;
}

export function objective(state, { nearMachine }) {
  if (state.done) return { title: '訊號鎖定', hint: '調度塔收到遠站訊號了。' };
  if (nearMachine || state.touched) return { title: '把天線對準遠站', hint: repairHint(state) };
  return { title: '查看收不到訊號的中繼天線', hint: '委託單：調度塔收不到遠站訊號。天線控制台在左前方。' };
}
