const $ = (selector, root = document) => root.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean = value => String(value || '').replace(/<[^>]*>|\[x\]/gi, '').replace(/([#$])(?=\d)/g, '').trim();
const safeURL = value => {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; }
  catch { return ''; }
};
const ext = (url, text) => safeURL(url) ? `<a target="_blank" rel="noopener" href="${esc(safeURL(url))}">${esc(text)} ↗</a>` : '';
const state = {
  lang: localStorage.getItem('hs-language') === 'en' ? 'en' : 'zh',
  catalog: null, sets: [], rules: null, meta: {}, personal: {cards:{}, decks:{}},
  events: {}, busy: new Set(), filters: {sort:'series'}, page:0,
  metaFilters: {}, detail: null, importCandidate: null
};
const tr = (zh, en) => state.lang === 'en' ? en : zh;
const num = value => value == null ? '—' : Number(value).toLocaleString(tr('zh-CN','en-US'));
const pct = value => value == null ? '—' : Number(value).toFixed(1) + '%';
const dt = value => {
  const date = new Date(value || '');
  return Number.isNaN(+date) ? '—' : new Intl.DateTimeFormat(tr('zh-CN','en-GB'), {
    year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'
  }).format(date);
};
const shortDate = value => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(+date) ? '—' : new Intl.DateTimeFormat(tr('zh-CN','en-GB'), {month:'short',day:'numeric'}).format(date);
};
const badge = (value, cls='') => `<span class="badge ${cls}">${esc(value)}</span>`;
const icon = value => `<span class="icon" aria-hidden="true">${value}</span>`;
const btn = (action, text, value='', cls='') => `<button type="button" class="${cls}" data-action="${action}" data-value="${esc(value)}">${text}</button>`;
const options = (items, current) => items.map(([value,title]) =>
  `<option value="${esc(value)}"${String(value) === String(current ?? '') ? ' selected' : ''}>${esc(title)}</option>`).join('');
const select = (key, name, items, current) => `<label>${esc(name)}<select name="${key}">${options(items,current)}</select></label>`;
const empty = (text) => `<div class="empty">${esc(text)}</div>`;
const field = (key, name, value, type='text') => `<label>${esc(name)}<input name="${key}" type="${type}" value="${esc(value)}"${type==='number'?' min="0" max="999"':''}></label>`;
const classNames = {DEATHKNIGHT:['死亡骑士','Death Knight'],DEMONHUNTER:['恶魔猎手','Demon Hunter'],DRUID:['德鲁伊','Druid'],HUNTER:['猎人','Hunter'],MAGE:['法师','Mage'],PALADIN:['圣骑士','Paladin'],PRIEST:['牧师','Priest'],ROGUE:['潜行者','Rogue'],SHAMAN:['萨满祭司','Shaman'],WARLOCK:['术士','Warlock'],WARRIOR:['战士','Warrior'],NEUTRAL:['中立','Neutral'],DREAM:['梦境','Dream']};
const classIcons = {DEATHKNIGHT:'♜',DEMONHUNTER:'◈',DRUID:'❧',HUNTER:'➶',MAGE:'✦',PALADIN:'☀',PRIEST:'♢',ROGUE:'✧',SHAMAN:'ϟ',WARLOCK:'☾',WARRIOR:'⚔',NEUTRAL:'◇'};
const terms = {
  MINION:'随从',SPELL:'法术',WEAPON:'武器',LOCATION:'地标',HERO:'英雄',HERO_POWER:'英雄技能',
  COMMON:'普通',RARE:'稀有',EPIC:'史诗',LEGENDARY:'传说',FREE:'免费',
  BEAST:'野兽',DEMON:'恶魔',DRAGON:'龙',ELEMENTAL:'元素',MECHANICAL:'机械',MURLOC:'鱼人',
  NAGA:'纳迦',PIRATE:'海盗',QUILBOAR:'野猪人',TOTEM:'图腾',UNDEAD:'亡灵',DRAENEI:'德莱尼',
  ALL:'全部种族',BATTLECRY:'战吼',DEATHRATTLE:'亡语',TAUNT:'嘲讽',DIVINE_SHIELD:'圣盾',
  STEALTH:'潜行',RUSH:'突袭',CHARGE:'冲锋',DISCOVER:'发现',LIFESTEAL:'吸血',POISONOUS:'剧毒',
  WINDFURY:'风怒',REBORN:'复生',COMBO:'连击',CHOOSE_ONE:'抉择',OVERLOAD:'过载',SECRET:'奥秘',
  QUEST:'任务',TRADEABLE:'可交易',COLOSSAL:'巨型',TITAN:'泰坦',MAGNETIC:'磁力',DECK_START:'对战开始',
  SPELLPOWER:'法术伤害',FREEZE:'冻结',SILENCE:'沉默',OUTCAST:'流放',CORRUPT:'腐蚀',
  DREDGE:'探底',INFUSE:'注能',EXCAVATE:'发掘',FORGE:'锻造',QUICKDRAW:'快枪',MINIATURIZE:'微缩',
  TOURIST:'游客',STARSHIP:'星舰',STARSHIP_PIECE:'星舰组件',IMBUE:'灌注',KINDRED:'同类'
};
const titleCase = id => String(id || '—').toLowerCase().replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
const term = id => tr(terms[id] || titleCase(id), titleCase(id));
const classes = card => card.classes?.length ? card.classes : [card.cardClass || 'NEUTRAL'];
const races = card => card.races?.length ? card.races : card.race ? [card.race] : [];
const keywords = card => card.mechanics || [];
const className = id => tr(...(classNames[id] || [titleCase(id),titleCase(id)]));
const setName = id => { const row = state.sets.find(s=>s[0]===id); return row ? tr(row[1],row[2]) : titleCase(id); };
const name = card => tr(card.zh || card.name,card.name);
const rankName = id => ({
  all:tr('全段位','All ranks'),legend:tr('传说','Legend'),diamond:tr('钻石至传说','Diamond to Legend'),
  diamond_to_legend:tr('钻石至传说','Diamond to Legend')
}[id] || id || '—');
const sourceName = id => ({hsguru_decks:'HSGuru',hsguru_streamers:'HSGuru',hearthstone_decks:'Hearthstone-Decks.net',
  hearthstone_top_decks:'Hearthstone Top Decks',hsreplay:'HSReplay',vicious_syndicate:'Vicious Syndicate'}[id] || id || '—');
const labelMode = mode => mode==='wild' ? tr('狂野','Wild') : tr('标准','Standard');
const periodName = period => ({past_week:tr('过去 7 天','Past 7 days'),past_day:tr('过去 24 小时','Past 24 hours')}[period] ||
  (String(period).startsWith('patch_') ? tr('补丁 ','Patch ')+period.slice(6) : period || '—'));
const nav = () => [
  ['home','⌂',tr('工作台','Overview')],['library','▤',tr('卡牌图库','Card Library')],
  ['standard','⚔',tr('标准天梯','Standard Meta')],['wild','∞',tr('狂野天梯','Wild Meta')],
  ['collection','☆',tr('我的收藏','My Collection')]
];
const route = () => ['home','library','sets','standard','wild','collection'].includes(location.hash.slice(1).split('/')[0])
  ? location.hash.slice(1).split('/')[0] : 'home';

const CARD_KEY_RE = /^[A-Za-z0-9_]{1,120}$/;
const DECK_KEY_RE = /^[a-f0-9]{64}$/;
const DECK_CODE_RE = /^[A-Za-z0-9+/]{8,2048}={0,2}$/;

async function fetchGzipJson(path, noStore = false) {
  const response = await fetch(path, noStore ? { cache: 'no-store' } : {});
  if (response.status === 404) return null;
  if (!response.ok) throw Error(path + ' · HTTP ' + response.status);
  const buf = await response.arrayBuffer();
  const bytes = new Uint8Array(buf);
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream !== 'function') {
      throw Error('当前浏览器不支持 DecompressionStream(gzip)，请升级浏览器');
    }
    const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).json();
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

function decodeDeck(code) {
  if (typeof code !== 'string' || !DECK_CODE_RE.test(code)) {
    throw Error('Invalid base64 deck code');
  }
  const stripped = code.replace(/=+$/, '');
  const padded = stripped + '='.repeat((4 - (stripped.length % 4)) % 4);
  let bin;
  try {
    bin = atob(padded);
  } catch {
    throw Error('Invalid base64 deck code');
  }
  const raw = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i);
  let offset = 0;

  function read() {
    let result = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      if (offset >= raw.length) break;
      const byte = raw[offset++];
      result += (byte & 127) * (2 ** shift);
      if (byte < 128 && result <= 0x7fffffff) return result;
    }
    throw Error('Truncated/invalid Deckstring varint');
  }

  function count() {
    const n = read();
    if (n > 100) throw Error('Invalid Deckstring section size');
    return n;
  }

  if (read() !== 0 || read() !== 1) throw Error('Unsupported Deckstring version');
  const fmt = read();
  if (![1, 2, 3, 4].includes(fmt)) throw Error('Unsupported Deckstring format');
  const heroes = Array.from({ length: count() }, () => read());
  const cards = [];
  for (const copies of [1, 2, null]) {
    const n = count();
    for (let i = 0; i < n; i++) {
      const card = read();
      cards.push([card, copies !== null ? copies : read()]);
    }
  }
  const sideboards = [];
  if (offset < raw.length) {
    const flag = read();
    if (flag !== 0 && flag !== 1) throw Error('Invalid Deckstring sideboard flag');
    if (flag === 1) {
      for (const copies of [1, 2, null]) {
        const n = count();
        for (let i = 0; i < n; i++) {
          const card = read();
          const quantity = copies !== null ? copies : read();
          sideboards.push([card, read(), quantity]);
        }
      }
    }
  }
  const totalCards = cards.reduce((sum, [, q]) => sum + q, 0);
  const cardMap = new Map(cards);
  if (
    offset !== raw.length ||
    !heroes.length ||
    !heroes.every(Boolean) ||
    !cards.length ||
    totalCards < 25 ||
    totalCards > 40 ||
    cardMap.size !== cards.length ||
    cards.some(([card, q]) => !card || q < 1 || q > 40) ||
    sideboards.some(([card, owner, q]) => !card || q < 1 || q > 40 || !cardMap.has(owner))
  ) {
    throw Error('Invalid main deck or sideboard');
  }
  return { formatId: fmt, heroes, cards, sideboards };
}

