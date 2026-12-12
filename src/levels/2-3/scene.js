// 關卡 2-3 的可操作設備：分揀機械臂（三顆馬達、三個接線盒）、取件台、三個籃子、校準盤、試運轉控制台、機器人。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { ownMaterials, setEmissive, setLight } from '../../models.js';
import { createRobot, ease } from '../../robot.js';
import { ARM, PICKUP, BINS, PANEL, CONSOLE, ROOM } from './layout.js';
import { MOTORS, ZERO_STEP, TEMP, zeroReading } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const RED = new THREE.Color('#ff5a3c');
const DIM = new THREE.Color('#3a4a55');
const DEG = Math.PI / 180;
// 三個籃子、三個貨箱的顏色（同色對同籃）
export const BIN_TINT = ['#d0a33a', '#3f8fa0', '#a04a72'];

// 手臂尺寸（規格 018）：肩關節離地 0.85，上臂、前臂各 0.8，夾爪往下 0.2
const SHOULDER_Y = 0.85, L1 = 0.8, L2 = 0.8, GRIP = 0.2, HALF_H = 0.17;
export const CYCLE = 2.6; // 每一箱的分揀時間（秒）
export const RUN_TIME = CYCLE * 3 + 0.8;

/** 手腕到 (R, y) 的關節角（肘朝上）：s 肩、e 肘（弧度，0 是水平往前）。 */
function ik(R, y) {
  const dy = y - SHOULDER_Y;
  const d = THREE.MathUtils.clamp(Math.hypot(R, dy), 0.2, L1 + L2 - 0.02);
  const inner = Math.acos(THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
  const k = Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  return { s: Math.atan2(dy, R) + k, e: -(Math.PI - inner) };
}
/** 關節角 → 手腕的水平距離和高度。 */
const fk = (s, e) => ({ R: L1 * Math.cos(s) + L2 * Math.cos(s + e), y: SHOULDER_Y + L1 * Math.sin(s) + L2 * Math.sin(s + e) });
const pose = (deg, R, y) => ({ yaw: deg * DEG, ...ik(R, y) });

const HOME = pose(0, 0.7, 1.65);
const PICK = pose(0, ARM.reach, PICKUP.top + 2 * HALF_H + GRIP);
const LIFT = pose(0, 1.2, 1.6);

/** 第 i 箱實際放下時的關節角：接反的馬達往反方向轉，零點偏了整個底座跟著偏。 */
function dropPose(i, run) {
  const off = (run.zero ?? 0) * ZERO_STEP;
  const target = BINS[i].deg;
  const p = pose(target + off, ARM.reach, BINS[i].h + 2 * HALF_H + GRIP + 0.15);
  if (run.result !== 'reversed') return p;
  if (run.motor === 1) return { ...p, yaw: (-target + off) * DEG };
  if (run.motor === 2) return { ...p, s: 2 * LIFT.s - p.s }; // 肩往反方向抬
  return { ...p, e: -p.e }; // 肘往反方向折
}

const lerpPose = (a, b, k) => ({ yaw: a.yaw + (b.yaw - a.yaw) * k, s: a.s + (b.s - a.s) * k, e: a.e + (b.e - a.e) * k });

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);
  const world = (node) => node.getWorldPosition(new THREE.Vector3());

  // ---- 分揀機械臂（規格 018） ----
  const arm = assets['sorting-arm'].root.clone(true);
  arm.position.set(ARM.x, 0, ARM.z);
  group.add(arm);
  const node = (n) => arm.getObjectByName(n);
  const base = node('arm-base'), shoulder = node('arm-shoulder'), elbow = node('arm-elbow'), gripper = node('arm-gripper');
  const armLamp = node('arm-lamp');
  ownMaterials(armLamp);
  const motors = {}, covers = {}, plugs = {};
  for (const m of MOTORS) {
    motors[m] = node(`motor-${m}`);
    ownMaterials(motors[m]);
    covers[m] = node(`cover-${m}`);
    plugs[m] = node(`plug-${m}`);
  }
  const rest = {
    shoulder: shoulder.rotation.z, elbow: elbow.rotation.z, gripper: gripper.rotation.z,
    cover: Object.fromEntries(MOTORS.map((m) => [m, covers[m].rotation.y])),
    plug: Object.fromEntries(MOTORS.map((m) => [m, plugs[m].rotation.z])),
  };
  const setPose = (p) => {
    base.rotation.y = p.yaw;
    shoulder.rotation.z = rest.shoulder + p.s;
    elbow.rotation.z = rest.elbow + p.e;
    gripper.rotation.z = rest.gripper - Math.PI / 2 - p.s - p.e; // 夾爪一直朝下
  };
  /** 手腕（夾爪根部）的世界座標。 */
  const wristAt = (p) => {
    const { R, y } = fk(p.s, p.e);
    return new THREE.Vector3(ARM.x + R * Math.cos(p.yaw), y, ARM.z - R * Math.sin(p.yaw));
  };

  // ---- 取件台、籃子、校準盤（規格 019） ----
  const station = assets['sort-station'].root;
  const pad = station.getObjectByName('pickup-pad').clone(true);
  pad.position.set(PICKUP.x, 0, PICKUP.z);
  pad.rotation.set(0, 0, 0);
  group.add(pad);
  BINS.forEach((b, i) => {
    const m = station.getObjectByName('sort-bin').clone(true);
    m.position.set(b.x, 0, b.z);
    // 不轉向：色條朝玩家，籃子和貨箱同方向（籃子斜放的話，沒轉向的貨箱會穿過籃壁）
    m.rotation.set(0, 0, 0);
    const stripe = m.getObjectByName('bin-stripe');
    ownMaterials(stripe);
    setLight(stripe, new THREE.Color(BIN_TINT[i]), 0.7);
    group.add(m);
  });
  const panel = station.getObjectByName('zero-panel').clone(true);
  panel.position.set(PANEL.x, 0, PANEL.z);
  panel.rotation.set(0, 0, 0);
  group.add(panel);
  const dial = panel.getObjectByName('zero-dial');
  const dialRest = dial.rotation.z;
  const zeroLamp = panel.getObjectByName('zero-lamp');
  ownMaterials(zeroLamp);

  // ---- 試運轉控制台（沿用 006） ----
  const sw = assets['test-console'].root.clone(true);
  sw.position.set(CONSOLE.x, 0, CONSOLE.z);
  group.add(sw);
  const button = sw.getObjectByName('console-button');
  const buttonBase = button.position.y;
  const consoleLamp = sw.getObjectByName('console-lamp');
  ownMaterials(button);
  ownMaterials(consoleLamp);

  // ---- 貨箱（沿用 016，染成籃子的顏色） ----
  const crates = BIN_TINT.map((tint) => {
    const m = assets['cargo-crates'].root.getObjectByName('cargo-crate').clone(true);
    m.rotation.set(0, 0, 0);
    ownMaterials(m);
    m.children.find((c) => c.isMesh)?.material?.color?.set(tint);
    group.add(m);
    return m;
  });
  // 貨箱原點在後端中心、離底 0.17，沿 +Z 延伸 0.5：給中心位置
  const placeCrate = (c, x, y, z) => c.position.set(x, y, z - 0.25);
  const onPad = new THREE.Vector3(PICKUP.x, PICKUP.top + HALF_H, PICKUP.z);

  /** 放開後貨箱落在哪裡：籃子裡、取件台上，或地上（不會落在底座上、不會穿牆）。 */
  function landing(w) {
    const p = new THREE.Vector3(w.x, HALF_H, w.z);
    for (const b of BINS) {
      if (Math.abs(p.x - b.x) < b.half && Math.abs(p.z - b.z) < b.half) return p.set(b.x, 0.12 + HALF_H, b.z);
    }
    if (Math.abs(p.x - PICKUP.x) < PICKUP.half && Math.abs(p.z - PICKUP.z) < PICKUP.half) return p.setY(PICKUP.top + HALF_H);
    const dx = p.x - ARM.x, dz = p.z - ARM.z;
    if (Math.abs(dx) < ARM.half + 0.25 && Math.abs(dz) < ARM.half + 0.25) {
      const r = Math.hypot(dx, dz) || 1;
      p.x = ARM.x + (dx / r) * (ARM.half + 0.45);
      p.z = ARM.z + (dz / r) * (ARM.half + 0.45);
    }
    p.x = THREE.MathUtils.clamp(p.x, ROOM.minX, ROOM.maxX);
    p.z = THREE.MathUtils.clamp(p.z, ROOM.wallZ + 0.3, ROOM.maxZ);
    return p;
  }

  // ---- 機器人 ----
  const bot = createRobot(assets);
  group.add(bot.root);

  const coverK = Object.fromEntries(MOTORS.map((m) => [m, 0]));
  const plugK = Object.fromEntries(MOTORS.map((m) => [m, 0]));
  let jitter = 0;

  /** 第 t 秒的分揀演出：手臂姿勢與三個貨箱的位置。 */
  function animateRun(t, run) {
    const i = Math.min(2, Math.floor(t / CYCLE));
    const u = t - i * CYCLE;
    const drop = dropPose(i, run);
    let p;
    if (u < 0.5) p = lerpPose(HOME, PICK, ease(u / 0.5));
    else if (u < 0.7) p = PICK;
    else if (u < 1.1) p = lerpPose(PICK, LIFT, ease((u - 0.7) / 0.4));
    else if (u < 1.8) p = lerpPose(LIFT, drop, ease((u - 1.1) / 0.7));
    else if (u < 2.0) p = drop;
    else p = lerpPose(drop, HOME, ease(Math.min(1, (u - 2.0) / 0.6)));
    if (t >= CYCLE * 3) p = HOME;
    setPose(p);
    // 貨箱：已經分過的留在落點；這一箱在取件台、夾爪上或正在掉
    crates.forEach((c, k) => {
      if (k > i) {
        c.visible = false;
        return;
      }
      c.visible = true;
      const dp = dropPose(k, run);
      const w = wristAt(dp);
      const land = landing(w);
      const uk = t - k * CYCLE;
      if (uk < 0.6) placeCrate(c, onPad.x, onPad.y, onPad.z);
      else if (uk < 1.8) {
        const g = wristAt(p);
        placeCrate(c, g.x, g.y - GRIP - HALF_H, g.z);
      } else if (uk < 2.0) {
        const f = (uk - 1.8) / 0.2;
        const fromY = w.y - GRIP - HALF_H;
        placeCrate(c, land.x, fromY + (land.y - fromY) * f * f, land.z);
      } else placeCrate(c, land.x, land.y, land.z);
    });
  }

  /** 沒在運轉時：手臂在原位；送完了三箱留在籃子裡，不然第一箱在取件台上等。 */
  function idle(state) {
    setPose(HOME);
    crates.forEach((c, k) => {
      if (state.delivered) {
        const b = BINS[k];
        c.visible = true;
        placeCrate(c, b.x, 0.12 + HALF_H, b.z);
      } else {
        c.visible = k === 0;
        placeCrate(c, onPad.x, onPad.y, onPad.z);
      }
    });
  }

  return {
    group,
    robot: bot.root,
    pickables: [],
    targets: [
      // 點手臂（肩以上）是要看溫度；整台一起算時，正面一律變成最近的接線盒
      { object: shoulder, spots: ['thermal'] },
      { object: arm, spots: ['j1', 'j2', 'j3', 'thermal'] },
      { object: panel, spots: ['zero'] },
      { object: sw, spots: ['console'] },
    ],
    busy: false,
    /** 馬達、校準盤在世界座標的位置（標籤用）。 */
    motorPos: (m) => world(motors[m]),
    panelTop: new THREE.Vector3(PANEL.x, 1.45, PANEL.z),

    init(state) {
      idle(state);
    },

    /** runT：試運轉開始後幾秒（沒在跑是 -1）。 */
    update(dt, state, { time, reach = 0, press = 0, lift = 0, runT = -1 }) {
      bot.update(dt, { holding: false, reach, press, lift, antennaColor: state.delivered ? CYAN : AMBER });
      const blink = 0.55 + 0.45 * Math.sin(time * 6);
      const run = state.lastRun;
      if (runT >= 0 && run) animateRun(runT, run);
      else if (state.delivered && run) animateRun(RUN_TIME, run);
      else idle(state);

      // 接線盒：護蓋開合、接頭轉 180°（接反時接頭上的色條和插座的色條對不上）
      for (const m of MOTORS) {
        coverK[m] += ((state.open[m] ? 1 : 0) - coverK[m]) * Math.min(1, dt * 8);
        covers[m].rotation.y = rest.cover[m] - 1.9 * coverK[m];
        plugK[m] += ((state.rev[m] ? 1 : 0) - plugK[m]) * Math.min(1, dt * 6);
        plugs[m].rotation.z = rest.plug[m] + Math.PI * plugK[m];
      }

      // 熱像儀量過之後，馬達依溫度發光（燙的紅、正常的暗琥珀）
      for (const m of MOTORS) {
        const t = state.thermal?.[m];
        if (t === undefined) setEmissive(motors[m], '#000000', 0);
        else if (t >= TEMP.warn) setEmissive(motors[m], RED, 0.5 + 0.3 * blink);
        else setEmissive(motors[m], AMBER, t > TEMP.room ? 0.15 : 0.05);
      }

      // 校準盤：指針指零點偏差，接線不對時亂跳
      const z = zeroReading(state);
      if (z === null) jitter = Math.sin(time * 13) * 0.6 + Math.sin(time * 7.3) * 0.4;
      dial.rotation.z = dialRest - (z === null ? jitter : z * DEG);
      setLight(zeroLamp, z === 0 ? CYAN : z === null ? RED : AMBER, z === null ? 0.3 + 0.7 * blink : 0.8);

      const bad = runT >= 0 && run && run.result !== 'ok';
      setLight(armLamp, state.delivered ? CYAN : bad ? RED : AMBER, state.delivered ? 1 : bad ? 0.4 + 0.6 * blink : 0.5);
      button.position.y = buttonBase - 0.035 * press;
      const ready = !state.running && !Object.values(state.open).some(Boolean);
      setLight(button, state.delivered ? CYAN : AMBER, state.delivered ? 1 : 0.5 + 0.5 * blink);
      setLight(consoleLamp, state.delivered ? CYAN : ready ? AMBER : DIM, 0.8);
    },

    dispose() {
      scene.remove(group);
    },
  };
}
