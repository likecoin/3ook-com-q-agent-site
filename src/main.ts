import { track } from './analytics';
import './shell.css';
import './titles/q-agent/theme.css';
import title from './titles/q-agent/title.json';
import booksTsv from './titles/q-agent/books.tsv?raw';
import episodesTsv from './titles/q-agent/episodes.tsv?raw';
import castData from './titles/q-agent/cast.json';
import stickers from '../public/titles/q-agent/stickers/stickers.json';
import festiveStickers from '../public/titles/q-agent/stickers/festive/stickers.json';
import { renderSVG } from 'uqr';
import { IC, svg, shelfSvg } from './icons';

type Sticker = { file: string; name: string; emoji: string };
type Tab = 'stickers' | 'intro' | 'books';
type Placement = 'card' | 'help';
type Pack = typeof title.stickerPacks[number] & { stickers: Sticker[] };

// Absolute, because choosing a pack changes the address and relative image paths would follow it.
const root = new URL(document.documentElement.dataset.root ?? import.meta.env.BASE_URL, location.href).href;
const base = `${root}titles/${title.slug}`;
const app = document.getElementById('app')!;

const books = booksTsv.trim().split('\n').map(l => {
  const [id, vol, full] = l.split('\t');
  const name = full.replace(/^Q版特工\s*(合冊 Volume [\d-]+：|\d+[：\s]*)/, '').trim();
  return { id, vol, name };
}).sort((a, b) => parseInt(a.vol) - parseInt(b.vol));
const omnibus = books.filter(b => b.vol.includes('-'));
const singles = books.filter(b => !b.vol.includes('-'));

// Library CTA runs until the end of libraryOpenUntil (HK time); afterwards it becomes a plain "read on 3ook" link.
const libraryOpen = Date.now() < new Date(`${title.libraryOpenUntil}T23:59:59+08:00`).getTime();
// utm_content names the link, so each button can be told apart down to the Android install referrer.
const utm = (url: string, content: string) => `${url}${url.includes('?') ? '&' : '?'}utm_source=q-agent-site&utm_medium=website&utm_campaign=${title.campaign}&utm_content=${content}`;
// Books stay readable through libraryOpenUntil (HK) and come down in the early hours of the next day.
const off = new Date(`${title.libraryOpenUntil}T12:00:00+08:00`); off.setUTCDate(off.getUTCDate() + 1);
const [mm, dd] = [off.getUTCMonth() + 1, off.getUTCDate()];
const deadline = `${mm} 月 ${dd} 日凌晨下架`;
const brand = `<img class="qa-3ook" src="${root}brand/3ook.svg" alt="3ook.com" />`;
const ctaHref = (content: string) => utm(libraryOpen ? 'https://3ook.com/plus' : title.seriesSearch, content);
const bookHref = (id: string, content: string) => utm(`https://3ook.com/library/${id}`, content);

const tabs: [Tab, string, string | null, string | null][] = [
  ['stickers', '貼紙', IC.stickerO, IC.sticker],
  ['intro', '介紹', IC.introO, IC.intro],
  ['books', '書目', null, null],
];

function chrome(): string {
  return `
  <header class="qa-sticky" id="sticky" aria-hidden="true">
    <img class="qa-sticky__logo" src="${base}/art/logo.webp" alt="" />
    <div class="qa-sticky__text">
      <div class="qa-sticky__title">${libraryOpen ? `《${title.name}》限時暢讀` : `《${title.name}》全套 44 集`}</div>
      ${libraryOpen ? `<div class="qa-sticky__date">${deadline}</div>` : ''}
    </div>
    <a class="btn btn--on-dark btn--sm" href="${ctaHref('cta-sticky')}">${brand}${libraryOpen ? '成為圖書館會員' : '去讀'}</a>
  </header>
  <section class="qa-banner"><div class="qa-banner__inner">
    <img class="qa-banner__hero" src="${base}/art/hero-q46.webp" alt="" />
    <div class="qa-banner__text">
      <p class="qa-banner__name">《${title.name}》</p>
      <p class="qa-banner__byline">${title.author} 著・${title.publisher}</p>
      ${libraryOpen ? `
      <h1 class="qa-banner__title">全套 44 集<br><em>限時</em>暢讀</h1>
      <p class="qa-banner__sub">全套收錄在<br>3ook.com 圖書館</p>
      <span class="qa-deadline">${deadline}</span><br>
      <a class="btn btn--on-dark qa-banner__cta" id="cta" href="${ctaHref('cta-banner')}">${brand}成為圖書館會員${svg(IC.arrow)}</a>` : `
      <h1 class="qa-banner__title">全套 44 集</h1>
      <a class="btn btn--on-dark qa-banner__cta" id="cta" href="${ctaHref('cta-banner')}">${brand}在 3ook.com 讀${svg(IC.arrow)}</a>`}
    </div>
    <img class="qa-banner__logo" src="${base}/art/logo.webp" alt="${title.name}" />
  </div></section>
  <main class="page" id="page"></main>
  <nav class="tabbar"><div class="tabbar__pill" id="tabs"></div></nav>
  ${packs.map(packDialogs).join('')}`;
}

