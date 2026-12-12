// 連續場景：目前這一關永遠在原點，同一層左右相鄰的房間照站點位置擺在旁邊當佈景，
// 機器人從側門走到隔壁時，交接那一格把下一間換成新的原點（整座站跟著平移，各關程式不用改）。
// 另外管 M 鍵的站體總覽：鏡頭拉遠成剖面，其他房間畫成外殼，點房間就到那一關。
// 配置見 docs/handoff/station-layout.md。
import * as THREE from 'three';
import { setRoomContext, buildRoom } from './room.js';
import { box, mat, setLight } from './models.js';
import {
  ROOMS, DECKS, MODULES, COLS, ROOM_PITCH, DOOR, roomById, worldOffset, sideRooms, doorBetween, pickDoorZ,
} from './station.js';

// 各關的配置（只用 walkable 決定側門開在哪）
const LAYOUTS = import.meta.glob('./levels/*/layout.js', { eager: true });
const layoutOf = (id) => LAYOUTS[`./levels/${id}/layout.js`] ?? null;

const ROOM = { minX: -5.3, maxX: 5.3, minZ: -2.42, maxZ: 2.62, halfWidth: 5.9, backZ: -3.1, wallZ: -2.95 };
const FRONT_Z = 3.05;
const RAILS = [{ x0: -ROOM.halfWidth + 0.05, z0: FRONT_Z, x1: ROOM.halfWidth - 0.05, z1: FRONT_Z }];
const CYAN = new THREE.Color('#62f3eb');
const AMBER = new THREE.Color('#ffb84d');

/** 背景房間（沒有關卡的房間）：機房、服務艙，用 026 的佈景。 */
const DECOR = {
  machine: {
    window: [2.4, 5.4],
    props: [{ x: 4.6, z: 2.3, halfX: 0.4, halfZ: 0.32, h: 0.55 }],
    lamps: [[-4.6, 2.3], [-0.8, 2.3], [3.9, 2.0]],
    place: [['generator', -0.8, 0, -2.14]],
  },
  service: {
    window: [2.8, 5.4],
    props: [{ x: -4.7, z: -2.2, halfX: 0.35, halfZ: 0.3, h: 0.5 }, { x: -4.6, z: 2.3, halfX: 0.4, halfZ: 0.3, h: 0.6 }],
    lamps: [[-4.6, 2.3], [-2.4, 2.3], [1.6, 2.3], [4.1, 2.0]],
    place: [['service-door', -2.4, 0, -2.79], ['charger-kiosk', 1.6, 0, -2.67], ['charge-pad', 1.6, 0.06, -1.3]],
  },
};
export const DECOR_MODELS = ['station-backdrops'];

/** 站在 x = side × DOOR.inside 的那一條上，z 站不站得下（背景房間沒有配置，都站得下）。 */
const freeAt = (id, side) => {
  const L = layoutOf(id);
  return L ? (z) => L.walkable(side * DOOR.inside, z) : () => true;
};
const doorCache = {};
/** 左房間 a、右房間 b 之間側門的 z（站體座標裡兩間共用）。 */
function doorZ(a, b) {
  const key = `${a}|${b}`;
  if (!(key in doorCache)) doorCache[key] = pickDoorZ(freeAt(a, 1), freeAt(b, -1)) ?? 0;
  return doorCache[key];
}

/** 這間房兩側的側門，以及哪一側的牆讓隔壁蓋（鄰房佈景不蓋靠目前房間那一面）。 */
function contextFor(id, { backdrop = false, sharedSide = null } = {}) {
  const sides = sideRooms(id);
  const doors = {}, skip = {};
  for (const s of [-1, 1]) {
    const n = sides[s];
    if (n && doorBetween(id, n)) doors[s] = s < 0 ? doorZ(n, id) : doorZ(id, n);
    if (s === sharedSide) skip[s] = true;
  }
  return { backdrop, doors, skip };
}

