// 連續場景：目前這一關永遠在原點，同一層左右相鄰的房間照站點位置擺在旁邊當佈景，
// 機器人從側門走到隔壁時，交接那一格把下一間換成新的原點（整座站跟著平移，各關程式不用改）。
// 另外管 M 鍵的站體總覽：鏡頭拉遠成剖面，其他房間畫成外殼，點房間就到那一關。
// 配置見 docs/handoff/station-layout.md。
import * as THREE from 'three';
import { setRoomContext, buildRoom } from './room.js';
import { contactShadow } from './backdrop.js';
import { box, mat, setLight } from './models.js';
import {
  ROOMS, DECKS, MODULES, COLS, ROOM_PITCH, DECK_HEIGHT, DOOR, LINKS, HATCH_RADIUS, hatchEnds, colX, roomById, moduleOf, worldOffset, sideRooms, doorBetween, walkBetween, pickDoorZ,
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
    props: [{ x: 4.6, z: 2.3, halfX: 0.4, halfZ: 0.32, h: 0.55, kind: 'crate-large', top: 'toolbox' }],
    lamps: [[-4.6, 2.3], [-0.8, 2.3], [3.9, 2.0]],
    decor: { tray: [-5.8, 2.2, 2.62], items: [['gauge-panel', -4.6, 1.3], ['breaker-box', 1.7, 1.2]] },
    place: [['generator', -0.8, 0, -2.14]],
  },
  // 外壁欄 4–6（031）：主艙艙頂右端接步橋、轉軌站艙頂、艙頂艙口。外壁沒有後牆，由站體換成護欄、散熱鰭片
  catwalk: { window: [-1.2, 1.2], props: [], lamps: [], place: [] },
  roof: { window: [-1.2, 1.2], props: [], lamps: [], place: [] },
  hatch: { window: [-1.2, 1.2], props: [], lamps: [], place: [] },
  service: {
    window: [2.8, 5.4],
    props: [{ x: -4.7, z: -2.2, halfX: 0.35, halfZ: 0.3, h: 0.5 }, { x: -4.6, z: 2.3, halfX: 0.4, halfZ: 0.3, h: 0.6 }],
    lamps: [[-4.6, 2.3], [-2.4, 2.3], [1.6, 2.3], [4.1, 2.0]],
    decor: { tray: [-5.8, 2.6, 2.62], items: [['breaker-box', -4.6, 1.2], ['warning-sign', -0.4, 1.5]] },
    place: [['service-door', -2.4, 0, -2.79], ['charger-kiosk', 1.6, 0, -2.67], ['charge-pad', 1.6, 0.06, -1.3]],
  },
};
export const DECOR_MODELS = ['station-backdrops'];

// ---------- 外壁甲板（027） ----------
// 外壁沒有側牆，房間之間沿甲板直接走過去。後牆換掉：3-1 是甲板護欄和燈柱，3-2 是氣密艙外殼（它的正面就是牆），
// 3-3、3-4 的設備掛在後面，立一道設備牆（上面鏤空看得到星空）。正面地板下是艙頂的殼邊（023 hull-edge-roof）。
const DECK_MODEL = 'outer-deck';
const ROUTE_MODEL = 'catwalk-roof'; // 031 步橋與轉軌站艙頂
const ROUTE_ROOMS = ['catwalk', 'roof', 'hatch'];
const OUTSIDE_BACK = { '3-2': 'hut', '3-3': 'equip', '3-4': 'equip', roof: 'radiator' }; // 其他外壁房間是護欄

// ---------- 連絡步橋與轉軌站艙頂（031；模型交付前程式畫） ----------
const BRIDGE = { length: 5.2, z0: 0.9, z1: 2.9, lane: 1.9 }; // 欄 4 的 x 6.0 接到欄 5 的 x −6.0；走道 z 0.9 到 2.9
const ivory = () => mat('#d6dbd7', { roughness: 0.55, metalness: 0.25 });
const graphiteM = () => mat('#232b35', { roughness: 0.55, metalness: 0.5 });
const orangeM = () => mat('#da4d16', { roughness: 0.5, metalness: 0.2 });
const glow = () => mat('#2b3338', { roughness: 0.6, emissive: '#000000' });

