// 關卡 2-3 分揀機械臂：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import { buildRoom } from '../../room.js';
import { contactShadow, isQuiet } from '../../backdrop.js';
import * as G from './state.js';
import { createLevel, RUN_TIME } from './scene.js';
import {
  ROOM, START, ARM, PANEL, CONSOLE, WINDOW, RAILS, PROPS, GUIDE_CONSOLE,
  SPOTS, FOOTPRINTS, walkable, nearestSpot, zoneAt, polar, JUNCTION_DEG,
} from './layout.js';

const TIMED = {
  open: { duration: 0.9, at: 0.5 },
  close: { duration: 0.9, at: 0.5 },
  flip: { duration: 1.3, at: 0.8 },
  thermal: { duration: 1.4, at: 0.8 },
  zero: { duration: 0.7, at: 0.4 },
  run: { duration: 1.0, at: 0.55, button: true },
};

export default {
  id: '2-3',
  eyebrow: '汐環 · 貨運層 · 2-3',
  title: '分揀機械臂',
  models: ['sorting-arm', 'sort-station', 'cargo-crates', 'test-console', 'robot-y07'],
  qTool: '熱像儀（接線盒：反插接頭 · 校準盤：逆轉）',
  qMiss: '右鍵（Q）在這裡沒有作用：熱像儀要站在機械臂正前方用',
  quietBackdrop: true, // 試做：背景壓暗、設備加接觸陰影
  tip: 'E 試運轉、開關接線盒護蓋、校準盤順轉 · Q 熱像儀（機械臂正前方）、反插接頭、校準盤逆轉 · 先找出接反的馬達，再把零點調回 0°',
  done: { eyebrow: '維修紀錄 · 第 7 頁', title: '分揀機械臂恢復運作', text: '三個貨箱各自落進同色的籃子。' },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      window: WINDOW,
      rails: RAILS,
      props: PROPS,
      lamps: [[-4.4, 1.95], [-1.6, 2.4], [1.4, 2.4], [CONSOLE.x + 0.6, 2.0]],
      lights: [[-3.8, -2.0], [ARM.x, -1.8], [4.4, -1.9]],
      grates: [[-1.8, 1.0], [2.0, 1.8], [-4.9, -1.9]],
    });
    if (isQuiet()) for (const f of FOOTPRINTS) room.group.add(contactShadow(f));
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
        if (isQuiet()) level.robot.add(contactShadow({ halfX: 0.3, halfZ: 0.38, soft: 0.28, strength: 0.65 }));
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
      focus: (pos) => zone(pos)?.focus ?? null,

      begin(a) {
        return { ...TIMED[a.kind] };
      },
      apply(a) {
        if (a.kind === 'open') G.setCover(state, a.spot.id, true);
        if (a.kind === 'close') G.setCover(state, a.spot.id, false);
        if (a.kind === 'flip') G.flip(state, a.spot.id);
        if (a.kind === 'thermal') G.measureHeat(state);
        if (a.kind === 'zero') G.turnZero(state, a.key === 'q' ? -1 : 1);
        if (a.kind === 'run' && G.testRun(state)) {
          runT = 0;
          if (state.delivered) doneT = 0;
        }
      },
      workingText: (a) => ({
        open: '打開護蓋…', close: '蓋回護蓋…', flip: '拔下接頭、反過來插…',
        thermal: '熱像儀拍攝中…', zero: '轉動校準盤…', run: '按下控制台按鈕…',
      })[a.kind] ?? '',

      exitPrompt: () => null,
      exit() {},

      update(dt, { time, reach, press, action }) {
        // 試運轉演出：三箱分完就停；全對就完成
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
        // 校準盤在 1.0 m，比夾臂高：伸臂時往上抬
        const lift = action?.kind === 'zero' ? 0.6 : 0;
        level.update(dt, state, { time, reach, press, lift, runT });
      },

      ui(pos) {
        const working = !!zone(pos);
        const z = G.zeroReading(state);
        return {
          panel: working,
          objective: G.objective(state, { nearMachine: working }),
          status: {
            text: state.done ? '任務完成' : state.delivered ? '分揀中' : state.running ? '試運轉中'
              : `零點 ${G.zeroText(z)}${G.anyOpen(state) ? ' · 護蓋開著' : ''}`,
            ok: state.delivered || z === 0,
          },
          readout: G.repairHint(state),
          hand: '空',
          log: state.log,
        };
      },

      labels(pos) {
        const inZone = !!zone(pos);
        const live = !state.delivered;
        const z = G.zeroReading(state);
        return [
          // 熱像儀讀數：標在三顆馬達上
          ...G.MOTORS.map((m) => {
            const p = level.motorPos(m);
            const t = state.thermal?.[m];
            return {
              key: `motor-${m}`,
              text: `M${m} ${t === undefined ? '？' : `${t}°C`}`,
              cls: `small ${t === undefined ? 'dim' : t >= G.TEMP.warn ? 'bad' : 'ok'}`,
              at: [p.x, p.y + 0.3, p.z],
              show: live && inZone && state.runs > 0,
              click: { spot: 'thermal', key: 'q' },
            };
          }),
          // 接線盒編號
          ...Object.entries(G.JUNCTIONS).map(([id, m]) => {
            const p = polar(JUNCTION_DEG[id], 0.75);
            return {
              key: `j-${id}`,
              text: `M${m} 接線盒${state.open[m] ? '（開）' : ''}`,
              cls: `small ${state.open[m] ? '' : 'dim'}`,
              at: [p.x, 0.75, p.z],
              show: live && inZone && state.runs > 0,
            };
          }),
          {
            key: 'zero',
            text: `零點 ${G.zeroText(z)}`,
            cls: `small ${z === 0 ? 'ok' : 'bad'}`,
            at: [PANEL.x, 1.45, PANEL.z],
            show: live && state.runs > 0,
          },
          { key: 'console', text: '試運轉控制台', at: [CONSOLE.x, 1.4, CONSOLE.z], show: !state.runs && !inZone },
          { key: 'arm', text: '分揀機械臂', at: [ARM.x, 2.4, ARM.z], show: !state.runs && !inZone },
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
