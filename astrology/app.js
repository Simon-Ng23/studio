"use strict";
import { chart, transit } from "./chart.bundle.js";
const main=document.querySelector("#main"), status=document.querySelector("#status");
let data=[], books=[], search=[], activeChart=null, observation=null, selected=null, timer, researchQuery="", researchBook="", evidence=new Set(), noteFilter="";
const e=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sign=["白羊","金牛","双子","巨蟹","狮子","处女","天秤","天蝎","射手","摩羯","水瓶","双鱼"];
const glyph="♈♉♊♋♌♍♎♏♐♑♒♓";
const byBook=()=>new Map(books.map(b=>[b.id,b]));
const planetNames=["Sun","Moon","Mercury","Venus","Mars","Jupiter","Saturn","Uranus","Neptune","Pluto","North Node","South Node"];
const symbols=["☉","☽","☿","♀","♂","♃","♄","♅","♆","♇","☊","☋"];
const meanings=["意志、核心认同与创造表达","情绪、安全感与习惯","思考、语言和信息流通","亲和、价值与审美","行动、冲突与欲望","拓展、信念与机会","界限、纪律、责任与时间","变革、独立与中断","想象、理想与边界消融","权力、转化与强度","月球轨道与黄道的升交点","月球轨道与黄道的降交点"];
const topicRows=[
["fundamentals","占星基础","Astrology Fundamentals","从地球视角理解黄道、本命盘与占星流派。","黄道是太阳在天球上周年视运动的路径。这里用地心黄经描述位置。热带黄道以春分点为零度，恒星黄道以选定的岁差基准定位。","黄经是角度，星座是黄道上的 30° 区间。","比较同一出生时刻切换两种黄道后星座位置的变化。",[]],
["signs","十二星座","Zodiac Signs","通过四元素与三模式组织十二个黄道区间。","火、土、风、水按顺序交替。基本、固定、变动分别可作为发起、维持、转变的阅读线索。传统分类也常称阳性／阴性，用于描述符号特质。","星座区间与实际天文星座边界不同。","把白羊、狮子、射手标为火象，再解释三者的模式差异。",["fundamentals"]],
["planets","行星与点位","Planets","用行星区分占星解释中的不同功能。","本命阅读中，行星回答什么功能，星座回答该功能如何表达，宫位回答涉及什么生活领域。月交点是几何点位。","同一颗行星的象征在古典判断和现代心理解释中有不同用途。","比较土星在不同星座但落入同一宫时的传统阅读。",["signs"]],
["houses","十二宫位","Houses","以出生地点和时刻建立生活领域的划分。","整宫制从上升所在星座起排，每座一宫。等宫制从上升的精确度数起排，每宫 30°。中天可以位于不同宫位。","第七宫与天秤座是两个不同分类。宫主星须按采用的守护体系确定。","在相同输入下切换宫制，找出宫位改变的行星。",["planets"]],
["aspects","相位与容许度","Aspects","识别 0°、60°、90°、120°、180° 五种主要相位。","比较两颗行星黄经的最短角距，再用选定的容许度判断是否纳入。刑相经常在现代解释中被视为张力，拱相经常被用来讨论相对顺畅的表达。","容许度属于解读方法。跨星座边界的度数相位与整座相位可以得到不同结果。","359° 和 2° 的最短角距为 3°。",["planets"]],
["interpretation","综合解盘","Chart Interpretation","从太阳、月亮、上升及命主星进入整盘阅读。","先观察行星分布并列出太阳、月亮、上升。依次核对命主星、行星的星座与宫位，再检查最紧密的相位能否解释观察到的主题。","将计算位置、所采用的占星传统与自己的综合判断分别记录。","选择三个可回溯的星盘配置，为每个配置写下观察与证据。",["houses","aspects"]],
["dignities","行星尊贵","Essential Dignities","理解古典占星通过守护、擢升、三分、界和面评估行星条件。","本质尊贵着眼于黄道位置。偶然条件关乎宫位、角度和其他关系。使用界或三分表前，先记录作者采用的体系。","尊贵评估属于传统方法，和心理占星中的成熟度概念用途不同。","从传统教材选同一颗行星，分别比较守护与擢升的规则。",["planets"]],
["transits","行运","Transit","比较指定时刻的天空与固定本命盘。","行运行星与本命行星形成相位，也可能通过本命宫位。本工作室按选择日期在档案时区中午取样，行运比较的最大容许度为 3°。","一次每日取样可能漏掉精确过境。行运观察可结合连续日期。","连续选择三个日期，观察同一组相位的误差变化。",["interpretation"]],
["progressions","次限","Secondary Progressions","研究以出生后一天象征一年的人生时间推运。","研究时记录作者如何定义附加时刻，以及如何处理推进轴点。","次限推进盘与同一天的天文行运盘用途不同。","阅读资料库中两本预测占星书，记录对推进月亮的处理。",["transits"]],
["solar-arc","太阳弧","Solar Arc","以推进太阳与本命太阳的黄经差作为推运弧度。","该方法以相同弧度移动所选本命点，再检查与本命位置的关系。","太阳弧与仅推进太阳的次限解读需要分别阅读。","在专题专著中找出作者采用的容许度。",["progressions"]],
["synastry","合盘","Synastry","比较两张本命盘之间的相位与叠宫。","研究时保留双方数据精度，注明相位是谁的行星触及谁的行星。","合盘与使用中点构造单一图的组合盘属于不同方法。","有一方出生时间未知时，列出应略过的叠宫判断。",["interpretation"]],
["solar-return","太阳回归","Solar Return","研究太阳回到本命太阳黄经的实际天文时刻。","通常使用回归瞬间绘图，宫位取决于采用的地点及宫制。对地点存在不同实践。","回归瞬间可能出现在生日不同的钟表时刻或日期。","比较作者选择出生地、居住地或实际所在地的方法。",["transits"]]
];
planetNames.forEach((name,i)=>topicRows.push([name.toLowerCase().replaceAll(" ","-"),name,name,meanings[i],i<10?"在现代占星的象征阅读中，可将它作为讨论「"+meanings[i]+"」的线索。先记录它的星座、宫位与相位，再决定是否应将这一线索纳入整盘阅读。":"平均交点来自月球轨道的平均模型。南交点与北交点相距 180°。","解释的重点随作者的流派和问题而变化。","从同一星盘找出该点最紧密的相位，并在研究区比较作者如何处理。",["planets","aspects"]]));
const houseNames=["自我与呈现","资源与价值","沟通与近距离环境","家庭与根基","创作与乐趣","劳动与日常照料","一对一关系","共有资源与转化","信念与远行","公共角色","社群与愿景","退隐与未明领域"];
const signEnglish=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
const signQualities=["直接发起","维持资源","交换信息","建立归属","自发表达","辨别与调整","协商关系","聚焦与深入","拓展视野","构建秩序","维持理念","感应与流动"];
const traditionalRulers=["Mars","Venus","Mercury","Moon","Sun","Mercury","Venus","Mars","Jupiter","Saturn","Saturn","Jupiter"];
const ordinal=["first","second","third","fourth","fifth","sixth","seventh","eighth","ninth","tenth","eleventh","twelfth"];
sign.forEach((title,i)=>topicRows.push(["sign-"+i,title+"座",signEnglish[i],signQualities[i],
  ["火","土","风","水"][i%4]+"象、"+["基本","固定","变动"][i%3]+"模式。传统守护星为 "+traditionalRulers[i]+"。在配置阅读中，将此座作为行星功能的表达方式来观察。",
  "留意讨论对象是太阳、月亮、上升还是其他点位。同样的落座可以服务于不同功能。",
  "挑选此座的一颗行星，分别记录行星功能与落座表达方式。",["signs",traditionalRulers[i].toLowerCase()]]));
