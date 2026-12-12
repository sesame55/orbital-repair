import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadModel } from './models.js';
import { buildWorld } from './world.js';
import { createLevel } from './level.js';
import { START, BOX, EXIT, WORK, walkable, coilClear, near, nearestSpot } from './layout.js';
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
scene.background = new THREE.Color('#040608');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

// 暗色工業風：環境光壓低，主光偏暖；牆燈的暖色點光在 world.js
scene.add(new THREE.HemisphereLight('#9fbccc', '#15110d', 0.55));
const sun = new THREE.DirectionalLight('#ffe0b8', 1.9);
sun.position.set(-4, 9, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6, near: 1, far: 25 });
sun.shadow.bias = -0.0005;
scene.add(sun);
const planetLight = new THREE.DirectionalLight('#7fd8ff', 0.6);
planetLight.position.set(-6, -2, -8);
scene.add(planetLight);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);

// ---------- 遊戲狀態 ----------
let state = G.createState();
const robot = { x: START.x, z: START.z, heading: Math.PI, goal: null };
// 進行中的維修動作：先走到定點站好（approach），再做動作（work）
let action = null;
let introT = 0;
let doneT = -1;
let workBlend = 0;
let assets;
let world;
let level;

// 各種動作的時間（秒）與狀態在什麼時候改變（at：動作進度 0–1）
const ACTIONS = {
  take: { slot: 1.3, cart: 1.0 },
  put: { slot: 1.3, cart: 1.0 },
  test: { duration: 1.6, at: 1 },
  activate: { duration: 1.0, at: 0.6 },
};

// ---------- 輸入 ----------
const keys = new Set();
const MOVE = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (MOVE.includes(k)) {
    keys.add(k);
    e.preventDefault();
  }
  if (e.repeat) return;
  if (k === 'e' || k === ' ') {
    interact();
    e.preventDefault();
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

// 拖曳旋轉、滾輪縮放：在預設斜俯視角附近小幅轉動月台。
const VIEW_START = { yaw: 0.22, pitch: 0.65, dist: 12.6 };
const view = { ...VIEW_START };
const LIMITS = { yaw: [-0.55, 0.95], pitch: [0.4, 1.05], dist: [9, 15] };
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
  view.yaw = THREE.MathUtils.clamp(view.yaw - (e.clientX - drag[0]) * 0.008, ...LIMITS.yaw);
  view.pitch = THREE.MathUtils.clamp(view.pitch + (e.clientY - drag[1]) * 0.006, ...LIMITS.pitch);
  drag = [e.clientX, e.clientY];
});
const endDrag = () => (drag = null);
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', () => pointer.set(9, 9));
canvas.addEventListener('wheel', (e) => {
  if (state.done) return;
  view.dist = THREE.MathUtils.clamp(view.dist * (1 + Math.sign(e.deltaY) * 0.1), ...LIMITS.dist);
  e.preventDefault();
}, { passive: false });
// 雙擊回到預設視角
canvas.addEventListener('dblclick', () => Object.assign(view, VIEW_START));

// ---------- 互動 ----------
const inWork = () => near(robot, WORK, WORK.radius);

/** 目前站的定點與按 E 會做的事。 */
function currentAction() {
  if (action || state.done) return null;
  const spot = nearestSpot(robot);
  if (!spot) return null;
  const a = G.actionAt(state, spot.id);
  return a && { ...a, spot };
}

function interact() {
  if (state.done || action) return;
  if (G.bridgePassable(state) && near(robot, EXIT, 1.2)) {
    G.complete(state);
    doneT = 0;
    return;
  }
  const a = currentAction();
  if (!a?.ok) return;
  keys.clear();
  action = { ...a, phase: 'approach', t: 0 };
  robot.goal = { x: a.spot.x, z: a.spot.z };
}

/** 站好之後開始動作：搬線圈的動作一開始就改狀態並播放動畫；測試和啟動在動作中途才生效。 */
function startWork() {
  const { kind, spot } = action;
  const place = spot.id;
  const pose = { x: robot.x, z: robot.z, heading: robot.heading };
  const where = place === 'left' || place === 'right' ? 'slot' : 'cart';
  action.phase = 'work';
  action.t = 0;
  if (kind === 'take') {
    action.duration = ACTIONS.take[where];
    const id = G.take(state, place);
    if (id) level.animateTake(id, place, pose, action.duration * 0.7, action.duration * 0.2);
  } else if (kind === 'put') {
    action.duration = ACTIONS.put[where];
    const id = G.put(state, place);
    if (id) level.animatePut(id, place, pose, action.duration * 0.7, action.duration * 0.1);
  } else {
    action.duration = ACTIONS[kind].duration;
  }
}

