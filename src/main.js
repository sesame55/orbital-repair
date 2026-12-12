// 各關共用的引擎：渲染、鏡頭、輸入、機器人移動、「走到定點→轉身→做動作」的流程、介面。
// 每一關的規則、配置、場景與演出都在 src/levels/<關卡>/，透過關卡控制器接進來（介面見 levels/index.js）。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { loadModel } from './models.js';
import { LEVELS } from './levels/index.js';

const $ = (id) => document.getElementById(id);

// ---------- 渲染器、場景、燈光 ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#040608');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.6;

// 暗色工業風：場景用色暗，但燈光要夠亮，亮度對照設定圖；主光偏暖。
// 環境光壓低一點、牆燈的暖色點光（room.js）加強，讓燈下亮、角落暗，明暗對比接近設定圖。
scene.add(new THREE.HemisphereLight('#9fbccc', '#15110d', 0.7));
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

// ---------- 泛光 ----------
// 只讓會發光的東西（燈箱、光條、狀態燈、導引線）暈開：先用半解析度只畫各材質的自發光
// （其他東西畫成黑色，仍會擋住後面的光），模糊後疊加到正常畫面上。
// 正常畫面照舊直接畫，狀態燈「不經過色調映射」的設定（models.js setLight）不受影響。
// strength：光暈強度；radius：光暈擴散；threshold：自發光亮度低於這個值的不暈開（熄滅的燈）。
const BLOOM = { strength: 0.7, radius: 0.4, threshold: 0.12, scale: 0.5 };
const bloom = (() => {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const pass = new UnrealBloomPass(new THREE.Vector2(1, 1), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
  const black = { [THREE.FrontSide]: new THREE.MeshBasicMaterial({ color: '#000000' }) };
  black[THREE.DoubleSide] = new THREE.MeshBasicMaterial({ color: '#000000', side: THREE.DoubleSide });
  black[THREE.BackSide] = new THREE.MeshBasicMaterial({ color: '#000000', side: THREE.BackSide });
  const glowCache = new WeakMap();
  const glows = (m) => m.emissive && m.emissiveIntensity > 0 && m.emissive.r + m.emissive.g + m.emissive.b > 0;
  /** 只畫自發光的替身材質；發光顏色每格跟著原材質更新（狀態燈會變色、閃爍）。 */
  function glowMaterial(m) {
    let g = glowCache.get(m);
    if (!g) {
      g = new THREE.MeshBasicMaterial({ toneMapped: false });
      glowCache.set(m, g);
    }
    g.color.copy(m.emissive).multiplyScalar(m.emissiveIntensity);
    if (g.map !== (m.emissiveMap ?? null)) {
      g.map = m.emissiveMap ?? null;
      g.needsUpdate = true;
    }
    g.side = m.side;
    g.transparent = m.transparent;
    g.opacity = m.opacity;
    g.alphaTest = m.alphaTest;
    return g;
  }
  const swapped = [];
  const hidden = [];
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({
      map: pass.renderTargetsHorizontal[0].texture,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      depthTest: false, depthWrite: false, toneMapped: false,
    }),
  );
  quad.position.z = -0.5;
  quad.frustumCulled = false;
  const overlay = new THREE.Scene().add(quad);
  const overlayCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  return {
    setSize(w, h) {
      const pr = renderer.getPixelRatio() * BLOOM.scale;
      target.setSize(Math.max(1, Math.round(w * pr)), Math.max(1, Math.round(h * pr)));
      pass.setSize(target.width, target.height);
    },
    /** 先畫泛光來源並模糊，再畫正常畫面，最後把光暈加上去。 */
    render() {
      scene.traverseVisible((o) => {
        if (o.isMesh) {
          swapped.push(o, o.material);
          if (Array.isArray(o.material)) {
            o.material = o.material.map((m) => (glows(m) ? glowMaterial(m) : black[m.side] ?? black[THREE.FrontSide]));
          } else if (glows(o.material)) {
            o.material = glowMaterial(o.material);
          } else if (o.material.transparent) {
            hidden.push(o);
          } else {
            o.material = black[o.material.side] ?? black[THREE.FrontSide];
          }
        } else if (o.isPoints || o.isLine || o.isSprite) {
          hidden.push(o);
        }
      });
      for (const o of hidden) o.visible = false;
      const background = scene.background;
      scene.background = null;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      pass.render(renderer, null, target, 0, false);
      renderer.setRenderTarget(null);
      scene.background = background;
      for (let i = 0; i < swapped.length; i += 2) swapped[i].material = swapped[i + 1];
      for (const o of hidden) o.visible = true;
      swapped.length = hidden.length = 0;

      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      renderer.autoClear = false;
      renderer.render(overlay, overlayCamera);
      renderer.autoClear = true;
    },
  };
})();
// 陰影只在正常畫面那一次更新，泛光來源那次不重算
renderer.shadowMap.autoUpdate = false;

