// 主線故事：把停在半途的首班車一站一站接回家，同時拼出 04:12 那晚發生的事。
// 這裡只有文字和進度的計算，不碰 DOM（畫面在 storyView.js），可以單獨測試。
// 每一關的故事：call 進關時的對講機、cue 修到一半的反應（when 看關卡狀態；有好幾句就寫成陣列）、
// after 過關後引出下一關的話、next 下一關按鈕、record 找到的調度紀錄。沒寫故事的關卡照舊。
// 說話的人寫在 by（SPEAKERS 的代號），沒寫就是調度機 藍-01；after 可以換人說（afterBy）。

export const SPEAKERS = { '藍-01': '調度機 藍-01', '紫-08': '搬運機 紫-08', '橘-12': '補給亭 橘-12', '白-11': '巡檢機 白-11', '綠-20': '集光機 綠-20', '灰-03': '老維修機 灰-03' };
export const speakerOf = (id, part) => (part === 'after' && STORY[id].afterBy) || STORY[id].by || '藍-01';

/** 修到一半的話：[{ when, text }]。 */
export const cuesOf = (id) => [STORY[id]?.cue ?? []].flat();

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
    record: { time: '04:16:30', text: '手動切離上層主電源，保留各街區的充電座和照明。操作：藍-01。', from: '備援切換箱' },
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
    record: { time: '04:15:50', text: '充電座的電力剩四分鐘。藍-01 請求切離主電源，呼叫三次，沒有人回應。', from: '冷藏櫃的對講紀錄' },
  },
  // 第 3 區：首班車要開上外壁，得先知道前面沒有車（3-1）、有人看過軌道（3-2）、軌道有電（3-3）、燈號看得到（3-4）
  '3-1': {
    call: '首班車在等訊號。前面有沒有別的車，要遠站告訴我才知道。昨晚那一震，天線就偏掉了。',
    cue: { when: (s) => s.turns >= 4, text: '雜訊變了。我一直在聽，你慢慢轉。' },
    after: '聽到了！遠站說前面沒有別的車。不過外壁的軌道要先有人看過，巡檢機 白-11 卻被關在艙門裡面。',
    next: '去看氣密艙門',
    record: { time: '04:11:20', text: '遠站問：新轉子對位確認了嗎？轉軌站答：照粉筆記號，對好了。', from: '天線的通話紀錄' },
  },
  '3-2': {
    by: '白-11',
    call: '我是巡檢機 白-11，在門的另一邊。門一關氣壓就掉，我出不去。軌道要我看過，首班車才能開。',
    cue: { when: (s) => s.fails > 0 && !s.fixed, text: '氣壓又掉了。我聽得到漏氣聲，可是分不出是哪一段。' },
    after: '我出來了！軌道沒有斷，可是一點電都沒有。這段的電來自光電農場，綠-20 那邊一定出事了。',
    next: '去光電農場',
    record: { time: '04:12:20', text: '外壁艙門自動封閉。集光機群十台來不及進來，留在外面。', from: '艙門控制盤' },
  },
  '3-3': {
    by: '綠-20',
    call: '這裡是綠-20！太陽板一直轉過頭，我們十台輪流推了一整晚，還是對不準光。軌道的電就是從這裡來的。',
    cue: { when: (s) => s.runs > 0 && !s.fixed && !s.run, text: '還是不行……昨晚摸黑搶修，我們可能把齒輪裝混了。' },
    after: '對準了！電送出去了，外壁的軌道亮了。可是前面的燈號一半是暗的，列車看不到路，不敢開。',
    next: '去看外壁燈號',
    record: { time: '04:14:40', text: '校時訊號中斷，太陽板改成手動。集光機群回報：我們會撐著。', from: '太陽板控制台' },
  },
  '3-4': {
    by: '白-11',
    call: '軌道我看過了，沒問題，就差這排燈號。一半不亮，還時好時壞，這樣我不能放行。',
    cue: { when: (s) => s.tests > 0 && !s.fixed, text: '有的在閃，有的完全不亮……看起來不只一個地方壞掉。' },
    after: '首班車開上外壁了！再過去就是轉軌站。昨晚的事是從那裡開始的。七號，我們去把它弄清楚。',
    afterBy: '藍-01',
    next: '去轉軌站',
    record: { time: '04:12:05', text: '轉軌站：新舊轉子接合。相位錶讀數欄：沒有填。', from: '燈號盤的備份' },
  },
  // 第 4 區：04:12 的真相（4-1），和畫錯記號的灰-03 一起把電送出去（4-2）
  '4-1': {
    call: '到了，昨晚就是從這裡開始的。兩個轉子一接合就跳脫，我到現在還不知道為什麼。',
    cue: [
      { when: (s) => s.readings > 0, text: '這個錶昨晚也在這裡。可是紀錄上，它的讀數那一欄是空的。' },
      { when: (s) => s.chalkNoted, text: '粉筆記號對齊了，錶卻還差一格？……昨晚就是這樣接上去的。' },
    ],
    after: '那個記號是我畫的。我是灰-03，差了一格，自己沒看出來。七號，讓我幫忙吧，隔壁的離合器還在打滑。',
    afterBy: '灰-03',
    next: '去看離合器組',
    record: { time: '04:12:04', text: '相位錶自動記錄：新舊轉子差一格。沒有人在看。', from: '相位錶的記錄紙' },
  },
  '4-2': {
    by: '灰-03',
    call: '離合器要一層一層拆，照順序裝回去。架上的備品是我放的，不過別只聽我說，每一片都量過再裝。',
    cue: { when: (s) => s.bin.length > 0, text: '這片真的太薄了，換下來是對的。它轉了那麼久，可以休息了。' },
    after: '首班車開進轉軌站了！昨晚我呼叫三次，沒有人回應。今天你們都在。再來要靠轉軌橋，送它上主線。',
    afterBy: '藍-01',
    next: '去看轉軌橋',
    record: { time: '04:10:30', text: '人手不足，請退役的灰-03 回來畫對位記號。複查欄：空白。', from: '離合器的工作單' },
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

/** 首班車現在在等什麼：[連續修好幾關以後, 說明]。 */
const STATUS = [
  [0, '首班車停在七號月台外面，進不來。'],
  [1, '首班車滑到月台邊，等閘門打開。'],
  [2, '首班車停在七號月台，等貨運層的備用電池。'],
  [8, '首班車換好電池，停在貨運層，等遠站的訊號。'],
  [9, '首班車停在貨運層，等巡檢機看過外壁的軌道。'],
  [10, '首班車停在貨運層，等外壁的軌道有電。'],
  [11, '首班車停在貨運層，等外壁的燈號。'],
  [12, '首班車開上外壁，等轉軌站修好。'],
  [13, '首班車停在外壁，等轉軌站送電。'],
  [14, '首班車開進轉軌站，停在轉軌橋前面。前面的路還在施工，敬請期待。'], // 4-3 還沒做
  [16, '首班車停在轉軌站，等零號月台。'],
  [19, '首班車抵達零號月台。'],
];

/**
 * 線路圖：{ segments: [{ id, x0, x1, lit }], train: 列車位置, status }，位置是 0–1，一區佔一樣寬。
 * 第 1 區修好 1-1 列車滑到月台邊、1-2 靠站；之後整區修好才往前一站。
 * 轉軌站例外：修好 4-2 就開進站，停在轉軌橋前面（半格）。
 */
export function lineView(done) {
  const run = repairedRun(done);
  const w = 1 / AREAS.length;
  const segments = AREAS.flatMap((a, i) => a.levels.map((id, k) => ({
    id, x0: (i + k / a.levels.length) * w, x1: (i + (k + 1) / a.levels.length) * w, lit: ORDER.indexOf(id) < run,
  })));
  let areas = 0;
  for (let n = 0; areas < AREAS.length && run >= n + AREAS[areas].levels.length; areas++) n += AREAS[areas].levels.length;
  const atBridge = areas === 3 && run >= ORDER.indexOf('4-2') + 1;
  const stop = atBridge ? 3.5 : run >= 2 ? Math.max(1, areas) : run / 2;
  let status = [...STATUS].reverse().find(([from]) => run >= from)[1];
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

/** 修好 4-1 才拼得出來的結論；還沒修好是 null。 */
export const truth = (done) => (done.includes('4-1') ? '真相：對位只看粉筆記號，沒有人看相位錶，差一格就接上了。' : null);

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
