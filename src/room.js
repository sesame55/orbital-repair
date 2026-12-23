// 各關共用的服務艙：地板、（可選的）維修溝、後牆與舷窗、護欄、貨箱、行星、星空、窗外軌道和列車。
// 每關用參數決定溝、牆上開口、舷窗範圍和擺設；可操作的設備在各關的 scene.js。
// 美術方向：暗色工業風（docs/handoff/reference/concept-art.png）——舊化鋼板、
// 青灰烤漆牆板、黃黑警示斜紋、金黃護欄、銅管、橘黃暖光燈。
import * as THREE from 'three';
import { box, mat, ownMaterials, setLight } from './models.js';
import { backdropColor, contactShadow } from './backdrop.js';
import { instancesOf, place, segs } from './instancing.js';
import { hasKit, kitDecor, kitGrates, kitLamps, kitPipes, kitProps } from './envKit.js';

// ---------- 030 房間結構模型 ----------
// 模型載好後，後牆、舷窗、地板、維修溝、護欄、窗外軌道和列車改用模型的段拼起來（重複的段用 instancing 畫）；
// 沒載到就用下面程式畫的。

export const ROOM_MODEL = 'room-structure';
let structure = null;
const STRUCT_LIGHTS = {
  'trench-light': ['#3bd6e0', 1.6],
  'trench-guide': ['#2b9fb0', 1.3],
  'car-windows': ['#62f3eb', 1.2],
  'car-headlight': ['#fff2d0', 1.6],
};

/** main 載完模型後呼叫：燈設成發光色、舷窗玻璃設成幾乎全透明；之後蓋的房間改用模型。 */
export function setRoomStructure(asset) {
  const root = asset?.source === 'glb' ? asset.root : null;
  if (!root || root === structure) return;
  for (const [name, [color, k]] of Object.entries(STRUCT_LIGHTS)) {
    const n = root.getObjectByName(name);
    if (!n) continue;
    ownMaterials(n);
    setLight(n, color, k);
  }
  root.getObjectByName('window-glass-1m')?.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    Object.assign(o.material, { transparent: true, opacity: 0.08, depthWrite: false, roughness: 0.05 });
  });
  structure = root;
}

/** 房間結構的某一段照 list 畫很多份。 */
const instances = (name, list, opts) => instancesOf(structure?.getObjectByName(name), list, opts);

// ---------- 程式產生的舊化貼圖（固定亂數種子，每次看起來一樣） ----------

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvasTex(size, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 髒污、刮痕：在 color 圖上疊半透明斑點與細線。 */
function grime(g, size, rand, { spots = 60, scratches = 40, dark = 'rgba(10,12,14,', light = 'rgba(190,200,205,' } = {}) {
  for (let i = 0; i < spots; i++) {
    const x = rand() * size, y = rand() * size, r = 6 + rand() * size * 0.12;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `${dark}${0.08 + rand() * 0.18})`);
    grad.addColorStop(1, `${dark}0)`);
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.lineCap = 'round';
  for (let i = 0; i < scratches; i++) {
    const x = rand() * size, y = rand() * size, a = rand() * Math.PI, l = 6 + rand() * 30;
    g.strokeStyle = `${light}${0.08 + rand() * 0.2})`;
    g.lineWidth = 0.6 + rand();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
}

/** 月台地板：一張貼圖 = 2 × 2 塊鋼板，接縫、倒角亮邊、四角鉚釘、磨亮的走道。 */
function floorMaps() {
  const S = 512, tile = S / 2;
  const draw = (bump) => (g) => {
    const rand = rng(7);
    g.fillStyle = bump ? '#808080' : '#4a5258';
    g.fillRect(0, 0, S, S);
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
      const x0 = tx * tile, y0 = ty * tile;
      if (!bump) {
        // 每塊鋼板色調略有不同
        const v = Math.floor(rand() * 14) - 7;
        g.fillStyle = `rgb(${72 + v},${80 + v},${86 + v})`;
        g.fillRect(x0 + 4, y0 + 4, tile - 8, tile - 8);
        // 倒角：上左亮、下右暗
        g.fillStyle = 'rgba(150,160,165,0.35)';
        g.fillRect(x0 + 4, y0 + 4, tile - 8, 3);
        g.fillRect(x0 + 4, y0 + 4, 3, tile - 8);
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(x0 + 4, y0 + tile - 7, tile - 8, 3);
        g.fillRect(x0 + tile - 7, y0 + 4, 3, tile - 8);
      } else {
        g.fillStyle = '#a0a0a0';
        g.fillRect(x0 + 4, y0 + 4, tile - 8, tile - 8);
      }
      // 接縫
      g.fillStyle = bump ? '#202020' : '#15191c';
      g.fillRect(x0, y0, tile, 4);
      g.fillRect(x0, y0, 4, tile);
      // 鉚釘
      for (const [cx, cy] of [[16, 16], [tile - 16, 16], [16, tile - 16], [tile - 16, tile - 16]]) {
        g.fillStyle = bump ? '#ffffff' : '#7c858a';
        g.beginPath();
        g.arc(x0 + cx, y0 + cy, 5, 0, Math.PI * 2);
        g.fill();
        if (!bump) {
          g.fillStyle = 'rgba(0,0,0,0.45)';
          g.beginPath();
          g.arc(x0 + cx + 1.5, y0 + cy + 1.5, 5, 0, Math.PI * 0.9);
          g.fill();
        }
      }
      // 花紋鋼的止滑紋
      g.strokeStyle = bump ? 'rgba(255,255,255,0.5)' : 'rgba(120,130,135,0.18)';
      g.lineWidth = 3;
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
        const cx = x0 + 34 + i * 23, cy = y0 + 34 + j * 23;
        const a = (i + j) % 2 ? Math.PI / 4 : -Math.PI / 4;
        g.beginPath();
        g.moveTo(cx - Math.cos(a) * 6, cy - Math.sin(a) * 6);
        g.lineTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
        g.stroke();
      }
    }
    if (!bump) grime(g, S, rand, { spots: 90, scratches: 120 });
  };
  return { map: canvasTex(S, draw(false)), bumpMap: canvasTex(S, draw(true), { srgb: false }) };
}

