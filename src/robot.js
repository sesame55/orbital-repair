// 各關共用：維修機 黃-07 的骨架（伸縮夾臂、夾爪、頭、天線燈）和搬運零件的補間。
import * as THREE from 'three';
import { ownMaterials, setLight } from './models.js';

/**
 * 機器人拿東西的位置：夾在兩支夾臂之間，軸向朝前。center 是物件中心在機身前方的距離，
 * half 是物件沿軸向的一半長度，radius 是碰撞用的半徑。1-1 的線圈和 1-2 的零件匣都照這個尺寸。
 */
export const HOLD = { center: 0.7, up: 0.42, half: 0.272, radius: 0.24 };

// 伸縮夾臂（規格 003 v0.2）：extend 沿局部 +Z 伸出 d，三節滑套各跟 0.25d／0.5d／0.75d。
// 拿著東西時伸到夾墊對準物件中段；動作時再往前探一點。夾爪轉 20° 夾合。
const ARM_HOLD = HOLD.center - 0.358, ARM_REACH = 0.12, ARM_MAX = 0.5;
const GRIP_CLOSE = THREE.MathUtils.degToRad(20);
const STAGE_RATIO = [0.25, 0.5, 0.75];
const OUT = 0.6; // 從插槽沿 +Z 抽出的距離
const LIFT = 0.45; // 從推車拿起時先往上抬的高度

export const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** 依時間沿幾個點移動並轉向的補間；轉向取最短方向。 */
export class Tween {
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

/** 複製機器人模型並綁好會動的節點。 */
export function createRobot(assets) {
  const root = assets['robot-y07'].root.clone(true);
  const antenna = root.getObjectByName('antenna-lamp');
  ownMaterials(antenna);
  const node = (n) => root.getObjectByName(n);
  const arms = [['left', 1], ['right', -1]].map(([side, sign]) => {
    const arm = node(`arm-${side}`);
    if (!arm) return null;
    const a = {
      arm,
      base: arm.rotation.x,
      extend: node(`arm-${side}-extend`),
      stages: [1, 2, 3].map((k) => node(`arm-${side}-stage-${k}`)),
      gripper: node(`gripper-${side}`),
      sign,
    };
    a.extendBase = a.extend?.position.z ?? 0;
    a.stageBase = a.stages.map((n) => n?.position.z ?? 0);
    a.gripBase = a.gripper?.rotation.y ?? 0;
    return a;
  }).filter(Boolean);
  const head = node('head');
  const headBase = head?.rotation.x ?? 0;
  let holdBlend = 0;

  return {
    root,
    /**
     * holding：手上有東西（或正在搬）；reach：夾臂動作 0–1；press：按按鈕 0–1；
     * lift：伸臂時往上抬多少（弧度），操作比手高的東西用（例如輸送帶的調整螺絲）。
     */
    update(dt, { holding, reach = 0, press = 0, lift = 0, antennaColor }) {
      holdBlend += ((holding ? 1 : 0) - holdBlend) * Math.min(1, dt * 6);
      const d = THREE.MathUtils.clamp(ARM_HOLD * holdBlend + ARM_REACH * reach, 0, ARM_MAX);
      for (const a of arms) {
        a.arm.rotation.x = a.base - (0.08 + lift) * reach;
        if (a.extend) a.extend.position.z = a.extendBase + d;
        a.stages.forEach((n, k) => n && (n.position.z = a.stageBase[k] + STAGE_RATIO[k] * d));
        if (a.gripper) a.gripper.rotation.y = a.gripBase + a.sign * GRIP_CLOSE * holdBlend;
      }
      if (head) head.rotation.x = headBase + 0.18 * Math.max(reach, press);
      if (antennaColor) setLight(antenna, antennaColor, 1);
    },
  };
}

/**
 * 搬運：物件都掛在 parent（沒有旋轉、位置在 origin）底下，placePos 是各位置在 parent 本地座標的放置點。
 * isSlot(place) 為 true 的位置沿 +Z 抽出／插入，其他位置（推車）先往上抬。
 * 物件原點在插入端（後端），拿著時插入端朝前。
 */
export function createCarrier(parent, origin, placePos, isSlot) {
  let tweens = [];
  let carried = null;

  function handPose(pose) {
    const fx = Math.sin(pose.heading), fz = Math.cos(pose.heading);
    const ahead = HOLD.center + HOLD.half;
    return {
      pos: new THREE.Vector3(pose.x + fx * ahead - origin.x, HOLD.up, pose.z + fz * ahead - origin.z),
      yaw: wrap(pose.heading + Math.PI),
    };
  }

  function route(place) {
    const p = placePos[place];
    const lead = isSlot(place) ? p.clone().add(new THREE.Vector3(0, 0, OUT)) : p.clone().add(new THREE.Vector3(0, LIFT, 0));
    return [p.clone(), lead];
  }

  return {
    get busy() {
      return tweens.length > 0;
    },
    get holding() {
      return !!carried || tweens.length > 0;
    },
    /** 物件直接放到位置上（開局、重玩）。 */
    place(obj, place) {
      obj.position.copy(placePos[place]);
      obj.rotation.y = 0;
    },
    reset() {
      tweens = [];
      carried = null;
    },
    take(obj, place, pose, duration, delay = 0) {
      const hand = handPose(pose);
      const [p, lead] = route(place);
      const tween = new Tween(obj, [p, lead, hand.pos], [0, 0, hand.yaw], duration, delay);
      tween.onDone = () => (carried = obj);
      tweens.push(tween);
    },
    put(obj, place, pose, duration, delay = 0) {
      carried = null;
      const hand = handPose(pose);
      const [p, lead] = route(place);
      tweens.push(new Tween(obj, [hand.pos, lead, p], [hand.yaw, 0, 0], duration, delay));
    },
    update(dt, pose) {
      for (const t of tweens) {
        t.update(dt);
        if (t.done) t.onDone?.();
      }
      tweens = tweens.filter((t) => !t.done);
      if (carried) {
        const hand = handPose(pose);
        carried.position.copy(hand.pos);
        carried.rotation.y = hand.yaw;
      }
    },
  };
}