houseNames.forEach((meaning,i)=>topicRows.push(["house-"+(i+1),"第 "+(i+1)+" 宫",ordinal[i]+" house",meaning,
  "本宫可作为 "+meaning+" 相关主题的观察入口。按当前宫位制记录宫头，查看落宫行星和宫主星，再把其相位纳入阅读。",
  "第 "+(i+1)+" 宫与序位相同的黄道星座属于不同分类。", "比较两个同落此宫的行星，各自如何表达这一宫位主题。",["houses"]]));
[
  ["conjunction","合相","Conjunction","0°","并置或聚焦"],["sextile","六合","Sextile","60°","协调的机会"],
  ["square","刑相","Square","90°","需要处理的张力"],["trine","拱相","Trine","120°","相对顺畅的表达"],["opposition","对冲","Opposition","180°","关联中的两端"]
].forEach(([id,title,en,deg,meaning])=>topicRows.push([id,title,en,"目标角度 "+deg,"常见现代解读主题为"+meaning+"。同时记录双方行星、落宫、误差及盘中的重复线索。","先核对作者的容许度及相位体系。","从当前盘中选同类相位，对比发生的宫位语境。",["aspects"]]));
const topics=Object.fromEntries(topicRows.map(row=>[row[0],row]));
const topicId=name=>name.toLowerCase().replaceAll(" ","-");
const cities={"上海":[31.2304,121.4737,"Asia/Shanghai"],"北京":[39.9042,116.4074,"Asia/Shanghai"],"广州":[23.1291,113.2644,"Asia/Shanghai"],"深圳":[22.5431,114.0579,"Asia/Shanghai"],"成都":[30.5723,104.0665,"Asia/Shanghai"],"香港":[22.3193,114.1694,"Asia/Hong_Kong"],"台北":[25.033,121.5654,"Asia/Taipei"],"新加坡":[1.3521,103.8198,"Asia/Singapore"],"东京":[35.6762,139.6503,"Asia/Tokyo"],"伦敦":[51.5072,-.1276,"Europe/London"],"纽约":[40.7128,-74.006,"America/New_York"],"洛杉矶":[34.0522,-118.2437,"America/Los_Angeles"],"悉尼":[-33.8688,151.2093,"Australia/Sydney"],"巴黎":[48.8566,2.3522,"Europe/Paris"],"温哥华":[49.2827,-123.1207,"America/Vancouver"]};
const headings={home:"工作室",learn:"学习中心",research:"研究工作台",practice:"实践工作台",library:"书籍资料库",journal:"笔记与案例"};
const displayDate=()=>new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"Asia/Shanghai"}).format(new Date());
function message(text){clearTimeout(timer);status.textContent=text;timer=setTimeout(()=>status.textContent="",5500)}
const ASTRO_KINDS=new Set(["chart","note","study","research"]);
const ASTRO_ID_RE=/^[a-zA-Z0-9-]{1,80}$/;
const ASTRO_GEN_RE=/^[a-f0-9-]{36}$/;
const astroImportStaging=new Map();
const astroMediaCache=new Map();
let astroPassagesCache=null;

async function syncAstroMedia(){
  if(!window.StudioStorage)return;
  const rows=await window.StudioStorage.listMedia("astrology");
  astroMediaCache.clear();
  for(const row of rows){
    if(row?.mediaKey&&row.payload)astroMediaCache.set(row.mediaKey,row.payload);
  }
}

function astroPhotoField(recordId,recordData){
  const pid=recordData?.photoId;
  const media=recordId&&pid?astroMediaCache.get(recordId+"/"+pid):null;
  const src=media?(media.previewDataUrl||media.thumbDataUrl||""):"";
  const sizeHint=media?.byteSize?`（${Math.round(media.byteSize/1024)} KB · ${media.width||""}×${media.height||""}）`:"";
  return (src?`<div style="margin:8px 0"><img src="${src}" alt="记录配图" style="max-width:100%;max-height:240px;border-radius:8px;display:block"><small class="muted">已压缩预览图${e(sizeHint)}</small><label><input type="checkbox" name="removePhoto"> 移除当前配图</label></div>`:"")+
    `<label>配图 / 牌阵截图（自动压缩 ≤ 800px / 100KB）<input name="photo" type="file" accept="image/*"></label>`+
    `<label>外置 SSD 原图 / 资料路径（可选）<input name="ssdPath" maxlength="500" value="${e(recordData?.ssdPath)}" placeholder="例如：SSD/Astrology/2026-spread-01.jpg"></label>`;
}

function astroSnippet(body,terms){
  const text=String(body||"");
  const idx=text.toLowerCase().indexOf((terms[0]||"").toLowerCase());
  const start=Math.max(0,idx-75);
  return (start?"…":"")+text.slice(start,start+220)+(text.length>start+220?"…":"");
}

function astroLoadRecords(){
  const raw=window.StudioStorage?.getItem("astrology","records",[]);
  const list=Array.isArray(raw)?raw.slice():[];
  return list.sort((a,b)=>String(b.updated||"").localeCompare(String(a.updated||""))||String(a.id||"").localeCompare(String(b.id||"")));
}