/** 牆板：一張貼圖 = 一片 1.2 m 寬的青灰烤漆鋼板，邊緣掉漆、鉚釘、下方髒污。 */
function wallMaps() {
  const S = 512;
  const draw = (bump) => (g) => {
    const rand = rng(21);
    g.fillStyle = bump ? '#909090' : '#33484c';
    g.fillRect(0, 0, S, S);
    // 接縫（左右兩邊）與中間的橫向加強條
    g.fillStyle = bump ? '#202020' : '#141c1e';
    g.fillRect(0, 0, 6, S);
    g.fillRect(S - 6, 0, 6, S);
    g.fillStyle = bump ? '#c0c0c0' : '#2c3e42';
    g.fillRect(6, S * 0.46, S - 12, 26);
    if (!bump) {
      g.fillStyle = 'rgba(160,180,180,0.25)';
      g.fillRect(6, S * 0.46, S - 12, 3);
      // 下方往上漸淡的髒污
      const grad = g.createLinearGradient(0, S, 0, S * 0.55);
      grad.addColorStop(0, 'rgba(15,12,8,0.55)');
      grad.addColorStop(1, 'rgba(15,12,8,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, S, S);
      // 邊緣掉漆露出金屬
      for (let i = 0; i < 70; i++) {
        const side = rand() < 0.5 ? 6 + rand() * 18 : S - 24 + rand() * 18;
        const y = rand() * S;
        g.fillStyle = `rgba(150,150,140,${0.25 + rand() * 0.35})`;
        g.beginPath();
        g.ellipse(side, y, 2 + rand() * 6, 2 + rand() * 10, rand() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }
    // 鉚釘
    for (const x of [18, S - 18]) for (let i = 0; i < 8; i++) {
      g.fillStyle = bump ? '#ffffff' : '#56686a';
      g.beginPath();
      g.arc(x, 20 + i * 67, 5, 0, Math.PI * 2);
      g.fill();
    }
    if (!bump) grime(g, S, rand, { spots: 40, scratches: 60 });
  };
  return { map: canvasTex(S, draw(false)), bumpMap: canvasTex(S, draw(true), { srgb: false }) };
}

/** 黃黑警示斜紋，邊緣磨損。 */
function hazardMap() {
  return canvasTex(256, (g, S) => {
    const rand = rng(5);
    g.fillStyle = '#16181a';
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#e0aa22';
    for (let i = -2; i < 4; i++) {
      g.beginPath();
      g.moveTo(i * 128, 0);
      g.lineTo(i * 128 + 64, 0);
      g.lineTo(i * 128 + 64 + S, S);
      g.lineTo(i * 128 + S, S);
      g.closePath();
      g.fill();
    }
    grime(g, S, rand, { spots: 30, scratches: 50, light: 'rgba(40,40,40,' });
  });
}

/** 3D 值雜訊（固定種子）：在球面上取樣，貼圖左右接得起來、兩極也不會擠成一點。 */
function noise3(seed) {
  const rand = rng(seed);
  const perm = new Uint8Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const val = Float32Array.from({ length: 256 }, () => rand());
  const h = (x, y, z) => val[perm[perm[perm[x & 255] + (y & 255)] + (z & 255)]];
  const fade = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
    return lerp(
      lerp(lerp(h(xi, yi, zi), h(xi + 1, yi, zi), u), lerp(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
      lerp(lerp(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), lerp(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v),
      w,
    );
  };
}

function fbm(n, x, y, z, octaves) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * n(x * f, y * f, z * f);
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 行星表面（等距長方投影）：深藍海洋、灰綠和土褐色陸地、極地冰帽、帶狀雲層。整體偏暗，不搶室內的光。 */
let planetTexture = null;
function planetMap() {
  if (planetTexture) return planetTexture;
  const W = 1024, H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const land = noise3(11), cloud = noise3(29);
  for (let py = 0; py < H; py++) {
    const theta = ((py + 0.5) / H) * Math.PI;
    const sy = Math.cos(theta), st = Math.sin(theta);
    for (let px = 0; px < W; px++) {
      const phi = ((px + 0.5) / W) * Math.PI * 2;
      // 與 SphereGeometry 的 UV 對應的球面座標
      const x = -Math.cos(phi) * st, y = sy, z = Math.sin(phi) * st;
      const e = fbm(land, x * 1.7 + 5, y * 1.7, z * 1.7, 5);
      let r, gg, b;
      if (e < 0.555) {
        const k = smooth(0.4, 0.555, e); // 越靠近海岸越淺
        r = 12 + 16 * k; gg = 34 + 34 * k; b = 62 + 38 * k;
      } else {
        const k = smooth(0.555, 0.7, e);
        r = 58 + 62 * k; gg = 74 + 30 * k; b = 52 + 22 * k;
      }
      const ice = smooth(0.9, 0.97, Math.abs(y) + (e - 0.5) * 0.3);
      r += (196 - r) * ice; gg += (206 - gg) * ice; b += (214 - b) * ice;
      // 雲：緯度方向壓扁，看起來像繞著行星的帶狀氣流
      const cl = fbm(cloud, x * 2.4, y * 6.5 + 3, z * 2.4, 5);
      const a = smooth(0.53, 0.7, cl) * 0.8;
      r += (205 - r) * a; gg += (212 - gg) * a; b += (218 - b) * a;
      const i = (py * W + px) * 4;
      img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  planetTexture = new THREE.CanvasTexture(c);
  planetTexture.colorSpace = THREE.SRGBColorSpace;
  planetTexture.anisotropy = 8;
  return planetTexture;
}

/**
 * 把「受光面亮、背光面暗」直接烤進頂點顏色（不受室內燈光影響），
 * 從艙內看出去是一道彎彎的亮邊，背光面幾乎全黑。
 */
function bakeDaylight(geo, sunDir, { night = 0.03, day = 0.85 } = {}) {
  const n = geo.attributes.normal;
  const colors = new Float32Array(n.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) {
    v.fromBufferAttribute(n, i);
    const k = night + (day - night) * smooth(-0.12, 0.45, v.dot(sunDir));
    colors.set([k, k, k], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

// ---------- 場景 ----------

/**
 * opts:
 * - room：{ halfWidth, backZ }
 * - trench：{ halfWidth, depth }，沒有就是整片地板
 * - window：[x0, x1] 舷窗範圍；mullions：窗柱 x（不給就平均分）
 * - hole：{ x, w, h } 後牆開口（艙門、閘門），門框由各關的模型補上
 * - rails、props：護欄線段與貨箱（同時也是各關 layout 的碰撞資料）
 * - decor：牆上的掛件（envKit.js 的 kitDecor）；lamps：[[x, y]] 牆燈；lights：[[x, z]] 暖色點光；grates：[[x, z]] 排水格柵
 * 回傳的 setGuide(points) 在地上畫青色導引虛線（points：[[x, z]]，null 收起來），
 * 各關每格呼叫 update(time) 讓虛線往目標流動。
 */
let context = null;
const texCache = {};
const cached = (key, make) => (texCache[key] ??= make());

const OUTER_TRACK_LIFT = 1.9; // 外壁甲板的軌道比艙內窗外的高幾公尺

/**
 * 連續場景（src/stationScene.js）：下一次 buildRoom 蓋的這間在站體裡的狀況。各關的 create 不用改，
 * 呼叫 create 前先設好，buildRoom 開頭讀掉。
 * - backdrop：鄰房佈景。不蓋窗外的星空、行星、軌道（目前房間已經有了），不打點光，不畫導引線。
 * - doors：{ '-1': z, '1': z } 那一側側牆在 z 開一扇側門（null 或沒給就是整面牆）。
 * - skip：{ '-1': true } 那一側的側牆由隔壁那間蓋（相鄰兩間共用一面牆）。
 * buildRoom 蓋完會在 ctx.sideWalls 放兩側側牆的群組（{ '-1': Group, '1': Group }），
 * 站體外殼（023）載好後由 stationScene 藏起來、換成模型。
 */
export function setRoomContext(ctx) {
  context = ctx;
}

export function buildRoom(scene, opts) {
  const { room, trench, hole, rails = [], props = [] } = opts;
  const [winL, winR] = opts.window;
  const ctx = context ?? {};
  const floorHole = opts.floorHole ?? ctx.floorHole ?? null;
  context = null;
  const world = new THREE.Group();
  scene.add(world);

  // 程式畫的貼圖（固定亂數種子，每次都一樣）：蓋好幾間房時共用同一份
  const floor = cached('floor', floorMaps);
  const wall = cached('wall', wallMaps);
  const hazard = cached('hazard', hazardMap);
  const repeat = (tex, x, y) => {
    const t = tex.clone();
    t.repeat.set(x, y);
    t.needsUpdate = true;
    return t;
  };
  const floorMat = (w, d) => mat('#ffffff', {
    map: repeat(floor.map, w / 1.5, d / 1.5), bumpMap: repeat(floor.bumpMap, w / 1.5, d / 1.5), bumpScale: 1.2,
    roughness: 0.72, metalness: 0.15,
  });
  const wallMat = (w, h) => mat('#ffffff', {
    map: repeat(wall.map, w / 1.2, h / 2.9), bumpMap: repeat(wall.bumpMap, w / 1.2, h / 2.9), bumpScale: 1.5,
    roughness: 0.62, metalness: 0.1,
  });
  const steel = mat('#4a5257', { roughness: 0.5, metalness: 0.7 });
  const darkSteel = mat('#23292d', { roughness: 0.55, metalness: 0.6 });
  const gold = mat('#d9a326', { roughness: 0.38, metalness: 0.65 });
  const copper = mat(backdropColor('#a0603a', '#3a3230'), { roughness: 0.4, metalness: 0.8 });
  const warm = (k = 1) => mat('#ffb54a', { emissive: '#ff9c2a', emissiveIntensity: 1.1 * k });

  // 地板；有維修溝時分成左右兩塊，中間是溝（溝中心 trench.x，預設 0）。
  // floorHole：{ x0, x1, z0, z1 } 地板挖空的地方（1-4 讓 1-3 的升降平台穿上來；3-1 的艙口由站體 ctx 給）
  const depth = 6.2;
  const S = structure; // 030 的模型（沒載到是 null，用程式畫的）
  const tx = trench?.x ?? 0;
  ctx.trench = trench ? { x: tx, halfWidth: trench.halfWidth, depth: trench.depth } : null;
  const stripsAt = (edge) => trench
    ? [[-room.halfWidth, tx - trench.halfWidth - edge], [tx + trench.halfWidth + edge, room.halfWidth]]
    : [[-room.halfWidth, room.halfWidth]];
  // 地板分成幾塊長方形 [x0, x1, z0, z1]：避開維修溝和 floorHole
  const piecesOf = (strips) => {
    const pieces = [];
    for (const [x0, x1] of strips) {
      const h = floorHole && floorHole.x1 > x0 && floorHole.x0 < x1 ? floorHole : null;
      if (!h) pieces.push([x0, x1, -depth / 2, depth / 2]);
      else {
        const hx0 = Math.max(x0, h.x0), hx1 = Math.min(x1, h.x1);
        pieces.push([x0, hx0, -depth / 2, depth / 2], [hx1, x1, -depth / 2, depth / 2]);
        pieces.push([hx0, hx1, -depth / 2, h.z0], [hx0, hx1, h.z1, depth / 2]);
      }
    }
    return pieces.filter(([a0, a1, b0, b1]) => a1 - a0 >= 0.01 && b1 - b0 >= 0.01);
  };
  if (!S) {
    for (const [a0, a1, b0, b1] of piecesOf(stripsAt(0))) {
      world.add(box(a1 - a0, 0.75, b1 - b0, floorMat(a1 - a0, b1 - b0), (a0 + a1) / 2, -0.375, (b0 + b1) / 2));
    }
  } else {
    // 地板磚 1.5 × 1.5 鋪滿（每塊略為縮放湊滿）；溝邊 0.21 留給 trench-edge，不鋪磚（不共面）
    const tiles = [], slabs = [];
    for (const [a0, a1, b0, b1] of piecesOf(stripsAt(trench ? 0.21 : 0))) {
      const nx = Math.max(1, Math.round((a1 - a0) / 1.5)), nz = Math.max(1, Math.round((b1 - b0) / 1.5));
      const w = (a1 - a0) / nx, d = (b1 - b0) / nz;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        tiles.push(place(a0 + (i + 0.5) * w, 0, b0 + (j + 0.5) * d, { sx: w / 1.5, sz: d / 1.5 }));
      }
    }
    // 地板下的結構：沿 X 每 1 m 一段，深度照這一塊縮放
    for (const [a0, a1, b0, b1] of piecesOf(stripsAt(0))) {
      for (const s of segs(a0, a1)) slabs.push(place(s.x, -0.05, (b0 + b1) / 2, { sx: s.w, sz: (b1 - b0) / depth }));
    }
    // 地板下的結構另外放一組：上層有 023 的樓板（deck-slab-lift）時由站體藏起來，換成樓板
    ctx.floorSlab = instances('floor-slab-1m', slabs, { cast: false });
    world.add(instances('floor-tile', tiles, { cast: false }), ctx.floorSlab);
  }
  if (trench && S) {
    // 溝壁、溝邊、溝底：沿 Z 六段；右邊那面繞 Y 轉半圈（不用鏡像，instancing 才不會翻面）
    const n = 6, len = depth / n, ky = trench.depth / 0.75, hw = trench.halfWidth;
    const walls = [], edges = [], floors = [];
    for (let i = 0; i < n; i++) {
      const zb = -depth / 2 + i * len, zf = depth / 2 - i * len;
      walls.push(place(tx - hw, 0, zb, { sy: ky, sz: len }), place(tx + hw, 0, zf, { ry: Math.PI, sy: ky, sz: len }));
      edges.push(place(tx - hw, 0, zb, { sz: len }), place(tx + hw, 0, zf, { ry: Math.PI, sz: len }));
      floors.push(place(tx, -trench.depth, zb, { sx: (hw * 2) / 2.44, sz: len }));
    }
    world.add(instances('trench-wall-1m', walls), instances('trench-edge-1m', edges), instances('trench-floor-1m', floors, { cast: false }));
  } else if (trench) {
    const TRENCH = trench;
    for (const s of [-1, 1]) {
      // 溝邊：黃黑警示斜紋和青色光條
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(0.22, depth),
        mat('#ffffff', { map: repeat(hazard, 1, depth / 0.22 / 1.4), roughness: 0.7, metalness: 0.2 }),
      );
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(tx + s * (TRENCH.halfWidth + 0.11), 0.003, 0);
      stripe.receiveShadow = true;
      world.add(stripe);
      world.add(box(0.05, 0.06, depth, mat('#3bd6e0', { emissive: '#1fb7c4', emissiveIntensity: 1.6 }), tx + s * (TRENCH.halfWidth - 0.02), -0.12, 0));
      // 溝壁：深色鋼板、支撐肋、銅管
      const wallX = tx + s * (TRENCH.halfWidth - 0.01);
      for (let i = 0; i < 7; i++) {
        world.add(box(0.06, TRENCH.depth - 0.15, 0.08, darkSteel, wallX - s * 0.03, -0.45, -2.8 + i * 0.93));
      }
      world.add(cylinderAlongZ(0.05, depth, copper, wallX - s * 0.09, -0.52, 0));
      world.add(cylinderAlongZ(0.035, depth, steel, wallX - s * 0.08, -0.36, 0));
    }
    // 溝底與導引燈
    world.add(box(TRENCH.halfWidth * 2, 0.1, depth, darkSteel, tx, -TRENCH.depth - 0.05, 0));
    for (let i = 0; i < 6; i++) {
      world.add(box(0.08, 0.02, 0.6, mat('#2b7f90', { emissive: '#2b9fb0', emissiveIntensity: 1.3 }), tx, -TRENCH.depth + 0.01, -2.6 + i * 1.04));
    }
  }

  // 地板排水格柵
  const kit = hasKit(); // 010 的模型（沒載到就用程式畫的）
  if (kit) world.add(kitGrates(opts.grates ?? []));
  else for (const [x, z] of opts.grates ?? []) world.add(grate(x, z, darkSteel));

  // ---- 後牆：舷窗範圍只有上下兩段牆，開口範圍只有上方的牆，其他是整面牆 ----
  // 後牆、舷窗、牆上的管線和燈、天花樑放在 ctx.backWall 群組（外壁甲板由站體換成護欄、氣密艙、設備牆）
  const back = new THREE.Group();
  world.add(back);
  ctx.backWall = back;
  const z = room.backZ;
  const H = 2.88;
  const wallBox = (x0, x1, y0, y1, dz = 0) => {
    if (x1 - x0 < 0.001 || y1 - y0 < 0.001) return;
    back.add(box(x1 - x0, y1 - y0, 0.3, wallMat(x1 - x0, y1 - y0), (x0 + x1) / 2, (y0 + y1) / 2, z + dz));
  };
  // 模型版：牆段原點在左端、底邊、牆的背面；兩端伸進側牆 0.1
  const W = S ? { 'back-wall-1m': [], 'back-wall-header-1m': [], 'window-sill-1m': [], 'window-head-1m': [], 'window-glass-1m': [], 'window-mullion': [] } : null;
  const backZ0 = z - 0.15;
  const ext = (x) => (x <= -room.halfWidth + 1e-3 ? x - 0.1 : x >= room.halfWidth - 1e-3 ? x + 0.1 : x);
  const wallSegs = (name, x0, x1, y, sy = 1) => {
    if (x1 - x0 < 0.001) return;
    for (const s of segs(ext(x0), ext(x1))) W[name].push(place(s.x, y, backZ0, { sx: s.w, sy }));
  };
  const solid = (x0, x1) => (W ? wallSegs('back-wall-1m', x0, x1, 0) : wallBox(x0, x1, 0, H, -0.02));
  const holeL = hole ? hole.x - hole.w / 2 : Infinity, holeR = hole ? hole.x + hole.w / 2 : Infinity;
  const spans = [[winL, winR, 'window'], ...(hole ? [[holeL, holeR, 'hole']] : [])].sort((a, b) => a[0] - b[0]);
  let cursor = -room.halfWidth;
  const kickSpans = [];
  for (const [x0, x1, kind] of spans) {
    solid(cursor, x0);
    if (x0 - cursor > 0.01) kickSpans.push([cursor, x0]);
    if (kind === 'window') {
      if (W) {
        wallSegs('window-sill-1m', x0, x1, 0);
        wallSegs('window-head-1m', x0, x1, 2.32);
        wallSegs('window-glass-1m', x0, x1, 0.9);
      } else {
        wallBox(x0, x1, 0, 0.9);
        wallBox(x0, x1, 2.32, H);
      }
      kickSpans.push([x0, x1]);
    } else if (W) {
      wallSegs('back-wall-header-1m', x0, x1, hole.h, (H - hole.h) / 0.28);
    } else {
      wallBox(x0, x1, hole.h, H, -0.02);
    }
    cursor = x1;
  }
  solid(cursor, room.halfWidth);
  if (room.halfWidth - cursor > 0.01) kickSpans.push([cursor, room.halfWidth]);
  // 舷窗窗框：粗鋼柱、上下框、螺栓
  const mullions = opts.mullions ?? (() => {
    const n = Math.max(1, Math.round((winR - winL) / 3.4));
    return Array.from({ length: n + 1 }, (_, i) => winL + 0.14 + ((winR - winL - 0.21) * i) / n);
  })();
  if (W) {
    // 模型的窗框做在舷窗上下段牆上，踢腳板做在牆段上
    for (const x of mullions) W['window-mullion'].push(place(x, 0.9, backZ0));
    for (const [name, list] of Object.entries(W)) back.add(instances(name, list));
  } else {
    for (const x of mullions) {
      back.add(box(0.28, 1.5, 0.34, darkSteel, x, 1.61, z));
      for (const y of [1.0, 2.22]) back.add(box(0.36, 0.1, 0.38, steel, x, y, z + 0.02));
    }
    back.add(box(winR - winL, 0.1, 0.4, steel, (winL + winR) / 2, 0.92, z + 0.02));
    back.add(box(winR - winL, 0.1, 0.4, steel, (winL + winR) / 2, 2.3, z + 0.02));
  }
  // 牆腳警示斜紋（開口處不貼）
  for (const [x0, x1] of W ? [] : kickSpans) {
    const kick = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 0.22), mat('#ffffff', { map: repeat(hazard, (x1 - x0) / 0.6, 1), roughness: 0.7 }));
    kick.position.set((x0 + x1) / 2, 0.13, z + 0.152);
    back.add(kick);
  }

  // 側牆（低矮，讓鏡頭看得進來），上緣金黃扶手；連續場景時有側門的那一側留門口、加門框
  ctx.sideWalls = {};
  for (const s of [-1, 1]) {
    if (ctx.skip?.[s] || ctx.outside) continue; // 外壁甲板沒有側牆
    const side = (ctx.sideWalls[s] = new THREE.Group());
    world.add(side);
    const x = s * (room.halfWidth + 0.1);
    const dz = ctx.doors?.[s] ?? null;
    const segs = dz == null ? [[-depth / 2, depth / 2]] : [[-depth / 2, dz - SIDE_DOOR / 2], [dz + SIDE_DOOR / 2, depth / 2]];
    for (const [z0, z1] of segs) {
      if (z1 - z0 < 0.01) continue;
      side.add(box(0.2, 1.0, z1 - z0, wallMat(z1 - z0, 1.0), x, 0.5, (z0 + z1) / 2));
      side.add(cylinderAlongZ(0.045, z1 - z0, gold, x, 1.05, (z0 + z1) / 2));
    }
    if (dz != null) side.add(sideDoor(x, dz, darkSteel, steel, hazard));
  }

  // 牆上的管線、掛件和牆燈（外壁甲板的後牆由站體換掉，不放）
  if (kit) {
    if (!ctx.outside) {
      const inTrench = (x) => trench && Math.abs(x - tx) < trench.halfWidth;
      back.add(kitPipes(winL, winR, room.wallZ, (x) => (inTrench(x) ? -trench.depth : 0)));
      back.add(kitLamps(opts.lamps ?? [], room.wallZ), kitDecor(opts.decor ?? {}, room.wallZ));
    }
  } else {
    // 牆上的銅管：沿舷窗上方走，在兩端彎下去接地
    const pipeY = 2.6, pipeZ = z + 0.28;
    back.add(cylinderAlongX(0.075, winR - winL - 0.4, copper, (winL + winR) / 2 - 0.1, pipeY, pipeZ));
    back.add(cylinderAlongX(0.05, winR - winL - 0.4, steel, (winL + winR) / 2 - 0.1, pipeY + 0.2, pipeZ - 0.02));
    for (const x of [winL + 0.35, winR - 0.55]) {
      back.add(cylinderY(0.075, pipeY, copper, x, pipeY / 2, pipeZ));
      back.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), copper).translateX(x).translateY(pipeY).translateZ(pipeZ));
      back.add(box(0.26, 0.12, 0.2, darkSteel, x, 0.06, pipeZ));
    }
    for (let x = winL + 1.0; x < winR - 0.5; x += 1.3) back.add(box(0.06, 0.34, 0.1, darkSteel, x, pipeY + 0.08, pipeZ - 0.06));
    // 壓力錶
    back.add(gauge(winR - 0.55, 1.45, pipeZ + 0.02));

    // 牆燈：橘黃暖光燈箱，旁邊打點光
    for (const [x, y] of opts.lamps ?? []) {
      const lamp = new THREE.Group();
      lamp.add(box(0.36, 0.2, 0.08, darkSteel, 0, 0, 0));
      lamp.add(box(0.28, 0.12, 0.05, warm(), 0, 0, 0.05));
      lamp.position.set(x, y, z + 0.2);
      back.add(lamp);
    }
  }
  for (const [x, zz] of ctx.backdrop ? [] : opts.lights ?? []) {
    // 環境光已壓低，靠這幾盞點光在牆燈下打出暖色光區（鄰房佈景不打，免得燈太多）
    const light = new THREE.PointLight('#ffad55', 7, 7, 1.6);
    light.position.set(x, 2.1, zz);
    world.add(light);
  }

  // 天花板樑與吊燈
  back.add(box(room.halfWidth * 2, 0.24, 0.28, darkSteel, 0, 3.0, z + 0.2));
  for (const x of [-3.5, 0, 3.5]) {
    back.add(box(1.2, 0.1, 0.16, darkSteel, x, 2.86, z + 0.32));
    back.add(box(1.1, 0.04, 0.1, warm(0.7), x, 2.8, z + 0.32));
  }

  // 護欄
  if (S) {
    // 模型版：沿線段每 1 m 一段（左端一根立柱），最右端補一根收尾立柱；石墨加橘色
    const list = [], ends = [];
    for (const { x0, z0, x1, z1 } of rails) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 0.01) continue;
      const ry = Math.atan2(-(z1 - z0), x1 - x0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
      for (const s of segs(0, len)) list.push(place(x0 + ux * s.x, 0, z0 + uz * s.x, { ry, sx: s.w }));
      ends.push(place(x1, 0, z1, { ry }));
    }
    world.add(instances('rail-1m', list), instances('rail-post-end', ends));
  } else {
    for (const r of rails) world.add(railing(r, gold, darkSteel));
  }

  // 雜物：貨箱、油桶、工具
  if (kit) world.add(kitProps(props));
  else for (const p of props) world.add(crate(p, steel, darkSteel, hazard));

  // 接觸陰影：設備（footprints）、貨箱、牆腳；維修溝和地板開口上不畫。外壁甲板的牆由站體程式蓋，陰影也在那邊加
  const gaps = [floorHole, trench && { x0: tx - trench.halfWidth, x1: tx + trench.halfWidth, z0: -depth, z1: depth }].filter(Boolean);
  for (const f of [...(opts.footprints ?? []), ...props.map((p) => (p.kind === 'work-lamp' ? { ...p, strength: 0.25 } : p))]) world.add(contactShadow({ ...f, gaps }));
  if (!ctx.outside) {
    world.add(contactShadow({ z: room.wallZ - 0.1, halfX: room.halfWidth, halfZ: 0.1, soft: 0.8, strength: 0.5, gaps }));
    for (const s of [-1, 1]) world.add(contactShadow({ x: s * room.halfWidth, halfX: 0.05, halfZ: 3.0, soft: 0.6, strength: 0.5, gaps }));
  }

  // ---- 窗外：星空、行星、軌道與列車（鄰房佈景不蓋，看目前房間的） ----
  const outside = ctx.backdrop ? new THREE.Group() : world;
  outside.add(stars());
  // 行星放低、偏左，舷窗只看得到它右上方的一段弧，右上角留給星空。
  // 陽光從右後方照過來：右側一道亮邊，往左漸暗到背光面
  const sunDir = new THREE.Vector3(0.9, 0.15, -0.45).normalize();
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(28, 96, 48),
    new THREE.MeshBasicMaterial({ map: planetMap(), vertexColors: true }),
  );
  planet.position.set(-30, -50, -62);
  planet.rotation.y = 0.6;
  // 自轉後頂點的法線方向跟著轉，日照方向要換到行星自己的座標
  bakeDaylight(planet.geometry, sunDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -planet.rotation.y));
  const atmo = new THREE.Mesh(
    bakeDaylight(new THREE.SphereGeometry(29.2, 96, 48), sunDir, { night: 0, day: 1 }),
    new THREE.MeshBasicMaterial({
      color: '#4fb8f0', vertexColors: true, transparent: true, opacity: 0.35,
      side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  atmo.position.copy(planet.position);
  outside.add(planet, atmo);

  // 軌道比月台低，從探索鏡頭才看得到列車停在舷窗後方
  // 外壁甲板沒有後牆：軌道架高，從設備牆上緣和護欄後面看得到；往右多鋪幾段，走到轉軌站艙頂都不會斷
  const lift = ctx.outside ? OUTER_TRACK_LIFT : 0;
  const TRACK_Y = -0.7 + lift;
  const TRACK_TOP = -0.15 + lift; // 模型版的軌道頂面
  const train = new THREE.Group();
  train.name = 'first-train';
  if (S) {
    const track = instances('track-6m', Array.from({ length: ctx.outside ? 15 : 10 }, (_, i) => place(-30 + i * 6, TRACK_TOP, -6.2)), { cast: false });
    outside.add(track);
    if (ctx.outside) {
      // 支柱只有 2 m，外壁看得到底：下面接一根縱樑，這一間的支柱再用橫樑接回站體
      const steel = mat('#46535a', { roughness: 0.6, metalness: 0.3 });
      const foot = TRACK_TOP - 2.12;
      const beams = [box(90, 0.24, 0.5, steel, 12, foot, -6.2)];
      for (const x of [-4.5, -1.5, 1.5, 4.5]) beams.push(box(0.26, 0.22, 3.0, steel, x, foot, -4.6));
      for (const b of beams) b.castShadow = false;
      outside.add(...beams);
    }
    const car = S.getObjectByName('maglev-car').clone(true);
    car.position.set(0, TRACK_TOP - TRACK_Y, 0);
    car.rotation.set(0, 0, 0);
    train.add(car);
  } else {
    const rail = box(60, 0.12, 0.3, mat('#3d454a', { metalness: 0.6 }), 0, 0.55 + TRACK_Y, -6.2);
    rail.castShadow = false;
    outside.add(rail);
    train.add(box(3.4, 0.8, 1.1, mat('#33484c', { roughness: 0.5, metalness: 0.4 }), 0, 1.05, 0));
    for (let i = 0; i < 4; i++) {
      train.add(box(0.5, 0.25, 0.04, mat('#62f3eb', { emissive: '#62f3eb' }), -1.1 + i * 0.72, 1.2, 0.56));
    }
    train.add(box(3.4, 0.08, 1.12, mat('#e0aa22'), 0, 0.68, 0));
  }
  // 車燈可以熄掉（1-1 停電時停在窗外的首班車）：發光的材質各自複製一份，不影響其他車廂
  const trainLights = new Map();
  train.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !(o.material.emissive?.getHex() > 0)) return;
    if (!trainLights.has(o.material)) {
      const m = o.material.clone();
      trainLights.set(o.material, { m, on: m.emissiveIntensity });
    }
    o.material = trainLights.get(o.material).m;
  });
  train.position.set(-30, TRACK_Y, -6.2);
  train.visible = false;
  outside.add(train);

  const guide = guidePath();
  if (!ctx.backdrop) world.add(guide.group);

  return {
    group: world,
    train,
    /** 列車停在 x（公尺），level：車燈亮度 0–1。 */
    setTrain(x, level = 1) {
      train.visible = true;
      train.position.x = x;
      for (const { m, on } of trainLights.values()) m.emissiveIntensity = on * level;
    },
    setGuide: guide.set,
    update: guide.update,
    reset() {
      train.visible = false;
      train.position.x = -30;
      guide.set(null);
    },
  };
}

