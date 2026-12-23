// 關卡 4-2 離合器組：把規則（state.js）、配置（layout.js）、場景（scene.js）接成 main.js 用的關卡控制器。
import * as THREE from 'three';
import { buildRoom } from '../../room.js';
import * as G from './state.js';
import { createLevel, DONE_TIME } from './scene.js';
import {
  ROOM, START, PACK, RACK, BIN, CONSOLE, WINDOW, RAILS, PROPS, GUIDE_CONSOLE,
  SPOTS, FOOTPRINTS, DECOR, walkable, carryClear, nearestSpot, zoneAt,
} from './layout.js';

const DURATION = { take: { pack: 1.2, rack: 1.0 }, put: { pack: 1.2, rack: 1.0 }, scrap: 1.0 };
const TIMED = {
  measure: { duration: 1.6, at: 0.75 },
  test: { duration: 1.0, at: 0.55, button: true },
};

// 電送進轉軌站後，首班車從左邊（外壁那頭）開進來，停在窗外；鏡頭轉向窗戶
const TRAIN = { from: -26, stop: -2.9, start: 1.0, time: 4.5 };
const TRAIN_VIEW = { x: -2.0, z: -0.9, y: 0.3, zoom: 0.08 }; // 拉遠一點、目標放低，才不會被窗框擋住車身

export default {
  id: '4-2',
  eyebrow: '汐環 · 轉軌站 · 4-2',
  title: '離合器組',
  models: ['clutch-pack', 'test-console', 'robot-y07'],
  qTool: '測厚規（零件架上的摩擦片）',
  qMiss: '右鍵（Q）在這裡沒有作用：測厚規要站在零件架前，量掛在上面的摩擦片',
  tip: 'E 拆裝零件、報廢、試接合 · Q 測厚規（零件架上的摩擦片） · 從最外層拆起，照原本的順序裝回 · 摩擦片低於 2.60 mm 要換 · 備品也要量',
  done: { eyebrow: '維修紀錄 · 第 14 頁', title: '離合器組接合了', text: '離合器咬得很緊，新轉子的電送進轉軌站，首班車開進來了。' },

  create(scene, assets) {
    const room = buildRoom(scene, {
      room: ROOM,
      footprints: FOOTPRINTS,
      decor: DECOR,
      window: WINDOW,
      rails: RAILS,
      props: PROPS,
      lamps: [[-4.6, 2.3], [-1.0, 2.3], [PACK.x, 2.3], [4.4, 2.0]],
      lights: [[RACK.x - 1.2, -2.0], [RACK.x + 1.2, -2.0], [PACK.x, -1.9], [CONSOLE.x, -1.9]],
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
        return doneT > Math.max(DONE_TIME, TRAIN.start + TRAIN.time + 1);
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
      /** 點到的零件現在在哪個定點（離合器組或零件架那一格；手上或報廢箱裡是 null）。 */
      itemSpot(obj) {
        let node = obj;
        while (node && !node.userData.itemId) node = node.parent;
        if (!node) return undefined;
        const place = G.PLACES.find((p) => state.at[p] === node.userData.itemId);
        if (!place) return null;
        return G.LAYERS.includes(place) ? 'pack' : place;
      },
      actionAt: (spot, key) => G.actionAt(state, spot, key),
      inWork: (pos) => !!zone(pos),
      focus: (pos) => zone(pos)?.focus ?? (doneT >= TRAIN.start ? TRAIN_VIEW : null),

      begin(a, pose) {
        const where = a.spot.id === 'pack' ? 'pack' : 'rack';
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
        if (a.kind === 'scrap') {
          const duration = DURATION.scrap;
          const id = G.scrap(state);
          if (id) level.animatePut(id, 'bin', pose, duration * 0.7, duration * 0.1);
          return { duration };
        }
        return { ...TIMED[a.kind] };
      },
      apply(a) {
        if (a.kind === 'measure') G.measure(state, a.spot.id);
        if (a.kind === 'test') {
          G.test(state);
          if (state.fixed) doneT = 0;
        }
      },
      workingText: (a) => ({ measure: '用測厚規量…', test: '按下試接合…' })[a.kind] ?? '',

      exitPrompt: () => null,
      exit() {},

      update(dt, { time, pose, reach, press, current }) {
        if (doneT >= 0) {
          doneT += dt;
          if (doneT > DONE_TIME - 0.4) G.complete(state);
          if (doneT > TRAIN.start) room.setTrain(THREE.MathUtils.lerp(TRAIN.from, TRAIN.stop, THREE.MathUtils.smootherstep((doneT - TRAIN.start) / TRAIN.time, 0, 1)));
        }
        room.setGuide(state.touched || state.fixed ? null : GUIDE_CONSOLE);
        room.update(time);
        const spot = current?.ok && current.kind === 'take' ? G.placeOf(state, current.spot.id, 'take') : null;
        level.setTarget(spot ? state.at[spot] : null);
        level.update(dt, state, { time, pose, reach, press, doneT });
      },

      ui(pos) {
        const working = !!zone(pos);
        const status = state.done ? '任務完成'
          : state.fixed ? '接合正常'
            : state.result === 'slip' ? '試接合 · 打滑'
              : state.result === 'jam' ? '試接合 · 卡住'
                : `離合器組 ${G.LAYERS.filter((l) => state.at[l]).length}／5 層`;
        return {
          panel: working,
          objective: G.objective(state, { nearMachine: working }),
          status: { text: status, ok: state.fixed },
          readout: G.repairHint(state),
          hand: state.hand ? G.itemName(state, state.hand) : '空',
          log: state.log,
        };
      },

      labels(pos) {
        const inZone = !!zone(pos);
        const live = !state.fixed && !state.done;
        const top = G.topLayer(state), next = G.nextLayer(state);
        const packText = !top ? '離合器組 空的' : `離合器組 ${G.LAYERS.filter((l) => state.at[l]).length}／5 層${next ? ` · 下一層裝${G.KIND_NAME[G.ORDER[next]]}` : ''}`;
        const bad = G.misplaced(state);
        return [
          { key: 'console', text: '試接合控制台', at: [CONSOLE.x, 1.4, CONSOLE.z], show: live && !state.tests && !inZone },
          { key: 'rack', text: '零件架', at: [RACK.x, 1.5, RACK.z], show: live && !inZone && state.tests > 0 },
          { key: 'pack', text: packText, cls: `small ${bad ? 'bad' : ''}`, at: [PACK.x, 1.55, PACK.z + 0.4], show: live && inZone },
          { key: 'bin', text: `報廢箱${state.bin.length ? ` · ${state.bin.length} 片` : ''}`, cls: 'small dim', at: [BIN.x, 1.05, BIN.z], show: live && inZone },
          // 零件架八格：零件名稱、量過的厚度
          ...G.RACK.map((r) => {
            const p = level.rackPos[r];
            const id = state.at[r];
            const it = id && state.items[id];
            const text = !it ? '空' : it.kind !== 'friction' ? it.name : it.measured ? `${it.name.replace('摩擦片 ', '')} ${it.thick.toFixed(2)}` : `${it.name.replace('摩擦片 ', '')} ?`;
            return {
              key: `rack-${r}`,
              text,
              cls: `small ${!it ? 'dim' : it.measured ? (G.isWorn(it) ? 'bad' : 'ok') : ''}`,
              at: [p.x, p.y - 0.52, p.z + 0.1],
              show: live && inZone,
              click: it?.kind === 'friction' && !it.measured ? { spot: r, key: 'q' } : undefined,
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
