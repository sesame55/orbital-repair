// 各關共用的引擎：渲染、鏡頭、輸入、機器人移動、「走到定點→轉身→做動作」的流程、介面。
// 每一關的規則、配置、場景與演出都在 src/levels/<關卡>/，透過關卡控制器接進來（介面見 levels/index.js）。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { loadModel } from './models.js';
import { findPath } from './pathfind.js';
import { LEVELS } from './levels/index.js';
import { loadProgress, markDone, hatchUp, trekTo, worldOffset } from './station.js';
import { RATING_NAME, loadBest, saveBest, starText, starsFor } from './rating.js';
import { STORY, cuesOf, speakerOf, introSeen, markIntroSeen } from './story.js';
import { createRadio, playIntro, renderFound, renderLine, renderRecords, setSpeaker } from './storyView.js';
import { createStationMap } from './stationMap.js';
import { createStationScene, liftRise } from './stationScene.js';
import { ROOM_MODEL, setRoomStructure } from './room.js';
import { ENV_KIT, setEnvKit } from './envKit.js';
import { quietAsset } from './backdrop.js';

const $ = (id) => document.getElementById(id);

// ---------- 渲染器、場景、燈光 ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.localClippingEnabled = true; // 站體外殼：有門的側牆用裁切平面拼接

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
sun.shadow.normalBias = 0.02; // 和光線接近平行的面（外殼牆的正面切口、殼邊）不會出現陰影斜紋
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
const BLOOM = { strength: 0.4, radius: 0.35, threshold: 0.2, scale: 0.5 };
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
// goal：自動走路時目前要走到的點；path：之後依序要走的點（點設備時由尋路算出）
const robot = { x: 0, z: 0, heading: Math.PI, goal: null, path: [] };
// 進行中的動作：先走到定點站好（approach），再做動作（work）
let action = null;
let workBlend = 0;
const assets = {};
let loading = false;
// 從側門走到隔壁那一關的過場：{ stage: 'out'（走到門口）| 'swap'（換關中）| 'in'（走進新房間）, side, z, index }
let transit = null;

// ---------- 輸入 ----------
const keys = new Set();
const MOVE = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  // 開場卡：E 也可以關掉（空白鍵和 Enter 由按鈕自己處理）
  if (introOpen) {
    if (k === 'e' && !e.repeat) $('intro-go').click();
    return;
  }
  // 站點圖開著時，遊戲不收按鍵（M 或 Esc 關掉）
  if (stationMap.isOpen) {
    if ((k === 'escape' || k === 'm') && !stationMap.busy) stationMap.close();
    return;
  }
  if (station.overview.isOpen) {
    if ((k === 'escape' || k === 'm') && !e.repeat) closeOverview();
    return;
  }
  if (k === 'h' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
    askHint();
    return;
  }
  if (k === 'm' && !e.repeat && !loading && !transit) {
    openOverview();
    return;
  }
  if (transit) return;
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
// 按下後幾乎沒移動就放開算「點擊」：左鍵做 E 的動作、右鍵做 Q（量電）；有拖曳就只是轉視角
let press = null;
canvas.addEventListener('pointerdown', (e) => {
  if (!ctl || ctl.state.done || transit || station.overview.isOpen) return;
  canvas.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY];
  press = { x: e.clientX, y: e.clientY, button: e.button, moved: 0 };
});
canvas.addEventListener('pointermove', (e) => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  $('tooltip').style.left = `${e.clientX}px`;
  $('tooltip').style.top = `${e.clientY}px`;
  if (!drag) return;
  if (press) press.moved += Math.hypot(e.clientX - drag[0], e.clientY - drag[1]);
  view.yaw = THREE.MathUtils.clamp(view.yaw - (e.clientX - drag[0]) * 0.008, ...LIMITS.yaw);
  view.pitch = THREE.MathUtils.clamp(view.pitch + (e.clientY - drag[1]) * 0.006, ...LIMITS.pitch);
  drag = [e.clientX, e.clientY];
});
const endDrag = () => {
  drag = null;
  press = null;
};
canvas.addEventListener('pointerup', (e) => {
  const p = press;
  endDrag();
  if (!p || p.moved > 6 || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) return;
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (p.button === 0) clickAt('e');
  if (p.button === 2) clickAt('q');
});
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerleave', () => pointer.set(9, 9));
canvas.addEventListener('wheel', (e) => {
  if (!ctl || ctl.state.done || transit || station.overview.isOpen) return;
  view.dist = THREE.MathUtils.clamp(view.dist * (1 + Math.sign(e.deltaY) * 0.1), ...LIMITS.dist);
  e.preventDefault();
}, { passive: false });
// 雙擊回到預設視角；兩下裡有一下是點設備或地板（有動作）就不算，免得連點道具時鏡頭突然拉回
let clickActedAt = -1e9;
canvas.addEventListener('dblclick', () => {
  if (performance.now() - clickActedAt > 700) Object.assign(view, VIEW_START);
});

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
  if (!ctl || ctl.state.done || action || transit) return;
  if (key === 'e' && ctl.exitPrompt(robot)) {
    ctl.exit();
    return;
  }
  const a = currentActions()[key];
  if (!a?.ok) return;
  keys.clear();
  action = { ...a, phase: 'approach', t: 0 };
  robot.goal = { x: a.spot.x, z: a.spot.z };
  robot.path = [];
}