/**
 * 地上的導引虛線（設定圖 01、03）：青白色短線沿路線往目標流動，終點有一個方框標記。
 * 自發光且不經過色調映射，泛光會讓它微微發亮。
 */
function guidePath() {
  const DASH = 0.24, STEP = 0.46, MAX = 120, Y = 0.012, SPEED = 0.5;
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color: '#000000', emissive: '#9ff6ff', emissiveIntensity: 0.5,
    transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false,
  });
  const geo = new THREE.PlaneGeometry(0.075, DASH).rotateX(-Math.PI / 2);
  const dashes = new THREE.InstancedMesh(geo, material, MAX);
  dashes.count = 0;
  dashes.frustumCulled = false;
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.31, 4, 1).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2), material);
  marker.visible = false;
  group.add(dashes, marker);
  const dummy = new THREE.Object3D();
  let points = null, segs = [], total = 0;

  function set(next) {
    if (next === points) return;
    points = next;
    segs = [];
    total = 0;
    if (points) {
      for (let i = 1; i < points.length; i++) {
        const [x0, z0] = points[i - 1], [x1, z1] = points[i];
        const len = Math.hypot(x1 - x0, z1 - z0);
        segs.push({ x0, z0, dx: (x1 - x0) / len, dz: (z1 - z0) / len, start: total, len });
        total += len;
      }
      const [ex, ez] = points[points.length - 1];
      marker.position.set(ex, Y, ez);
    }
    marker.visible = !!points;
    dashes.count = 0;
  }

  function update(time) {
    if (!points) return;
    let n = 0, s = 0;
    // 終點前留一段空白給方框
    for (let d = (time * SPEED) % STEP; d < total - 0.32 && n < MAX; d += STEP) {
      while (d > segs[s].start + segs[s].len) s++;
      const seg = segs[s], t = d - seg.start + DASH / 2;
      dummy.position.set(seg.x0 + seg.dx * t, Y, seg.z0 + seg.dz * t);
      dummy.rotation.set(0, Math.atan2(seg.dx, seg.dz), 0);
      dummy.updateMatrix();
      dashes.setMatrixAt(n++, dummy.matrix);
    }
    dashes.count = n;
    dashes.instanceMatrix.needsUpdate = true;
    marker.scale.setScalar(1 + 0.08 * Math.sin(time * 4));
  }

  return { group, set, update };
}

