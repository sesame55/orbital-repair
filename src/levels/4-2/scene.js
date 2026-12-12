// 關卡 4-2 的可操作設備：離合器組（五層）、零件架、報廢箱、試接合控制台、機器人。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { ownMaterials, setEmissive, setLight } from '../../models.js';
import { createRobot, createCarrier } from '../../robot.js';
import { PACK, RACK, BIN, CONSOLE } from './layout.js';
import { LAYERS, RACK as RACK_PLACES, isWorn } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const RED = new THREE.Color('#ff5a3c');
const DIM = new THREE.Color('#3a4a55');
const NODE = { cover: 'clutch-cover', plate: 'pressure-plate', friction: 'friction-disc', steel: 'steel-plate' };
const TEST_TIME = 1.8; // 試接合轉一下的秒數
export const DONE_TIME = 2.4; // 修好後離合器組穩穩轉著的演出

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);
  const world = (node) => node.getWorldPosition(new THREE.Vector3());
  const src = assets['clutch-pack'].root;
  const place = (name, x, y, z) => {
    const m = src.getObjectByName(name).clone(true);
    m.position.set(x, y, z);
    m.rotation.set(0, 0, 0);
    m.scale.set(1, 1, 1);
    group.add(m);
    m.updateMatrixWorld(true);
    return m;
  };

  // ---- 離合器組（規格 029）：五個層位是零件中心 ----
  const housing = place('clutch-housing', PACK.x, 0, PACK.z);
  const packLamp = housing.getObjectByName('pack-lamp');
  const shaft = housing.getObjectByName('pack-shaft');
  ownMaterials(packLamp);
  const placePos = {};
  LAYERS.forEach((l, i) => (placePos[l] = world(housing.getObjectByName(`layer-${i + 1}`))));

  // ---- 零件架：八根掛鉤；報廢箱 ----
  const rack = place('parts-rack', RACK.x, 0, RACK.z);
  RACK_PLACES.forEach((r, i) => (placePos[r] = world(rack.getObjectByName(`rack-hook-${i + 1}`))));
  const bin = place('scrap-bin', BIN.x, 0, BIN.z);
  placePos.bin = world(bin.getObjectByName('bin-drop'));

  // ---- 試接合控制台（沿用 006） ----
  const sw = assets['test-console'].root.clone(true);
  sw.position.set(CONSOLE.x, 0, CONSOLE.z);
  group.add(sw);
  const button = sw.getObjectByName('console-button');
  const buttonBase = button.position.y;
  const consoleLamp = sw.getObjectByName('console-lamp');
  ownMaterials(button);
  ownMaterials(consoleLamp);

  // ---- 機器人 ----
  const bot = createRobot(assets);
  group.add(bot.root);

  // 零件依題目產生（init 時），每片是獨立複本
  const items = new THREE.Group();
  group.add(items);
  let parts = {};
  const carrier = createCarrier(items, { x: 0, z: 0 }, placePos, (p) => LAYERS.includes(p));

  let hovered = null, target = null;
  let tests = 0, testT = 0, spin = 0;

  return {
    group,
    robot: bot.root,
    get pickables() {
      return Object.values(parts);
    },
    targets: [
      { object: housing, spots: ['pack'] },
      { object: rack, spots: [...RACK_PLACES] },
      { object: bin, spots: ['bin'] },
      { object: sw, spots: ['console'] },
    ],
    packPos: world(packLamp),
    rackPos: Object.fromEntries(RACK_PLACES.map((r) => [r, placePos[r]])),
    binPos: placePos.bin,
    consolePos: world(consoleLamp),
    get busy() {
      return carrier.busy;
    },

    init(state) {
      items.clear();
      parts = {};
      carrier.reset();
      for (const [id, it] of Object.entries(state.items)) {
        const m = src.getObjectByName(NODE[it.kind]).clone(true);
        m.position.set(0, 0, 0);
        m.rotation.set(0, 0, 0);
        ownMaterials(m);
        m.userData.itemId = id;
        items.add(m);
        parts[id] = m;
      }
      for (const [p, id] of Object.entries(state.at)) if (id) carrier.place(parts[id], p);
      tests = state.tests;
      testT = 0;
      spin = 0;
    },
    animateTake(id, p, pose, duration, delay = 0) {
      carrier.take(parts[id], p, pose, duration, delay);
    },
    animatePut(id, p, pose, duration, delay = 0) {
      carrier.put(parts[id], p, pose, duration, delay);
    },
    setHovered(obj) {
      hovered = obj;
    },
    setTarget(id) {
      target = id ? parts[id] : null;
    },

    /** doneT：修好後的演出秒數（沒修好是 -1）。 */
    update(dt, state, { time, pose, reach = 0, press = 0, doneT = -1 }) {
      carrier.update(dt, pose);
      bot.update(dt, { holding: carrier.holding, reach, press, antennaColor: state.fixed ? CYAN : AMBER });
      const blink = 0.55 + 0.45 * Math.sin(time * 6);

      // 試接合：轉一下。打滑時外面幾層轉、裡面一頓一頓；卡住只抖一下
      if (state.tests !== tests) {
        tests = state.tests;
        testT = TEST_TIME;
      }
      testT = Math.max(0, testT - dt);
      const running = state.fixed && doneT >= 0 ? 1 : testT > 0 ? Math.sin((Math.PI * testT) / TEST_TIME) : 0;
      const result = state.fixed ? 'ok' : state.result;
      const jam = result === 'jam' && testT > 0;
      spin += dt * 6 * running * (jam ? 0 : 1);
      shaft.rotation.z = spin;
      if (!carrier.busy) {
        LAYERS.forEach((l, i) => {
          const id = state.at[l];
          if (!id) return;
          const m = parts[id];
          // 打滑：越裡面的層跟得越差
          const lag = result === 'slip' ? (Math.sin(time * 11 + i) > 0.4 ? 0.2 : 0.6) * (i < 3 ? 1 : 1.6) : 1;
          m.rotation.z = spin * Math.min(1, lag);
          m.position.copy(placePos[l]);
          if (jam) m.position.x += 0.006 * Math.sin(time * 70);
        });
      }
      // 報廢箱裡的摩擦片：沉在箱底
      for (const id of state.bin) if (!carrier.busy && state.hand !== id) parts[id].position.copy(placePos.bin);

      const bad = !state.fixed && testT > 0 && result !== 'ok';
      setLight(packLamp, state.fixed ? CYAN : bad ? RED : AMBER, state.fixed ? 1 : bad ? 0.4 + 0.6 * blink : 0.6);

      // 控制台
      button.position.y = buttonBase - 0.035 * press;
      setLight(button, state.fixed ? CYAN : AMBER, state.fixed ? 1 : 0.5 + 0.5 * blink);
      setLight(consoleLamp, state.fixed ? CYAN : testT > 0 ? (bad ? RED : CYAN) : DIM, state.fixed || testT > 0 ? 1 : 0.5);

      // 零件：目標或滑鼠指到的發青光；量過太薄的（還沒丟掉）發琥珀光
      for (const [id, m] of Object.entries(parts)) {
        const it = state.items[id];
        const thin = it.measured && isWorn(it) && !state.bin.includes(id);
        if (m === hovered || m === target) setEmissive(m, CYAN, 0.16);
        else if (thin && state.hand !== id) setEmissive(m, AMBER, 0.08 + 0.1 * blink);
        else setEmissive(m, '#000000', 0);
      }
    },

    dispose() {
      scene.remove(group);
    },
  };
}