// 一下子顯示在機器人頭上的訊息（點了做不到的事時說明原因）
let notice = null;
const say = (text) => (notice = { text, until: performance.now() + 2200 });

/** 滑鼠指到的東西：{ spot, acts: { e, q } } 是設備或零件，{ exit } 是出口，都不是回傳 null。 */
function pointedTarget() {
  const targets = ctl.targets ?? [];
  const exitObj = ctl.exitTarget?.object;
  const objects = [...ctl.pickables, ...targets.map((t) => t.object), ...(exitObj ? [exitObj] : [])];
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(objects, true)[0];
  if (!hit) return null;
  // 零件：點它就是點它所在的定點
  const itemSpot = ctl.itemSpot?.(hit.object);
  if (itemSpot !== undefined) return itemSpot ? spotTarget(ctl.spots.find((s) => s.id === itemSpot)) : null;
  for (let node = hit.object; node; node = node.parent) {
    const t = targets.find((x) => x.object === node);
    if (t) return spotTarget(chooseSpot(t.spots, hit));
    if (node === exitObj) {
      const { x, z } = ctl.exitTarget;
      return ctl.exitPrompt({ x, z }) ? { exit: { x, z }, label: ctl.exitPrompt({ x, z }) } : null;
    }
  }
  return null;
}

function spotTarget(spot) {
  if (!spot) return null;
  const acts = {};
  for (const key of ['e', 'q']) {
    const a = ctl.actionAt(spot.id, key);
    if (a) acts[key] = { ...a, spot, key };
  }
  return { spot, acts };
}

const hitNormal = new THREE.Vector3();
/**
 * 一台設備有好幾個定點時（控制箱左右槽、配電櫃的槽和側面量測點）：
 * 優先挑「站在那裡面對的就是被點到那一面」的定點，再挑面對點離點擊處最近的。
 */
function chooseSpot(ids, hit) {
  const spots = ids.map((id) => ctl.spots.find((s) => s.id === id)).filter(Boolean);
  let pool = spots;
  if (hit.face) {
    hitNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
    if (Math.hypot(hitNormal.x, hitNormal.z) > 0.5) {
      const facing = spots.filter((s) => {
        const dx = s.faceX - s.x, dz = s.faceZ - s.z, d = Math.hypot(dx, dz) || 1;
        return (hitNormal.x * dx + hitNormal.z * dz) / d < -0.3;
      });
      if (facing.length) pool = facing;
    }
  }
  // 幾個定點面向同一點時（如 2-3 的三個接線盒），再比跟站位的距離
  let best = null, bestD = Infinity, bestS = Infinity;
  for (const s of pool) {
    const d = Math.hypot(hit.point.x - s.faceX, hit.point.z - s.faceZ);
    const ds = Math.hypot(hit.point.x - s.x, hit.point.z - s.z);
    if (d < bestD - 1e-6 || (Math.abs(d - bestD) <= 1e-6 && ds < bestS)) [best, bestD, bestS] = [s, d, ds];
  }
  return best;
}

// 還在走路途中（還沒開始動手）可以改點別的地方
const canClick = () => ctl && !ctl.state.done && !loading && !transit && !station.overview.isOpen && (!action || action.phase === 'approach');

/** 左鍵（'e'）／右鍵（'q'）點擊：走到對應的定點再做動作；做不到就說明原因。點地板就走過去。 */
function clickAt(key) {
  if (!canClick()) return;
  const t = pointedTarget();
  if (!t) {
    if (key === 'e') walkToFloor();
    return;
  }
  if (t.exit) {
    if (key === 'e') walkThen({ kind: 'exit', phase: 'approach', t: 0 }, t.exit);
    return;
  }
  runTarget(t, key);
}

/** 點地標標籤（例如量測點讀數）：直接對那個定點做動作。 */
function clickSpot(spotId, key) {
  if (!canClick()) return;
  const t = spotTarget(ctl.spots.find((s) => s.id === spotId));
  if (t) runTarget(t, key);
}