// ---------- 小零件 ----------

const SIDE_DOOR = 1.3; // 側門寬（和 station.js 的 DOOR.width 一樣）

/** 側牆上的側門：兩根門柱、上方門楣和青色門燈、地上一條警示斜紋門檻。門口是空的（沒有門板）。 */
function sideDoor(x, z, dark, steel, hazard) {
  const g = new THREE.Group();
  const H = 2.3;
  for (const s of [-1, 1]) g.add(box(0.3, H, 0.16, dark, x, H / 2, z + s * (SIDE_DOOR / 2 + 0.08)));
  g.add(box(0.3, 0.2, SIDE_DOOR + 0.32, steel, x, H + 0.1, z));
  g.add(box(0.06, 0.06, 0.5, mat('#62f3eb', { emissive: '#62f3eb', emissiveIntensity: 0.8 }), x, H - 0.05, z));
  const sill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.4, SIDE_DOOR).rotateX(-Math.PI / 2),
    mat('#ffffff', { map: hazard, roughness: 0.7 }),
  );
  sill.position.set(x, 0.004, z);
  g.add(sill);
  return g;
}

function shadowed(m) {
  m.castShadow = m.receiveShadow = true;
  return m;
}

function cylinderAlongZ(r, len, material, x, y, z) {
  const m = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16), material));
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  return m;
}

