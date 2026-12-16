import { rolesById } from './roles.js';

const gods = ['seer', 'witch', 'hunter', 'guard'];
const core = gods.slice(0, 3);
const lineup = (wolves, villagers, godIds, king = false) => [
  ['werewolf', wolves - Number(king)],
  ...(king ? [['wolf-king', 1]] : []),
  ...godIds.map(id => [id, 1]),
  ['villager', villagers]
];

const common = '本站口径为暗牌屠边。淘汰全部狼人则好人胜，神职或平民任一边全出局则狼人胜。女巫全程不可自救，每夜至多一药。猎人被毒封枪。';
const shielding = '守卫可自守、可空守，不能连守同一人。同守同救仍出局，解药照常消耗。守护只防普通狼刀。';
const sheriff = '设警长。本站示例采用放逐票 1.5 倍，竞选平票先 PK。放逐平票默认候选人 PK 后重投，再平则无放逐。开局约定自爆中断警徽、移徽、重投资格及终局结算顺序。';

export const boards = [
  {
    id: 'standard-9', size: 9, name: '9人标准局', level: '入门', audience: '首次上桌、练习基本发言与票型的玩家',
    lineup: lineup(3, 3, core),
    intro: '三狼、三神、三民。发言轮短，一张转向票就能改结果。',
    feature: '没有守卫与白痴，轮次主要由放逐和女巫两药决定。默认无警长，第一天集中于一轮听发言与放逐。',
    good: '查验、药和枪都能纠正误推。平民只有三张，连续误推和夜刀落在民边会迅速逼近终局。',
    wolf: '三票能影响首轮，但人少易复盘谁在替谁改票。应留一位不依赖对跳输赢的队友。',
    rules: [common, '默认无警长。若房间允许首夜女巫自救或另设警长，开局说明。放逐同票默认候选人 PK 后重投，再平则当天无放逐。'],
    example: '1 号预言家报 7 号查杀，4 号对跳。没听清真假前，先比较谁能说明验人的理由，再看 7 号能否完整还原发言。只有 3 张平民时，随手从两位外置位里出一人会加快屠民。'
  },
  {
    id: 'seer-idiot', size: 12, name: '12人预女猎白', level: '标准', audience: '熟悉基本角色、初学警徽流与屠边的玩家',
    lineup: lineup(4, 4, [...core, 'idiot']),
    intro: '白痴翻牌可免一次放逐，明好人的发言和有效票权需要分开计算。',
    feature: '经典 4 狼 4 神 4 民。有警徽竞争，没有守卫。白痴翻牌后保留发言，失去投票权。',
    good: '白痴能拦下一次放逐错误并留下可靠发言，女巫可以延长真预言家的生存。后续若赛点票数不足，翻牌也无法代替好人投票。',
    wolf: '解药用过后没有盾挡刀，可对信息位推进。误推白痴可能让四狼的票型暴露，还送给好人一张公开身份。',
    rules: [common, sheriff, '白痴只有被白天投票放逐才触发翻牌免逐；夜刀或毒药不触发。翻牌后仍可发言。'],
    example: '7 号在放逐时翻白痴。原本投 7 的四人中，先问改票者 10 当时看到了什么信息。次日清票时把 7 的发言纳入判断，从有效票数里扣掉 7。'
  },
  {
    id: 'seer-guard', size: 12, name: '12人预女猎守', level: '进阶', audience: '会读警徽与票型，想练夜间轮次的玩家',
    lineup: lineup(4, 4, gods),
    intro: '守卫替代白痴。夜里要读刀口和盾，白天用警徽与放逐票整理身份。',
    feature: '守卫能让查验连续传出，也可能与女巫解药重叠。没有白痴翻牌自证，团队要靠发言、票型和已公开技能拼信息。',
    good: '盾能保住预言家或临近被屠的一边。守卫要记上一夜号码，并在缺乏公开沟通时推测女巫是否会救；平安夜的来源仍需辨认。',
    wolf: '可在断查验与清短边之间换目标，利用不能连守的限制。未确认女巫药与守卫上一夜目标前，不能把某个夜袭当作必定成功。',
    rules: [common, sheriff, shielding, '通常按守卫、狼人、女巫、预言家顺序处理夜技，猎人枪权由主持人另行确认。'],
    example: '第 1 天 3 号真预言家拿警徽，6 号守卫首夜守了自己。入第二夜时，若女巫首夜已经用掉解药，守 3 可争一轮查验；若解药仍在，要考虑与女巫重复。次日若平安，玩家先核对谁掌握什么信息。'
  },
  {
    id: 'king-guard', size: 12, name: '12人狼王守卫', level: '高阶', audience: '熟悉守卫结算，想练死因与连枪的玩家',
    lineup: lineup(4, 4, gods, true),
    intro: '三普通狼加一狼王。放逐狼王可能带来反击，死因会改变枪权。',
    feature: '保留守卫与女巫夜间博弈，加入狼王枪。轮次计算要区分谁先出局、遇到什么死因、枪口命中哪一边。',
    good: '女巫可在确定狼王时用毒封枪。贸然出一张有枪狼可能让关键神连带出局，枪声本身也不能证明身份。',
    wolf: '狼王可用合规出局换走短边的关键好人。若过早暴露会吃毒，被选作枪口的身份也可能判断错误。',
    rules: [common, sheriff, shielding, '本站默认正常投出或狼刀可开狼枪，女巫毒封枪，自爆不带人。两种枪互带默认可依次结算，出枪不亮身份。需先宣读末狼和最后一神的结算优先级。'],
    example: '9 号高度疑似狼王且 5 号被多人认作最后一神。若确认女巫有毒且当天有可推出的另一匹狼，可考虑白天出小狼、夜里用毒处理 9。这里要承受 9 号活到当夜和夜间结算的风险。'
  },
  {
    id: 'standard-16', size: 16, name: '16人标准局', level: '进阶', audience: '能做多轮笔记、适应大桌发言的玩家',
    lineup: lineup(4, 8, gods),
    intro: '四狼、四神、八民。好人票较多，重点在信息管理和归票。',
    feature: '民边比神边厚。警长可组织发言和归票，但长发言轮容易让开局证据失去上下文。',
    good: '八民带来投票和容错。分清查验、身份声明、民间推断，并在末位给可执行的主目标和备选。',
    wolf: '好人分票时四狼有机会影响放逐。民边较厚，长期盲目追民成本高；优先评估神边，遇到守卫仍要准备替代刀。',
    rules: [common, sheriff, shielding, '此处“标准局”指本站的 4 狼、4 神、8 民练习配置。建议先约定发言限时与票权，以免首轮听不全。'],
    example: '前半桌集中怀疑 13，后半桌集中怀疑 4。记下两个讨论组的理由和投票资格，等到末位再收敛目标。把“大家都在投 13”改成可核对的座位号。'
  }
];

