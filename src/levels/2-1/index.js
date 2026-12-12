// 關卡 2-1 貨運升降機：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import { buildRoom } from '../../room.js';
import * as G from './state.js';
import { createLevel } from './scene.js';
import {
  ROOM, START, LIFT, CONSOLE, CW_CART, WINDOW, RAILS, PROPS, GUIDE_CONSOLE,
  SPOTS, walkable, carryClear, nearestSpot, zoneAt,
} from './layout.js';

const DURATION = { take: 1.0, put: 1.0 };
const TIMED = { test: { duration: 1.0, at: 0.55, button: true } };
const RISE_TIME = 3.5;

export default {
  id: '2-1',
  eyebrow: '汐環 · 貨運層 · 2-1',
  title: '貨運升降機',
  models: ['freight-lift', 'cargo-crates', 'test-console', 'parts-cart', 'robot-y07'],
  tip: 'E 搬貨箱、試升 · 看負載表：兩側差 1 以內才平穩 · 拿起貨箱時負載表掉多少就是它多重 · 四個貨箱都要留在平台上',
  done: { eyebrow: '維修紀錄 · 第 5 頁', title: '貨運升降機恢復運作', text: '貨物平穩地送上樓了。' },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      window: WINDOW,
      rails: RAILS,
      props: PROPS,
      lamps: [[-4.4, 1.95], [LIFT.x - 1.6, 2.9], [LIFT.x + 1.6, 2.9], [CONSOLE.x + 0.3, 2.0]],
      lights: [[-3.8, -2.0], [LIFT.x, -1.4], [4.4, -1.9]],
      grates: [[-1.6, 1.8], [2.6, 1.4], [-4.9, -1.9]],
    });
    let state, level, doneT;

    const zone = (pos) => (state.lifted ? null : zoneAt(pos));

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
        return doneT > RISE_TIME + 0.8;
      },

      reset() {
        level?.dispose();
        state = G.createState();
        state.rise = 0;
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
      /** 點到的貨箱或配重塊現在放在哪個定點（拿在手上時是 null）。 */
      itemSpot(obj) {
        let node = obj;
        while (node && !node.userData.itemId) node = node.parent;
        if (!node) return undefined;
        return Object.keys(state.at).find((p) => state.at[p] === node.userData.itemId) ?? null;
      },
      actionAt: (spot, key) => G.actionAt(state, spot, key),
      inWork: (pos) => !!zone(pos),
      focus: (pos) => zone(pos)?.focus ?? null,

      begin(a, pose) {
        const place = a.spot.id;
        if (a.kind === 'take') {
          const id = G.take(state, place);
          if (id) level.animateTake(id, place, pose, DURATION.take * 0.7, DURATION.take * 0.2);
          return { duration: DURATION.take };
        }
        if (a.kind === 'put') {
          const id = G.put(state, place);
          if (id) level.animatePut(id, place, pose, DURATION.put * 0.7, DURATION.put * 0.1);
          return { duration: DURATION.put };
        }
        return { ...TIMED[a.kind] };
      },
      apply(a) {
        if (a.kind === 'test' && G.testLift(state)?.result === 'ok') doneT = 0;
      },
      workingText: (a) => (a.kind === 'test' ? '試升中…' : ''),

      exitPrompt: () => null,
      exit() {},

      update(dt, { time, pose, reach, press, current }) {
        // 完成演出：平台載著貨物上升，升完就完成
        if (doneT >= 0) {
          doneT += dt;
          state.rise = Math.min(1, doneT / RISE_TIME);
          if (state.rise >= 1) G.complete(state);
        }
        room.setGuide(state.lifted || state.tests ? null : GUIDE_CONSOLE);
        room.update(time);
        level.setTarget(current?.ok && current.kind === 'take' ? state.at[current.spot.id] : null);
        level.update(dt, state, { time, pose, reach, press });
      },

      ui(pos) {
        const working = !!zone(pos);
        const { left, right } = G.load(state);
        const even = Math.abs(left - right) <= 1;
        return {
          panel: working,
          objective: G.objective(state, { nearMachine: working }),
          status: {
            text: state.done ? '任務完成' : state.lifted ? '平台上升中' : `負載 左 ${left}・右 ${right}`,
            ok: state.lifted || even,
          },
          readout: G.repairHint(state),
          hand: state.hand ? G.itemName(state, state.hand) : '空',
          log: state.log,
        };
      },

      labels(pos) {
        const { left, right } = G.load(state);
        const even = Math.abs(left - right) <= 1;
        const inZone = !!zone(pos);
        const gauge = (side, v, other) => ({
          key: `gauge-${side}`,
          text: `${side === 'L' ? '左' : '右'} ${v}`,
          cls: even ? 'ok' : v > other ? 'bad' : '',
          at: [level.gaugePos[side].x, level.gaugePos[side].y + 0.45, level.gaugePos[side].z],
          show: !state.done,
        });
        return [
          gauge('L', left, right),
          gauge('R', right, left),
          { key: 'console', text: '試升控制台', at: [CONSOLE.x, 1.4, CONSOLE.z], show: !state.tests && !inZone },
          { key: 'cwcart', text: '配重推車', cls: 'ok', at: [CW_CART.x, 1.3, CW_CART.z], show: state.fails > 0 && !inZone && !state.lifted },
          // 貨箱上的字母（在平台前面時顯示）
          ...G.CRATES.map((id) => {
            const p = level.itemPos(id);
            return { key: `crate-${id}`, text: id, cls: 'small dim', at: [p.x, p.y + 0.35, p.z + 0.25], show: inZone && state.hand !== id };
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