function updateAction(dt) {
  if (!action) return;
  if (action.phase === 'approach') {
    const face = Math.atan2(action.spot.faceX - robot.x, action.spot.faceZ - robot.z);
    const arrived = !robot.goal;
    if (arrived) robot.heading = turnToward(robot.heading, face, dt * 1.5);
    if (arrived && Math.abs(wrapAngle(face - robot.heading)) < 0.03) {
      robot.heading = face;
      startWork();
    }
    return;
  }
  const before = action.t;
  action.t = Math.min(1, action.t + dt / action.duration);
  const spec = ACTIONS[action.kind];
  if (spec.at !== undefined && before < spec.at && action.t >= spec.at) {
    if (action.kind === 'test') G.test(state);
    if (action.kind === 'activate') G.activate(state);
  }
  if (action.t >= 1 && !level.busy) action = null;
}

/** 動作中的夾臂伸出量與按鈕按下量（0–1）。 */
function actionPose() {
  if (action?.phase !== 'work') return { reach: 0, press: 0, testing: false };
  const bump = Math.sin(Math.PI * Math.min(1, action.t));
  const usesButton = action.kind === 'test' || action.kind === 'activate';
  return {
    reach: usesButton ? 0.6 * bump : bump,
    press: usesButton ? Math.min(1, Math.sin(Math.PI * Math.min(1, action.t * 1.6)) * 1.4) : 0,
    testing: action.kind === 'test' && action.t < 1,
  };
}

$('reset').onclick = $('again').onclick = reset;

function reset() {
  state = G.createState();
  level?.dispose();
  level = createLevel(scene, assets);
  level.init(state);
  world.reset();
  Object.assign(robot, { x: START.x, z: START.z, heading: Math.PI, goal: null });
  action = null;
  introT = 0;
  doneT = -1;
  $('done').hidden = true;
  keys.clear();
}

