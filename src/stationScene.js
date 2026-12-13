// 連續場景：目前這一關永遠在原點，同一層左右相鄰的房間照站點位置擺在旁邊當佈景，
// 機器人從側門走到隔壁時，交接那一格把下一間換成新的原點（整座站跟著平移，各關程式不用改）。
// 另外管 M 鍵的站體總覽：鏡頭拉遠成剖面，其他房間畫成外殼，點房間就到那一關。
// 配置見 docs/handoff/station-layout.md。
import * as THREE from 'three';
import { setRoomContext, buildRoom } from './room.js';
import { box, mat, setLight } from './models.js';
import {
  ROOMS, DECKS, MODULES, COLS, ROOM_PITCH, DECK_HEIGHT, DOOR, LINKS, roomById, moduleOf, worldOffset, sideRooms, doorBetween, pickDoorZ,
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

// ---------- 站體外殼（023） ----------
// 共用側牆、有門的側牆、站體兩端、正面殼邊。外殼模型載好前，房間用程式畫的低側牆。
const SHELL = 'station-shell';
const SHELL_DEPTH = 3.1; // 牆從 z −3.1 到 +3.1
const SHELL_DOOR = { at: 0.9, span: 1.05, slide: 0.8 }; // 模型裡門洞中心、門洞加門框的半寬、門板滑開距離
const Z_UP = new THREE.Vector3(0, 0, 1);
const Z_DOWN = new THREE.Vector3(0, 0, -1);
// 站體端殼包住上下兩層，每間只畫自己這一層：地板下的殼邊到樓板頂（y0 是這間地板在場景裡的高度）。
// 換層時上一層的房間從樓板頂開始畫，不和下一層那段重疊。
const deckClip = (y0, above = false) => [
  new THREE.Plane(new THREE.Vector3(0, 1, 0), -(y0 - (above ? 0.05 : 0.75))),
  new THREE.Plane(new THREE.Vector3(0, -1, 0), y0 + 3.95),
];
/** 從 a 搭升降平台到 b，b 在上面幾公尺（不是升降平台回傳 0）。 */
export function liftRise(a, b) {
  if (!LINKS.some((l) => l.kind === 'lift' && l.from === a && l.to === b)) return 0;
  const ya = worldOffset(a)?.y ?? 0, yb = worldOffset(b)?.y ?? 0;
  return yb - ya;
}

/**
 * 只畫 z0 到 z1 那一段（裁切平面在世界座標；房間只會沿 X、Y 平移，所以 Z 的平面不用跟著動）。
 * 材質複製一份，門燈改色時不影響別的牆。
 */
function clipZ(node, z0, z1) {
  const planes = [new THREE.Plane(Z_UP, -z0), new THREE.Plane(Z_DOWN, z1)];
  const clip = (m) => {
    const c = m.clone();
    c.clippingPlanes = planes;
    c.clipShadows = true;
    return c;
  };
  node.traverse((o) => {
    if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(clip) : clip(o.material);
  });
  return node;
}

/**
 * 一面側牆。有門時用三段拼：門那一段是 side-wall-door 沿 Z 平移到門的 z，
 * 前後用實心的 side-wall 補上，接縫用裁切平面切齊；這樣每扇門的位置都可以不同。
 */
function shellWall(root, doorZ) {
  const part = (name, z) => {
    const n = root.getObjectByName(name).clone(true);
    n.position.set(0, 0, z);
    return n;
  };
  const g = new THREE.Group();
  if (doorZ == null) {
    g.add(part('side-wall', 0));
    return { group: g, door: null };
  }
  const a = Math.max(-SHELL_DEPTH, doorZ - SHELL_DOOR.span);
  const b = Math.min(SHELL_DEPTH, doorZ + SHELL_DOOR.span);
  if (a > -SHELL_DEPTH) g.add(clipZ(part('side-wall', 0), -SHELL_DEPTH - 1, a));
  if (b < SHELL_DEPTH) g.add(clipZ(part('side-wall', 0), b, SHELL_DEPTH + 1));
  const dw = clipZ(part('side-wall-door', doorZ - SHELL_DOOR.at), a, b);
  g.add(dw);
  const leaf = (name) => {
    const n = dw.getObjectByName(name);
    return { node: n, z0: n.position.z };
  };
  return { group: g, door: { a: leaf('door-a'), b: leaf('door-b'), lamp: dw.getObjectByName('door-lamp'), open: null } };
}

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
  let above = null; // 換層時上一層的房間 { id, holder, ctl, mats, t }
  let token = 0;
  let activeId = null;

  const defOf = (id) => levels.find((l) => l.id === id) ?? null;
  let activeCtx = null;
  let activeShell = null; // 目前這間的外殼（加在場景根上，換關時拆）
  let doors = []; // { a, b, lamp, open, x, z, ids, near }

  /**
   * 把一間房的低側牆換成外殼模型：兩側側牆（有門的照 doorZ 開門洞）、站體端點的圓角外殼、正面殼邊。
   * parent 是房間所在的群組（鄰房是 holder，目前這間是 activeShell），座標都是房間本地。
   */
  function dress(id, ctx, parent, near, y0 = 0, above = false) {
    const root = assets[SHELL]?.source === 'glb' ? assets[SHELL].root : null;
    const r = roomById(id);
    if (!root || !ctx?.sideWalls || !r) return;
    const deck = DECKS.find((d) => d.id === r.deck);
    if (deck.outside) return; // 外壁甲板沒有側牆
    const sides = sideRooms(id), m = moduleOf(r);
    for (const s of [-1, 1]) {
      const old = ctx.sideWalls[s];
      if (!old) continue; // 這一側由隔壁那間蓋
      const n = sides[s];
      if (n) {
        const dz = ctx.doors?.[s] ?? null;
        const w = shellWall(root, dz);
        w.group.position.x = s * (ROOM_PITCH / 2);
        parent.add(w.group);
        if (w.door) doors.push({ ...w.door, side: s, x: s * (ROOM_PITCH / 2), z: dz, ids: [id, n], near });
      } else if (r.col === (s < 0 ? m.cols[0] : m.cols[1])) {
        // 站體一端：模型是左端，右端鏡像；包住上下兩層，原點在下層地板
        const end = root.getObjectByName('hull-end').clone(true);
        end.position.set(s * ROOM.halfWidth, r.deck === 'upper' ? -DECK_HEIGHT : 0, 0);
        end.scale.x = s < 0 ? 1 : -1;
        end.traverse((o) => {
          if (!o.isMesh) return;
          o.material = o.material.clone();
          o.material.clippingPlanes = deckClip(y0, above);
          o.material.clipShadows = true;
        });
        parent.add(end);
      } else continue;
      old.visible = false;
    }
    const edge = root.getObjectByName('hull-edge').clone(true);
    edge.position.set(0, -0.01, SHELL_DEPTH); // 頂面壓低 1 cm：和地板頂面（y 0）同高會互相閃爍
    parent.add(edge);
  }

  function dressActive() {
    if (activeShell || !activeCtx) return;
    activeShell = new THREE.Group();
    scene.add(activeShell);
    dress(activeId, activeCtx, activeShell, true);
  }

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
      activeCtx = contextFor(id);
      setRoomContext(activeCtx);
    },

    /** 換關：拆掉舊的鄰房。 */
    clear() {
      token++;
      for (const r of live) disposeRoom(r);
      live = [];
      if (activeShell) scene.remove(activeShell);
      activeShell = null;
      activeCtx = null;
      doors = [];
      if (above) disposeRoom(above);
      above = null;
    },

    /**
     * 換層：目前這間的升降平台載著機器人往上時，把上一層的那間蓋出來（先全透明，跟著平台上升淡入）。
     * 那間自己的平台藏起來（樓下的平台正載著機器人上去，到頂時剛好補上那個位置）。
     */
    async showAbove(id) {
      if (above && above.id === id) return;
      const my = token;
      const def = defOf(id);
      if (!def) return;
      above = { id, holder: null, ctl: null, mats: [], t: 0 };
      await loadModels([...def.models, SHELL]);
      if (my !== token || above?.id !== id) return;
      const holder = new THREE.Group();
      const ctx = contextFor(id, { backdrop: true });
      setRoomContext(ctx);
      let ctl = null;
      try {
        ctl = def.create(holder, assets);
        ctl.reset();
        ctl.robot.visible = false;
        if (ctl.liftCarriage) ctl.liftCarriage.visible = false;
        const st = ctl.start;
        ctl.update(0, { time: 0, pose: { x: st.x, z: st.z, heading: st.heading }, action: null, current: null, reach: 0, press: 0 });
      } catch (err) {
        console.warn(`[站體] 上一層 ${id} 蓋不起來`, err);
      }
      setRoomContext(null);
      const dy = worldOffset(id).y - worldOffset(activeId).y;
      dress(id, ctx, holder, false, dy, true);
      placeAt(holder, id);
      // 淡入：材質各複製一份（模型的材質和目前這間共用），記下原本的透明度
      const mats = [];
      holder.traverse((o) => {
        if (!o.isMesh) return;
        const own = (m) => {
          const c = m.clone();
          mats.push({ m: c, opacity: c.opacity, transparent: c.transparent });
          return c;
        };
        o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material);
      });
      scene.add(holder);
      Object.assign(above, { holder, ctl, mats });
      this.fadeAbove(above.t);
    },

    /** 上一層的淡入程度 0–1。 */
    fadeAbove(t) {
      if (!above) return;
      above.t = t;
      if (!above.holder) return;
      above.holder.visible = t > 0.01;
      for (const { m, opacity, transparent } of above.mats) {
        const solid = t >= 0.999;
        if (m.transparent !== (solid ? transparent : true)) {
          m.transparent = solid ? transparent : true;
          m.needsUpdate = true;
        }
        m.opacity = solid ? opacity : opacity * t;
      }
    },

    /** 把左右相鄰的房間蓋成佈景（模型邊載邊蓋，不擋住遊戲）。 */
    async showNeighbors(id) {
      const my = ++token;
      activeId = id;
      // 外殼載過就馬上換上（過場時畫面不閃）；第一次要等它載好
      if (!assets[SHELL]) {
        await loadModels([SHELL]);
        if (my !== token) return;
      }
      dressActive();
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
        const ctx = contextFor(n, { backdrop: true, sharedSide: -s });
        setRoomContext(ctx);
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
        dress(n, ctx, holder, false);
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

    /**
     * 每一格：背景房間的小動畫（發電機轉子、燈）、側門。
     * 側門兩邊有一間修好就解鎖（燈青色），機器人走近時打開；鎖著是琥珀色、關著。
     */
    update(dt, time, robot, passing = false, ctl = null) {
      const done = progress();
      for (const d of doors) {
        // 關卡自己管的門（1-4 的左側門就是那一關的閘門）
        const own = d.near ? ctl?.doorState?.(d.side) : null;
        if (own) {
          d.open = own.open;
          if (d.a.node) d.a.node.position.z = d.a.z0 - SHELL_DOOR.slide * own.open;
          if (d.b.node) d.b.node.position.z = d.b.z0 + SHELL_DOOR.slide * own.open;
          const pulse = own.pulse ? 0.45 + 0.35 * Math.sin(time * 6) : 1;
          if (d.lamp) setLight(d.lamp, own.lit === 'cyan' ? CYAN : AMBER, pulse);
          continue;
        }
        const unlocked = d.ids.some((i) => done.includes(i));
        const close = d.near && robot && Math.abs(robot.x - d.x) < 2.2 && Math.abs(robot.z - d.z) < 1.6;
        const want = unlocked && (close || (passing && d.near)) ? 1 : 0;
        d.open = d.open == null ? want : want > d.open ? Math.min(want, d.open + dt * 1.8) : Math.max(want, d.open - dt * 1.8);
        const t = d.open * d.open * (3 - 2 * d.open);
        if (d.a.node) d.a.node.position.z = d.a.z0 - SHELL_DOOR.slide * t;
        if (d.b.node) d.b.node.position.z = d.b.z0 + SHELL_DOOR.slide * t;
        if (d.lamp) setLight(d.lamp, unlocked ? CYAN : AMBER, unlocked ? 0.9 : 0.5 + 0.2 * Math.sin(time * 3));
      }
      const on = done.includes('1-1'); // 1-1 修好後站上有電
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