async function deckId(deck) {
  const cmpTuple = (a, b) => (a[0] - b[0]) || (a[1] - b[1]) || ((a[2] || 0) - (b[2] || 0));
  const sortedCards = deck.cards.map(c => c.slice()).sort(cmpTuple);
  const sortedSideboards = deck.sideboards.map(s => s.slice()).sort(cmpTuple);
  const encoded = JSON.stringify([deck.heroes, sortedCards, sortedSideboards]);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(encoded));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

async function validPersonal(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.schema !== 1) {
    throw Error('Unsupported collection backup format');
  }
  const result = { schema: 1, cards: {}, decks: {} };
  for (const [section, pattern] of [['cards', CARD_KEY_RE], ['decks', DECK_KEY_RE]]) {
    const rows = value[section];
    if (!rows || typeof rows !== 'object' || Array.isArray(rows) || Object.keys(rows).length > 35000) {
      throw Error(`Invalid ${section} collection`);
    }
    for (const [key, row] of Object.entries(rows)) {
      if (!pattern.test(key) || !row || typeof row !== 'object' || Array.isArray(row)) {
        throw Error(`Invalid ${section} entry`);
      }
      if (section === 'cards') {
        const st = row.status || '';
        const fav = row.favorite ?? false;
        if (!['', 'owned', 'missing', 'golden'].includes(st) || typeof fav !== 'boolean') {
          throw Error('Invalid card collection marker');
        }
        result.cards[key] = { status: st, favorite: fav };
      } else {
        const deck = decodeDeck(row.code);
        if ((await deckId(deck)) !== key || !['standard', 'wild'].includes(row.mode)) {
          throw Error('Deck identity or format mismatch');
        }
        const limits = { title: 350, class: 32, note: 7000, lastUsed: 64 };
        const fav = row.favorite ?? false;
        if (
          Object.entries(limits).some(([f, lim]) => typeof (row[f] ?? '') !== 'string' || (row[f] ?? '').length > lim) ||
          typeof fav !== 'boolean'
        ) {
          throw Error('Invalid deck collection entry');
        }
        result.decks[key] = {
          title: row.title ?? '',
          class: row.class ?? '',
          note: row.note ?? '',
          lastUsed: row.lastUsed ?? '',
          code: row.code,
          mode: row.mode,
          favorite: fav,
          parsed: deck
        };
      }
    }
  }
  return result;
}

function loadPersonalRaw() {
  const empty = { schema: 1, cards: {}, decks: {} };
  if (window.StudioStorage) {
    return window.StudioStorage.getItem('hearthstone', 'personal', empty) || empty;
  }
  try {
    return JSON.parse(localStorage.getItem('studio:hearthstone:personal'))?.value || empty;
  } catch {
    return empty;
  }
}

function savePersonalRaw(value) {
  if (window.StudioStorage) {
    window.StudioStorage.setItem('hearthstone', 'personal', value);
  } else {
    localStorage.setItem('studio:hearthstone:personal', JSON.stringify({ value, updatedAt: new Date().toISOString() }));
  }
}

function stableEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

async function api(url, body) {
  if (url === 'cards' || url === 'standard' || url === 'wild') {
    return fetchGzipJson(`./data/${url}.json.gz`);
  }
  if (url === 'events') {
    try {
      const r = await fetch('./data/updates.json');
      if (!r.ok) return {};
      const data = await r.json();
      return data && typeof data === 'object' ? data : {};
    } catch {
      return {};
    }
  }
  if (url.startsWith('update/')) {
    const name = url.slice('update/'.length);
    if (!['cards', 'standard', 'wild'].includes(name)) throw Error('Unknown update target');
    await fetchGzipJson(`./data/${name}.json.gz`, true);
    return {
      level: 'ok',
      message: '静态模式已重新拉取最新快照（如需从上游抓取新数据，请运行 GitHub Actions 或 scripts/update-hearthstone.py）',
      at: new Date().toISOString()
    };
  }
  if (url === 'personal') {
    return validPersonal(loadPersonalRaw());
  }
  const current = await validPersonal(loadPersonalRaw());
  const next = JSON.parse(JSON.stringify(current));

  if (url === 'import-preview' || url === 'import') {
    const candidate = await validPersonal(body);
    const report = {};
    for (const section of ['cards', 'decks']) {
      const before = current[section];
      const incoming = candidate[section];
      let added = 0, conflicts = 0, same = 0;
      for (const k of Object.keys(incoming)) {
        if (!(k in before)) added++;
        else if (stableEqual(before[k], incoming[k])) same++;
        else conflicts++;
      }
      report[section] = { new: added, conflicts, same };
      next[section] = { ...incoming, ...before };
    }
    if (url === 'import-preview') return report;
    if (!stableEqual(next, current)) savePersonalRaw(next);
    return next;
  }

  if (url === 'card' || url === 'deck') {
    const section = url === 'card' ? 'cards' : 'decks';
    const key = body?.id;
    const pattern = url === 'card' ? CARD_KEY_RE : DECK_KEY_RE;
    if (typeof key !== 'string' || !pattern.test(key)) throw Error('Invalid entry identity');
    if (body?.remove === true) {
      delete next[section][key];
    } else {
      const updated = { ...(next[section][key] || {}), ...(body?.fields || {}) };
      const validated = (await validPersonal({ schema: 1, cards: {}, decks: {}, [section]: { [key]: updated } }))[section][key];
      const markers = section === 'cards' ? ['status', 'favorite'] : ['note', 'lastUsed', 'favorite'];
      if (markers.some(k => Boolean(validated[k]))) {
        next[section][key] = validated;
      } else {
        delete next[section][key];
      }
    }
    if (!stableEqual(next, current)) savePersonalRaw(next);
    return next;
  }

  throw Error('Unknown action: ' + url);
}
async function resource(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error(path+' · HTTP '+response.status);
  return response.json();
}
function announce(message, level='ok') {
  const box = $('#status');
  box.hidden = !message;
  box.dataset.level = level;
  box.textContent = message;
}

function setCatalog(data) {
  state.catalog = data;
  state.byId = new Map();
  state.byDbf = new Map();
  state.bySet = new Map();
  for (const card of data?.cards || []) {
    state.byId.set(card.id,card);
    state.byDbf.set(card.dbfId,card);
    if (card.collectible) {
      if (!state.bySet.has(card.set)) state.bySet.set(card.set,[]);
      state.bySet.get(card.set).push(card);
    }
  }
  state.orderedSets = [...state.sets.map(s=>s[0]), ...[...state.bySet.keys()].filter(k=>!state.sets.some(s=>s[0]===k))];
  state.searchIndex = new Map((data?.cards || []).map(card=>[card.id,
    [card.id,card.name,card.zh,clean(card.text),clean(card.zhText)].join(' ').toLowerCase()]));
}

function legality(card, mode) {
  if (!card.collectible || state.rules?.historicOnly.includes(card.set) || card.type==='HERO_POWER') return 'no';
  if (state.catalog?.bans?.[mode]?.includes(card.id)) return 'ban';
  if (mode==='wild') return 'yes';
  if (!state.rules || state.catalog.version !== state.rules.build) return 'unknown';
  if (state.rules.standardBanned.includes(card.id)) return 'ban';
  return state.rules.standardSets.includes(card.set) || state.rules.standardExtra.includes(card.id) ? 'yes' : 'no';
}
const ownership = value => ({
  owned:tr('已拥有','Owned'), missing:tr('缺少','Missing'), golden:tr('金卡','Golden')
}[value] || '');
const legalName = key => ({yes:tr('合法','Legal'),no:tr('不可构筑','Unavailable'),
  ban:tr('禁用','Banned'),unknown:tr('待核验','Unverified')}[key]);
const legalBadge = (card,mode) => {
  const result = legality(card,mode);
  return badge(labelMode(mode)+' · '+legalName(result),result==='yes'?'good':result==='ban'?'bad':'');
};

