// 關卡 3-3 太陽板追日馬達：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import { buildRoom } from '../../room.js';
import * as G from './state.js';
import { createLevel, DONE_TIME } from './scene.js';
import {
  ROOM, START, GEARBOX, RACK, CONSOLE, MAST, WINDOW, RAILS, PROPS, GUIDE_CONSOLE,
  SPOTS, FOOTPRINTS, walkable, carryClear, nearestSpot, zoneAt,
} from './layout.js';

const DURATION = { take: { seat: 1.2, rack: 1.0 }, put: { seat: 1.2, rack: 1.0 } };
const TIMED = {
  listen: { duration: 1.8, at: 0.8 },
  run: { duration: 1.0, at: 0.55, button: true },
};

export default {
  id: '3-3',
  eyebrow: '汐環 · 外壁 · 3-3',
  title: '太陽板追日馬達',
  models: ['sun-tracker', 'test-console', 'robot-y07'],
  qTool: '聽診器（試運轉中，在齒輪前）',
  qMiss: '右鍵（Q）在這裡沒有作用：聽診器要在試運轉時站在齒輪前用',
  tip: 'E 拆裝齒輪、開關試運轉 · Q 聽診（試運轉中） · 減速比 = 從動齒數 ÷ 主動齒數，兩段相乘要 12 · 每段兩顆齒數加起來要 60 · 換齒輪前先關閉試運轉',
  done: { eyebrow: '維修紀錄 · 第 11 頁', title: '太陽板跟上光了', text: '齒輪箱換成 4 倍 × 3 倍，太陽板穩穩對準行星背面的光。集光機群的電力回來了。' },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      footprints: FOOTPRINTS,
      window: WINDOW,
      rails: RAILS,
      props: PROPS,
      lamps: [[-4.6, 2.3], [-1.0, 2.3], [GEARBOX.x, 2.3], [4.4, 2.0]],
      lights: [[RACK.x - 1.2, -2.0], [RACK.x + 1.2, -2.0], [GEARBOX.x, -1.9], [CONSOLE.x, -1.9]],
      grates: [[-2.4, 1.2], [2.0, 1.3], [-0.2, -1.6]],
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
        return level.busy;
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
      carryClear: (x, z, heading) => !state.hand || carryClear(x, z, heading),
      nearestSpot,
      spots: SPOTS,
      get targets() {
        return level.targets;
      },
      /** 點到的齒輪現在在哪個定點（軸或齒輪架那一格；拿在手上時是 null）。 */
      itemSpot(obj) {
        let node = obj;
        while (node && !node.userData.itemId) node = node.parent;
        if (!node) return undefined;
        return G.PLACES.find((p) => state.at[p] === node.userData.itemId) ?? null;
      },
      actionAt: (spot, key) => G.actionAt(state, spot, key),
      inWork: (pos) => !!zone(pos),
      focus: (pos) => zone(pos)?.focus ?? null,

      begin(a, pose) {
        const where = G.SEATS.includes(a.spot.id) ? 'seat' : 'rack';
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
        if (a.kind === 'run') {
          G.toggleRun(state);
          if (state.fixed) doneT = 0;
        }
      },
      workingText: (a) => ({ listen: '聽診中…', run: '按下控制台按鈕…' })[a.kind] ?? '',

      exitPrompt: () => null,
      exit() {},

      update(dt, { time, pose, reach, press, action, current }) {
        if (doneT >= 0) {
          doneT += dt;
          if (doneT > DONE_TIME - 0.4) G.complete(state);
        }
        room.setGuide(state.touched || state.fixed ? null : GUIDE_CONSOLE);
        room.update(time);
        level.setTarget(current?.ok && current.kind === 'take' ? state.at[current.spot.id] : null);
        const listening = action?.kind === 'listen' && action.phase === 'work' ? action.spot.id : null;
        level.update(dt, state, { time, pose, reach, press, listening, doneT });
      },

      ui(pos) {
        const working = !!zone(pos);
        return {
          panel: working,
          objective: G.objective(state, { nearMachine: working }),
          status: {
            text: state.done ? '任務完成' : state.fixed ? '追日正常' : state.run ? `試運轉中 · ${G.speedText(state.speed)}` : '追日停用',
            ok: state.fixed,
          },
          readout: G.repairHint(state),
          hand: state.hand ? G.itemName(state, state.hand) : '空',
          log: state.log,
        };
      },

      labels(pos) {
        const inZone = !!zone(pos);
        const live = !state.fixed && !state.done;
        const t = (id) => state.items[id].teeth;
        return [
          { key: 'console', text: '試運轉控制台', at: [CONSOLE.x, 1.4, CONSOLE.z], show: live && !state.ran && !inZone },
          { key: 'rack', text: '齒輪架', at: [RACK.x, 1.4, RACK.z], show: live && !inZone && state.ran },
          {
            key: 'speed',
            text: state.fixed ? '追日 剛好' : state.run ? `追日 ${G.speedText(state.speed)}` : '太陽板',
            cls: state.fixed ? 'ok' : state.run ? 'bad' : 'dim',
            at: [MAST.x, 3.2, MAST.z], show: true,
          },
          // 兩段：齒數和與減速比
          ...['a', 'b'].map((s) => {
            const st = G.stage(state, s);
            const p = level.stagePos(s);
            const [d, v] = G.STAGES[s].map((x) => state.at[x]);
            const text = st.missing ? `${s.toUpperCase()} 段 缺齒輪`
              : `${s.toUpperCase()} 段 ${t(d)}→${t(v)}　${st.ok ? `= ${G.ratioText(st.ratio)}` : `和 ${st.sum}${st.gap ? ' 咬不到' : ' 卡死'}`}`;
            return { key: `stage-${s}`, text, cls: `small ${st.ok ? '' : 'bad'}`, at: [p.x, p.y + 0.62, p.z], show: live && inZone };
          }),
          // 四根軸：裝的齒數與聽診結果
          ...G.SEATS.map((s) => {
            const p = level.seatPos[s];
            const id = state.at[s];
            const r = state.readings[s];
            return {
              key: `seat-${s}`,
              text: `${G.SEAT_SHORT[s]} ${id ? `${t(id)} 齒` : '空'}${r ? ` · ${G.SOUND[r].text}` : ''}`,
              cls: `small ${r ? G.SOUND[r].cls : id ? '' : 'dim'}`,
              at: [p.x, p.y - 0.55, p.z + 0.1],
              show: live && inZone,
              click: state.run ? { spot: s, key: 'q' } : undefined,
            };
          }),
          // 齒輪架七格
          ...G.RACK.map((r) => {
            const p = level.rackPos[r];
            const id = state.at[r];
            return {
              key: `rack-${r}`,
              text: id ? `${t(id)}${id === state.found ? ' 壞' : ''}` : '空',
              cls: `small ${id ? '' : 'dim'}`,
              at: [p.x, p.y - 0.5, p.z + 0.1],
              show: live && inZone,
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