export function createStationScene(scene, { levels, assets, loadModels, progress }) {
  let live = []; // 鄰房佈景 { id, holder, ctl? , decor? }
  let token = 0;
  let activeId = null;

  const defOf = (id) => levels.find((l) => l.id === id) ?? null;

  function disposeRoom(r) {
    r.ctl?.dispose();
    scene.remove(r.holder);
  }

  /** 背景房間：外殼加上 026 的佈景。 */
  function buildDecor(id, holder) {
    const d = DECOR[id];
    const room = buildRoom(holder, { room: ROOM, window: d.window, rails: RAILS, props: d.props, lamps: d.lamps });
    const src = assets['station-backdrops']?.root;
    const parts = {};
    for (const [name, x, y, z] of d.place) {
      const node = src?.getObjectByName(name);
      if (!node) continue;
      const m = node.clone(true);
      m.position.set(x, y, z);
      m.rotation.set(0, 0, 0);
      holder.add(m);
      parts[name] = m;
    }
    const lamp = (name) => {
      const n = holder.getObjectByName(name);
      if (n) n.traverse((o) => o.isMesh && (o.material = o.material.clone()));
      return n;
    };
    return { room, parts, rotor: holder.getObjectByName('generator-rotor'), lamps: ['generator-lamp', 'pad-lamp', 'charger-screen', 'service-door-lamp'].map(lamp).filter(Boolean) };
  }

  /** 在原點蓋好再搬到旁邊：各關建場景時記下的位置（getWorldPosition）都是房間本地座標。 */
  function placeAt(holder, id) {
    const a = worldOffset(activeId), b = worldOffset(id);
    holder.position.set(b.x - a.x, b.y - a.y, 0);
  }

  return {
    DOOR,

    /** 目前這一關 create 之前呼叫：側門開口。 */
    prepareActive(id) {
      activeId = id;
      setRoomContext(contextFor(id));
    },

    /** 換關：拆掉舊的鄰房。 */
    clear() {
      token++;
      for (const r of live) disposeRoom(r);
      live = [];
    },

    /** 把左右相鄰的房間蓋成佈景（模型邊載邊蓋，不擋住遊戲）。 */
    async showNeighbors(id) {
      const my = ++token;
      activeId = id;
      const sides = sideRooms(id);
      for (const s of [-1, 1]) {
        const n = sides[s];
        if (!n) continue;
        const def = defOf(n);
        const decor = !roomById(n).level && DECOR[n];
        if (!def && !decor) continue;
        await loadModels(def ? def.models : DECOR_MODELS);
        if (my !== token) return;
        const holder = new THREE.Group();
        scene.add(holder);
        setRoomContext(contextFor(n, { backdrop: true, sharedSide: -s }));
        const r = { id: n, holder };
        try {
          if (def) {
            r.ctl = def.create(holder, assets);
            r.ctl.reset();
            r.ctl.robot.visible = false;
            const st = r.ctl.start;
            r.ctl.update(0, { time: 0, pose: { x: st.x, z: st.z, heading: st.heading }, action: null, current: null, reach: 0, press: 0 });
          } else {
            r.decor = buildDecor(n, holder);
          }
        } catch (err) {
          console.warn(`[站體] 鄰房 ${n} 蓋不起來`, err);
        }
        setRoomContext(null);
        placeAt(holder, n);
        live.push(r);
      }
    },

    /** 從 fromId 走側門到 toId：{ side: 往哪一側（-1 左、1 右）, z: 門的 z }；不是同層相鄰、沒有側門回傳 null。 */
    doorTo(fromId, toId) {
      const sides = sideRooms(fromId);
      const side = sides['1'] === toId ? 1 : sides['-1'] === toId ? -1 : 0;
      if (!side || !doorBetween(fromId, toId)) return null;
      return { side, z: side > 0 ? doorZ(fromId, toId) : doorZ(toId, fromId) };
    },

    /** 每一格：背景房間的小動畫（發電機轉子、燈）。 */
    update(dt, time) {
      const on = progress().includes('1-1'); // 1-1 修好後站上有電
      for (const r of live) {
        if (!r.decor) continue;
        if (r.decor.rotor && on) r.decor.rotor.rotation.x += dt * 1.2;
        for (const l of r.decor.lamps) setLight(l, on ? CYAN : AMBER, on ? 0.9 : 0.4 + 0.2 * Math.sin(time * 2));
      }
    },

    overview: createOverview(scene, { levels, progress, live: () => [activeId, ...live.map((r) => r.id)], activeId: () => activeId }),
  };
}

// ---------- 站體總覽 ----------

/**
 * M 鍵：鏡頭拉遠成整座站的剖面。目前房間和鄰房是真的場景，其他房間畫成外殼（地板、後牆、側牆、燈條），
 * 每間上方一個標籤：關卡編號、名稱、修好打勾；點得到的關卡點了就過去。
 */
