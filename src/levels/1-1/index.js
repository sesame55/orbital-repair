// 關卡 1-1 雙線圈控制箱：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import * as THREE from 'three';
import { buildRoom } from '../../room.js';
import * as G from './state.js';
import { createLevel } from './scene.js';
import {
  ROOM, TRENCH, START, BOX, EXIT, WORK, RAILS, PROPS, GUIDE_EXIT, SPOTS, FOOTPRINTS, walkable, coilClear, near, nearestSpot,
} from './layout.js';

// 各種動作的時間（秒）與狀態在什麼時候改變（at：動作進度 0–1）
const DURATION = { take: { slot: 1.3, cart: 1.0 }, put: { slot: 1.3, cart: 1.0 } };
// 首班車：停電時熄著燈停在舷窗左邊，過關後滑到窗戶正後方
const TRAIN = { stuck: -4.6, arrive: 0.4 };
const TIMED = { test: { duration: 1.6, at: 1 }, activate: { duration: 1.0, at: 0.6 } };

export default {
  id: '1-1',
  eyebrow: '汐環 · 七號月台 · 1-1',
  title: '雙線圈控制箱',
  models: ['control-box', 'test-console', 'parts-cart', 'lift-platform', 'robot-y07', 'exit-door'],
  tip: '走到插槽、推車格位或測試台前按 E · 一次只能拿一枚線圈 · 指向線圈查看位置',
  done: { eyebrow: '維修紀錄 · 第 1 頁', title: '月台恢復供電', text: '首班車亮著燈，慢慢滑到月台邊。' },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      footprints: FOOTPRINTS,
      trench: TRENCH,
      window: [-ROOM.halfWidth, 3.45],
      mullions: [-ROOM.halfWidth + 0.14, -1.43, 2.05, 3.38],
      hole: { x: EXIT.x, w: EXIT.holeW, h: EXIT.holeH },
      rails: RAILS,
      props: PROPS,
      lamps: [[-4.6, 1.95], [0.25, 1.95], [3.7, 2.0], [ROOM.halfWidth - 0.35, 2.0]],
      lights: [[-3.6, -2.2], [0.3, -2.3], [4.2, -1.9]],
      grates: [[-1.9, 2.3], [2.4, 0.9], [-4.6, -2.55]],
    });
    let state, level, introT, doneT, trainLit;

    const inWork = (pos) => near(pos, WORK, WORK.radius) && !state.powered && !state.done;
    const nearExit = (pos) => G.bridgePassable(state) && near(pos, EXIT, 1.2);

    /** 開場：平台試著升起，右側沒有出力，向右偏斜後落回。 */
    function introTilt() {
      const t = introT - 0.6;
      if (t < 0 || t > 2.6) return { lift: 0, angle: 0, active: false };
      const rise = Math.sin(Math.min(1, t / 2.4) * Math.PI);
      return { lift: 0.25 * rise, angle: -0.1 * rise, active: true };
    }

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
        introT = 0;
        doneT = -1;
        trainLit = 0;
        room.setTrain(TRAIN.stuck, 0);
      },

      walkable: (x, z) => walkable(x, z, G.bridgePassable(state)),
      carryClear: (x, z, heading) => !state.hand || coilClear(x, z, heading),
      nearestSpot,
      spots: SPOTS,
      get targets() {
        return level.targets;
      },
      get exitTarget() {
        return { object: level.exitObject, x: EXIT.x, z: EXIT.z };
      },
      /** 點到的線圈現在放在哪個定點（拿在手上時是 null）。 */
      itemSpot(obj) {
        let node = obj;
        while (node && !node.userData.coilId) node = node.parent;
        if (!node) return undefined;
        return Object.keys(state.at).find((place) => state.at[place] === node.userData.coilId) ?? null;
      },
      actionAt: (spot, key) => (key === 'e' ? G.actionAt(state, spot) : null),
      inWork,
      focus: (pos) => (inWork(pos) ? { x: (BOX.x + pos.x) / 2 - 0.3, z: BOX.z + 1.1 } : null),

      /** 站好之後開始動作：搬線圈一開始就改狀態並播放動畫；測試和啟動在動作中途才生效。 */
      begin(a, pose) {
        const place = a.spot.id;
        const where = place === 'left' || place === 'right' ? 'slot' : 'cart';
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
        return { ...TIMED[a.kind], button: true };
      },
      apply(a) {
        if (a.kind === 'test') G.test(state);
        if (a.kind === 'activate') G.activate(state);
      },
      workingText: (a) => ({ test: '送電測試中…', activate: '啟動中…' })[a.kind] ?? '',

      exitPrompt: (pos) => (nearExit(pos) && !state.done ? '打開艙門' : null),
      exit() {
        if (G.complete(state)) doneT = 0;
      },

      update(dt, { time, pose, reach, press, action, current }) {
        introT += dt;
        if (state.powered && state.bridge < 1) state.bridge = Math.min(1, state.bridge + dt / 1.6);
        // 供電恢復：停在窗外的首班車亮燈
        if (state.powered) trainLit = Math.min(1, trainLit + dt / 1.2);
        room.setTrain(TRAIN.stuck, trainLit);
        // 完成演出：艙門滑開、首班車滑到舷窗正後方
        if (doneT >= 0) {
          doneT += dt;
          level.setDoorOpen(Math.min(1, doneT / 1.2));
          const arrive = Math.min(1, Math.max(0, (doneT - 0.8) / 5));
          room.setTrain(THREE.MathUtils.lerp(TRAIN.stuck, TRAIN.arrive, THREE.MathUtils.smootherstep(arrive, 0, 1)), trainLit);
        }
        // 平台升好之後，地上的導引虛線指向對岸艙門
        room.setGuide(G.bridgePassable(state) && !state.done ? GUIDE_EXIT : null);
        room.update(time);
        // 提示會動到的線圈
        level.setTarget(current?.ok && current.kind === 'take' ? state.at[current.spot.id] : null);
        const testing = action?.kind === 'test' && action.phase === 'work' && action.t < 1;
        level.update(dt, state, { time, introTilt: introTilt(), pose, inWork: inWork(pose), reach, press, testing });
      },

      ui(pos) {
        const working = inWork(pos);
        return {
          panel: working,
          objective: G.objective(state, { nearBox: working, nearExit: nearExit(pos) }),
          status: { text: state.done ? '任務完成' : state.powered ? '平台上線' : '平台離線', ok: state.powered },
          readout: G.repairHint(state),
          hand: state.hand ? `線圈 ${state.hand}` : '空',
          log: state.log,
        };
      },

      labels(pos) {
        return [
          { key: 'box', text: '控制箱', at: [BOX.x, 1.75, BOX.z], show: !state.done && !inWork(pos) && !state.powered },
          { key: 'exit', text: '對岸艙門', cls: 'ok', at: [EXIT.x, 2.65, EXIT.doorZ], show: !state.done && state.powered && !nearExit(pos) },
        ];
      },

      hover(obj) {
        let node = obj;
        while (node && !node.userData.coilId) node = node.parent;
        level.setHovered(node ?? null);
        return node ? `線圈 ${node.userData.coilId} · ${G.whereIs(state, node.userData.coilId)}` : null;
      },

      dispose() {
        level?.dispose();
        scene.remove(room.group);
      },
    };
    return ctl;
  },
};
