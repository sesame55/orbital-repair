import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadModel, setLight } from './models.js';
import { buildWorld } from './world.js';
import { createLevel } from './level.js';
import { START, BOX, BOX_USE, EXIT, walkable, near } from './layout.js';
import * as G from './state.js';

const $ = (id) => document.getElementById(id);

// ---------- 渲染器、場景、燈光 ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050b12');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

scene.add(new THREE.HemisphereLight('#bfe6ff', '#1a2630', 0.9));
const sun = new THREE.DirectionalLight('#fff1dc', 2.2);
sun.position.set(-4, 9, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6, near: 1, far: 25 });
sun.shadow.bias = -0.0005;
scene.add(sun);
const planetLight = new THREE.DirectionalLight('#7fd8ff', 0.8);
planetLight.position.set(-6, -2, -8);
scene.add(planetLight);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);

// ---------- 遊戲狀態 ----------
let state = G.createState();
let mode = 'explore'; // explore | repair
const robot = { x: START.x, z: START.z, heading: Math.PI, goal: null };
const WORK = { x: -1.7, z: -0.3 }; // 維修時機器人退到控制箱右前方，鏡頭從左前方看，不會被擋住
let introT = 0;
let doneT = -1;
let assets;
let world;
let level;

// ---------- 輸入 ----------
const keys = new Set();
const MOVE = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (MOVE.includes(k) && mode === 'explore') {
    keys.add(k);
    e.preventDefault();
  }
  if (e.repeat) return;
  if (k === 'e' && mode === 'explore') interact();
  if (k === 'escape' && mode === 'repair') leaveRepair();
  if (mode === 'repair') {
    const button = { 1: 'test', 2: 'swap', 3: 'replace', 4: 'activate' }[k];
    if (button && !$(button).disabled && !$(button).hidden) $(button).click();
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

// 拖曳旋轉、滾輪縮放。維修時繞控制箱轉；探索時在預設斜俯視角附近小幅轉動月台。
// 指向線圈顯示名稱只在維修時。
const ORBIT_START = { yaw: -0.2, pitch: 0.55, dist: 4.6 };
const orbit = { ...ORBIT_START };
// 探索視角：預設約等於原本固定的鏡頭偏移 (2.2, 7.6, 9.8)
const VIEW_START = { yaw: 0.22, pitch: 0.65, dist: 12.6 };
const view = { ...VIEW_START };
const LIMITS = {
  repair: { yaw: [-1.3, 1.3], pitch: [0.05, 1.25], dist: [2.4, 6] },
  explore: { yaw: [-0.55, 0.95], pitch: [0.4, 1.05], dist: [9, 15] },
};
const activeView = () => (mode === 'repair' ? orbit : view);
let drag = null;
const pointer = new THREE.Vector2(9, 9);
const raycaster = new THREE.Raycaster();
canvas.addEventListener('pointerdown', (e) => {
  if (state.done) return;
  canvas.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY];
});
canvas.addEventListener('pointermove', (e) => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  $('tooltip').style.left = `${e.clientX}px`;
  $('tooltip').style.top = `${e.clientY}px`;
  if (!drag) return;
  const v = activeView(), lim = LIMITS[mode];
  v.yaw = THREE.MathUtils.clamp(v.yaw - (e.clientX - drag[0]) * 0.008, ...lim.yaw);
  v.pitch = THREE.MathUtils.clamp(v.pitch + (e.clientY - drag[1]) * 0.006, ...lim.pitch);
  drag = [e.clientX, e.clientY];
});
const endDrag = () => (drag = null);
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', () => pointer.set(9, 9));
canvas.addEventListener('wheel', (e) => {
  if (state.done) return;
  const v = activeView();
  v.dist = THREE.MathUtils.clamp(v.dist * (1 + Math.sign(e.deltaY) * 0.1), ...LIMITS[mode].dist);
  e.preventDefault();
}, { passive: false });
// 雙擊回到預設視角
canvas.addEventListener('dblclick', () => Object.assign(activeView(), mode === 'repair' ? ORBIT_START : VIEW_START));

// ---------- 互動 ----------
function interact() {
  if (state.done) return;
  if (G.bridgePassable(state) && near(robot, EXIT, 1.2)) {
    G.complete(state);
    doneT = 0;
  } else if (!state.powered && near(robot, BOX_USE, 1.3)) {
    enterRepair();
  }
}

function enterRepair() {
  mode = 'repair';
  keys.clear();
  robot.goal = WORK;
  Object.assign(orbit, ORBIT_START);
  $('repair').hidden = false;
  document.body.classList.add('repairing');
  $('test').focus();
}

