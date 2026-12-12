// 關卡 2-1 的可操作設備：貨運升降機（平台六格、負載表）、貨箱、配重塊、配重推車、試升控制台、機器人。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { box, mat, ownMaterials, setEmissive, setLight } from '../../models.js';
import { createRobot, createCarrier, ease } from '../../robot.js';
import { LIFT, CONSOLE, CW_CART } from './layout.js';
import { SLOTS, CRATES, load } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const RED = new THREE.Color('#ff5a3c');
const DIM = new THREE.Color('#3a4a55');
const CART_DROP = 0.07; // 貨箱和零件匣同外框，放在推車托架上時往下一點
// 每個貨箱的顏色不同，方便分辨
const CRATE_TINT = { A: '#9a6b3c', B: '#5f7f3a', C: '#3f6f8a', D: '#8a3f3a' };
const TILT_TIME = 1.6; // 試升失敗：抬起、傾斜、落回（秒）
const TILT_ANGLE = 0.07;

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);
  const world = (node) => node.getWorldPosition(new THREE.Vector3());

  // ---- 貨運升降機（規格 015） ----
  const lift = assets['freight-lift'].root.clone(true);
  lift.position.set(LIFT.x, 0, LIFT.z);
  group.add(lift);
  lift.updateMatrixWorld(true);
  const deck = lift.getObjectByName('lift-deck');
  const gauges = { L: lift.getObjectByName('gauge-left'), R: lift.getObjectByName('gauge-right') };
  const liftLamp = lift.getObjectByName('lift-lamp');
  for (const n of [gauges.L, gauges.R, liftLamp]) ownMaterials(n);
  const placePos = {};
  for (const id of SLOTS) placePos[id] = world(lift.getObjectByName(`slot-${id}`));
  const pivot = new THREE.Vector3(LIFT.x, 0, LIFT.z);

  // ---- 試升控制台（沿用 006） ----
  const sw = assets['test-console'].root.clone(true);
  sw.position.set(CONSOLE.x, 0, CONSOLE.z);
  group.add(sw);
  const button = sw.getObjectByName('console-button');
  const buttonBase = button.position.y;
  const consoleLamp = sw.getObjectByName('console-lamp');
  ownMaterials(button);
  ownMaterials(consoleLamp);

  // ---- 配重推車（沿用 004） ----
  const cart = assets['parts-cart'].root.clone(true);
  cart.position.set(CW_CART.x, 0, CW_CART.z);
  group.add(cart);
  cart.updateMatrixWorld(true);
  const trayLamps = {};
  for (const [place, slot, lamp] of [['cwL', 'slot-spare', 'tray-lamp-spare'], ['cwR', 'slot-removed', 'tray-lamp-removed']]) {
    placePos[place] = world(cart.getObjectByName(slot)).add(new THREE.Vector3(0, -CART_DROP, 0));
    trayLamps[place] = cart.getObjectByName(lamp);
    ownMaterials(trayLamps[place]);
  }

  // ---- 貨箱與配重塊（規格 016） ----
  const items = new THREE.Group();
  group.add(items);
  const objs = {};
  const src = assets['cargo-crates'].root;
  for (const id of [...CRATES, 'W1', 'W2']) {
    const m = src.getObjectByName(id.startsWith('W') ? 'counterweight' : 'cargo-crate').clone(true);
    m.position.set(0, 0, 0);
    m.rotation.set(0, 0, 0);
    ownMaterials(m);
    if (CRATE_TINT[id]) {
      // 只把木箱本體染色（第一個網格），框條保持原色
      const body = m.children.find((c) => c.isMesh) ?? null;
      body?.material?.color?.set(CRATE_TINT[id]);
    }
    if (id === 'W2') m.add(box(0.45, 0.04, 0.51, mat('#efae48'), 0, -0.04, 0.25)); // 重 2 的配重多一道黃條
    m.userData.itemId = id;
    items.add(m);
    objs[id] = m;
  }
  const carrier = createCarrier(items, { x: 0, z: 0 }, placePos, () => false);

  // ---- 機器人 ----
  const bot = createRobot(assets);
  group.add(bot.root);

  let hovered = null;
  let target = null;
  let lastTests = 0;
  let tiltT = 0, tiltSide = 0;
  const tmp = new THREE.Vector3();

  /** 平台目前的高度與傾斜（試升失敗的抬起傾斜、成功後的上升）。 */
  function deckPose(state) {
    if (state.lifted) return { y: LIFT.rise * ease(Math.min(1, state.rise ?? 0)), angle: 0 };
    const k = tiltT > 0 ? Math.sin(Math.PI * (1 - tiltT / TILT_TIME)) : 0;
    return { y: 0.15 * k, angle: -tiltSide * TILT_ANGLE * k };
  }

  return {
    group,
    robot: bot.root,
    pickables: Object.values(objs),
    targets: [
      { object: deck, spots: [...SLOTS] },
      { object: cart, spots: ['cwL', 'cwR'] },
      { object: sw, spots: ['console'] },
    ],

    get busy() {
      return carrier.busy;
    },
    /** 貨箱、配重塊目前在世界座標的位置（標籤用）。 */
    itemPos(id) {
      return objs[id].getWorldPosition(new THREE.Vector3());
    },
    gaugePos: { L: world(gauges.L), R: world(gauges.R) },

    init(state) {
      carrier.reset();
      deck.position.y = 0;
      deck.rotation.z = 0;
      lastTests = 0;
      tiltT = 0;
      for (const [place, id] of Object.entries(state.at)) if (id) carrier.place(objs[id], place);
    },
    animateTake(id, place, pose, duration, delay = 0) {
      carrier.take(objs[id], place, pose, duration, delay);
    },
    animatePut(id, place, pose, duration, delay = 0) {
      carrier.put(objs[id], place, pose, duration, delay);
    },
    setHovered(obj) {
      hovered = obj;
    },
    setTarget(id) {
      target = id ? objs[id] : null;
    },

    update(dt, state, { time, pose, reach = 0, press = 0 }) {
      carrier.update(dt, pose);
      bot.update(dt, { holding: carrier.holding, reach, press, antennaColor: state.lifted ? CYAN : AMBER });
      const blink = 0.55 + 0.45 * Math.sin(time * 6);

      // 試升失敗：平台抬起一點、往重的一側傾斜、落回
      if (state.tests !== lastTests) {
        lastTests = state.tests;
        if (state.lastTest?.result === 'tilt') {
          tiltT = TILT_TIME;
          tiltSide = state.lastTest.side === 'L' ? -1 : 1;
        }
      }
      tiltT = Math.max(0, tiltT - dt);
      const { y, angle } = deckPose(state);
      deck.position.y = y;
      deck.rotation.z = angle;

      // 平台上的貨箱跟著平台動（繞平台中心轉、往上抬）
      if (!carrier.busy) {
        const c = Math.cos(angle), s = Math.sin(angle);
        for (const place of SLOTS) {
          const id = state.at[place];
          if (!id) continue;
          tmp.copy(placePos[place]).sub(pivot);
          const m = objs[id];
          m.position.set(pivot.x + tmp.x * c - tmp.y * s, tmp.x * s + tmp.y * c + y, placePos[place].z);
          m.rotation.z = angle;
        }
      }

      // 負載表：兩側差 1 以內亮青，否則重的一側亮紅、輕的一側琥珀
      const { left, right } = load(state);
      const even = Math.abs(left - right) <= 1;
      setLight(gauges.L, even ? CYAN : left > right ? RED : AMBER, 0.8);
      setLight(gauges.R, even ? CYAN : right > left ? RED : AMBER, 0.8);
      setLight(liftLamp, state.lifted ? CYAN : tiltT > 0 ? RED : AMBER, state.lifted ? 1 : tiltT > 0 ? 0.4 + 0.6 * blink : 0.5);

      // 控制台
      button.position.y = buttonBase - 0.035 * press;
      setLight(button, state.lifted ? CYAN : AMBER, state.lifted ? 1 : 0.5 + 0.5 * blink);
      setLight(consoleLamp, even ? CYAN : DIM, even ? 1 : 0.5);
      for (const [place, lamp] of Object.entries(trayLamps)) setLight(lamp, CYAN, state.at[place] ? 1 : 0.06);

      for (const m of Object.values(objs)) {
        setEmissive(m, m === hovered || m === target ? CYAN : '#000000', m === hovered || m === target ? 0.35 : 0);
      }
    },

    dispose() {
      scene.remove(group);
    },
  };
}
