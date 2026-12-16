import { boards } from './boards.js';

const event26 = 'https://langrensha.com/20260710/31012_1307230.html';
const event23 = 'https://langrensha.com/2023/mps/20230313/38513_1077578.html';
const event21 = 'https://langrensha.com/2023/mps/20230521/38513_1083716.html';
const officialBase = 'https://langrensha.com/wanfa/guize/2017/10/18/26899_719311.html';
const events = [
  ['king-dream','狼王摄梦人','常规板子','wolf-king','seer witch hunter dreamer',event26,'2026-07-10','记录梦游保护、连梦及狼枪的出局顺序。'],
  ['white-guard','白狼王守卫','常规板子','white-wolf','seer witch hunter guard',officialBase,'2017-10-18','白狼王可在允许的白天窗口自曝带人，守卫只负责夜袭保护。'],
  ['gargoyle-grave','石像鬼守墓人','创新板子','gargoyle','seer witch hunter gravedigger',event26,'2026-07-10','记录守墓人的放逐反馈，区分石像鬼的独立查验与普通夜袭。'],
  ['beauty-knight','狼美人骑士','创新板子','wolf-beauty','seer witch knight guard',event26,'2026-07-10','优先核实骑士决斗的窗口和狼美人的连带死因。'],
  ['blood-moon','赤月猎魔人','创新板子','official-22','seer witch official-23 idiot',event26,'2026-07-10','考虑自曝后的好人封技和猎魔人夜狩时机。'],
  ['nightmare-dream','噩梦之影','创新板子','nightmare','seer witch hunter dreamer',event26,'2026-07-10','平安夜出现时，同时保留恐惧封刀与摄梦保护两种解释。'],
  ['mirror','镜隐迷踪','创新板子','official-44','guard witch hunter official-45',event26,'2026-07-10','查具体身份与模仿技能并存，须按行动时序解释神职技能。'],
  ['time-order','永序之轮','创新板子','official-28','seer witch guard official-27',event26,'2026-07-10','把第一次投票和翻牌重投分别记录，夜间另核对技能反作用。'],
  ['dawn','猎日逐光','创新板子','official-41','seer witch dreamer official-42',event23,'2023-03-13','比较吞噬、梦游和流光庇护的先后。'],
  ['pure-white','纯白夜影','创新板子','official-29','official-30 witch guard hunter',event21,'2023-05-21','纯白之女与狼巫均可从第二夜起通过查验造成出局。'],
  ['awakening','觉醒之夜','创新板子','night-noble','seer witch official-23 awakened-idiot',event21,'2023-05-21','夜仆延迟出局。猎魔人可以解除夜仆状态，觉醒愚者则有一次秘密之身。'],
  ['crow-fog','迷雾鸦影','创新板子','official-31','seer idiot dreamer official-32',event26,'2026-07-10','区分限制袭击范围的迷雾、正常夜袭与解封后的额外夜袭。']
];

export const catalog = [
  ...boards.map(board => ({...board, category:'常规板子', status:'本站预设', source: [9,16].includes(board.size) || board.id === 'seer-guard' ? null : [event26,'2026-07-10']})),
  ...events.map(([id,name,category,wolf,gods,url,date,mechanism]) => ({
    id,name:'12人'+name,size:12,category,status:id === 'white-guard' ? '历史规则' : '赛事',
    source:[url,date], mechanism, lineup:[['werewolf',3],[wolf,1],...gods.split(' ').map(id => [id,1]),['villager',4]],
    level:'高阶',audience:'熟悉警长、放逐与夜间结算的玩家',
    intro:mechanism, feature:mechanism,
    good:'先核对信息由哪项技能产生，再据此整理放逐顺序与保护优先级。',
    wolf:'把普通夜袭和特殊角色技能分开规划，按已公开的技能状态估算下一轮。',
    example:'复盘时按发生顺序记录每项行动、命中目标和实际结算结果，再检查哪一步改变了次日有效票。',
    rules:['来源确认此阵容。详细胜负条款及技能优先级以所选赛事或平台版本为准。']
  }))
];
