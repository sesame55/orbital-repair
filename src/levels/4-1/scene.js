// 關卡 4-1 的可操作設備：雙轉子（鼓、粉筆記號、離合器、手輪）、聯軸器與相位錶、控制台、接軌桿、機器人。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { ownMaterials, setLight } from '../../models.js';
import { createRobot } from '../../robot.js';
import { ROTOR, CONSOLE, LEVER, UNIT } from './layout.js';
import { DIVS } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const RED = new THREE.Color('#ff5a3c');
const DIM = new THREE.Color('#3a4a55');
const STEP = (Math.PI * 2) / DIVS; // 一格刻線
const SPIN = 5; // 試轉時轉子每秒轉幾弧度
const CLUTCH_SLIDE = 0.12; // 離合器分離時往外滑開
const SLEEVE_OPEN = 0.16; // 聯軸器套筒沒接合時往兩側退開
export const DONE_TIME = 2.6; // 接軌後一起轉、燈變青的演出（控制器計時）

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);
  const world = (node) => node.getWorldPosition(new THREE.Vector3());
  const src = assets['rotor-sync'].root;
  const place = (name, x, y, z) => {
    const m = src.getObjectByName(name).clone(true);
    m.position.set(x, y, z);
    m.rotation.set(0, 0, 0);
    m.scale.set(1, 1, 1);
    group.add(m);
    m.updateMatrixWorld(true);
    return m;
  };

  // ---- 雙轉子（規格 028）：原點在地面、轉軸正下方的中點 ----
  const frame = place('rotor-frame', UNIT.x, 0, ROTOR.z);
  const node = (name) => frame.getObjectByName(name);
  const drums = { w: node('rotor-w'), e: node('rotor-e') };
  const chalkE = node('chalk-e');
  const chalkRest = chalkE.rotation.x;
  const clutches = { w: node('clutch-w'), e: node('clutch-e') };
  const clutchRest = { w: clutches.w.position.x, e: clutches.e.position.x };
  const wheels = { w: node('wheel-w'), e: node('wheel-e') };
  const sleeves = [node('sleeve-w'), node('sleeve-e')];
  const sleeveRest = sleeves.map((s) => s.position.x);
  const needle = node('meter-needle');
  const meterLamp = node('meter-lamp');
  ownMaterials(meterLamp);

  // ---- 控制台、接軌桿 ----
  const sw = place('sync-console', CONSOLE.x, 0, CONSOLE.z);
  const button = sw.getObjectByName('trial-button');
  const trialLamp = sw.getObjectByName('trial-lamp');
  ownMaterials(button);
  ownMaterials(trialLamp);
  const buttonBase = button.position.y;
  const lever = place('couple-lever', LEVER.x, 0, LEVER.z);
  const arm = lever.getObjectByName('lever-arm');
  const leverLamp = lever.getObjectByName('lever-lamp');
  ownMaterials(leverLamp);

  // ---- 機器人 ----
  const bot = createRobot(assets);
  group.add(bot.root);

  let spin = 0, speed = 0, clutchK = { w: 0, e: 0 }, wheelA = { w: 0, e: 0 }, sleeveK = 0, armK = 0, needleA = 0;
  const drumPhase = { w: 0, e: 0 };

  return {
    group,
    robot: bot.root,
    pickables: [],
    targets: [
      { object: drums.w, spots: ['w-wheel'] },
      { object: drums.e, spots: ['e-wheel'] },
      { object: clutches.w, spots: ['w-clutch'] },
      { object: clutches.e, spots: ['e-clutch'] },
      { object: needle.parent, spots: ['meter'] },
      { object: sw, spots: ['console'] },
      { object: lever, spots: ['lever'] },
    ],
    meterPos: world(needle),
    drumPos: { w: world(drums.w), e: world(drums.e) },
    consolePos: world(trialLamp),
    leverPos: world(leverLamp),

    init(state) {
      // 新轉子的粉筆記號畫偏了 chalk 格
      chalkE.rotation.x = chalkRest - state.chalk * STEP;
      spin = 0;
      speed = 0;
      drumPhase.w = state.turn.w;
      drumPhase.e = state.diff0 + state.turn.e;
    },

    /** pressing：正在按的定點（控制台或接軌桿），press 是按下的進度。 */
    update(dt, state, { time, reach = 0, press = 0, pressing = null }) {
      bot.update(dt, { holding: false, reach, press, antennaColor: state.coupled ? CYAN : AMBER });
      const blink = 0.55 + 0.45 * Math.sin(time * 6);
      const k = (rate) => Math.min(1, dt * rate);

      // 轉子：試轉或接軌後一起轉（相對位置不變）；停下時慢慢減速。相位一格一格轉到新位置
      const running = state.trial || state.coupled;
      speed += ((running ? SPIN : 0) - speed) * k(running ? 1.5 : 0.8);
      spin += speed * dt;
      drumPhase.w += (state.turn.w - drumPhase.w) * k(5);
      drumPhase.e += (state.diff0 + state.turn.e - drumPhase.e) * k(5);
      drums.w.rotation.x = spin - drumPhase.w * STEP;
      drums.e.rotation.x = spin - drumPhase.e * STEP;

      // 離合器：分離時往外滑開；手輪跟著轉的格數轉（一格 90°）
      for (const r of ['w', 'e']) {
        clutchK[r] += ((state.clutch[r] ? 0 : 1) - clutchK[r]) * k(6);
        clutches[r].position.x = clutchRest[r] + (r === 'w' ? -1 : 1) * CLUTCH_SLIDE * clutchK[r];
        wheelA[r] += (state.turn[r] * (Math.PI / 2) - wheelA[r]) * k(5);
        wheels[r].rotation.z = -wheelA[r];
      }

      // 聯軸器套筒：接軌時往中間合起來
      sleeveK += ((state.coupled ? 1 : 0) - sleeveK) * k(4);
      sleeves.forEach((s, i) => (s.position.x = sleeveRest[i] + (i ? 1 : -1) * SLEEVE_OPEN * (1 - sleeveK)));

      // 相位錶：讀過才指到讀數（一格 15°）；燈：同步青、差幾格紅、沒讀琥珀
      const shown = state.coupled ? 0 : state.reading ?? 0;
      needleA += (-shown * (Math.PI / 12) - needleA) * k(6);
      needle.rotation.z = needleA + (state.trial && state.reading == null ? 0.05 * Math.sin(time * 20) : 0);
      const synced = state.coupled || state.reading === 0;
      setLight(meterLamp, synced ? CYAN : state.reading != null ? RED : AMBER,
        synced ? 1 : state.reading != null ? 0.4 + 0.6 * blink : 0.5);

      // 控制台：按鈕按下；試轉中亮青
      button.position.y = buttonBase - 0.035 * (pressing === 'console' ? press : 0);
      setLight(button, state.trial || state.coupled ? CYAN : AMBER, state.trial || state.coupled ? 1 : 0.5 + 0.4 * blink);
      setLight(trialLamp, state.trial || state.coupled ? CYAN : DIM, state.trial || state.coupled ? 1 : 0.4);

      // 接軌桿：拉下時轉下去；接軌後留在下面
      armK += ((state.coupled ? 1 : pressing === 'lever' ? press : 0) - armK) * k(8);
      arm.rotation.x = -1.0 * armK;
      const tripped = state.trips > 0 && !state.trial && !state.coupled;
      setLight(leverLamp, state.coupled ? CYAN : tripped ? RED : AMBER, state.coupled ? 1 : tripped ? 0.4 + 0.6 * blink : 0.5);
    },

    dispose() {
      scene.remove(group);
    },
  };
}
