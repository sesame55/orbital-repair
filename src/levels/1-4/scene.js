// 關卡 1-4 的可操作設備：切換箱、備援電池、充電推車、磁浮平台、閘門、機器人。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { box, mat, ownMaterials, pickPlane, setEmissive, setLight } from '../../models.js';
import { createRobot, createCarrier, ease } from '../../robot.js';
import { SWITCHBOX, CHARGE_CART, GATE, PLATFORM, TRENCH } from './layout.js';
import { CHARGER, FULL } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const RED = new THREE.Color('#ff5a3c');
const DIM = new THREE.Color('#3a4a55');
const GATE_SLIDE = 1.35;
const CART_DROP = 0.07; // 電池和零件匣同外框，放在推車托架上時往下一點
// 切換開關旋鈕的角度（繞 Z）：關朝上、閘門往左、平台往右
const KNOB_ANGLE = { off: 0, gate: 0.8, platform: -0.8 };

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);
  const world = (node) => node.getWorldPosition(new THREE.Vector3());

  // ---- 切換箱（規格 013） ----
  const switchBox = assets['battery-switch-box'].root.clone(true);
  switchBox.position.set(SWITCHBOX.x, 0, SWITCHBOX.z);
  group.add(switchBox);
  switchBox.updateMatrixWorld(true);
  const knob = switchBox.getObjectByName('selector-knob');
  const knobBase = knob.rotation.z;
  const lamps = {};
  for (const name of ['lamp-gate', 'lamp-platform', 'charge-1', 'charge-2']) {
    lamps[name] = switchBox.getObjectByName(name);
    ownMaterials(lamps[name]);
  }

  // ---- 充電推車（沿用 004） ----
  const placePos = { bay: world(switchBox.getObjectByName('bay-battery')) };
  const cart = assets['parts-cart'].root.clone(true);
  cart.position.set(CHARGE_CART.x, 0, CHARGE_CART.z);
  group.add(cart);
  cart.updateMatrixWorld(true);
  const trayLamps = {};
  for (const [place, slot, lamp] of [['chargeL', 'slot-spare', 'tray-lamp-spare'], ['chargeR', 'slot-removed', 'tray-lamp-removed']]) {
    placePos[place] = world(cart.getObjectByName(slot)).add(new THREE.Vector3(0, -CART_DROP, 0));
    trayLamps[place] = cart.getObjectByName(lamp);
    ownMaterials(trayLamps[place]);
  }
  // 充電格旁的充電座（一個小箱子加線，表示這格會充電）
  const chargerPad = box(0.3, 0.18, 0.12, mat('#23292d', { metalness: 0.5 }), placePos.chargeL.x, 0.67, CHARGE_CART.z - 0.4);
  // 充電燈做大一點，充電中的閃爍才看得出來
  const chargerLamp = box(0.24, 0.07, 0.02, mat('#555', { emissive: '#000' }), placePos.chargeL.x, 0.72, CHARGE_CART.z - 0.33);
  group.add(chargerPad, chargerLamp);

  // ---- 備援電池（規格 014） ----
  const items = new THREE.Group();
  group.add(items);
  const battery = assets['backup-battery'].root.getObjectByName('backup-battery').clone(true);
  battery.position.set(0, 0, 0);
  battery.rotation.set(0, 0, 0);
  ownMaterials(battery);
  battery.userData.itemId = 'BAT';
  items.add(battery);
  const carrier = createCarrier(items, { x: 0, z: 0 }, placePos, (place) => place === 'bay');

  // ---- 磁浮平台（沿用 002） ----
  const platform = assets['lift-platform'].root.clone(true);
  const edges = ['edge-light-front', 'edge-light-back'].map((n) => platform.getObjectByName(n));
  const pads = ['coil-pad-left', 'coil-pad-right'].map((n) => platform.getObjectByName(n));
  for (const n of [...edges, ...pads]) ownMaterials(n);
  platform.position.set(0, PLATFORM.lowY, 0);
  group.add(platform);

  // ---- 閘門（沿用 008） ----
  const gate = assets['platform-gate'].root.clone(true);
  gate.position.set(GATE.x, 0, GATE.z);
  group.add(gate);
  // 門開著時點開口（看得到月台的那一塊）也算點出口
  gate.add(pickPlane(GATE.holeW, GATE.holeH, 0, GATE.holeH / 2, 0.02));
  const leaves = [[gate.getObjectByName('gate-left'), -1], [gate.getObjectByName('gate-right'), 1]];
  const leafBase = leaves.map(([leaf]) => leaf.position.x);
  const gateLamp = gate.getObjectByName('gate-lamp');
  ownMaterials(gateLamp);

  // ---- 牆上的線槽：切換箱 → 沿牆往閘門那邊 → 一條下到溝裡的平台、一條到閘門馬達 ----
  const tray = mat('#23292d', { metalness: 0.6, roughness: 0.5 });
  const wallZ = GATE.z + 0.12, runY = 2.55;
  const toGate = Math.sign(GATE.x - SWITCHBOX.x);
  const x0 = SWITCHBOX.x + 0.2 * toGate, x1 = GATE.x + 2.15;
  group.add(box(Math.abs(x1 - x0), 0.14, 0.14, tray, (x0 + x1) / 2, runY, wallZ));
  group.add(box(0.14, runY - 1.3, 0.14, tray, x0, (runY + 1.3) / 2, wallZ));
  group.add(box(0.14, runY + TRENCH.depth, 0.14, tray, -toGate * (TRENCH.halfWidth - 0.3), (runY - TRENCH.depth) / 2, wallZ));
  group.add(box(0.14, runY - 1.05, 0.14, tray, x1 + 0.25, (runY + 1.05) / 2, wallZ));

  // ---- 機器人 ----
  const bot = createRobot(assets);
  group.add(bot.root);

  let hovered = null;
  let target = null;

  return {
    group,
    robot: bot.root,
    pickables: [battery],
    /** 滑鼠點得到的設備，以及點了之後對應的定點。 */
    targets: [
      { object: switchBox, spots: ['bay', 'selector'] },
      { object: cart, spots: ['chargeL', 'chargeR'] },
    ],
    /** 點了走出去的出口（閘門）。 */
    exitObject: gate,

    get busy() {
      return carrier.busy;
    },

    init(state) {
      carrier.reset();
      for (const [place, id] of Object.entries(state.at)) if (id) carrier.place(battery, place);
    },
    animateTake(place, pose, duration, delay = 0) {
      carrier.take(battery, place, pose, duration, delay);
    },
    animatePut(place, pose, duration, delay = 0) {
      carrier.put(battery, place, pose, duration, delay);
    },
    setHovered(obj) {
      hovered = obj;
    },
    setTarget(on) {
      target = on ? battery : null;
    },

    update(dt, state, { time, pose, reach = 0, press = 0 }) {
      carrier.update(dt, pose);
      const ready = state.latched && state.plat >= 1;
      bot.update(dt, { holding: carrier.holding, reach, press, antennaColor: ready ? CYAN : AMBER });
      const blink = 0.55 + 0.45 * Math.sin(time * 6);
      const cells = Math.floor(state.charge + 1e-6);
      const hasBattery = state.at.bay === 'BAT';

      // 切換開關：旋鈕轉到目前位置；送電中的那一邊亮青
      const want = knobBase + KNOB_ANGLE[state.selector];
      knob.rotation.z += (want - knob.rotation.z) * Math.min(1, dt * 12);
      setLight(lamps['lamp-gate'], CYAN, hasBattery && state.selector === 'gate' && (state.gateMoving || state.latched) ? 1 : 0.06);
      setLight(lamps['lamp-platform'], CYAN, state.platPowered ? 1 : 0.06);
      // 電量格：裝在切換箱時顯示電量；沒電時第一格閃紅
      for (const [i, name] of [[1, 'charge-1'], [2, 'charge-2']]) {
        if (!hasBattery) setLight(lamps[name], DIM, 0.3);
        else if (cells >= i) setLight(lamps[name], CYAN, 1);
        else setLight(lamps[name], i === 1 ? RED : DIM, i === 1 ? 0.3 + 0.7 * blink : 0.3);
      }

      // 充電推車：充電中琥珀閃，充飽亮青，空的暗
      const charging = state.at[CHARGER] === 'BAT';
      setLight(chargerLamp, charging && state.charge >= FULL ? CYAN : AMBER, charging ? (state.charge >= FULL ? 1 : 0.3 + 0.7 * blink) : 0.06);
      // 格位燈：有東西亮青；充電格正在充電時跟著充電燈閃琥珀，不讓青光蓋過去
      const filling = charging && state.charge < FULL;
      for (const [place, lamp] of Object.entries(trayLamps)) {
        if (place === CHARGER && filling) setLight(lamp, AMBER, 0.3 + 0.7 * blink);
        else setLight(lamp, CYAN, state.at[place] ? 1 : 0.06);
      }

      // 平台：送電時升起、斷電降回溝底；有電亮青，沒電琥珀
      platform.position.y = PLATFORM.lowY + PLATFORM.travel * ease(Math.min(1, state.plat));
      for (const e of edges) setLight(e, state.platPowered ? CYAN : AMBER, state.platPowered ? 1 : 0.45 + 0.35 * blink);
      for (const p of pads) setLight(p, CYAN, state.platPowered ? 1 : 0.08);

      // 閘門：打開時兩扇往兩側滑開；卡住後亮青，打開中閃青，關著琥珀
      const g = ease(Math.min(1, state.gate));
      leaves.forEach(([leaf, s], i) => (leaf.position.x = leafBase[i] + s * GATE_SLIDE * g));
      setLight(gateLamp, state.latched ? CYAN : state.gateMoving ? CYAN : AMBER,
        state.latched ? 1 : state.gateMoving ? 0.4 + 0.6 * blink : 0.45 + 0.35 * blink);

      // 電池：目標或滑鼠指到的發青光（充電中只在滑鼠指到時微微發光，免得蓋過充電燈）
      const glow = battery === hovered || (battery === target && !filling);
      setEmissive(battery, glow ? CYAN : '#000000', glow ? (filling ? 0.12 : 0.35) : 0);
    },

    dispose() {
      scene.remove(group);
    },
  };
}
