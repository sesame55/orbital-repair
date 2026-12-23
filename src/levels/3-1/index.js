// 關卡 3-1 中繼天線：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import { buildRoom } from '../../room.js';
import * as G from './state.js';
import { createLevel } from './scene.js';
import {
  ROOM, START, ANT, CONSOLE, WINDOW, RAILS, PROPS, GUIDE_CONSOLE,
  SPOTS, FOOTPRINTS, walkable, nearestSpot, zoneAt, ringPoint,
} from './layout.js';

const TIMED = {
  az: { duration: 0.8, at: 0.45 },
  el: { duration: 0.8, at: 0.45 },
  lock: { duration: 1.0, at: 0.55, button: true },
  shutter: { duration: 1.5, at: 1.0 },
};
const DONE_TIME = 2.5;

/** 訊號條：10 格。 */
const bar = (s) => '▮'.repeat(Math.round(s / 10)) + '▯'.repeat(10 - Math.round(s / 10));

export default {
  id: '3-1',
  eyebrow: '汐環 · 外壁 · 3-1',
  title: '中繼天線',
  models: ['relay-antenna', 'robot-y07'],
  qTool: '反方向轉（控制台：方位逆時針、仰角壓低）',
  qMiss: '右鍵（Q）只用在控制台的方位、仰角旋鈕：反方向轉一格',
  tip: '控制台：E／Q 轉方位（每格 45°）、仰角（每格 15°）· 一次轉一格，訊號變強就繼續、變弱就換方向 · 轉到某方向訊號突然掉下來，去圍欄那一側移開遮板 · 90% 以上按鎖定',
  done: {
    eyebrow: '維修紀錄 · 第 9 頁',
    title: '收到遠站訊號',
    text: '調度塔的時刻表重新跳動。同一個頻道裡，還夾著光電農場集光機群的求援訊息。',
  },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      footprints: FOOTPRINTS,
      window: WINDOW,
      rails: RAILS,
      props: PROPS,
      lamps: [[-4.4, 1.95], [-1.6, 2.4], [1.6, 2.4], [4.2, 2.0]],
      lights: [[-3.8, -2.0], [ANT.x, -1.6], [3.8, -1.9]],
      grates: [[2.6, 1.0], [-2.6, -1.6], [3.4, -1.0]],
    });
    let state, level, doneT;

    const zone = (pos) => (state.done ? null : zoneAt(pos));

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
        return false;
      },
      get finished() {
        return doneT > DONE_TIME;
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
      carryClear: () => true,
      nearestSpot,
      spots: SPOTS,
      get targets() {
        return level.targets;
      },
      actionAt: (spot, key) => G.actionAt(state, spot, key),
      inWork: (pos) => !!zone(pos),
      focus: (pos) => zone(pos)?.focus ?? null,

      begin(a) {
        return { ...TIMED[a.kind] };
      },
      apply(a) {
        if (a.kind === 'az') G.turnAz(state, a.key === 'q' ? -1 : 1);
        if (a.kind === 'el') G.turnEl(state, a.key === 'q' ? -1 : 1);
        if (a.kind === 'shutter') G.removeShutter(state, a.spot.id);
        if (a.kind === 'lock' && G.lock(state)) doneT = 0;
      },
      workingText: (a) => ({ az: '轉方位旋鈕…', el: '轉仰角旋鈕…', lock: '按下鎖定鈕…', shutter: '用夾臂把遮板推下去…' })[a.kind] ?? '',

      exitPrompt: () => null,
      exit() {},

      update(dt, { time, reach, press, action }) {
        if (doneT >= 0) doneT += dt;
        room.setGuide(state.touched || state.done ? null : GUIDE_CONSOLE);
        room.update(time);
        level.update(dt, state, { time, reach, press, action });
      },

      ui(pos) {
        const working = !!zone(pos);
        const s = G.signal(state);
        return {
          panel: working,
          objective: G.objective(state, { nearMachine: working }),
          status: {
            text: state.done ? '任務完成' : `訊號 ${s}% · ${G.dirText(state.az)} ${G.elText(state.el)}`,
            ok: state.done || s >= G.LOCK_MIN,
          },
          readout: G.repairHint(state),
          hand: '空',
          log: state.log,
        };
      },

      labels(pos) {
        const s = G.signal(state);
        const near = !!zone(pos);
        const m = level.meterPos;
        return [
          {
            key: 'signal',
            text: `訊號 ${bar(s)} ${s}%`,
            cls: s >= G.LOCK_MIN || state.done ? 'ok' : s < 40 ? 'bad' : '',
            at: [m.x, m.y + 0.45, m.z],
            show: !state.done,
          },
          {
            key: 'aim',
            text: `方位 ${G.dirText(state.az)} · 仰角 ${G.elText(state.el)}`,
            cls: 'small',
            at: [ANT.x, 3.2, ANT.z],
            show: !state.done,
          },
          // 圍欄上的方位字（在維修區時顯示）；立著遮板的那幾個方向標成琥珀
          ...G.DIRS.map((name, k) => {
            const p = ringPoint(k, ANT.ring + 0.35);
            return {
              key: `dir-${k}`,
              text: state.closed[k] ? `${name}（遮板）` : name,
              cls: `small ${state.closed[k] ? '' : 'dim'}`,
              at: [p.x, 1.45, p.z],
              show: !state.done && near,
              click: state.closed[k] ? { spot: `s${k}`, key: 'e' } : undefined,
            };
          }),
          { key: 'console', text: '天線控制台', at: [CONSOLE.x, 1.6, CONSOLE.z], show: !state.touched && !near },
        ];
      },

      hover() {
        return null;
      },

      dispose() {
        level?.dispose();
        scene.remove(room.group);
      },
    };
    return ctl;
  },
};
