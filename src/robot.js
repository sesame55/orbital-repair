// 各關共用：維修機 黃-07 的骨架（伸縮夾臂、夾爪、頭、天線燈）和搬運零件的補間。
import * as THREE from 'three';
import { ownMaterials, setLight } from './models.js';
import { contactShadow } from './backdrop.js';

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
  root.add(contactShadow({ halfX: 0.3, halfZ: 0.38, soft: 0.28, strength: 0.65 }));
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
  const treads = createTreads(root);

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
      treads.update();
    },
  };
}

// ---------- 履帶（規格 003）----------
// 履帶是一圈「跑道形」：兩端半圓（半徑 TRACK.r，圓心在 z ±TRACK.h、高 TRACK.y），上下兩段直線。
// 往前走時，下段相對機身往後、上段往前。三樣東西一起動：
// - 履帶本體 track-mat：貼圖沿 U 捲動（U 沿履帶繞一圈 0→5，方向和下面的 s 相同）；
// - 外側節片（*-track-shoes、*-shoe-grips，各是一整塊網格）：每個頂點沿跑道移動；
// - 驅動輪與惰輪（*-wheel-0…2，連同輪上的鉚釘、輪框、輪蓋）繞 X 轉。
const TRACK = { y: 0.155, h: 0.263, r: 0.155 };
const SEG = 2 * TRACK.h;
const LOOP = 2 * SEG + 2 * Math.PI * TRACK.r; // 沿半徑 TRACK.r 量的一圈長
const U_PER_M = 5 / LOOP;

/** 跑道上的點 (y, z) → 沿跑道的位置 s 和離中心線的距離 d。s 從下段前端… 下段往 +z、前半圓往上、上段往 −z、後半圓往下。 */
export function toLoop(y, z) {
  const { h, r } = TRACK;
  const c = Math.max(-h, Math.min(h, z));
  const dy = y - TRACK.y, dz = z - c;
  const d = Math.hypot(dy, dz);
  if (z > h) return { s: SEG + Math.atan2(dz, -dy) * r, d };
  if (z < -h) return { s: 2 * SEG + Math.PI * r + Math.atan2(-dz, dy) * r, d };
  return dy < 0 ? { s: c + h, d } : { s: SEG + Math.PI * r + (h - c), d };
}
export function fromLoop(s, d, out) {
  const { h, r } = TRACK;
  s = ((s % LOOP) + LOOP) % LOOP;
  if (s < SEG) return out.set(TRACK.y - d, h - SEG + s);
  s -= SEG;
  if (s < Math.PI * r) {
    const a = s / r;
    return out.set(TRACK.y - d * Math.cos(a), h + d * Math.sin(a));
  }
  s -= Math.PI * r;
  if (s < SEG) return out.set(TRACK.y + d, h - s);
  const a = (s - SEG) / r;
  return out.set(TRACK.y + d * Math.cos(a), -h - d * Math.sin(a));
}

function createTreads(root) {
  root.updateMatrixWorld(true);
  const sides = [];
  for (const side of ['left', 'right']) {
    const track = root.getObjectByName(`track-${side}`);
    if (!track) continue;
    const t = { track, x: track.position.x, phase: 0, textures: [], shoes: [], wheels: [] };
    // 履帶本體：複製材質和貼圖，左右各自捲動
    track.traverse((o) => {
      if (!o.isMesh) return;
      const mats = [o.material].flat();
      const own = mats.map((m) => {
        if (m.name !== 'track-mat') return m;
        const c = m.clone();
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
          if (!c[key]) continue;
          const tex = c[key].clone();
          tex.wrapS = THREE.RepeatWrapping;
          c[key] = tex;
          t.textures.push({ tex, base: tex.offset.x });
        }
        return c;
      });
      o.material = Array.isArray(o.material) ? own : own[0];
    });
    // 外側節片：複製網格，記下每個頂點在跑道上的位置（在履帶節點的座標裡算）
    track.traverse((o) => {
      if (!o.isMesh || !/shoe/.test(o.name)) return;
      o.geometry = o.geometry.clone();
      const pos = o.geometry.attributes.position;
      const toTrack = new THREE.Matrix4().copy(track.matrixWorld).invert().multiply(o.matrixWorld);
      const fromTrack = toTrack.clone().invert();
      const v = new THREE.Vector3();
      const loop = new Float32Array(pos.count * 3); // x, s, d
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(toTrack);
        const { s, d } = toLoop(v.y, v.z);
        loop.set([v.x, s, d], i * 3);
      }
      t.shoes.push({ mesh: o, pos, loop, fromTrack });
    });
    // 輪子：鉚釘、輪框、輪蓋掛到同一個輪子底下一起轉
    const chassis = root.getObjectByName('chassis') ?? root;
    for (let k = 0; k < 3; k++) {
      const wheel = chassis.getObjectByName(`${side}-wheel-${k}`);
      if (!wheel) continue;
      wheel.geometry?.computeBoundingBox();
      const box = wheel.geometry?.boundingBox;
      const radius = box ? (box.max.y - box.min.y) / 2 : 0.1;
      const rivetRow = k === 0 ? 0 : k === 2 ? 1 : -1;
      const extras = [];
      chassis.traverse((o) => {
        if (o === wheel) return;
        if (rivetRow >= 0 && new RegExp(`^${side}-(wheel-rivet-${rivetRow}-\\d+|drive-rim-${rivetRow}|drive-cap-${rivetRow})$`).test(o.name)) extras.push(o);
      });
      for (const o of extras) wheel.attach(o);
      t.wheels.push({ wheel, radius, base: wheel.rotation.x });
    }
    sides.push(t);
  }

  const last = { x: 0, z: 0, heading: 0, ready: false };
  const p2 = new THREE.Vector2(), v = new THREE.Vector3();

  function move(t, dist) {
    if (!dist) return;
    t.phase -= dist; // 往前走：下段往後（s 變小）
    for (const { tex, base } of t.textures) tex.offset.x = base - t.phase * U_PER_M;
    for (const sh of t.shoes) {
      const { pos, loop, fromTrack } = sh;
      for (let i = 0; i < pos.count; i++) {
        const x = loop[i * 3], s = loop[i * 3 + 1], d = loop[i * 3 + 2];
        fromLoop(s + t.phase, d, p2);
        v.set(x, p2.x, p2.y).applyMatrix4(fromTrack);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      pos.needsUpdate = true;
    }
    for (const w of t.wheels) w.wheel.rotation.x = w.base - (t.phase / w.radius);
  }

  return {
    /** 依機身這一格移動和轉向的量，讓兩側履帶各自跑（原地轉彎時兩側反向）。 */
    update() {
      if (!sides.length) return;
      const x = root.position.x, z = root.position.z, heading = root.rotation.y;
      if (!last.ready) Object.assign(last, { x, z, heading, ready: true });
      const dx = x - last.x, dz = z - last.z;
      const turn = wrap(heading - last.heading);
      Object.assign(last, { x, z, heading });
      if (Math.hypot(dx, dz) > 0.5 || Math.abs(turn) > 1) return; // 換關或重設位置：不算
      const forward = dx * Math.sin(heading) + dz * Math.cos(heading);
      if (Math.abs(forward) < 1e-5 && Math.abs(turn) < 1e-5) return;
      for (const t of sides) move(t, forward - turn * t.x);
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