function astroSaveRecords(list){
  window.StudioStorage?.setItem("astrology","records",list);
}

async function api(path,{method="GET",body}={}){
  const m=String(method||"GET").toUpperCase();
  const [route,qs=""]=String(path).split("?");

  if(route==="state"&&m==="GET"){
    return astroLoadRecords();
  }

  if(route==="record"&&(m==="PUT"||m==="DELETE")){
    const {id,kind,data:recData}=body||{};
    if(!ASTRO_ID_RE.test(id??"")||!ASTRO_KINDS.has(kind))throw Error("记录标识无效。");
    const records=astroLoadRecords();
    if(m==="DELETE"){
      astroSaveRecords(records.filter(r=>!(r.id===id&&r.kind===kind)));
    }else{
      if(!recData||typeof recData!=="object"||JSON.stringify(recData).length>100000)throw Error("记录无效或过长。");
      const copy=JSON.parse(JSON.stringify(recData));
      if(kind==="chart")copy.result=chart(copy.input);
      const updated=new Date().toISOString();
      const idx=records.findIndex(r=>r.id===id);
      if(idx>=0){
        if(records[idx].kind!==kind)throw Error("记录类型不匹配。");
        records[idx]={id,kind,data:copy,updated};
      }else{
        records.unshift({id,kind,data:copy,updated});
      }
      astroSaveRecords(records);
    }
    return {ok:true};
  }

  if(route==="chart"&&m==="POST"){
    const {input,day}=body||{};
    try{
      const natal=chart(input);
      return day?transit(input,natal,day):natal;
    }catch(err){
      throw Error(err instanceof RangeError?"请检查日期或时区。若遇夏令时重复时刻，请选择第一次或第二次。":err.message);
    }
  }

  if(route==="library"&&m==="GET"){
    const rec=await window.StudioStorage?.getRecord("astrology","library","books");
    return Array.isArray(rec?.data)?rec.data:[];
  }

  if(route==="import"&&m==="POST"){
    const {generation,books:inBooks,passages,batch,total}=body||{};
    if(!ASTRO_GEN_RE.test(generation??""))throw Error("导入标识无效。");
    if(!astroImportStaging.has(generation)){
      astroImportStaging.set(generation,{books:[],batches:new Map()});
    }
    const stage=astroImportStaging.get(generation);
    if(Array.isArray(inBooks)&&inBooks.length&&inBooks.length<=100){
      stage.books=inBooks.map(b=>({...b,id:String(b.id??"").slice(0,10)}));
      return {ok:true};
    }
    if(Array.isArray(passages)&&passages.length&&passages.length<=75&&Number.isInteger(batch)&&batch>=0){
      stage.batches.set(batch,passages.map(p=>({
        book:String(p.book??"").slice(0,10),
        chapter:String(p.chapter??"").slice(0,250),
        page:Number.isInteger(p.page)?p.page:null,
        label:String(p.label??"").slice(0,50),
        ocr:Number.isFinite(p.ocr)?p.ocr:null,
        text:String(p.text??"").slice(0,1800)
      })));
      return {ok:true};
    }
    if(Number.isInteger(total)&&total>=0){
      if(!stage.books.length||stage.batches.size!==total)throw Error("索引批次尚未完整写入。");
      const allPassages=[];
      for(let i=0;i<total;i++){
        const chunk=stage.batches.get(i);
        if(!chunk)throw Error("索引批次尚未完整写入。");
        allPassages.push(...chunk);
      }
      await window.StudioStorage?.putRecord("astrology","library","books",stage.books);
      await window.StudioStorage?.putRecord("astrology","library","passages",allPassages);
      astroPassagesCache=allPassages;
      astroImportStaging.delete(generation);
      return {ok:true};
    }
    throw Error("导入批次无效。");
  }

  if(route==="search"&&m==="GET"){
    const params=new URLSearchParams(qs);
    const q=(params.get("q")||"").slice(0,150);
    const terms=q.match(/[\p{L}\p{N}]+/gu)?.slice(0,12);
    if(!terms?.length)return [];
    const bookFilter=params.get("book")||"";
    if(!astroPassagesCache){
      const rec=await window.StudioStorage?.getRecord("astrology","library","passages");
      astroPassagesCache=Array.isArray(rec?.data)?rec.data:[];
    }
    const lowerTerms=terms.map(t=>t.toLowerCase());
    const scored=[];
    for(const p of astroPassagesCache){
      if(bookFilter&&p.book!==bookFilter)continue;
      const hay=(String(p.text||"")+"\n"+String(p.chapter||"")+"\n"+String(p.label||"")).toLowerCase();
      let hits=0;
      let matched=true;
      for(const t of lowerTerms){
        const idx=hay.indexOf(t);
        if(idx===-1){matched=false;break;}
        hits++;
      }
      if(matched)scored.push({p,hits});
    }
    scored.sort((a,b)=>b.hits-a.hits);
    const counts=new Map();
    const out=[];
    for(const {p} of scored){
      const c=counts.get(p.book)||0;
      if(c>=5)continue;
      counts.set(p.book,c+1);
      out.push({book:p.book,chapter:p.chapter,page:p.page,label:p.label,ocr:p.ocr,snippet:astroSnippet(p.text,terms)});
      if(out.length>=80)break;
    }
    return out;
  }

  throw Error("接口不存在。");
}
const record=(kind,id)=>data.find(r=>r.kind===kind&&r.id===id);
const subset=kind=>data.filter(r=>r.kind===kind);
const titleFor=r=>r.data.title||topics[r.id.replace(/^study-/,"")]?.[1]||"未命名";
const topLink=id=>'<a href="#learn/'+e(id)+'">'+e(topics[id]?.[1]||id)+'</a>';
const bookLink=b=>'<a href="#library/'+e(b.id)+'">'+e(b.title)+'</a>';
function option(value,label,selected){return '<option value="'+e(value)+'"'+(value===selected?' selected':'')+'>'+e(label)+'</option>'}
function list(rows,empty){return rows.length?'<ul>'+rows.map(item=>'<li>'+item+'</li>').join("")+'</ul>':'<p class="muted">'+e(empty)+'</p>'}
function card(title,body){return '<section class="card"><h2>'+title+'</h2>'+body+'</section>'}
function render(){
  const [section,id]=(location.hash.slice(1)||"home").split("/");
  document.querySelectorAll("nav a").forEach(a=>{if(a.hash==="#"+section)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
  main.innerHTML=({home,learn,research,practice,library,journal}[section]||home)(id);
}
function home(){
  const recent=(kind,href)=>list(subset(kind).slice(0,4).map(r=>'<a href="'+href+e(r.id)+'">'+e(titleFor(r))+'</a>'),"暂无记录");
  const studies=subset("study").filter(r=>r.data.progress);
  return '<section class="hero card"><p class="eyebrow">ASTROLOGY STUDIO</p><h1>个人占星工作室</h1><p>从原书、星盘与个人观察建立自己的占星知识体系。</p><div class="row"><a href="#practice">打开实践工作台</a><a href="#learn">继续学习</a></div></section><div class="grid">'+
    card("学习进度",'<p>已有 '+studies.length+' 个知识点记录学习状态</p>'+list(studies.slice(0,4).map(r=>topLink(r.id.slice(6))),"从学习中心选择一个主题"))+
    card("收藏的知识",list(subset("study").filter(r=>r.data.star).map(r=>topLink(r.id.slice(6))),"暂无收藏"))+
    card("最近使用的星盘",recent("chart","#practice/"))+card("最近研究",recent("research","#research/"))+card("最近笔记",recent("note","#journal/"))+'</div>';
}
function learn(id){
  const row=topics[id];
  if(!row) return '<h1>学习中心</h1><p class="muted">每个专题都保留学习依赖、案例和资料索引。</p><div class="grid">'+topicRows.filter(r=>!["progressions","solar-arc","synastry","solar-return"].includes(r[0])||books.some(b=>b.topics.includes(r[0]))).map(r=>card(topLink(r[0]),'<p class="eyebrow">'+e(r[2])+'</p><p>'+e(r[3])+'</p>')).join("")+'</div>';
  const [,title,en,summary,description,warning,example,deps]=row;
  const saved=record("study","study-"+id)?.data||{};
  const family=id.startsWith("sign-")?"signs":id.startsWith("house-")?"houses":row[7].length===1&&row[7][0]==="aspects"?"aspects":planetNames.some(n=>topicId(n)===id)?"planets":id;
  const refs=books.filter(b=>b.topics.includes(id)||b.topics.includes(family));
  const query={fundamentals:"zodiac",signs:"zodiac signs",planets:"planet",houses:"houses",aspects:"aspects",interpretation:"interpretation",dignities:"dignity",transits:"transits","solar-arc":"solar arc", "solar-return":"solar return"}[id]||en;
  return '<div class="row"><a href="#learn">学习中心</a>'+(activeChart?'<a href="#practice'+(activeChart.id?'/'+e(activeChart.id):'')+'">返回当前星盘</a>':'')+'</div><p class="eyebrow">'+e(en)+'</p><h1>'+e(title)+'</h1><p>'+e(summary)+'</p><div class="two"><div>'+
    card("核心概念",'<p>'+e(description)+'</p><h3>案例练习</h3><p>'+e(example)+'</p><h3>容易混淆的地方</h3><p>'+e(warning)+'</p><h3>学习依赖</h3>'+list(deps.map(topLink),"可从这里开始")+(id==="planets"?list(planetNames.map(n=>topLink(topicId(n))),""):["signs","houses","aspects"].includes(id)?list(topicRows.filter(r=>r[7][0]===id).map(r=>topLink(r[0])),""):""))+
    card("参考书与原文",'<p><button data-action="topic-search" data-query="'+e(query)+'">检索相关原文与章节</button></p>'+list(refs.map(bookLink),"资料库暂无已索引的匹配书目"))+
    '</div>'+card("个人学习记录",'<form data-form="study" data-id="'+e(id)+'"><label>学习状态<select name="progress">'+["","已学习","待复习","已掌握"].map(s=>option(s,s||"未标记",saved.progress)).join("")+'</select></label><label><input type="checkbox" name="star" '+(saved.star?"checked":"")+'> 收藏知识点</label><label>个人学习笔记<textarea name="text">'+e(saved.text)+'</textarea></label><button class="primary">保存学习记录</button></form>')+'</div>';
}
function library(id){
  const book=books.find(b=>b.id===id);
  const bookStats=b=>b.readable+' / '+b.units+' '+(b.format==="PDF"?"页":"节")+'含可用文本';
  if(book)return '<a href="#library">书籍资料库</a><p class="eyebrow">'+e(book.format)+' · '+e(book.classification)+'</p><h1>'+e(book.title)+'</h1><p>'+e(book.author)+' · '+e(book.language)+' · '+e(book.tradition||"流派待核")+' · '+e(bookStats(book))+'</p>'+
    card("提取状态",'<p>'+e(bookStats(book))+'。'+(book.ocrPages?'已尝试 OCR '+book.ocrPages+(book.format==='PDF'?' 页':' 张图像')+'，平均置信度 '+Math.round(book.ocrMean*100)+'%。':'采用原文件内嵌文字。')+'</p>')+
    card("目录",list(book.headings.map(e),"未提取到结构化章节目录"))+
    card("知识专题",list(book.topics.map(topLink),"无自动匹配专题")+'<button data-action="book-search" data-id="'+e(book.id)+'">在这本书中搜索</button>');
  return '<h1>书籍资料库</h1><p class="muted">'+books.length+' 本书已入库。原始书籍保存在 iCloud；检索只返回短引文。</p><div class="grid">'+books.map(b=>card(bookLink(b),'<p>'+e(b.author)+'</p><small>'+e(b.classification)+' · '+e(b.format)+' · '+e(bookStats(b))+'</small>')).join("")+'</div>'+
    card("私有索引导入",'<form data-form="import"><label>选择从本地原书提取的 library.json<input name="bundle" type="file" accept=".json,application/json" required></label><button>导入索引</button></form>');
}
const citation=(r,b)=>[b?.title,b?.author,r.chapter,r.page?'PDF 文件第 '+r.page+' 页':null,r.label?'内嵌页标 '+r.label:null,r.ocr!==null&&r.ocr!==undefined?'OCR '+Math.round(r.ocr*100)+'%':null].filter(Boolean).join(" · ");
function research(id){
  const saved=record("research",id)?.data;
  const groups=new Map();
  const catalog=byBook();
  for(const row of search){
    if(!groups.has(row.book))groups.set(row.book,[]);
    groups.get(row.book).push(row);
  }
  return '<h1>研究工作台</h1><p class="muted">支持英文正文关键词。分作者核对摘录和出处，再记录自己的综合判断。</p><div class="two"><div>'+
    card("原文检索",'<form data-form="search"><label>关键词<input name="q" required value="'+e(researchQuery)+'" placeholder="例如 Saturn square Moon"></label><label>书籍<select name="book">'+option("","所有书籍",researchBook)+books.map(b=>option(b.id,b.title,researchBook)).join("")+'</select></label><button class="primary">搜索</button></form>')+
    [...groups].map(([id,rows])=>{const b=catalog.get(id);return card(b?bookLink(b):"书籍",'<p class="muted">'+e(b?.author)+' · '+e(b?.tradition||b?.classification)+'</p>'+rows.map(r=>{
      const i=search.indexOf(r);
      const links=(b?.topics||[]).filter(id=>topics[id]&&((researchQuery.toLowerCase().includes(id))||id==="planets")).slice(0,4).map(topLink).join(" · ");
      return '<article><small>'+e(citation(r,b))+'</small><blockquote>'+e(r.snippet)+'</blockquote>'+(links?'<small>'+links+'</small>':'')+'<label><input type="checkbox" data-evidence="'+i+'" '+(evidence.has(i)?"checked":"")+'> 纳入待引用材料</label></article>'}).join(""))}).join("")+
    (researchQuery&&!search.length?'<p class="muted">当前没有结果。可尝试减少关键词或切换书籍范围。</p>':'')+'</div><div>'+
    card("专题记录",'<form data-form="research" data-id="'+e(id)+'"><label>专题名称<input name="title" required maxlength="150" value="'+e(saved?.title)+'"></label><label>对应知识点<select name="topic">'+option("","选择知识点",saved?.topic)+topicRows.map(r=>option(r[0],r[1],saved?.topic)).join("")+'</select></label><label>关联案例<select name="chart">'+option("","选择星盘",saved?.chart)+subset("chart").map(r=>option(r.id,r.data.title,saved?.chart)).join("")+'</select></label><label>作者观点与个人比较<textarea name="text">'+e(saved?.text)+'</textarea></label><label>保存的摘录与出处<textarea name="sources">'+e(saved?.sources)+'</textarea></label>'+astroPhotoField(id,saved)+'<div class="row"><button type="button" data-action="use-sources">附入选中摘录</button><button type="button" data-action="copy-sources">复制研究材料</button><button class="primary">保存专题</button></div></form>')+
    card("已保存专题",list(subset("research").map(r=>'<a href="#research/'+e(r.id)+'">'+e(r.data.title)+'</a>'),"暂无专题")+(id?'<a href="#research">新建专题</a>':'')+(saved?.chart?'<p><a href="#practice/'+e(saved.chart)+'">打开关联星盘</a></p>':""))+'</div></div>';
}
const planetIndex=name=>planetNames.indexOf(name);
const degree=n=>Number(n).toFixed(2)+"°";
const placed=p=>sign[p.sign]+" "+degree(p.lon%30);
let hidden=new Set(),zoomed=false;
function wheel(result){
  if(result.unknown)return '<p>出生时间未知。下表显示当地一日中的估计位置范围。上升、中天、宫位和相位均省略。</p>';
  const xy=(lon,r)=>{const a=(result.asc-lon)*Math.PI/180;return [270-r*Math.cos(a),270-r*Math.sin(a)].map(x=>x.toFixed(2))};
  const line=(lon,a,b,cls)=>{const [x,y]=xy(lon,a),[x2,y2]=xy(lon,b);return '<line class="'+cls+'" x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'"/>'};
  const label=(lon,r,txt,cls)=>{const [x,y]=xy(lon,r);return '<text class="'+cls+'" x="'+x+'" y="'+y+'">'+e(txt)+'</text>'};
  const points=result.planets.filter(p=>!hidden.has(p.name));
  const byName=new Map(points.map(p=>[p.name,p]));
  const rings=[112,160,195,231].map(r=>'<circle cx="270" cy="270" r="'+r+'"/>').join("");
  const zodiac=sign.map((s,i)=>line(i*30,195,231,"radial")+label(i*30+15,213,glyph[i],"zodiac")).join("");
  const houses=result.cusps.map((c,i)=>line(c,160,195,"radial")+label(c+15,182,i+1,"")).join("");
  const angles=[[result.asc,"ASC"],[result.mc,"MC"]].map(([lon,name])=>line(lon,231,242,"pointer")+label(lon,252,name,"angle")).join("");
  const lines=result.aspects.filter(a=>byName.has(a.a)&&byName.has(a.b)).map(a=>{
    const [x,y]=xy(byName.get(a.a).lon,110),[x2,y2]=xy(byName.get(a.b).lon,110);
    return '<line class="'+(["拱相","六合"].includes(a.type)?"harmonic":"dynamic")+'" x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'"/>';
  }).join("");
  const drawn=[];
  const positions=[...points].sort((a,b)=>a.lon-b.lon).map(p=>{
    const candidates=[140,120,157];
    const tier=candidates.find(r=>!drawn.some(d=>d.r===r&&Math.abs(((p.lon-d.lon+540)%360)-180)<9))||140;
    drawn.push({r:tier,lon:p.lon});
    return line(p.lon,160,164,"pointer")+'<a href="#learn/'+topicId(p.name)+'" data-planet="'+e(p.name)+'" aria-label="'+e(p.name)+'"><title>'+e(p.name+' '+placed(p))+'</title>'+label(p.lon,tier,symbols[planetIndex(p.name)],"symbol")+'</a>';
  }).join("");
  return '<div class="row"><button data-action="zoom">'+(zoomed?"恢复大小":"放大星盘")+'</button><details><summary>显示点位</summary><div class="row">'+planetNames.map(name=>'<label><input data-visibility="'+e(name)+'" type="checkbox" '+(hidden.has(name)?"":"checked")+'> '+e(name)+'</label>').join("")+'</div></details></div><div class="scroll '+(zoomed?"zoomed":"")+'"><svg class="chart" viewBox="0 0 540 540" aria-label="本命盘">'+rings+zodiac+houses+angles+lines+positions+'</svg></div>';
}
function planetTable(result,isTransit=false){
  const position=p=>result.unknown?e(p.possible.map(i=>sign[i]).join("／")+" · "+degree(p.from)+"–"+degree(p.to)):e(placed(p));
  return '<div class="scroll"><table><thead><tr><th>点位</th><th>黄道位置</th><th>'+(isTransit?'本命宫位':'宫位')+'</th></tr></thead><tbody>'+result.planets.map(p=>'<tr><td><button data-action="planet" data-id="'+e(p.name)+'">'+e(symbols[planetIndex(p.name)]+" "+p.name)+'</button></td><td>'+position(p)+'</td><td>'+e(p.house??"—")+'</td></tr>').join("")+'</tbody></table></div>';
}
function aspectTable(rows){
  return rows.length?'<div class="scroll"><table><thead><tr><th>点位</th><th>相位</th><th>误差</th></tr></thead><tbody>'+rows.map(a=>'<tr><td>'+e(a.a+" · "+a.b)+'</td><td>'+e(a.type)+'</td><td>'+e(degree(a.orb))+'</td></tr>').join("")+'</tbody></table></div>':'<p class="muted">暂无可显示的相位。</p>';
}
function interpretation(r){
  if(r.unknown)return '<p>可先记录稳定落座的行星。涉及月亮落座、轴线、落宫和相位的解读等待出生时间确认。</p>';
  const asc=sign[Math.floor(r.asc/30)],ruler=traditionalRulers[Math.floor(r.asc/30)];
  const report=r.planets.slice(0,10).reduce((counts,p)=>(counts[p.sign%4]++,counts),[0,0,0,0]);
  const tight=[...r.aspects].sort((a,b)=>a.orb-b.orb).slice(0,3);
  const triangles=r.planets.slice(0,10).flatMap((p,i,a)=>a.slice(i+1).flatMap((q,j)=>a.slice(i+j+2).flatMap(s=>{
    const pattern=[[p,q],[q,s],[p,s]].map(([first,second])=>r.aspects.find(x=>[x.a,x.b].includes(first.name)&&[x.a,x.b].includes(second.name))?.type).sort().join("/");
    return pattern==="拱相/拱相/拱相"||pattern==="刑相/刑相/对冲"?[p.name+" / "+q.name+" / "+s.name+" · "+(pattern.startsWith("拱")?"大三角":"T 三角")]:[];
  })));
  return '<p>计算位置：太阳 '+e(placed(r.planets[0]))+'，月亮 '+e(placed(r.planets[1]))+'，上升 '+e(asc)+' '+degree(r.asc%30)+'，中天 '+e(sign[Math.floor(r.mc/30)])+' '+degree(r.mc%30)+'。</p><p>传统象征：上升守护星为 '+topLink(topicId(ruler))+'。先检查其落座、落宫和相位。'+topLink("interpretation")+'</p>'+
    '<p>整盘观察：十星分布为火 '+report[0]+'、土 '+report[1]+'、风 '+report[2]+'、水 '+report[3]+'。可检查明显集中区域是否也与命主星或紧密相位相连。</p>'+
    '<h3>最紧密的相位</h3>'+aspectTable(tight)+'<h3>已检查的格局</h3>'+list(triangles.map(e),"当前容许度下无大三角或 T 三角。")+'<p class="muted">占星解读为传统象征与个人观察。</p>';
}
function practice(id){
  const stored=record("chart",id);
  if(id&&!stored&&activeChart?.id!==id)return '<h1>实践工作台</h1><p>找不到此星盘档案。</p><a href="#practice">查看星盘档案</a>';
  if(stored&&activeChart?.id!==id){activeChart={id,...stored.data};observation=null;selected=null}
  const current=activeChart||{},r=current.result,pref=current.input||{};
  const field=(name,title,type="text",attrs="")=>'<label>'+title+'<input name="'+name+'" type="'+type+'" value="'+e(pref[name])+'" '+attrs+'></label>';
  const details=r&&!r.unknown&&selected?r.planets.find(p=>p.name===selected):null;
  const transitDetails=observation?planetTable(observation.result,true)+aspectTable(observation.result.aspects)+'<button data-action="observe">记录行运观察</button>':"";
  return '<h1>实践工作台</h1><p class="muted">Natal Chart · 以出生时间和地点计算地心黄经。</p>'+
    card("出生资料",'<form data-form="chart"><div class="fields"><label>档案名称<input name="title" value="'+e(current.title)+'"></label>'+field("date","出生日期","date","required min=1850-01-01 max=2150-12-31")+field("time","当地出生时间","time")+
    '<label><input type="checkbox" name="unknown" '+(pref.unknown?"checked":"")+'> 出生时间未知</label><label>出生城市<input list="cities" name="place" value="'+e(pref.place)+'" placeholder="选择城市或手填坐标"><datalist id="cities">'+Object.keys(cities).map(c=>option(c,c)).join("")+'</datalist></label>'+
    field("lat","纬度","number","step=any min=-89.98 max=89.98")+field("lon","经度","number","step=any min=-180 max=180")+field("zone","IANA 时区","text",'required placeholder="Asia/Shanghai"')+
    '<label>夏令时重复时刻<select name="fold">'+option("reject","要求明确时刻",pref.fold)+option("earlier","第一次",pref.fold)+option("later","第二次",pref.fold)+'</select></label>'+
    '<label>黄道<select name="zodiac">'+option("tropical","热带 Tropical",pref.zodiac)+option("sidereal","恒星 Sidereal · Fagan-Bradley 近似",pref.zodiac)+'</select></label>'+
    '<label>宫位制<select name="house">'+option("whole","整宫 Whole Sign",pref.house)+option("equal","等宫 Equal",pref.house)+'</select></label></div><div class="row"><button class="primary">计算出生星盘</button><button type="button" data-action="new-chart">清空表单</button></div></form>')+
    (r?'<div class="two"><div>'+card("本命盘",'<p class="muted">'+e(r.utc||"未知时刻")+' · '+(pref.zodiac==="sidereal"?"恒星":"热带")+'黄道 · '+(pref.house==="equal"?"等宫":"整宫")+' · 平均交点</p>'+wheel(r))+
      (details?card(e(details.name),'<p>'+e(placed(details))+' · 第 '+details.house+' 宫（'+e(houseNames[details.house-1])+'）</p><p>'+e(meanings[planetIndex(details.name)])+'</p>'+aspectTable(r.aspects.filter(a=>a.a===details.name||a.b===details.name))+'<p>'+topLink(topicId(details.name))+' · '+topLink("sign-"+details.sign)+' · '+topLink("house-"+details.house)+'</p>'):"")+
      card("结构化解盘",interpretation(r))+'</div><div>'+card("行星位置",planetTable(r))+card("主要相位",aspectTable(r.aspects))+'</div></div>'+
      card("保存与解盘笔记",'<form data-form="save-chart"><label>档案名称<input name="title" required value="'+e(current.title)+'"></label><label>个人解盘记录<textarea name="notes">'+e(current.notes)+'</textarea></label>'+astroPhotoField(current.id,current)+'<div class="row"><button class="primary">保存星盘档案</button><button type="button" data-action="export-chart">导出 JSON</button>'+(current.id?'<button type="button" data-action="delete-chart">删除档案</button>':'')+'</div></form>'+
      list(subset("research").filter(x=>x.data.chart===current.id&&current.id).map(x=>'<a href="#research/'+e(x.id)+'">'+e(x.data.title)+'</a>'),"暂无关联专题"))+
      card("行运 Transit",'<form data-form="transit"><div class="row"><label>观察日期<input name="day" type="date" required value="'+e(observation?.day||displayDate())+'"></label><button>对比本命盘</button></div></form><p class="muted">取档案时区当地中午。相位表按行运点位、本命点位列出。</p>'+transitDetails):"")+
    card("星盘档案",list(subset("chart").map(x=>'<a href="#practice/'+e(x.id)+'">'+e(x.data.title)+'</a>'),"暂无已保存星盘"));
}
let draftNote=null, favoriteOnly=false, oldest=false;
function journal(id){
  const n=record("note",id)?.data||draftNote||{};
  const linkOptions=(kind,key)=>option("","无",n[key])+subset(kind).map(r=>option(r.id,r.data.title,n[key])).join("");
  const notes=subset("note").filter(r=>(!favoriteOnly||r.data.star)&&JSON.stringify(r.data).toLowerCase().includes(noteFilter.toLowerCase()));
  if(oldest)notes.reverse();
  return '<h1>笔记与案例</h1><div class="two">'+card(id?"编辑笔记":"新建笔记",'<form data-form="note" data-id="'+e(id)+'"><label>标题<input name="title" maxlength="150" value="'+e(n.title)+'" required></label><label>正文<textarea name="text" required>'+e(n.text)+'</textarea></label><label>标签<input name="tags" value="'+e(n.tags)+'" placeholder="用逗号分隔"></label><div class="fields"><label>书籍<select name="book">'+option("","无",n.book)+books.map(b=>option(b.id,b.title,n.book)).join("")+'</select></label><label>知识点<select name="topic">'+option("","无",n.topic)+topicRows.map(r=>option(r[0],r[1],n.topic)).join("")+'</select></label><label>星盘档案<select name="chart">'+linkOptions("chart","chart")+'</select></label><label>研究专题<select name="research">'+linkOptions("research","research")+'</select></label><label>行运日期<input name="day" type="date" value="'+e(n.day)+'"></label></div>'+astroPhotoField(id,n)+'<label><input name="star" type="checkbox" '+(n.star?"checked":"")+'> 收藏笔记</label><div class="row"><button class="primary">保存笔记</button>'+(id?'<button type="button" data-action="delete-note" data-id="'+e(id)+'">删除</button><a href="#journal" data-action="new-note">新建笔记</a>':'')+'</div></form>')+
    card("笔记列表",'<form data-form="note-filter"><label>搜索标题、内容或标签<input name="q" value="'+e(noteFilter)+'"></label><label><input type="checkbox" name="favorite" '+(favoriteOnly?"checked":"")+'> 仅收藏</label><label>排序<select name="sort">'+option("new","最近更新",oldest?"old":"new")+option("old","最早更新",oldest?"old":"new")+'</select></label><button>筛选</button></form>'+list(notes.map(r=>'<a href="#journal/'+e(r.id)+'">'+e(r.data.title)+'</a> <small>'+e(r.updated)+' · '+e(r.data.tags)+'</small>'),"暂无匹配笔记"))+'</div>';
}
async function refresh(){
  [data,books]=await Promise.all([api("state"),api("library"),syncAstroMedia()]);
}
async function applyRecordPhoto(kind,key,fields,form){
  const photoFile=form?.elements?.photo?.files?.[0]||null;
  const removePhoto=fields.removePhoto==="on";
  delete fields.photo;
  delete fields.removePhoto;
  fields.ssdPath=String(fields.ssdPath||"").trim().slice(0,500);
  const prev=record(kind,key)?.data||{};
  let photoId=prev.photoId||"";
  let photoMeta=prev.photoMeta||null;
  if(photoFile&&window.StudioStorage){
    const compressed=await window.StudioStorage.compressImage(photoFile,{maxEdge:800,maxBytes:100*1024});
    const newId=crypto.randomUUID();
    await window.StudioStorage.putMedia("astrology",key+"/"+newId,compressed);
    astroMediaCache.set(key+"/"+newId,compressed);
    if(photoId){
      astroMediaCache.delete(key+"/"+photoId);
      await window.StudioStorage.deleteMedia("astrology",key+"/"+photoId);
    }
    photoId=newId;
    photoMeta={width:compressed.width,height:compressed.height,byteSize:compressed.byteSize};
  }else if(removePhoto&&photoId){
    astroMediaCache.delete(key+"/"+photoId);
    await window.StudioStorage?.deleteMedia("astrology",key+"/"+photoId);
    photoId="";
    photoMeta=null;
  }
  return {...fields,photoId,photoMeta};
}
async function save(kind,id,payload){
  const key=id||crypto.randomUUID();
  await api("record",{method:"PUT",body:{kind,id:key,data:payload}});
  await refresh();
  return key;
}
async function erase(kind,id){
  const prev=record(kind,id)?.data;
  await api("record",{method:"DELETE",body:{kind,id}});
  if(prev?.photoId){
    astroMediaCache.delete(id+"/"+prev.photoId);
    await window.StudioStorage?.deleteMedia("astrology",id+"/"+prev.photoId);
  }
  await refresh();
}
async function performSearch(q,b=""){
  const result=await api("search?q="+encodeURIComponent(q)+"&book="+encodeURIComponent(b));
  search=result;researchQuery=q;researchBook=b;evidence=new Set();
  if(!location.hash.startsWith("#research"))location.hash="research";
  else {
    const draft=document.querySelector('[data-form="research"]');
    const fields=draft?Object.fromEntries(new FormData(draft)):null;
    render();
    if(fields)for(const [name,value] of Object.entries(fields))document.querySelector('[data-form="research"]').elements[name].value=value;
  }
}
async function importBundle(file){
  const bundle=JSON.parse(await file.text());
  if(!Array.isArray(bundle.books)||!Array.isArray(bundle.passages))throw Error("导入文件格式无效。");
  const generation=crypto.randomUUID();
  const write=body=>api("import",{method:"POST",body:{generation,...body}});
  const total=Math.ceil(bundle.passages.length/70);
  await write({books:bundle.books});
  for(let batch=0;batch<total;batch++){
    message("正在导入索引 "+(batch+1)+" / "+total);
    await write({batch,passages:bundle.passages.slice(batch*70,(batch+1)*70)});
  }
  await write({total});
  await refresh();
}
main.addEventListener("submit",async event=>{
  const form=event.target,kind=form.dataset.form;
  if(!kind)return;
  event.preventDefault();
  const fields=Object.fromEntries(new FormData(form));
  const button=event.submitter;
  if(button)button.disabled=true;
  try{
    const id=form.dataset.id||"";
    if(kind==="chart"){
      const {title,...input}=fields;
      input.unknown=fields.unknown==="on";
      const result=await api("chart",{method:"POST",body:{input}});
      activeChart={id:activeChart?.id,title,notes:activeChart?.notes,ssdPath:activeChart?.ssdPath,photoId:activeChart?.photoId,photoMeta:activeChart?.photoMeta,input,result};observation=null;selected=null;
    }else if(kind==="save-chart"){
      if(!activeChart)throw Error("请先计算星盘。");
      const {id,...payload}=activeChart;
      const key=id||crypto.randomUUID();
      const nextFields=await applyRecordPhoto("chart",key,{...fields},form);
      await save("chart",key,{...payload,...nextFields});
      activeChart={id:key,...record("chart",key).data};
      location.hash="practice/"+key;message("星盘档案已保存");
    }else if(kind==="transit"){
      const result=await api("chart",{method:"POST",body:{input:activeChart.input,day:fields.day}});
      observation={day:fields.day,result};
    }else if(kind==="study"){
      await save(kind,"study-"+id,{...fields,star:fields.star==="on"});message("学习记录已保存");
    }else if(kind==="note"||kind==="research"){
      const targetId=id||crypto.randomUUID();
      const nextFields=await applyRecordPhoto(kind,targetId,{...fields,star:fields.star==="on"},form);
      const key=await save(kind,targetId,nextFields);
      draftNote=null;location.hash=(kind==="note"?"journal":"research")+"/"+key;message("记录已保存");
    }else if(kind==="search"){
      await performSearch(fields.q,fields.book);return;
    }else if(kind==="note-filter"){
      noteFilter=fields.q;favoriteOnly=fields.favorite==="on";oldest=fields.sort==="old";
    }else if(kind==="import"){
      await importBundle(fields.bundle);message("私有索引已启用");
    }
    render();
  }catch(err){message(err.message)}
  finally{if(button)button.disabled=false}
});
main.addEventListener("change",event=>{
  const c=event.target;
  if(c.name==="place"&&Object.hasOwn(cities,c.value)){
    const [lat,lon,zone]=cities[c.value];
    Object.assign(c.form.elements.lat,{value:lat});
    Object.assign(c.form.elements.lon,{value:lon});
    Object.assign(c.form.elements.zone,{value:zone});
  }
  if(c.dataset.evidence!==undefined){if(c.checked)evidence.add(+c.dataset.evidence);else evidence.delete(+c.dataset.evidence)}
  if(c.dataset.visibility){if(c.checked)hidden.delete(c.dataset.visibility);else hidden.add(c.dataset.visibility);render();main.querySelector("details")?.setAttribute("open","")}
});
main.addEventListener("click",async event=>{
  const planet=event.target.closest("[data-planet]");
  if(planet){event.preventDefault();selected=planet.dataset.planet;render();return}
  const t=event.target.closest("[data-action]");
  if(!t)return;
  try{
    switch(t.dataset.action){
      case "planet": selected=t.dataset.id; if(activeChart.result.unknown)location.hash="learn/"+topicId(selected);else render(); break;
      case "topic-search": await performSearch(t.dataset.query); break;
      case "book-search": researchBook=t.dataset.id;researchQuery="";search=[];location.hash="research";break;
      case "zoom": zoomed=!zoomed;render();break;
      case "new-chart": activeChart=null;observation=null;selected=null;location.hash="practice";render();break;
      case "delete-chart":
        if(confirm("删除此星盘档案？")){await erase("chart",activeChart.id);activeChart=null;observation=null;location.hash="practice";render();message("档案已删除")}
        break;
      case "delete-note":
        if(confirm("删除此笔记？")){await erase("note",t.dataset.id);location.hash="journal";render();message("笔记已删除")}
        break;
      case "new-note": draftNote=null;break;
      case "observe":
        draftNote={title:observation.day+" 行运观察",chart:activeChart.id,day:observation.day,text:"观察时刻 "+observation.result.utc+"\n"+observation.result.aspects.slice(0,12).map(a=>a.a+" · "+a.type+" · "+a.b+" · "+degree(a.orb)).join("\n")};
        location.hash="journal";break;
      case "export-chart":{
        const url=URL.createObjectURL(new Blob([JSON.stringify(activeChart,null,2)],{type:"application/json"}));
        const link=document.createElement("a");link.href=url;link.download="astrology-chart.json";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break;
      }
      case "use-sources":
      case "copy-sources":{
        const items=[...evidence].map(i=>search[i]).filter(Boolean).map(r=>citation(r,books.find(b=>b.id===r.book))+"\n"+r.snippet);
        const f=t.form;
        if(t.dataset.action==="use-sources")f.elements.sources.value=[f.elements.sources.value,...items].filter(Boolean).join("\n\n");
        else{await navigator.clipboard.writeText([f.elements.title.value,f.elements.text.value,f.elements.sources.value,...items].filter(Boolean).join("\n\n"));message("研究材料已复制")}
        break;
      }
    }
  }catch(err){message(err.message)}
});
window.addEventListener("hashchange",()=>{render();window.scrollTo(0,0)});
refresh().then(render).catch(err=>{render();message(err.message)});