// WhatsApp only takes animated packs from an app, so the button hands the pack to the 3ook.com app:
// the link opens the app (or its store page when missing), and the app adds the pack without any sticker UI.
// Desktop readers get a QR code to scan with their phone.
const packStickers: Record<string, Sticker[]> = { '': stickers, festive: festiveStickers };
const packs: Pack[] = title.stickerPacks.map(p => ({ ...p, stickers: packStickers[p.id] }));
// The first pack has no id, so its link names and dialog ids stay as they were.
const packKey = (pack: Pack, name: string) => pack.id ? `${name}-${pack.id}` : name;
const wa = (pack: Pack, placement: string) => utm(`https://3ook.com/account?sticker_whatsapp=${pack.whatsappPack}`, `${packKey(pack, 'sticker-whatsapp')}-${placement}`);
const waButton = (pack: Pack, placement: Placement) => `<a class="btn btn--block" data-sticker="whatsapp" data-pack="${pack.whatsappPack}" data-placement="${placement}" href="${wa(pack, placement)}">${svg(IC.sticker)}加入 WhatsApp</a>`;
const signalButton = (pack: Pack, placement: Placement) => pack.signalPack
  ? `<a class="btn btn--block" data-sticker="signal" data-pack="${pack.whatsappPack}" data-placement="${placement}" href="${pack.signalPack}">一按加入整套</a>`
  : '<span class="btn btn--ghost btn--block btn--disabled">一按加入整套（準備中）</span>';
const waQR = (pack: Pack) => `data:image/svg+xml,${encodeURIComponent(renderSVG(wa(pack, 'qr'), { border: 2 }))}`;

function packDialogs(pack: Pack): string {
  return `
  ${helpDialog(packKey(pack, 'wa-help'), '如何加入 WhatsApp 貼紙', `
    <ol class="qa-steps t-sm">
      <li>按「加入 WhatsApp」，會打開 3ook.com App</li>
      <li>未安裝 App 的話，會先前往 <a href="${utm('https://3ook.com/app', 'sticker-app-link')}" target="_blank" rel="noopener">App Store／Google Play</a>；安裝後返回此頁再按一次</li>
      <li>WhatsApp 會問是否加入貼紙，按「加入」</li>
    </ol>
    <div class="qa-qr"><img class="qa-qr__code" src="${waQR(pack)}" alt="加入 WhatsApp 貼紙的 QR code" /><p class="t-xs">用電腦看？用手機掃描這個 QR code。</p></div>
    ${waButton(pack, 'help')}`)}
  ${helpDialog(packKey(pack, 'signal-help'), '如何加入 Signal 貼紙', `
    <p class="qa-steps t-sm" style="padding:0">Signal 會打開，按「安裝」，整套貼紙就加好。</p>
    ${signalButton(pack, 'help')}`)}`;
}

function helpDialog(id: string, heading: string, body: string): string {
  return `
  <dialog class="dialog" id="${id}" aria-labelledby="${id}-title"><div class="dialog__body">
    <form class="dialog__head" method="dialog">
      <h2 class="dialog__title" id="${id}-title">${heading}</h2>
      <button class="btn btn--plain btn--icon" aria-label="關閉">${svg(IC.close)}</button>
    </form>${body}
  </div></dialog>`;
}
const helpButton = (id: string) => `<button class="btn btn--ghost btn--xs" type="button" data-open-help="${id}">使用說明</button>`;