function leaveRepair() {
  mode = 'explore';
  robot.goal = null;
  level.setHovered(null);
  $('repair').hidden = true;
  $('tooltip').hidden = true;
  document.body.classList.remove('repairing');
}

$('close').onclick = leaveRepair;
$('test').onclick = () => G.test(state);
$('swap').onclick = () => {
  const prev = { ...state.slots };
  if (G.swap(state)) level.playSwap(prev);
};
$('replace').onclick = () => {
  const r = G.replace(state);
  if (r) level.playReplace(r);
};
$('activate').onclick = () => {
  if (G.activate(state)) leaveRepair();
};
$('reset').onclick = $('again').onclick = reset;

function reset() {
  state = G.createState();
  level?.dispose();
  level = createLevel(scene, assets);
  level.init(state);
  world.reset();
  Object.assign(robot, { x: START.x, z: START.z, heading: Math.PI, goal: null });
  introT = 0;
  doneT = -1;
  if (mode === 'repair') leaveRepair();
  $('done').hidden = true;
  keys.clear();
}

// ---------- 每一格 ----------
function moveRobot(dt) {
  if (robot.goal) {
    // 自動走到維修站位
    const dx = robot.goal.x - robot.x, dz = robot.goal.z - robot.z, d = Math.hypot(dx, dz);
    if (d > 0.02) {
      const step = Math.min(d, dt * 3);
      robot.x += (dx / d) * step;
      robot.z += (dz / d) * step;
      robot.heading = Math.atan2(dx, dz);
    } else {
      robot.heading = turnToward(robot.heading, Math.atan2(BOX.x - robot.x, BOX.z - robot.z), dt);
    }
    return;
  }
  if (mode !== 'explore' || state.done) return;
  const down = (a, b) => keys.has(a) || keys.has(b);
  const ix = Number(down('arrowright', 'd')) - Number(down('arrowleft', 'a'));
  const iz = Number(down('arrowdown', 's')) - Number(down('arrowup', 'w'));
  if (!ix && !iz) return;
  // 依鏡頭方向換算：按「上」就是往畫面裡走
  const fwd = new THREE.Vector3();
  camera.getWorldDirection(fwd);
  fwd.y = 0;
  fwd.normalize();
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const dir = right.multiplyScalar(ix).add(fwd.multiplyScalar(-iz)).normalize();
  const step = dt * 3.2;
  const passable = G.bridgePassable(state);
  if (walkable(robot.x + dir.x * step, robot.z, passable)) robot.x += dir.x * step;
  if (walkable(robot.x, robot.z + dir.z * step, passable)) robot.z += dir.z * step;
  robot.heading = turnToward(robot.heading, Math.atan2(dir.x, dir.z), dt * 2);
}

function turnToward(a, b, dt) {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + diff * Math.min(1, dt * 10);
}

/** 開場：平台試著升起，右側沒有出力，向右偏斜後落回。 */
function introTilt() {
  const t = introT - 0.6;
  if (t < 0 || t > 2.6) return { lift: 0, angle: 0, active: false };
  const rise = Math.sin(Math.min(1, t / 2.4) * Math.PI);
  return { lift: 0.25 * rise, angle: -0.1 * rise, active: true };
}

const camPos = new THREE.Vector3(2.5, 8, 11);
const camTarget = new THREE.Vector3(0, 0, -0.4);
const wantPos = new THREE.Vector3();
const wantTarget = new THREE.Vector3();
let viewShift = 0;

function updateCamera(dt) {
  if (mode === 'repair') {
    wantTarget.set(BOX.x, 0.7, BOX.z);
  } else {
    // 斜俯視，輕微跟隨機器人；可在限制範圍內拖曳旋轉
    wantTarget.set(robot.x * 0.3, 0, -0.4 + robot.z * 0.15);
  }
  const v = activeView();
  const cp = Math.cos(v.pitch);
  wantPos.set(
    wantTarget.x + Math.sin(v.yaw) * cp * v.dist,
    wantTarget.y + Math.sin(v.pitch) * v.dist,
    wantTarget.z + Math.cos(v.yaw) * cp * v.dist,
  );
  const k = 1 - Math.exp(-dt * 5);
  camPos.lerp(wantPos, k);
  camTarget.lerp(wantTarget, k);
  camera.position.copy(camPos);
  camera.lookAt(camTarget);

  // 寬螢幕維修時，畫面中心往左移，讓控制箱不被右側面板擋住
  const panel = mode === 'repair' && innerWidth > 760 ? Math.min(380, innerWidth * 0.4) / 2 : 0;
  viewShift += (panel - viewShift) * k;
  const w = innerWidth, h = innerHeight;
  if (Math.abs(viewShift) > 0.5) camera.setViewOffset(w, h, viewShift, 0, w, h);
  else camera.clearViewOffset();
}

