// 關卡 1-4 備援電池切換箱：遊戲狀態與規則。
// 這個檔案不碰 three.js，也不碰 DOM。
//
// 這一段的主電源停了，只剩一顆備援電池。切換箱一次只能把電送到一邊：「閘門」或「平台」。
// - 閘門：送電後慢慢打開，全開時卡榫卡住，之後不用電也維持打開。開到一半斷電就停在那裡。
// - 平台：要一直有電才浮在溝上；開關轉走或電池拔掉，平台就降回溝底。
// - 電池充飽是 2 格，每讓一樣東西開始動就用掉 1 格。順序對的話剛好夠：先開閘門，再升平台。
//   順序錯了電會用光，要把電池拿回充電推車的充電格充飽再來。
// 電池一開始放在充電推車上，要先搬進切換箱的電池槽。

export const PLACES = ['bay', 'chargeL', 'chargeR'];
export const PLACE_NAME = { bay: '切換箱電池槽', chargeL: '充電推車充電格', chargeR: '充電推車右格' };
const isBay = (place) => place === 'bay';
/** 充電格：電池放在這裡會慢慢充電。 */
export const CHARGER = 'chargeL';

// 切換開關三個位置。E 轉到「閘門」、Q 轉到「平台」，已經在那裡再按一次就轉回「關」
// （不用輪流經過另一邊，才不會白白用掉電）。
export const SELECTOR = ['off', 'gate', 'platform'];
const KEY_SIDE = { e: 'gate', q: 'platform' };
export const SELECTOR_NAME = { off: '關', gate: '閘門', platform: '平台' };
export const FULL = 2; // 電池充飽的格數
const GATE_TIME = 2.2; // 閘門從關到全開（秒）
const PLAT_TIME = 2.0; // 平台從溝底升到定位（秒）
const CHARGE_TIME = 3.0; // 充一格（秒）

export function createState() {
  return {
    at: { bay: null, chargeL: 'BAT', chargeR: null },
    hand: null,
    charge: FULL, // 電池電量（格，可以有小數：充電中）
    selector: 'off',
    gate: 0, // 閘門開啟進度 0–1
    gateMoving: false,
    latched: false, // 閘門全開卡住
    plat: 0, // 平台升起進度 0–1
    platPowered: false,
    touched: false,
    wasted: false, // 電用光過（之後提示說得直接一點）
    done: false,
    log: ['委託單（調度機 藍-01）：這一段主電源停了。往貨運層的閘門和平台都要靠一顆備援電池輪流供電。'],
  };
}

export const itemName = () => '備援電池';
export const chargeCells = (state) => Math.floor(state.charge + 1e-6);
const batteryIn = (state) => state.at.bay === 'BAT';
const nextSelector = (state, key) => (state.selector === KEY_SIDE[key] ? 'off' : KEY_SIDE[key]);
/** 平台升到定位才能走過去。 */
export const bridgePassable = (state) => state.plat >= 1;

/**
 * 機器人站在某個定點按 E／Q 時會做什麼（Q 只用在切換開關：轉到「平台」）。
 * 回傳 { kind, label, ok }；ok 為 false 時只顯示原因。沒有可做的事回傳 null。
 */
export function actionAt(state, spot, key = 'e') {
  if (state.done) return null;
  if (spot === 'selector') {
    if (state.hand) return { kind: 'select', label: `先放下${itemName()}`, ok: false };
    const next = nextSelector(state, key);
    return { kind: 'select', label: `把開關轉到「${SELECTOR_NAME[next]}」`, ok: true, to: next };
  }
  if (key !== 'e' || !PLACES.includes(spot)) return null;
  const here = state.at[spot];
  const name = PLACE_NAME[spot];
  if (!state.hand) {
    if (!here) return { kind: 'take', label: `${name}是空的`, ok: false };
    return { kind: 'take', label: `${isBay(spot) ? '取出' : '拿起'}${itemName()}`, ok: true };
  }
  if (here) return { kind: 'put', label: `${name}已經有東西了`, ok: false };
  return { kind: 'put', label: `${isBay(spot) ? '把電池裝進電池槽' : `放下${itemName()}（${name}）`}`, ok: true };
}

