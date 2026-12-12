// 關卡 1-1 的可操作設備：控制箱、測試台、零件推車、磁浮平台、機器人、對岸艙門。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { ownMaterials, setEmissive, setLight } from '../../models.js';
import { createRobot, createCarrier, ease } from '../../robot.js';
import { BOX, CART, CONSOLE, EXIT, PLATFORM } from './layout.js';
import { faultyCoil } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const DIM = new THREE.Color('#3a4a55');
const LID_OPEN = THREE.MathUtils.degToRad(-100);

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);

  // ---- 控制箱 ----
  const box = assets['control-box'].root.clone(true);
  box.position.set(BOX.x, 0, BOX.z);
  group.add(box);
  box.updateMatrixWorld(true);
  const lid = box.getObjectByName('lid');
  const lidBase = lid.rotation.x;
  const lamps = { left: box.getObjectByName('lamp-left'), right: box.getObjectByName('lamp-right') };
  ownMaterials(lamps.left);
  ownMaterials(lamps.right);

  // 線圈掛到控制箱根節點下，位置一律用控制箱的本地座標（控制箱沒有旋轉）。
  const coils = {};
  const placePos = {};
  for (const [side, id] of [['left', 'A'], ['right', 'B']]) {
    const c = box.getObjectByName(`coil-${side}`);
    box.attach(c);
    ownMaterials(c);
    placePos[side] = c.position.clone();
    coils[id] = c;
  }
  const spare = coils.A.clone(true);
  spare.name = 'coil-spare';
  ownMaterials(spare);
  box.add(spare);
  coils.S = spare;
  for (const [id, c] of Object.entries(coils)) c.userData.coilId = id;

  // ---- 零件推車 ----
  // 兩個格位的定位點就是線圈原點（軸心後端）放好時的位置。
  const cart = assets['parts-cart'].root.clone(true);
  cart.position.set(CART.x, 0, CART.z);
  group.add(cart);
  cart.updateMatrixWorld(true);
  const slotSpot = (name) => box.worldToLocal(cart.getObjectByName(name).getWorldPosition(new THREE.Vector3()));
  placePos.cartL = slotSpot('slot-spare');
  placePos.cartR = slotSpot('slot-removed');
  const trayLamps = { cartL: cart.getObjectByName('tray-lamp-spare'), cartR: cart.getObjectByName('tray-lamp-removed') };
  ownMaterials(trayLamps.cartL);
  ownMaterials(trayLamps.cartR);

  // ---- 測試台（規格 006） ----
  const consoleRoot = assets['test-console'].root.clone(true);
  consoleRoot.position.set(CONSOLE.x, 0, CONSOLE.z);
  group.add(consoleRoot);
  const consoleButton = consoleRoot.getObjectByName('console-button');
  const consoleLamp = consoleRoot.getObjectByName('console-lamp');
  const buttonBase = consoleButton.position.y;
  ownMaterials(consoleButton);
  ownMaterials(consoleLamp);

  // ---- 平台 ----
  const platform = assets['lift-platform'].root.clone(true);
  const deck = platform.getObjectByName('platform-deck');
  const glow = ['edge-light-front', 'edge-light-back', 'coil-pad-left', 'coil-pad-right'].map((n) => {
    const node = platform.getObjectByName(n);
    ownMaterials(node);
    return node;
  });
  const [edgeFront, edgeBack, padLeft, padRight] = glow;
  platform.position.set(0, PLATFORM.lowY, 0);
  group.add(platform);

  // ---- 機器人 ----
  const bot = createRobot(assets);
  const robot = bot.root;
  group.add(robot);

  // ---- 對岸艙門 ----
  const door = assets['exit-door'].root.clone(true);
  door.position.set(EXIT.x, 0, EXIT.faceZ);
  group.add(door);
  const leaves = [[door.getObjectByName('door-left'), -1], [door.getObjectByName('door-right'), 1]];
  const leafBase = leaves.map(([leaf]) => Math.abs(leaf.position.x));
  const doorLamp = door.getObjectByName('door-lamp');
  ownMaterials(doorLamp);

  let lidOpen = 0;
  let hovered = null;
  let target = null;
  const carrier = createCarrier(box, BOX, placePos, (place) => place === 'left' || place === 'right');

  return {
    group,
    robot,
    pickables: Object.values(coils),
    /** 滑鼠點得到的設備，以及點了之後對應的定點。 */
    targets: [
      { object: box, spots: ['left', 'right'] },
      { object: cart, spots: ['cartL', 'cartR'] },
      { object: consoleRoot, spots: ['console'] },
    ],
    /** 點了走出去的出口（對岸艙門）。 */
    exitObject: door,

    get busy() {
      return carrier.busy;
    },

    init(state) {
      carrier.reset();
      for (const [place, id] of Object.entries(state.at)) {
        if (id) carrier.place(coils[id], place);
      }
    },

    /** 線圈從某個位置被拿到機器人手上。duration 秒內完成，之後跟著機器人走。 */
    animateTake(id, place, pose, duration, delay = 0) {
      carrier.take(coils[id], place, pose, duration, delay);
    },

    /** 手上的線圈被放到某個位置。 */
    animatePut(id, place, pose, duration, delay = 0) {
      carrier.put(coils[id], place, pose, duration, delay);
    },

    /** 艙門開啟進度 0–1。門扇邊滑邊收窄，收進門框兩側（見規格 005 的整合備註）。 */
    setDoorOpen(p) {
      leaves.forEach(([leaf, s], i) => {
        const center = leafBase[i] + 0.7 * p;
        leaf.position.x = s * center;
        leaf.scale.x = THREE.MathUtils.clamp((1.095 - center) / 0.35, 0.01, 1);
      });
    },

    setHovered(obj) {
      hovered = obj;
    },

    /** 目前定點上按 E 會動到的線圈，用青光提示。 */
    setTarget(id) {
      target = id ? coils[id] : null;
    },

    /**
     * ctx.pose：機器人位置與朝向；ctx.reach：夾臂動作 0–1；ctx.press：按測試台按鈕 0–1；
     * ctx.testing：測試中；ctx.inWork：機器人在維修區。
     */
    update(dt, state, { time, introTilt, pose, reach = 0, press = 0, testing = false, inWork = false }) {
      carrier.update(dt, pose);
      bot.update(dt, { holding: carrier.holding, reach, press, antennaColor: state.powered ? CYAN : AMBER });

      // 上蓋：機器人走進維修區就打開
      const open = inWork && !state.powered ? 1 : 0;
      lidOpen += (open - lidOpen) * Math.min(1, dt * 4);
      lid.rotation.x = lidBase + LID_OPEN * lidOpen;

      // 控制箱狀態燈；測試中快速閃爍
      const blink = 0.55 + 0.45 * Math.sin(time * 6);
      const flicker = Math.sin(time * 40) > 0;
      for (const side of ['left', 'right']) {
        if (testing) {
          setLight(lamps[side], flicker ? CYAN : AMBER, 0.8);
          continue;
        }
        const kind = state.powered ? 'ok' : state.lamps[side];
        const color = kind === 'ok' ? CYAN : kind === 'fail' ? AMBER : DIM;
        const intensity = kind === 'fail' ? 0.35 + 0.65 * blink : kind === 'ok' ? 1 : 0.5;
        setLight(lamps[side], color, intensity);
      }

      // 測試台：按鈕按下去；燈在可以啟動時亮青，否則琥珀
      consoleButton.position.y = buttonBase - 0.035 * press;
      const consoleColor = state.powered || state.ready ? CYAN : AMBER;
      setLight(consoleButton, consoleColor, state.powered ? 0.6 : 0.5 + 0.5 * blink);
      setLight(consoleLamp, testing ? (flicker ? CYAN : AMBER) : consoleColor, 1);

      // 線圈：確定故障的那枚發琥珀光；目前目標或滑鼠指到的發青光
      const bad = state.diagnosed ? faultyCoil(state.tests) : null;
      for (const [id, c] of Object.entries(coils)) {
        if (c === hovered || c === target) setEmissive(c, CYAN, 0.35);
        else if (id === bad) setEmissive(c, AMBER, 0.35 + 0.25 * blink);
        else setEmissive(c, '#000000', 0);
      }

      // 平台
      const y = PLATFORM.lowY + PLATFORM.travel * ease(Math.min(1, state.bridge));
      platform.position.y = y + introTilt.lift;
      deck.rotation.z = introTilt.angle;
      const live = state.powered;
      for (const e of [edgeFront, edgeBack]) setLight(e, live ? CYAN : AMBER, live ? 1 : 0.45 + 0.35 * blink);
      setLight(padLeft, CYAN, live || introTilt.active ? 1 : 0.08);
      setLight(padRight, CYAN, live ? 1 : 0.08);

      // 推車格位燈：有線圈亮青，放的是確定壞掉的線圈亮琥珀，空格暗
      for (const place of ['cartL', 'cartR']) {
        const id = state.at[place];
        setLight(trayLamps[place], id === bad ? AMBER : CYAN, id ? 1 : 0.06);
      }

      // 艙門燈：平台修好才轉青
      setLight(doorLamp, state.powered ? CYAN : AMBER, 1);
    },

    dispose() {
      scene.remove(group);
    },
  };
}
