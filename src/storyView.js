// 主線故事的畫面：開場卡、對講機訊息、首班車線路圖、調度紀錄。文字和進度在 story.js。
import { AREAS, INTRO, SPEAKERS, lineView, records, truth } from './story.js';

const $ = (id) => document.getElementById(id);
const make = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const pct = (v) => `${(v * 100).toFixed(2)}%`;

/** 首班車線路圖。from：先畫成之前的進度，再動到現在（過關卡片用）。 */
export function renderLine(root, done, { from = null } = {}) {
  const view = lineView(from ?? done);
  const track = make('div', 'line-track');
  const segs = view.segments.map((s) => {
    const e = make('span', `line-seg${s.lit ? ' lit' : ''}`);
    e.style.left = pct(s.x0);
    e.style.width = pct(s.x1 - s.x0);
    return e;
  });
  const stops = AREAS.map((_, i) => {
    const e = make('span', 'line-stop');
    e.style.left = pct((i + 1) / AREAS.length);
    return e;
  });
  const train = make('span', 'line-train');
  train.style.left = pct(view.train);
  track.append(...segs, ...stops, train);
  const names = make('div', 'line-names');
  names.append(...AREAS.map((a) => make('span', '', a.name)));
  const now = lineView(done);
  root.classList.add('line');
  root.replaceChildren(track, names, make('p', 'line-status', now.status));
  if (!from) return;
  setTimeout(() => {
    now.segments.forEach((s, i) => segs[i].classList.toggle('lit', s.lit));
    train.style.left = pct(now.train);
  }, 500);
}

const recordItem = (r) => {
  const li = make('li');
  li.append(make('time', '', r.time), make('span', '', r.text));
  return li;
};

/** 過關卡片上找到的那一條。 */
export function renderFound(root, record) {
  root.hidden = !record;
  if (record) root.replaceChildren(make('h3', '', `調度紀錄 · 在${record.from}裡找到`), recordItem({ ...record }));
}

/** 站點圖上的整份調度紀錄：找到的依時間排，還沒找到的寫在哪幾關。 */
export function renderRecords(root, done) {
  const { found, missing, total } = records(done);
  const list = make('ol');
  list.append(...found.map(recordItem));
  const head = make('h3', '', `04:12 的調度紀錄 ${found.length}／${total}`);
  const answer = truth(done);
  if (answer) head.append(make('b', 'truth', answer));
  const parts = [head, list];
  if (missing.length) parts.push(make('p', '', `${found.length ? '缺的幾頁' : '紀錄'}散在 ${missing.join('、')}，修好就會找到。`));
  root.replaceChildren(...parts);
}

/** 說話的人：名字和部門顏色（藍 調度、紫 搬運、橘 補給、白 巡檢、綠 能源、灰 老型號）。 */
export function setSpeaker(box, by, suffix = '') {
  box.dataset.by = by;
  box.querySelector('.radio-name').textContent = SPEAKERS[by] + suffix;
}

/** 對講機：一次一則，停留的時間依字數，點一下就關掉。 */
export function createRadio() {
  const root = $('radio');
  let left = 0;
  const clear = () => {
    left = 0;
    root.hidden = true;
  };
  root.onclick = clear;
  return {
    say(text, by) {
      setSpeaker(root, by, ' · 對講機');
      $('radio-text').textContent = text;
      left = 5 + text.length * 0.16;
      root.hidden = false;
    },
    clear,
    update(dt) {
      if (left > 0 && (left -= dt) <= 0) clear();
    },
  };
}

/** 開場卡：關掉後 resolve。 */
export function playIntro() {
  $('intro-time').textContent = INTRO.time;
  $('intro-lines').replaceChildren(...INTRO.lines.map((t) => make('p', '', t)));
  $('intro-call').textContent = INTRO.call;
  $('intro').hidden = false;
  $('intro-go').focus();
  return new Promise((resolve) => {
    $('intro-go').onclick = () => {
      $('intro').hidden = true;
      $('intro-go').blur();
      resolve();
    };
  });
}
