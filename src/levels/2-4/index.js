// 關卡 2-4 電池冷藏櫃壓縮機：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import * as THREE from 'three';
import { buildRoom } from '../../room.js';
import * as G from './state.js';
import { createLevel } from './scene.js';
import {
  ROOM, START, COOLER, UNIT, WINDOW, RAILS, PROPS, GUIDE_UNIT,
  SPOTS, FOOTPRINTS, DECOR, walkable, nearestSpot, zoneAt,
} from './layout.js';

const TIMED = {
  open: { duration: 0.9, at: 0.5 },
  close: { duration: 0.9, at: 0.5 },
  clean: { duration: 2.2, at: 0.73 },
  tighten: { duration: 1.4, at: 0.9 },
  thermal: { duration: 1.4, at: 0.8 },
  listen: { duration: 1.8, at: 0.8 },
};

const TRAIN = { from: 18, stop: (WINDOW[0] + WINDOW[1]) / 2, time: 4.5 };
// 首班車進站時鏡頭看向舷窗；按「上外壁」開始走之後放開
const TRAIN_VIEW = { x: 1.2, z: -1.0, y: 0.4, zoom: 0.25 };

export default {
  id: '2-4',
  eyebrow: '汐環 · 貨運層 · 2-4',
  title: '電池冷藏櫃壓縮機',
  models: ['battery-cooler', 'robot-y07'],
  qTool: '熱像儀（冷凝器正前方）／聽診器（風扇前）',
  qMiss: '右鍵（Q）在這裡沒有作用：熱像儀要退到冷凝器正前方用，聽診器要站在風扇前用',
  tip: 'E 打開／蓋回檢修面板、清散熱片、鎖風扇 · Q 熱像儀（冷凝器正前方）、聽診器（風扇前） · 一台機器兩處毛病，兩處都修好再蓋回面板',
  done: { eyebrow: '維修紀錄 · 第 8 頁', title: '首班車換上新電池', text: '電池經過機械臂、輸送帶和升降機，一路送上首班車。' },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      footprints: FOOTPRINTS,
      decor: DECOR,
      window: WINDOW,
      rails: RAILS,
      props: PROPS,
      lamps: [[-4.4, 1.95], [-1.4, 2.4], [1.6, 2.4]],
      lights: [[COOLER.x, -2.0], [UNIT.x, -1.8], [4.4, -1.9]],
      grates: [[-1.8, 1.4], [2.6, 1.2], [4.6, -1.9]],
    });
    let state, level, doneT;

    const zone = (pos) => (state.done || state.cooling ? null : zoneAt(pos));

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
        return doneT > TRAIN.time + 1.5;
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
      focus: (pos) => zone(pos)?.focus ?? (doneT >= 0 ? TRAIN_VIEW : null),

      begin(a) {
        return { ...TIMED[a.kind] };
      },
      apply(a) {
        if (a.kind === 'open') G.openPanel(state);
        if (a.kind === 'close') G.closePanel(state);
        if (a.kind === 'clean') G.clean(state, a.spot.id);
        if (a.kind === 'tighten') G.tighten(state, a.spot.id);
        if (a.kind === 'thermal') G.measureHeat(state);
        if (a.kind === 'listen') G.listen(state, a.spot.id);
      },
      workingText: (a) => ({
        open: '掀開檢修面板…', close: '蓋回檢修面板…', clean: '刷掉散熱片上的灰塵…',
        tighten: '鎖緊固定螺絲…', thermal: '熱像儀拍攝中…', listen: '聽診中…',
      })[a.kind] ?? '',

      exitPrompt: () => null,
      exit() {},

      update(dt, { time, reach, press, action }) {
        if (G.tick(state, dt)) doneT = 0;
        if (doneT >= 0) {
          doneT += dt;
          // 完成演出：換好電池的首班車從右邊（七號月台那頭）開過來，停在舷窗後方
          room.setTrain(THREE.MathUtils.lerp(TRAIN.from, TRAIN.stop, THREE.MathUtils.smootherstep(doneT / TRAIN.time, 0, 1)));
        }
        room.setGuide(state.touched || state.done ? null : GUIDE_UNIT);
        room.update(time);
        const listening = action?.kind === 'listen' && action.phase === 'work' ? action.spot.id : null;
        level.update(dt, state, { time, reach, press, listening });
      },

      ui(pos) {
        const working = !!zone(pos);
        const c = Math.round(state.cabinet * 10) / 10;
        return {
          panel: working,
          objective: G.objective(state, { nearMachine: working }),
          status: {
            text: state.done ? '任務完成' : state.cooling ? `降溫中 ${c.toFixed(1)}°C` : `櫃內 ${c.toFixed(1)}°C${state.open ? ' · 面板開著' : ''}`,
            ok: state.cooling || state.done,
          },
          readout: G.repairHint(state),
          hand: '空',
          log: state.log,
        };
      },

      labels(pos) {
        const inZone = !!zone(pos);
        const live = !state.done && !state.cooling;
        const P = level.partPos;
        const c = state.cabinet;
        return [
          {
            key: 'cabinet',
            text: `櫃內 ${c.toFixed(1)}°C`,
            cls: state.cooling || state.done ? 'ok' : c >= 28 ? 'bad' : '',
            at: [level.displayPos.x, level.displayPos.y + 0.35, level.displayPos.z],
            show: !state.done,
          },
          // 熱像儀讀數：標在三片散熱片上
          ...G.FINS.map((f, i) => {
            const t = state.thermal?.[f];
            return {
              key: `temp-${f}`,
              text: `${i + 1} ${t === undefined ? '？' : `${t}°C`}`,
              cls: `small ${t === undefined ? 'dim' : t >= G.TEMP.hot ? 'bad' : t >= G.TEMP.warm ? '' : 'ok'}`,
              at: [P[f].x, 1.5, P[f].z],
              show: live && inZone,
              click: { spot: 'thermal', key: 'q' },
            };
          }),
          // 聽診結果：標在兩個風扇上
          ...G.FANS.map((f) => {
            const s = state.sounds[f];
            return {
              key: `sound-${f}`,
              text: `${f === 'fanA' ? 'A' : 'B'} ${s ? G.SOUND[s].text : '？'}`,
              cls: `small ${s ? G.SOUND[s].cls : 'dim'}`,
              at: [P[f].x, 1.5, P[f].z],
              show: live && inZone,
              click: { spot: f, key: 'q' },
            };
          }),
          { key: 'unit', text: '冷凝器', at: [UNIT.x, 1.9, UNIT.z], show: live && !inZone && !state.touched },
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
