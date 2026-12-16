import { dimensions, statuses, concentrations, seasons, occasions, isRated, profile, matches, catalogMatches, collectionCsv } from './model.js';
import { localApi, photoSrc } from './local-api.js';

const main = document.querySelector('main');
const toast = document.getElementById('toast');
const emptyState = {brands:[], products:[], entries:[]};
let archive = emptyState;
let toastTimer;
let catalogQuery = {};
let catalogLimit = 24;
let collectionStatus = '';
let loadError;
const $ = (selector, root = document) => root.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const splitTags = value => [...new Set(String(value ?? '').split(/[,，、\n]/u).map(s => s.trim()).filter(Boolean))];
const unique = values => [...new Set(values.filter(Boolean).map(String))].sort((a,b) => a.localeCompare(b, 'zh-Hans'));
const dateToday = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0,10);
};
const safeUrl = value => {
  try { const src = new URL(value); return src.protocol === 'https:' ? src.href : ''; } catch { return ''; }
};
const link = (url, label) => safeUrl(url) ? '<a class="source" href="' + esc(safeUrl(url)) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>' : '';
const button = (label, hash, style = 'primary') => '<a class="button ' + style + '" href="#' + esc(hash) + '">' + esc(label) + '</a>';
const productFor = entry => archive.products.find(p => p.id === entry?.productId);
const brandFor = id => archive.brands.find(b => b.id === id);
const entryFor = id => archive.entries.find(e => e.id === id);
const pathFor = (entryId, photoId, size) => photoSrc(entryId, photoId, size);
const noteFields = [['top','前调'],['heart','中调'],['base','后调'],['notes','主要香材'],['accords','主要香调']];
const statusNames = {current:'现行目录',historical:'历史产品',unverified:'待核实'};

async function api(path, options) {
  return localApi(path, options);
}

const jsonOptions = (method, data) => ({method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)});

async function refresh() {
  archive = await api('/api/state');
  loadError = null;
}

function notify(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 5000);
}

function go(hash) {
  if (location.hash === '#' + hash) render();
  else location.hash = hash;
}

function route() {
  const [page, id] = (location.hash.slice(1) || 'home').split('/');
  try { return [page, decodeURIComponent(id ?? '')]; }
  catch { return ['home','']; }
}

function title(kicker, heading, description = '', actions = '') {
  return `<div class="page-title"><div><p class="eyebrow">${esc(kicker)}</p><h1>${esc(heading)}</h1>${description ? '<p class="subhead">' + esc(description) + '</p>' : ''}</div>${actions ? '<div class="actions">' + actions + '</div>' : ''}</div>`;
}
function sectionHead(label, action = '') {
  return `<div class="section-head"><h2>${esc(label)}</h2>${action}</div>`;
}
function empty(label, body = '', action = '') {
  return `<div class="empty"><h3>${esc(label)}</h3>${body ? '<p>' + esc(body) + '</p>' : ''}${action}</div>`;
}

