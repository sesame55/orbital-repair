// 關卡 3-1 的可操作設備：中繼天線（方位、仰角）、圍欄上的 8 片遮板、天線控制台、機器人。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { ownMaterials, setLight } from '../../models.js';
import { createRobot } from '../../robot.js';
import { ANT, CONSOLE, ringPoint } from './layout.js';
import { AZ, EL_STEP, LOCK_MIN, signal } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const RED = new THREE.Color('#ff5a3c');
const DEG = Math.PI / 180;
const SHUTTER_DROP = 1.05; // 遮板移開時往下收進底座多少

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);
  const world = (node) => node.getWorldPosition(new THREE.Vector3());
  const src = assets['relay-antenna'].root;

  // ---- 中繼天線（規格 021） ----
  const antenna = src.getObjectByName('antenna').clone(true);
  antenna.position.set(ANT.x, 0, ANT.z);
  antenna.rotation.set(0, 0, 0);
  group.add(antenna);
  const yaw = antenna.getObjectByName('antenna-yaw');
  const pitch = antenna.getObjectByName('antenna-pitch');
  const feedLamp = antenna.getObjectByName('feed-lamp');
  ownMaterials(feedLamp);
  const yawRest = yaw.rotation.y, pitchRest = pitch.rotation.x;

  // ---- 圍欄上的遮板：8 個方向各一座，立著的才有遮板 ----
  const posts = [];
  for (let k = 0; k < AZ; k++) {
    const post = src.getObjectByName('shutter-post').clone(true);
    const p = ringPoint(k, ANT.ring);
    post.position.set(p.x, 0, p.z);
    post.rotation.set(0, -k * 45 * DEG, 0); // 正面（+Z）朝外
    group.add(post);
    const plate = post.getObjectByName('shutter-plate');
    posts.push({ post, plate, rest: plate.position.y, k: 0 });
  }

  // ---- 天線控制台（規格 021） ----
  const panel = src.getObjectByName('antenna-console').clone(true);
  panel.position.set(CONSOLE.x, 0, CONSOLE.z);
  panel.rotation.set(0, 0, 0);
  group.add(panel);
  const azCrank = panel.getObjectByName('az-crank');
  const elCrank = panel.getObjectByName('el-crank');
  const lockButton = panel.getObjectByName('lock-button');
  const meter = panel.getObjectByName('signal-meter');
  ownMaterials(lockButton);
  ownMaterials(meter);
  const lockBase = lockButton.position.y;
  const crankRest = { az: azCrank.rotation.z, el: elCrank.rotation.z };

  // ---- 機器人 ----
  const bot = createRobot(assets);
  group.add(bot.root);

  let yawNow = null, pitchNow = null;
  const spin = { az: 0, el: 0 };
  let lastAz = null, lastEl = null;

  return {
    group,
    robot: bot.root,
    pickables: [],
    targets: [
      ...posts.map((p, k) => ({ object: p.post, spots: [`s${k}`] })),
      { object: panel, spots: ['az', 'el', 'lock'] },
    ],
    busy: false,
    meterPos: world(meter),

    init() {},

    update(dt, state, { time, reach = 0, press = 0, action }) {
      bot.update(dt, { holding: false, reach, press, antennaColor: state.done ? CYAN : AMBER });
      const blink = 0.55 + 0.45 * Math.sin(time * 6);

      // 天線：方位、仰角平滑轉到目標（方位走最短的方向）
      const wantYaw = -state.az * 45 * DEG;
      if (yawNow === null) yawNow = wantYaw;
      let d = wantYaw - yawNow;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      yawNow += d * Math.min(1, dt * 3);
      yaw.rotation.y = yawRest + yawNow;
      const wantPitch = state.el * EL_STEP * DEG;
      if (pitchNow === null) pitchNow = wantPitch;
      pitchNow += (wantPitch - pitchNow) * Math.min(1, dt * 3);
      pitch.rotation.x = pitchRest + pitchNow;

      // 控制台旋鈕：每轉一格轉 90°
      if (lastAz !== null && state.az !== lastAz) spin.az += (((state.az - lastAz + AZ) % AZ) === 1 ? 1 : -1) * Math.PI / 2;
      if (lastEl !== null && state.el !== lastEl) spin.el += Math.sign(state.el - lastEl) * Math.PI / 2;
      lastAz = state.az;
      lastEl = state.el;
      azCrank.rotation.z += (crankRest.az - spin.az - azCrank.rotation.z) * Math.min(1, dt * 8);
      elCrank.rotation.z += (crankRest.el - spin.el - elCrank.rotation.z) * Math.min(1, dt * 8);
      lockButton.position.y = lockBase - 0.03 * (action?.kind === 'lock' ? press : 0);

      // 遮板：移開的往下收進底座
      for (const [k, p] of posts.entries()) {
        p.k += ((state.closed[k] ? 0 : 1) - p.k) * Math.min(1, dt * 4);
        p.plate.position.y = p.rest - SHUTTER_DROP * p.k;
        p.plate.visible = p.k < 0.98;
      }

      // 訊號：饋源燈和控制台的訊號表依強度變色
      const s = signal(state);
      const c = state.done || s >= LOCK_MIN ? CYAN : s >= 40 ? AMBER : RED;
      setLight(feedLamp, c, state.done ? 1 : 0.2 + 0.8 * (s / 100));
      setLight(meter, c, 0.4 + 0.6 * (s / 100));
      setLight(lockButton, s >= LOCK_MIN || state.done ? CYAN : AMBER, s >= LOCK_MIN && !state.done ? 0.5 + 0.5 * blink : 0.5);
    },

    dispose() {
      scene.remove(group);
    },
  };
}