function cylinderAlongX(r, len, material, x, y, z) {
  const m = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16), material));
  m.rotation.z = Math.PI / 2;
  m.position.set(x, y, z);
  return m;
}

function cylinderY(r, len, material, x, y, z) {
  const m = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16), material));
  m.position.set(x, y, z);
  return m;
}

/** 護欄：r = { x0, z0, x1, z1 }，沿直線每隔約 1 m 一根立柱，上下兩道橫桿。 */
function railing({ x0, z0, x1, z1 }, gold, base) {
  const g = new THREE.Group();
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(len / 1.0));
  for (let i = 0; i <= n; i++) {
    const x = x0 + (dx * i) / n, z = z0 + (dz * i) / n;
    g.add(cylinderY(0.035, 0.72, gold, x, 0.36, z));
    g.add(box(0.12, 0.03, 0.12, base, x, 0.015, z));
  }
  for (const y of [0.72, 0.38]) {
    const bar = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 12), gold));
    bar.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    bar.rotation.set(Math.PI / 2, 0, 0);
    // 先躺平成沿 Z，再繞 Y 轉到線段方向
    const holder = new THREE.Group();
    holder.position.copy(bar.position);
    bar.position.set(0, 0, 0);
    holder.rotation.y = Math.atan2(dx, dz);
    holder.add(bar);
    g.add(holder);
  }
  return g;
}