function runTarget(t, key) {
  // 左鍵點只能量電的地方（量測點）就直接量
  const a = t.acts[key] ?? (key === 'e' ? t.acts.q : null);
  if (!a) {
    // 右鍵點到沒有 Q 動作的地方：說明依關卡不同（1-2 是量測點），沒寫的關卡用通用說法
    say(key === 'q' ? LEVELS[levelIndex].qMiss ?? '右鍵（Q）在這裡沒有作用' : '這裡現在沒有要做的事');
    return;
  }
  if (!a.ok) {
    say(a.label);
    return;
  }
  walkThen({ ...a, phase: 'approach', t: 0 }, a.spot);
}

const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const floorHit = new THREE.Vector3();
/** 點地板：走到點到的位置（站不下就找旁邊 0.5 m 內站得下的地方）。 */
function walkToFloor() {
  raycaster.setFromCamera(pointer, camera);
  if (!raycaster.ray.intersectPlane(floorPlane, floorHit)) return;
  let to = null;
  for (let r = 0; r <= 0.5 && !to; r += 0.05) {
    for (let k = 0; k < (r ? 16 : 1); k++) {
      const x = floorHit.x + r * Math.cos((k * Math.PI) / 8), z = floorHit.z + r * Math.sin((k * Math.PI) / 8);
      if (ctl.walkable(x, z)) {
        to = { x, z };
        break;
      }
    }
  }
  if (!to) {
    say('走不到那裡');
    return;
  }
  walkThen({ kind: 'move', phase: 'approach', t: 0 }, to);
}

function walkThen(act, to) {
  const path = findPath(robot, to, ctl.walkable, ctl.carryClear);
  if (!path) {
    say('走不到那裡');
    return;
  }
  clickActedAt = performance.now();
  keys.clear();
  action = act;
  robot.goal = path.shift();
  robot.path = path;
}