/** 步橋（原點在左端、甲板頂面）：格柵走道、兩側護欄和燈條、下面桁架，兩端支座壓在端殼頂（y −0.5）。 */
function buildBridge() {
  const g = new THREE.Group();
  const { length: L, z0, z1 } = BRIDGE, zc = (z0 + z1) / 2, w = z1 - z0;
  const gr = graphiteM(), steel = mat('#a2acb7', { roughness: 0.4, metalness: 0.75 }), or = orangeM();
  g.add(box(L, 0.06, w, steel, L / 2, -0.035, zc)); // 走道頂面在 y −0.005，不和甲板共面
  for (const x of [0.55, L - 0.55]) g.add(box(1.1, 0.44, w, gr, x, -0.28, zc)); // 支座
  const lamps = [];
  for (const z of [z0, z1]) {
    g.add(box(L, 0.08, 0.08, gr, L / 2, -0.1, z), box(L, 0.08, 0.08, gr, L / 2, -0.62, z)); // 桁架上下弦
    for (let x = 1.1; x <= L - 1.1 + 1e-6; x += 0.75) {
      g.add(box(0.06, 0.5, 0.06, gr, x, -0.36, z));
      const d = box(0.05, 0.7, 0.05, gr, x + 0.375, -0.36, z);
      d.rotation.z = Math.PI / 4;
      if (x + 0.75 <= L - 1.1 + 1e-6) g.add(d);
    }
    for (let x = 0.1; x < L; x += 1.3) g.add(box(0.06, 1.0, 0.06, gr, x, 0.5, z)); // 護欄立柱
    g.add(box(L, 0.06, 0.07, or, L / 2, 1.0, z), box(L, 0.04, 0.04, gr, L / 2, 0.5, z));
    const lamp = box(L - 0.2, 0.04, 0.04, glow(), L / 2, 0.08, z + (z === z0 ? 0.06 : -0.06));
    lamp.castShadow = false;
    g.add(lamp);
    lamps.push(lamp);
  }
  return { group: g, lamps };
}

/** 橋頭門架（原點在甲板頂面、門架中心、z 0）：兩根門柱、門楣、狀態燈。 */
function buildBridgeHead() {
  const g = new THREE.Group();
  const { z0, z1 } = BRIDGE, zc = (z0 + z1) / 2;
  const iv = ivory(), gr = graphiteM(), or = orangeM();
  for (const z of [z0 - 0.17, z1 + 0.17]) {
    g.add(box(0.3, 2.6, 0.3, iv, 0, 1.3, z), box(0.32, 0.12, 0.32, or, 0, 1.9, z), box(0.4, 0.08, 0.4, gr, 0, 0.04, z));
  }
  g.add(box(0.36, 0.4, z1 - z0 + 0.64, gr, 0, 2.8, zc), box(0.38, 0.06, z1 - z0 + 0.66, or, 0, 2.63, zc));
  const lamp = box(0.2, 0.12, 0.5, glow(), 0, 3.06, zc);
  g.add(lamp);
  return { group: g, lamps: [lamp] };
}

/** 轉軌站艙頂後緣的散熱鰭片（原點在甲板頂面、x 0、z −2.95）。 */
function buildRadiator() {
  const g = new THREE.Group();
  const iv = ivory(), gr = graphiteM(), copper = mat('#e07b4a', { roughness: 0.4, metalness: 0.8 });
  g.add(box(ROOM.halfWidth * 2, 0.15, 0.35, gr, 0, 0.075, -0.15));
  for (let i = 0; i < 10; i++) g.add(box(0.92, 2.0, 0.05, iv, -5.2 + i * 1.155, 1.15, -0.2));
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, ROOM.halfWidth * 2 - 0.2, 16), copper);
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(0, 1.25, -0.08);
  g.add(pipe);
  return g;
}

/** 訊號桅杆（原點在底座中心）：桁架桅杆、頂端旋轉警示燈。 */
function buildMast() {
  const g = new THREE.Group();
  const gr = graphiteM(), steel = mat('#a2acb7', { roughness: 0.4, metalness: 0.75 });
  g.add(box(0.6, 0.3, 0.6, gr, 0, 0.15, 0));
  for (const [x, z] of [[-0.12, -0.12], [0.12, -0.12], [0, 0.12]]) g.add(box(0.05, 3.1, 0.05, steel, x, 1.85, z));
  for (let y = 0.6; y < 3.3; y += 0.5) g.add(box(0.3, 0.04, 0.3, gr, 0, y, 0));
  const beacon = new THREE.Group();
  beacon.position.y = 3.5;
  const shade = box(0.22, 0.2, 0.22, glow(), 0, 0, 0);
  beacon.add(shade, box(0.05, 0.22, 0.24, gr, 0, 0, 0));
  g.add(beacon);
  return { group: g, beacon, lamps: [shade] };
}