const artRoot = 'https://art.hearthstonejson.com/v1/';
const imageFile = (card,size,locale) => artRoot+'render/latest/'+locale+'/'+size+'x/'+encodeURIComponent(card.id)+'.png';
function thumb(card, type='render', premium=false) {
  const locale = tr('zhCN','enUS');
  const gold = 'https://hearthstone.wiki.gg/images/'+encodeURIComponent(card.id)+'_Premium1.png';
  if (type==='tile' || type==='cover') {
    const id = encodeURIComponent(card.id);
    const alternate = type==='tile' ? artRoot+'256x/'+id+'.webp' : '';
    const src = Object.values(featured).includes(card.id)
      ? './assets/set-covers/'+id+'.webp'
      : artRoot+(type==='cover'?'256x/':'tiles/')+id+'.webp';
    return `<img class="${type==='cover'?'set-art':'tile'}" src="${src}" alt="" loading="lazy" decoding="async" data-tile data-fallback="${alternate}">`;
  }
  const size = type==='large'?512:256;
  const src = premium ? gold : imageFile(card,size,locale);
  const secondary = !premium && locale!=='enUS' ? imageFile(card,size,'enUS') : '';
  const fallback = premium ? '' : artRoot+'256x/'+encodeURIComponent(card.id)+'.webp';
  return `<div class="art"><img class="render" src="${src}" alt="${esc(name(card))}"
    data-secondary="${secondary}" data-fallback="${fallback}" ${size===256?'loading="lazy"':''} decoding="async"><span class="no-art" hidden>${tr('暂无可加载图片','Image unavailable')}</span></div>`;
}
document.addEventListener('error',event=>{
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  if (image.hasAttribute('data-tile')) {
    if (image.dataset.fallback) {
      const fallback = image.dataset.fallback;
      delete image.dataset.fallback;
      image.src = fallback;
    } else { image.style.visibility='hidden'; }
    return;
  }
  if (!image.classList.contains('render')) return;
  const next = image.dataset.secondary || image.dataset.fallback;
  if (next) {
    delete image.dataset[image.dataset.secondary?'secondary':'fallback'];
    image.src = next;
  } else {
    image.hidden = true;
    image.nextElementSibling.hidden = false;
  }
},true);
const featured = {CORE:'CORE_EX1_116',BE:'BE_009',ESCAPEFROM_VIOLET_HOLD:'JAIL_509',CATACLYSM:'CATA_190h'};
function setCover(id, type) {
  const card = state.byId.get(featured[id]) || state.bySet.get(id)?.find(c=>c.type==='MINION'&&c.rarity==='LEGENDARY') || state.bySet.get(id)?.[0];
  return card ? thumb(card,type) : '';
}

function shell() {
  const current = route();
  document.documentElement.lang = tr('zh-CN','en');
  $('#sidebar').innerHTML = `<a class="brand" href="#home"><span class="brand-mark" aria-hidden="true">✦</span><span><strong>Hearthstone</strong><small>STUDIO</small></span></a>
    <nav class="nav" aria-label="${tr('导航','Navigation')}">${nav().map(([key,mark,label])=>
      `<a href="#${key}" ${(current===key || current==='sets'&&key==='library')?'aria-current="page"':''}>${icon(mark)}${label}</a>`).join('')}</nav>
    <div class="local"><span class="dot"></span>${tr('本地工作区','Local workspace')}</div>`;
  const title = nav().find(([key])=>key===current)?.[2] || tr('官方系列','Card Sets');
  $('#top').innerHTML = `<div class="crumb">Hearthstone Studio <span class="muted"> / </span> <b>${title}</b></div>
    <div class="top-actions">${btn('language',tr('English','简体中文'),'','quiet')}
    ${btn('refresh-cards',icon('↻')+tr('更新卡牌','Update cards'),'','quiet')}
    ${btn('refresh-meta',icon('↻')+tr('更新天梯','Update meta'))}</div>`;
  $('#footer').innerHTML = `${ext('https://hearthstonejson.com/','HearthstoneJSON')} · ${ext('https://api.kolodahearthstone.com/docs','Koloda API')} · ${tr('卡牌资料与图像 © Blizzard Entertainment','Card data and artwork © Blizzard Entertainment')}`;
  for (const key of ['cards','meta']) {
    for (const button of document.querySelectorAll(`[data-action="refresh-${key}"]`)) {
      button.disabled = state.busy.has(key);
      if (button.disabled) button.textContent = tr('更新中…','Updating…');
    }
  }
}

function deckGroups(snapshot) {
  return [...Object.values(snapshot?.groups?.ladder || {}).flat(),
          ...(snapshot?.groups?.stream || []), ...(snapshot?.groups?.published || [])];
}
function strength(row) {
  if (!row.games || row.wr==null) return -Infinity;
  const p = row.wr / 100;
  const n = row.games;
  const z = 1.96;
  const lower = (p+z*z/(2*n)-z*Math.sqrt((p*(1-p)+z*z/(4*n))/n))/(1+z*z/n);
  return 100*lower + 0.65*Math.log1p(row.use || 0);
}
const recentBy = d => Date.parse(d.played || d.listed || d.fetched) || 0;
const latest = mode => state.meta[mode]?.updated;
function home() {
  const links = [
    ['library','▤',tr('卡牌图库','Card Library'),num(state.catalog?.count),state.catalog?'Build '+state.catalog.version:'—'],
    ['standard','⚔',tr('标准天梯','Standard Meta'),num(new Set(deckGroups(state.meta.standard).map(d=>d.id)).size),shortDate(latest('standard'))],
    ['wild','∞',tr('狂野天梯','Wild Meta'),num(new Set(deckGroups(state.meta.wild).map(d=>d.id)).size),shortDate(latest('wild'))],
    ['collection','☆',tr('我的收藏','My Collection'),num(Object.values(state.personal.cards).filter(r=>r.favorite).length+
      Object.values(state.personal.decks).filter(r=>r.favorite).length),tr('卡牌与套牌收藏','Favorite cards and decks')]
  ];
  const top = deckGroups(state.meta.standard).filter(d=>d.scope==='ladder').sort((a,b)=>strength(b)-strength(a));
  const distinct = [...new Map(top.slice().reverse().map(d=>[d.archetype,d])).values()].reverse().slice(0,4);
  return `<section class="hero"><div class="hero-art" aria-hidden="true">
    <img src="./assets/images/hearthstone-hero.webp" alt="" width="1466" height="820" fetchpriority="high">
    </div><div class="hero-copy">
    <div class="eyebrow">${tr('个人炉石研究工作台','Personal Hearthstone workspace')}</div>
    <h1>Hearthstone Studio</h1><p class="subtitle">Personal Card Library &amp; Meta Research</p>
    <div class="controls"><a class="button primary" href="#library">${icon('▤')}${tr('浏览卡牌图库','Browse cards')}</a>
      <a class="button quiet" href="#standard">${tr('查看天梯','Explore the meta')} →</a></div></div></section>
    <div class="metrics">${links.map(([path,mark,title,count,meta])=>`<a href="#${path}" class="metric">
      <span class="metric-icon" aria-hidden="true">${mark}</span><b>${count}</b><small>${title} · ${meta}</small></a>`).join('')}</div>
    <div class="columns"><section class="panel"><div class="section-head"><h2>${tr('官方系列','Card Sets')}</h2><a href="#sets">${tr('查看全部','View all')} →</a></div>
    ${state.orderedSets.filter(id=>state.bySet.has(id)).slice(0,4).map(id=>`<a href="#library/${esc(id)}" class="subtle-row">
      ${setCover(id,'tile')}<span><b>${esc(setName(id))}</b><small>${esc(state.sets.find(r=>r[0]===id)?.[3] || '')}</small></span>
      <span class="muted">${num(state.bySet.get(id).length)} →</span></a>`).join('') || empty(tr('请先更新卡牌','Update the card catalog to begin'))}</section>
    <section class="panel"><div class="section-head"><h2>${tr('标准套牌精选','Standard Decks')}</h2><a href="#standard">${tr('查看天梯','View meta')} →</a></div>
    ${distinct.map(d=>`<div class="subtle-row"><span class="metric-icon">${icon(classIcons[d.class]||'◇')}</span>
      <span>${btn('deck',esc(d.title),keyForDeck(d),'linklike')}<small>${className(d.class)} · ${num(d.games)} ${tr('场','games')}</small></span>
      <b class="good">${pct(d.wr)}</b></div>`).join('') || empty(tr('请先更新天梯','Update meta data to begin'))}</section></div>
    <div class="fine muted" style="margin-top:14px">${tr('卡牌快照','Cards snapshot')} ${dt(state.catalog?.updated)} ·
      ${tr('标准','Standard')} ${dt(latest('standard'))} · ${tr('狂野','Wild')} ${dt(latest('wild'))}
      ${Object.entries(state.events).map(([key,event])=>`<br>${esc(key)} · ${dt(event.at)} · ${esc(eventLabel(event))}`).join('')}</div>`;
}

function setsPage() {
  const groups = new Map();
  for (const id of state.orderedSets) {
    if (!state.bySet.has(id)) continue;
    const group = state.sets.find(r=>r[0]===id)?.[3] || tr('其他','Other');
    if (!groups.has(group)) groups.set(group,[]);
    groups.get(group).push(id);
  }
  return `<div class="page-head"><h1>${tr('官方系列','Card Sets')}</h1><a class="button" href="#library">${tr('全部卡牌','All cards')}</a></div>
  ${[...groups].map(([group,ids])=>`<section><h2>${esc(typeof group==='string'&&group.includes(' / ')?group.split(' / ')[tr(0,1)]:group)}</h2>
    <div class="sets-grid">${ids.map(id=>{
      const cards = state.bySet.get(id);
      const counts = {};
      for (const c of cards) for (const cls of classes(c)) counts[cls] = (counts[cls]||0)+1;
      const distribution = Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([cls,n])=>className(cls)+' '+n).join(' · ');
      return `<a class="set-tile" href="#library/${esc(id)}">${setCover(id,'cover')}<b>${esc(setName(id))}</b>
        <small>${num(cards.length)} ${tr('张','cards')} · ${esc(distribution)}</small></a>`;
    }).join('')}</div></section>`).join('') || empty(tr('卡牌快照暂无数据','No card snapshot'))}`;
}