export const comparison = [
  ['新增机制', '白痴放逐免除', '守卫挡普通狼刀', '守卫挡刀，狼王按死因开枪'],
  ['白天重点', '辨预言家并区分发言权与票权', '通过查验、票型及盾的边界判断身份', '估算放逐狼王后的枪权及枪口'],
  ['夜间重点', '女巫用药时机', '上夜盾与同守同救', '上夜盾、毒封枪与连环死因'],
  ['建议先练', '警徽流、站边与屠边计算', '预判刀口和保护目标', '逐步结算最后一民、最后一神或末狼']
];

export function recommend(players) {
  if (!Number.isInteger(players) || players < 6 || players > 20) return null;
  const wolves = players <= 8 ? 2 : players <= 11 ? 3 : players <= 16 ? 4 : 5;
  const godCount = Math.min(wolves, 4);
  return lineup(wolves, players - wolves - godCount, gods.slice(0, godCount));
}

export function summarize(entries) {
  const counts = {total: 0, wolves: 0, gods: 0, villagers: 0, special: 0};
  for (const [id, count] of entries) {
    const group = rolesById[id].group;
    const key = group === '狼人' ? 'wolves' : group === '特殊' ? 'special' : id === 'villager' ? 'villagers' : 'gods';
    counts[key] += count;
    counts.total += count;
  }
  return counts;
}

export function configText(players, entries) {
  const {total, wolves, gods, villagers, special} = summarize(entries);
  return [
    `${players} 人狼人杀配置（实际 ${total} 张）`,
    `狼人 ${wolves} · 神职 ${gods} · 平民 ${villagers}${special ? ` · 特殊 ${special}` : ''}`,
    ...entries.filter(([, count]) => count > 0).map(([id, count]) => `${rolesById[id].name} × ${count}`),
    ...(players === total ? [] : ['人数不匹配，请在开局前调整。']),
    '开局请确认胜负、夜序、票权与技能房规。'
  ].join('\n');
}

export function searchRoles(query) {
  const term = query.trim().toLocaleLowerCase('zh-CN');
  const matches = Object.values(rolesById).filter(role => `${role.name} ${role.aliases}`.toLocaleLowerCase('zh-CN').includes(term));
  return [...matches.filter(role => role.name === term), ...matches.filter(role => role.name !== term)];
}