/** 設備牆（房間座標，正面 z −2.96）：下半部實心面板掛設備，2.1 到 2.35 鏤空，上面一道橫樑掛燈號。 */
function buildEquipWall(src) {
  const node = src?.getObjectByName('equipment-wall');
  if (node) {
    const c = node.clone(true);
    c.position.set(0, 0, ROOM.wallZ);
    c.rotation.set(0, 0, 0);
    return c;
  }
  // 模型還沒交付：程式畫的（030 / 027 規格的 equipment-wall）
  const g = new THREE.Group();
  const paint = mat('#3b4e5a', { roughness: 0.6, metalness: 0.35 });
  const graphite = mat('#232b35', { roughness: 0.55, metalness: 0.5 });
  const orange = mat('#da4d16', { roughness: 0.5, metalness: 0.2 });
  const w = ROOM.halfWidth * 2;
  const face = ROOM.wallZ - 0.01; // 面板正面
  g.add(box(w, 2.05, 0.1, paint, 0, 1.075, face - 0.05));
  for (const y of [0.6, 1.4]) g.add(box(w, 0.06, 0.02, graphite, 0, y, face + 0.01));
  g.add(box(w, 0.05, 0.02, orange, 0, 2.08, face + 0.01));
  g.add(box(w, 0.4, 0.12, graphite, 0, 2.55, face - 0.06)); // 燈號橫樑
  g.add(box(w, 0.06, 0.2, orange, 0, 2.95, face - 0.12)); // 頂蓋
  for (let x = -ROOM.halfWidth + 0.08; x <= ROOM.halfWidth; x += (w - 0.16) / 6) {
    g.add(box(0.14, 2.92, 0.14, graphite, x, 1.46, face - 0.17)); // 立柱在面板後面
  }
  return g;
}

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
/**
 * 升降平台的樓板（023 deck-slab-lift）：放在上面那間的地板下（樓板根節點在下面那間 y 2.88），開口給平台穿過，
 * 開口邊的護欄（lift-rail）在上面那間的地板上。房間的地板下結構（030 floor-slab-1m）藏起來，換成樓板。
 * 房間結構沒載到時（地板是整塊方塊，開口的邊會和樓板共面）不放。
 */
function buildLiftSlab(root, ctx, name) {
  const node = root.getObjectByName(name);
  if (!node || !ctx.floorSlab) return null;
  const slab = node.clone(true);
  slab.position.set(0, SLAB_Y - DECK_HEIGHT, 0);
  slab.rotation.set(0, 0, 0);
  const g = new THREE.Group();
  g.add(slab);
  if (ctx.trench) g.add(...cutTrench(slab, ctx.trench));
  ctx.floorSlab.visible = false;
  return g;
}

/**
 * 樓板模型沒有挖維修溝（1-4 的溝深 0.75，樓板頂面在地板下 5 cm）：碰到溝的零件藏起來；
 * 橫跨整條溝的大塊（樓板本體、正面厚邊）換成溝左右兩塊和溝底下一條，用原本的材質。回傳補上的方塊（房間座標）。
 */
function cutTrench(slab, t) {
  slab.updateMatrixWorld(true);
  const x0 = t.x - t.halfWidth, x1 = t.x + t.halfWidth, yb = -t.depth - 0.1; // 溝底板的底面
  const cut = new THREE.Box3(new THREE.Vector3(x0, yb, -4), new THREE.Vector3(x1, 0.02, 4));
  const hits = [];
  slab.traverse((o) => {
    if (o.isMesh && new THREE.Box3().setFromObject(o).intersectsBox(cut)) hits.push(o);
  });
  const fill = [];
  for (const o of hits) {
    o.visible = false;
    const b = new THREE.Box3().setFromObject(o);
    if (b.max.x - b.min.x < x1 - x0) continue; // 溝範圍裡的小零件：拿掉就好
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const d = b.max.z - b.min.z, zc = (b.min.z + b.max.z) / 2;
    for (const [a0, a1, c0, c1] of [[b.min.x, x0, b.min.y, b.max.y], [x1, b.max.x, b.min.y, b.max.y], [x0, x1, b.min.y, yb]]) {
      if (a1 - a0 > 0.01 && c1 - c0 > 0.01) fill.push(box(a1 - a0, c1 - c0, d, m, (a0 + a1) / 2, (c0 + c1) / 2, zc));
    }
  }
  return fill;
}