function createOverview(scene, { levels, progress, live, activeId }) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const hull = mat('#2a3640', { roughness: 0.7, metalness: 0.3 });
  const floorM = mat('#3a444a', { roughness: 0.8, metalness: 0.2 });
  const wallM = mat('#56646c', { roughness: 0.7, metalness: 0.15 });
  const plannedM = mat('#2a3238', { roughness: 0.9, transparent: true, opacity: 0.55 });
  const lampOn = mat('#ffb54a', { emissive: '#ff9c2a', emissiveIntensity: 0.9 });
  const lampDone = mat('#62f3eb', { emissive: '#62f3eb', emissiveIntensity: 0.7 });
  const lampOff = mat('#2b3338', { roughness: 0.8 });
  let labels = [];
  let isOpen = false;
  let onPick = () => {};

  function shell(r) {
    const g = new THREE.Group();
    const outside = DECKS.find((d) => d.id === r.deck)?.outside;
    const planned = !!r.planned;
    const done = progress().includes(r.id);
    const w = ROOM.halfWidth * 2;
    g.add(box(w, 0.75, 6.2, planned ? plannedM : floorM, 0, -0.375, 0));
    if (!outside) {
      g.add(box(w, 2.88, 0.3, planned ? plannedM : wallM, 0, 1.44, ROOM.backZ));
      for (const s of [-1, 1]) g.add(box(0.2, 1.0, 6.2, planned ? plannedM : wallM, s * (ROOM.halfWidth + 0.1), 0.5, 0));
    } else {
      g.add(box(w, 0.08, 0.08, lampOn, 0, 1.0, FRONT_Z)); // 外壁護欄
    }
    g.add(box(w * 0.6, 0.08, 0.06, planned ? lampOff : done ? lampDone : r.level ? lampOn : lampOff, 0, 2.6, ROOM.backZ + 0.18));
    return g;
  }

  function build() {
    group.clear();
    for (const el of labels) el.el.remove();
    labels = [];
    const have = new Set(live());
    const a = worldOffset(activeId());
    for (const r of ROOMS) {
      const o = worldOffset(r.id);
      const at = new THREE.Vector3(o.x - a.x, o.y - a.y, 0);
      if (!have.has(r.id)) {
        const g = shell(r);
        g.position.copy(at);
        group.add(g);
      }
      const def = levels.find((l) => l.id === r.id);
      const done = progress().includes(r.id);
      const el = document.createElement('span');
      const playable = !!def && !r.planned;
      el.className = `label ov ${r.id === activeId() ? 'current' : done ? 'ok' : r.planned ? 'dim' : ''}${playable ? ' clickable' : ''}`;
      el.textContent = r.level ? `${r.id} ${def?.title ?? r.name ?? ''}${done ? ' ✓' : ''}${r.planned ? '（企劃中）' : ''}` : r.name;
      if (playable) el.onclick = () => onPick(r.id);
      document.getElementById('labels').append(el);
      labels.push({ el, at: at.clone().add(new THREE.Vector3(0, 2.4, ROOM.backZ)) });
    }
    // 各艙段的外殼：底座和兩端的端牆（上層、下層包在裡面，外壁甲板在殼頂上）
    for (const m of MODULES) {
      const x0 = (m.cols[0] - (COLS - 1) / 2) * ROOM_PITCH - a.x - ROOM.halfWidth - 0.4;
      const x1 = (m.cols[1] - (COLS - 1) / 2) * ROOM_PITCH - a.x + ROOM.halfWidth + 0.4;
      group.add(box(x1 - x0, 0.6, 6.4, hull, (x0 + x1) / 2, -0.75 - 0.3 - a.y, 0));
      for (const x of [x0, x1]) group.add(box(0.6, 8.4, 6.4, hull, x, 3.0 - a.y, 0));
    }
  }

  return {
    get isOpen() {
      return isOpen;
    },
    open(pick) {
      onPick = pick;
      build();
      group.visible = true;
      isOpen = true;
      document.body.classList.add('overview');
    },
    close() {
      group.visible = false;
      isOpen = false;
      group.clear();
      for (const l of labels) l.el.remove();
      labels = [];
      document.body.classList.remove('overview');
    },
    /** 鏡頭：整座站的中心和要拉多遠才放得下（aspect：畫面寬高比）。 */
    view(aspect) {
      const a = worldOffset(activeId());
      const target = new THREE.Vector3(-a.x, 4.6 - a.y, 0);
      const halfW = (COLS * ROOM_PITCH) / 2 + 6; // 留邊，房間正面比中心更靠近鏡頭
      const halfH = 9;
      const tanV = Math.tan(THREE.MathUtils.degToRad(42 / 2));
      const dist = Math.max(halfW / (tanV * aspect), halfH / tanV);
      return { target, dist };
    },
    place(placeLabel) {
      for (const l of labels) placeLabel(l.el, l.at.x, l.at.y, l.at.z, true);
    },
  };
}
