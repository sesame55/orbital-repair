// 關卡 1-4 備援電池切換箱：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import { buildRoom } from '../../room.js';
import { ease } from '../../robot.js';
import * as G from './state.js';
import { createLevel } from './scene.js';
import {
  ROOM, TRENCH, START, SWITCHBOX, CHARGE_CART, LIFT, FLOOR_HOLE, SIDE_DOOR, EXIT, WINDOW, RAILS, PROPS, GUIDE_BOX, GUIDE_EXIT,
  SPOTS, FOOTPRINTS, DECOR, walkable, carryClear, near, nearestSpot, zoneAt, onDeck,
} from './layout.js';

const DURATION = { take: { bay: 1.3, cart: 1.0 }, put: { bay: 1.3, cart: 1.0 } };
const TIMED = { select: { duration: 1.0, at: 0.55, button: true } };
// 閘門或平台在動時，站在切換箱前的鏡頭拉遠到看得見兩者（動完再停留一下才拉回）
const WATCH_VIEW = { x: -2.4, z: -0.2, y: 0.9, zoom: 0.08 };
const WATCH_HOLD = 1.5;

export default {
  id: '1-4',
  eyebrow: '汐環 · 七號月台 · 1-4',
  title: '備援電池切換箱',
  models: ['battery-switch-box', 'backup-battery', 'lift-platform', 'guide-rail-lift', 'parts-cart', 'robot-y07'],
  qTool: '開關轉到「平台」',
  tip: 'E 操作／切換開關轉到「閘門」· Q 切換開關轉到「平台」· 閘門全開會卡住；平台要一直有電 · 電池只夠動兩次，沒電放回充電格',
  done: { eyebrow: '維修紀錄 · 第 4 頁', title: '閘門和平台都到位了', text: '側門卡在全開。後面的貨箱堆了一整晚，一箱都沒送出去。' },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      footprints: FOOTPRINTS,
      decor: DECOR,
      trench: TRENCH,
      floorHole: FLOOR_HOLE,
      window: WINDOW,
      rails: RAILS,
      props: PROPS,
      lamps: [[-5.4, 2.0], [-0.9, 2.0], [1.2, 2.0]],
      lights: [[SWITCHBOX.x, -2.2], [TRENCH.x, -1.9], [LIFT.x, -0.8], [-4.6, 1.2]],
      grates: [[-4.6, 1.9], [0.6, 1.9], [-4.9, -0.9]],
    });
    let state, level, doneT, used;
    let watchT = 0; // 鏡頭還要拉遠看閘門／平台幾秒

    const zone = (pos) => (state.done ? null : zoneAt(pos));
    const ready = () => state.latched && G.bridgePassable(state);
    const nearExit = (pos) => state.latched && near(pos, EXIT, 1.2);

    const ctl = {
      start: { x: START.x, z: START.z, heading: Math.PI },
      get state() {
        return state;
      },
      get robot() {
        return level.robot;
      },
      /** 站在升降平台甲板上時墊高到甲板面。 */
      robotY: (pos) => (onDeck(pos) ? LIFT.deckTop : 0),
      /** 從 1-3 升上來的平台（換層過場時站體程式先藏起來）。 */
      get liftCarriage() {
        return level.liftCarriage;
      },
      /**
       * 左側門就是這一關的閘門：站體外殼的門板照閘門進度打開，燈號照閘門狀態。
       * 回傳 null 表示這一側的門照站體預設（有一間修好就解鎖、走近才開）。
       */
      doorState(side) {
        if (side !== -1) return null;
        return {
          open: ease(Math.min(1, state.gate)),
          lit: state.latched || state.gateMoving ? 'cyan' : 'amber',
          pulse: !state.latched,
        };
      },
      get pickables() {
        return level.pickables;
      },
      get busy() {
        return level.busy;
      },
      get finished() {
        return doneT > 1.2;
      },

      reset() {
        level?.dispose();
        state = G.createState();
        level = createLevel(scene, assets);
        level.init(state);
        room.reset();
        doneT = -1;
        watchT = 0;
        used = false;
      },

      walkable: (x, z) => walkable(x, z, G.bridgePassable(state)),
      carryClear: (x, z, heading) => !state.hand || carryClear(x, z, heading),
      nearestSpot,
      spots: SPOTS,
      get targets() {
        return level.targets;
      },
      get exitTarget() {
        return { object: level.exitObject, x: EXIT.x, z: EXIT.z };
      },
      /** 點到電池：電池現在放在哪個定點（拿在手上時是 null）。 */
      itemSpot(obj) {
        let node = obj;
        while (node && !node.userData.itemId) node = node.parent;
        if (!node) return undefined;
        return Object.keys(state.at).find((place) => state.at[place]) ?? null;
      },
      actionAt: (spot, key) => G.actionAt(state, spot, key),
      inWork: (pos) => !!zone(pos),
      focus: (pos) => (zone(pos) ? (watchT > 0 ? WATCH_VIEW : zone(pos).focus) : null),

      begin(a, pose) {
        const place = a.spot.id;
        const where = place === 'bay' ? 'bay' : 'cart';
        if (a.kind === 'take') {
          const duration = DURATION.take[where];
          if (G.take(state, place)) level.animateTake(place, pose, duration * 0.7, duration * 0.2);
          return { duration };
        }
        if (a.kind === 'put') {
          const duration = DURATION.put[where];
          if (G.put(state, place)) level.animatePut(place, pose, duration * 0.7, duration * 0.1);
          return { duration };
        }
        return { ...TIMED[a.kind] };
      },
      apply(a) {
        if (a.kind === 'select') G.turnSelector(state, a.key);
      },
      workingText: (a) => (a.kind === 'select' ? '轉動切換開關…' : ''),

      exitPrompt: (pos) => (nearExit(pos) && !state.done ? '穿過側門' : null),
      exit() {
        if (G.complete(state)) doneT = 0;
      },

      update(dt, { time, pose, reach, press, current }) {
        const platBefore = state.plat;
        G.tick(state, dt);
        watchT = state.gateMoving || state.plat !== platBefore ? WATCH_HOLD : Math.max(0, watchT - dt);
        if (doneT >= 0) doneT += dt;
        // 地上的導引虛線：第一次碰切換箱之前指向切換箱；兩邊都到位後指向閘門
        if (state.at.bay || state.selector !== 'off') used = true;
        room.setGuide(state.done ? null : ready() ? GUIDE_EXIT : used ? null : GUIDE_BOX);
        room.update(time);
        level.setTarget(current?.ok && current.kind === 'take');
        level.update(dt, state, { time, pose, reach, press });
      },

      ui(pos) {
        const working = !!zone(pos);
        const cells = G.chargeCells(state);
        return {
          panel: working,
          objective: G.objective(state, { nearMachine: working, nearExit: nearExit(pos) }),
          status: {
            text: state.done ? '任務完成' : ready() ? '可以通行' : `電池 ${cells}／${G.FULL} 格`,
            ok: ready() || state.done,
          },
          readout: G.repairHint(state),
          hand: state.hand ? `${G.itemName()}（${cells}／${G.FULL} 格）` : '空',
          log: state.log,
        };
      },

      labels(pos) {
        const explore = !state.done && !zone(pos);
        const cells = G.chargeCells(state);
        return [
          { key: 'switchbox', text: '切換箱', at: [SWITCHBOX.x, 1.75, SWITCHBOX.z], show: explore && !state.touched },
          { key: 'cart', text: '充電推車', cls: 'ok', at: [CHARGE_CART.x, 1.3, CHARGE_CART.z], show: explore && !state.touched },
          { key: 'gate', text: state.latched ? '閘門（開著）' : '閘門（關）', cls: state.latched ? 'small ok' : 'small dim', at: [SIDE_DOOR.x + 0.3, 2.7, SIDE_DOOR.z], show: !state.done && !ready() },
          { key: 'platform', text: state.platPowered ? '平台（有電）' : '平台（沒電）', cls: state.platPowered ? 'small ok' : 'small dim', at: [TRENCH.x, 0.9, 0], show: !state.done },
          // 充電中：在充電格上方顯示進度，不用盯著小燈
          {
            key: 'charging',
            text: state.charge >= G.FULL ? `充飽了 ${G.FULL}／${G.FULL}` : `充電中 ${cells}／${G.FULL}`,
            cls: `small ${state.charge >= G.FULL ? 'ok' : ''}`,
            at: [CHARGE_CART.x - 0.275, 1.25, CHARGE_CART.z],
            show: !state.done && state.at[G.CHARGER] === 'BAT',
          },
          { key: 'charge', text: `電池 ${cells}／${G.FULL}`, cls: `small ${cells ? 'ok' : 'bad'}`, at: [SWITCHBOX.x - 0.45, 1.5, SWITCHBOX.z], show: !state.done && !!zone(pos) },
          { key: 'exit', text: '穿過側門', cls: 'ok', at: [SIDE_DOOR.x + 0.4, 2.6, SIDE_DOOR.z], show: ready() && !state.done && !nearExit(pos) },
        ];
      },

      hover(obj) {
        let node = obj;
        while (node && !node.userData.itemId) node = node.parent;
        level.setHovered(node ?? null);
        return node ? `${G.itemName()}（${G.chargeCells(state)}／${G.FULL} 格）· ${G.whereIs(state)}` : null;
      },

      dispose() {
        level?.dispose();
        scene.remove(room.group);
      },
    };
    return ctl;
  },
};