// One pack shows at a time, so adding packs lengthens the picker, not the page.
// Each pack has its own page (/festive/, /daily/; see vite.config.ts) to share, with its own link preview.
const packURL = (pack: Pack) => new URL(`${pack.path}/`, root).href;
let currentPack = packs.find(p => p.path === document.documentElement.dataset.pack) ?? packs[0];

function packPicker(): string {
  return `
      <div class="qa-packs" role="group" aria-label="選擇貼紙">
        ${packs.map(p => `
        <button class="qa-pack" type="button" data-select-pack="${p.whatsappPack}" aria-pressed="${p === currentPack}">
          <img src="${base}/stickers/${p.cover}" alt="" />
          <span class="qa-pack__name">${p.name}</span>
          <span class="t-xs">${p.stickers.length} 張</span>
        </button>`).join('')}
      </div>`;
}

function stickersTab(): string {
  const pack = currentPack;
  return `
    <section class="section">
      <div class="section__head"><h2 class="t-h2 qa-h" style="margin:0">選一套貼紙</h2><span class="t-xs">免費・會動</span></div>
      ${packPicker()}
    </section>
    <section class="section" style="padding-top:16px">
      <div class="section__head"><h2 class="t-h2 qa-h" style="margin:0">加入「${pack.name}」</h2><button class="btn btn--ghost btn--xs" type="button" data-share>${svg(IC.share)}<span aria-live="polite">分享這套</span></button></div>
      <div class="qa-get-row">
        <div class="card qa-get">
          <div class="qa-get__head"><span class="qa-get__badge wa">WhatsApp</span>${helpButton(packKey(pack, 'wa-help'))}</div>
          ${waButton(pack, 'card')}
        </div>
        <div class="card qa-get">
          <div class="qa-get__head"><span class="qa-get__badge signal">Signal</span>${helpButton(packKey(pack, 'signal-help'))}</div>
          ${signalButton(pack, 'card')}
        </div>
      </div>
    </section>
    <section class="section" style="padding-top:16px">
      <div class="qa-grid" style="gap:10px">
        ${pack.stickers.map(s => `
        <figure class="card qa-sticker" style="margin:0">
          <div class="qa-sticker__img"><img src="${base}/stickers/${s.file}" alt="${s.name}" loading="lazy" /></div>
          <figcaption class="qa-sticker__name">${s.name}</figcaption>
        </figure>`).join('')}
      </div>
    </section>`;
}

function selectPack(id: string) {
  currentPack = packs.find(p => p.whatsappPack === id) ?? currentPack;
  history.replaceState(null, '', packURL(currentPack));
  document.title = currentPack.shareTitle;
  const scrolled = document.querySelector('.qa-packs')?.scrollLeft ?? 0;
  document.getElementById('page')!.innerHTML = stickersTab();
  document.querySelector('.qa-packs')!.scrollLeft = scrolled;
  document.querySelector<HTMLElement>(`[data-select-pack="${currentPack.whatsappPack}"]`)!.focus({ preventScroll: true });
}

async function sharePack(button: HTMLElement) {
  const pack = currentPack;
  const url = packURL(pack);
  track('qagent_pack_share', { pack_id: pack.whatsappPack });
  // Phones get the share sheet; computers copy the link.
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    await navigator.share({ title: pack.shareTitle, url }).catch(() => {});
    return;
  }
  const label = button.querySelector('span')!;
  try {
    await navigator.clipboard.writeText(url);
    label.textContent = '已複製連結';
    setTimeout(() => { label.textContent = '分享這套'; }, 2000);
  } catch {
    prompt('複製連結', url);
  }
}

// Facts checked against the EPUB text (see the wiki notes in the PR).
const episodes = episodesTsv.trim().split('\n').map(l => {
  const [vol, year, name] = l.split('\t');
  return { vol: parseInt(vol), year, name };
});