const all = () => ['',tr('全部','Any')];
const legalOptions = () => [all(),...['yes','no','ban','unknown'].map(key=>[key,legalName(key)])];
function library() {
  const f = state.filters;
  const cards = state.catalog?.cards || [];
  const values = (getter) => [...new Set(cards.flatMap(getter).filter(Boolean))].sort((a,b)=>term(a).localeCompare(term(b),tr('zh','en'))).map(id=>[id,term(id)]);
  return `<div class="page-head"><div><h1>${tr('卡牌图库','Card Library')}</h1>
    <p class="muted">${f.set ? esc(setName(f.set))+' · ' : ''}HearthstoneJSON ${state.catalog?.version || '—'} · ${tr('规则','Rules')} ${esc(state.rules?.patch)} (${esc(state.rules?.verified)})</p></div>
    <a class="button" href="#sets">${icon('▤')}${tr('按官方系列浏览','Browse card sets')}</a></div>
    ${state.catalog && state.rules && state.catalog.version!==state.rules.build ? `<p class="notice">${tr('卡牌版本已变化，标准卡池等待重新核验。','Card build changed. The Standard card pool needs review.')}</p>` : ''}
    <form id="card-filters" class="panel"><div class="searchbar">
      <input name="q" type="search" aria-label="${tr('搜索卡牌','Search cards')}" placeholder="${tr('搜索中英文卡名、卡牌效果或 ID','Search names, text, or card ID')}" value="${esc(f.q)}">
      <button type="reset" class="quiet">${tr('清除筛选','Clear filters')}</button></div>
    <details class="filters" ${state.filtersOpen?'open':''}><summary>${tr('筛选与排序','Filters and sorting')}</summary>
    <div class="filter-grid">
      ${select('set',tr('系列','Set'),[all(),...state.orderedSets.filter(id=>state.bySet.has(id)).map(id=>[id,setName(id)])],f.set)}
      ${select('class',tr('职业','Class'),[all(),...Object.keys(classNames).map(id=>[id,className(id)])],f.class)}
      ${select('type',tr('卡牌类型','Card type'),[all(),...values(c=>[c.type])],f.type)}
      ${select('rarity',tr('稀有度','Rarity'),[all(),...values(c=>[c.rarity])],f.rarity)}
      ${select('cost',tr('法力消耗','Mana cost'),[all(),...Array.from({length:11},(_,i)=>[i,i===10?'10+':i])],f.cost)}
      ${field('attack',tr('攻击力','Attack'),f.attack,'number')}
      ${field('health',tr('生命值','Health'),f.health,'number')}
      ${select('race',tr('种族','Minion type'),[all(),...values(races)],f.race)}
      ${select('keyword',tr('关键词','Keyword'),[all(),...values(keywords)],f.keyword)}
      ${select('standard',tr('标准合法性','Standard legality'),legalOptions(),f.standard)}
      ${select('wild',tr('狂野合法性','Wild legality'),legalOptions(),f.wild)}
      ${select('sort',tr('排序','Sort'),[['series',tr('系列与费用','Set and cost')],['mana',tr('费用升序','Mana ascending')],['manaDesc',tr('费用降序','Mana descending')],['name',tr('名称','Name')],['attack',tr('攻击力降序','Attack descending')],['health',tr('生命值降序','Health descending')]],f.sort)}
      <label><span>${tr('额外资料','Extended catalog')}</span><span><input name="tokens" type="checkbox" ${f.tokens?'checked':''}> ${tr('包含不可收藏卡','Include non-collectible')}</span></label>
    </div></details></form><div id="card-results"></div>`;
}
function cardTile(card) {
  const saved = state.personal.cards[card.id];
  return btn('card',`${thumb(card)}<div><b>${saved?.favorite?'☆ ':''}${esc(name(card))}</b>
    <small>${esc(classes(card).map(className).join(' / '))} · ${esc(card.cost == null?term(card.type):card.cost+' '+tr('费','mana'))}</small>${saved?.status?badge(ownership(saved.status)):''}</div>`,card.id,'card');
}
const matchesNum = (filter,value) => filter==null || filter==='' || Number(filter)===value;
function libraryResults() {
  const root = $('#card-results');
  if (!root) return;
  const f = state.filters;
  const q = (f.q || '').trim().toLowerCase();
  const out = (state.catalog?.cards || []).filter(c=>
    (f.tokens || c.collectible) && (!q || state.searchIndex.get(c.id).includes(q)) &&
    (!f.set || c.set===f.set) && (!f.class || classes(c).includes(f.class)) &&
    (!f.type || c.type===f.type) && (!f.rarity || c.rarity===f.rarity) &&
    (f.cost==='10'?c.cost>=10:matchesNum(f.cost,c.cost)) &&
    matchesNum(f.attack,c.attack) && matchesNum(f.health,c.health) &&
    (!f.race || races(c).includes(f.race)) && (!f.keyword || keywords(c).includes(f.keyword)) &&
    (!f.standard || legality(c,'standard')===f.standard) && (!f.wild || legality(c,'wild')===f.wild));
  const indices = new Map(state.orderedSets.map((id,i)=>[id,i]));
  const byMana = (a,b) => (a.cost ?? 1000)-(b.cost ?? 1000);
  const sorts = {series:(a,b)=>(indices.get(a.set) ?? 999)-(indices.get(b.set) ?? 999)||byMana(a,b),
    mana:byMana,manaDesc:(a,b)=>(b.cost ?? -1)-(a.cost ?? -1),name:(a,b)=>name(a).localeCompare(name(b),tr('zh','en')),
    attack:(a,b)=>(b.attack ?? -1)-(a.attack ?? -1),health:(a,b)=>(b.health ?? -1)-(a.health ?? -1)};
  out.sort(sorts[f.sort] || sorts.series);
  const size = 30;
  const max = Math.max(0,Math.ceil(out.length/size)-1);
  state.page = Math.min(max,Math.max(0,state.page));
  const pages = `<div class="pager"><button data-action="page" data-value="-1" ${state.page<=0?'disabled':''}>← ${tr('上一页','Previous')}</button>
    <span>${state.page+1} / ${max+1}</span><button data-action="page" data-value="1" ${state.page>=max?'disabled':''}>${tr('下一页','Next')} →</button></div>`;
  root.innerHTML = `<div class="results-head"><span id="card-count">${num(out.length)} ${tr('张卡牌','cards')}</span>${f.set ? esc(setName(f.set)) : ''}</div>
    ${out.length ? `<div class="cards">${out.slice(state.page*size,(state.page+1)*size).map(cardTile).join('')}</div>${max?pages:''}` :
    empty(state.catalog ? tr('没有符合筛选条件的卡牌','No cards match these filters') : tr('请点击更新卡牌资料','Update the card catalog'))}`;
}

const scopeName = scope => ({ladder:tr('天梯样本','Ladder sample'),stream:tr('主播个人战绩','Streamer results'),
  published:tr('投稿牌表','Published list'),saved:tr('个人存档','Saved copy')}[scope] || '—');
