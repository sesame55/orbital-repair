// 關卡 3-4 的可操作設備：配電端子箱、十二芯線束、四個接線盒、燈號盤、十二盞燈號、機器人。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { ownMaterials, setLight } from '../../models.js';
import { createRobot } from '../../robot.js';
import { HARNESS, SOURCE, BOX_X, JBOX, PANEL, LAMP_X, LAMP_Y } from './layout.js';
import { BOX, WIRES, lampState } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const RED = new THREE.Color('#ff5a3c');
const DIM = new THREE.Color('#3a4a55');
const WARM = new THREE.Color('#ffd27a');
export const DONE_TIME = 2.2; // 修好後燈號依序亮起的演出
const LID_OPEN = 1.9; // 接線盒蓋往上掀開的角度

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);
  const world = (node) => node.getWorldPosition(new THREE.Vector3());
  const src = assets['wall-harness'].root;
  const place = (name, x, y, z) => {
    const m = src.getObjectByName(name).clone(true);
    m.position.set(x, y, z);
    m.rotation.set(0, 0, 0);
    m.scale.set(1, 1, 1);
    group.add(m);
    m.updateMatrixWorld(true);
    return m;
  };

  // ---- 配電端子箱、線束（規格 025） ----
  const source = place('harness-source', SOURCE.x, 0, SOURCE.z);
  const cable = place('harness-cable', HARNESS.x0, HARNESS.y, HARNESS.z);
  cable.scale.x = HARNESS.x1 - HARNESS.x0; // 原點在左端、沿 +X 長 1 m

  // ---- 四個接線盒 ----
  const boxes = {};
  for (const [id, x] of Object.entries(BOX_X)) {
    const m = place('junction-box', x, 0, JBOX.z);
    const lid = m.getObjectByName('box-lid');
    const lamp = m.getObjectByName('box-lamp');
    ownMaterials(lamp);
    boxes[BOX[id]] = { m, lid, lamp, rest: lid.rotation.x, k: 0, pos: world(lamp) };
  }

  // ---- 燈號盤 ----
  const panel = place('lamp-panel', PANEL.x, 0, PANEL.z);
  const sw = panel.getObjectByName('panel-switch');
  const panelLamp = panel.getObjectByName('panel-lamp');
  ownMaterials(sw);
  ownMaterials(panelLamp);
  const swBase = sw.position.y;

  // ---- 十二盞燈號 ----
  const lamps = LAMP_X.map((x) => {
    const m = place('wall-lamp', x, LAMP_Y, -2.92);
    const light = m.getObjectByName('wall-lamp-light');
    ownMaterials(light);
    return light;
  });

  // ---- 機器人 ----
  const bot = createRobot(assets);
  group.add(bot.root);

  return {
    group,
    robot: bot.root,
    pickables: [],
    targets: [
      ...Object.entries(boxes).map(([k, b]) => ({ object: b.m, spots: [`j${k}`] })),
      { object: panel, spots: ['panel'] },
      { object: source, spots: ['j1'] },
    ],
    boxPos: Object.fromEntries(Object.entries(boxes).map(([k, b]) => [k, b.pos])),
    panelPos: world(panelLamp),
    lampPos: LAMP_X.map((x) => new THREE.Vector3(x, LAMP_Y, -2.85)),

    init() {},

    /** working：正在修的接線盒編號（蓋子掀開）；doneT：修好後的演出秒數。 */
    update(dt, state, { time, reach = 0, press = 0, working = null, doneT = -1 }) {
      bot.update(dt, { holding: false, reach, press, antennaColor: state.fixed ? CYAN : AMBER });
      const blink = 0.55 + 0.45 * Math.sin(time * 6);

      // 接線盒：修的時候蓋子掀開；量過有問題的盒子燈琥珀，修好的青，其他暗
      for (const [k, b] of Object.entries(boxes)) {
        b.k += ((working === +k ? 1 : 0) - b.k) * Math.min(1, dt * 6);
        b.lid.rotation.x = b.rest - LID_OPEN * b.k;
        const fixedHere = (state.looseFixed && state.loose.box === +k) || (state.brokenFixed && state.broken.box === +k);
        setLight(b.lamp, fixedHere ? CYAN : working === +k ? AMBER : DIM, fixedHere ? 0.9 : working === +k ? 0.4 + 0.6 * blink : 0.3);
      }

      // 燈號：送電後才亮。通的穩定亮、時通時斷的亂閃、斷的不亮；修好後依序全亮
      for (const w of WIRES) {
        const light = lamps[w - 1];
        if (state.fixed) {
          const on = doneT < 0 || doneT > (w - 1) * 0.12;
          setLight(light, WARM, on ? 1.2 : 0.05);
          continue;
        }
        if (!state.powered) {
          setLight(light, DIM, 0.05);
          continue;
        }
        const s = lampState(state, w);
        const flick = Math.sin(time * 13 + w * 1.7) + Math.sin(time * 7.3 + w) > 0.4;
        setLight(light, WARM, s === 'ok' ? 1.0 : s === 'flaky' ? (flick ? 1.0 : 0.05) : 0.03);
      }

      // 燈號盤：開關按下；修好青，送電後有問題紅閃，沒送電琥珀閃
      sw.position.y = swBase - 0.03 * press;
      const bad = state.powered && !state.fixed;
      setLight(sw, state.fixed ? CYAN : AMBER, state.fixed ? 1 : 0.5 + 0.4 * blink);
      setLight(panelLamp, state.fixed ? CYAN : bad ? RED : AMBER, state.fixed ? 1 : bad ? 0.4 + 0.6 * blink : 0.5);
    },

    dispose() {
      scene.remove(group);
    },
  };
}
