// 關卡 2-2 的可操作設備：輸送帶（皮帶、驅動輪、從動輪、兩支調整螺絲）、貨箱、試運轉控制台、機器人。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { ownMaterials, pickBox, setLight } from '../../models.js';
import { createRobot, ease } from '../../robot.js';
import { BELT, CONSOLE } from './layout.js';
import { tensionOk } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const RED = new THREE.Color('#ff5a3c');
const DIM = new THREE.Color('#3a4a55');

export const RUN_TIME = 3.6; // 一次試運轉演出（秒）
const SPEED = 1.3; // 皮帶正常速度 m/s
const ROLLER_R = 0.08;
const CRATE_X0 = BELT.x0 + 0.45; // 貨箱起點（相對輸送帶原點）
const CRATE_X1 = BELT.x1 - 0.45; // 終點
const SCREW_STEP = 0.015; // 螺絲每圈在畫面上移動多少（誇大一點才看得到）

/** 皮帶表面沒有貼圖時，畫一張橫紋貼圖，捲動它表示皮帶在跑。 */
function stripeTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 8;
  const g = c.getContext('2d');
  g.fillStyle = '#23292d';
  g.fillRect(0, 0, 64, 8);
  g.fillStyle = '#3a4248';
  g.fillRect(0, 0, 10, 8);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * 試運轉第 t 秒的演出：貨箱沿皮帶走了多遠（dx）、往側邊偏多少（dz）、
 * 皮帶表面的速度（belt）、驅動輪的速度（drive）。
 */