function updateAction(dt) {
  if (!action) return;
  if (action.phase === 'approach' && (action.kind === 'exit' || action.kind === 'move')) {
    if (!robot.goal) {
      const exit = action.kind === 'exit';
      action = null;
      if (exit && ctl.exitPrompt(robot)) ctl.exit();
    }
    return;
  }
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
$('next').onclick = () => travelTo(levelIndex + 1);
$('ask-hint').onclick = () => {
  askHint();
  $('ask-hint').blur(); // 不然之後按空白鍵（互動）會再按到提示
};
$('map').onclick = () => (station.overview.isOpen ? closeOverview() : openOverview());
$('plan-map').onclick = () => {
  closeOverview();
  openStationMap();
};

/** 玩家要提示（H 或面板上的按鈕）。只有提示分段的關卡有。 */
function askHint() {
  if (!ctl?.askHint || loading || transit || ctl.state.done) return;
  ctl.askHint();
}

/** 過關卡片上的評等：星等、明細、最佳紀錄。沒有評等的關卡不顯示。 */
function showRating(id) {
  const result = ctl.report?.();
  $('done-rating').hidden = !result;
  if (!result) return;
  const before = best[id];
  const saved = saveBest(store, best, id, result.penalty);
  best = saved.best;
  const stars = starsFor(result.penalty);
  $('done-stars').textContent = starText(stars);
  $('done-stars').setAttribute('aria-label', `${stars} 顆星，滿分 3 顆`);
  $('done-grade').textContent = RATING_NAME[stars];
  $('done-rows').replaceChildren(...result.rows.map((r) => Object.assign(document.createElement('li'), { textContent: r.text, className: r.ok ? 'ok' : 'bad' })));
  $('done-best').textContent = !before ? '第一次紀錄' : saved.improved ? `新紀錄！之前最好 ${starText(before.stars)}` : `最佳紀錄 ${starText(before.stars)}`;
}

// ---------- 站點圖與過關進度 ----------
const store = (() => {
  try {
    return localStorage;
  } catch {
    return null;
  }
})();
let progress = loadProgress(store);
let best = loadBest(store); // 有評等的關卡：最佳紀錄
const stationMap = createStationMap(LEVELS, {
  onPick(id) {
    stationMap.close();
    const i = LEVELS.findIndex((l) => l.id === id);
    if (i !== levelIndex) loadLevel(i);
  },
});

// ---------- 主線故事：開場、對講機、過關後引出下一關 ----------
const radio = createRadio();
let introOpen = false;
let cued = 0; // 這一輪說過幾句修到一半的話

/** 進關時的對講機；第一次進 1-1 先播開場。 */
async function openStory(id, index) {
  if (index === 0 && !introSeen(store)) {
    introOpen = true;
    document.body.classList.add('intro');
    keys.clear();
    await playIntro();
    introOpen = false;
    document.body.classList.remove('intro');
    markIntroSeen(store);
  }
  if (STORY[id] && LEVELS[levelIndex].id === id && !ctl.state.done) radio.say(STORY[id].call, speakerOf(id));
}

function updateStory(dt) {
  const id = LEVELS[levelIndex].id;
  const cues = cuesOf(id);
  // 後面的條件先成立就直接說後面那句，前面的不補
  const at = cues.findLastIndex((c) => c.when(ctl.state));
  if (at >= cued) {
    cued = at + 1;
    radio.say(cues[at].text, speakerOf(id));
  }
  // 過關卡片上有自己的話，總覽開著時也先收起來
  if (!$('done').hidden || station.overview.isOpen) radio.clear();
  radio.update(dt);
}

/** 過關卡片：對講機的話、找到的調度紀錄、首班車線路圖。沒寫故事的關卡不顯示。 */
function showStory(id, first) {
  const story = STORY[id];
  $('done-story').hidden = !story;
  if (!story) return;
  setSpeaker($('done-quote'), speakerOf(id, 'after'));
  $('done-call').textContent = story.after;
  renderFound($('done-record'), story.record);
  renderLine($('done-line'), progress, { from: first ? progress.filter((p) => p !== id) : null });
}

function openStationMap() {
  keys.clear();
  stationMap.open({ current: LEVELS[levelIndex]?.id, done: progress });
}

// ---------- 連續場景：鄰房佈景、側門過場、站體總覽 ----------
const station = createStationScene(scene, {
  levels: LEVELS,
  assets,
  loadModels: (names) => loadModelNames(names),
  progress: () => progress,
});

function openOverview() {
  if (!ctl || loading || transit) return;
  keys.clear();
  action = action?.phase === 'work' ? action : null;
  robot.goal = action ? robot.goal : null;
  robot.path = action ? robot.path : [];
  $('tooltip').hidden = true;
  $('overview-bar').hidden = false;
  renderLine($('overview-line'), progress);
  renderRecords($('overview-records'), progress);
  $('overview-story').hidden = false;
  station.overview.open((id) => {
    closeOverview();
    const i = LEVELS.findIndex((l) => l.id === id);
    if (i !== levelIndex) loadLevel(i);
  });
}

function closeOverview() {
  station.overview.close();
  $('overview-bar').hidden = true;
  $('overview-story').hidden = true;
}

/**
 * 過關後走到隔壁那一關：機器人走出側門，跨過門檻那一格把下一間換成新的原點
 * （機器人和鏡頭一起平移一間房的距離，畫面不跳），再走進新房間站到起點。
 */
function walkThrough(index, door) {
  const { side, z } = door;
  const inside = { x: side * station.DOOR.inside, z };
  const path = findPath(robot, inside, ctl.walkable, () => true);
  if (!path) return false;
  $('done').hidden = true;
  keys.clear();
  action = null;
  transit = { stage: 'out', side, z, index };
  robot.goal = path.shift();
  robot.path = [...path, { x: side * station.DOOR.x, z }];
  loadModels(LEVELS[index]); // 先載（通常鄰房已經載過）
  return true;
}

async function updateTransit(dt) {
  if (!transit || robot.goal || robot.path.length) return;
  if (transit.stage === 'trek') {
    // 走到艙口的升降台上：轉向下面那一關的起點那一側（−X），台子開始降
    const face = -Math.PI / 2;
    robot.heading = turnToward(robot.heading, face, dt * 1.5);
    if (Math.abs(wrapAngle(face - robot.heading)) > 0.03) return;
    robot.heading = face;
    transit.stage = 'sink';
    station.showAbove(transit.to);
    return;
  }
  if (transit.stage === 'sink') {
    transit.t = Math.min(1, transit.t + dt / HATCH_LIFT_TIME);
    transit.y = transit.rise * THREE.MathUtils.smootherstep(transit.t, 0, 1);
    station.sinkHatch(transit.y);
    station.fadeAbove(THREE.MathUtils.smoothstep(transit.y / transit.rise, 0.15, 0.75));
    if (transit.t < 1) return;
    // 降到底：換成下面那一關當原點（機器人在艙口正下方），鏡頭往上、往回平移，再走到起點
    transit.stage = 'swap';
    const { index, rise, dx } = transit;
    await loadLevel(index, { arrive: { lift: { x: robot.x - dx, z: robot.z, heading: robot.heading, rise, dx } } });
    const path = findPath(robot, ctl.start, ctl.walkable, () => true) ?? [];
    robot.goal = path.shift() ?? null;
    robot.path = path;
    transit = { stage: 'in' };
    return;
  }
  if (transit.stage === 'hatch') {
    // 開上升降台了：轉向出口（上面那間的護欄開口在 +X），台子開始升
    const face = Math.PI / 2;
    robot.heading = turnToward(robot.heading, face, dt * 1.5);
    if (Math.abs(wrapAngle(face - robot.heading)) > 0.03) return;
    robot.heading = face;
    transit.stage = 'rise';
    station.showAbove(transit.to);
    return;
  }
  if (transit.stage === 'rise') {
    transit.t = Math.min(1, transit.t + dt / HATCH_LIFT_TIME);
    transit.y = transit.rise * THREE.MathUtils.smootherstep(transit.t, 0, 1);
    station.setHatchLift(transit.y, transit.rise);
    station.fadeAbove(THREE.MathUtils.smoothstep(transit.y / transit.rise, 0.15, 0.75));
    if (transit.t < 1) return;
    // 升到頂：換成上面那一關當原點，機器人站在艙口同一個位置，鏡頭往下平移一層
    transit.stage = 'swap';
    const { index, rise } = transit;
    await loadLevel(index, { arrive: { lift: { x: robot.x, z: robot.z, heading: robot.heading, rise } } });
    station.openHatch();
    // 從護欄的開口（+X）開下台子，再走到起點；走開後台子降回井裡、艙口蓋關上
    const out = { x: robot.x + 1.3, z: robot.z };
    robot.goal = out;
    robot.path = findPath(out, ctl.start, ctl.walkable, () => true) ?? [];
    transit = { stage: 'in', hatch: true };
    return;
  }
  if (transit.stage === 'out') {
    transit.stage = 'swap';
    const { side, z, index } = transit;
    await loadLevel(index, { arrive: { side, z } });
    // 從門口走進來，再走到這一關的起點
    const entry = { x: -side * station.DOOR.inside, z };
    const path = findPath(entry, ctl.start, ctl.walkable, () => true) ?? [];
    robot.goal = entry;
    robot.path = path;
    transit.stage = 'in';
    return;
  }
  if (transit.stage === 'in') transit = null;
}

/**
 * 換層：升降平台已經載著機器人到上一層的高度（1-3 完成演出）。換成上一層那一關當原點，
 * 機器人留在平台上的同一個位置，鏡頭往下平移一層，再從平台走到起點。
 */
async function liftThrough(index, rise) {
  $('done').hidden = true;
  keys.clear();
  action = null;
  transit = { stage: 'swap' };
  const { x, z, heading } = robot;
  await loadLevel(index, { arrive: { lift: { x, z, heading, rise } } });
  const path = findPath(robot, ctl.start, ctl.walkable, () => true) ?? [];
  robot.goal = path.shift() ?? null;
  robot.path = path;
  transit = { stage: 'in' };
}

/**
 * 換層：開上艙口升降台（艙口正下方），台子把機器人送上去，上面那間跟著淡入；到頂換成上面那一關（同 liftThrough）。
 */
const HATCH_LIFT_TIME = 4.5; // 秒
function hatchLiftThrough(index, up) {
  const path = findPath(robot, up.at, ctl.walkable, () => true);
  if (!path) return false;
  $('done').hidden = true;
  keys.clear();
  action = null;
  transit = { stage: 'hatch', index, to: LEVELS[index].id, rise: up.rise, t: 0, y: 0 };
  robot.goal = path.shift() ?? null;
  robot.path = path;
  loadModels(LEVELS[index]);
  return true;
}
/**
 * 走過幾間背景房間再從艙口下去（3-4 → 步橋 → 轉軌站艙頂 → 艙口 → 4-1）：目前這一關一直是原點，
 * 機器人沿外壁甲板走過去、鏡頭全程跟著；到艙口開上升降台降一層，到底再換成下面那一關。
 */
function trekThrough(index, trek) {
  const fromId = LEVELS[levelIndex].id;
  const door = station.doorTo(fromId, trek.rooms[0]);
  if (!door) return false;
  const s = door.side;
  const a = worldOffset(fromId), hr = worldOffset(trek.hatch.room), first = worldOffset(trek.rooms[0]);
  const hx = hr.x - a.x + trek.hatch.at.x, hz = trek.hatch.at.z;
  const path = findPath(robot, { x: s * station.DOOR.inside, z: door.z }, ctl.walkable, () => true);
  if (!path) return false;
  const lane = station.BRIDGE.lane; // 步橋走道中線
  const route = [
    ...path,
    { x: first.x - a.x - s * 3, z: lane },
    { x: hx - s * 2.2, z: lane },
    { x: hx - s * 1.3, z: hz }, // 從艙口護欄的開口那一側進去
    { x: hx, z: hz },
  ];
  $('done').hidden = true;
  keys.clear();
  action = null;
  transit = { stage: 'trek', follow: true, index, to: LEVELS[index].id, rise: trek.hatch.rise, dx: hx - trek.hatch.at.x, t: 0, y: 0 };
  robot.goal = route.shift();
  robot.path = route;
  station.showRoute(trek.rooms);
  loadModels(LEVELS[index]);
  return true;
}

/** 搭艙口升降台時機器人離地板多高。 */
const climbY = () => transit?.y ?? 0;

/** 過關後按「下一關」：站點圖上沿路線走到下一間，再載入。 */
async function travelTo(index) {
  if (loading || transit || !LEVELS[index]) return;
  // 同一層隔壁、有側門：直接走過去
  const door = station.doorTo(LEVELS[levelIndex].id, LEVELS[index].id);
  if (door && walkThrough(index, door)) return;
  // 搭艙口升降台上到上一層
  const up = hatchUp(LEVELS[levelIndex].id, LEVELS[index].id);
  if (up && hatchLiftThrough(index, up)) return;
  // 沿外壁走過背景房間、再從艙口下去
  const trek = trekTo(LEVELS[levelIndex].id, LEVELS[index].id);
  if (trek && trekThrough(index, trek)) return;
  // 搭升降平台上到上一層：平台已經升到頂就直接換層
  const rise = liftRise(LEVELS[levelIndex].id, LEVELS[index].id);
  if (rise && ctl.rising >= 1) {
    liftThrough(index, rise);
    return;
  }
  $('done').hidden = true;
  keys.clear();
  await Promise.all([stationMap.travel(LEVELS[levelIndex].id, LEVELS[index].id, progress), loadModels(LEVELS[index])]);
  await loadLevel(index);
  stationMap.close();
}

function refreshLevelOptions() {
  for (const [i, opt] of [...$('level').options].entries()) {
    const l = LEVELS[i];
    opt.textContent = `${progress.includes(l.id) ? '✓ ' : ''}${l.id} ${l.title}${best[l.id] ? ` ${starText(best[l.id].stars)}` : ''}`;
  }
}
$('level').onchange = (e) => loadLevel(Number(e.target.value));

function reset() {
  action = null;
  ctl.reset();
  Object.assign(robot, { ...ctl.start, goal: null, path: [] });
  notice = null;
  $('done').hidden = true;
  keys.clear();
  radio.clear();
  cued = 0;
}

/** arrive：從側門走進來（{ side, z }）——機器人放在門口，鏡頭跟著平移，不重設視角。 */
async function loadLevel(index, { arrive = null } = {}) {
  if (loading || !LEVELS[index]) return;
  loading = true;
  if (!arrive) $('loading').hidden = false;
  const def = LEVELS[index];
  await loadModels(def);
  station.clear();
  ctl?.dispose();
  levelIndex = index;
  station.prepareActive(def.id);
  ctl = def.create(scene, assets);
  // 介面文字
  document.title = `軌道維修日誌 · ${def.id} ${def.title}`;
  $('eyebrow').textContent = def.eyebrow;
  $('repair-title').textContent = def.title;
  $('repair-tip').textContent = def.tip;
  // 底部按鍵說明：Q 在各關用的工具不同（1-1 沒有）
  $('keys').textContent = ['WASD／方向鍵 或 點地板 移動', 'E／左鍵點設備 互動', ...(def.qTool ? [`Q／右鍵 ${def.qTool}`] : []), ...(def.hints ? ['H 提示'] : []), '拖曳旋轉', '滾輪縮放'].join(' · ');
  $('done-eyebrow').textContent = def.done.eyebrow;
  $('done-title').textContent = def.done.title;
  $('done-text').textContent = def.done.text;
  $('next').hidden = !LEVELS[index + 1];
  $('next').textContent = STORY[def.id]?.next ?? '下一關';
  $('level').value = String(index);
  for (const el of [...$('labels').querySelectorAll('[data-level]')]) el.remove();
  $('log').replaceChildren();
  const url = new URL(location.href);
  url.searchParams.set('level', def.id);
  history.replaceState(null, '', url);
  if (!arrive) Object.assign(view, VIEW_START);
  reset();
  if (arrive?.lift) {
    // 換層：新房間在原點，機器人站在升上來的平台同一個位置；鏡頭往下平移一層
    const { x, z, heading, rise, dx = 0 } = arrive.lift;
    Object.assign(robot, { x, z, heading });
    camPos.y -= rise;
    camTarget.y -= rise;
    camPos.x -= dx; // 走過幾間才到的：鏡頭往回平移同樣的距離
    camTarget.x -= dx;
  } else if (arrive) {
    // 新房間在原點：機器人在進來的那扇門口，鏡頭往回平移一間（之後再平滑跟上）
    Object.assign(robot, { x: -arrive.side * station.DOOR.x, z: arrive.z, heading: (arrive.side * Math.PI) / 2 });
    camPos.x -= arrive.side * station.DOOR.x * 2;
    camTarget.x -= arrive.side * station.DOOR.x * 2;
  }
  station.showNeighbors(def.id);
  $('loading').hidden = true;
  loading = false;
  openStory(def.id, index);
}

/** 先把這一關的模型載好（已經載過的跳過）；過關走路線動畫時可以同時載。 */
async function loadModels(def) {
  await loadModelNames(def.models);
}

const pendingModels = {};
async function loadModelNames(names) {
  // 每間房都要房間結構（030）和環境套件（010）；同一個模型同時被要兩次（鄰房和下一關）時只載一次
  const all = [...new Set([...names, ROOM_MODEL, ENV_KIT])];
  await Promise.all(all.filter((n) => !assets[n]).map((n) => (pendingModels[n] ??= loadModel(n).then((m) => (assets[n] = quietAsset(n, m))))));
  setRoomStructure(assets[ROOM_MODEL]);
  setEnvKit(assets[ENV_KIT]);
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
      robot.goal = robot.path.shift() ?? null;
    }
    return;
  }
  if (action || ctl.state.done || transit || introOpen || station.overview.isOpen) return;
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
let workZoom = 0.45; // 維修區拉近多少（關卡可以在 focus 指定，平滑過渡）