/** 依目前開關位置和電池，決定要不要開始送電（會用掉電量）。 */
function powerUp(state) {
  if (!batteryIn(state)) return;
  const sel = state.selector;
  if (sel === 'gate' && !state.latched && !state.gateMoving) {
    if (state.charge < 1) {
      state.log.push('電池沒電了，閘門不動。');
      state.wasted = true;
      return;
    }
    state.charge -= 1;
    state.gateMoving = true;
    state.log.push(`送電到閘門：閘門開始打開。電池剩 ${chargeCells(state)} 格。`);
  }
  if (sel === 'platform' && !state.platPowered) {
    if (state.charge < 1) {
      state.log.push('電池沒電了，平台浮不起來。');
      state.wasted = true;
      return;
    }
    state.charge -= 1;
    state.platPowered = true;
    state.log.push(`送電到平台：平台開始升起。電池剩 ${chargeCells(state)} 格。`);
  }
}

/** 電停了（開關轉走或電池拔掉）：平台降回去，還沒全開的閘門停住。 */
function powerDown(state, keep) {
  if (state.platPowered && keep !== 'platform') {
    state.platPowered = false;
    state.log.push('平台失去電力，降回溝底。');
  }
  if (state.gateMoving && keep !== 'gate') {
    state.gateMoving = false;
    state.log.push('閘門還沒全開就斷電，停在一半。');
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
    powerDown(state, null);
    state.log.push('取出：切換箱的電池');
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
    state.log.push(`裝入：電池（電量 ${chargeCells(state)}／${FULL} 格）`);
    powerUp(state);
  }
  if (place === CHARGER && state.charge < FULL) state.log.push('電池放上充電格，開始充電。');
  return id;
}

/** 轉切換開關：key 'e' 轉到「閘門」、'q' 轉到「平台」；已經在那一邊就轉回「關」。 */
export function turnSelector(state, key = 'e') {
  const a = actionAt(state, 'selector', key);
  if (!a?.ok) return false;
  state.selector = a.to;
  state.touched = true;
  state.log.push(`切換開關：${SELECTOR_NAME[state.selector]}`);
  powerDown(state, state.selector);
  if (!batteryIn(state) && state.selector !== 'off') state.log.push('切換箱沒有電池，什麼都沒動。');
  powerUp(state);
  return true;
}

/** 每一格推進：閘門、平台移動，充電。 */
export function tick(state, dt) {
  if (state.gateMoving) {
    state.gate = Math.min(1, state.gate + dt / GATE_TIME);
    if (state.gate >= 1) {
      state.gateMoving = false;
      state.latched = true;
      state.log.push('閘門全開，卡榫卡住了，之後不用電也會開著。');
    }
  }
  const was = state.plat;
  const target = state.platPowered ? 1 : 0;
  if (state.plat < target) state.plat = Math.min(1, state.plat + dt / PLAT_TIME);
  if (state.plat > target) state.plat = Math.max(0, state.plat - dt / PLAT_TIME);
  if (was < 1 && state.plat >= 1) state.log.push('平台升到定位，可以走過去了。');
  if (state.at[CHARGER] === 'BAT' && state.charge < FULL) {
    state.charge = Math.min(FULL, state.charge + dt / CHARGE_TIME);
    if (state.charge >= FULL) state.log.push('電池充飽了（2 格）。');
  }
}

/** 走到打開的閘門按 E：完成。 */
export function complete(state) {
  if (!state.latched || state.done) return false;
  state.done = true;
  state.log.push('完成：穿過閘門。閘門和平台都靠同一顆電池動起來了。');
  return true;
}

