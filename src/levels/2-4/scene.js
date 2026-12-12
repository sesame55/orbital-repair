// 關卡 2-4 的可操作設備：電池冷藏櫃、冷凝器（三片散熱片、兩個風扇、檢修面板）、機器人。
// 畫面只讀 state，不改 state；動畫只是把 state 的變化演出來。
import * as THREE from 'three';
import { ownMaterials, setEmissive, setLight } from '../../models.js';
import { createRobot } from '../../robot.js';
import { COOLER, UNIT } from './layout.js';
import { FINS, FANS, TEMP } from './state.js';

const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');
const RED = new THREE.Color('#ff5a3c');
const NODE = { fin1: 'fin-1', fin2: 'fin-2', fin3: 'fin-3', fanA: 'fan-a', fanB: 'fan-b' };
const DUST = { fin1: 'dust-1', fin2: 'dust-2', fin3: 'dust-3' };
const BLADE = { fanA: 'blade-a', fanB: 'blade-b' };
const PANEL_OPEN = -1.9; // 檢修面板往上掀開的角度

export function createLevel(scene, assets) {
  const group = new THREE.Group();
  scene.add(group);
  const world = (node) => node.getWorldPosition(new THREE.Vector3());
  const src = assets['battery-cooler'].root;

  // ---- 電池冷藏櫃（規格 020） ----
  const cooler = src.getObjectByName('cooler-cabinet').clone(true);
  cooler.position.set(COOLER.x, 0, COOLER.z);
  cooler.rotation.set(0, 0, 0);
  group.add(cooler);
  const display = cooler.getObjectByName('cooler-display');
  ownMaterials(display);

  // ---- 冷凝器（規格 020） ----
  const unit = src.getObjectByName('condenser-unit').clone(true);
  unit.position.set(UNIT.x, 0, UNIT.z);
  unit.rotation.set(0, 0, 0);
  group.add(unit);
  unit.updateMatrixWorld(true);
  const node = (n) => unit.getObjectByName(n);
  const panel = node('service-panel');
  const panelRest = panel.rotation.x;
  const parts = {}, dust = {}, blades = {}, rest = {};
  for (const id of [...FINS, ...FANS]) {
    parts[id] = node(NODE[id]);
    rest[id] = parts[id].position.clone();
  }
  for (const f of FINS) {
    ownMaterials(parts[f]);
    dust[f] = node(DUST[f]);
  }
  for (const f of FANS) blades[f] = node(BLADE[f]);
  const partPos = Object.fromEntries(Object.entries(parts).map(([id, n]) => [id, world(n)]));

  // ---- 機器人 ----
  const bot = createRobot(assets);
  group.add(bot.root);

  let panelK = 0;
  const spin = { fanA: 0, fanB: 0 };

  return {
    group,
    robot: bot.root,
    pickables: [],
    targets: [{ object: unit, spots: [...FINS, ...FANS, 'thermal'] }],
    busy: false,
    /** 散熱片、風扇在世界座標的位置（標籤用）。 */
    partPos,
    displayPos: world(display),

    init() {},

    update(dt, state, { time, reach = 0, press = 0, listening = null }) {
      bot.update(dt, { holding: false, reach, press, antennaColor: state.done || state.cooling ? CYAN : AMBER });
      const blink = 0.55 + 0.45 * Math.sin(time * 6);

      // 檢修面板往上掀
      panelK += ((state.open ? 1 : 0) - panelK) * Math.min(1, dt * 5);
      panel.rotation.x = panelRest + PANEL_OPEN * panelK;

      // 散熱片：髒的有灰塵；熱像儀拍過後依溫度發光
      for (const f of FINS) {
        if (dust[f]) dust[f].visible = state.dirty[f];
        const t = state.thermal?.[f];
        // 亮面金屬一發光，泛光就把三片都洗成一樣的米白、也蓋住灰塵層，所以強度壓低、灰塵層不發光
        if (t === undefined) setEmissive(parts[f], '#000000', 0);
        else if (t >= TEMP.hot) setEmissive(parts[f], RED, 0.12 + 0.1 * blink);
        else if (t >= TEMP.warm) setEmissive(parts[f], AMBER, 0.08);
        else setEmissive(parts[f], CYAN, 0.05);
        if (dust[f]) setEmissive(dust[f], '#000000', 0);
      }

      // 風扇：鬆脫的轉得慢、整個抖；聽診時抖得更明顯
      for (const f of FANS) {
        const loose = state.loose[f];
        spin[f] += dt * (loose ? 9 : 22);
        blades[f].rotation.z = spin[f];
        const amp = loose ? (listening === f ? 0.012 : 0.006) : 0;
        parts[f].position.set(
          rest[f].x + amp * Math.sin(time * 41),
          rest[f].y + amp * Math.sin(time * 37 + 1),
          rest[f].z,
        );
      }

      // 冷藏櫃溫度燈：降溫中青、快過熱紅閃、其他琥珀
      const hot = state.cabinet >= 28;
      setLight(display, state.cooling || state.done ? CYAN : hot ? RED : AMBER, hot && !state.cooling ? 0.4 + 0.6 * blink : 0.8);
    },

    dispose() {
      scene.remove(group);
    },
  };
}