function updateCamera(dt) {
  if (station.overview.isOpen) {
    // 站體總覽：正面稍微俯視，整座站放得進畫面
    const { target, dist } = station.overview.view(innerWidth / innerHeight);
    const kk = 1 - Math.exp(-dt * 4);
    camTarget.lerp(target, kk);
    camPos.lerp(wantPos.set(target.x, target.y + Math.sin(0.3) * dist, target.z + Math.cos(0.3) * dist), kk);
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
    camera.clearViewOffset();
    return;
  }
  const k = 1 - Math.exp(-dt * 5);
  // 斜俯視，輕微跟隨機器人；在維修區時拉近到維修的設備。
  // 自動走路時看的是目的地：路上經過別的維修區不拉近，走向設備時一出發就平順地拉近
  const dest = robot.goal && !transit ? robot.path.at(-1) ?? robot.goal : robot;
  const focus = transit ? null : ctl.focus(dest); // 往下一關走時一律跟著機器人
  workBlend += ((focus ? 1 : 0) - workBlend) * (1 - Math.exp(-dt * 2.5));
  // 機器人被平台載著上升時（1-3 完成演出），鏡頭跟著整層往上（換層後往下平移同樣的高度，畫面不跳）
  // 走過幾間背景房間時（transit.follow）鏡頭完全跟著機器人
  wantTarget.set(transit?.follow ? robot.x : robot.x * 0.3, (ctl.robotY?.(robot) ?? 0) + climbY(), -0.4 + robot.z * 0.15);
  if (focus) workTarget.set(focus.x, focus.y ?? 0.4, focus.z);
  workZoom += ((focus?.zoom ?? 0.45) - workZoom) * (1 - Math.exp(-dt * 2.5));
  wantTarget.lerp(workTarget, workBlend);
  const dist = view.dist * (1 - workZoom * workBlend);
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

let pointedCache = null, pointedAt = 0, hoverAction = null;
const lastPointer = new THREE.Vector2(9, 9);
function hover() {
  if (drag || ctl.state.done || transit || station.overview.isOpen) {
    ctl.hover(null);
    $('tooltip').hidden = true;
    return;
  }
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(ctl.pickables, true)[0];
  const lines = [];
  const text = ctl.hover(hit?.object ?? null);
  if (text) lines.push(text);
  // 點了會做什麼：左鍵、右鍵各一行（設備模型面數多，滑鼠沒動時最多每 0.2 秒重算一次）
  const now = performance.now();
  if (!pointer.equals(lastPointer) || now - pointedAt > 200 || hoverAction !== action) {
    pointedCache = action ? null : pointedTarget();
    lastPointer.copy(pointer);
    pointedAt = now;
    hoverAction = action;
  }
  const t = pointedCache;
  let clickable = false;
  if (t?.exit) {
    lines.push(`左鍵　${t.label}`);
    clickable = true;
  } else if (t) {
    const left = t.acts.e ?? t.acts.q;
    for (const [btn, a] of [['左鍵', left], ['右鍵', t.acts.q]]) {
      if (!a) continue;
      lines.push(a.ok ? `${btn}　${a.label}` : a.label);
      clickable ||= a.ok;
    }
  }
  const tip = [...new Set(lines)].join('\n');
  $('tooltip').hidden = !tip;
  if (tip) setText($('tooltip'), tip);
  canvas.style.cursor = clickable ? 'pointer' : '';
}

const setText = (el, text) => el.textContent !== text && (el.textContent = text);
const project = new THREE.Vector3();

/** 滑鼠提示框蓋到的標籤變淡，兩個疊在一起時才讀得出提示框的字。 */
function fadeUnderTooltip() {
  const tip = $('tooltip');
  const r = tip.hidden ? null : tip.getBoundingClientRect();
  for (const el of $('labels').children) {
    let under = false;
    if (r && !el.hidden) {
      const b = el.getBoundingClientRect();
      under = b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom;
    }
    el.classList.toggle('under-tip', under);
  }
}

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
  $('hint-box').hidden = !ui.hint;
  if (ui.hint) {
    setText($('hint-text'), ui.hint.text);
    $('ask-hint').hidden = !ui.hint.button;
    setText($('ask-hint-label'), ui.hint.button);
    setText($('ask-hint-note'), ui.hint.note);
  }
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
  else if (action?.phase === 'approach' && action.kind !== 'move' && (robot.goal || robot.path.length)) {
    actText = `→ ${action.kind === 'exit' ? ctl.exitPrompt(ctl.exitTarget) ?? '' : action.label}`;
  } else if (notice && performance.now() < notice.until && !action) {
    actText = notice.text;
    muted = true;
  } else if (!action) {
    // E、Q 都做不到而且原因一樣時（例如手上拿著東西），只顯示一次
    const lines = [...new Set(['e', 'q'].filter((k) => acts[k]).map((k) => (acts[k].ok ? `${k.toUpperCase()}　${acts[k].label}` : acts[k].label)))];
    const exit = ctl.exitPrompt(robot);
    if (exit) lines.unshift(`E　${exit}`);
    actText = lines.join('\n');
    muted = lines.length > 0 && !exit && !Object.values(acts).some((a) => a.ok);
  }
  setText(actEl, actText);
  actEl.classList.toggle('muted', muted);
  placeLabel(actEl, robot.x, 1.75, robot.z, !!actText && !transit && !station.overview.isOpen);

  // 各關的地標標籤
  for (const l of ctl.labels(robot)) {
    let el = $(`label-${l.key}`);
    if (!el) {
      el = Object.assign(document.createElement('span'), { id: `label-${l.key}`, className: `label ${l.cls ?? ''}` });
      el.dataset.level = '1';
      el.onclick = () => el.dataset.spot && clickSpot(el.dataset.spot, el.dataset.key);
      // 標籤上的動作都是 Q（量測、聽診、熱像），右鍵點標籤也要能用
      el.oncontextmenu = (ev) => {
        ev.preventDefault();
        if (el.dataset.spot) clickSpot(el.dataset.spot, el.dataset.key);
      };
      $('labels').append(el);
    }
    setText(el, l.text);
    if (l.click) Object.assign(el.dataset, l.click);
    const cls = `label ${l.cls ?? ''}${l.click ? ' clickable' : ''}`;
    if (el.className !== cls) el.className = cls;
    placeLabel(el, ...l.at, l.show);
  }
  if (station.overview.isOpen) station.overview.place(placeLabel);
  fadeUnderTooltip();

  if (ctl.finished && $('done').hidden && !stationMap.isOpen && !transit) {
    $('done').hidden = false;
    const id = LEVELS[levelIndex].id;
    const first = !progress.includes(id);
    if (first) progress = markDone(store, id);
    showStory(id, first);
    showRating(id);
    refreshLevelOptions();
  }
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
    updateTransit(dt);
    station.update(dt, now / 1000, robot, transit, ctl);
    // 換層：平台載著機器人上升時，上一層那一關跟著淡入
    if (ctl.rising != null && LEVELS[levelIndex + 1]) {
      const next = LEVELS[levelIndex + 1].id;
      if (liftRise(LEVELS[levelIndex].id, next)) {
        station.showAbove(next);
        station.fadeAbove(THREE.MathUtils.smoothstep(ctl.rising, 0.15, 0.75));
      }
    }
    ctl.robot.position.set(robot.x, (ctl.robotY?.(robot) ?? 0) + climbY(), robot.z);
    ctl.robot.rotation.y = robot.heading;
    const acts = currentActions();
    const pose = { x: robot.x, z: robot.z, heading: robot.heading };
    // 開場卡開著時，關卡的開場演出先等著
    ctl.update(introOpen ? 0 : dt, { time: now / 1000, pose, action, current: acts.e, ...actionPose() });
    updateCamera(dt);
    hover();
    updateUI(acts);
    updateStory(dt);
    bloom.render();
  }
  requestAnimationFrame(frame);
}

// ---------- 啟動 ----------
async function start() {
  resize();
  $('level').replaceChildren(...LEVELS.map((l, i) => new Option(`${l.id} ${l.title}`, String(i))));
  refreshLevelOptions();
  const wanted = new URL(location.href).searchParams.get('level');
  const index = Math.max(0, LEVELS.findIndex((l) => l.id === wanted));
  if (import.meta.env.DEV) {
    window.__orbital = {
      get state() { return ctl.state; },
      get action() { return action; },
      get transit() { return transit; },
      get busy() { return ctl.busy; },
      get level() { return ctl; },
      loadLevel,
      camera, assets, robot, station, scene,
    };
  }
  await loadLevel(index);
  requestAnimationFrame(frame);
}
start();