/** 電池在哪裡（給滑鼠指向的提示用）。 */
export function whereIs(state) {
  if (state.hand) return '機器人手上';
  const place = PLACES.find((p) => state.at[p]);
  return place ? PLACE_NAME[place] : '';
}

/**
 * 還要用掉幾格電才能讓兩邊都到位：閘門還沒卡住、也還沒在開，要 1 格；
 * 平台還沒升好、也沒在送電，要 1 格（電池不在切換箱時平台一定沒電）。
 */
function cellsNeeded(state) {
  const gate = state.latched || (state.gateMoving && batteryIn(state)) ? 0 : 1;
  const plat = batteryIn(state) && (bridgePassable(state) || state.platPowered) ? 0 : 1;
  return gate + plat;
}

const RULES = '切換箱一次只能送電到一邊。閘門全開後會卡住不用再供電；平台要一直有電才浮得起來。電池只夠讓東西動兩次。';

/** 維修提示：依目前進度，告訴玩家下一步。 */
export function repairHint(state) {
  if (state.done) return '';
  const cells = chargeCells(state);
  if (state.latched && bridgePassable(state)) return '閘門開著、平台也升好了。走過平台，到左邊的側門（閘門）前按 E 出去。';
  if (state.hand) {
    if (cells < cellsNeeded(state)) return `手上拿著電池（電量 ${cells}／${FULL}），不夠用了。放到充電推車的充電格，充飽再裝回切換箱。`;
    return `手上拿著電池（電量 ${cells}／${FULL}）。裝進切換箱的電池槽。`;
  }
  if (!batteryIn(state)) {
    if (state.at[CHARGER] === 'BAT' && state.charge < FULL) return `電池充電中（${cells}／${FULL} 格）。充飽後裝回切換箱。`;
    if (cells < cellsNeeded(state)) return `電池剩 ${cells} 格，不夠用了。把電池放到充電推車的充電格充飽，再裝進切換箱的電池槽。`;
    return '切換箱沒有電池。到充電推車拿起電池，裝進切換箱的電池槽。';
  }
  // 電池在切換箱裡
  if (state.gateMoving) {
    return `閘門正在打開。等它全開卡住之前，開關不要轉走，電池也不要拔。${cells < cellsNeeded(state) ? '全開後電池就沒電了，再拿去充電格充飽來升平台。' : ''}`;
  }
  const need = cellsNeeded(state);
  if (cells < need) {
    return `電池剩 ${cells} 格，不夠了。取出電池放到充電推車的充電格充飽再試。順序：先開閘門（全開會卡住），最後才升平台。`;
  }
  if (state.latched) {
    return state.selector === 'platform' ? '平台升起中。' : '閘門卡在打開的位置了。在切換開關前按 Q（或右鍵）轉到「平台」，讓平台升起來。'
  }
  if (state.platPowered) {
    return `平台升起了，但閘門還關著。開關轉走平台就會降回去。${state.wasted ? '先開閘門、再升平台。' : '想想怎麼讓兩邊都到位。'}`;
  }
  if (state.gate > 0) return '閘門開到一半就停了。把開關轉回「閘門」讓它開到底。';
  return `${RULES}在切換開關前按 E 轉到「閘門」、按 Q 轉到「平台」。想好順序再轉。`;
}

export function objective(state, { nearMachine, nearExit }) {
  if (state.done) return { title: '通過閘門', hint: '往貨運層 2-1 去。' };
  if (state.latched && bridgePassable(state)) {
    return nearExit ? { title: '按 E 穿過側門', hint: '' } : { title: '走到左邊的側門', hint: '平台升好、閘門開著，可以過去了。' };
  }
  if (nearMachine || state.touched) return { title: '讓閘門和平台都到位', hint: repairHint(state) };
  return { title: '查看停電的閘門和平台', hint: '委託單：主電源停了。切換箱在後牆中間，電池放在右前方的充電推車上；閘門是左邊往 2-1 的側門。' };
}