function picture(record, entry = false, eager = false) {
  const product = entry ? productFor(record) : record;
  const uploaded = entry && record.photos?.[0];
  const src = uploaded ? pathFor(record.id, uploaded.id, 'thumb') : safeUrl(product?.imageUrl);
  const alt = record.brand + ' ' + record.name;
  return `<div class="picture${uploaded ? ' uploaded' : ''}"><span>图片待补充</span>${src ? `<img src="${esc(src)}" alt="${esc(alt)}" ${eager ? '' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer">` : ''}</div>`;
}

function card(record, entry = false) {
  const target = entry ? 'entry' : 'product';
  const label = entry ? statuses[record.status] : record.series;
  return `<a class="card" href="#${target}/${encodeURIComponent(record.id)}">${picture(record,entry)}<div class="card-copy"><p class="eyebrow">${esc(record.brand)}</p><h3>${esc(record.name)}</h3><p>${esc([record.concentration, label].filter(Boolean).join(' · '))}</p>${entry && record.rating ? '<span class="rating" aria-label="' + record.rating + ' 星">' + '★'.repeat(record.rating) + '</span>' : ''}</div></a>`;
}

const grid = (records, entry = false) => '<div class="cards">' + records.map(r => card(r, entry)).join('') + '</div>';
function brandCards() {
  return '<div class="brands">' + archive.brands.map((b, i) => `<a class="brand-card tone-${i % 3}" href="#brand/${encodeURIComponent(b.id)}"><span>${esc(b.name)}</span><small>${archive.products.filter(p => p.brandId === b.id).length} 款香水</small></a>`).join('') + '</div>';
}

function radar(data) {
  const n = dimensions.length;
  const cx = 184, cy = 154, rad = 101;
  function xy(i, r) {
    const a = 2 * Math.PI * i / n - Math.PI / 2;
    return [+(cx + Math.cos(a) * r).toFixed(2), +(cy + Math.sin(a) * r).toFixed(2)];
  }
  const rings = [0.25,0.5,0.75,1].map(t => '<polygon class="ring" points="' + dimensions.map((_,i) => xy(i, rad*t).join(',')).join(' ') + '"/>').join('');
  const axes = dimensions.map((_,i) => {
    const [x,y] = xy(i,rad);
    return `<line class="ring" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`;
  }).join('');
  const points = data.axes.map((axis,i) => axis.score === null ? null : xy(i,axis.score * rad / 100));
  const trace = points.every(Boolean) ? `<polygon class="radar-fill" points="${points.map(p => p.join(',')).join(' ')}"/>` : points.map((p,i) => {
    const next = points[(i + 1) % n];
    return p && next ? `<line class="radar-line" x1="${p[0]}" y1="${p[1]}" x2="${next[0]}" y2="${next[1]}"/>` : '';
  }).join('');
  const labels = data.axes.map((axis,i) => {
    const [x,y] = xy(i,rad+22);
    const anchor = x < cx-9 ? 'end' : x > cx+9 ? 'start' : 'middle';
    const title = axis.label + ' · ' + (axis.score === null ? '无数据' : (Math.round(axis.score) + ' 分，' + axis.samples.length + ' 款'));
    return `<a href="#axis/${axis.key}" aria-label="${esc(title)}"><title>${esc(title)}</title><text class="${axis.score === null ? 'no-data' : ''}" x="${x}" y="${y+3}" text-anchor="${anchor}">${axis.label}</text></a>`;
  }).join('');
  const dots = points.map((p,i) => p ? `<circle class="radar-dot" cx="${p[0]}" cy="${p[1]}" r="3.5"><title>${Math.round(data.axes[i].score)} 分</title></circle>` : '').join('');
  return `<svg class="radar" viewBox="0 0 368 304" aria-label="九种香调喜好雷达图">${rings}${axes}${trace}${dots}${labels}</svg>`;
}

function dashboard() {
  const data = profile(archive.entries);
  const using = archive.entries.filter(e => e.status === 'using').length;
  const favorites = archive.entries.filter(e => isRated(e) && e.rating >= 4);
  const byBrand = new Map();
  for (const e of favorites) byBrand.set(e.brand, (byBrand.get(e.brand) ?? 0) + 1);
  const preferred = [...byBrand].sort((a,b) => b[1]-a[1]).slice(0,3).map(([name]) => name).join('、');
  return `<section class="hero">
    <div class="hero-copy"><p class="eyebrow">THE PERSONAL FRAGRANCE ARCHIVE</p>
    <h1>个人香水<br>档案馆</h1><p>记录每一次试香，整理你的收藏，在时间里读懂自己的香气偏好。</p>
    <div class="actions">${button('记录一款香水','new')}${button('浏览资料馆','library','secondary')}</div></div>
    <div class="hero-image"><img src="./assets/botanicals.jpg" alt="佛手柑、雪松与茉莉的香材静物"></div>
  </section>
  <div class="summary"><a href="#collection"><b>${archive.entries.length}</b><span>我的香水</span></a><a href="#collection/using"><b>${using}</b><span>正在使用</span></a><a href="#favorites"><b>${favorites.length}</b><span>高评分收藏</span></a></div>
  <div class="dashboard-grid">
    <section>${sectionHead('最近添加','<a class="text-link" href="#collection">查看收藏</a>')}
    ${archive.entries.length ? grid(archive.entries.slice(0,4),true) : empty('从第一款香水开始','可以上传自己的照片，或从资料馆加入收藏。',button('新增香水','new','secondary'))}</section>
    <section class="profile-panel">${sectionHead('我的香气画像','<a class="text-link" href="#profile">查看画像</a>')}${radar(data)}
    <p class="small muted">${data.count ? '基于 ' + data.count + ' 款有评分和香调权重的香水。' : '加入试香或使用记录，填写评分和香调权重后生成画像。'}</p></section>
  </div>
  <section class="band">${sectionHead('关注品牌','<a class="text-link" href="#library">全部资料</a>')}${preferred ? '<p class="muted">近期高评分品牌 · ' + esc(preferred) + '</p>' : ''}${brandCards()}</section>`;
}

function collection(id, favorites = false) {
  collectionStatus = Object.hasOwn(statuses,id) ? id : '';
  const entries = archive.entries.filter(e => favorites ? isRated(e) && e.rating >= 4 : !collectionStatus || e.status === collectionStatus);
  return title('MY COLLECTION', favorites ? '高评分收藏' : '我的香水', '记录试香、使用和收藏。', button('新增香水','new')) +
    (favorites ? '' : '<div class="pills"><a href="#collection"' + (!collectionStatus ? ' aria-current="page"' : '') + '>全部</a>' + Object.entries(statuses).map(([key,label]) => `<a href="#collection/${key}"${collectionStatus === key ? ' aria-current="page"' : ''}>${label}</a>`).join('') + '</div>') +
    (entries.length ? grid(entries,true) : empty('暂无香水记录','从资料馆选择香水，或手动添加一款。',button('浏览资料馆','library','secondary')));
}

function options(choices, value, placeholder = '不限') {
  return (placeholder ? `<option value="">${esc(placeholder)}</option>` : '')
    + choices.map(option => {
      const [key,label] = Array.isArray(option) ? option : [option,option];
      return `<option value="${esc(key)}"${String(key) === String(value ?? '') ? ' selected' : ''}>${esc(label)}</option>`;
    }).join('');
}
function selectField(name,label,choices,value,placeholder) {
  return `<label>${esc(label)}<select name="${name}">${options(choices,value,placeholder)}</select></label>`;
}

function library(brandId = '') {
  const b = brandFor(brandId);
  const source = b ? archive.products.filter(p => p.brandId === b.id) : archive.products;
  const inputs = [
    !b && selectField('brandId','品牌',archive.brands.map(b => [b.id,b.name]),catalogQuery.brandId),
    selectField('family','香调家族',unique(source.map(p=>p.family)),catalogQuery.family),
    selectField('note','主要香材',unique(source.flatMap(p=>[p.notes,p.top,p.heart,p.base].flat())),catalogQuery.note),
    selectField('concentration','浓度',unique(source.map(p=>p.concentration)),catalogQuery.concentration),
    selectField('series','系列',unique(source.map(p=>p.series)),catalogQuery.series),
    selectField('year','年份',unique(source.map(p=>p.year)).reverse(),catalogQuery.year),
    selectField('status','资料状态',Object.entries(statusNames),catalogQuery.status)
  ].filter(Boolean).join('');
  const results = source.filter(p => catalogMatches(p,{...catalogQuery,brandId: b ? b.id : catalogQuery.brandId}));
  const heading = b ? title('FRAGRANCE HOUSE',b.name,'',button('返回资料馆','library','secondary')+button('编辑品牌','brand-edit/'+b.id,'secondary')) :
    title('FRAGRANCE LIBRARY','香水资料馆','按品牌、版本和香材查阅产品档案。',button('补录产品','product-new','secondary')+button('新增品牌','brand-new','secondary'));
  return heading +
    (b ? `<section class="brand-intro"><div><p class="eyebrow">${b.founded ? '创立于 ' + esc(b.founded) : '品牌资料'}</p><h2>${esc(b.name)}</h2><p>${esc(b.description)}</p><p>${esc(b.philosophy)}</p>${link(b.officialUrl,'品牌官网')}</div><div><h3>主要系列</h3>${tagList(b.series)}<h3>代表香水</h3>${tagList(b.representatives)}<h3>参考资料</h3>${(b.sources ?? []).map((url,i) => link(url,'品牌出处 ' + (i+1))).join(' ')}</div></section>` : brandCards()) +
    `<form id="catalog-filters" class="filters"><label class="filter-search">搜索香水<input type="search" name="q" value="${esc(catalogQuery.q)}" placeholder="香水名称、香调或香材"></label><div class="filter-grid">${inputs}</div><div class="actions"><button class="button primary" type="submit">筛选</button><button type="button" class="button secondary" data-action="reset-filters">清除</button></div></form>
    <p class="result-count">${results.length} 款香水</p>${results.length ? grid(results.slice(0,catalogLimit)) : empty('没有符合条件的香水','试试调整筛选条件。')}
    ${results.length > catalogLimit ? '<button type="button" class="button secondary more" data-action="more">加载更多</button>' : ''}`;
}

function tagList(tags) {
  return tags?.length ? '<ul class="tags">' + tags.map(tag=>'<li>'+esc(tag)+'</li>').join('')+'</ul>' : '<span class="muted">尚未核实</span>';
}
const detailValue = (label,value,fallback = '尚未核实') => `<div><dt>${label}</dt><dd>${esc(value || fallback)}</dd></div>`;
function detailNotes(record) {
  return `<section class="panel"><h2>香调与香材</h2><dl class="note-details">${noteFields.map(([k,l]) => `<div><dt>${l}</dt><dd>${tagList(record[k])}</dd></div>`).join('')}</dl><details><summary>官方公开成分表</summary><p>${esc(record.ingredients || '未公开或尚未核实。')}</p><p class="muted">香调为闻香描述。实际成分以产品标签与品牌公布的版本为准。</p></details></section>`;
}
function recordDetail(record, entry = false) {
  if (!record) return title('FRAGRANCE STUDIO','找不到记录','此记录可能已经移除。',button('返回',entry?'collection':'library','secondary'));
  const p = entry ? productFor(record) : record;
  const related = p ? archive.entries.find(e => e.productId === p.id) : null;
  const productAction = related ? button('查看我的收藏','entry/'+related.id) : button('加入我的收藏','add/'+record.id);
  const actions = entry ? button('编辑记录','edit/'+record.id) + (p ? button('查看产品资料','product/'+p.id,'secondary') : '')
    : productAction + button('编辑资料','product-edit/'+record.id,'secondary');
  const variants = p ? archive.products.filter(item => item.id !== p.id && item.brandId === p.brandId && (item.name === p.name || p.variants?.includes(item.id) || (p.productGroup && item.productGroup === p.productGroup) || (p.variantGroup && item.variantGroup === p.variantGroup) || (p.groupId && item.groupId === p.groupId))) : [];
  return `<p class="breadcrumb"><a href="#${entry?'collection':'library'}">${entry?'我的香水':'香水资料馆'}</a> <span> / </span> ${entry || !p ? esc(record.brand) : '<a href="#brand/' + esc(p.brandId) + '">' + esc(record.brand) + '</a>'}</p>
  <div class="record-hero">
    <div>${picture(record,entry,true)}${entry && record.photos?.[0] ? '<a class="source" href="' + pathFor(record.id,record.photos[0].id,'original') + '" target="_blank" rel="noopener">查看预览图</a>' : (p?.imageUrl ? link(p.imageSource,'产品图片来源') : '')}</div>
    <div class="record-intro"><p class="eyebrow">${esc(record.brand)}</p><h1>${esc(record.name)}</h1><p class="meta">${esc([record.concentration,record.version && record.version !== record.concentration ? record.version : '',record.series].filter(Boolean).join(' · '))}</p>
    ${entry ? `<p class="rating" aria-label="${record.rating ?? 0} 星">${record.rating ? '★'.repeat(record.rating) : '尚未评分'}</p>` : '<p>' + esc(record.description || '官方描述尚未补录。') + '</p>'}
    <div class="actions">${actions}</div>
    <dl class="facts">${detailValue('香调家族',record.family)}${detailValue('上市年份',record.year)}
    ${entry ? detailValue('状态',statuses[record.status])+detailValue('容量',record.capacity) : detailValue('调香师',record.perfumer)+detailValue('资料状态',statusNames[record.status])}
    </dl>${!entry && record.availability ? '<p class="muted">' + esc(record.availability) + '</p>' : ''}</div>
  </div>
  <div class="detail-grid">${detailNotes(record)}
    ${entry ? `<section class="panel"><h2>个人使用</h2><p class="review">${esc(record.review || '暂无个人笔记。')}</p><dl class="facts">${detailValue('留香',record.longevity,'未填写')}${detailValue('扩散',record.projection,'未填写')}${detailValue('适合季节',record.seasons?.join('、'),'未填写')}${detailValue('适合场景',record.occasions?.join('、'),'未填写')}${detailValue('获得日期',record.acquired,'未填写')}${detailValue('使用期间',[record.started,record.ended].filter(Boolean).join(' 至 '),'未填写')}${detailValue('外置 SSD 原图路径',record.ssdPath,'未填写')}</dl></section>` :
    `<section class="panel"><h2>来源与版本</h2><dl class="facts">${detailValue('最近核实',record.checkedAt)}${detailValue('适用季节',record.seasons?.join('、'))}${detailValue('适用场景',record.occasions?.join('、'))}</dl>
    <p>${link(record.officialUrl,'官方产品页面')}</p>${record.sizes?.length ? '<h3>官网规格</h3><ul class="source-list">' + record.sizes.map(s=>'<li>'+ (link(s.officialUrl,s.size) || esc(s.size))+'</li>').join('')+'</ul>' : ''}<ul class="source-list">${(record.sources ?? []).filter(u => safeUrl(u) !== safeUrl(record.officialUrl)).map((u,i) => '<li>'+link(u,'资料来源 ' + (i+1))+'</li>').join('')}</ul>
    ${variants.length ? '<h3>相关版本</h3><ul class="source-list">' + variants.map(v=>'<li><a href="#product/'+encodeURIComponent(v.id)+'">'+esc([v.name,v.concentration,v.version !== v.concentration ? v.version : '',v.series].filter(Boolean).join(' · '))+'</a></li>').join('')+'</ul>':''}</section>`}
  </div>
  <div class="record-footer"><button class="button danger" type="button" data-action="${entry?'delete-entry':'delete-product'}" data-id="${esc(record.id)}">${entry?'删除收藏记录':'移除资料条目'}</button></div>`;
}

function profilePage(axisKey = '') {
  const data = profile(archive.entries);
  const axes = data.axes.filter(a => a.score !== null);
  const sorted = axes.sort((a,b) => b.score-a.score || b.samples.length-a.samples.length);
  const leading = sorted.slice(0,3);
  const lowest = sorted.at(-1);
  const ratedCount = archive.entries.filter(isRated).length;
  const confidence = data.count < 3 ? '样本很少，暂不比较香调排名。' : data.count < 10 ? '已有初步趋势。仍可通过更多试香扩充样本。' : '各香调的样本量不同，请结合每项样本数解读。';
  const selected = data.axes.find(a=>a.key===axisKey);
  const details = selected ? `<section class="panel axis-panel" id="axis-details"><h2>${selected.label} <small>${selected.english}</small></h2><p>${selected.score === null ? '暂无评分样本。' : Math.round(selected.score) + ' 分 · ' + selected.samples.length + ' 款香水'}</p>
    ${selected.samples.length ? '<ul class="sample-list">' + selected.samples.map(s => `<li><a href="#entry/${esc(s.id)}"><strong>${esc(s.name)}</strong><span>${esc(s.brand)}</span></a><span>${s.rating} 星 · 权重 ${Math.round(s.weight*100)}%</span></li>`).join('') + '</ul>' : ''}</section>` : '';
  return title('MY SCENT PROFILE','我的香气画像','基于填写评分与香调权重的个人试香和使用记录。') + `<div class="profile-grid"><section class="panel radar-panel"><h2>九个香调维度</h2>${radar(data)}<p class="small muted">点选香调查看相应记录。中心为 0 分，最外圈为 100 分。</p></section>
  <section class="panel insight"><h2>偏好概览</h2><p><strong>${data.count}</strong> 款香水参与计算</p><p class="muted">${confidence}</p>
  ${ratedCount > data.count ? '<p class="muted small">部分已评分记录缺少权重，或属于同一香水配方的其他包装。</p>' : ''}
  ${data.count >= 3 && sorted.length ? '<h3>当前得分较高的香调</h3><ul class="summary-list">'+leading.map(a=>`<li><a href="#axis/${a.key}">${a.label}</a><span>${Math.round(a.score)} 分 · ${a.samples.length} 款</span></li>`).join('')+'</ul>' : ''}
  ${data.count >= 3 && sorted.length > 1 && leading[0].score > lowest.score ? `<h3>当前相对低分的香调</h3><p><a href="#axis/${lowest.key}">${lowest.label}</a> · ${Math.round(lowest.score)} 分 · ${lowest.samples.length} 款</p>` : ''}
  ${!data.count ? button('记录一款香水','new','secondary') : ''}</section></div>
  ${details}
  <section class="panel band"><h2>香调评分与样本</h2><ul class="axis-list">${data.axes.map(a=>`<li><a href="#axis/${a.key}"><strong>${a.label}</strong><span>${esc(a.english)}</span></a><b>${a.score === null ? '无数据' : Math.round(a.score) + ' 分'}</b><span>${a.samples.length} 款</span>${a.samples.length ? '<small>贡献最高 · ' + esc(a.samples[0].name) + '</small>' : ''}</li>`).join('')}</ul>
  <details><summary>评分如何计算</summary><p>1–5 星对应 0、25、50、75、100 分。每款香水的九项权重归一化。每个香调按相应权重对所有样本评分取加权平均。正在使用、使用过、试香过且已评分的记录参与计算。每款香水只计一次，删除或修改后即时更新。</p></details></section>`;
}

function field(name,label,value = '',attributes = '') {
  return `<label>${label}<input name="${name}" value="${esc(value)}" ${attributes}></label>`;
}
function area(name,label,value = '',hint = '') {
  return `<label>${label}<textarea name="${name}" rows="3" placeholder="${esc(hint)}">${esc(value)}</textarea></label>`;
}
function tagButton(text) {
  return `<button class="tag-remove" type="button" data-action="remove-tag" data-value="${esc(text)}" aria-label="移除 ${esc(text)}">${esc(text)} <span aria-hidden="true">×</span></button>`;
}
function tagEditor(name,label,value = [],suggestions = []) {
  const dataId = 'tags-' + name;
  return `<div class="tag-field"><label for="field-${name}">${label}</label><div class="tag-editor" data-name="${name}">
   <div class="tag-values">${(value ?? []).map(tagButton).join('')}</div><div class="tag-input"><input id="field-${name}" aria-label="添加${label}" placeholder="输入标签" ${suggestions.length ? 'list="'+dataId+'"' : ''}><button type="button" class="tag-add" data-action="add-tag">添加</button></div>
   ${suggestions.length ? `<datalist id="${dataId}">${suggestions.map(s=>'<option value="'+esc(s)+'"></option>').join('')}</datalist>` : ''}</div></div>`;
}

function editRecord(record = {}, mode, sourceProduct = null) {
  const product = mode === 'product';
  const creating = !record.id;
  const formTitle = product ? (creating?'补录香水资料':'编辑香水资料') : sourceProduct ? '加入我的收藏' : (creating?'记录一款香水':'编辑个人记录');
  const back = sourceProduct ? 'product/'+sourceProduct.id : record.id ? (product?'product/':'entry/')+record.id : product?'library':'collection';
  const data = sourceProduct ? {...sourceProduct, id:'', productId: sourceProduct.id, status:'owned'} : record;
  const brands = archive.brands.map(b=>[b.id,b.name]);
  const known = unique([...concentrations, ...archive.products.map(p=>p.concentration),data.concentration]);
  const notes = unique(archive.products.flatMap(p=>[p.notes,p.top,p.heart,p.base].flat())).slice(0,160);
  const accords = unique(archive.products.flatMap(p=>p.accords ?? [])).slice(0,160);
  const relatedProduct = productFor(record) || sourceProduct;
  const productId = data.productId ?? '';
  if (sourceProduct && !data.capacity) data.capacity = sourceProduct.sizes?.length === 1 ? sourceProduct.capacity : '';
  const basic = `<fieldset><legend>基本资料</legend><div class="form-grid">
    ${product ? selectField('brandId','品牌',brands,data.brandId,'选择品牌') : field('brand','品牌',data.brand,'required maxlength="240"')}
    ${field('name','香水名称',data.name,'required maxlength="240"')}
    ${selectField('concentration','浓度',known,data.concentration,'选择浓度')}
    ${field('version','版本',data.version,'maxlength="240" placeholder="如 2025 限量版"')}
    ${field('series','系列',data.series,'maxlength="240"')}
    ${field('year','上市年份',data.year,'type="number" min="1000" max="2100"')}
    ${product ? field('perfumer','调香师',data.perfumer,'maxlength="240"') : field('capacity','容量',data.capacity,'placeholder="如 50 mL"')}
    ${field('family','香调家族',data.family,'maxlength="240" list="families"')}
  </div><datalist id="families">${unique(archive.products.map(p=>p.family)).map(s=>'<option value="'+esc(s)+'"></option>').join('')}</datalist></fieldset>`;
  const scent = `<fieldset><legend>香调与香材</legend><div class="form-grid">${noteFields.map(([key,label])=>tagEditor(key,label,data[key],key==='accords'?accords:notes)).join('')}</div>
    ${area('ingredients','官方公开成分表',data.ingredients,'仅记录公开的配方标签，未知可留空。')}
    <details ${product ? '' : 'open'}><summary>画像香调权重</summary><p class="muted small">填写 0–100 的相对权重，保存后会按比例计入画像。留空表示不计入该维度。资料馆预填权重可按闻香感受调整。</p><div class="form-grid weights">${dimensions.map(([key,label])=>field('weight-'+key,label,data.weights?.[key],'type="number" min="0" max="100" step="any" inputmode="decimal"')).join('')}</div></details></fieldset>`;
  const ratings = [['','未评分'], ...Array.from({length:5},(_,i)=>[String(i+1),(i+1)+' 星'])];
  const personal = `<fieldset><legend>个人使用</legend><div class="form-grid">
    ${selectField('status','使用状态',Object.entries(statuses),data.status || 'owned','')}
    ${selectField('rating','喜爱程度',ratings,data.rating,'')}
    ${field('acquired','购买或获得日期',data.acquired,'type="date"')}
    ${field('started','开始使用',data.started,'type="date"')}
    ${field('ended','结束使用',data.ended,'type="date"')}
    ${field('longevity','留香',data.longevity,'placeholder="如约 6 小时"')}
    ${field('projection','扩散',data.projection,'placeholder="如贴肤、适中"')}
    ${tagEditor('seasons','适合季节',data.seasons,seasons)}${tagEditor('occasions','适合场景',data.occasions,occasions)}
    </div>${area('review','闻香笔记',data.review,'记录你闻到的变化、场合与感受。')}</fieldset>
    <fieldset><legend>香水照片</legend>
      ${record.photos?.[0] || relatedProduct?.imageUrl ? '<div class="form-picture">' + picture({...data,id:record.id || '',photos:record.photos},true,true) + '</div>' : ''}
      <label>上传照片<input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,.heic,.heif"></label><p class="small muted">上传后自动压缩为轻量预览图（长边 ≤ 800px，≤ 100KB）存入本地 IndexedDB 与 JSON 备份；原图可归档至外置 SSD。</p>
      ${field('ssdPath','外置 SSD 原图路径 / 文件名（可选）',data.ssdPath,'maxlength="500" placeholder="例如：SSD/Fragrance/Creed_Aventus_01.jpg"')}
      ${record.photos?.length ? selectField('photoAction','现有照片',[['keep','保留当前照片'], ...(record.photos.length > 1?[['restore','恢复上一张照片']]:[]),['official',relatedProduct?.imageUrl ? '移除上传照片，使用资料馆图片' : '移除上传照片']], 'keep','') : ''}
    </fieldset>`;
  const sources = `<fieldset><legend>资料来源</legend>
    ${area('description','官方描述摘要',data.description)}
    <div class="form-grid">${selectField('status','资料状态',Object.entries(statusNames),data.status ?? 'unverified','')}
    ${field('availability','地区与库存说明',data.availability,'maxlength="240"')}
    ${field('checkedAt','最近核实日期',data.checkedAt || dateToday(),'type="date"')}
    ${field('officialUrl','官方产品页',data.officialUrl,'type="url" placeholder="https://"')}
    ${field('imageUrl','准确产品图片 URL',data.imageUrl,'type="url" placeholder="https://"')}
    ${field('imageSource','图片出处',data.imageSource,'type="url" placeholder="https://"')}
    ${tagEditor('seasons','适用季节',data.seasons,seasons)}${tagEditor('occasions','适用场景',data.occasions,occasions)}</div>
    ${area('sources','参考链接（每行一条）',data.sources?.join('\n'))}
  </fieldset>`;
  return title(product ? 'FRAGRANCE LIBRARY' : 'MY COLLECTION',formTitle, sourceProduct ? '产品资料已预填，可以补充照片与使用感受。' : '',button('取消',back,'secondary')) +
    `<form id="record-form" class="edit-form" data-mode="${mode}" data-id="${esc(record.id ?? '')}">
    <input type="hidden" name="revision" value="${esc(record.revision ?? '')}"><input type="hidden" name="productId" value="${esc(productId)}">
    ${basic}${product ? sources : personal}${scent}
    <p class="form-message" role="alert"></p><div class="actions form-actions"><button class="button primary" type="submit">${product?'保存资料':'保存收藏'}</button>${button('取消',back,'secondary')}</div></form>`;
}

function brandForm(b = {}) {
  return title('FRAGRANCE LIBRARY',b.id ? '编辑品牌' : '新增品牌','',button('取消',b.id?'brand/'+b.id:'library','secondary')) + `<form id="brand-form" class="edit-form" data-id="${esc(b.id)}">
  <fieldset><legend>品牌资料</legend><div class="form-grid">
  ${field('name','品牌名称',b.name,'required maxlength="240"')}${field('founded','创立年份',b.founded,'type="number" min="1000" max="2100"')}
  ${field('officialUrl','官网',b.officialUrl,'type="url" placeholder="https://"')}</div>
  ${area('description','品牌背景',b.description)}${area('philosophy','设计理念',b.philosophy)}
  <div class="form-grid">${tagEditor('series','主要系列',b.series)}${tagEditor('representatives','代表香水',b.representatives)}</div>
  ${area('sources','参考链接（每行一条）',b.sources?.join('\n'))}</fieldset>
  <p class="form-message" role="alert"></p><button class="button primary" type="submit">保存品牌</button></form>`;
}

function searchPage(query) {
  const records = archive.entries.filter(e => matches(e,query));
  const products = archive.products.filter(p => matches(p,query));
  return title('SEARCH','搜索结果',query ? '搜索词 · ' + query : '输入品牌、香水、香调或笔记。') +
    '<section>'+sectionHead('我的香水 · '+records.length)+(records.length ? grid(records,true) : empty('无匹配收藏'))+'</section>' +
    '<section class="band">'+sectionHead('资料馆 · '+products.length)+(products.length ? grid(products.slice(0,48)) : empty('无匹配产品'))+
    (products.length>48?'<p class="muted">显示前 48 项。可在资料馆进一步筛选。</p>':'')+'</section>';
}

function settings() {
  return title('DATA & BACKUPS','数据与备份','收藏和上传照片保存在此私有 Site。') +
    `<div class="settings-grid"><section class="panel"><h2>导出档案</h2><p>完整 JSON 包含品牌、产品、个人收藏、图片清单、原图和缩略图。</p>
    <div class="actions"><button class="button primary" data-action="export-json">导出完整 JSON</button><button class="button secondary" data-action="export-csv">导出收藏 CSV</button><button class="button secondary" data-action="export-images">导出图片清单</button></div></section>
    <section class="panel"><h2>从 JSON 恢复</h2><p>恢复缺失的品牌、产品和收藏。已有个人记录和手动更新的资料保留原样。备份里的资料修订可以恢复到初始目录。</p>
    <form id="restore-form"><label>选择完整备份<input type="file" name="backup" accept="application/json,.json" required></label>
    <p class="form-message" role="alert"></p><button class="button secondary" type="submit">导入并恢复</button></form></section></div>
    <p class="small muted">档案结构版本 ${esc(archive.schemaVersion ?? 1)}</p>`;
}

function render() {
  const [page,id] = route();
  document.querySelectorAll('[data-nav]').forEach(link=>{
    const active = ({
      home:['home'],collection:['collection','favorites','new','entry','edit','add'],
      library:['library','brand','brand-new','brand-edit','product','product-new','product-edit'],
      profile:['profile','axis']
    })[link.dataset.nav].includes(page);
    if (active) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  if (page === 'search') $('[name=q]', $('#global-search')).value = id;
  if (loadError) {
    main.innerHTML = empty('暂时无法打开档案馆',loadError.message,'<button class="button secondary" data-action="retry">重试</button>');
    return;
  }
  const record = entryFor(id);
  const product = archive.products.find(p=>p.id===id);
  const brand = brandFor(id);
  const views = {
    home: dashboard,
    collection: () => collection(id),
    favorites: () => collection('',true),
    library: () => library(),
    brand: () => brand ? library(id) : library(),
    profile: () => profilePage(),
    axis: () => profilePage(id),
    product: () => recordDetail(product),
    entry: () => recordDetail(record,true),
    new: () => editRecord({},'entry'),
    edit: () => record ? editRecord(record,'entry') : recordDetail(null,true),
    add: () => product ? editRecord({},'entry',product) : recordDetail(null),
    'product-new': () => editRecord({},'product'),
    'product-edit': () => product ? editRecord(product,'product') : recordDetail(null),
    'brand-new': () => brandForm(),
    'brand-edit': () => brand ? brandForm(brand) : library(),
    search: () => searchPage(id),
    settings
  };
  main.innerHTML = (Object.hasOwn(views,page) ? views[page] : dashboard)();
  for (const img of main.querySelectorAll('.picture img')) {
    const update = () => img.classList.add('loaded');
    if (img.complete && img.naturalWidth) update();
    else img.addEventListener('load',update,{once:true});
  }
}

function addTags(editor) {
  const input = $('input',editor);
  const holder = $('.tag-values',editor);
  const old = new Set([...holder.children].map(el => el.dataset.value));
  for (const value of splitTags(input.value)) if (!old.has(value)) holder.insertAdjacentHTML('beforeend',tagButton(value));
  input.value = '';
  input.focus();
}

function formData(form) {
  const data = Object.fromEntries(new FormData(form));
  delete data.photo;
  for (const editor of form.querySelectorAll('.tag-editor')) {
    data[editor.dataset.name] = [...new Set([
      ...[...$('.tag-values',editor).children].map(el=>el.dataset.value),
      ...splitTags($('input',editor).value)
    ])];
  }
  if (data.sources !== undefined) data.sources = data.sources.split(/\r?\n/).map(u=>u.trim()).filter(Boolean);
  data.weights = {};
  for (const [key] of dimensions) {
    const field = 'weight-'+key;
    if (data[field] !== '' && data[field] != null) data.weights[key] = Number(data[field]);
    delete data[field];
  }
  return data;
}

async function thumbnail(file) {
  if (file.size > 12*1024*1024) throw Error('照片超过 12 MB。');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve,reject) => {
      img.onload = resolve;
      img.onerror = () => reject(Error('此浏览器无法读取该照片。请将照片转换为 JPEG 或 PNG 后重试。'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 600 / Math.max(img.naturalWidth,img.naturalHeight));
    canvas.width = Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height = Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f7f4ec';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return await new Promise((resolve,reject)=>canvas.toBlob(b => b ? resolve(b) : reject(Error('无法生成照片缩略图。')),'image/jpeg',0.83));
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function saveRecord(form) {
  const data = formData(form);
  if (!data.concentration) throw Error('请选择香水浓度。');
  if (form.dataset.mode === 'product' && !data.brandId) throw Error('请选择品牌。');
  const id = form.dataset.id || crypto.randomUUID();
  if (form.dataset.mode === 'product') {
    const current = archive.products.find(p=>p.id===id);
    await api('/api/products/'+id,jsonOptions('PUT',{...current,...data}));
    await refresh();
    go('product/'+id);
  } else {
    const file = form.elements.photo.files[0];
    let options = jsonOptions('PUT',data);
    if (file) {
      if (file.size > 12*1024*1024) throw Error('照片超过 12 MB。');
      const photos = new FormData();
      photos.set('record',JSON.stringify(data));
      photos.set('current',file);
      options = {method:'PUT',body:photos};
    }
    await api('/api/entries/'+id,options);
    await refresh();
    go('entry/'+id);
  }
  notify('已保存到本地档案。');
}

async function saveBrand(form) {
  const id = form.dataset.id || crypto.randomUUID();
  await api('/api/brands/'+id,jsonOptions('PUT',{...formData(form),revision:brandFor(id)?.revision}));
  await refresh();
  go('brand/'+id);
  notify('已保存品牌资料。');
}

const dataUrlBlob = url => {
  const [header,body] = url.split(',',2);
  return new Blob([Uint8Array.from(atob(body),c=>c.charCodeAt(0))],{type:header.slice(5,-7)});
};

const fileToDataUrl = file => new Promise((resolve,reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content],{type}));
  const a = document.createElement('a');
  a.download = name;
  a.href = url;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}

function imageManifest(data) {
  return {
    schemaVersion:data.schemaVersion,
    uploaded:data.entries.flatMap(e=>e.photos.map(p=>({
      entryId:e.id,photoId:p.id,name:p.name,type:p.type,size:p.size,
      original:pathFor(e.id,p.id,'original'),thumbnail:pathFor(e.id,p.id,'thumb')
    }))),
    official:[...data.products,...(data.hiddenProducts ?? [])].filter(p=>p.imageUrl).map(p=>({
      productId:p.id,version:p.version,imageUrl:p.imageUrl,source:p.imageSource
    }))
  };
}

async function exportArchive(kind) {
  if (kind === 'export-csv') {
    await refresh();
    download('fragrance-collection-'+dateToday()+'.csv',collectionCsv(archive.entries),'text/csv;charset=utf-8');
    return;
  }
  const data = await api('/api/backup');
  const images = imageManifest(data);
  if (kind === 'export-images') {
    download('fragrance-images-'+dateToday()+'.json',JSON.stringify(images,null,2),'application/json');
    return;
  }
  for (const item of images.uploaded) {
    notify('正在读取备份照片…');
    for (const kind of ['original','thumbnail']) {
      const response = await fetch(item[kind]);
      if (!response.ok) throw Error('照片在导出期间不可读取，请重试。');
      item[kind+'Data'] = await fileToDataUrl(await response.blob());
    }
  }
  download('fragrance-studio-'+dateToday()+'.json',JSON.stringify({...data,images},null,2),'application/json');
}

async function restoreBackup(form) {
  const backupFile = form.elements.backup.files[0];
  if (!backupFile) throw Error('请选择完整的 JSON 备份。');
  let data;
  try { data = JSON.parse(await backupFile.text()); } catch { throw Error('无法读取此 JSON 备份。'); }
  if (data.schemaVersion !== 1 || !Array.isArray(data.brands) || !Array.isArray(data.products) || !Array.isArray(data.entries) || !Array.isArray(data.images?.uploaded)) throw Error('备份格式或版本不匹配。');
  const images = new Map(data.images.uploaded.map(p=>[p.entryId+'/'+p.photoId,p]));
  for (const entry of data.entries) {
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(entry.id) || !Array.isArray(entry.photos) || entry.photos.length > 2) throw Error('备份中有无效的收藏记录。');
    for (const p of entry.photos) {
      const image = images.get(entry.id+'/'+p.id);
      if (!/^data:image\/[^;,]+;base64,/.test(image?.originalData ?? '') || !/^data:image\/[^;,]+;base64,/.test(image?.thumbnailData ?? '')) throw Error('备份缺少收藏的原图或缩略图。');
    }
  }
  await api('/api/backup/metadata',jsonOptions('POST',{
    schemaVersion:data.schemaVersion, brands:data.brands,
    products:[...data.products,...(data.hiddenProducts ?? []).map(p=>({...p,hidden:true}))]
  }));
  let restored = 0;
  let skipped = 0;
  try {
    for (const e of data.entries) {
      notify('正在恢复收藏 ' + (restored+skipped) + ' / ' + data.entries.length);
      let options = jsonOptions('PUT',e);
      if (e.photos.length) {
        const payload = new FormData();
        payload.set('record',JSON.stringify(e));
        for (const [i,p] of e.photos.entries()) {
          const image = images.get(e.id+'/'+p.id);
          const name = i ? 'previous' : 'current';
          payload.set(name,dataUrlBlob(image.originalData),p.name || 'photo');
          payload.set(name+'Thumb',dataUrlBlob(image.thumbnailData),'thumbnail');
        }
        options = {method:'PUT',body:payload};
      }
      const result = await api('/api/restore/'+e.id,options);
      if (result.skipped) skipped++; else restored++;
    }
  } catch (error) {
    throw Error('已恢复 ' + restored + ' 条收藏。可再次选择同一备份继续。' + error.message);
  } finally {
    await refresh();
  }
  form.reset();
  notify('恢复完成，新增 '+restored+' 条收藏，跳过 '+skipped+' 条。');
}

document.addEventListener('submit',async event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  if (form.id === 'global-search') {
    go('search/'+encodeURIComponent(form.elements.q.value.trim()));
    return;
  }
  if (form.id === 'catalog-filters') {
    catalogQuery = Object.fromEntries(new FormData(form));
    catalogLimit = 24;
    render();
    return;
  }
  const work = {'record-form':saveRecord,'brand-form':saveBrand,'restore-form':restoreBackup}[form.id];
  if (!work) return;
  const submit = $('[type=submit]',form);
  const message = $('.form-message',form);
  message.textContent = '';
  submit.disabled = true;
  try { await work(form); }
  catch (error) { message.textContent = error.message; }
  finally { submit.disabled = false; }
});

document.addEventListener('keydown',event => {
  if (event.key !== 'Enter' || event.isComposing || !(event.target instanceof HTMLInputElement)) return;
  const editor = event.target.closest('.tag-editor');
  if (!editor) return;
  event.preventDefault();
  addTags(editor);
});

document.addEventListener('click',async event=>{
  const control = event.target.closest('[data-action]');
  if (!control || control.disabled) return;
  const action = control.dataset.action;
  if (action === 'remove-tag') { control.remove(); return; }
  if (action === 'add-tag') { addTags(control.closest('.tag-editor')); return; }
  if (action === 'reset-filters') { catalogQuery = {}; catalogLimit=24; render(); return; }
  if (action === 'more') {
    catalogLimit+=24;
    const scroll = window.scrollY;
    render();
    window.scrollTo(0,scroll);
    return;
  }
  control.disabled = true;
  try {
    if (action === 'retry') { await refresh(); render(); }
    if (action.startsWith('export-')) { await exportArchive(action); notify('已生成下载文件。'); }
    if (action === 'delete-entry' || action === 'delete-product') {
      const entry = action === 'delete-entry';
      const id = control.dataset.id;
      const record = entry ? entryFor(id) : archive.products.find(p=>p.id===id);
      if (record && window.confirm(entry ? '删除这条收藏及其上传照片？已有的备份仍可用来恢复。' : '从资料馆移除这款香水？')) {
        await api('/api/'+(entry?'entries/':'products/')+id,{method:'DELETE',headers:{'If-Match':record.revision}});
        await refresh();
        go(entry?'collection':'library');
        notify(entry?'已删除收藏。':'已移除资料条目。');
      }
    }
  } catch (error) { notify(error.message); }
  finally { control.disabled = false; }
});

let lastPage;
window.addEventListener('hashchange',()=>{
  const [page] = route();
  if (page === 'brand' || lastPage === 'brand') {
    catalogQuery = {};
    catalogLimit = 24;
  }
  lastPage = page;
  render();
  if (page === 'axis') $('#axis-details')?.scrollIntoView();
  else window.scrollTo(0,0);
});
window.addEventListener('pageshow',event=>{
  if (event.persisted) refresh().then(render).catch(error=>notify(error.message));
});
refresh().catch(error=>{ loadError=error; }).finally(render);