function runPose(result, side, t) {
  const full = CRATE_X1 - CRATE_X0;
  if (result === 'ok') {
    const k = Math.min(1, t / (RUN_TIME - 0.3));
    return { dx: full * ease(k), dz: 0, yaw: 0, belt: k < 1 ? SPEED : 0, drive: k < 1 ? SPEED : 0 };
  }
  if (result === 'slip') {
    // 皮帶越跑越慢，驅動輪照轉（空轉打滑）
    const dx = 2.0 * (1 - Math.exp(-t / 1.1));
    const belt = (2.0 / 1.1) * Math.exp(-t / 1.1);
    return { dx, dz: 0, yaw: 0, belt, drive: SPEED * 1.4 };
  }
  if (result === 'overload') {
    // 起步一下就跳停
    const k = Math.min(1, t / 0.5);
    const dx = 0.25 * ease(k);
    return { dx, dz: 0, yaw: 0, belt: k < 1 ? 0.5 : 0, drive: k < 1 ? 0.5 : 0 };
  }
  // drift：一路往一邊偏，碰到側欄卡住，皮帶從底下滑過
  const sign = side === 'B' ? -1 : 1;
  const k = Math.min(1, t / 2.2);
  const dx = 2.8 * ease(k);
  const dz = sign * 0.14 * k * k;
  return { dx, dz, yaw: sign * 0.12 * k, belt: SPEED, drive: SPEED };
}

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);
  const world = (node) => node.getWorldPosition(new THREE.Vector3());

  // ---- 輸送帶（規格 017） ----
  const belt = assets.conveyor.root.clone(true);
  belt.position.set(BELT.x, 0, BELT.z);
  group.add(belt);
  belt.updateMatrixWorld(true);
  const node = (n) => belt.getObjectByName(n);
  const surface = node('belt-surface');
  const drive = node('drive-roller');
  const idler = node('idler-roller');
  const screws = { F: node('adjuster-front'), B: node('adjuster-back') };
  const lamp = node('belt-lamp');
  // 螺絲頭連同固定座、馬達端各一塊看不見的點擊區：從正面點也會走到對的定點
  // （只看輸送帶整台時，正面一律算「皮帶前」）。座標是輸送帶模型自己的座標。
  const pick = {
    F: pickBox(0.5, 0.3, 0.26, BELT.x1 + 0.25, 0.77, BELT.screwZ),
    B: pickBox(0.5, 0.3, 0.26, BELT.x1 + 0.25, 0.77, -BELT.screwZ),
    ruler: pickBox(0.55, 0.6, 1.0, (BELT.frameX0 + BELT.x0) / 2, 0.6, 0),
  };
  belt.add(pick.F, pick.B, pick.ruler);
  ownMaterials(surface);
  ownMaterials(lamp);
  // 皮帶表面：模型有貼圖就捲它，沒有就換一張橫紋貼圖
  const beltMats = [];
  surface.traverse((m) => {
    if (!m.isMesh) return;
    for (const mm of Array.isArray(m.material) ? m.material : [m.material]) {
      if (mm.map) {
        mm.map = mm.map.clone(); // 自己的一份，捲動時不影響模型原本的貼圖
        mm.map.wrapS = THREE.RepeatWrapping;
      } else {
        mm.map = stripeTexture();
        mm.color?.set('#ffffff');
      }
      mm.needsUpdate = true;
      beltMats.push(mm);
    }
  });
  const base = {
    idlerX: idler.position.x,
    idlerRotY: idler.rotation.y,
    F: screws.F.position.x,
    B: screws.B.position.x,
  };
  const labelPos = {
    belt: new THREE.Vector3(BELT.x + 0.6, BELT.top + 0.55, BELT.z + 0.2),
    ruler: new THREE.Vector3(BELT.x + BELT.x0 - 0.35, BELT.top + 0.6, BELT.z),
    // 前後兩支的標籤錯開高度，拉近時才不會疊在一起
    F: world(screws.F).add(new THREE.Vector3(0.25, 0.3, 0.1)),
    B: world(screws.B).add(new THREE.Vector3(0.25, 0.62, -0.1)),
  };

  // ---- 試運轉控制台（沿用 006） ----
  const sw = assets['test-console'].root.clone(true);
  sw.position.set(CONSOLE.x, 0, CONSOLE.z);
  group.add(sw);
  const button = sw.getObjectByName('console-button');
  const buttonBase = button.position.y;
  const consoleLamp = sw.getObjectByName('console-lamp');
  ownMaterials(button);
  ownMaterials(consoleLamp);

  // ---- 貨箱（沿用 016） ----
  const crate = assets['cargo-crates'].root.getObjectByName('cargo-crate').clone(true);
  crate.rotation.set(0, 0, 0);
  group.add(crate);
  // 貨箱原點在後端中心、離底 0.17，沿 +Z 延伸 0.5：放在皮帶正中
  const placeCrate = (dx, dz = 0, yaw = 0) => {
    crate.position.set(BELT.x + CRATE_X0 + dx, BELT.top + 0.17, BELT.z - 0.25 + dz);
    crate.rotation.y = yaw;
  };

  // ---- 機器人 ----
  const bot = createRobot(assets);
  group.add(bot.root);

  let beltOffset = 0;
  let driveAngle = 0, idlerAngle = 0;

  return {
    group,
    robot: bot.root,
    pickables: [],
    targets: [
      { object: pick.F, spots: ['adjF'] },
      { object: pick.B, spots: ['adjB'] },
      { object: pick.ruler, spots: ['ruler'] },
      { object: belt, spots: ['adjF', 'adjB', 'belt', 'ruler'] },
      { object: sw, spots: ['console'] },
    ],
    busy: false,
    labelPos,

    init() {
      placeCrate(0);
      beltOffset = 0;
    },

    /** runT：試運轉開始後幾秒（沒在跑是 -1）。 */
    update(dt, state, { time, pose, reach = 0, press = 0, lift = 0, runT = -1 }) {
      bot.update(dt, { holding: false, reach, press, lift, antennaColor: state.delivered ? CYAN : AMBER });
      const blink = 0.55 + 0.45 * Math.sin(time * 6);
      const r = state.lastRun;

      // 調整螺絲與從動輪：推出的那端往外，兩端不一樣多時從動輪歪一點
      const { F, B } = state.screw;
      screws.F.position.x = base.F + F * SCREW_STEP;
      screws.B.position.x = base.B + B * SCREW_STEP;
      idler.position.x = base.idlerX + ((F + B) / 2) * SCREW_STEP;
      idler.rotation.y = base.idlerRotY + Math.atan2((F - B) * SCREW_STEP, BELT.screwZ * 2);

      // 貨箱與皮帶
      let beltV = 0, driveV = 0;
      if (runT >= 0 && r) {
        const p = runPose(r.result, r.side, runT);
        placeCrate(p.dx, p.dz, p.yaw);
        beltV = p.belt;
        driveV = p.drive;
      } else if (state.delivered) {
        placeCrate(CRATE_X1 - CRATE_X0);
      } else {
        placeCrate(0);
      }
      beltOffset -= (beltV * dt) / ((BELT.x1 - BELT.x0) / 14);
      for (const m of beltMats) if (m.map) m.map.offset.x = beltOffset;
      driveAngle -= (driveV * dt) / ROLLER_R;
      idlerAngle -= (beltV * dt) / ROLLER_R;
      drive.rotation.z = driveAngle;
      idler.rotation.z = idlerAngle;

      // 燈：跑對了亮青；過載、打滑、卡住閃紅；平常琥珀
      const bad = runT >= 0 && r && r.result !== 'ok';
      setLight(lamp, state.delivered ? CYAN : bad ? RED : AMBER, state.delivered ? 1 : bad ? 0.4 + 0.6 * blink : 0.5);

      // 控制台：兩個讀數都量過而且都對，燈亮青
      const ready = state.tension !== null && tensionOk(state.tension) && state.align === 0;
      button.position.y = buttonBase - 0.035 * press;
      setLight(button, state.delivered ? CYAN : AMBER, state.delivered ? 1 : 0.5 + 0.5 * blink);
      setLight(consoleLamp, ready || state.delivered ? CYAN : DIM, ready || state.delivered ? 1 : 0.5);
    },

    dispose() {
      for (const m of beltMats) m.map?.dispose();
      scene.remove(group);
    },
  };
}
