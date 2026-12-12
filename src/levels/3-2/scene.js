// 關卡 3-2 的可操作設備：儲氣槽、供氣管（四個隔離閥、四個法蘭量測口）、氣密艙門與控制盤、機器人。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { ownMaterials, setLight } from '../../models.js';
import { createRobot } from '../../robot.js';
import { PIPE, VALVE_X, PORT_X, TANK, DOOR, PANEL } from './layout.js';
import { VALVE, PORT } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const RED = new THREE.Color('#ff5a3c');
const DIM = new THREE.Color('#3a4a55');
export const TEST_TIME = 3.0; // 加壓測試演出：門關上、加壓、（失敗）再打開
const DOOR_SLIDE = 0.42;

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);
  const world = (node) => node.getWorldPosition(new THREE.Vector3());
  const src = assets['airlock-line'].root;
  const place = (name, x, y, z) => {
    const m = src.getObjectByName(name).clone(true);
    m.position.set(x, y, z);
    m.rotation.set(0, 0, 0);
    m.scale.set(1, 1, 1);
    group.add(m);
    return m;
  };

  // ---- 儲氣槽與管路（規格 022） ----
  place('air-tank', TANK.x, 0, TANK.z);
  const pipe = place('pipe-straight', PIPE.x0, PIPE.y, PIPE.z);
  pipe.scale.x = PIPE.x1 - PIPE.x0; // 原點在左端、沿 +X 長 1 m

  const valves = {};
  for (const [id, x] of Object.entries(VALVE_X)) {
    const m = place('pipe-valve', x, PIPE.y, PIPE.z);
    const handle = m.getObjectByName('valve-handle');
    const lamp = m.getObjectByName('valve-lamp');
    ownMaterials(lamp);
    valves[VALVE[id]] = { m, handle, lamp, rest: handle.rotation.y, k: 0 };
  }
  const flanges = {};
  for (const [id, x] of Object.entries(PORT_X)) {
    const m = place('pipe-flange', x, PIPE.y, PIPE.z);
    const lamp = m.getObjectByName('port-lamp');
    const seal = m.getObjectByName('seal-ring');
    ownMaterials(lamp);
    ownMaterials(seal);
    flanges[PORT[id]] = { m, lamp, seal, pos: world(lamp) };
  }

  // ---- 氣密艙門與控制盤 ----
  const door = place('airlock-door', DOOR.x, 0, DOOR.z + 0.1);
  const leaves = [door.getObjectByName('door-left'), door.getObjectByName('door-right')];
  const leafRest = leaves.map((l) => l.position.x);
  const doorLamp = door.getObjectByName('door-lamp');
  ownMaterials(doorLamp);
  const panel = place('door-panel', PANEL.x, 0, PANEL.z);
  const button = panel.getObjectByName('door-button');
  const gauge = panel.getObjectByName('pressure-gauge');
  ownMaterials(button);
  ownMaterials(gauge);
  const buttonBase = button.position.y;

  // ---- 機器人 ----
  const bot = createRobot(assets);
  group.add(bot.root);

  let doorK = 0;

  return {
    group,
    robot: bot.root,
    pickables: [],
    targets: [
      ...Object.entries(valves).map(([v, x]) => ({ object: x.m, spots: [`v${v}`] })),
      ...Object.entries(flanges).map(([k, x]) => ({ object: x.m, spots: [`p${k}`] })),
      { object: door, spots: ['door'] },
      { object: panel, spots: ['door'] },
    ],
    busy: false,
    portPos: Object.fromEntries(Object.entries(flanges).map(([k, x]) => [k, x.pos])),
    valvePos: Object.fromEntries(Object.entries(valves).map(([v, x]) => [v, world(x.m)])),
    gaugePos: world(gauge),

    init() {},

    /** testT：加壓測試開始後幾秒（沒在測是 -1）。 */
    update(dt, state, { time, reach = 0, press = 0, testT = -1 }) {
      bot.update(dt, { holding: false, reach, press, antennaColor: state.pressurized || state.done ? CYAN : AMBER });
      const blink = 0.55 + 0.45 * Math.sin(time * 6);

      // 隔離閥：把手和管子平行是開、轉 90° 是關；開著亮青、關著琥珀
      for (const [v, x] of Object.entries(valves)) {
        x.k += ((state.open[v] ? 0 : 1) - x.k) * Math.min(1, dt * 8);
        x.handle.rotation.y = x.rest + (Math.PI / 2) * x.k;
        setLight(x.lamp, state.open[v] ? CYAN : AMBER, 0.8);
      }

      // 量測口：下降紅閃、穩定青、沒量暗；換過密封圈的那圈微微發青
      for (const [k, x] of Object.entries(flanges)) {
        const r = state.readings[k];
        setLight(x.lamp, r === 'falling' ? RED : r === 'steady' ? CYAN : DIM, r === 'falling' ? 0.4 + 0.6 * blink : r ? 0.9 : 0.3);
        setLight(x.seal, state.replaced.includes(+k) ? CYAN : DIM, state.replaced.includes(+k) ? 0.4 : 0.05);
      }

      // 艙門：加壓測試時關上；失敗後再打開，成功就一直關著
      const closing = testT >= 0 || state.pressurized || state.done;
      const fail = testT >= 0 && !state.pressurized;
      const shut = closing && !(fail && testT > TEST_TIME - 0.6);
      doorK += ((shut ? 1 : 0) - doorK) * Math.min(1, dt * 4);
      leaves.forEach((l, i) => (l.position.x = leafRest[i] + (i ? 1 : -1) * DOOR_SLIDE * (1 - doorK)));
      const testing = testT >= 0 && testT > 0.8;
      setLight(doorLamp, state.pressurized || state.done ? CYAN : testing ? RED : AMBER,
        state.pressurized || state.done ? 1 : testing ? 0.4 + 0.6 * blink : 0.5);
      setLight(gauge, state.pressurized || state.done ? CYAN : testing ? RED : AMBER, 0.8);
      button.position.y = buttonBase - 0.03 * press;
      setLight(button, state.pressurized || state.done ? CYAN : AMBER, 0.5 + 0.4 * blink);
    },

    dispose() {
      scene.remove(group);
    },
  };
}
