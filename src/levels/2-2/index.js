// 關卡 2-2 輸送帶：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import { buildRoom } from '../../room.js';
import * as G from './state.js';
import { createLevel, RUN_TIME } from './scene.js';
import {
  ROOM, START, BELT, CONSOLE, WINDOW, RAILS, PROPS, GUIDE_CONSOLE,
  SPOTS, FOOTPRINTS, DECOR, walkable, nearestSpot, zoneAt, atScrews, SCREW_VIEW,
} from './layout.js';

const LIFT = 0.4; // 伸臂抬高（弧度）
const TIMED = {
  turn: { duration: 0.8, at: 0.5 },
  tension: { duration: 1.4, at: 0.8 },
  align: { duration: 1.4, at: 0.8 },
  run: { duration: 1.0, at: 0.55, button: true },
};

export default {
  id: '2-2',
  eyebrow: '汐環 · 貨運層 · 2-2',
  title: '輸送帶',
  models: ['conveyor', 'cargo-crates', 'test-console', 'robot-y07'],
  qTool: '張力計／對位尺（在調整螺絲前：收回）',
  tip: 'E 試運轉、推出螺絲 · Q 張力計（皮帶前）、對位尺（驅動輪端）、收回螺絲 · 張力 45–55 N、對位 0 mm · 兩支一起轉只改鬆緊',
  done: { eyebrow: '維修紀錄 · 第 6 頁', title: '輸送帶恢復運作', text: '貨箱筆直地滑到另一端，一點也沒偏。' },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      footprints: FOOTPRINTS,
      decor: DECOR,
      window: WINDOW,
      rails: RAILS,
      props: PROPS,
      lamps: [[-4.4, 1.95], [-1.4, 2.4], [1.6, 2.4], [CONSOLE.x + 0.6, 2.0]],
      lights: [[-3.8, -2.0], [BELT.x, -1.6], [4.4, -1.9]],
      grates: [[-1.6, 1.8], [1.4, 0.9], [-4.9, -1.9]],
    });
    let state, level, runT, doneT;

    const zone = (pos) => (state.delivered ? null : zoneAt(pos));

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
        return doneT > RUN_TIME + 0.8;
      },

      reset() {
        level?.dispose();
        state = G.createState();
        level = createLevel(scene, assets);
        level.init(state);
        room.reset();
        runT = -1;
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
      focus: (pos) => (zone(pos) && atScrews(pos) ? SCREW_VIEW : zone(pos)?.focus ?? null),

      begin(a) {
        return { ...TIMED[a.kind] };
      },
      apply(a) {
        if (a.kind === 'turn') G.turn(state, a.spot.id, a.key === 'q' ? -1 : 1);
        if (a.kind === 'tension') G.measureTension(state);
        if (a.kind === 'align') G.measureAlign(state);
        if (a.kind === 'run' && G.testRun(state)) {
          runT = 0;
          if (state.delivered) doneT = 0;
        }
      },
      workingText: (a) => ({ turn: '轉動調整螺絲…', tension: '量皮帶張力…', align: '對位尺量測中…', run: '按下控制台按鈕…' })[a.kind] ?? '',

      exitPrompt: () => null,
      exit() {},

      update(dt, { time, pose, reach, press, action }) {
        // 試運轉演出：跑完一輪就停；送到了就完成
        if (runT >= 0) {
          runT += dt;
          if (runT >= RUN_TIME) {
            runT = -1;
            if (state.delivered) G.complete(state);
            else G.stop(state);
          }
        }
        if (doneT >= 0) doneT += dt;
        room.setGuide(state.delivered || state.runs ? null : GUIDE_CONSOLE);
        room.update(time);
        // 螺絲在 0.77 m、皮帶面 0.85 m，比夾臂高：伸臂時往上抬
        const lift = action && action.kind !== 'run' ? LIFT : 0;
        level.update(dt, state, { time, pose, reach, press, lift, runT });
      },

      ui(pos) {
        const working = !!zone(pos);
        const t = state.tension, mm = state.align;
        const ready = t !== null && G.tensionOk(t) && mm === 0;
        return {
          panel: working,
          objective: G.objective(state, { nearMachine: working }),
          status: {
            text: state.done ? '任務完成' : state.delivered ? '貨箱運送中' : state.running ? '試運轉中'
              : `張力 ${t ?? '？'} N · 對位 ${mm === null ? '？' : `${mm} mm`}`,
            ok: state.delivered || ready,
          },
          readout: G.repairHint(state),
          hand: '空',
          log: state.log,
        };
      },

      labels(pos) {
        const inZone = !!zone(pos);
        const t = state.tension, mm = state.align;
        const P = level.labelPos;
        const at = (v) => [v.x, v.y, v.z];
        const live = !state.delivered;
        return [
          {
            key: 'tension',
            text: t === null ? '張力 ？' : `張力 ${t} N`,
            cls: `small ${t === null ? 'dim' : G.tensionOk(t) ? 'ok' : 'bad'}`,
            at: at(P.belt),
            show: live && inZone,
            click: { spot: 'belt', key: 'q' },
          },
          {
            key: 'align',
            text: mm === null ? '對位 ？' : `對位 ${G.alignText(mm)}`,
            cls: `small ${mm === null ? 'dim' : mm === 0 ? 'ok' : 'bad'}`,
            at: at(P.ruler),
            show: live && inZone,
            click: { spot: 'ruler', key: 'q' },
          },
          // 站在螺絲前（鏡頭拉近、看不到皮帶中間和左端）：把夾著的儀器讀數也標在從動輪上
          {
            key: 'screw-readings',
            text: [
              t === null ? '張力 ？' : `張力 ${t} N`,
              mm === null ? '對位 ？' : `對位 ${G.alignText(mm)}`,
            ].join(' · '),
            cls: `small ${t !== null && mm !== null && G.tensionOk(t) && mm === 0 ? 'ok' : t === null && mm === null ? 'dim' : ''}`,
            at: [P.F.x + 0.2, P.B.y + 0.35, BELT.z],
            show: live && atScrews(pos),
          },
          // 螺絲：顯示從開始轉了幾圈（站在螺絲前時才顯示，免得畫面太擠）
          ...['F', 'B'].map((s) => ({
            key: `screw-${s}`,
            text: `${s === 'F' ? '前側' : '後側'}螺絲 · ${G.turnedText(state, s)}`,
            cls: `small ${state.screw[s] === state.start[s] ? 'dim' : ''}`,
            at: at(P[s]),
            show: live && (atScrews(pos) || (inZone && state.runs > 0)),
          })),
          { key: 'console', text: '試運轉控制台', at: [CONSOLE.x, 1.4, CONSOLE.z], show: !state.runs && !inZone },
          { key: 'conveyor', text: '輸送帶', at: [BELT.x, 1.6, BELT.z], show: !state.runs && !inZone },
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
