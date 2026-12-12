// 關卡 1-1 的可操作設備：控制箱、測試台、零件推車、磁浮平台、機器人、對岸艙門。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { ownMaterials, setEmissive, setLight } from './models.js';
import { BOX, CART, CONSOLE, EXIT, HOLD, PLATFORM } from './layout.js';
import { faultyCoil } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const DIM = new THREE.Color('#3a4a55');
const LID_OPEN = THREE.MathUtils.degToRad(-100);
const OUT = 0.6; // 線圈從插槽沿 +Z 抽出的距離
const LIFT = 0.45; // 從推車拿起時先往上抬的高度
// 夾臂伸長倍率：拿著線圈時伸到線圈中段，動作時再往前伸一點
// 伸縮夾臂（規格 003 v0.2）：extend 沿局部 +Z 伸出 d，三節滑套各跟 0.25d／0.5d／0.75d。
// 拿著線圈時伸到夾墊對準線圈中段；動作時再往前探一點。夾爪轉 20° 夾合。
const ARM_HOLD = HOLD.center - 0.358, ARM_REACH = 0.12, ARM_MAX = 0.5;
const GRIP_CLOSE = THREE.MathUtils.degToRad(20);
const STAGE_RATIO = [0.25, 0.5, 0.75];

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** 依時間沿幾個點移動並轉向的補間；轉向取最短方向。 */
class Tween {
  constructor(obj, points, yaws, duration, delay = 0) {
    this.obj = obj;
    this.points = points;
    // 角度展開成連續值，避免跨過 ±180° 時繞一大圈
    this.yaws = yaws.reduce((out, y, i) => [...out, i ? out[i - 1] + wrap(y - out[i - 1]) : y], []);
    const lengths = points.slice(1).map((p, i) => Math.max(0.05, p.distanceTo(points[i])));
    const total = lengths.reduce((a, b) => a + b, 0);
    this.marks = lengths.reduce((out, l) => [...out, out.at(-1) + l / total], [0]);
    this.duration = duration;
    this.delay = delay;
    this.t = 0;
    this.done = false;
  }
  update(dt) {
    if (this.done) return;
    if (this.delay > 0) {
      this.delay -= dt;
      return;
    }
    this.t = Math.min(1, this.t + dt / this.duration);
    const u = ease(this.t);
    let seg = this.marks.findIndex((m, i) => i > 0 && u <= m) - 1;
    if (seg < 0) seg = this.points.length - 2;
    const local = (u - this.marks[seg]) / (this.marks[seg + 1] - this.marks[seg]);
    this.obj.position.lerpVectors(this.points[seg], this.points[seg + 1], local);
    this.obj.rotation.y = THREE.MathUtils.lerp(this.yaws[seg], this.yaws[seg + 1], local);
    if (this.t >= 1) this.done = true;
  }
}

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
  const robot = assets['robot-y07'].root.clone(true);
  group.add(robot);
  const antenna = robot.getObjectByName('antenna-lamp');
  ownMaterials(antenna);
  const arms = [['left', 1], ['right', -1]].map(([side, sign]) => {
    const node = (n) => robot.getObjectByName(n);
    const arm = node(`arm-${side}`);
    if (!arm) return null;
    return {
      arm,
      base: arm.rotation.x,
      extend: node(`arm-${side}-extend`),
      stages: [1, 2, 3].map((k) => node(`arm-${side}-stage-${k}`)),
      gripper: node(`gripper-${side}`),
      sign,
    };
  }).filter(Boolean);
  for (const a of arms) {
    a.extendBase = a.extend?.position.z ?? 0;
    a.stageBase = a.stages.map((n) => n?.position.z ?? 0);
    a.gripBase = a.gripper?.rotation.y ?? 0;
  }
  const head = robot.getObjectByName('head');
  const headBase = head?.rotation.x ?? 0;

  // ---- 對岸艙門 ----
  const door = assets['exit-door'].root.clone(true);
  door.position.set(EXIT.x, 0, EXIT.faceZ);
  group.add(door);
  const leaves = [[door.getObjectByName('door-left'), -1], [door.getObjectByName('door-right'), 1]];
  const leafBase = leaves.map(([leaf]) => Math.abs(leaf.position.x));
  const doorLamp = door.getObjectByName('door-lamp');
  ownMaterials(doorLamp);

  let tweens = [];
  let carried = null; // 拿在手上、跟著機器人走的線圈
  let lidOpen = 0;
  let hovered = null;
  let target = null;
  let holdBlend = 0;

  /** 機器人手上線圈的位置與朝向（控制箱本地座標）。 */
  function handPose(pose) {
    const fx = Math.sin(pose.heading), fz = Math.cos(pose.heading);
    // 線圈原點在插入端，拿著時插入端朝前（拉環那頭朝向機器人），所以原點在線圈遠端
    const ahead = HOLD.center + HOLD.half;
    return {
      pos: new THREE.Vector3(pose.x + fx * ahead - BOX.x, HOLD.up, pose.z + fz * ahead - BOX.z),
      yaw: wrap(pose.heading + Math.PI),
    };
  }

  /** 位置 → 手上的路線：插槽沿 +Z 抽出，推車先往上抬。 */
  function routeFrom(place) {
    const p = placePos[place];
    const lead = place === 'left' || place === 'right'
      ? p.clone().add(new THREE.Vector3(0, 0, OUT))
      : p.clone().add(new THREE.Vector3(0, LIFT, 0));
    return [p.clone(), lead];
  }

  return {
    group,
    robot,
    pickables: Object.values(coils),

    get busy() {
      return tweens.length > 0;
    },

    init(state) {
      for (const [place, id] of Object.entries(state.at)) {
        if (id) coils[id].position.copy(placePos[place]);
      }
      for (const c of Object.values(coils)) c.rotation.y = 0;
      carried = null;
    },

    /** 線圈從某個位置被拿到機器人手上。duration 秒內完成，之後跟著機器人走。 */
    animateTake(id, place, pose, duration, delay = 0) {
      const hand = handPose(pose);
      const [p, lead] = routeFrom(place);
      const tween = new Tween(coils[id], [p, lead, hand.pos], [0, 0, hand.yaw], duration, delay);
      tween.onDone = () => (carried = id);
      tweens.push(tween);
    },

    /** 手上的線圈被放到某個位置。 */
    animatePut(id, place, pose, duration, delay = 0) {
      carried = null;
      const hand = handPose(pose);
      const [p, lead] = routeFrom(place);
      tweens.push(new Tween(coils[id], [hand.pos, lead, p], [hand.yaw, 0, 0], duration, delay));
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
      for (const t of tweens) {
        t.update(dt);
        if (t.done) t.onDone?.();
      }
      tweens = tweens.filter((t) => !t.done);

      // 手上的線圈跟著機器人
      if (carried) {
        const hand = handPose(pose);
        coils[carried].position.copy(hand.pos);
        coils[carried].rotation.y = hand.yaw;
      }

      // 夾臂：拿著線圈時伸出、夾爪夾合在線圈兩側；動作時再往前探。頭跟著低一點。
      const holding = carried || tweens.length ? 1 : 0;
      holdBlend += (holding - holdBlend) * Math.min(1, dt * 6);
      const d = THREE.MathUtils.clamp(ARM_HOLD * holdBlend + ARM_REACH * reach, 0, ARM_MAX);
      for (const a of arms) {
        a.arm.rotation.x = a.base - 0.08 * reach;
        if (a.extend) a.extend.position.z = a.extendBase + d;
        a.stages.forEach((n, k) => n && (n.position.z = a.stageBase[k] + STAGE_RATIO[k] * d));
        if (a.gripper) a.gripper.rotation.y = a.gripBase + a.sign * GRIP_CLOSE * holdBlend;
      }
      if (head) head.rotation.x = headBase + 0.18 * Math.max(reach, press);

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

      // 機器人天線燈
      setLight(antenna, state.powered ? CYAN : AMBER, 1);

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
