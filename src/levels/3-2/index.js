// 關卡 3-2 氣密艙門：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import { buildRoom } from '../../room.js';
import * as G from './state.js';
import { createLevel, TEST_TIME } from './scene.js';
import {
  ROOM, START, TANK, DOOR, PANEL, WINDOW, RAILS, PROPS, GUIDE_DOOR,
  SPOTS, FOOTPRINTS, walkable, nearestSpot, zoneAt,
} from './layout.js';

const TIMED = {
  valve: { duration: 1.0, at: 0.6 },
  measure: { duration: 1.6, at: 0.9 },
  seal: { duration: 2.6, at: 0.73 },
  test: { duration: 1.0, at: 0.55, button: true },
};

export default {
  id: '3-2',
  eyebrow: '汐環 · 外壁 · 3-2',
  title: '氣密艙門',
  models: ['airlock-line', 'robot-y07'],
  qTool: '壓力錶（在量測口前）',
  qMiss: '右鍵（Q）在這裡沒有作用：壓力錶要站在法蘭的量測口前用',
  tip: 'E 開關隔離閥、換密封圈、加壓測試 · Q 壓力錶（量測口） · H 提示 · 換密封圈前先關上那段兩邊的閥',
  hints: true, // 提示要自己按，過關有評等（試做，見 docs/handoff/testing.md）
  done: { eyebrow: '維修紀錄 · 第 10 頁', title: '氣密艙門恢復', text: '艙門關緊，氣壓穩穩停在 101 kPa。巡檢機可以出外壁了。' },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      footprints: FOOTPRINTS,
      window: WINDOW,
      rails: RAILS,
      props: PROPS,
      lamps: [[-4.4, 1.95], [-1.6, 2.4], [1.6, 2.4], [4.2, 2.0]],
      lights: [[TANK.x + 0.6, -2.0], [-1.0, -2.0], [DOOR.x, -2.0]],
      grates: [[-2.4, 1.0], [2.2, 1.2], [-0.6, -1.2]],
    });
    let state, level, testT, doneT;

    const zone = (pos) => (state.done || state.pressurized ? null : zoneAt(pos));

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
        return doneT > 0.8;
      },

      reset() {
        level?.dispose();
        state = G.createState();
        level = createLevel(scene, assets);
        level.init(state);
        room.reset();
        testT = -1;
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
        if (a.kind === 'valve') G.toggleValve(state, a.spot.id);
        if (a.kind === 'measure') G.measure(state, a.spot.id);
        if (a.kind === 'seal') G.replaceSeal(state, a.spot.id);
        if (a.kind === 'test' && G.test(state) !== null) testT = 0;
      },
      workingText: (a) => ({ valve: '轉動隔離閥…', measure: '接上壓力錶…', seal: '拆下法蘭、換密封圈…', test: '按下加壓鈕…' })[a.kind] ?? '',

      askHint: () => G.askHint(state),
      report: () => G.report(state),

      exitPrompt: () => null,
      exit() {},

      update(dt, { time, reach, press }) {
        // 加壓測試演出：門關上、加壓；成功就完成
        if (testT >= 0) {
          testT += dt;
          if (testT >= TEST_TIME) {
            testT = -1;
            if (G.complete(state)) doneT = 0;
          }
        }
        if (doneT >= 0) doneT += dt;
        room.setGuide(state.touched || state.done ? null : GUIDE_DOOR);
        room.update(time);
        level.update(dt, state, { time, reach, press, testT });
      },

      ui(pos) {
        const working = !!zone(pos);
        const shut = G.VALVES.filter((v) => !state.open[v]);
        return {
          panel: working,
          objective: G.objective(state, { nearMachine: working }),
          status: {
            text: state.done ? '任務完成' : state.pressurized ? '氣壓穩住了' : shut.length ? `關著：V${shut.join('、V')}` : '隔離閥全開',
            ok: state.pressurized || state.done,
          },
          readout: G.facts(state),
          hint: G.hintView(state),
          hand: '空',
          log: state.log,
        };
      },

      labels(pos) {
        const inZone = !!zone(pos);
        const live = !state.done && !state.pressurized;
        // 控制盤的氣壓表：測試時往下掉或穩住
        let gaugeText = '艙壓 —';
        if (state.pressurized || state.done) gaugeText = '艙壓 101 kPa 穩定';
        else if (testT >= 0) gaugeText = testT < 0.8 ? '加壓中…' : `艙壓 ${Math.round(101 - 9 * (testT - 0.8))} kPa ↓`;
        const g = level.gaugePos;
        return [
          {
            key: 'gauge', text: gaugeText,
            cls: state.pressurized || state.done ? 'ok' : testT >= 0.8 ? 'bad' : 'dim',
            at: [g.x, g.y + 0.4, g.z], show: state.tests > 0 || testT >= 0,
          },
          // 量測口讀數
          ...G.SEGS.map((k) => {
            const p = level.portPos[k];
            const r = state.readings[k];
            const seal = state.replaced.includes(k) ? ' · 新圈' : '';
            return {
              key: `port-${k}`,
              text: `${k} ${r ? G.READING[r].text : '？'}${seal}`,
              cls: `small ${r ? G.READING[r].cls : 'dim'}`,
              at: [p.x, p.y + 0.55, p.z],
              show: live && inZone,
              click: { spot: `p${k}`, key: 'q' },
            };
          }),
          // 隔離閥開關
          ...G.VALVES.map((v) => {
            const p = level.valvePos[v];
            return {
              key: `valve-${v}`,
              text: `V${v} ${state.open[v] ? '開' : '關'}`,
              cls: `small ${state.open[v] ? 'ok' : ''}`,
              at: [p.x, p.y + 0.85, p.z],
              show: live && inZone,
            };
          }),
          { key: 'panel', text: '艙門控制盤', at: [PANEL.x, 1.8, PANEL.z], show: !state.tests && !inZone },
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
