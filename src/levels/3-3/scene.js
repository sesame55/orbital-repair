// 關卡 3-3 的可操作設備：追日齒輪箱（四根軸）、齒輪、齒輪架、試運轉控制台、太陽板、機器人。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { ownMaterials, setEmissive, setLight } from '../../models.js';
import { createRobot, createCarrier } from '../../robot.js';
import { GEARBOX, RACK, CONSOLE, MAST } from './layout.js';
import { SEATS, RACK as RACK_PLACES, STAGES, stage } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const RED = new THREE.Color('#ff5a3c');
const DIM = new THREE.Color('#3a4a55');
const MOTOR_SPEED = 2.4; // 試運轉時馬達軸（A1）每秒轉幾弧度
const SUN_YAW = 0.35; // 光從哪個方向來（太陽板對準時的角度）
export const DONE_TIME = 2.6; // 修好後太陽板轉向光、停穩的演出

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);
  const world = (node) => node.getWorldPosition(new THREE.Vector3());
  const src = assets['sun-tracker'].root;
  const place = (name, x, y, z) => {
    const m = src.getObjectByName(name).clone(true);
    m.position.set(x, y, z);
    m.rotation.set(0, 0, 0);
    m.scale.set(1, 1, 1);
    group.add(m);
    m.updateMatrixWorld(true);
    return m;
  };

  // ---- 齒輪箱（規格 024）：四根軸的軸端是齒輪背面貼的位置 ----
  const box = place('tracker-gearbox', GEARBOX.x, 0, GEARBOX.z);
  const boxLamp = box.getObjectByName('gearbox-lamp');
  ownMaterials(boxLamp);
  const placePos = {};
  for (const s of SEATS) placePos[s] = world(box.getObjectByName(`shaft-${s}`));

  // ---- 齒輪架：七根掛鉤 ----
  const rack = place('gear-rack', RACK.x, 0, RACK.z);
  RACK_PLACES.forEach((r, i) => (placePos[r] = world(rack.getObjectByName(`rack-hook-${i + 1}`))));

  // ---- 太陽板 ----
  const mast = place('solar-panel', MAST.x, 0, MAST.z);
  const yaw = mast.getObjectByName('panel-yaw');
  const panelLamp = mast.getObjectByName('panel-lamp');
  ownMaterials(panelLamp);

  // ---- 試運轉控制台（沿用 006） ----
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

  // 齒輪依題目產生（init 時），每顆是獨立複本
  const items = new THREE.Group();
  group.add(items);
  let parts = {};
  const carrier = createCarrier(items, { x: 0, z: 0 }, placePos, (p) => SEATS.includes(p));

  let hovered = null, target = null, pressT = 0;
  let panelYaw = 0, panelDir = 1;
  const spin = {};

  return {
    group,
    robot: bot.root,
    get pickables() {
      return Object.values(parts);
    },
    targets: [
      { object: box, spots: [...SEATS] },
      { object: rack, spots: [...RACK_PLACES] },
      { object: sw, spots: ['console'] },
      { object: mast, spots: ['console'] },
    ],
    seatPos: Object.fromEntries(SEATS.map((s) => [s, placePos[s]])),
    rackPos: Object.fromEntries(RACK_PLACES.map((r) => [r, placePos[r]])),
    panelPos: world(panelLamp),
    get busy() {
      return carrier.busy;
    },

    init(state) {
      items.clear();
      parts = {};
      carrier.reset();
      for (const [id, g] of Object.entries(state.items)) {
        const worn = g.worn && src.getObjectByName(`gear-${g.teeth}-worn`);
        const m = (worn || src.getObjectByName(`gear-${g.teeth}`)).clone(true);
        m.position.set(0, 0, 0);
        m.rotation.set(0, 0, 0);
        ownMaterials(m);
        m.userData.itemId = id;
        items.add(m);
        parts[id] = m;
        spin[id] = 0;
      }
      for (const [p, id] of Object.entries(state.at)) if (id) carrier.place(parts[id], p);
      panelYaw = 0;
      panelDir = 1;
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
    update(dt, state, { time, pose, reach = 0, press = 0, listening = null, doneT = -1 }) {
      carrier.update(dt, pose);
      bot.update(dt, { holding: carrier.holding, reach, press, antennaColor: state.fixed ? CYAN : AMBER });
      const blink = 0.55 + 0.45 * Math.sin(time * 6);
      const turning = state.run || (state.fixed && doneT >= 0);
      const wornIn = SEATS.some((s) => state.at[s] && state.items[state.at[s]].worn);
      // 磨損的齒輪每轉一下頓一次
      const stutter = wornIn && turning ? (Math.sin(time * 9) > 0.7 ? 0.15 : 1) : 1;

      // 齒輪轉動：A1 跟馬達；咬合的那顆反轉、角速度乘上齒數比；A2 和 B1 同軸
      const t = (s) => state.items[state.at[s]].teeth;
      const w = {};
      if (turning && stage(state, 'a').ok && stage(state, 'b').ok) {
        w.a1 = MOTOR_SPEED * stutter;
        w.a2 = (-w.a1 * t('a1')) / t('a2');
        w.b1 = w.a2;
        w.b2 = (-w.b1 * t('b1')) / t('b2');
      }
      if (!carrier.busy) {
        for (const s of SEATS) {
          const id = state.at[s];
          if (!id) continue;
          spin[id] += (w[s] ?? 0) * dt;
          parts[id].rotation.z = spin[id];
          // 磨損那顆轉的時候抖一下
          const m = parts[id];
          m.position.copy(placePos[s]);
          if (turning && state.items[id].worn) m.position.y += 0.004 * Math.sin(time * 61);
        }
      }

      // 太陽板：試運轉時依速度擺動（太快會一下轉過頭、來回掃）；修好後轉向光停住
      const speed = state.speed ?? 0;
      if (state.fixed) {
        panelYaw += (SUN_YAW - panelYaw) * Math.min(1, dt * 1.5);
      } else if (state.run) {
        panelYaw += panelDir * dt * 0.22 * speed * stutter;
        if (Math.abs(panelYaw) > 0.9) {
          panelYaw = Math.sign(panelYaw) * 0.9;
          panelDir = -panelDir;
        }
      }
      yaw.rotation.y = panelYaw;
      const aimed = Math.abs(panelYaw - SUN_YAW) < 0.08;
      setLight(panelLamp, state.fixed ? CYAN : state.run && aimed ? AMBER : DIM, state.fixed ? 1 : 0.6);

      // 齒輪箱燈：修好青；轉著但不對（太快、太慢、一頓一頓）紅閃；其他琥珀
      const bad = state.run && !state.fixed;
      setLight(boxLamp, state.fixed ? CYAN : bad ? RED : AMBER, state.fixed ? 1 : bad ? 0.4 + 0.6 * blink : 0.6);

      // 控制台
      pressT = Math.max(0, pressT - dt / 0.6);
      button.position.y = buttonBase - 0.035 * Math.max(press, Math.sin(Math.PI * pressT));
      setLight(button, state.run || state.fixed ? CYAN : AMBER, state.run || state.fixed ? 1 : 0.5 + 0.5 * blink);
      setLight(consoleLamp, state.run ? CYAN : DIM, state.run ? 1 : 0.5);

      // 齒輪：目標或滑鼠指到的發青光；聽出磨損的（還沒拿在手上）發琥珀光；正在聽的那顆發暗青光
      for (const [id, m] of Object.entries(parts)) {
        const seat = SEATS.find((s) => state.at[s] === id);
        if (m === hovered || m === target) setEmissive(m, CYAN, 0.16);
        else if (id === state.found && state.hand !== id) setEmissive(m, AMBER, 0.08 + 0.1 * blink);
        else if (seat && seat === listening) setEmissive(m, CYAN, 0.06 + 0.06 * blink);
        else setEmissive(m, '#000000', 0);
      }
    },

    /** 兩段的位置（給段落標籤用）：主動、從動兩軸中間上方。 */
    stagePos(s) {
      const [d, v] = STAGES[s].map((p) => placePos[p]);
      return d.clone().add(v).multiplyScalar(0.5);
    },

    dispose() {
      scene.remove(group);
    },
  };
}
