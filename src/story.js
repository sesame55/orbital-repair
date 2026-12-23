// 主線故事：把停在半途的首班車一站一站接回家，同時拼出 04:12 那晚發生的事。
// 這裡只有文字和進度的計算，不碰 DOM（畫面在 storyView.js），可以單獨測試。
// 每一關的故事：call 進關時的對講機、cue 修到一半的反應（when 看關卡狀態）、
// after 過關後引出下一關的話、next 下一關按鈕、record 找到的調度紀錄。沒寫故事的關卡照舊。
// 說話的人寫在 by（SPEAKERS 的代號），沒寫就是調度機 藍-01；after 可以換人說（afterBy）。

export const SPEAKERS = { '藍-01': '調度機 藍-01', '紫-08': '搬運機 紫-08', '橘-12': '補給亭 橘-12' };
export const speakerOf = (id, part) => (part === 'after' && STORY[id].afterBy) || STORY[id].by || '藍-01';

export const INTRO = {
  time: '04:12',
  lines: [
    '昨晚 04:12，汐環的電力一段一段熄掉，列車全部停在半途。',
    '首班車停在七號月台外面，車上還有三十一位旅客。',
    '你是維修機 黃-07，大家叫你七號。今天本來是你退役的日子。',
  ],
  call: '還有維修機醒著嗎？七號？太好了。幫我把首班車接回家。',
};

export const STORY = {
  '1-1': {
    call: '我是調度塔的藍-01。首班車就停在窗外，月台沒電，它進不來。先看看那座控制箱。',
    cue: { when: (s) => s.powered, text: '供電回來了。你看窗外，首班車的燈亮了。' },
    after: '它滑到月台邊了。可是閘門沒有反應，列車不能靠站，旅客下不來。閘門就在隔壁。',
    next: '去看月台閘門',
    record: { time: '04:12:07', text: '七號月台失去供電。原因：上游異常，不是本站故障。', from: '控制箱' },
  },
  '1-2': {
    call: '三十一位旅客在車上坐了一整晚。閘門一點動靜也沒有，電應該是斷在哪裡了。',
    cue: { when: (s) => s.open, text: '門開了！走上月台，我讓列車靠過來。' },
    after: '大家都平安。不過列車撐了一晚，車上的電池耗光了。備用電池在樓上的貨運層，要搭升降平台上去。',
    next: '去搭升降平台',
    record: { time: '04:12:09', text: '首班車在七號月台外緊急煞停。旅客 31 名，全員平安。', from: '閘門配電櫃' },
  },
  '1-3': {
    call: '這座平台通往貨運層那一層。它一動就有怪聲，先別急著搭。',
    cue: { when: (s) => s.fixed, text: '安靜多了。站上來吧，上去拿電池。' },
    after: '上面那一層的主電源是停的，只剩緊急照明。這件事……我應該先告訴你。',
    next: '上樓看看',
    record: { time: '04:11:40', text: '開始切換供電：舊電網 → 新轉子電網。地點：轉軌站。', from: '平台控制台' },
  },
  '1-4': {
    call: '主電源暫時不能開。推車上有一顆備援電池，用它輪流送電給閘門和平台。',
    cue: { when: (s) => s.latched, text: '閘門卡住了，不用電也不會關。貨運層就在後面。' },
    after: '你看到那張紀錄了。主電源是我切的：不切，全城的充電座會一起熄掉。先去拿電池，那晚的事我會說完。',
    next: '進貨運層',
    record: { time: '04:16:30', text: '手動切離上層主電源，保留各街區的充電座和照明。操作：調度機 藍-01。', from: '備援切換箱' },
  },
  // 第 2 區：電池在最裡面的冷藏櫃，要經過機械臂、輸送帶、升降機才送得到列車，所以從出口往裡面一段一段修
  '2-1': {
    by: '紫-08',
    call: '我是搬運機 紫-08。列車要的電池在最裡面的冷藏櫃，要出來得靠這座升降機。可是它一升就歪。',
    cue: { when: (s) => s.lastTest?.result === 'tilt', text: '這四箱是昨晚停電時收進來的，重量標籤全沒了。只能看負載表。' },
    after: '站穩了，出口通了！再往裡面是輸送帶，貨箱老是走不到另一端。',
    next: '去看輸送帶',
    record: { time: '04:12:31', text: '貨運層失去供電。升降機停在半途，平台上的貨箱移位。', from: '升降機控制台' },
  },
  '2-2': {
    by: '紫-08',
    call: '昨晚升降機猛然停住，整條輸送帶都跟著震歪了。電池要從這裡過，箱子得直直走到底。',
    cue: { when: (s) => s.fails > 0 && !s.running, text: '就是這樣。我用推的推了一整晚，天亮前只搬完兩箱。' },
    after: '走到底了！前面是分揀機械臂。它從昨晚開始一直放錯籃子，電池經過它會被送到別的地方去。',
    next: '去看機械臂',
    record: { time: '04:12:06', text: '收到轉軌站的跳脫訊號，往下游逐段斷電。原因欄：空白。', from: '輸送帶控制台' },
  },
  '2-3': {
    call: '電池一出冷藏櫃就會交給這隻機械臂。昨晚電力斷斷續續，它醒來之後就不對勁了。',
    cue: { when: (s) => s.fails > 0 && !s.running, text: '還是不對。電池可不能讓它這樣放。' },
    after: '每一箱都放對了，往列車的路全通了。最後是冷藏櫃……等等，橘-12 在呼叫，聽起來很急。',
    next: '去救電池',
    record: { time: '04:13:20', text: '自動復電三次，三次都在轉軌站跳脫。停止重試。', from: '機械臂控制台' },
  },
  '2-4': {
    by: '橘-12',
    call: '我是補給亭 橘-12！列車要的電池就在這個冷藏櫃裡，櫃子越來越熱，再熱下去就不能用了。',
    cue: { when: (s) => s.cooling, text: '溫度在降了！電池保住了，我馬上送出去。' },
    after: '首班車動了！它開到貨運層就停下來等。前面的路況我看不到，遠站的訊號從昨晚就斷了。天線在外壁，要麻煩你爬上去。',
    afterBy: '藍-01',
    next: '上外壁',
    record: { time: '04:15:50', text: '全城充電座的電力剩四分鐘。藍-01 請求切離上層主電源，呼叫三次，沒有人回應。', from: '冷藏櫃的對講紀錄' },
  },
};