function keyForDeck(deck) {
  return [deck.mode,deck.scope,deck.id,deck.url || '',deck.player || ''].join('|');
}
function findDeck(key) {
  const [mode,scope,id] = key.split('|');
  if (scope==='saved') {
    const saved = state.personal.decks[id];
    if (saved) return {...saved,id,scope,mode:saved.mode,...saved.parsed};
  }
  return deckGroups(state.meta[mode]).find(d=>keyForDeck(d)===key) ||
    deckGroups(state.meta[mode]).find(d=>d.id===id && d.scope===scope);
}
function metaPage(mode) {
  const snap = state.meta[mode];
  const f = state.metaFilters[mode] ||= {tab:snap?.groups?.ladder?'ladder':snap?.groups?.stream?'stream':snap?.groups?.published?'published':'matrix', sort:'strength',cohort:'all'};
  const allDecks = deckGroups(snap);
  const available = [['ladder',tr('天梯套牌','Ladder decks'),!!snap?.groups?.ladder],
    ['matrix',tr('流派榜单','Archetypes'),!!Object.keys(snap?.matrix || {}).length],
    ['stream',tr('主播近期牌表','Streamer decks'),!!snap?.groups?.stream],
    ['published',tr('投稿牌表','Published lists'),!!snap?.groups?.published]].filter(r=>r[2]);
  if (available.length && !available.some(r=>r[0]===f.tab)) f.tab=available[0][0];
  const published = f.tab==='published';
  const matrix = f.tab==='matrix';
  const stream = f.tab==='stream';
  const rowsForTab = allDecks.filter(d=>d.scope===f.tab);
  const cls = [...new Set(rowsForTab.map(d=>d.class).filter(Boolean))].sort();
  const cohorts = [['all','all'],['legend','legend'],['diamond','diamond_to_legend']].filter(([id])=>snap?.matrix[id]);
  if (matrix && cohorts.length && !cohorts.some(([id])=>id===f.cohort)) f.cohort=cohorts[0][0];
  const emerging = matrix && f.cohort==='all' && !!snap?.matrix.recent && !!snap?.matrix.all;
  const sortOptions = published ? [['latest',tr('发布时间','Published date')]] : [
    ['strength',tr('综合强度','Overall strength')],['win',tr('高胜率','Highest win rate')],
    ...(matrix?[['pop',tr('高使用率','Most played')]]:[]),
    ['games',tr('对局样本','Games')],
    ...(matrix?[]:[['best',tr('各职业最佳','Best by class')]]),
    ...(emerging?[['emerging',tr('新兴流派','Emerging archetypes')]]:[]),
    ...(stream?[['latest',tr('最近对局','Recently played')]]:[])
  ];
  if (!sortOptions.some(([id])=>id===f.sort)) f.sort=sortOptions[0][0];
  const instructions = {
    ladder:tr('传说段位的具体套牌样本。补丁时间窗及胜率来自 HSGuru。','Specific decks at Legend. Win rates and patch windows are from HSGuru.'),
    matrix:tr('HSGuru 按流派汇总的统计。点击名称可查看同流派的已收录套牌。','HSGuru aggregates by archetype. Select an archetype to see matching deck lists.'),
    stream:tr('主播的个人战绩，段位筛选按主播近期牌表的最高传说排名。','Individual streamer results. Rank filters use the best recorded Legend position.'),
    published:tr('来自公开发布的牌表与原帖。成绩是来源所附的个人战绩。','Public lists and their original posts. Scores are individual results reported by the source.')
  };
  return `<div class="page-head"><div><h1>${labelMode(mode)} ${tr('天梯','Meta')}</h1><p class="muted">${tr('最后成功保存','Last successful save')} ${dt(snap?.updated)}</p></div>
    <div class="controls"><a href="#standard" class="button ${mode==='standard'?'primary':'quiet'}">${labelMode('standard')}</a>
      <a href="#wild" class="button ${mode==='wild'?'primary':'quiet'}">${labelMode('wild')}</a></div></div>
    ${snap ? `<section class="panel">
    <div class="chips">${available.map(([id,label])=>`<button class="chip" data-action="meta-tab" data-value="${id}" aria-pressed="${f.tab===id}">${label}</button>`).join('')}</div>
    <p class="muted fine" style="margin:10px 0">${instructions[f.tab] || ''}</p>
    <form id="meta-filters" class="filter-grid">
    ${select('sort',tr('榜单','Ranking'),sortOptions,f.sort)}
    ${matrix ? select('cohort',tr('段位','Rank'),cohorts.map(([id,rank])=>[id,rankName(rank)]),f.cohort) : ''}
    ${cls.length ? select('class',tr('职业','Class'),[all(),...cls.map(id=>[id,className(id)])],f.class) : ''}
    ${stream && rowsForTab.some(r=>r.peak) ? select('peak',tr('传说峰值','Peak Legend rank'),[all(),['100','Top 100'],['500','Top 500'],['1000','Top 1000'],['5000','Top 5000']],f.peak) : ''}
    ${!published ? select('min',tr('最少对局','Minimum games'),[all(),[10,'10'],[50,'50'],[100,'100'],[500,'500'],[1000,'1,000']],f.min) : ''}
    ${field('q',tr('搜索套牌 / 流派','Search decks / archetypes'),f.q,'search')}
    </form><div id="meta-results"></div></section>
    ${Object.keys(snap.errors || {}).length ? `<details class="notice"><summary>${tr('部分来源未更新，保留可用快照','Some sources could not refresh. Available snapshots retained.')}</summary>
      ${Object.entries(snap.errors).map(([k,v])=>`<p>${esc(k+' · '+v)}</p>`).join('')}</details>` : ''}
    ${state.events[mode]?.level==='error' ? `<p class="notice">${tr('最近一次更新失败，目前显示上次成功的快照。','The latest update failed. Showing the last successful snapshot.')}</p>` : ''}`
    : empty(tr('还没有成功快照。请点击更新天梯获取标准和狂野数据。','No saved snapshot. Use Update meta to fetch both formats.'))}`;
}
function metaResults(mode) {
  const output = $('#meta-results');
  if (!output) return;
  const f = state.metaFilters[mode];
  const snap = state.meta[mode];
  const q = (f.q || '').trim().toLowerCase();
  const match = row=>[row.title,row.name,row.archetype,row.player].filter(Boolean).join(' ').toLowerCase().includes(q);
  const matrix = snap.matrix[f.cohort];
  if (f.tab==='matrix') {
    const newer = snap.matrix.recent;
    const base = new Map((matrix?.rows || []).map(row=>[row.name,row]));
    let rows = (matrix?.rows || []).filter(row=>match(row) && row.games >= Number(f.min || 0));
    let label = matrix;
    if (f.sort==='emerging' && newer) {
      label = newer;
      rows = newer.rows.filter(r=>r.use!=null && r.games>=Math.max(200,Number(f.min || 0)) && match(r) && base.get(r.name)?.use!=null)
        .map(r=>({...r,delta:r.use-base.get(r.name).use})).filter(r=>r.delta > 0.05)
        .sort((a,b)=>b.delta-a.delta || strength(b)-strength(a));
    } else rows.sort(f.sort==='win'?(a,b)=>b.wr-a.wr||b.games-a.games:
      f.sort==='pop'?(a,b)=>(b.use ?? -1)-(a.use ?? -1)||b.games-a.games:
      f.sort==='games'?(a,b)=>b.games-a.games:(a,b)=>strength(b)-strength(a));
    output.innerHTML = `<div class="results-head">
      <span>${esc(rankName(label?.rank))} · ${esc(periodName(label?.period))} · ${dt(label?.fetched)} · ${num(rows.length)} ${tr('个流派','archetypes')}</span>
      ${ext(label?.url,'HSGuru')}</div>
      ${f.sort==='emerging' ? `<p class="fine muted">${tr('按全段位 24 小时使用率相对 7 日使用率的增幅排序，至少 200 场。','Change in play share from the 7-day baseline to the 24-hour window, all ranks, 200+ games.')}</p>` : ''}
      ${rows.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>#</th><th>${tr('流派','Archetype')}</th>
      <th>${tr('胜率','Win rate')}</th><th>${tr('使用率','Play share')}</th><th>${tr('对局','Games')}</th>
      ${f.sort==='emerging'?'<th>Δ pp</th>':''}</tr></thead><tbody>
      ${rows.map((row,i)=>`<tr><td class="muted">${i+1}</td><td>${btn('archetype',esc(row.name),row.name,'title')}</td>
        <td class="good">${pct(row.wr)}</td><td>${pct(row.use)}</td><td>${num(row.games)}</td>
        ${f.sort==='emerging'?`<td>+${row.delta.toFixed(1)}</td>`:''}</tr>`).join('')}</tbody></table></div>` : empty(tr('没有符合筛选条件的流派','No archetypes match the filters'))}`;
    return;
  }
  let rows = deckGroups(snap).filter(d=>d.scope===f.tab && match(d) && (!f.class||d.class===f.class) &&
    (f.tab!=='stream'||!f.peak||d.peak&&d.peak<=Number(f.peak)) &&
    (f.tab==='published'||!f.min||d.games>=Number(f.min)));
  const ranked = f.sort==='strength'||f.sort==='best';
  if (ranked) rows = rows.filter(d=>d.games>=10 && d.wr!=null);
  const comparators = {strength:(a,b)=>strength(b)-strength(a)||recentBy(b)-recentBy(a),
    win:(a,b)=>(b.wr ?? -1)-(a.wr ?? -1)||b.games-a.games,games:(a,b)=>(b.games || 0)-(a.games || 0),
    latest:(a,b)=>recentBy(b)-recentBy(a)};
  rows.sort(comparators[f.sort] || comparators.strength);
  const seen = new Set();
  rows = rows.filter(row=>{
    const key = f.sort==='best'?row.class:row.id;
    if (!key || seen.has(key)) return false;
    seen.add(key); return true;
  });
  const published = f.tab==='published';
  const stream = f.tab==='stream';
  const fresh = rows.reduce((date,d)=>d.fetched>date?d.fetched:date,'');
  output.innerHTML = `<div class="results-head"><span>${num(rows.length)} ${tr('套','decks')} · ${dt(fresh)}</span>
    ${ranked ? `<small>${tr('按胜率置信下界排序，至少 10 场','Win-rate confidence bound, 10+ games')}</small>` : ''}</div>
    ${rows.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>#</th><th>${tr('套牌','Deck')}</th>
    ${published?`<th>${tr('原帖成绩','Reported score')}</th>`:`<th>${tr('胜率','Win rate')}</th><th>${tr('对局','Games')}</th>`}
    <th>${stream?tr('最高排名','Peak rank'):published?tr('发布时间','Published'):tr('补丁 / 段位','Patch / rank')}</th><th>${tr('来源','Source')}</th></tr></thead><tbody>
    ${rows.map((d,i)=>`<tr><td class="muted">${i+1}</td><td>${btn('deck',esc(d.title),keyForDeck(d),'title')}
      <small>${esc(className(d.class))}${d.player?' · '+esc(d.player):''}</small></td>
      ${published?`<td>${esc(d.score || '—')}</td>`:`<td class="good">${pct(d.wr)}</td><td>${num(d.games)}</td>`}
      <td>${stream?(d.peak?'#'+num(d.peak):'—'):published?shortDate(d.listed):esc([d.patch,rankName(d.rank)].filter(Boolean).join(' · '))}</td>
      <td>${ext(d.url,sourceName(d.source)) || esc(sourceName(d.source))}</td></tr>`).join('')}</tbody></table></div>` :
      empty(tr('没有符合筛选条件的套牌','No decks match the filters'))}`;
}

function collection() {
  const owned = c=>['owned','golden'].includes(state.personal.cards[c.id]?.status);
  const savedCards = Object.entries(state.personal.cards).filter(([,value])=>value.favorite || value.status);
  const cards = savedCards.map(([id])=>state.byId.get(id)).filter(Boolean);
  const unavailable = savedCards.filter(([id])=>!state.byId.has(id));
  const savedDecks = Object.entries(state.personal.decks).sort(([,a],[,b])=>String(b.lastUsed).localeCompare(String(a.lastUsed)));
  const tracks = state.orderedSets.map(id=>{
    const cards = state.bySet.get(id) || [];
    const marked = cards.filter(c=>state.personal.cards[c.id]?.status);
    return [id,cards.length,marked.filter(owned).length,marked.filter(c=>state.personal.cards[c.id]?.status==='golden').length,
      marked.filter(c=>state.personal.cards[c.id]?.status==='missing').length];
  }).filter(([,total])=>total);
  return `<div class="page-head"><div><h1>${tr('我的收藏','My Collection')}</h1><p class="muted">${tr('已拥有','Owned')} ${num(cards.filter(owned).length)} · ${tr('已存档套牌','Saved decks')} ${num(savedDecks.length)}</p></div>
    <div class="controls collection-tools">${btn('export',tr('导出 JSON','Export JSON'))}
    <label class="button primary">${tr('导入 JSON','Import JSON')}<input id="import-file" type="file" accept=".json,application/json"></label></div></div>
    ${state.personalError ? `<p class="notice">${esc(state.personalError)}</p>` : ''}
    <section class="panel collection-decks"><h2>${tr('收藏与使用记录','Saved decks & play log')}</h2>
    ${savedDecks.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>${tr('套牌','Deck')}</th>
    <th>${tr('最近使用','Last played')}</th><th>${tr('个人备注','Notes')}</th></tr></thead><tbody>
    ${savedDecks.map(([id,d])=>`<tr><td>${btn('deck',(d.favorite?'☆ ':'')+esc(d.title || id.slice(0,8)),[d.mode,'saved',id].join('|'),'title')}
    <small>${labelMode(d.mode)} · ${className(d.class)}</small></td><td>${dt(d.lastUsed)}</td><td>${esc(d.note || '—')}</td></tr>`).join('')}</tbody></table></div>`
    : empty(tr('从天梯套牌详情收藏一套牌或记录使用。','Favorite a deck or log a play from a deck detail.'))}</section>
    <section class="panel collection-cards"><h2>${tr('已标记的卡牌','Marked cards')}</h2>
      ${cards.length ? `<div id="collection-card-results"></div>` : empty(tr('从卡牌详情添加收藏或标记拥有状态。','Open a card to favorite it or set ownership.'))}
      ${unavailable.length?`<details><summary>${num(unavailable.length)} ${tr('张卡不在当前快照','cards absent from this snapshot')}</summary>
      <p>${esc(unavailable.map(([id])=>id).join(' · '))}</p></details>`:''}</section>
    <section class="panel"><details ${tracks.some(([, ,count])=>count)?'open':''}><summary>${tr('系列收集进度','Collection by set')}</summary>
      <div class="table-wrap"><table class="table"><thead><tr><th>${tr('系列','Set')}</th><th>${tr('已拥有','Owned')}</th>
      <th>${tr('金卡','Golden')}</th><th>${tr('标记缺少','Marked missing')}</th></tr></thead><tbody>
      ${tracks.map(([id,total,count,gold,missing])=>`<tr><td><a href="#library/${esc(id)}">${esc(setName(id))}</a></td>
      <td>${num(count)} / ${num(total)}<progress aria-label="${esc(setName(id))}" value="${count}" max="${total}"></progress></td><td>${num(gold)}</td><td>${num(missing)}</td></tr>`).join('')}</tbody></table></div></details></section>`;
}
function collectionResults() {
  const root = $('#collection-card-results');
  if (!root) return;
  const cards = Object.entries(state.personal.cards).filter(([,r])=>r.favorite || r.status).map(([id])=>state.byId.get(id)).filter(Boolean);
  const max = Math.max(0,Math.ceil(cards.length/30)-1);
  state.collectionPage = Math.min(max,Math.max(0,state.collectionPage||0));
  const page = state.collectionPage;
  root.innerHTML = `<div class="cards">${cards.slice(page*30,(page+1)*30).map(cardTile).join('')}</div>
    ${max?`<div class="pager"><button data-action="collection-page" data-value="-1" ${page<=0?'disabled':''}>← ${tr('上一页','Previous')}</button>
    <span>${page+1} / ${max+1}</span><button data-action="collection-page" data-value="1" ${page>=max?'disabled':''}>${tr('下一页','Next')} →</button></div>`:''}`;
}

function modal(title, body, subtitle='') {
  $('#detail-content').innerHTML = `<div class="modal-head"><div><h2 id="dialog-title">${esc(title)}</h2>
    ${subtitle?`<span class="muted">${esc(subtitle)}</span>`:''}</div>
    <button type="button" class="close" data-action="close" aria-label="${tr('关闭','Close')}">×</button></div>${body}`;
  if (!$('#detail').open) $('#detail').showModal();
}
function cardDetail(card, gold=false) {
  const saved = state.personal.cards[card.id] || {};
  const stats = [[tr('职业','Class'),classes(card).map(className).join(' / ')],[tr('系列','Set'),setName(card.set)],
    [tr('类型','Type'),term(card.type)],[tr('稀有度','Rarity'),term(card.rarity)],
    [tr('法力消耗','Mana'),card.cost],[tr('攻击力','Attack'),card.attack],[tr('生命值','Health'),card.health],
    [tr('护甲','Armor'),card.armor],[tr('耐久','Durability'),card.durability],[tr('种族','Minion type'),races(card).map(term).join(' / ')],
    [tr('关键词','Keywords'),keywords(card).map(term).join(' · ')],[tr('关联关键词','Referenced keywords'),card.referencedTags?.map(term).join(' · ')],
    [tr('法术派系','Spell school'),card.spellSchool && term(card.spellSchool)],['DBF ID',card.dbfId],['Card ID',card.id]];
  const cn = clean(card.zhText);
  const en = clean(card.text);
  modal(name(card),`<div class="card-detail"><div>${thumb(card,'large',gold)}
    <div class="actions" style="margin-top:8px">
    ${btn('premium',gold?tr('普通图','Regular art'):tr('查看金卡图','View golden art'),gold?'0':'1','quiet')}
    ${ext(gold?'https://hearthstone.wiki.gg/images/'+encodeURIComponent(card.id)+'_Premium1.png':imageFile(card,512,tr('zhCN','enUS')),tr('打开原图','Open full image'))}</div></div>
    <div><div class="chips">${legalBadge(card,'standard')}${legalBadge(card,'wild')}${card.collectible?'':badge(tr('不可收藏','Non-collectible'))}</div>
    ${cn?`<div class="detail-text"><small>简体中文</small>${esc(cn)}</div>`:''}
    ${en?`<div class="detail-text"><small>English</small>${esc(en)}</div>`:''}
    <div class="meta-facts">${stats.filter(([,v])=>v!=null&&v!=='').map(([k,v])=>`<div><small>${esc(k)}</small>${esc(v)}</div>`).join('')}</div>
    <div class="actions"><button type="button" data-action="card-fav" aria-pressed="${!!saved.favorite}">${saved.favorite?tr('★ 已收藏','★ Favorited'):tr('☆ 收藏卡牌','☆ Favorite card')}</button>
    <label>${tr('收集状态','Ownership')} <select id="card-status">${options([['',tr('未标记','Unmarked')],['owned',tr('已拥有','Owned')],['missing',tr('缺少','Missing')],['golden',tr('已拥有金卡','Golden owned')]],saved.status)}</select></label></div>
    <p class="fine muted" style="margin-top:10px">${tr('规则核验','Rules verified')} ${esc(state.rules?.verified)} · ${esc(state.rules?.patch)} · Build ${esc(state.rules?.build)}
    ${ext(state.rules?.sources?.[0],tr('官方系列','Official sets'))}</p></div></div>`,tr(card.name,card.zh || card.name));
}
function recordFromDeck(deck) {
  return {code:deck.code,title:deck.title,class:deck.class,mode:deck.mode};
}
function detailedDeck(deck) {
  const parsed = deck.cards ? deck : (deck.parsed || deck);
  const toCard = ([id,count])=>{ const card = state.byDbf.get(id); return {id,count,card}; };
  const rows = (parsed.cards || []).map(toCard).sort((a,b)=>(a.card?.cost ?? 99)-(b.card?.cost ?? 99) || a.id-b.id);
  const side = (parsed.sideboards || []);
  const curve = Array.from({length:11},()=>0);
  for (const row of rows) if (row.card?.cost>=0) curve[Math.min(row.card.cost,10)] += row.count;
  const max = Math.max(1,...curve);
  const missing = rows.filter(r=>!r.card || r.card.cost==null).reduce((n,r)=>n+r.count,0);
  const total = rows.reduce((n,r)=>n+r.count,0);
  const saved = state.personal.decks[deck.id] || {};
  const link = d => d.card ? btn('card',`<span class="cost">${d.card.cost ?? '—'}</span><span>${esc(name(d.card))}</span>${thumb(d.card,'tile')}<span class="quantity">×${d.count}</span>`,d.card.id,'deck-card') :
    `<span class="deck-card button">DBF ${d.id} · ×${d.count}</span>`;
  const cohort = Object.values(state.meta[deck.mode]?.matrix || {}).find(c=>c.rank===deck.rank && c.period===deck.period);
  const same = cohort?.rows.find(r=>r.name===deck.archetype);
  modal(deck.title || tr('套牌','Deck'),`
    <div class="chips">${badge(labelMode(deck.mode))}${badge(className(deck.class))}${badge(scopeName(deck.scope))}
      ${deck.archetype ? badge(deck.archetype) : ''}${deck.player ? badge(deck.player):''}</div>
    <div class="deck-meta"><div><small>${tr('套牌胜率','Deck win rate')}</small><b class="good">${pct(deck.wr)}</b></div>
    <div><small>${tr('对局样本','Games')}</small><b>${num(deck.games)}</b></div>
    <div><small>${tr('套牌使用率','Deck play share')}</small><b>${pct(deck.use)}</b></div>
    <div><small>${tr('段位','Rank')}</small><b>${esc(deck.peak?'Legend #'+deck.peak:rankName(deck.rank))}</b></div>
    <div><small>${tr('统计窗口 / 补丁','Window / patch')}</small><b>${esc(periodName(deck.period))}</b></div></div>
    <p class="fine muted">${deck.fetched?tr('来源快照','Source snapshot')+' '+dt(deck.fetched)+' · ':''}
      ${deck.played?tr('最近对局','Latest game')+' '+dt(deck.played)+' · ':''}
      ${deck.firstSeen?tr('首次记录','First seen')+' '+dt(deck.firstSeen)+' · ':''}
      ${deck.score?tr('原帖成绩','Reported score')+' '+esc(deck.score)+' · ':''}
      ${ext(deck.url,sourceName(deck.source))}</p>
    ${same? `<p class="fine">${tr('同流派使用率','Archetype play share')} ${pct(same.use)} · ${ext(cohort.url,'HSGuru')}</p>`:''}
    <div class="codes"><input id="deck-code" readonly aria-label="Deck Code" value="${esc(deck.code)}">${btn('copy-code',tr('复制 Deck Code','Copy Deck Code'),'','primary')}</div>
    <p id="copy-status" class="fine" aria-live="polite"></p>
    <h3>${tr('法力曲线','Mana curve')} · ${total} ${tr('张主牌','main deck cards')}</h3>
    ${rows.length?`<div class="curve">${curve.map((n,i)=>`<div>${n}<i style="height:${n/max*56}px"></i>${i===10?'10+':i}</div>`).join('')}</div>
    ${missing?`<p class="notice">${missing} ${tr('张卡缺少费用或本地条目，曲线仅包含可识别费用。','cards have no known cost or catalog entry. The curve covers known costs.')}</p>`:''}
    <div class="deck-list">${rows.map(link).join('')}</div>`:
    `<p class="notice">${tr('牌表未能解码。可通过原始来源查看卡牌。','Could not decode the deck list. Open the source for the cards.')}</p>`}
    ${side.length?`<h3 style="margin-top:12px">${tr('备选牌','Sideboards')}</h3>
      ${[...new Set(side.map(([,owner])=>owner))].map(owner=>`<p class="fine muted">${esc(state.byDbf.has(owner)?name(state.byDbf.get(owner)):'DBF '+owner)}</p>
        <div class="deck-list">${side.filter(([,o])=>owner===o).map(([id,,count])=>link(toCard([id,count]))).join('')}</div>`).join('')}`:''}
    <div class="collection-note"><label for="deck-note">${tr('个人备注','Personal note')}</label>
    <textarea id="deck-note" rows="2" maxlength="7000">${esc(saved.note)}</textarea></div>
    <div class="actions"><button type="button" data-action="deck-fav" aria-pressed="${!!saved.favorite}">
    ${saved.favorite?tr('★ 已收藏','★ Favorited'):tr('☆ 收藏套牌','☆ Favorite deck')}</button>
    ${btn('deck-note',tr('保存备注','Save note'))}${btn('deck-used',tr('记录使用','Log play'))}
    ${saved.lastUsed?`<span class="fine muted">${tr('最近使用','Last played')} ${dt(saved.lastUsed)}</span>`:''}
    ${deck.scope==='saved' ? btn('deck-remove',tr('移除存档','Remove saved copy'),'','quiet') : ''}</div>`,deck.title===deck.archetype?'':deck.archetype);
}

function archetypeDetail(mode, name) {
  const relevant = deckGroups(state.meta[mode]).filter(d=>d.archetype===name);
  const ordered = relevant.sort((a,b)=>['ladder','stream','published'].indexOf(a.scope)-['ladder','stream','published'].indexOf(b.scope) ||
    strength(b)-strength(a) || recentBy(b)-recentBy(a));
  const seen = new Set();
  const rows = ordered.filter(d=>{if(seen.has(d.id)) return false;seen.add(d.id);return true;});
  const snap = state.meta[mode].matrix[state.metaFilters[mode].sort==='emerging'?'recent':state.metaFilters[mode].cohort];
  const row = snap?.rows.find(r=>r.name===name);
  modal(name,`<p class="muted">${esc(rankName(snap?.rank))} · ${esc(periodName(snap?.period))} · ${dt(snap?.fetched)} · ${ext(snap?.url,'HSGuru')}</p>
    <div class="deck-meta"><div><small>${tr('流派胜率','Archetype win rate')}</small><b>${pct(row?.wr)}</b></div>
    <div><small>${tr('流派使用率','Archetype play share')}</small><b>${pct(row?.use)}</b></div>
    <div><small>${tr('对局数','Games')}</small><b>${num(row?.games)}</b></div></div>
    ${rows.map(d=>`<div class="subtle-row">${icon(classIcons[d.class]||'◇')}<span>${btn('deck',esc(d.title),keyForDeck(d),'linklike')}
    <small>${scopeName(d.scope)} · ${esc(sourceName(d.source))} · ${pct(d.wr)} · ${num(d.games)} ${tr('场','games')}</small></span><span>→</span></div>`).join('') ||
    empty(tr('当前快照没有此流派的具体牌表。','This snapshot has no specific deck list for this archetype.'))}`);
}

function draw() {
  const page = route();
  $('#main').innerHTML = page==='home' ? home() : page==='library' ? library()
    : page==='sets' ? setsPage() : page==='collection' ? collection() : metaPage(page);
  shell();
  if (page==='library') libraryResults();
  if (page==='collection') collectionResults();
  if (page==='standard' || page==='wild') metaResults(page);
}
function openCard(id) {
  const card = state.byId.get(id);
  if (!card) return;
  if (state.detail?.type==='deck') state.detailReturn = state.detail;
  state.detail = {type:'card',id,gold:false};
  cardDetail(card);
  if (state.detailReturn) $('.modal-head').insertAdjacentHTML('afterbegin',
    btn('back-deck','← '+tr('返回套牌','Back to deck'),'','quiet'));
}
function openDeck(key) {
  const deck = findDeck(key);
  if (!deck) return;
  state.detail = {type:'deck',key,deck};
  state.detailReturn = null;
  detailedDeck(deck);
}
function showCardAgain() {
  const {id,gold} = state.detail;
  cardDetail(state.byId.get(id),gold);
  if (state.detailReturn) $('.modal-head').insertAdjacentHTML('afterbegin',
    btn('back-deck','← '+tr('返回套牌','Back to deck'),'','quiet'));
}
function eventLabel(event) {
  const labels = {
    'Cards downloaded':tr('卡牌已更新','Cards downloaded'),
    'Already on latest card build':tr('已是最新卡牌构建','Already on latest card build'),
    'Meta downloaded':tr('天梯已更新','Meta downloaded'),
    'Some sources retained their previous snapshot':tr('部分来源保留原快照','Some sources retained their previous snapshot')
  };
  return labels[event.message] || event.message;
}
async function refresh(kind) {
  if (state.busy.has(kind)) return;
  state.busy.add(kind);
  shell();
  announce(kind==='cards'?tr('正在检查最新卡牌构建并验证下载…','Checking the latest build and validating card data…'):
    tr('正在获取标准与狂野天梯数据并验证牌表…','Fetching Standard and Wild snapshots and validating deck lists…'),'partial');
  const results = [];
  const load = async name => {
    try {
      const result = await api('update/'+name,{});
      const snapshot = await api(name);
      if (name==='cards') setCatalog(snapshot);
      else state.meta[name] = snapshot;
      let message = eventLabel(result);
      if (name==='cards' && result.message==='Cards downloaded') {
        const c = snapshot.changes;
        message += tr(` · 新增 ${c.added.length} · 删除 ${c.removed.length} · 变化 ${c.changed.length}`,
          ` · ${c.added.length} added · ${c.removed.length} removed · ${c.changed.length} changed`);
      }
      results.push([result.level,message]);
    } catch (error) {
      const old = name==='cards'?state.catalog?.updated:latest(name);
      results.push(['error',tr('更新失败','Update failed')+': '+error.message+' · '+
        (old?tr('继续使用','Still using')+' '+dt(old):tr('暂无可用快照','No available snapshot'))]);
    }
    const label = name==='cards'?tr('卡牌','Cards'):labelMode(name);
    results[results.length-1][1] = label+' · '+results[results.length-1][1];
    announce(results.map(r=>r[1]).join('\n'),results.some(r=>r[0]==='error')?'error':'partial');
  };
  await Promise.all((kind==='cards'?['cards']:['standard','wild']).map(load));
  try { state.events = await api('events'); } catch { /* The just-completed results are already visible. */ }
  state.busy.delete(kind);
  draw();
  announce(results.map(r=>r[1]).join('\n'),results.some(r=>r[0]==='error')?'error':results.some(r=>r[0]==='partial')?'partial':'ok');
}
async function saveCard(fields) {
  const detail = state.detail;
  state.personal = await api('card',{id:detail.id,fields});
  draw();
  if (state.detail===detail) showCardAgain();
}
async function saveDeck(action) {
  const {deck,key} = state.detail;
  if (action==='deck-remove') {
    if (!confirm(tr('移除此套牌的收藏、备注和使用记录？','Remove this deck’s favorite, notes and play record?'))) return;
    state.personal = await api('deck',{id:deck.id,remove:true});
    $('#detail').close();
  } else {
    const fields = {...recordFromDeck(deck),note:$('#deck-note').value};
    if (action==='deck-fav') fields.favorite = !state.personal.decks[deck.id]?.favorite;
    if (action==='deck-used') fields.lastUsed = new Date().toISOString();
    state.personal = await api('deck',{id:deck.id,fields});
    if (state.detail?.key===key) {
      if (deck.scope==='saved' && !state.personal.decks[deck.id]) $('#detail').close();
      else openDeck(key);
    }
  }
  draw();
  announce(tr('个人记录已保存','Personal records saved'));
}
async function exportPersonal() {
  const personal = await api('personal');
  const blob = new Blob([JSON.stringify(personal,null,2)],{type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'hearthstone-studio-collection-'+new Date().toISOString().slice(0,10)+'.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function previewImport(file) {
  if (!file) return;
  if (file.size>8_000_000) throw Error(tr('文件超过 8 MB','File exceeds 8 MB'));
  const data = JSON.parse(await file.text());
  const report = await api('import-preview',data);
  state.importCandidate = data;
  state.detail = {type:'import'};
  modal(tr('预览收藏导入','Preview collection import'),
    `<p class="muted">${tr('相同 ID 的现有记录会保留。','Existing entries with the same ID are kept.')}</p>
    <div class="deck-meta">${Object.entries(report).map(([section,counts])=>`<div><small>${section==='cards'?tr('卡牌','Cards'):tr('套牌','Decks')}</small>
    <b>+${num(counts.new)}</b><p>${tr('相同','Identical')} ${num(counts.same)} · ${tr('冲突','Conflicts')} ${num(counts.conflicts)}</p></div>`).join('')}</div>
    ${btn('import',tr('合并导入','Merge import'),'','primary')}`);
}
const tasks = {
  language: () => { state.lang=tr('en','zh'); localStorage.setItem('hs-language',state.lang); draw(); },
  'refresh-cards': () => refresh('cards'),
  'refresh-meta': () => refresh('meta'),
  page: value => {state.page+=Number(value); libraryResults(); $('#card-count')?.scrollIntoView({block:'center'});},
  'collection-page': value => {state.collectionPage+=Number(value); collectionResults();$('#collection-card-results')?.scrollIntoView();},
  card: openCard,
  deck: openDeck,
  'back-deck': () => openDeck(state.detailReturn.key),
  close: () => $('#detail').close(),
  premium: value => {state.detail.gold=value==='1';showCardAgain();},
  'card-fav': () => saveCard({favorite:!state.personal.cards[state.detail.id]?.favorite}),
  'deck-fav': () => saveDeck('deck-fav'),
  'deck-note': () => saveDeck('deck-note'),
  'deck-used': () => saveDeck('deck-used'),
  'deck-remove': () => saveDeck('deck-remove'),
  'copy-code': async () => {
    const input = $('#deck-code');
    const status = $('#copy-status');
    try {
      await navigator.clipboard.writeText(input.value);
      status.textContent = tr('已复制 Deck Code','Deck Code copied');
    } catch {
      input.focus();
      input.select();
      const copied = document.execCommand('copy');
      status.textContent = copied ? tr('已复制 Deck Code','Deck Code copied')
        : tr('代码已选中，按 ⌘C 复制。','Code selected. Press ⌘C to copy.');
    }
  },
  'meta-tab': value => {
    const f = state.metaFilters[route()];
    state.metaFilters[route()] = {tab:value,sort:value==='published'?'latest':'strength',cohort:f.cohort};
    draw();
    $(`[data-action="meta-tab"][data-value="${value}"]`)?.focus();
  },
  archetype: value => { state.detail = {type:'archetype'}; archetypeDetail(route(),value); },
  export: exportPersonal,
  import: async () => {
    if (!state.importCandidate) return;
    state.personal = await api('import',state.importCandidate);
    state.importCandidate = null;
    $('#detail').close();
    draw();
    announce(tr('收藏已合并导入','Collection imported'));
  }
};
document.addEventListener('click',async event=>{
  const button = event.target.closest('[data-action]');
  if (!button || !tasks[button.dataset.action]) return;
  try {
    const pending = tasks[button.dataset.action](button.dataset.value);
    if (pending instanceof Promise && !button.disabled) {
      button.disabled = true;
      try {await pending;} finally {button.disabled=false;}
    } else await pending;
  } catch (error) { report(error); }
});
function report(error) {
  announce(error.message,'error');
  if ($('#detail').open) {
    let notice = $('.dialog-error');
    if (!notice) {
      notice = document.createElement('p');
      notice.className='notice dialog-error';
      notice.setAttribute('role','alert');
      $('.modal-head').after(notice);
    }
    notice.textContent=error.message;
  }
}
document.addEventListener('input',event=>{
  const {target} = event;
  if (target.form?.id==='card-filters') {
    state.filters[target.name]=target.type==='checkbox'?target.checked:target.value;
    state.page=0;
    libraryResults();
  }
  if (target.form?.id==='meta-filters') {
    state.metaFilters[route()][target.name]=target.value;
    if (target.name==='cohort') draw();
    else metaResults(route());
  }
});
document.addEventListener('change',async ({target})=>{
  try {
    if (target.id==='card-status') await saveCard({status:target.value});
    if (target.id==='import-file') {
      const file = target.files[0];
      target.value='';
      await previewImport(file);
    }
  } catch (e) {report(e);}
});
document.addEventListener('submit',event=>{
  if (['card-filters','meta-filters'].includes(event.target.id)) event.preventDefault();
});
document.addEventListener('reset',event=>{
  if (event.target.id!=='card-filters') return;
  event.preventDefault();
  state.filters={sort:'series'};
  state.page=0;
  draw();
  $('#card-filters input[name=q]')?.focus();
});
document.addEventListener('toggle',({target})=>{
  if (target.matches?.('#card-filters details')) state.filtersOpen=target.open;
},true);
$('#detail').addEventListener('close',()=>{
  if ($('#detail').open) return;
  state.detail=null;
  state.detailReturn=null;
  state.importCandidate=null;
});
function applyRoute() {
  if (route()==='library') {
    const set = location.hash.slice(1).split('/')[1];
    if (set && state.bySet.has(set)) {
      state.filters={sort:'series',set};
      state.filtersOpen=true;
      state.page=0;
    }
  }
  draw();
}
async function init() {
  if (location.protocol==='file:') {
    $('#main').innerHTML=`<div class="notice">${tr('请通过静态 HTTP 服务打开（例如在仓库根目录运行 python3 -m http.server 8080）。','Open via a static HTTP server (e.g. python3 -m http.server 8080).')}</div>`;
    return;
  }
  const requests = [
    ['sets',resource('./sets.json')],['rules',resource('./rules.json')],['catalog',api('cards')],
    ['standard',api('standard')],['wild',api('wild')],['personal',api('personal')],['events',api('events')]
  ];
  const applied = await Promise.allSettled(requests.map(async ([key,promise])=>{
    try {
      const value = await promise;
      if (key==='standard'||key==='wild') state.meta[key]=value;
      else state[key]=value;
    } catch (error) {
      if (key==='personal') state.personalError=error.message;
      throw Error(key + ' · ' + error.message);
    }
  }));
  setCatalog(state.catalog);
  applyRoute();
  const problems = applied.filter(result=>result.status==='rejected').map(result=>result.reason.message);
  if (problems.length) announce(problems.join('\n'),'error');
  addEventListener('hashchange',()=>{
    if ($('#detail').open) $('#detail').close();
    applyRoute();
    window.scrollTo(0,0);
  });
}
init().catch(report);