// ---------- 每一格 ----------
function moveRobot(dt) {
  if (robot.goal) {
    // 自動走到維修定點
    const dx = robot.goal.x - robot.x, dz = robot.goal.z - robot.z, d = Math.hypot(dx, dz);
    if (d > 0.01) {
      const step = Math.min(d, dt * 2.4);
      robot.x += (dx / d) * step;
      robot.z += (dz / d) * step;
      if (d > 0.08) robot.heading = turnToward(robot.heading, Math.atan2(dx, dz), dt);
    } else {
      robot.goal = null;
    }
    return;
  }
  if (action || state.done) return;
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
  // 拿著線圈時，線圈也不能穿進牆和設備
  const clear = (x, z, h) => walkable(x, z, passable) && (!state.hand || coilClear(x, z, h));
  const heading = turnToward(robot.heading, Math.atan2(dir.x, dir.z), dt * 2);
  if (clear(robot.x, robot.z, heading)) robot.heading = heading;
  if (clear(robot.x + dir.x * step, robot.z, robot.heading)) robot.x += dir.x * step;
  if (clear(robot.x, robot.z + dir.z * step, robot.heading)) robot.z += dir.z * step;
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function turnToward(a, b, dt) {
  const diff = wrapAngle(b - a);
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
const workTarget = new THREE.Vector3();
let viewShift = 0;

function updateCamera(dt) {
  const k = 1 - Math.exp(-dt * 5);
  // 斜俯視，輕微跟隨機器人；在維修區時拉近到控制箱和推車
  workBlend += ((inWork() && !state.powered ? 1 : 0) - workBlend) * (1 - Math.exp(-dt * 2.5));
  wantTarget.set(robot.x * 0.3, 0, -0.4 + robot.z * 0.15);
  workTarget.set((BOX.x + robot.x) / 2 - 0.3, 0.4, BOX.z + 1.1);
  wantTarget.lerp(workTarget, workBlend);
  const dist = view.dist * (1 - 0.45 * workBlend);
  const cp = Math.cos(view.pitch);
  wantPos.set(
    wantTarget.x + Math.sin(view.yaw) * cp * dist,
    wantTarget.y + Math.sin(view.pitch) * dist,
    wantTarget.z + Math.cos(view.yaw) * cp * dist,
  );
  camPos.lerp(wantPos, k);
  camTarget.lerp(wantTarget, k);
  camera.position.copy(camPos);
  camera.lookAt(camTarget);

  // 寬螢幕顯示維修面板時，畫面中心往左移，讓控制箱不被右側面板擋住
  const panel = !$('repair').hidden && innerWidth > 760 ? Math.min(380, innerWidth * 0.4) / 2 : 0;
  viewShift += (panel - viewShift) * k;
  const w = innerWidth, h = innerHeight;
  if (Math.abs(viewShift) > 0.5) camera.setViewOffset(w, h, viewShift, 0, w, h);
  else camera.clearViewOffset();
}

function hover() {
  if (drag || state.done) {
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
  $('tooltip').textContent = `線圈 ${id} · ${G.whereIs(state, id)}`;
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
  const working = inWork() && !state.powered && !state.done;
  const nearExit = G.bridgePassable(state) && near(robot, EXIT, 1.2);
  const o = G.objective(state, { nearBox: working, nearExit });
  setText($('objective'), o.title);
  setText($('hint'), o.hint);
  const status = state.done ? '任務完成' : state.powered ? '平台上線' : '平台離線';
  setText($('status'), status);
  $('status').classList.toggle('ok', state.powered);

  // 維修面板：在維修區才顯示
  $('repair').hidden = !working;
  document.body.classList.toggle('repairing', working);
  setText($('readout'), G.repairHint(state));
  setText($('hand'), state.hand ? `線圈 ${state.hand}` : '空');
  const log = $('log');
  if (log.children.length !== state.log.length) {
    log.replaceChildren(...state.log.map((line) => Object.assign(document.createElement('li'), { textContent: line })));
    log.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }

  // 機器人頭上的動作提示
  const a = currentAction();
  const actEl = $('label-act');
  let actText = '';
  if (action?.phase === 'work') actText = { test: '送電測試中…', activate: '啟動中…' }[action.kind] ?? '';
  else if (a) actText = a.ok ? `E　${a.label}` : a.label;
  else if (nearExit && !state.done) actText = 'E　打開艙門';
  setText(actEl, actText);
  actEl.classList.toggle('muted', !!a && !a.ok && !action);
  placeLabel(actEl, robot.x, 1.75, robot.z, !!actText);
  // 提示會動到的線圈
  const targetId = a?.ok && !action ? (a.kind === 'take' ? state.at[a.spot.id] : null) : null;
  level.setTarget(targetId);

  const explore = !state.done && !working;
  placeLabel($('label-box'), BOX.x, 1.75, BOX.z, explore && !state.powered);
  placeLabel($('label-exit'), EXIT.x, 2.65, EXIT.doorZ, !state.done && state.powered && !nearExit);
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
  updateAction(dt);
  level.robot.position.set(robot.x, 0, robot.z);
  level.robot.rotation.y = robot.heading;

  // 完成演出：艙門滑開、列車經過窗外
  if (doneT >= 0) {
    doneT += dt;
    const open = Math.min(1, doneT / 1.2);
    level.setDoorOpen(open);
    world.train.visible = true;
    // 列車從左邊駛入，減速停在舷窗正後方
    const arrive = Math.min(1, Math.max(0, (doneT - 0.8) / 5));
    world.train.position.x = THREE.MathUtils.lerp(-30, 0.4, 1 - (1 - arrive) ** 3);
    if (doneT > 5 && $('done').hidden) $('done').hidden = false;
  }

  const pose = { x: robot.x, z: robot.z, heading: robot.heading };
  level.update(dt, state, { time, introTilt: introTilt(), pose, inWork: inWork(), ...actionPose() });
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
  const names = ['control-box', 'test-console', 'parts-cart', 'lift-platform', 'robot-y07', 'exit-door'];
  const loaded = await Promise.all(names.map(loadModel));
  assets = Object.fromEntries(names.map((n, i) => [n, loaded[i]]));
  if (import.meta.env.DEV) {
    window.__orbital = { get state() { return state; }, get action() { return action; }, get busy() { return level.busy; }, get level() { return level; }, camera, assets, robot };
  }
  reset();
  $('loading').hidden = true;
  requestAnimationFrame(frame);
}
start();