/** 首班車的路線：五站，每一站前面要修好哪些關卡（企劃中的也列進來，路線才看得到終點）。 */
export const AREAS = [
  { name: '七號月台', levels: ['1-1', '1-2', '1-3', '1-4'] },
  { name: '貨運層', levels: ['2-1', '2-2', '2-3', '2-4'] },
  { name: '外壁', levels: ['3-1', '3-2', '3-3', '3-4'] },
  { name: '轉軌站', levels: ['4-1', '4-2', '4-3', '4-4'] },
  { name: '零號月台', levels: ['5-1', '5-2', '5-3'] },
];
const ORDER = AREAS.flatMap((a) => a.levels);

/** 從頭算起連續修好幾關：線路要一段接一段，跳著修的不算。 */
export function repairedRun(done) {
  const i = ORDER.findIndex((id) => !done.includes(id));
  return i < 0 ? ORDER.length : i;
}

/**
 * 線路圖：{ segments: [{ id, x0, x1, lit }], train: 列車位置, status }，位置是 0–1，一區佔一樣寬。
 * 第 1 區修好 1-1 列車滑到月台邊、1-2 靠站；之後整區修好才往前一站。
 */
export function lineView(done) {
  const run = repairedRun(done);
  const w = 1 / AREAS.length;
  const segments = AREAS.flatMap((a, i) => a.levels.map((id, k) => ({
    id, x0: (i + k / a.levels.length) * w, x1: (i + (k + 1) / a.levels.length) * w, lit: ORDER.indexOf(id) < run,
  })));
  let areas = 0;
  for (let n = 0; areas < AREAS.length && run >= n + AREAS[areas].levels.length; areas++) n += AREAS[areas].levels.length;
  const stop = run >= 2 ? Math.max(1, areas) : run / 2;
  let status = `首班車停在${AREAS[Math.max(1, areas) - 1].name}。`;
  if (run === 0) status = '首班車停在七號月台外面，進不來。';
  else if (run === 1) status = '首班車滑到月台邊，等閘門打開。';
  else if (areas < 2) status = '首班車停在七號月台，等貨運層的備用電池。';
  else if (areas === 2) status = '首班車換好電池，停在貨運層，等遠站的訊號。';
  // 跳關玩過後面的：說清楚列車為什麼還在原地
  if (done.some((id) => ORDER.indexOf(id) > run)) status += `先修好 ${ORDER[run]}，線路才接得上。`;
  return { segments, train: stop * w, status };
}

/** 調度紀錄：依時間排列，拼出那晚的經過。還沒找到的只有關卡編號。 */
export function records(done) {
  const all = Object.entries(STORY).map(([id, s]) => ({ id, ...s.record }));
  const found = all.filter((r) => done.includes(r.id)).sort((a, b) => a.time.localeCompare(b.time));
  return { found, missing: all.filter((r) => !done.includes(r.id)).map((r) => r.id), total: all.length };
}

// ---------- 開場只在第一次播（存在瀏覽器） ----------
export const INTRO_KEY = 'orbital-repair.intro';

export function introSeen(storage) {
  try {
    return storage?.getItem(INTRO_KEY) === '1';
  } catch {
    return false;
  }
}

export function markIntroSeen(storage) {
  try {
    storage?.setItem(INTRO_KEY, '1');
  } catch {
    // 無痕模式或存不了：下次再播一次
  }
}
