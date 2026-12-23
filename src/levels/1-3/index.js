// 關卡 1-3 平台導軌軸承：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import { buildRoom } from '../../room.js';
import * as G from './state.js';
import { createLevel } from './scene.js';
import {
  ROOM, START, LIFT, CONSOLE, EXIT, WINDOW, RAILS, PROPS, WORK_CART, PARTS_CART, GUIDE_CONSOLE, GUIDE_DECK,
  SPOTS, FOOTPRINTS, DECOR, walkable, carryClear, nearestSpot, zoneAt, onDeck,
} from './layout.js';

const DURATION = { take: { seat: 1.2, cart: 1.0 }, put: { seat: 1.2, cart: 1.0 } };
const TIMED = {
  listen: { duration: 1.8, at: 0.8 },
  drive: { duration: 1.0, at: 0.55, button: true },
};

export default {
  id: '1-3',
  eyebrow: '汐環 · 七號月台 · 1-3',
  title: '平台導軌軸承',
  models: ['guide-rail-lift', 'bearing-parts', 'test-console', 'parts-cart', 'robot-y07'],
  qTool: '聽診器',
  tip: 'E 拆裝 · Q 聽診（試運轉中，站在軸承座前）· 拆：護蓋 → 固定環 → 軸承；裝回反過來 · 拆裝前先關閉試運轉',
  done: { eyebrow: '維修紀錄 · 第 3 頁', title: '升降平台恢復運作', text: '導軌安靜下來，平台載著七號上樓。' },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      footprints: FOOTPRINTS,
      decor: DECOR,
      window: WINDOW,
      rails: RAILS,
      props: PROPS,
      lamps: [[-4.9, 1.95], [-1.2, 2.0], [LIFT.x - 1.2, 2.3], [LIFT.x + 1.2, 2.3]],
      lights: [[-3.6, -2.1], [-0.6, -2.2], [LIFT.x, -1.6], [4.6, -1.9]],
      grates: [[-1.0, 1.6], [1.2, 1.6], [-4.9, -1.9]],
    });
    let state, level, doneT;

    const zone = (pos) => (state.done || state.fixed ? null : zoneAt(pos));
    const atExit = (pos) => state.fixed && !state.done && !state.hand && onDeck(pos);

    const ctl = {
      start: { x: START.x, z: START.z, heading: Math.PI },
      get state() {
        return state;
      },
      get robot() {
        return level.robot;
      },
      /** 機器人站的高度：站在甲板上要墊高到甲板面，完成演出時跟著平台上升。 */
      robotY(pos) {
        return onDeck(pos) ? LIFT.deckTop + level.liftY : 0;
      },
      get pickables() {
        return level.pickables;
      },
      get busy() {
        return level.busy;
      },
      get finished() {
        return doneT > 4.5;
      },
      /** 完成演出時平台上升的進度 0–1（還沒開始是 null）：站體程式跟著淡入上一層的 1-4。 */
      get rising() {
        return doneT >= 0 ? state.lift : null;
      },

      reset() {
        level?.dispose();
        state = G.createState();
        level = createLevel(scene, assets);
        level.init(state);
        room.reset();
        doneT = -1;
      },

      walkable,
      carryClear: (x, z, heading) => !state.hand || carryClear(x, z, heading),
      nearestSpot,
      spots: SPOTS,
      get targets() {
        return level.targets;
      },
      get exitTarget() {
        return { object: level.exitObject, x: EXIT.x, z: EXIT.z };
      },
      /** 點到的零件現在放在哪個定點（軸承座的某一層就是那座；拿在手上時是 null）。 */
      itemSpot(obj) {
        let node = obj;
        while (node && !node.userData.itemId) node = node.parent;
        if (!node) return undefined;
        const place = Object.keys(state.at).find((p) => state.at[p] === node.userData.itemId);
        return place ? place.split('.')[0] : null;
      },
      actionAt: (spot, key) => G.actionAt(state, spot, key),
      inWork: (pos) => !!zone(pos),
      focus: (pos) => zone(pos)?.focus ?? null,

      begin(a, pose) {
        const where = G.COLUMNS.includes(a.spot.id) ? 'seat' : 'cart';
        if (a.kind === 'take') {
          const duration = DURATION.take[where];
          const r = G.take(state, a.spot.id);
          if (r) level.animateTake(r.id, r.place, pose, duration * 0.7, duration * 0.2);
          return { duration };
        }
        if (a.kind === 'put') {
          const duration = DURATION.put[where];
          const r = G.put(state, a.spot.id);
          if (r) level.animatePut(r.id, r.place, pose, duration * 0.7, duration * 0.1);
          return { duration };
        }
        return { ...TIMED[a.kind] };
      },
      apply(a) {
        if (a.kind === 'listen') G.listen(state, a.spot.id);
        if (a.kind === 'drive') G.toggleDrive(state);
      },
      workingText: (a) => ({ listen: '聽診中…', drive: '按下控制台按鈕…' })[a.kind] ?? '',

      exitPrompt: (pos) => (atExit(pos) ? '搭平台上樓' : null),
      exit() {
        if (G.complete(state)) doneT = 0;
      },

      update(dt, { time, pose, reach, press, action, current }) {
        // 完成演出：平台載著機器人上升
        if (doneT >= 0) {
          doneT += dt;
          state.lift = Math.min(1, Math.max(0, (doneT - 0.4) / 3.6));
        }
        room.setGuide(state.done ? null : state.fixed ? GUIDE_DECK : state.ran ? null : GUIDE_CONSOLE);
        room.update(time);
        level.setTarget(current?.ok && current.kind === 'take' && !G.COLUMNS.includes(current.spot.id) ? state.at[current.spot.id] : null);
        const listening = action?.kind === 'listen' && action.phase === 'work' ? action.spot.id : null;
        level.update(dt, state, { time, pose, reach, press, listening });
      },

      ui(pos) {
        const working = !!zone(pos);
        return {
          panel: working,
          objective: G.objective(state, { nearMachine: working, onDeck: atExit(pos) }),
          status: {
            text: state.done ? '任務完成' : state.fixed ? '平台正常' : state.drive ? '試運轉中' : '平台停用',
            ok: state.fixed,
          },
          readout: G.repairHint(state),
          hand: state.hand ? G.itemName(state, state.hand) : '空',
          log: state.log,
        };
      },

      labels(pos) {
        const explore = !state.done && !zone(pos) && !state.fixed;
        const inZone = !!zone(pos);
        return [
          { key: 'lift', text: '升降平台', at: [LIFT.x, 4.6, LIFT.z - 0.4], show: explore },
          { key: 'console', text: '試運轉控制台', at: [CONSOLE.x, 1.4, CONSOLE.z], show: explore && !state.ran },
          { key: 'carts', text: '工作推車／零件推車', cls: 'ok', at: [(WORK_CART.x + PARTS_CART.x) / 2, 1.3, WORK_CART.z], show: explore && state.touched },
          { key: 'deck', text: '站上平台', cls: 'ok', at: [EXIT.x, 1.2, EXIT.z], show: state.fixed && !state.done && !atExit(pos) },
          ...G.COLUMNS.map((col) => {
            const p = level.seatPos[col];
            const r = state.readings[col];
            const n = G.COLUMN_NO[col];
            return {
              key: `seat-${col}`,
              text: `${n} ${r ? G.SOUND[r].text : '？'}`,
              cls: `small ${r ? G.SOUND[r].cls : 'dim'}`,
              at: [p.x, p.y + 0.5, p.z],
              show: inZone && state.drive,
              click: { spot: col, key: 'q' },
            };
          }),
        ];
      },

      hover(obj) {
        let node = obj;
        while (node && !node.userData.itemId) node = node.parent;
        level.setHovered(node ?? null);
        return node ? `${G.itemName(state, node.userData.itemId)} · ${G.whereIs(state, node.userData.itemId)}` : null;
      },

      dispose() {
        level?.dispose();
        scene.remove(room.group);
      },
    };
    return ctl;
  },
};