/** 從 a 搭升降平台到 b，b 在上面幾公尺（不是升降平台回傳 0）。 */
export function liftRise(a, b) {
  if (!LINKS.some((l) => l.kind === 'lift' && l.from === a && l.to === b)) return 0;
  const ya = worldOffset(a)?.y ?? 0, yb = worldOffset(b)?.y ?? 0;
  return yb - ya;
}

// ---------- 艙口、升降台和爬梯（023 deck-slab-hatch） ----------
// 艙口通道上下兩間：下面那間放爬梯（給人用）和艙口升降台（天花不畫，免得擋住鏡頭），
// 上面那間地板挖圓形艙口：艙口蓋、三邊護欄，加一圈程式畫的蓋板和井壁。
// 履帶機器人不爬梯：開上升降台，台子把它送上去（或降下來），台面在頂時和上面那間的地板齊平。
// 各部件都以艙口中心為原點蓋，再用 hatchFrame 擺到 LINKS 的 at；mirror 的通道左右鏡像（轉軌站右端的艙口）。
const SLAB_Y = 2.88; // 樓板根節點在下面那間的高度
const MODEL_AT = { x: -5.1, z: -1.6 }; // 模型裡艙口中心的位置（2-4 的天花）
const HATCH_OPEN = THREE.MathUtils.degToRad(110); // 艙口蓋繞 Z 往鉸鏈那一側掀開
const hatchLinks = () => LINKS.filter((l) => l.kind === 'ladder' && l.at);
const shellRoot = (assets) => (assets[SHELL]?.source === 'glb' ? assets[SHELL].root : null);

/** 以艙口中心為原點的框：擺到 at，鏡像的通道沿 X 翻過來。 */
function hatchFrame(link) {
  const f = new THREE.Group();
  f.position.set(link.at.x, 0, link.at.z);
  if (link.mirror) f.scale.x = -1;
  return f;
}

/** 從模型的 deck-slab-hatch 複製幾個子節點（y0：樓板根節點在這間的高度；座標換成以艙口中心為原點）。 */
function slabParts(root, names, y0) {
  const slab = root?.getObjectByName('deck-slab-hatch');
  if (!slab) return null;
  const g = new THREE.Group();
  g.position.set(-MODEL_AT.x, y0, -MODEL_AT.z);
  const out = {};
  for (const name of names) {
    const n = slab.getObjectByName(name);
    if (!n) return null;
    g.add((out[name] = n.clone(true)));
  }
  return { group: g, ...out };
}

/** 爬梯：貼著站體端的內側（艙口中心往外 0.5 到 0.8），從地板到樓板。 */
function buildLadder(root) {
  const parts = slabParts(root, ['ladder'], SLAB_Y);
  if (parts) return parts.group;
  const g = new THREE.Group(); // 外殼還沒載好：程式畫的梯子
  const steel = mat('#a2acb7', { roughness: 0.45, metalness: 0.7 });
  const x = -ROOM.halfWidth + 0.15 - MODEL_AT.x;
  for (const s of [-1, 1]) g.add(box(0.05, 3.95, 0.05, steel, x, 3.95 / 2, s * 0.27));
  for (let y = 0.3; y < 3.9; y += 0.3) g.add(box(0.04, 0.04, 0.54, steel, x, y, 0));
  return g;
}

const PAD_REST = 0.025; // 升降台收著時台面在地板上方多高
const LIFT_MAST = 3; // 伸縮柱節數

/**
 * 艙口升降台（023 hatch-lift）：圓台和三節伸縮柱，收著時柱子藏在地板裡（座標原點在下面那間地板、艙口中心）。
 * 回傳 { group, pad, y0, mast: [{ node, y0 }] }；台子升高多少用 setLift。
 */
