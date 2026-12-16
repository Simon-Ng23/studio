import { catalog } from './catalog.js';
import { assetById, cardSource, officialCards } from './official.js';
import { roles, rolesById, sources } from './roles.js';
import { boards, comparison, recommend, summarize, configText, searchRoles } from './boards.js';
import { tactics, stages, teamGuides } from './tactics.js';
import { skills } from './skills.js';

const main = document.querySelector('main');
const globalForm = document.querySelector('#global-search');
const globalQuery = document.querySelector('#global-query');
const globalResults = document.querySelector('#search-results');
const globalStatus = document.querySelector('#global-status');
const sizes = [9, 12, 16];
const groupNames = {好人: '好人阵营', 狼人: '狼人阵营', 特殊: '特殊阵营'};
const groupClass = {好人: 'town', 狼人: 'wolf', 特殊: 'wild'};
const modules = [
  ['boards', '板子配置', '▤', '对比常见板子，为 6–20 人搭一套阵容。'],
  ['roles', '角色图鉴', '◈', `查 ${roles.length} 个角色 · ${roles.filter(role => role.category === '基本角色').length} 基本 · ${roles.filter(role => role.category === '新增角色').length} 新增`],
  ['tactics', '狼人战术', '☾', '从第一夜到残局，研究狼队的六种打法。'],
  ['skills', '游戏技巧', '✧', '练习听发言、看票型、站边与推理。']
];
const config = {input: '12', entries: recommend(12), addId: 'villager', presetId: ''};
let roleFilters = {query: '', group: '', type: '', level: '', category: ''};
const boardFilters = {query:'', category:'', size:'', wolves:'', role:'', group:'', level:''};
let tacticFilter = {size: '', type: ''};
let currentPage = '';

const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
const badge = (label, tone = '') => `<span class="badge ${tone}">${label}</span>`;
const action = (label, href, variant = '') => `<a href="${href}" class="button ${variant}">${label}</a>`;
const back = (label, href) => `<a class="back" href="${href}">${label}</a>`;
const header = (title, intro, eyebrow = '') => `<header class="page-heading">${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h1>${title}</h1><p>${intro}</p></header>`;
const section = (label, value) => value ? `<section class="prose-block"><h2>${label}</h2><p>${value}</p></section>` : '';
const selectOptions = (options, selected) => options.map(([value, label]) => `<option value="${escape(value)}"${String(value) === String(selected) ? ' selected' : ''}>${escape(label)}</option>`).join('');

function sourceLinks(refs) {
  return `<div class="sources"><h2>规则来源</h2><ul>${refs.map(key => {
    const [label, url] = sources[key];
    return `<li><a href="${url}" target="_blank" rel="noopener noreferrer">${label}<span class="sr-only">（新标签页）</span></a></li>`;
  }).join('')}</ul></div>`;
}

function home() {
  return `<section class="hero">
    <img src="./assets/moonlit-forest.jpg" width="1440" height="960" alt="" fetchpriority="high">
    <div class="hero-copy">
      <h1>狼人杀知识与<br>策略工作室</h1>
      <p>查板子、配角色，从第一夜到最后一票。</p>
      <div class="actions">${action('查看 12 人板子', '#/boards/12', 'primary')}${action('自定义配置', '#/builder')}</div>
    </div>
  </section>
  <section class="quick-section" aria-labelledby="quick-title">
    <h2 id="quick-title">按人数查板子</h2>
    <div class="quick-grid">${[[9, '标准局', '3 狼 · 3 神 · 3 民'], [12, '三套主流板子', '预女猎白 · 预女猎守 · 狼王守卫'], [16, '标准局', '4 狼 · 4 神 · 8 民']].map(([size, title, detail]) =>
      `<a href="#/boards/${size}" class="quick-card ${size === 12 ? 'featured' : ''}"><span class="size">${size}<small> 人</small></span><span><strong>${title}</strong><span class="muted">${detail}</span></span></a>`).join('')}</div>
  </section>
  <section class="module-section" aria-label="工作室功能">
    <div class="module-grid">${modules.map(([id, name, mark, text]) =>
      `<a href="#/${id}" class="card module-card"><span class="mark" aria-hidden="true">${mark}</span><h2>${name}</h2><p>${text}</p></a>`).join('')}</div>
  </section>`;
}