// ---------- 關卡與狀態 ----------
let levelIndex = 0;
let ctl; // 目前關卡的控制器
const robot = { x: 0, z: 0, heading: Math.PI, goal: null };
// 進行中的動作：先走到定點站好（approach），再做動作（work）
let action = null;
let workBlend = 0;
const assets = {};
let loading = false;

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
    interact('e');
    e.preventDefault();
  }
  if (k === 'q') {
    interact('q');
    e.preventDefault();
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

// 拖曳旋轉、滾輪縮放：在預設斜俯視角附近小幅轉動。
const VIEW_START = { yaw: 0.22, pitch: 0.65, dist: 12.6 };
const view = { ...VIEW_START };
const LIMITS = { yaw: [-0.55, 0.95], pitch: [0.4, 1.05], dist: [9, 15] };
let drag = null;
const pointer = new THREE.Vector2(9, 9);
const raycaster = new THREE.Raycaster();
canvas.addEventListener('pointerdown', (e) => {
  if (!ctl || ctl.state.done) return;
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
  if (!ctl || ctl.state.done) return;
  view.dist = THREE.MathUtils.clamp(view.dist * (1 + Math.sign(e.deltaY) * 0.1), ...LIMITS.dist);
  e.preventDefault();
}, { passive: false });
// 雙擊回到預設視角
canvas.addEventListener('dblclick', () => Object.assign(view, VIEW_START));

// ---------- 互動 ----------
/** 目前站的定點上，按 E／Q 會做的事。 */
function currentActions() {
  if (action || ctl.state.done) return {};
  const spot = ctl.nearestSpot(robot);
  if (!spot) return {};
  const out = {};
  for (const key of ['e', 'q']) {
    const a = ctl.actionAt(spot.id, key);
    if (a) out[key] = { ...a, spot, key };
  }
  return out;
}

function interact(key) {
  if (!ctl || ctl.state.done || action) return;
  if (key === 'e' && ctl.exitPrompt(robot)) {
    ctl.exit();
    return;
  }
  const a = currentActions()[key];
  if (!a?.ok) return;
  keys.clear();
  action = { ...a, phase: 'approach', t: 0 };
  robot.goal = { x: a.spot.x, z: a.spot.z };
}

function updateAction(dt) {
  if (!action) return;
  if (action.phase === 'approach') {
    const face = Math.atan2(action.spot.faceX - robot.x, action.spot.faceZ - robot.z);
    const arrived = !robot.goal;
    if (arrived) robot.heading = turnToward(robot.heading, face, dt * 1.5);
    if (arrived && Math.abs(wrapAngle(face - robot.heading)) < 0.03) {
      robot.heading = face;
      const pose = { x: robot.x, z: robot.z, heading: robot.heading };
      Object.assign(action, { phase: 'work', t: 0 }, ctl.begin(action, pose));
    }
    return;
  }
  const before = action.t;
  action.t = Math.min(1, action.t + dt / action.duration);
  if (action.at !== undefined && before < action.at && action.t >= action.at) ctl.apply(action);
  if (action.t >= 1 && !ctl.busy) action = null;
}

/** 動作中的夾臂伸出量與按鈕按下量（0–1）。 */
function actionPose() {
  if (action?.phase !== 'work') return { reach: 0, press: 0 };
  const bump = Math.sin(Math.PI * Math.min(1, action.t));
  return {
    reach: action.button ? 0.6 * bump : bump,
    press: action.button ? Math.min(1, Math.sin(Math.PI * Math.min(1, action.t * 1.6)) * 1.4) : 0,
  };
}

// ---------- 關卡切換 ----------
$('reset').onclick = $('again').onclick = () => reset();
$('next').onclick = () => loadLevel(levelIndex + 1);
$('level').onchange = (e) => loadLevel(Number(e.target.value));

function reset() {
  action = null;
  ctl.reset();
  Object.assign(robot, { ...ctl.start, goal: null });
  $('done').hidden = true;
  keys.clear();
}

async function loadLevel(index) {
  if (loading || !LEVELS[index]) return;
  loading = true;
  $('loading').hidden = false;
  const def = LEVELS[index];
  const missing = def.models.filter((n) => !assets[n]);
  const loaded = await Promise.all(missing.map(loadModel));
  missing.forEach((n, i) => (assets[n] = loaded[i]));
  ctl?.dispose();
  levelIndex = index;
  ctl = def.create(scene, assets);
  // 介面文字
  document.title = `軌道維修日誌 · ${def.id} ${def.title}`;
  $('eyebrow').textContent = def.eyebrow;
  $('repair-title').textContent = def.title;
  $('repair-tip').textContent = def.tip;
  $('done-eyebrow').textContent = def.done.eyebrow;
  $('done-title').textContent = def.done.title;
  $('done-text').textContent = def.done.text;
  $('next').hidden = !LEVELS[index + 1];
  $('level').value = String(index);
  for (const el of [...$('labels').querySelectorAll('[data-level]')]) el.remove();
  $('log').replaceChildren();
  const url = new URL(location.href);
  url.searchParams.set('level', def.id);
  history.replaceState(null, '', url);
  Object.assign(view, VIEW_START);
  reset();
  $('loading').hidden = true;
  loading = false;
}

// ---------- 每一格 ----------
function moveRobot(dt) {
  if (robot.goal) {
    // 自動走到定點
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
  if (action || ctl.state.done) return;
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
  // 拿著東西時，手上的東西也不能穿進牆和設備
  const clear = (x, z, h) => ctl.walkable(x, z) && ctl.carryClear(x, z, h);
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

const camPos = new THREE.Vector3(2.5, 8, 11);
const camTarget = new THREE.Vector3(0, 0, -0.4);
const wantPos = new THREE.Vector3();
const wantTarget = new THREE.Vector3();
const workTarget = new THREE.Vector3();
let viewShift = 0;

function updateCamera(dt) {
  const k = 1 - Math.exp(-dt * 5);
  // 斜俯視，輕微跟隨機器人；在維修區時拉近到維修的設備
  const focus = ctl.focus(robot);
  workBlend += ((focus ? 1 : 0) - workBlend) * (1 - Math.exp(-dt * 2.5));
  wantTarget.set(robot.x * 0.3, 0, -0.4 + robot.z * 0.15);
  if (focus) workTarget.set(focus.x, 0.4, focus.z);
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

  // 寬螢幕顯示維修面板時，畫面中心往左移，讓設備不被右側面板擋住
  const panel = !$('repair').hidden && innerWidth > 760 ? Math.min(380, innerWidth * 0.4) / 2 : 0;
  viewShift += (panel - viewShift) * k;
  const w = innerWidth, h = innerHeight;
  if (Math.abs(viewShift) > 0.5) camera.setViewOffset(w, h, viewShift, 0, w, h);
  else camera.clearViewOffset();
}

function hover() {
  if (drag || ctl.state.done) {
    ctl.hover(null);
    $('tooltip').hidden = true;
    return;
  }
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(ctl.pickables, true)[0];
  const text = ctl.hover(hit?.object ?? null);
  $('tooltip').hidden = !text;
  if (text) setText($('tooltip'), text);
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

function updateUI(acts) {
  const ui = ctl.ui(robot);
  setText($('objective'), ui.objective.title);
  setText($('hint'), ui.objective.hint);
  setText($('status'), ui.status.text);
  $('status').classList.toggle('ok', ui.status.ok);

  // 維修面板：在維修區才顯示
  $('repair').hidden = !ui.panel;
  document.body.classList.toggle('repairing', ui.panel);
  setText($('readout'), ui.readout);
  setText($('hand'), ui.hand);
  const log = $('log');
  if (log.children.length !== ui.log.length) {
    log.replaceChildren(...ui.log.map((line) => Object.assign(document.createElement('li'), { textContent: line })));
    log.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }

  // 機器人頭上的動作提示：E 和 Q 各一行
  const actEl = $('label-act');
  let actText = '';
  let muted = false;
  if (action?.phase === 'work') actText = ctl.workingText(action);
  else if (!action) {
    const lines = ['e', 'q'].filter((k) => acts[k]).map((k) => (acts[k].ok ? `${k.toUpperCase()}　${acts[k].label}` : acts[k].label));
    const exit = ctl.exitPrompt(robot);
    if (exit) lines.unshift(`E　${exit}`);
    actText = lines.join('\n');
    muted = lines.length > 0 && !exit && !Object.values(acts).some((a) => a.ok);
  }
  setText(actEl, actText);
  actEl.classList.toggle('muted', muted);
  placeLabel(actEl, robot.x, 1.75, robot.z, !!actText);

  // 各關的地標標籤
  for (const l of ctl.labels(robot)) {
    let el = $(`label-${l.key}`);
    if (!el) {
      el = Object.assign(document.createElement('span'), { id: `label-${l.key}`, className: `label ${l.cls ?? ''}` });
      el.dataset.level = '1';
      $('labels').append(el);
    }
    setText(el, l.text);
    const cls = `label ${l.cls ?? ''}`;
    if (el.className !== cls) el.className = cls;
    placeLabel(el, ...l.at, l.show);
  }

  if (ctl.finished && $('done').hidden) $('done').hidden = false;
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  bloom.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (ctl && !loading) {
    moveRobot(dt);
    updateAction(dt);
    ctl.robot.position.set(robot.x, 0, robot.z);
    ctl.robot.rotation.y = robot.heading;
    const acts = currentActions();
    const pose = { x: robot.x, z: robot.z, heading: robot.heading };
    ctl.update(dt, { time: now / 1000, pose, action, current: acts.e, ...actionPose() });
    updateCamera(dt);
    hover();
    updateUI(acts);
    bloom.render();
  }
  requestAnimationFrame(frame);
}

// ---------- 啟動 ----------
async function start() {
  resize();
  $('level').replaceChildren(...LEVELS.map((l, i) => new Option(`${l.id} ${l.title}`, String(i))));
  const wanted = new URL(location.href).searchParams.get('level');
  const index = Math.max(0, LEVELS.findIndex((l) => l.id === wanted));
  if (import.meta.env.DEV) {
    window.__orbital = {
      get state() { return ctl.state; },
      get action() { return action; },
      get busy() { return ctl.busy; },
      get level() { return ctl; },
      loadLevel,
      camera, assets, robot,
    };
  }
  await loadLevel(index);
  requestAnimationFrame(frame);
}
start();