type CastItem = { label: string; text: string; sub: string[] };
const castItems = (items: CastItem[]) => `<ul class="qa-more">${items.map(i =>
  `<li>${i.label ? `<b>${i.label}：</b>` : ''}${i.text}${i.sub.length ? `<ul>${i.sub.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>`;
const castMore = (name: string) => {
  const entry = castData.main.find(c => c.name === name);
  return entry ? `<details class="qa-cast__more"><summary>更多<span class="qa-spoiler-tag">有劇透</span></summary>${castItems(entry.items)}</details>` : '';
};
// Supporting characters, in reading order.
const castGroupOrder = ['阿Wing 的家人和師門', '組織裏的其他同伴', '其他配角', '主要對手'];
const castGroups = castGroupOrder.map(t => castData.groups.find(g => g.title === t)).filter(g => g !== undefined);

const cast: [string, string][] = [
  ['阿Wing', '系列主角，也是敘述者。對外身分是攝影師，喜歡讀詩，每天早上要喝一盒紙包奶，常到九龍城的茶餐廳吃蛋撻、喝凍奶茶少甜。自言學武「博雜而不專精」：太極、八卦柔身掌、輕功「梯雲縱」、彈指神通、大力鷹爪都會，暗器是阿漆教的，阿漆用飛刀，他用流星鏢。'],
  ['阿漆', '阿Wing 的小學同學和師兄弟，也是引薦他入行的人。以飛刀為武器，擲刀前總會先摸一下鬢腳。志願是做一個成功的「豬肉佬」。'],
  ['露絲', '第 3 集以記者身分登場，後來加入組織，成為「情報組的皇牌」，擅長電腦和駭客技術。'],
  ['真生', '阿Wing 的小學同學，前警務人員。第 6 集重遇阿Wing，後來成為他的女朋友。作者說：「真生甫出場，已是光彩照人……阿Wing、作者、讀者都愛上她。」'],
  ['M', '阿Wing 的上司，辦公室在十八樓，掛着「難得糊塗」的字畫。阿Wing 形容他「有功上司領，有黑鍋下屬揹」。'],
  ['Ada', 'M 的「美艷秘書」，一直追求阿Wing。第 9 集 M 硬把她塞給阿Wing，兩人扮新婚夫婦，參加蜜月旅行團到南韓。'],
  ['阿Ken', '「組織裏最胖、最資深的特工」，愛說笑話，貪生怕死。第 44 集臥底做便利店店長。'],
  ['金大芝', '第 9 集登場的北韓特工，綽號「辣手毒魔」，擅長用毒，也用蜈蚣、蛇等毒蟲作武器。阿Wing 叫她「我的死對頭」。'],
  ['R', '第 12 集起暫代 M 領導阿Wing 那一組。'],
];

const awards = [
  '第 13 集《鴉殺》獲第四屆全國偵探小說最佳懸疑獎，並曾改編成舞台劇',
  '2003 年香港教育城「十本好讀」，系列有三本入選前十名',
  '第 29 集《暗域狙擊》獲第十二屆香港中文文學雙年獎（兒童少年文學組）',
  '第 32 集《奪寶殺機》獲第六屆全國偵探小說大賽三等獎',
  '第 35 集《元朗故事》獲第二十八屆中學生好書龍虎榜「十本好書」，梁科慶同屆獲選「中學生最喜愛作家」',
  '2019 年香港書展以推理及科幻為主題，梁科慶入選主題年度作家',
];

function introTab(): string {
  const years = [...new Set(episodes.map(e => e.year))];
  return `
    <section class="section">
      <div class="qa-agent qa-agent--sticker">
        <img src="${base}/stickers/s18.webp" alt="" />
        <h3>阿Wing</h3>
        <p>戴眼鏡、喜歡讀詩，每天早上必飲一盒紙包奶。</p>
        <span class="tag">特工</span><span class="tag">讀詩</span><span class="tag">紙包奶</span>
      </div>
      <blockquote class="qa-quote">「比張達明英俊，較黎明遜色少許。」<cite>—— 阿Wing 說自己的樣貌</cite></blockquote>
    </section>
    <section class="section">
      <h2 class="t-h2 qa-h" style="margin:0 0 8px">阿Wing 是誰？</h2>
      <p class="t-body">阿Wing 隸屬「一個由多國政府協議產生的組織」，是「特別職務工作員，簡稱特工」。故事由他以第一人稱敘述，有推理，也有少許科幻，更有很多香港日常：茶餐廳、紙包奶、九龍城的街道。梁科慶說，最初的靈感部分來自 007：「James Bond可以長青，阿Wing為何不可？」</p>
      <p class="t-body">第一個任務，阿Wing 扮成送外賣的夥計，把一塊化石放進印着「鴻記茶餐廳」的膠袋，站在海底隧道口等巴士。</p>
    </section>
    <section class="section">
      <h2 class="t-h2 qa-h" style="margin:0 0 12px">主要人物</h2>
      <p class="qa-spoiler">⚠️ 爆雷警告：「更多」和下面的人物資料，寫到不少後來集數的情節。未看完全套的話，可以先跳過。</p>
      <ul class="qa-cast">${cast.map(([n, d]) => `<li><b>${n}</b><p>${d}</p>${castMore(n)}</li>`).join('')}</ul>
      ${castGroups.map(g => `
      <details class="qa-eps">
        <summary>${g.title}<span class="qa-spoiler-tag">有劇透</span></summary>
        <ul class="qa-people">${g.people.map(c => `<li><b>${c.name}</b>${castItems(c.items)}</li>`).join('')}</ul>
      </details>`).join('')}
    </section>
    <section class="section">
      <h2 class="t-h2 qa-h" style="margin:0 0 12px">出版年曆表</h2>
      <ol class="qa-timeline">${years.map(y => `
        <li><span class="qa-timeline__year">${y}</span><span>${episodes.filter(e => e.year === y).map(e => `<span class="qa-timeline__ep"><b>${e.vol}</b>${e.name}</span>`).join('')}</span></li>`).join('')}
      </ol>
    </section>
    <section class="section">
      <h2 class="t-h2 qa-h" style="margin:0 0 8px">神秘的組織</h2>
      <p class="t-body">書中從來沒有寫出組織的名字，只知道它「不受任何政府管轄，卻為各國效力」。據點遍布日內瓦、費城、開羅和曼谷；任務有時用電話派，有時用光碟，甚至用信鴿。科研部門的發明包括手錶暗格裏的解毒劑 V38、錄影眼鏡、唇膏飛針，還有一個月後就變成白紙的特製護照。</p>
    </section>
    <section class="section">
      <h2 class="t-h2 qa-h" style="margin:0 0 8px">由六個短篇開始</h2>
      <p class="t-body">突破出版社的編輯最初想出一本從科學角度探討信仰的書，讀者是中學生。梁科慶選了化石、飛碟教會、裹屍布、吸血殭屍等六個題材，後來覺得「與其一本正經地說道理，倒不如以故事形式包裝」，寫成六個特工短篇，就是第 1 集《極度任務》。</p>
      <p class="t-body">「阿Wing」原是作者一位舊上司的花名。作者從他身上取了三個特點：戴眼鏡、間歇性糊塗、心地善良。系列最初在《突破少年》月刊連載，頭幾集各自獨立；到第 6 集真生登場，故事開始有了長線。作者說：「我已沒法控制阿Wing，其他小說人物亦相繼失控。」</p>
    </section>
    <section class="section">
      <h2 class="t-h2 qa-h" style="margin:0 0 8px">每集都有詩</h2>
      <p class="t-body">阿Wing 喜歡讀詩，書中引過洛夫、北島、余光中、徐志摩、鄭愁予。梁科慶說，他故意在小說裏放新詩，因為小朋友不會自己去拿詩集。</p>
    </section>
    <section class="section">
      <h2 class="t-h2 qa-h" style="margin:0 0 8px">書外的故事</h2>
      <p class="t-body"><b>阿Wing 戒了煙酒。</b>頭一兩集的阿Wing 會喝啤酒，也想抽煙。後來梁科慶到中學演講，發現真的有許多小朋友在讀，於是讓阿Wing 戒了煙酒。</p>
      <p class="t-body"><b>人物都有原型。</b>第 31 集《死亡拍賣會》的人物全部取材自梁科慶的中學同學，Ada 等角色也有身邊朋友的影子。他說，角色會隨故事成長，慢慢脫離原型。</p>
      <p class="t-body"><b>一個不再偷東西的少年。</b>梁科慶在圖書館工作時，有個中學生來找他，說讀了他的書以後不再偷東西。書裏其實沒有直接教人不要偷東西。這個少年長大後在青年中心工作，用自己的經歷幫助邊緣青年。梁科慶說，寫作能寫到這樣，他覺得無憾。</p>
    </section>
    <section class="section">
      <h2 class="t-h2 qa-h" style="margin:0 0 8px">去過的地方</h2>
      <p class="t-body">二十多年來，阿Wing 到過百慕達三角、北韓、太空站，也在元朗的密林被殺手追殺，在便利店當大夜班臥底。</p>
    </section>
    <section class="section">
      <h2 class="t-h2 qa-h" style="margin:0 0 12px">獎項</h2>
      <ul class="qa-awards">${awards.map(a => `<li>${a}</li>`).join('')}</ul>
    </section>
    <div class="qa-endcta">
      <p>頭 12 集是四本合冊<br>從合冊 Volume 1–3 開始</p>
      <a class="btn" href="${bookHref(omnibus[0].id, 'intro-read')}">開始閱讀${svg(IC.arrow)}</a>
    </div>`;
}

function booksTab(): string {
  const book = (b: typeof books[number]) => `
    <a class="book" href="${bookHref(b.id, 'booklist')}">
      <div style="position:relative"><img class="book__cover" src="${base}/covers/v${b.vol}.webp" alt="" loading="lazy" /><span class="qa-vol">${b.vol.replace('-', '–')}</span></div>
      <div class="book__title">${b.name}</div>
    </a>`;
  const head = (label: string, note: string) =>
    `<div class="qa-shelf-head"><span class="t-sm" style="font-weight:600;color:var(--ui-text-highlighted)">${label}</span><span class="t-xs">${note}</span></div>`;
  return `
    <section class="section">
      <div class="section__head"><h2 class="t-h2 qa-h" style="margin:0">全套 44 集</h2>${libraryOpen ? `<span class="pill">限時暢讀・${mm}/${dd} 凌晨下架</span>` : ''}</div>
      ${head('合冊', `第 1–12 集・${omnibus.length} 本`)}
      <div class="qa-grid qa-grid--2">${omnibus.map(book).join('')}</div>
      ${head('單行本', `第 ${singles[0].vol}–${singles[singles.length - 1].vol} 集・${singles.length} 本`)}
      <div class="qa-grid">${singles.map(book).join('')}</div>
    </section>`;
}

function currentTab(): Tab {
  const t = location.hash.slice(1) as Tab;
  return tabs.some(([k]) => k === t) ? t : 'stickers';
}

function renderTab() {
  const tab = currentTab();
  document.getElementById('tabs')!.innerHTML = tabs.map(([k, label, o, f]) =>
    `<a class="tabbar__item" href="#${k}" ${k === tab ? 'aria-current="page"' : ''}>${o ? svg(k === tab ? f! : o) : shelfSvg}${label}</a>`).join('');
  document.getElementById('page')!.innerHTML = tab === 'stickers' ? stickersTab() : tab === 'intro' ? introTab() : booksTab();
  window.scrollTo(0, 0);
  track('qagent_tab_view', { tab });
}


app.innerHTML = chrome();

// Sticky CTA: on once the banner's CTA has scrolled off the top.
const sticky = document.getElementById('sticky')!;
new IntersectionObserver(([e]) => {
  const on = !e.isIntersecting && e.boundingClientRect.top < 0;
  sticky.classList.toggle('is-on', on);
  sticky.setAttribute('aria-hidden', String(!on));
}).observe(document.getElementById('cta')!);

// The help button is re-rendered with the tab, so its click is caught here.
document.addEventListener('click', (e) => {
  const target = e.target as Element;
  const sticker = target.closest<HTMLElement>('[data-sticker]');
  if (sticker) track('qagent_sticker_click', {
    channel: sticker.dataset.sticker!,
    placement: sticker.dataset.placement!,
    pack_id: sticker.dataset.pack!,
  });
  const selected = target.closest<HTMLElement>('[data-select-pack]');
  if (selected) selectPack(selected.dataset.selectPack!);
  const share = target.closest<HTMLElement>('[data-share]');
  if (share) void sharePack(share);
  const opener = target.closest<HTMLElement>('[data-open-help]');
  if (opener) (document.getElementById(opener.dataset.openHelp!) as HTMLDialogElement).showModal();
  // A dialog has no padding of its own, so a click on it alone is a click on the backdrop.
  else if (target instanceof HTMLDialogElement) target.close();
});

window.addEventListener('hashchange', renderTab);
renderTab();
// A shared pack may sit off the right edge of the picker.
const selectedPack = document.querySelector<HTMLElement>('.qa-pack[aria-pressed="true"]');
if (selectedPack) selectedPack.parentElement!.scrollLeft = selectedPack.offsetLeft - 16;