function crate({ x, z, halfX, halfZ, h }, steel, dark, hazard) {
  const g = new THREE.Group();
  const w = halfX * 2, d = halfZ * 2;
  g.add(box(w, h, d, mat('#5b6468', { roughness: 0.55, metalness: 0.55 }), 0, h / 2, 0));
  // 邊角包鐵
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.06, h + 0.01, 0.06, dark, sx * (halfX - 0.02), h / 2, sz * (halfZ - 0.02)));
  for (const y of [0.03, h - 0.03]) {
    g.add(box(w + 0.01, 0.05, 0.05, dark, 0, y, halfZ - 0.02));
    g.add(box(w + 0.01, 0.05, 0.05, dark, 0, y, -halfZ + 0.02));
  }
  const label = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, 0.12), mat('#ffffff', { map: hazard, roughness: 0.7 }));
  label.position.set(0, h * 0.35, halfZ + 0.002);
  g.add(label);
  g.add(box(w * 0.3, 0.04, 0.05, steel, 0, h * 0.7, halfZ + 0.02));
  g.position.set(x, 0, z);
  return g;
}

function grate(x, z, dark) {
  const g = new THREE.Group();
  g.add(box(0.7, 0.012, 0.5, mat('#0b0e10', { roughness: 0.9 }), 0, 0.004, 0));
  for (let i = 0; i < 8; i++) g.add(box(0.035, 0.016, 0.44, dark, -0.3 + i * 0.086, 0.01, 0));
  g.add(box(0.74, 0.02, 0.04, dark, 0, 0.01, 0.25));
  g.add(box(0.74, 0.02, 0.04, dark, 0, 0.01, -0.25));
  g.position.set(x, 0, z);
  return g;
}

function gauge(x, y, z) {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 24), mat('#b08a3a', { metalness: 0.8, roughness: 0.35 }));
  rim.rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), mat('#efe6cf', { roughness: 0.6 }));
  face.position.z = 0.027;
  const needle = box(0.012, 0.09, 0.005, mat('#b02a20'), 0.02, 0.025, 0.03);
  needle.rotation.z = -0.7;
  g.add(rim, face, needle);
  g.position.set(x, y, z);
  return g;
}

function stars() {
  const n = 1400;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    // 只散在舷窗後方的半球
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI;
    const r = 120, s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(a) * s * r * (Math.random() < 0.5 ? -1 : 1), u * r, -Math.abs(Math.sin(a) * s * r) - 20], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: '#bedce6', size: 0.35, sizeAttenuation: true }));
}
