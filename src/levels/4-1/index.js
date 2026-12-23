// 關卡 4-1 雙轉子同步：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import { buildRoom } from '../../room.js';
import * as G from './state.js';
import { createLevel, DONE_TIME } from './scene.js';
import {
  ROOM, START, CONSOLE, LEVER, WINDOW, RAILS, PROPS, GUIDE_CONSOLE,
  SPOTS, FOOTPRINTS, DECOR, walkable, nearestSpot, zoneAt,
} from './layout.js';

const TIMED = {
  clutch: { duration: 1.0, at: 0.6 },
  turn: { duration: 1.1, at: 0.6 },
  trial: { duration: 1.0, at: 0.55, button: true },
  meter: { duration: 1.6, at: 0.8 },
  couple: { duration: 1.4, at: 0.6, button: true },
};

export default {
  id: '4-1',
  eyebrow: '汐環 · 轉軌站 · 4-1',
  title: '雙轉子同步',
  models: ['rotor-sync', 'robot-y07'],
  qTool: '相位錶（試轉中）、手輪反轉',
  qMiss: '右鍵（Q）在這裡沒有作用：相位錶在中間的聯軸器上，手輪前按 Q 是反轉',
  tip: 'E 控制台試轉、離合器、手輪正轉、接軌 · Q 相位錶（試轉中）、手輪反轉 · 轉手輪前先關試轉、分離離合器 · 每個轉子最多轉 ±2 格 · 粉筆記號不一定準，以相位錶為準',
  done: {
    eyebrow: '維修紀錄 · 第 13 頁',
    title: '新舊轉子同步了',
    text: '相位錶歸零，聯軸器咬合。調度紀錄揭曉：04:12 那晚，新轉子的粉筆記號畫偏了一格，兩組轉子差一格就接上，保護跳脫，電力一段段斷掉。',
  },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      footprints: FOOTPRINTS,
      decor: DECOR,
      window: WINDOW,
      rails: RAILS,
      props: PROPS,
      lamps: [[-4.4, 2.4], [-2.3, 2.5], [2.3, 2.5], [4.4, 2.4]],
      lights: [[-2.3, -1.4], [0, -1.4], [2.3, -1.4], [CONSOLE.x, 0.6], [LEVER.x, 0.6]],
      grates: [[-1.6, 0.6], [1.6, 0.6], [0, 1.8]],
    });
    let state, level, doneT;

    const zone = (pos) => (state.done || state.coupled ? null : zoneAt(pos));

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
        if (a.kind === 'clutch') G.toggleClutch(state, a.spot.id);
        if (a.kind === 'turn') G.turn(state, a.spot.id, a.key);
        if (a.kind === 'trial') G.toggleTrial(state);
        if (a.kind === 'meter') G.readMeter(state);
        if (a.kind === 'couple' && G.couple(state)) doneT = 0;
      },
      workingText: (a) => ({
        clutch: '扳動離合器…', turn: '轉動手輪…', trial: '按下試轉鈕…', meter: '讀相位錶…', couple: '拉下接軌桿…',
      })[a.kind] ?? '',

      exitPrompt: () => null,
      exit() {},

      update(dt, { time, reach, press, action }) {
        if (doneT >= 0) {
          doneT += dt;
          if (doneT > DONE_TIME - 0.4) G.complete(state);
        }
        room.setGuide(state.touched || state.coupled ? null : GUIDE_CONSOLE);
        room.update(time);
        const pressing = action?.phase === 'work' ? action.spot.id : null;
        level.update(dt, state, { time, reach, press, pressing });
      },

      ui(pos) {
        const working = !!zone(pos);
        return {
          panel: working,
          objective: G.objective(state, { nearMachine: working }),
          status: {
            text: state.done ? '任務完成' : state.coupled ? '已接軌' : state.trial ? '空載試轉中' : '轉子停止',
            ok: state.coupled,
          },
          readout: G.repairHint(state),
          hand: '空',
          log: state.log,
        };
      },

      labels(pos) {
        const inZone = !!zone(pos);
        const live = !state.done && !state.coupled;
        const m = level.meterPos;
        return [
          { key: 'console', text: '空載試轉控制台', at: [CONSOLE.x, 1.5, CONSOLE.z], show: live && !state.trials && !inZone },
          {
            key: 'meter',
            text: state.reading == null ? (state.trial ? '相位錶 按 Q 讀' : '相位錶 —') : `相位差 ${G.diffText(state.reading)}`,
            cls: `small ${state.reading === 0 ? 'ok' : state.reading != null ? 'bad' : 'dim'}`,
            at: [m.x, m.y + 0.45, m.z],
            show: live && inZone,
            click: { spot: 'meter', key: 'q' },
          },
          ...['w', 'e'].map((r) => {
            const p = level.drumPos[r];
            const t = state.turn[r];
            return {
              key: `rotor-${r}`,
              text: `${G.ROTOR_NAME[r]} · 離合器${state.clutch[r] ? '接合' : '分離'} · 手輪 ${t > 0 ? '+' : ''}${t}`,
              cls: `small ${state.clutch[r] ? '' : 'bad'}`,
              at: [p.x, p.y + 1.15, p.z],
              show: live && inZone,
            };
          }),
          { key: 'lever', text: state.trips ? `接軌桿 · 跳脫 ${state.trips} 次` : '接軌桿', cls: `small ${state.trips ? 'bad' : ''}`, at: [LEVER.x, 1.6, LEVER.z], show: live && inZone },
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
