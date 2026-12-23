// 關卡 3-4 外壁線束：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import * as THREE from 'three';
import { buildRoom } from '../../room.js';
import * as G from './state.js';
import { createLevel, DONE_TIME } from './scene.js';
import {
  ROOM, START, SOURCE, PANEL, WINDOW, RAILS, PROPS, GUIDE_PANEL,
  SPOTS, FOOTPRINTS, walkable, nearestSpot, zoneAt,
} from './layout.js';

const TIMED = {
  measure: { duration: 1.6, at: 0.9 },
  fix: { duration: 2.6, at: 0.73 },
  power: { duration: 1.0, at: 0.55, button: true },
};

// 燈號依序亮起後，首班車從左邊（貨運層那頭）開上外壁，停在往轉軌站的方向；鏡頭抬高看得到軌道
const TRAIN = { from: -26, stop: 1.2, start: 1.2, time: 4.5 };
const TRAIN_VIEW = { x: 0.6, z: -2.6, y: 1.7, zoom: 0.2 };

export default {
  id: '3-4',
  eyebrow: '汐環 · 外壁 · 3-4',
  title: '外壁線束',
  models: ['wall-harness', 'robot-y07'],
  qTool: '導通測試器（在接線盒或燈號盤前）',
  qMiss: '右鍵（Q）在這裡沒有作用：導通測試器要站在接線盒或燈號盤前用',
  tip: 'E 修接線盒、燈號盤送電 · Q 導通測試器（從配電端子量到這裡） · 前一站好、這一站不好，就是壞在這個盒子 · 時通時斷是接頭鬆了，斷是線斷了',
  done: { eyebrow: '維修紀錄 · 第 12 頁', title: '外壁燈號全亮', text: '十二盞燈號一盞一盞亮起來。白-11 放行，首班車開上外壁。' },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      footprints: FOOTPRINTS,
      window: WINDOW,
      rails: RAILS,
      props: PROPS,
      lamps: [[-4.4, 1.9], [-1.6, 1.9], [2.0, 1.9], [4.8, 1.9]],
      lights: [[SOURCE.x + 0.8, -2.0], [-1.2, -2.0], [1.5, -2.0], [PANEL.x, -2.0]],
      grates: [[-2.4, 1.0], [2.2, 1.2], [-0.4, -1.3]],
    });
    let state, level, doneT;

    const zone = (pos) => (state.done || state.fixed ? null : zoneAt(pos));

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
        return doneT > TRAIN.start + TRAIN.time + 1;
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
        if (a.kind === 'measure') G.measure(state, a.spot.id);
        if (a.kind === 'fix') G.fix(state, a.spot.id);
        if (a.kind === 'power' && G.power(state)) doneT = 0;
      },
      workingText: (a) => ({ measure: '接上導通測試器…', fix: '打開接線盒修理…', power: '按下送電開關…' })[a.kind] ?? '',

      exitPrompt: () => null,
      exit() {},

      update(dt, { time, reach, press, action }) {
        if (doneT >= 0) {
          doneT += dt;
          if (doneT > DONE_TIME - 0.4) G.complete(state);
          if (doneT > TRAIN.start) room.setTrain(THREE.MathUtils.lerp(TRAIN.from, TRAIN.stop, THREE.MathUtils.smootherstep((doneT - TRAIN.start) / TRAIN.time, 0, 1)));
        }
        room.setGuide(state.touched || state.fixed ? null : GUIDE_PANEL);
        room.update(time);
        const working = action?.kind === 'fix' && action.phase === 'work' ? G.BOX[action.spot.id] : null;
        level.update(dt, state, { time, reach, press, working, doneT });
      },

      ui(pos) {
        const working = !!zone(pos);
        const left = [!state.looseFixed, !state.brokenFixed].filter(Boolean).length;
        return {
          panel: working,
          objective: G.objective(state, { nearMachine: working }),
          status: {
            text: state.done ? '任務完成' : state.fixed ? '燈號全亮' : !left ? '修好了，送電確認' : state.powered ? `還有 ${left} 處故障` : '燈號異常',
            ok: state.fixed,
          },
          readout: G.repairHint(state),
          hand: '導通測試器',
          log: state.log,
        };
      },

      labels(pos) {
        const inZone = !!zone(pos);
        const live = !state.done && !state.fixed;
        const posLabel = (p, at, spot) => {
          const r = state.readings[p];
          return {
            key: `read-${p}`,
            text: `${G.posName(p)} ${r ? G.summary(r) : '？'}`,
            cls: `small ${r ? (r.every((x) => x === 'ok') ? 'ok' : 'bad') : 'dim'}`,
            at,
            show: live && inZone,
            click: { spot, key: 'q' },
          };
        };
        return [
          { key: 'panel', text: '燈號盤', at: [PANEL.x, 1.9, PANEL.z], show: live && !state.powered && !inZone },
          { key: 'source', text: '配電端子', cls: 'small dim', at: [SOURCE.x, 1.7, SOURCE.z], show: live && inZone },
          ...G.BOXES.map((k) => {
            const p = level.boxPos[k];
            return posLabel(k, [p.x, p.y + 0.75, p.z], `j${k}`);
          }),
          posLabel(G.PANEL_POS, [level.panelPos.x, level.panelPos.y + 0.6, level.panelPos.z], 'panel'),
          // 燈號編號（送電後，壞的那幾盞標出來）
          ...G.WIRES.map((w) => {
            const s = G.lampState(state, w);
            const p = level.lampPos[w - 1];
            return {
              key: `lamp-${w}`,
              text: String(w),
              cls: `small ${s === 'ok' ? 'dim' : 'bad'}`,
              at: [p.x, p.y + 0.32, p.z],
              show: live && state.powered && inZone,
            };
          }),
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