function hover() {
  if (mode !== 'repair' || drag) {
    level.setHovered(null);
    $('tooltip').hidden = true;
    return;
  }
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(level.pickables, true)[0];
  let node = hit?.object;
  while (node && !node.userData.coilId) node = node.parent;
  level.setHovered(node ?? null);
  if (!node) {
    $('tooltip').hidden = true;
    return;
  }
  const id = node.userData.coilId;
  const side = G.SIDES.find((s) => state.slots[s] === id);
  const where = side ? `${G.SIDE_NAME[side]}插槽` : state.removed.includes(id) ? '已拆下' : '推車上的備品';
  $('tooltip').textContent = `線圈 ${id} · ${where}`;
  $('tooltip').hidden = false;
}

const setText = (el, text) => el.textContent !== text && (el.textContent = text);
const project = new THREE.Vector3();

function placeLabel(el, x, y, z, show) {
  el.hidden = !show;
  if (!show) return;
  project.set(x, y, z).project(camera);
  el.style.left = `${(project.x + 1) * 0.5 * innerWidth}px`;
  el.style.top = `${(1 - project.y) * 0.5 * innerHeight}px`;
}

function updateUI() {
  const nearBox = !state.powered && near(robot, BOX_USE, 1.3);
  const nearExit = G.bridgePassable(state) && near(robot, EXIT, 1.2);
  const o = G.objective(state, { nearBox, nearExit });
  setText($('objective'), o.title);
  setText($('hint'), o.hint);
  const status = state.done ? '任務完成' : state.powered ? '平台上線' : '平台離線';
  setText($('status'), status);
  $('status').classList.toggle('ok', state.powered);

  const busy = level.busy;
  $('test').disabled = busy || state.powered;
  $('swap').disabled = busy || state.powered;
  $('replace').disabled = busy || !G.replaceableSide(state);
  $('activate').hidden = !state.ready || state.powered;
  setText($('readout'), busy ? '線圈移動中…' : G.repairHint(state));
  setText($('spares'), state.spares.length ? `${state.spares.length} 枚（推車左格）` : '已用完');
  const log = $('log');
  if (log.children.length !== state.log.length) {
    log.replaceChildren(...state.log.map((line) => Object.assign(document.createElement('li'), { textContent: line })));
    log.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }

  const explore = mode === 'explore' && !state.done;
  placeLabel($('label-box'), BOX.x, 1.75, BOX.z, explore && !state.powered);
  placeLabel($('label-exit'), EXIT.x, 2.65, EXIT.doorZ, explore && state.powered);
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  introT += dt;

  if (state.powered && state.bridge < 1) state.bridge = Math.min(1, state.bridge + dt / 1.6);
  moveRobot(dt);
  level.robot.position.set(robot.x, 0, robot.z);
  level.robot.rotation.y = robot.heading;

  // 完成演出：艙門滑開、列車經過窗外
  if (doneT >= 0) {
    doneT += dt;
    const open = Math.min(1, doneT / 1.2);
    world.doorL.position.x = EXIT.x - 0.35 - open * 0.65;
    world.doorR.position.x = EXIT.x + 0.35 + open * 0.65;
    world.train.visible = true;
    // 列車從左邊駛入，減速停在舷窗正後方
    const arrive = Math.min(1, Math.max(0, (doneT - 0.8) / 5));
    world.train.position.x = THREE.MathUtils.lerp(-30, 0.4, 1 - (1 - arrive) ** 3);
    if (doneT > 5 && $('done').hidden) $('done').hidden = false;
  }
  setLight(world.doorLamp, state.powered ? '#62f3eb' : '#ffb84d', 1);

  level.update(dt, state, { mode, time, introTilt: introTilt() });
  updateCamera(dt);
  hover();
  updateUI();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------- 啟動 ----------
async function start() {
  resize();
  world = buildWorld(scene);
  const names = ['control-box', 'lift-platform', 'robot-y07'];
  const loaded = await Promise.all(names.map(loadModel));
  assets = Object.fromEntries(names.map((n, i) => [n, loaded[i]]));
  if (import.meta.env.DEV) {
    window.__orbital = { get state() { return state; }, get mode() { return mode; }, get busy() { return level.busy; }, assets, robot };
  }
  reset();
  $('loading').hidden = true;
  requestAnimationFrame(frame);
}
start();
