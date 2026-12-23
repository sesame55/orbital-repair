// 關卡 1-2 月台閘門馬達：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import * as THREE from 'three';
import { buildRoom } from '../../room.js';
import * as G from './state.js';
import { createLevel } from './scene.js';
import {
  ROOM, START, CABINET, GATE, EXIT, WINDOW, RAILS, PROPS, SPARE_CART, BIN_CART, GUIDE_SWITCH, GUIDE_EXIT,
  SPOTS, FOOTPRINTS, DECOR, walkable, carryClear, near, nearestSpot, zoneAt,
} from './layout.js';

const DURATION = { take: { bay: 1.3, cart: 1.0 }, put: { bay: 1.3, cart: 1.0 } };
// 首班車：修好 1-1 後停在隔壁窗外（這裡看是左邊 12 m），閘門開了才靠過來
const TRAIN_WAIT = 0.4 - 12;
const TIMED = {
  measure: { duration: 1.4, at: 0.75 },
  switch: { duration: 1.0, at: 0.55, button: true },
  reseat: { duration: 1.4, at: 0.7 },
};

export default {
  id: '1-2',
  eyebrow: '汐環 · 七號月台 · 1-2',
  title: '月台閘門馬達',
  models: ['power-cabinet', 'platform-gate', 'parts-modules', 'test-console', 'parts-cart', 'robot-y07'],
  qTool: '測電筆',
  qMiss: '這裡沒有量測點',
  tip: 'E 操作 · Q 用測電筆量電（站在量測點前）· 一次只能拿一個零件匣 · 指向零件匣查看位置',
  done: { eyebrow: '維修紀錄 · 第 2 頁', title: '首班車靠站了', text: '閘門打開，三十一位旅客平安下車。' },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      footprints: FOOTPRINTS,
      decor: DECOR,
      window: WINDOW,
      hole: { x: GATE.x, w: GATE.holeW, h: GATE.holeH },
      rails: RAILS,
      props: PROPS,
      lamps: [[-4.9, 1.95], [-0.15, 2.0], [1.05, 2.0], [GATE.x + 2.15, 2.05]],
      lights: [[-3.2, -2.1], [0.6, -2.3], [4.4, -1.9]],
      grates: [[-1.4, 1.6], [1.9, 0.9], [-4.9, -1.9]],
    });
    let state, level, doneT, switched;

    const zone = (pos) => (state.done || state.open ? null : zoneAt(pos));
    const nearExit = (pos) => state.open && state.gate >= 1 && near(pos, EXIT, 1.2);

    const ctl = {
      start: { x: START.x, z: START.z, heading: Math.PI },
      get state() {
        return state;
      },
      get robot() {
        return level.robot;
      },
      get pickables() {
        return level.pickables;
      },
      get busy() {
        return level.busy;
      },
      get finished() {
        return doneT > 5;
      },

      reset() {
        level?.dispose();
        state = G.createState();
        level = createLevel(scene, assets);
        level.init(state);
        room.reset();
        room.setTrain(TRAIN_WAIT);
        doneT = -1;
        switched = false;
      },

      walkable: (x, z) => walkable(x, z, state.open && state.gate >= 1),
      carryClear: (x, z, heading) => !state.hand || carryClear(x, z, heading),
      nearestSpot,
      spots: SPOTS,
      get targets() {
        return level.targets;
      },
      get exitTarget() {
        return { object: level.exitObject, x: EXIT.x, z: EXIT.z };
      },
      /** 點到的零件匣現在放在哪個定點（拿在手上時是 null）。 */
      itemSpot(obj) {
        let node = obj;
        while (node && !node.userData.itemId) node = node.parent;
        if (!node) return undefined;
        return Object.keys(state.at).find((place) => state.at[place] === node.userData.itemId) ?? null;
      },
      actionAt: (spot, key) => G.actionAt(state, spot, key),
      inWork: (pos) => !!zone(pos),
      focus: (pos) => zone(pos)?.focus ?? null,

      begin(a, pose) {
        const place = a.spot.id;
        const where = place === 'fuseBay' || place === 'relayBay' ? 'bay' : 'cart';
        if (a.kind === 'take') {
          const duration = DURATION.take[where];
          const id = G.take(state, place);
          if (id) level.animateTake(id, place, pose, duration * 0.7, duration * 0.2);
          return { duration };
        }
        if (a.kind === 'put') {
          const duration = DURATION.put[where];
          const id = G.put(state, place);
          if (id) level.animatePut(id, place, pose, duration * 0.7, duration * 0.1);
          return { duration };
        }
        if (a.kind === 'reseat') level.wiggle();
        return { ...TIMED[a.kind] };
      },
      apply(a) {
        if (a.kind === 'measure') G.measure(state, a.spot.id);
        if (a.kind === 'switch') G.toggleSwitch(state);
        if (a.kind === 'reseat') G.reseat(state);
      },
      workingText: (a) => ({ measure: '量電中…', switch: '撥動開關…', reseat: '插緊接頭…' })[a.kind] ?? '',

      exitPrompt: (pos) => (nearExit(pos) && !state.done ? '走上月台' : null),
      exit() {
        if (G.complete(state)) doneT = 0;
      },

      update(dt, { time, pose, reach, press, action, current }) {
        if (state.open && state.gate < 1) state.gate = Math.min(1, state.gate + dt / 2.2);
        // 完成演出：等在月台邊的首班車靠過來，停在閘門外
        if (doneT >= 0) {
          doneT += dt;
          const arrive = Math.min(1, Math.max(0, doneT / 5));
          room.setTrain(THREE.MathUtils.lerp(TRAIN_WAIT, GATE.x, THREE.MathUtils.smootherstep(arrive, 0, 1)));
        }
        // 地上的導引虛線：第一次打開閘門開關之前指向開關，閘門全開後指向閘門口
        if (state.switchOn) switched = true;
        const guide = state.done ? null : state.open ? (state.gate >= 1 ? GUIDE_EXIT : null) : switched ? null : GUIDE_SWITCH;
        room.setGuide(guide);
        room.update(time);
        level.setTarget(current?.ok && current.kind === 'take' ? state.at[current.spot.id] : null);
        const measuring = action?.kind === 'measure' && action.phase === 'work' && action.t < (TIMED.measure.at)
          ? action.point : null;
        level.update(dt, state, { time, pose, reach, press, measuring });
      },

      ui(pos) {
        const working = !!zone(pos);
        return {
          panel: working,
          objective: G.objective(state, { nearMachine: working, nearExit: nearExit(pos) }),
          status: { text: state.done ? '任務完成' : state.open ? '閘門開啟' : '閘門停擺', ok: state.open },
          readout: G.repairHint(state),
          hand: state.hand ? G.itemName(state, state.hand) : '空',
          log: state.log,
        };
      },

      labels(pos) {
        const explore = !state.done && !zone(pos) && !state.open;
        const inZone = !!zone(pos);
        const reading = (id) => {
          const v = state.readings[id];
          return { text: `${id} ${v === true ? '有電' : v === false ? '沒電' : '？'}`, cls: `small ${v === true ? 'ok' : v === false ? 'bad' : 'dim'}` };
        };
        return [
          { key: 'cabinet', text: '配電櫃', at: [CABINET.x, 1.85, CABINET.z], show: explore },
          { key: 'gate', text: '月台閘門', at: [GATE.x, 3.0, GATE.z], show: explore },
          { key: 'carts', text: '備品／回收推車', cls: 'ok', at: [(SPARE_CART.x + BIN_CART.x) / 2, 1.3, SPARE_CART.z], show: explore && state.touched },
          { key: 'exit', text: '上月台', cls: 'ok', at: [GATE.x, 2.9, GATE.z], show: state.open && !state.done && !nearExit(pos) },
          ...G.POINTS.map((id) => {
            const p = level.pointPos[id];
            const spot = Object.keys(G.POINT_AT).find((s) => G.POINT_AT[s] === id);
            return { key: `tp-${id}`, ...reading(id), at: [p.x, p.y + 0.28, p.z], show: inZone && !state.open, click: { spot, key: 'q' } };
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