function summary(entries) {
  const {total, wolves, gods, villagers, special} = summarize(entries);
  return `<dl class="stats"><div><dt>总人数</dt><dd>${total}</dd></div><div class="wolf-text"><dt>狼人</dt><dd>${wolves}</dd></div><div class="town-text"><dt>神职</dt><dd>${gods}</dd></div><div><dt>平民</dt><dd>${villagers}</dd></div>${special ? `<div class="wild-text"><dt>特殊</dt><dd>${special}</dd></div>` : ''}</dl>`;
}

function boardList(size) {
  const selected = sizes.includes(Number(size)) ? Number(size) : 12;
  const visible = boards.filter(board => board.size === selected);
  return `${header('板子配置', '按人数查阵容、规则与实例，或根据本桌人数生成配置。')}
    <nav class="filter-bar" aria-label="预设人数">${[12, 9, 16].map(n => `<a href="#/boards/${n}" class="chip${selected === n ? ' active' : ''}"${selected === n ? ' aria-current="page"' : ''}>${n} 人</a>`).join('')}${action('常规板子', '#/boards/catalog/regular')}${action('创新板子', '#/boards/catalog/creative')}${action('自定义人数', '#/builder', 'primary')}</nav>
    <div class="cards three">${visible.map(board => `<a class="card board-card" href="#/boards/${selected}/${board.id}"><div class="card-meta">${badge(board.level)}<span>${summarize(board.lineup).wolves} 狼 · ${summarize(board.lineup).gods} 神 · ${summarize(board.lineup).villagers} 民</span></div><h2>${board.name}</h2><p>${board.intro}</p><span class="link-text">查看板子</span></a>`).join('')}</div>
    ${selected === 12 ? `<section class="panel comparison"><h2>12 人板子对比</h2><div class="table-scroll" tabindex="0" role="region" aria-label="12 人板子对照表"><table><thead><tr><th scope="col">比较项</th>${visible.map(b => `<th scope="col"><a href="#/boards/12/${b.id}">${b.name.slice(3)}</a></th>`).join('')}</tr></thead><tbody>${comparison.map(([label, ...cells]) => `<tr><th scope="row">${label}</th>${cells.map(value => `<td>${value}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>` : ''}
    <p class="note">本站预设附有具体规则口径。开始游戏前，请确认女巫自救、警长票权、平票、出局技能和胜负结算。</p>`;
}

function boardDetail(board) {
  const {size, lineup} = board;
  const isPreset = boards.some(entry => entry.id === board.id);
  return `${back(`返回 ${size} 人板子`, `#/boards/${size}`)}${header(board.name, board.intro, '预设板子')}
    <div class="detail-layout"><article class="panel article">
      <h2>角色名单</h2>
      <ul class="roster">${lineup.map(([id, count]) => {
        const role = rolesById[id];
        return `<li><a href="#/roles/${id}" title="查看${role.name}图鉴"><span class="role-mini ${groupClass[role.group]}" aria-hidden="true">${role.mark}</span><span><strong>${role.name} × ${count}</strong><span>${board.source && role.official ? role.official.skill : role.intro}</span></span></a></li>`;
      }).join('')}</ul>
      ${section('板子特点', board.feature)}
      ${section('胜利条件', isPreset ? board.rules[0] : '具体胜负条款请核对该赛事附件或平台版型规则。')}
      ${section('好人阵营的优势与难点', board.good)}
      ${section('狼人阵营的优势与难点', board.wolf)}
      ${section('实战案例', board.example)}
      <section class="prose-block"><h2>规则与开局约定</h2><ul>${board.rules.map(rule => `<li>${rule}</li>`).join('')}</ul></section>
      ${board.source ? `<p><a href="${board.source[0]}" target="_blank" rel="noopener">官方阵容资料</a> · ${board.source[1]} · ${board.status}</p>` : ''}
      ${isPreset ? sourceLinks(board.id === 'king-guard' ? ['netease', 'king'] : ['netease', 'lal']) : ''}
    </article><aside class="side-panel">
      <section class="panel side-card"><h2>阵营分布</h2>${summary(lineup)}<div class="side-meta">${badge(board.level)}<p>${board.audience}</p></div></section>
      <section class="panel side-card"><h2>继续查阅</h2><div class="stack">${action(`查看 ${size} 人狼队策略`, `#/tactics/team/${size}`)}${isPreset ? action('带入自定义配置', `#/builder/${board.id}`) : action('返回板子图鉴', '#/boards/catalog')}</div></section>
    </aside></div>`;
}

function portrait(role, kind) {
  const asset = assetById[role.id];
  const path = asset?.[kind];
  return `<span class="portrait ${kind} ${groupClass[role.group]}" aria-hidden="true"><span class="role-emblem">${role.mark}</span>${path ? `<img src="${escape(path)}" alt="" loading="lazy" decoding="async" width="${asset.width}" height="${asset.height}">` : ''}</span>`;
}

function renderCatalog() {
  const options = (field, label, values) => `<label>${label}<select name="${field}">${selectOptions([['','全部'], ...values], boardFilters[field])}</select></label>`;
  return `${back('返回板子配置', '#/boards')}${header('板子图鉴', '按角色、人数和机制查找常规与创新板子。')}
    <form id="board-filters" class="panel filter-form library-filters">
      <label>板子名称<input type="search" name="query" value="${escape(boardFilters.query)}"></label>
      ${options('category','板子分类',['常规板子','创新板子'].map(x => [x,x]))}
      ${options('size','玩家人数',sizes.map(x => [x,x+' 人']))}
      ${options('wolves','狼人数量',[3,4].map(x => [x,x+' 狼']))}
      ${options('role','包含角色',roles.map(x => [x.id,x.name]))}
      ${options('group','阵营组合',[['two','好人＋狼人'],['three','含第三方']])}
      ${options('level','难度',[...new Set(catalog.map(board=>board.level))].map(x => [x,x]))}
    </form><p id="catalog-count" class="result-label" role="status"></p><div id="catalog-results" class="cards three"></div>`;
}

function updateCatalog() {
  const f = boardFilters;
  const visible = catalog.filter(b => {
    const total = summarize(b.lineup);
    return b.name.includes(f.query.trim()) && (!f.category || f.category === b.category) &&
      (!f.size || Number(f.size) === b.size) && (!f.wolves || Number(f.wolves) === total.wolves) &&
      (!f.role || b.lineup.some(([id]) => id === f.role)) &&
      (!f.group || (f.group === 'three') === Boolean(total.special)) && (!f.level || b.level === f.level);
  });
  document.querySelector('#catalog-count').textContent = `显示 ${visible.length} 套板子`;
  document.querySelector('#catalog-results').innerHTML = visible.map(b => `<a class="card" href="#/boards/${b.size}/${b.id}">${badge(b.category)} ${badge(b.status)}<h2>${b.name}</h2><p>${b.intro}</p></a>`).join('');
}

function roleCard(role) {
  return `<a class="card role-card ${groupClass[role.group]}" href="#/roles/${role.id}">${portrait(role, 'avatar')}
    <div class="card-meta">${badge(groupNames[role.group], groupClass[role.group])}<span>${role.level}</span></div><h2>${role.name}</h2><p>${role.intro}</p><span class="label">${role.type}</span></a>`;
}

function updateRoleResults() {
  const {query, group, type, level, category} = roleFilters;
  const visible = searchRoles(query).filter(role => (!group || role.group === group) && (!type || role.type === type) && (!level || role.level === level) && (!category || role.category === category));
  document.querySelector('#role-count').textContent = `显示 ${visible.length} 个角色`;
  document.querySelector('#role-results').innerHTML = visible.length ? visible.map(roleCard).join('') : '<p class="empty">没有符合条件的角色。请改用其他名称或清除筛选。</p>';
}

function roleList() {
  return `${header('角色图鉴', '查询技能时机、胜利条件、实战用法与各版本的规则边界。')}
    <form id="role-filters" class="panel filter-form library-filters" role="search" aria-label="筛选角色">
      <label>角色名称<input type="search" name="query" placeholder="如：守卫、狼王" value="${escape(roleFilters.query)}"></label>
      <label>分类<select name="category">${selectOptions([['','全部角色'],['基本角色','基本角色'],['新增角色','新增角色']],roleFilters.category)}</select></label>
      <label>阵营<select name="group">${selectOptions([['','全部阵营'], ...Object.entries(groupNames)], roleFilters.group)}</select></label>
      <label>技能类型<select name="type">${selectOptions([['','全部技能'], ...[...new Set(roles.map(role => role.type))].map(type => [type, type])], roleFilters.type)}</select></label>
      <label>难度<select name="level">${selectOptions([['','全部难度'], ...['入门','进阶','高阶'].map(level => [level, level])], roleFilters.level)}</select></label>
      <button class="button reset-filter" type="reset">清除筛选</button>
    </form><p class="result-label" id="role-count" role="status"></p><div class="cards four" id="role-results"></div>
    <p class="note">官网卡牌展示共 ${officialCards.length} 条，含附加身份警长。角色美术素材来源：<a href="${cardSource}" target="_blank" rel="noopener">网易狼人杀官方网站</a>。当前立绘由用户提供，仅供本站个人私有使用，原始来源记录保留。</p>`;
}

function roleDetail(role) {
  const matches = catalog.filter(board => board.lineup.some(([id]) => id === role.id));
  return `${back('返回角色图鉴', '#/roles')}${header(role.name, role.intro, groupNames[role.group])}
    <div class="detail-layout"><article class="panel article">
      ${role.official ? `<section class="prose-block"><h2>官方规则</h2><p>${role.official.skill}</p><p><a href="${role.official.sourcePage}" target="_blank" rel="noopener">网易原始资料</a></p></section>` : ''}
      ${section('角色定位', `${groupNames[role.group]} · ${role.type} · ${role.intro}`)}
      ${role.play ? section('知识库规则版本', role.skill) : ''}
      ${section('技能发动时机', role.timing)}
      ${section('夜间行动', role.night)}
      ${section('胜利条件', role.win)}
      ${section('实战总结', role.play)}
      ${section('进阶技巧', role.advanced)}
      ${section('常见错误', role.errors)}
      ${section('与其他角色的互动', role.interaction)}
      ${section('适用板子', role.boards)}
      ${section('规则差异及特殊房规', role.variants)}
      ${role.refs.length ? sourceLinks(role.refs) : ''}
    </article><aside class="side-panel">
      <section class="panel side-card ${groupClass[role.group]}">${portrait(role, 'illustration')}<h2>规则版本</h2><p>${role.version}</p><div class="tags">${badge(role.type)}${badge(role.level)}</div></section>
      ${matches.length ? `<section class="panel side-card linked-boards"><h2>包含此角色的板子</h2><div class="stack">${matches.map(board => action(`${board.category} · ${board.name}`, `#/boards/${board.size}/${board.id}`)).join('')}</div></section>` : ''}
    </aside></div>`;
}

function updateTacticResults() {
  const {size, type} = tacticFilter;
  const visible = tactics.filter(tactic => (!size || tactic.sizes.includes(Number(size))) && (!type || tactic.id === type));
  const teams = teamGuides.filter(team => !size || team.size === Number(size));
  document.querySelector('#tactic-count').textContent = `显示 ${visible.length} 种战术`;
  document.querySelector('#tactic-results').innerHTML = visible.length ? visible.map(tactic =>
    `<a class="card tactic-card ${tactic.id === 'charge' ? 'featured' : ''}" href="#/tactics/${tactic.id}"><div class="card-meta">${badge(tactic.sizes.map(n => n + ' 人').join(' / '))}</div><h2>${tactic.name}</h2><p>${tactic.intro}</p><span class="link-text">查看分阶段战术</span></a>`).join('') : '<p class="empty">此人数下没有推荐这项战术。可以切换人数或查看本桌的团队策略。</p>';
  document.querySelector('#team-results').innerHTML = teams.map(team => `<a class="card" href="#/tactics/team/${team.size}"><h3>${team.size} 人狼队策略</h3><p>${team.intro}</p></a>`).join('');
}

function tacticList() {
  return `${header('狼人战术', '冲锋、倒钩等名称描述玩家在对局中的战术定位。正式角色请查角色图鉴。')}
    <form class="panel filter-form tactic-filters" id="tactic-filters" aria-label="筛选战术">
      <label>对局人数<select name="size">${selectOptions([['','全部人数'], ...sizes.map(n => [n, n + ' 人'])], tacticFilter.size)}</select></label>
      <label>战术类型<select name="type">${selectOptions([['','全部战术'], ...tactics.map(tactic => [tactic.id, tactic.name])], tacticFilter.type)}</select></label>
      <button class="button reset-filter" type="reset">清除筛选</button>
    </form><p class="result-label" id="tactic-count" role="status"></p><div class="cards three" id="tactic-results"></div>
    <section class="team-section"><h2>不同人数的狼队策略</h2><div class="cards three" id="team-results"></div></section>`;
}

function tacticDetail(tactic) {
  return `${back('返回狼人战术', '#/tactics')}${header(tactic.name, tactic.intro, '战术定位')}
    <div class="reading-layout">
      <nav class="panel contents anchor" id="contents" tabindex="-1" aria-label="战术目录"><h2>目录</h2>
      <a href="#/tactics/${tactic.id}/overview">战术总览</a>
      ${stages.map((stage, index) => `<a href="#/tactics/${tactic.id}/phase-${index + 1}">${stage}</a>`).join('')}</nav>
      <article class="panel article">
        <section class="prose-block anchor" id="overview" tabindex="-1"><h2>战术总览</h2>
          <dl class="detail-list">${[['核心目标', tactic.goal], ['适用局势', tactic.fit], ['适用人数', tactic.sizes.join('、') + ' 人'], ['适合的玩家', tactic.player], ['优势', tactic.strength], ['风险', tactic.risk], ['实战方法', tactic.play], ['常见错误', tactic.mistake], ['调整与补救', tactic.recovery]].map(([label, text]) => `<div><dt>${label}</dt><dd>${text}</dd></div>`).join('')}</dl>
        </section>
        ${tactic.phases.map(([title, scene, decision, sample], index) => `<section class="prose-block anchor phase" id="phase-${index + 1}" tabindex="-1">
          <h2>${stages[index]}</h2><h3>${title}</h3><p>${scene}</p>${decision ? `<p><strong>决策建议</strong>　${decision}</p>` : ''}${sample ? `<blockquote>${sample}</blockquote>` : ''}<a class="back-to-contents" href="#/tactics/${tactic.id}/contents">返回目录</a>
        </section>`).join('')}
      </article>
    </div>`;
}

function teamDetail(team) {
  return `${back('返回狼人战术', '#/tactics')}${header(`${team.size} 人狼队策略`, team.intro)}
    <article class="panel article reading">${team.sections.map(([label, value]) => section(label, value)).join('')}
    ${action('查看同人数板子', `#/boards/${team.size}`)}</article>`;
}

function skillList() {
  return `${header('游戏技巧', '从发言与投票记录中找证据，用实例练习站边、身份推理和残局计算。')}
    <div class="cards three">${skills.map(skill => `<a class="card module-card" href="#/skills/${skill.id}"><span class="mark" aria-hidden="true">${skill.mark}</span><h2>${skill.name}</h2><p>${skill.intro}</p></a>`).join('')}</div>`;
}

function skillDetail(skill) {
  return `${back('返回游戏技巧', '#/skills')}${header(skill.name, skill.intro)}
    <article class="panel article reading">${section('分析方法', skill.method)}${section('实战案例', skill.example)}${section('上桌练习', skill.action)}</article>`;
}

function builder() {
  return `${back('返回预设板子', '#/boards')}${header('自定义人数配置', '输入 6–20 名玩家，获得可调整的角色名单。人数改变时会重新生成推荐。')}
    <div class="detail-layout builder-layout"><section class="panel article">
      <div class="builder-toolbar"><label for="players">玩家人数<input id="players" type="number" min="6" max="20" step="1" inputmode="numeric" value="${escape(config.input)}" aria-describedby="config-status"></label>
      <button id="restore" class="button" type="button">恢复推荐配置</button></div>
      <div id="config-summary"></div>
      <p id="config-status" class="validation" role="status"></p>
      <div id="config-rows"></div>
      <div id="config-tools">
        <div class="add-row"><label for="add-role">新增角色<select id="add-role">${selectOptions(roles.map(role => [role.id, role.name]), config.addId)}</select></label><button id="add-entry" type="button" class="button">添加一张</button></div>
        <div class="actions copy-actions"><button id="copy-config" type="button" class="button primary">复制配置文本</button><span id="copy-status" role="status"></span></div>
        <textarea id="copy-fallback" aria-label="可手动复制的配置" readonly hidden></textarea>
      </div>
    </section><aside class="side-panel"><section class="panel side-card">
      <h2>推荐依据</h2>
      <dl class="recommendation-list"><div><dt>6–8 人 · 快速娱乐局</dt><dd>2 狼、预言家、女巫，其余平民。</dd></div><div><dt>9–11 人</dt><dd>3 狼，神职加入猎人。</dd></div><div><dt>12–16 人</dt><dd>4 狼，神职加入守卫。</dd></div><div><dt>17–20 人</dt><dd>5 狼，沿用四名神职。</dd></div></dl>
      <p>人数增长时逐步增加狼队票力和好人的查验、反击、保护能力。其余座位留给平民。</p>
      <p class="note">此配置是开局基线。换入狼王、机械狼、情侣相关角色等会改变技能强度、胜负或结算，请按本桌规则和熟练度调整。</p>
    </section></aside></div>`;
}

function updateBuilder() {
  const target = Number(config.input);
  const recommended = recommend(target);
  const stats = summarize(config.entries);
  const valid = recommended !== null;
  const remaining = target - stats.total;
  const status = document.querySelector('#config-status');
  const countMessage = remaining === 0 ? `人数匹配，已配置 ${target} 张。` : `人数不匹配，还${remaining > 0 ? '缺' : '多'} ${Math.abs(remaining)} 张角色。`;
  status.textContent = valid ? `${target <= 8 ? '快速娱乐局 · ' : ''}${countMessage}` : '请输入 6–20 之间的整数。范围外暂不提供推荐。';
  status.classList.toggle('warning', !valid || remaining !== 0);
  document.querySelector('#players').setAttribute('aria-invalid', String(!valid));
  document.querySelector('#config-summary').innerHTML = valid ? summary(config.entries) : '';
  document.querySelector('#restore').disabled = !valid;
  document.querySelector('#config-tools').hidden = !valid;
  document.querySelector('#copy-status').textContent = '';
  document.querySelector('#copy-fallback').hidden = true;
  document.querySelector('#config-rows').innerHTML = valid ? `<h2>角色名单</h2><p class="muted editor-help">可替换一行同名角色，或用加减按钮调整数量。</p>
    ${stats.special ? '<p class="note">特殊角色按发牌计数。真实归属与胜负以本桌房规为准。</p>' : ''}
    ${config.entries.map(([id, count]) => {
      const role = rolesById[id];
      return `<div class="edit-row"><select data-replace="${id}" aria-label="替换${role.name}">${selectOptions(roles.map(entry => [entry.id, entry.name]), id)}</select>
        <div class="stepper"><button class="button" type="button" data-role="${id}" data-delta="-1" aria-label="减少${role.name}">−</button><output aria-label="${role.name}数量">${count}</output><button class="button" type="button" data-role="${id}" data-delta="1" aria-label="增加${role.name}">+</button></div>
        <a class="role-link" href="#/roles/${id}" aria-label="查看${role.name}规则">规则</a></div>`;
    }).join('')}` : '';
}

function adjustEntry(id, delta) {
  const entry = config.entries.find(([key]) => key === id);
  if (!entry) config.entries.push([id, delta]);
  else if (entry[1] + delta <= 0) config.entries = config.entries.filter(([key]) => key !== id);
  else entry[1] += delta;
}

async function copyConfig() {
  const value = configText(Number(config.input), config.entries);
  const status = document.querySelector('#copy-status');
  const fallback = document.querySelector('#copy-fallback');
  try {
    await navigator.clipboard.writeText(value);
    status.textContent = '配置已复制。';
  } catch {
    fallback.value = value;
    fallback.hidden = false;
    fallback.focus();
    fallback.select();
    status.textContent = '请复制下方已选中的配置文本。';
  }
}

function safeDecode(value) {
  try { return decodeURIComponent(value); } catch { return ''; }
}

function handleRoute() {
  if (location.hash === '#main') {
    main.focus();
    return;
  }
  const path = location.hash.replace(/^#\/?/, '').split('/');
  const [page, id, detail] = path;
  const anchor = page === 'tactics' && id !== 'team' && detail;
  const base = anchor ? path.slice(0, 2).join('/') : path.join('/');
  if (base !== currentPage || !main.firstElementChild) {
    currentPage = base;
    const board = page === 'boards' && catalog.find(board => String(board.size) === id && board.id === detail);
    const role = page === 'roles' && Object.hasOwn(rolesById, id) && rolesById[id];
    const tactic = page === 'tactics' && tactics.find(entry => entry.id === id);
    const team = page === 'tactics' && id === 'team' && teamGuides.find(entry => String(entry.size) === detail);
    const skill = page === 'skills' && skills.find(entry => entry.id === id);
    const preset = page === 'builder' && boards.find(entry => entry.id === id);
    if (preset && config.presetId !== preset.id) {
      Object.assign(config, {presetId: preset.id, input: String(preset.size), entries: preset.lineup.map(entry => [...entry])});
    }
    if (page === 'roles' && id === 'search') roleFilters = {query: safeDecode(detail ?? ''), group: '', type: '', level: '', category: ''};
    const renderers = {
      boards: () => board ? boardDetail(board) : id === 'catalog' ? renderCatalog() : boardList(id),
      builder,
      roles: () => role ? roleDetail(role) : roleList(),
      tactics: () => tactic ? tacticDetail(tactic) : team ? teamDetail(team) : tacticList(),
      skills: () => skill ? skillDetail(skill) : skillList()
    };
    if (page === 'boards' && id === 'catalog') {
      boardFilters.category = detail === 'regular' ? '常规板子' : detail === 'creative' ? '创新板子' : '';
    }
    main.innerHTML = Object.hasOwn(renderers, page) ? renderers[page]() : home();
    if (document.querySelector('#catalog-results')) updateCatalog();
    if (document.querySelector('#role-results')) updateRoleResults();
    if (document.querySelector('#tactic-results')) updateTacticResults();
    if (page === 'builder') updateBuilder();
    const title = main.querySelector('h1').textContent;
    document.title = page ? `${title}｜Werewolf Studio` : 'Werewolf Studio｜狼人杀知识与策略工作室';
    const sectionPage = page === 'builder' ? 'boards' : page;
    document.querySelectorAll('.main-nav a').forEach(link => {
      if (link.hash === `#/${sectionPage}`) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }
  closeGlobalSearch();
  main.querySelectorAll('.contents a').forEach(link => {
    if (link.hash === location.hash) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  if (anchor) {
    const target = document.getElementById(detail);
    target?.focus({preventScroll: true});
    target?.scrollIntoView();
  } else {
    window.scrollTo(0, 0);
    main.focus({preventScroll: true});
  }
}

function closeGlobalSearch() {
  globalResults.hidden = true;
  globalStatus.textContent = '';
}

function updateGlobalSearch() {
  const term = globalQuery.value.trim();
  if (!term) {
    closeGlobalSearch();
    return;
  }
  const results = searchRoles(term);
  globalStatus.textContent = `找到 ${results.length} 个角色`;
  globalResults.innerHTML = results.length ? results.slice(0, 6).map(role =>
    `<a href="#/roles/${role.id}"><strong>${role.name}</strong><span>${groupNames[role.group]}</span></a>`).join('') : '<p>没有找到角色。</p>';
  globalResults.innerHTML += `<a href="#/roles/search/${encodeURIComponent(term)}" class="all-results">查看全部搜索结果</a>`;
  globalResults.hidden = false;
}

globalQuery.addEventListener('input', updateGlobalSearch);
globalQuery.addEventListener('focus', updateGlobalSearch);
globalForm.addEventListener('focusout', event => {
  if (!globalForm.contains(event.relatedTarget)) closeGlobalSearch();
});
globalForm.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    globalQuery.focus();
    closeGlobalSearch();
  }
});
globalResults.addEventListener('click', event => {
  if (event.target.closest('a')?.hash === location.hash) {
    closeGlobalSearch();
    main.focus();
  }
});
globalForm.addEventListener('submit', event => {
  event.preventDefault();
  const term = globalQuery.value.trim();
  if (!term) return;
  const hash = `#/roles/search/${encodeURIComponent(term)}`;
  if (location.hash === hash) {
    Object.assign(roleFilters, {query: term, group: '', type: '', level: '', category: ''});
    main.innerHTML = roleList();
    updateRoleResults();
    closeGlobalSearch();
    main.focus();
  } else location.hash = hash;
});

main.addEventListener('error', event => {
  if (event.target.matches('.portrait img')) event.target.hidden = true;
}, true);
main.addEventListener('submit', event => event.preventDefault());
main.addEventListener('input', event => {
  const field = event.target;
  if (field.id === 'players') {
    config.input = field.value;
    config.entries = recommend(Number(field.value)) ?? [];
    updateBuilder();
  }
  if (field.closest('#board-filters')) {
    boardFilters[field.name] = field.value;
    updateCatalog();
  }
  if (field.closest('#role-filters')) {
    roleFilters[field.name] = field.value;
    updateRoleResults();
  }
});

main.addEventListener('change', event => {
  const field = event.target;
  if (field.closest('#tactic-filters')) {
    tacticFilter[field.name] = field.value;
    updateTacticResults();
  }
  if (field.id === 'add-role') config.addId = field.value;
  if (field.dataset.replace) {
    const previous = field.dataset.replace;
    const count = config.entries.find(([id]) => id === previous)[1];
    adjustEntry(previous, -count);
    adjustEntry(field.value, count);
    const replacement = field.value;
    updateBuilder();
    document.querySelector(`[data-replace="${replacement}"]`)?.focus();
  }
});

main.addEventListener('reset', event => {
  event.preventDefault();
  const fields = [...event.target.querySelectorAll('input,select')];
  fields.forEach(field => { field.value = ''; });
  if (event.target.id === 'role-filters') {
    roleFilters = {query: '', group: '', type: '', level: '', category: ''};
    updateRoleResults();
  } else {
    tacticFilter = {size: '', type: ''};
    updateTacticResults();
  }
});

main.addEventListener('click', event => {
  const presetLink = event.target.closest('a[href^="#/builder/"]');
  if (presetLink && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) config.presetId = '';
  const button = event.target.closest('button');
  if (!button) return;
  if (button.id === 'restore') {
    config.entries = recommend(Number(config.input));
    updateBuilder();
  }
  if (button.id === 'copy-config') copyConfig();
  if (button.id === 'add-entry') {
    adjustEntry(config.addId, 1);
    updateBuilder();
  }
  if (button.dataset.role) {
    const {role, delta} = button.dataset;
    adjustEntry(role, Number(delta));
    updateBuilder();
    (document.querySelector(`[data-role="${role}"][data-delta="${delta}"]`) ?? document.querySelector('#add-role')).focus();
  }
});

window.addEventListener('hashchange', handleRoute);
handleRoute();
