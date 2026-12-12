// 關卡 1-2 的可操作設備：配電櫃、零件匣、兩台推車、閘門開關、月台閘門與馬達箱、機器人。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { box, mat, ownMaterials, pickPlane, setEmissive, setLight } from '../../models.js';
import { createRobot, createCarrier, ease } from '../../robot.js';
import { CABINET, GATE, SWITCH, SPARE_CART, BIN_CART } from './layout.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const RED = new THREE.Color('#ff5a3c');
const DIM = new THREE.Color('#3a4a55');
const GATE_SLIDE = 1.35;
const CART_DROP = 0.07; // 零件匣比線圈矮，放在推車托架上時往下一點

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);
  const world = (node) => node.getWorldPosition(new THREE.Vector3());

  // ---- 配電櫃（規格 007） ----
  const cabinet = assets['power-cabinet'].root.clone(true);
  cabinet.position.set(CABINET.x, 0, CABINET.z);
  group.add(cabinet);
  cabinet.updateMatrixWorld(true);
  const points = {};
  for (const [id, node] of [['T1', 'tp-1'], ['T2', 'tp-2'], ['T3', 'tp-3']]) {
    points[id] = cabinet.getObjectByName(node);
    ownMaterials(points[id]);
  }

  // ---- 月台閘門與馬達箱（規格 008） ----
  const gate = assets['platform-gate'].root.clone(true);
  gate.position.set(GATE.x, 0, GATE.z);
  group.add(gate);
  // 門開著時點開口（看得到月台的那一塊）也算點出口
  gate.add(pickPlane(GATE.holeW, GATE.holeH, 0, GATE.holeH / 2, 0.02));
  gate.updateMatrixWorld(true);
  const leaves = [[gate.getObjectByName('gate-left'), -1], [gate.getObjectByName('gate-right'), 1]];
  const leafBase = leaves.map(([leaf]) => leaf.position.x);
  const gateLamp = gate.getObjectByName('gate-lamp');
  ownMaterials(gateLamp);
  const plug = gate.getObjectByName('motor-connector');
  const plugBase = plug.position.clone();
  points.T4 = gate.getObjectByName('tp-4');
  ownMaterials(points.T4);

  // ---- 閘門開關（沿用 006 測試台） ----
  const sw = assets['test-console'].root.clone(true);
  sw.position.set(SWITCH.x, 0, SWITCH.z);
  group.add(sw);
  const button = sw.getObjectByName('console-button');
  const buttonBase = button.position.y;
  const switchLamp = sw.getObjectByName('console-lamp');
  ownMaterials(button);
  ownMaterials(switchLamp);

  // ---- 推車（沿用 004）：備品推車、回收推車 ----
  const placePos = {};
  const trayLamps = {};
  const carts = [];
  for (const [cfg, left, right] of [[SPARE_CART, 'spareL', 'spareR'], [BIN_CART, 'binL', 'binR']]) {
    const cart = assets['parts-cart'].root.clone(true);
    cart.position.set(cfg.x, 0, cfg.z);
    group.add(cart);
    carts.push({ object: cart, spots: [left, right] });
    cart.updateMatrixWorld(true);
    for (const [place, slot, lamp] of [[left, 'slot-spare', 'tray-lamp-spare'], [right, 'slot-removed', 'tray-lamp-removed']]) {
      placePos[place] = world(cart.getObjectByName(slot)).add(new THREE.Vector3(0, -CART_DROP, 0));
      trayLamps[place] = cart.getObjectByName(lamp);
      ownMaterials(trayLamps[place]);
    }
  }
  placePos.fuseBay = world(cabinet.getObjectByName('bay-fuse'));
  placePos.relayBay = world(cabinet.getObjectByName('bay-relay'));

  // ---- 零件匣（規格 009）：每個都是獨立複本，掛在世界原點的 items 群組下 ----
  const items = new THREE.Group();
  group.add(items);
  const modules = {};
  for (const [id, node] of [['F1', 'fuse-module'], ['F2', 'fuse-module'], ['R1', 'relay-module'], ['R2', 'relay-module']]) {
    const m = assets['parts-modules'].root.getObjectByName(node).clone(true);
    m.position.set(0, 0, 0);
    m.rotation.set(0, 0, 0);
    ownMaterials(m);
    m.userData.itemId = id;
    items.add(m);
    modules[id] = m;
  }
  const carrier = createCarrier(items, { x: 0, z: 0 }, placePos, (place) => place === 'fuseBay' || place === 'relayBay');

  // ---- 牆上的線槽：配電櫃 → 沿牆往右 → 馬達箱 ----
  const tray = mat('#23292d', { metalness: 0.6, roughness: 0.5 });
  const cableBlack = mat('#15181a', { roughness: 0.6 });
  const cableRed = mat('#9a2a20', { roughness: 0.5 });
  const wallZ = GATE.z + 0.12;
  const runY = 2.55;
  const x0 = CABINET.x + CABINET.halfW - 0.2, x1 = GATE.x + 2.15;
  group.add(box(0.16, runY - 1.4, 0.12, tray, x0, (runY + 1.4) / 2, CABINET.z - 0.38));
  group.add(box(x1 - x0, 0.14, 0.14, tray, (x0 + x1) / 2, runY, wallZ));
  group.add(box(x1 - x0, 0.04, 0.05, cableBlack, (x0 + x1) / 2, runY + 0.03, wallZ + 0.06));
  group.add(box(x1 - x0, 0.04, 0.05, cableRed, (x0 + x1) / 2, runY - 0.03, wallZ + 0.06));
  group.add(box(0.14, runY - 1.05, 0.14, tray, x1 + 0.25, (runY + 1.05) / 2, wallZ));

  // ---- 閘門外：月台走道（閘門打開後看得到） ----
  const deck = mat('#3a4247', { metalness: 0.5, roughness: 0.6 });
  group.add(box(GATE.holeW + 0.4, 0.3, 2.4, deck, GATE.x, -0.15, GATE.z - 1.35));
  group.add(box(GATE.holeW + 0.4, 0.03, 0.18, mat('#e0aa22'), GATE.x, 0.015, GATE.z - 2.45));

  // ---- 機器人 ----
  const bot = createRobot(assets);
  group.add(bot.root);

  let hovered = null;
  let target = null;
  let plugWiggle = 0;

  return {
    group,
    robot: bot.root,
    pickables: Object.values(modules),
    /** 滑鼠點得到的設備，以及點了之後對應的定點（馬達接頭和 T4 都在馬達箱底下）。 */
    // 量測點本身排在前面：點到 T1 那一小塊就是去量 T1（T1 在配電櫃左側面，預設視角看不太到，也可以點它的標籤）
    targets: [
      ...Object.entries({ T1: 'tp1', T2: 'fuseBay', T3: 'relayBay', T4: 'motor' }).map(([id, spot]) => ({ object: points[id], spots: [spot] })),
      { object: cabinet, spots: ['tp1', 'fuseBay', 'relayBay'] },
      { object: gate.getObjectByName('motor-box'), spots: ['motor'] },
      { object: sw, spots: ['switch'] },
      ...carts,
    ],
    /** 點了走出去的出口（閘門）。 */
    exitObject: gate,
    /** 量測點在世界座標的位置（給標籤用）。 */
    pointPos: Object.fromEntries(Object.entries(points).map(([id, n]) => [id, world(n)])),

    get busy() {
      return carrier.busy;
    },

    init(state) {
      carrier.reset();
      for (const [place, id] of Object.entries(state.at)) if (id) carrier.place(modules[id], place);
    },
    animateTake(id, place, pose, duration, delay = 0) {
      carrier.take(modules[id], place, pose, duration, delay);
    },
    animatePut(id, place, pose, duration, delay = 0) {
      carrier.put(modules[id], place, pose, duration, delay);
    },
    /** 插緊接頭的動作：接頭先拔出再推回。 */
    wiggle() {
      plugWiggle = 1;
    },
    setHovered(obj) {
      hovered = obj;
    },
    setTarget(id) {
      target = id ? modules[id] : null;
    },

    /** ctx.measuring：正在量的點；ctx.reach／press：動作量。 */
    update(dt, state, { time, pose, reach = 0, press = 0, measuring = null }) {
      carrier.update(dt, pose);
      bot.update(dt, { holding: carrier.holding, reach, press, antennaColor: state.open ? CYAN : AMBER });
      const blink = 0.55 + 0.45 * Math.sin(time * 6);
      const flicker = Math.sin(time * 40) > 0;

      // 量測點：量的時候閃，量完顯示有電（青）／沒電（紅），沒量過暗
      for (const [id, node] of Object.entries(points)) {
        if (id === measuring) {
          setLight(node, flicker ? CYAN : AMBER, 1);
          continue;
        }
        const v = state.readings[id];
        setLight(node, v === true ? CYAN : v === false ? RED : DIM, v === null ? 0.4 : 1);
      }

      // 閘門開關：按鈕按下；開著亮青，關著暗
      button.position.y = buttonBase - 0.035 * press;
      setLight(button, state.switchOn ? CYAN : AMBER, state.switchOn ? 1 : 0.5 + 0.5 * blink);
      setLight(switchLamp, state.switchOn ? CYAN : DIM, state.switchOn ? 1 : 0.5);

      // 馬達接頭：鬆脫時稍微突出歪斜；插緊動作時拔出再推回
      plugWiggle = Math.max(0, plugWiggle - dt / 1.2);
      const out = (state.connector === 'loose' ? 0.035 : 0) + 0.08 * Math.sin(Math.PI * plugWiggle);
      plug.position.set(plugBase.x, plugBase.y, plugBase.z + out);
      plug.rotation.x = state.connector === 'loose' ? -0.18 : 0;

      // 閘門：打開時兩扇往兩側滑開；燈關著琥珀、打開青
      const g = ease(Math.min(1, state.gate));
      leaves.forEach(([leaf, s], i) => (leaf.position.x = leafBase[i] + s * GATE_SLIDE * g));
      setLight(gateLamp, state.open ? CYAN : AMBER, state.open ? 1 : 0.45 + 0.35 * blink);

      // 推車格位燈：有零件匣亮青，空格暗
      for (const [place, lamp] of Object.entries(trayLamps)) setLight(lamp, CYAN, state.at[place] ? 1 : 0.06);

      // 零件匣：目標或滑鼠指到的發青光；量出來壞掉的原裝零件匣發琥珀光
      const badId = state.found === 'fuse' ? 'F1' : state.found === 'relay' ? 'R1' : null;
      for (const [id, m] of Object.entries(modules)) {
        if (m === hovered || m === target) setEmissive(m, CYAN, 0.35);
        else if (id === badId && !state.items[id].ok) setEmissive(m, AMBER, 0.3 + 0.25 * blink);
        else setEmissive(m, '#000000', 0);
      }
    },

    dispose() {
      scene.remove(group);
    },
  };
}
