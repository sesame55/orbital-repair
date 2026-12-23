// 站點圖：汐環的剖面地圖（SVG），顯示每一關在哪裡、修好了哪些、下一間怎麼走。
// 兩種用法：上方「站點圖」按鈕打開瀏覽（點房間就開那一關），
// 以及過關按「下一關」時，播一段機器人沿路線走到下一間的動畫再載入。
import { renderLine } from './storyView.js';
import { COLS, DECKS, MODULES, ROOMS, LINKS, roomById, cell, routePoints, linkInto, levelBefore } from './station.js';

const CW = 150, CH = 92, PAD = 46, TOP = 30;
// 左邊多留給層名（「外壁甲板」四個字），不然字頭會被切掉
const LEFT = 40;
const SVG = 'http://www.w3.org/2000/svg';
const px = (p) => ({ x: PAD + p.x * CW, y: TOP + p.y * CH });

function el(name, attrs = {}, text) {
  const e = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
}

/**
 * levels：LEVELS（取標題）；onPick(id)：在地圖上點了一關。
 * 回傳 { open(opts), travel(from, to), close(), isOpen }。
 */
export function createStationMap(levels, { onPick }) {
  const titleOf = (id) => levels.find((l) => l.id === id)?.title ?? roomById(id)?.name ?? id;
  const root = document.createElement('div');
  root.id = 'station';
  root.hidden = true;
  root.innerHTML = `
    <div class="station-card" role="dialog" aria-labelledby="station-title">
      <div class="station-head">
        <div>
          <div class="eyebrow">汐環 · 站體剖面</div>
          <h2 id="station-title">站點圖</h2>
        </div>
        <button type="button" class="station-close" aria-label="關閉站點圖">關閉</button>
      </div>
      <div class="station-svg"></div>
      <div class="station-line"></div>
      <p class="station-note" role="status"></p>
    </div>`;
  document.body.append(root);
  const holder = root.querySelector('.station-svg');
  const note = root.querySelector('.station-note');
  let busy = false;
  root.querySelector('.station-close').onclick = () => !busy && close();
  root.addEventListener('pointerdown', (e) => e.target === root && !busy && close());

  function draw({ current, next, done }) {
    const W = PAD * 2 + COLS * CW, H = TOP + DECKS.length * CH + 34;
    const svg = el('svg', { viewBox: `${-LEFT} 0 ${W + LEFT} ${H}`, role: 'img', 'aria-label': '汐環站點剖面圖' });
    // 站體外殼：每個艙段一個殼，上層和下層包在殼裡，外壁甲板在殼頂上
    const hull = DECKS.filter((d) => !d.outside);
    const y0 = TOP + Math.min(...hull.map((d) => d.row)) * CH, y1 = TOP + (Math.max(...hull.map((d) => d.row)) + 1) * CH;
    for (const m of MODULES) {
      const x0 = PAD + m.cols[0] * CW, w = (m.cols[1] - m.cols[0] + 1) * CW;
      // 兩個艙段相接的那一側只留一點縫
      const l = m.cols[0] === 0 ? 18 : -2, r = m.cols[1] === COLS - 1 ? 18 : -2;
      svg.append(el('rect', { class: 'hull', x: x0 - l, y: y0 - 10, width: w + l + r, height: y1 - y0 + 20, rx: 26 }));
      svg.append(el('text', { class: 'deck-name', x: x0 + w / 2, y: y1 + 28, 'text-anchor': 'middle' }, m.name));
    }
    for (const d of DECKS) {
      svg.append(el('text', { class: 'deck-name', x: PAD - 26, y: TOP + d.row * CH + CH / 2, 'text-anchor': 'end' }, d.name));
    }
    // 整條路線（淡），已修好的部分亮
    for (const l of LINKS) {
      const pts = routePoints(l.from, l.to);
      const before = levelBefore(l.from);
      const lit = !before || done.includes(before);
      svg.append(el('polyline', { class: `route${lit ? ' lit' : ''}`, points: pts.map((p) => `${px(p).x},${px(p).y}`).join(' ') }));
    }
    // 房間
    for (const r of ROOMS) {
      const c = cell(r), p = px(c);
      const state = r.planned ? 'planned' : !r.level ? 'decor' : r.id === current ? 'current' : r.id === next ? 'next' : done.includes(r.id) ? 'done' : 'todo';
      const g = el('g', { class: `room ${state}`, 'data-id': r.id });
      g.append(el('rect', { x: p.x + 5, y: p.y + 6, width: CW - 10, height: CH - 12, rx: 8 }));
      if (r.level) {
        g.append(el('text', { class: 'room-id', x: p.x + 14, y: p.y + 30 }, r.id));
        if (done.includes(r.id)) g.append(el('text', { class: 'room-check', x: p.x + CW - 16, y: p.y + 30, 'text-anchor': 'end' }, '✓'));
      }
      g.append(el('text', { class: 'room-name', x: p.x + 14, y: p.y + (r.level ? 52 : 40) }, r.planned ? `${titleOf(r.id)}（企劃中）` : titleOf(r.id)));
      if (r.level && !r.planned && levels.some((l) => l.id === r.id)) {
        g.setAttribute('tabindex', '0');
        g.setAttribute('role', 'button');
        g.setAttribute('aria-label', `${r.id} ${titleOf(r.id)}`);
        const pick = () => !busy && onPick(r.id);
        g.addEventListener('click', pick);
        g.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick()));
      }
      svg.append(g);
    }
    holder.replaceChildren(svg);
    renderLine(root.querySelector('.station-line'), done);
    return svg;
  }

  function open({ current, done }) {
    draw({ current, done });
    const into = linkInto(current);
    note.textContent = '點一間亮著的房間可以直接到那一關。';
    if (into && current) note.textContent = `目前在 ${current} ${titleOf(current)}（從${into.via.replace(/（.*）/, '')}進來）。${note.textContent}`;
    root.hidden = false;
    root.querySelector('.station-close').focus();
  }

  /** 過關後：從 from 沿路線走到 to 的動畫（約 1.8 秒），播完 resolve。 */
  function travel(from, to, done) {
    const svg = draw({ current: from, next: to, done });
    const link = linkInto(to);
    note.textContent = `${from} 修好了。經過${link?.via ?? '通道'}，前往 ${to} ${titleOf(to)}。`;
    root.hidden = false;
    busy = true;
    const pts = routePoints(from, to)?.map(px) ?? [];
    const dot = el('circle', { class: 'walker', r: 9, cx: pts[0]?.x ?? 0, cy: pts[0]?.y ?? 0 });
    svg.append(dot);
    const seg = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
    const total = seg.reduce((a, b) => a + b, 0) || 1;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dur = reduce ? 300 : 1800;
    return new Promise((resolve) => {
      const t0 = performance.now();
      const step = (now) => {
        let d = Math.min(1, (now - t0) / dur);
        d = d < 0.5 ? 2 * d * d : 1 - (2 - 2 * d) ** 2 / 2; // 先加速再減速
        let left = d * total, i = 0;
        while (i < seg.length - 1 && left > seg[i]) left -= seg[i++];
        const a = pts[i], b = pts[i + 1] ?? a, f = seg[i] ? Math.min(1, left / seg[i]) : 1;
        dot.setAttribute('cx', a.x + (b.x - a.x) * f);
        dot.setAttribute('cy', a.y + (b.y - a.y) * f);
        if (now - t0 < dur + 350) requestAnimationFrame(step);
        else {
          busy = false;
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }

  function close() {
    root.hidden = true;
  }

  return { open, travel, close, get isOpen() { return !root.hidden; }, get busy() { return busy; } };
}