function buildHatchLift(root) {
  const parts = slabParts(root, ['hatch-lift'], SLAB_Y);
  const node = parts?.['hatch-lift'];
  const pad = node?.getObjectByName('hatch-lift-pad');
  if (pad) {
    const mast = [];
    for (let i = 1; i <= LIFT_MAST; i++) {
      const m = node.getObjectByName(`hatch-lift-mast-${i}`);
      if (m) mast.push({ node: m, y0: m.position.y });
    }
    return { group: parts.group, pad, y0: pad.position.y, mast };
  }
  // 模型還沒交付：程式畫的圓台（石墨台面、黃色警示圈）和伸縮柱
  const g = new THREE.Group();
  const graphite = mat('#232b35', { roughness: 0.55, metalness: 0.55 });
  const yellow = mat('#f59a17', { roughness: 0.5, metalness: 0.2 });
  const steel = mat('#a2acb7', { roughness: 0.35, metalness: 0.8 });
  const r = HATCH_RADIUS - 0.05;
  const flat = (geo, m, y) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.receiveShadow = true;
    return mesh;
  };
  // 地上的警示圈（台子收著時圍著它）
  g.add(flat(new THREE.RingGeometry(r + 0.02, r + 0.1, 40), yellow, 0.004));
  const padG = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.08, 40), graphite);
  disc.position.y = PAD_REST - 0.04;
  disc.castShadow = disc.receiveShadow = true;
  padG.add(disc, flat(new THREE.RingGeometry(r - 0.08, r - 0.02, 40), yellow, PAD_REST + 0.002));
  g.add(padG);
  const mast = [];
  const segLen = (DECK_HEIGHT + 0.4) / LIFT_MAST;
  for (let i = 1; i <= LIFT_MAST; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.2 - i * 0.035, 0.2 - i * 0.035, segLen, 20), steel);
    seg.position.y = PAD_REST - 0.08 - segLen / 2; // 收著時頂端在台子底下、整節藏在地板裡
    seg.castShadow = true;
    g.add(seg);
    mast.push({ node: seg, y0: seg.position.y });
  }
  return { group: g, pad: padG, y0: padG.position.y, mast };
}

/** 升降台升高 h 公尺（伸縮柱第 i 節升 h × i / 節數）。 */
function setLift(l, h) {
  l.pad.position.y = l.y0 + h;
  l.mast.forEach((m, i) => (m.node.position.y = m.y0 + (h * (i + 1)) / l.mast.length));
}
/** 機器人站在台上、離下面那間地板 y 時，台子升多高（y = DECK_HEIGHT 時台面和上面那間地板齊平）。 */
const liftFor = (y) => (y * (DECK_HEIGHT - PAD_REST)) / DECK_HEIGHT;

/**
 * 艙口（上面那間，原點在艙口中心、地板頂 y 0）：蓋板圈、井壁、井底、艙口蓋和護欄，
 * 加上從下面伸上來的升降台。回傳 { group, lid, z0, shaftFloor, lift, open }。
 */
function buildHatch(root) {
  const g = new THREE.Group();
  const r = HATCH_RADIUS;
  const graphite = mat('#232b35', { roughness: 0.6, metalness: 0.5 });
  const dark = mat('#11161b', { roughness: 0.9, metalness: 0.1, side: THREE.DoubleSide });
  // 地板挖的是方洞：一片方形蓋板（中間圓孔）把四角補起來
  const plate = new THREE.Shape();
  const h = r + 0.12;
  plate.moveTo(-h, -h).lineTo(h, -h).lineTo(h, h).lineTo(-h, h).lineTo(-h, -h);
  const hole = new THREE.Path();
  hole.absarc(0, 0, r, 0, Math.PI * 2, true);
  plate.holes.push(hole);
  const ring = new THREE.Mesh(new THREE.ExtrudeGeometry(plate, { depth: 0.03, bevelEnabled: false, curveSegments: 24 }), graphite);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.002;
  ring.receiveShadow = true;
  g.add(ring);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.75, 32, 1, true), dark);
  shaft.position.y = -0.375;
  g.add(shaft);
  // 井底：艙口打開、有人經過時藏起來（看得到下面那間）
  const shaftFloor = new THREE.Mesh(new THREE.CircleGeometry(r, 32), mat('#0b0f13', { roughness: 1 }));
  shaftFloor.rotation.x = -Math.PI / 2;
  shaftFloor.position.y = -0.74;
  g.add(shaftFloor);
  const parts = slabParts(root, ['hatch-lid', 'hatch-rail'], SLAB_Y - DECK_HEIGHT);
  let lid;
  if (parts) {
    g.add(parts.group);
    lid = parts['hatch-lid'];
  } else {
    // 外殼還沒載好：程式畫的蓋子，鉸鏈在站體端那一側（−X，鏡像後是 +X）
    lid = new THREE.Group();
    lid.position.set(-r - 0.05, 0.03, 0);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.04, r + 0.04, 0.05, 32), mat('#d6dbd7', { roughness: 0.5, metalness: 0.3 }));
    disc.position.x = r + 0.05;
    disc.castShadow = true;
    lid.add(disc);
    g.add(lid);
  }
  // 升降台（從下面那間伸上來；艙口關上時跟著降回井裡）
  const lift = buildHatchLift(root);
  lift.group.position.y = -DECK_HEIGHT;
  g.add(lift.group);
  const rec = { group: g, lid, z0: lid.rotation.z, shaftFloor, lift, open: 0 };
  setHatch(rec, 0);
  return rec;
}

