// 關卡 1-3 的可操作設備：升降平台（四座軸承座）、軸承零件、兩台推車、試運轉控制台、機器人。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { box, mat, ownMaterials, setEmissive, setLight } from '../../models.js';
import { createRobot, createCarrier, ease } from '../../robot.js';
import { LIFT, CONSOLE, WORK_CART, PARTS_CART } from './layout.js';
import { COLUMNS, COLUMN_NO, LAYERS, columnSound } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const RED = new THREE.Color('#ff5a3c');
const DIM = new THREE.Color('#3a4a55');
// 軸承零件比線圈矮，放在推車托架上時往下一點。012 v0.1：往下 0.05 時護蓋下緣低於托盤約 0.02，
// 改成 0.035：護蓋大約貼著托盤，軸承和固定環略微懸空（約 0.03）。
const CART_DROP = 0.035;
// 每一層零件的插入端（原點）在座口正面往裡多深：軸承最裡面，固定環在軸承前面，護蓋貼在座口外
const LAYER_DEPTH = { bearing: -0.3, ring: -0.04, cover: 0 };

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);
  const world = (node) => node.getWorldPosition(new THREE.Vector3());

  // ---- 升降平台（規格 011）：甲板和四座軸承座在 lift-carriage 底下，完成時整組上升 ----
  const lift = assets['guide-rail-lift'].root.clone(true);
  lift.position.set(LIFT.x, 0, LIFT.z);
  group.add(lift);
  lift.updateMatrixWorld(true);
  const carriage = lift.getObjectByName('lift-carriage');
  const deck = lift.getObjectByName('lift-deck');
  const liftLamp = lift.getObjectByName('lift-lamp');
  ownMaterials(liftLamp);
  const seatPos = {};
  COLUMNS.forEach((col, i) => (seatPos[col] = world(lift.getObjectByName(`seat-${i + 1}`))));

  // ---- 試運轉控制台（沿用 006 測試台） ----
  const sw = assets['test-console'].root.clone(true);
  sw.position.set(CONSOLE.x, 0, CONSOLE.z);
  group.add(sw);
  const button = sw.getObjectByName('console-button');
  const buttonBase = button.position.y;
  const consoleLamp = sw.getObjectByName('console-lamp');
  ownMaterials(button);
  ownMaterials(consoleLamp);

  // ---- 推車（沿用 004）：工作推車、零件推車 ----
  const placePos = {};
  const trayLamps = {};
  const carts = [];
  for (const [cfg, left, right] of [[WORK_CART, 'workL', 'workR'], [PARTS_CART, 'partsL', 'partsR']]) {
    const cart = assets['parts-cart'].root.clone(true);
    cart.position.set(cfg.x, 0, cfg.z);
    group.add(cart);
    cart.updateMatrixWorld(true);
    carts.push({ object: cart, spots: [left, right] });
    for (const [place, slot, lamp] of [[left, 'slot-spare', 'tray-lamp-spare'], [right, 'slot-removed', 'tray-lamp-removed']]) {
      placePos[place] = world(cart.getObjectByName(slot)).add(new THREE.Vector3(0, -CART_DROP, 0));
      trayLamps[place] = cart.getObjectByName(lamp);
      ownMaterials(trayLamps[place]);
    }
  }
  // 軸承座的三層
  for (const col of COLUMNS) {
    for (const layer of LAYERS) placePos[`${col}.${layer}`] = seatPos[col].clone().add(new THREE.Vector3(0, 0, LAYER_DEPTH[layer]));
  }

  // ---- 軸承零件（規格 012）：每個都是獨立複本，掛在世界原點的 items 群組下 ----
  const items = new THREE.Group();
  group.add(items);
  const parts = {};
  const NODE = { bearing: 'bearing-unit', ring: 'retaining-ring', cover: 'bearing-cover' };
  const ids = [...COLUMNS.flatMap((c) => [`B${COLUMN_NO[c]}`, `R${COLUMN_NO[c]}`, `C${COLUMN_NO[c]}`]), 'S'];
  const typeOf = (id) => (id[0] === 'R' ? 'ring' : id[0] === 'C' ? 'cover' : 'bearing');
  for (const id of ids) {
    const m = assets['bearing-parts'].root.getObjectByName(NODE[typeOf(id)]).clone(true);
    m.position.set(0, 0, 0);
    m.rotation.set(0, 0, 0);
    ownMaterials(m);
    m.userData.itemId = id;
    items.add(m);
    parts[id] = m;
  }
  const carrier = createCarrier(items, { x: 0, z: 0 }, placePos, (place) => place.includes('.'));

  // ---- 控制台到平台的線槽（沿牆） ----
  const tray = mat('#23292d', { metalness: 0.6, roughness: 0.5 });
  const wallZ = LIFT.z - 0.78;
  const x0 = CONSOLE.x, x1 = LIFT.x + LIFT.columnX[0] - 0.3;
  group.add(box(x1 - x0, 0.12, 0.12, tray, (x0 + x1) / 2, 0.95, wallZ));
  group.add(box(0.12, 0.95, 0.12, tray, x0, 0.475, wallZ));

  // ---- 機器人 ----
  const bot = createRobot(assets);
  group.add(bot.root);

  let hovered = null;
  let target = null;
  let pressT = 0;

  return {
    group,
    robot: bot.root,
    pickables: Object.values(parts),
    /** 滑鼠點得到的設備，以及點了之後對應的定點。 */
    targets: [
      { object: carriage, spots: [...COLUMNS] },
      { object: sw, spots: ['console'] },
      ...carts,
    ],
    /** 甲板：修好後點它就走上去搭平台（沒修好時點甲板就是走過去）。 */
    exitObject: deck,
    /** 軸承座口在世界座標的位置（給標籤用）。 */
    seatPos,

    get busy() {
      return carrier.busy;
    },
    /** 平台目前上升的高度（完成演出）。 */
    get liftY() {
      return carriage.position.y;
    },

    init(state) {
      carrier.reset();
      carriage.position.y = 0;
      for (const [place, id] of Object.entries(state.at)) if (id) carrier.place(parts[id], place);
    },
    animateTake(id, place, pose, duration, delay = 0) {
      carrier.take(parts[id], place, pose, duration, delay);
    },
    animatePut(id, place, pose, duration, delay = 0) {
      carrier.put(parts[id], place, pose, duration, delay);
    },
    press() {
      pressT = 1;
    },
    setHovered(obj) {
      hovered = obj;
    },
    setTarget(id) {
      target = id ? parts[id] : null;
    },

    update(dt, state, { time, pose, reach = 0, press = 0, listening = null }) {
      carrier.update(dt, pose);
      bot.update(dt, { holding: carrier.holding, reach, press, antennaColor: state.fixed ? CYAN : AMBER });
      const blink = 0.55 + 0.45 * Math.sin(time * 6);

      // 完成演出：甲板和四座軸承座一起上升
      const rise = LIFT.rise * ease(Math.min(1, state.lift));
      carriage.position.y = rise;

      // 軸承座裡的零件：跟著平台上升；試運轉時軸承轉動，磨損或少了固定環的那座會抖（試運轉時護蓋一定蓋著，只有護蓋看得到，所以護蓋抖三倍；護蓋比座體正面每邊窄 0.05，不會穿出）
      if (!carrier.busy) {
        for (const col of COLUMNS) {
          const sound = state.drive ? columnSound(state, col) : 'smooth';
          const amp = !state.drive ? 0 : sound === 'grind' ? 0.006 : sound === 'loose' ? 0.012 : 0.0008;
          const jx = amp * Math.sin(time * 71 + COLUMN_NO[col]), jy = amp * Math.sin(time * 53 + 2 * COLUMN_NO[col]);
          for (const layer of LAYERS) {
            const id = state.at[`${col}.${layer}`];
            if (!id) continue;
            const m = parts[id];
            m.position.copy(placePos[`${col}.${layer}`]);
            const k = layer === 'cover' ? 3 : 1;
            m.position.x += jx * k;
            m.position.y += jy * k + rise;
            if (layer === 'bearing') m.rotation.z = state.drive ? m.rotation.z + dt * 9 : m.rotation.z;
          }
        }
      }

      // 控制台：按鈕按下；試運轉中亮青，修好後常亮青，沒開時琥珀閃
      pressT = Math.max(0, pressT - dt / 0.6);
      button.position.y = buttonBase - 0.035 * Math.max(press, Math.sin(Math.PI * pressT));
      setLight(button, state.drive || state.fixed ? CYAN : AMBER, state.drive || state.fixed ? 1 : 0.5 + 0.5 * blink);
      setLight(consoleLamp, state.drive ? CYAN : DIM, state.drive ? 1 : 0.5);

      // 平台頂梁燈條：修好青色；試運轉中聽到怪聲閃紅；其他時候琥珀
      const noisy = state.drive && COLUMNS.some((c) => columnSound(state, c) !== 'smooth');
      setLight(liftLamp, state.fixed ? CYAN : noisy ? RED : AMBER, state.fixed ? 1 : noisy ? 0.4 + 0.6 * blink : 0.6);

      // 推車格位燈：有零件亮青，空格暗
      for (const [place, lamp] of Object.entries(trayLamps)) setLight(lamp, CYAN, state.at[place] ? 1 : 0.06);

      // 零件：目標或滑鼠指到的發青光；聽出來磨損的軸承（還在座裡時）發琥珀光；正在聽的那座發暗青光。
      // 軸承是亮面金屬，發光一強泛光就蓋過外型，所以強度壓低；拿在手上時不再閃琥珀。
      for (const [id, m] of Object.entries(parts)) {
        const col = COLUMNS.find((c) => LAYERS.some((l) => state.at[`${c}.${l}`] === id));
        if (m === hovered || m === target) setEmissive(m, CYAN, 0.16);
        else if (id === state.found && state.items[id].worn && state.hand !== id) setEmissive(m, AMBER, 0.08 + 0.1 * blink);
        else if (col && col === listening) setEmissive(m, CYAN, 0.06 + 0.06 * blink);
        else setEmissive(m, '#000000', 0);
      }
    },

    dispose() {
      scene.remove(group);
    },
  };
}
