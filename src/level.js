// 關卡 1-1 的可操作設備：控制箱、零件推車、磁浮平台、機器人、對岸艙門。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { ownMaterials, setEmissive, setLight } from './models.js';
import { BOX, CART, EXIT, PLATFORM } from './layout.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const DIM = new THREE.Color('#3a4a55');
const LID_OPEN = THREE.MathUtils.degToRad(-100);
const OUT = 0.6;

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** 沿著幾個點依序移動的補間。 */
class Path {
  constructor(obj, points, speed = 1.6, delay = 0) {
    this.obj = obj;
    this.points = points;
    this.lengths = points.slice(1).map((p, i) => Math.max(0.05, p.distanceTo(points[i])));
    this.speed = speed;
    this.delay = delay;
    this.seg = 0;
    this.t = 0;
    this.done = false;
  }
  update(dt) {
    if (this.done) return;
    if (this.delay > 0) {
      this.delay -= dt;
      return;
    }
    this.t += (dt * this.speed) / this.lengths[this.seg];
    while (this.t >= 1 && this.seg < this.lengths.length - 1) {
      this.t -= 1;
      this.seg++;
    }
    if (this.t >= 1) {
      this.t = 1;
      this.done = true;
    }
    this.obj.position.lerpVectors(this.points[this.seg], this.points[this.seg + 1], ease(this.t));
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

  // 線圈掛到控制箱根節點下，位置用控制箱的本地座標計算。
  const coils = {};
  const slotPos = {};
  for (const [side, id] of [['left', 'A'], ['right', 'B']]) {
    const c = box.getObjectByName(`coil-${side}`);
    box.attach(c);
    ownMaterials(c);
    slotPos[side] = c.position.clone();
    coils[id] = c;
  }
  const spare = coils.A.clone(true);
  spare.name = 'coil-spare';
  ownMaterials(spare);
  box.add(spare);
  coils.S = spare;
  // ---- 零件推車 ----
  // 兩個格位的定位點就是線圈原點（軸心後端）放好時的位置，換成控制箱的本地座標。
  const cart = assets['parts-cart'].root.clone(true);
  cart.position.set(CART.x, 0, CART.z);
  group.add(cart);
  cart.updateMatrixWorld(true);
  const slotSpot = (name) => box.worldToLocal(cart.getObjectByName(name).getWorldPosition(new THREE.Vector3()));
  const spareSpot = slotSpot('slot-spare');
  const removedSpot = slotSpot('slot-removed');
  const trayLamps = { spare: cart.getObjectByName('tray-lamp-spare'), removed: cart.getObjectByName('tray-lamp-removed') };
  ownMaterials(trayLamps.spare);
  ownMaterials(trayLamps.removed);
  spare.position.copy(spareSpot);
  for (const [id, c] of Object.entries(coils)) c.userData.coilId = id;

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

  // ---- 對岸艙門 ----
  const door = assets['exit-door'].root.clone(true);
  door.position.set(EXIT.x, 0, EXIT.faceZ);
  group.add(door);
  const leaves = [[door.getObjectByName('door-left'), -1], [door.getObjectByName('door-right'), 1]];
  const leafBase = leaves.map(([leaf]) => Math.abs(leaf.position.x));
  const doorLamp = door.getObjectByName('door-lamp');
  ownMaterials(doorLamp);

  let paths = [];
  let lidOpen = 0;
  let hovered = null;

  function placeCoils(state) {
    for (const side of ['left', 'right']) coils[state.slots[side]].position.copy(slotPos[side]);
    for (const id of state.removed) coils[id].position.copy(removedSpot);
    if (state.spares.includes('S')) spare.position.copy(spareSpot);
  }

  const out = (p, z = OUT, y = 0) => p.clone().add(new THREE.Vector3(0, y, z));
  // 搬運路線：先拉到控制箱前方，再抬高越過側板，從上方放到推車。
  const FRONT_Z = 1.1, HIGH = 1.45;
  const frontOf = (p) => new THREE.Vector3(p.x, p.y, FRONT_Z);
  const highFront = (p) => new THREE.Vector3(p.x, HIGH, FRONT_Z);
  const above = (p) => new THREE.Vector3(p.x, HIGH, p.z);
  const trip = (slot, spot) => [slot, out(slot), frontOf(slot), highFront(slot), highFront(spot), above(spot), spot.clone()];

  return {
    group,
    robot,
    pickables: Object.values(coils),

    get busy() {
      return paths.some((p) => !p.done);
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

    init(state) {
      placeCoils(state);
    },

    /** state.slots 已經交換，從 prev 的位置演出交換過程。 */
    playSwap(prev) {
      const a = coils[prev.left], b = coils[prev.right];
      const L = slotPos.left, R = slotPos.right;
      paths.push(
        new Path(a, [L, out(L), out(R), R]),
        new Path(b, [R, out(R, OUT + 0.55), out(L, OUT + 0.55), L]),
      );
    },

    playReplace({ side, oldId, newId }) {
      const S = slotPos[side];
      // 舊線圈先抽出放上推車右格，備品再從左格裝進同一個插槽。
      const remove = new Path(coils[oldId], trip(S, removedSpot), 2.2);
      const wait = remove.lengths.reduce((sum, l) => sum + l, 0) / 2.2 + 0.1;
      const install = new Path(coils[newId], trip(S, spareSpot).reverse(), 2.2, wait);
      paths.push(remove, install);
    },

    update(dt, state, { mode, time, introTilt }) {
      for (const p of paths) p.update(dt);
      paths = paths.filter((p) => !p.done);

      // 上蓋
      const target = mode === 'repair' ? 1 : 0;
      lidOpen += (target - lidOpen) * Math.min(1, dt * 5);
      lid.rotation.x = lidBase + LID_OPEN * lidOpen;

      // 狀態燈
      const blink = 0.55 + 0.45 * Math.sin(time * 6);
      for (const side of ['left', 'right']) {
        const kind = state.powered ? 'ok' : state.lamps[side];
        const color = kind === 'ok' ? CYAN : kind === 'fail' ? AMBER : DIM;
        const intensity = kind === 'fail' ? 0.35 + 0.65 * blink : kind === 'ok' ? 1 : 0.5;
        setLight(lamps[side], color, intensity);
      }

      // 線圈：確定故障的那枚發琥珀光；滑鼠指到的發青光
      for (const [id, c] of Object.entries(coils)) {
        const bad = !(state.coils[id]?.ok ?? true);
        const known = bad && (state.diagnosed || state.removed.includes(id));
        if (c === hovered) setEmissive(c, CYAN, 0.35);
        else if (known) setEmissive(c, AMBER, 0.35 + 0.25 * blink);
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

      // 推車格位燈：有備品亮青，有拆下的零件亮琥珀
      setLight(trayLamps.spare, CYAN, state.spares.length ? 1 : 0.06);
      setLight(trayLamps.removed, AMBER, state.removed.length ? 1 : 0.06);

      // 艙門燈：平台修好才轉青
      setLight(doorLamp, state.powered ? CYAN : AMBER, 1);
    },

    dispose() {
      scene.remove(group);
    },
  };
}