function setHatch(h, t) {
  h.open = t;
  const e = t * t * (3 - 2 * t);
  h.lid.rotation.z = h.z0 + HATCH_OPEN * e;
  // 台子在艙口打開時在頂、關上時降 1 m 回井裡（藏起來）
  setLift(h.lift, DECK_HEIGHT - PAD_REST - (1 - e));
  h.lift.group.visible = t > 0.02;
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
  // 艙口在這間（上面那間）：地板挖方洞，圓形的部分由 buildHatch 補
  const up = hatchLinks().find((l) => hatchEnds(l).upper === id);
  const r = HATCH_RADIUS;
  const floorHole = up ? { x0: up.at.x - r, x1: up.at.x + r, z0: up.at.z - r, z1: up.at.z + r } : null;
  const outside = !!DECKS.find((d) => d.id === roomById(id)?.deck)?.outside;
  return { backdrop, doors, skip, floorHole, outside };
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
  let hatch = null; // 目前這間的艙口（3-1）
  let hatchLift = null; // 目前這間的艙口升降台（2-4）
  let routeHatch = null; // 沿路背景房間裡的艙口（轉軌站艙頂，往下開到 4-1）
  let routeLights = []; // 步橋燈條、門架燈：3-4 修好後亮青色
  let beacons = []; // 訊號桅杆的旋轉警示燈

  /** 爬梯和升降台（下面那間）、艙口（上面那間）。回傳 { hatch, lift }。 */
  function dressLadder(id, parent) {
    const root = shellRoot(assets);
    let lift = null, hatch = null;
    for (const l of hatchLinks()) {
      const ends = hatchEnds(l);
      if (ends.lower === id) {
        const f = hatchFrame(l);
        lift = buildHatchLift(root);
        f.add(buildLadder(root), lift.group);
        parent.add(f);
      }
      if (ends.upper === id) {
        const f = hatchFrame(l);
        hatch = { ...buildHatch(root), at: l.at };
        f.add(hatch.group);
        parent.add(f);
      }
    }
    return { hatch, lift };
  }

  /**
   * 把一間房的低側牆換成外殼模型：兩側側牆（有門的照 doorZ 開門洞）、站體端點的圓角外殼、正面殼邊。
   * parent 是房間所在的群組（鄰房是 holder，目前這間是 activeShell），座標都是房間本地。
   */
  function dress(id, ctx, parent, near, y0 = 0, above = false) {
    const root = assets[SHELL]?.source === 'glb' ? assets[SHELL].root : null;
    const r = roomById(id);
    if (!root || !ctx?.sideWalls || !r) return;
    const deck = DECKS.find((d) => d.id === r.deck);
    if (deck.outside) {
      dressOutside(id, ctx, parent, root);
      return;
    }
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
    // 升降平台上來的那間：地板下換成有開口的樓板
    for (const l of LINKS) {
      if (!l.slab) continue;
      const upper = worldOffset(l.from).y > worldOffset(l.to).y ? l.from : l.to;
      if (upper !== id) continue;
      const slab = buildLiftSlab(root, ctx, l.slab);
      if (slab) parent.add(slab);
    }
  }

  /** 外壁甲板：後牆換成護欄、氣密艙或設備牆；正面地板下放艙頂殼邊。 */
  function dressOutside(id, ctx, parent, root) {
    const src = assets[DECK_MODEL]?.source === 'glb' ? assets[DECK_MODEL].root : null;
    const put = (from, name, x, y, z) => {
      const n = from?.getObjectByName(name);
      if (!n) return null;
      const c = n.clone(true);
      c.position.set(x, y, z);
      c.rotation.set(0, 0, 0);
      parent.add(c);
      return c;
    };
    const kind = OUTSIDE_BACK[id] ?? 'rail';
    let replaced = false;
    if (kind === 'equip') {
      parent.add(buildEquipWall(src));
      replaced = true;
    } else if (kind === 'hut') {
      replaced = !!put(src, 'airlock-hut', 0, 0, ROOM.wallZ);
    } else {
      replaced = !!put(src, 'deck-rail', 0, 0, ROOM.wallZ);
      if (replaced) put(src, 'deck-lamp-post', -ROOM.halfWidth + 0.15, 0, -2.7);
    }
    // 牆腳的接觸陰影（護欄那種沒有牆，不加）
    if (replaced && kind !== 'rail' && kind !== 'radiator') {
      parent.add(contactShadow({ z: ROOM.wallZ - 0.1, halfX: ROOM.halfWidth, halfZ: 0.1, soft: 0.8, strength: 0.5 }));
    }
    // 模型沒載好就留著原本的後牆
    if (replaced && ctx.backWall) ctx.backWall.visible = false;
    // 031 的模型：有就用模型，燈的材質各複製一份（程式改顏色時不影響別的）
    const routeSrc = assets[ROUTE_MODEL]?.source === 'glb' ? assets[ROUTE_MODEL].root : null;
    const part = (name, lampNames = []) => {
      const n = routeSrc?.getObjectByName(name);
      if (!n) return null;
      const c = n.clone(true);
      c.position.set(0, 0, 0);
      c.rotation.set(0, 0, 0);
      const lamps = lampNames.map((ln) => c.getObjectByName(ln)).filter(Boolean);
      for (const l of lamps) l.traverse((o) => o.isMesh && (o.material = o.material.clone()));
      return { group: c, lamps };
    };
    if (kind === 'radiator') {
      const rad = part('roof-radiator')?.group ?? buildRadiator();
      rad.position.z = ROOM.wallZ;
      parent.add(rad);
      if (ctx.backWall) ctx.backWall.visible = false;
    }
    // 連絡步橋和兩端的門架、艙頂艙口那間的訊號桅杆（031）
    if (id === 'catwalk') {
      const b = part('catwalk-bridge', ['bridge-lamp']) ?? buildBridge();
      b.group.position.x = ROOM.halfWidth + 0.1;
      const head = part('bridge-head', ['head-lamp']) ?? buildBridgeHead();
      head.group.position.x = 5.6;
      parent.add(b.group, head.group);
      routeLights.push(...b.lamps, ...head.lamps);
    }
    if (id === 'roof') {
      const head = part('bridge-head', ['head-lamp']) ?? buildBridgeHead();
      head.group.position.x = -5.6;
      head.group.scale.x = -1;
      parent.add(head.group);
      routeLights.push(...head.lamps);
    }
    if (id === 'hatch') {
      const pm = part('signal-mast', ['mast-beacon']);
      const m = pm ? { group: pm.group, beacon: pm.lamps[0], lamps: pm.lamps } : buildMast();
      m.group.position.set(2.6, 0, -2.55);
      parent.add(m.group);
      beacons.push(m);
    }
    // 艙頂殼邊：模型裡在上層的 y 2.88 到 3.95，也就是外壁地板下 1.12 到 0.05
    put(root, 'hull-edge-roof', 0, -DECK_HEIGHT, SHELL_DEPTH);
  }

  function dressActive() {
    if (activeShell || !activeCtx) return;
    activeShell = new THREE.Group();
    scene.add(activeShell);
    dress(activeId, activeCtx, activeShell, true);
    ({ hatch, lift: hatchLift } = dressLadder(activeId, activeShell));
  }

  function disposeRoom(r) {
    r.ctl?.dispose();
    scene.remove(r.holder);
  }

  /** 背景房間：外殼加上 026 的佈景。 */
  function buildDecor(id, holder) {
    const d = DECOR[id];
    const room = buildRoom(holder, { room: ROOM, window: d.window, rails: RAILS, props: d.props, lamps: d.lamps, decor: d.decor });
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
    BRIDGE,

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
      hatch = null;
      hatchLift = null;
      routeHatch = null;
      routeLights = [];
      beacons = [];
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
      await loadModels([...def.models, SHELL, DECK_MODEL]);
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
      dress(id, ctx, holder, false, dy, dy > 0);
      const lad = dressLadder(id, holder);
      // 往下換層：下面那間自己的升降台藏起來（上面的台子正載著機器人下來）
      if (lad.lift) lad.lift.group.visible = false;
      const h = lad.hatch;
      if (h) {
        // 從下面上來：艙口開著、井底藏起來；自己的升降台藏起來（樓下的台子正載著機器人上來）
        setHatch(h, 1);
        h.shaftFloor.visible = false;
        h.lift.group.visible = false;
      }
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
      if (!assets[SHELL] || !assets[DECK_MODEL]) {
        await loadModels([SHELL, DECK_MODEL]);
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
        await loadModels(def ? def.models : ROUTE_ROOMS.includes(n) ? [...DECOR_MODELS, ROUTE_MODEL] : DECOR_MODELS);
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
        dressLadder(n, holder);
        placeAt(holder, n);
        live.push(r);
      }
    },

    /**
     * 從 fromId 走到隔壁的 toId：{ side: 往哪一側（-1 左、1 右）, z: 從哪個 z 跨過去 }。
     * 有側門走側門，外壁甲板沿步道直接走過去（z 一樣取兩邊都站得下的地方）；不是同層相鄰回傳 null。
     */
    doorTo(fromId, toId) {
      const sides = sideRooms(fromId);
      const side = sides['1'] === toId ? 1 : sides['-1'] === toId ? -1 : 0;
      if (!side || !(doorBetween(fromId, toId) || walkBetween(fromId, toId))) return null;
      return { side, z: side > 0 ? doorZ(fromId, toId) : doorZ(toId, fromId) };
    },

    /**
     * 沿路的背景房間（3-4 走到 4-1 經過的步橋、轉軌站艙頂、艙口）照站點位置蓋出來，
     * 艙口打開、升降台在頂等機器人開上去。已經蓋成鄰房的不重蓋。
     */
    async showRoute(ids) {
      const my = token;
      await loadModels([SHELL, DECK_MODEL, ROUTE_MODEL, ...DECOR_MODELS]);
      if (my !== token) return;
      for (const n of ids) {
        if (live.some((r) => r.id === n) || !DECOR[n]) continue;
        const holder = new THREE.Group();
        scene.add(holder);
        const ctx = contextFor(n, { backdrop: true });
        setRoomContext(ctx);
        const r = { id: n, holder };
        try {
          r.decor = buildDecor(n, holder);
        } catch (err) {
          console.warn(`[站體] 沿路的 ${n} 蓋不起來`, err);
        }
        setRoomContext(null);
        dress(n, ctx, holder, false);
        const h = dressLadder(n, holder).hatch;
        if (h) {
          setHatch(h, 1);
          h.shaftFloor.visible = false;
          routeHatch = h;
        }
        placeAt(holder, n);
        live.push(r);
      }
    },

    /** 沿路的艙口升降台往下：機器人離艙頂甲板 y（0 到 −DECK_HEIGHT）。 */
    sinkHatch(y) {
      if (routeHatch) setLift(routeHatch.lift, liftFor(DECK_HEIGHT + y));
    },

    /** 換層到上面那間時艙口一開始是開著的、升降台在頂（從艙口上來）。 */
    openHatch() {
      if (hatch) setHatch(hatch, 1);
    },

    /** 目前這間的艙口升降台：機器人離地 y（到頂是 rise）。 */
    setHatchLift(y, rise) {
      if (hatchLift) setLift(hatchLift, liftFor(y));
    },

    /**
     * 每一格：背景房間的小動畫（發電機轉子、燈）、側門、艙口蓋。
     * 側門兩邊有一間修好就解鎖（燈青色），機器人走近時打開；鎖著是琥珀色、關著。
     */
    update(dt, time, robot, transit = null, ctl = null) {
      const done = progress();
      const passing = transit?.side != null; // 正在穿側門
      if (hatch) {
        // 從艙口上來時打開，走開後台子降回井裡、蓋子關上；機器人在艙口上方時井底藏起來
        const want = transit?.hatch ? 1 : 0;
        const t = want > hatch.open ? Math.min(1, hatch.open + dt * 1.2) : Math.max(0, hatch.open - dt * 1.2);
        if (t !== hatch.open) setHatch(hatch, t);
        hatch.shaftFloor.visible = !robot || Math.hypot(robot.x - hatch.at.x, robot.z - hatch.at.z) > HATCH_RADIUS + 0.4;
      }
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
      // 步橋的燈：3-4 外壁線束修好後亮青色；訊號桅杆的警示燈一直轉
      const bridgeOn = done.includes('3-4');
      for (const l of routeLights) setLight(l, bridgeOn ? CYAN : AMBER, bridgeOn ? 0.9 : 0.35);
      for (const b of beacons) {
        b.beacon.rotation.y += dt * 3;
        for (const l of b.lamps) setLight(l, AMBER, 0.6 + 0.4 * Math.max(0, Math.sin(time * 6)));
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
      const x0 = colX(m.cols[0]) - a.x - ROOM.halfWidth - 0.4;
      const x1 = colX(m.cols[1]) - a.x + ROOM.halfWidth + 0.4;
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
      const target = new THREE.Vector3((colX(0) + colX(COLS - 1)) / 2 - a.x, 4.6 - a.y, 0);
      const halfW = (colX(COLS - 1) - colX(0) + ROOM_PITCH) / 2 + 6; // 留邊，房間正面比中心更靠近鏡頭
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
