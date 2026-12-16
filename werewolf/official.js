import assets from './role-assets.json' with {type: 'json'};

export const assetById = Object.fromEntries(assets.map(asset => [asset.roleId, asset]));
export const officialCards = assets.filter(asset => asset.officialCard);
export const cardSource = 'https://www.langrensha.com/';
export const debutSource = 'https://langrensha.com/news/official/20221102/26904_1050315.html';

const skillTypes = {
  2:'交换', 10:'隐匿', 14:'阵营关系', 15:'票权干预', 21:'出局反击', 22:'技能封锁',
  23:'夜间狩猎', 24:'阵营关系', 26:'授予技能', 27:'票权干预', 28:'技能封锁',
  29:'查验', 30:'查验', 31:'夜间狩猎', 32:'保护', 33:'发言投票', 34:'放逐免除',
  35:'出局反击', 36:'技能封锁', 37:'查验', 38:'出局免疫', 39:'技能干预',
  40:'技能干预', 41:'技能模仿', 42:'保护', 43:'出局反击', 44:'技能模仿', 45:'查验'
};
const additional = [
  {roleId:'night-noble',roleName:'夜之贵族',faction:'狼人',sourcePage:debutSource,type:'延迟出局', skill:'从第二夜起可使另一名玩家成为夜仆，到下一晚天亮时出局。同一时间只保留一名夜仆；猎魔人命中时解除夜仆状态，本次狩猎不造成出局。'},
  {roleId:'awakened-idiot',roleName:'觉醒愚者',faction:'好人',sourcePage:debutSource,type:'保护',skill:'秘密之身可抵消一次放逐，也可在夜间尝试保护一名玩家；若保护未消耗秘密之身，会尝试保护自己。成功抵消后失去秘密之身。'}
];

export function expandRoles(existing) {
  const names = new Set(existing.map(role => role.id));
  const basics = new Set(['villager','seer','witch','hunter','guard','idiot','werewolf','wolf-king','white-wolf','knight','gravedigger']);
  return [
    ...existing.map(role => ({
      ...role,
      category: basics.has(role.id) ? '基本角色' : '新增角色',
      official: assetById[role.id]?.officialCard ? assetById[role.id] : null,
      aliases: [role.aliases, assetById[role.id]?.officialCard && assetById[role.id].roleName].filter(Boolean).join(' ')
    })),
    ...[...officialCards, ...additional].filter(card => !names.has(card.roleId)).map(card => ({
      id:card.roleId, name:card.roleName, group:card.faction, category:'新增角色', aliases:'',
      type:card.type ?? skillTypes[card.roleId.split('-')[1]], level:'进阶', mark:'◇',
      intro:card.skill, skill:card.skill, official:card,
      version:card.sourcePage === debutSource ? '网易上线公告 · 2022-11-02' : '网易官网卡牌展示 · 核对于 2026-11-28',
      timing:'请参阅技能说明中的行动窗口，未列出的行动顺序依该板规则。',
      win: card.roleId === 'official-24' ? '与崇拜对象一致。' : '依所选板子及阵营结算。来源未给出独立的胜利条款。',
      refs:[], variants:'未列明的优先级、结算或房规需查对应版型。'
    }))
  ];
}
