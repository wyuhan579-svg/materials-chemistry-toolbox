"use strict";

const libraryCourses = [
  ["materials","晶体、相图、扩散、组织与热处理"],
  ["physchem","热力学、统计热力学、动力学、表面与胶体、电化学"],
  ["testing","表征方法、性能测试与检验"],
  ["polymer","分子量、聚合机理、实施方法与材料反应"],
  ["inorganic","原子与成键、水溶液平衡、元素化学"],
];

const materialGroups = [
  ["crystals","晶体与缺陷","晶胞、位错与滑移",["indices","structures","pointdefects","defects","slip","reciprocal"]],
  ["phase","热力学与相图","自由能、二元、铁碳、三元",["freeenergy","binary","iron","ternary"]],
  ["solidification","凝固与偏析","形核、冷却路径和最终组织",["nucleation","solidification"]],
  ["diffusion","扩散","扩散方程、渗层和数据拟合",["fick","diffusion","markers","fit","data-diffusion"]],
  ["structure","界面与组织","晶界、回复与再结晶",["interfaces","annealing","data-annealing"]],
  ["heat","固态相变与热处理","钢的热处理与析出强化",["heat","aging"]],
];

const materialAliases = {
  indices:"米勒指数 晶面族 晶向族",
  structures:"面心立方 体心立方 FCC BCC",
  defects:"Frank Read F-R 位错增殖 位错源",
  slip:"施密德 Schmid 极射 赤平",
  reciprocal:"衍射 布拉格 Ewald XRD",
  ternary:"三元相图 垂直截面 等温截面 水平投影",
  solidification:"水平投影 包晶 共晶 包共晶 残液 单析 双析",
  iron:"Fe-C Fe₃C 铁碳相图 铁碳合金",
  binary:"杠杆定律 匀晶 共晶 包晶",
  heat:"TTT CCT CCC 淬火 回火 退火 球化 马氏体 珠光体 贝氏体 索氏体 屈氏体",
  fick:"菲克 Fick 误差函数 高斯 正弦 渗碳",
  diffusion:"渗碳 渗层 随机相图库",
  markers:"Kirkendall 柯肯达尔 俣野",
  annealing:"退火 再结晶 回复 晶粒",
};

const libraryLessons = {
  physchem:[
    ["chapter=thermo","热力学","反应平衡 范特霍夫 相律 亨利定律 活度"],
    ["chapter=thermo&topic=foundations","热力学基础与热化学","第一定律 第二定律 Hess Kirchhoff 盖斯"],
    ["chapter=thermo&topic=vapor","溶液与气液平衡","泡点 露点 恒沸 共沸 T-x-y"],
    ["chapter=thermo&topic=ellingham","Ellingham 图","埃林厄姆 氧化 氧分压"],
    ["chapter=statistical","统计热力学","Boltzmann Schottky 配分函数 简并度 双能级"],
    ["chapter=kinetics","动力学","Arrhenius 半衰期 速率 连续反应"],
    ["chapter=surface","表面化学","润湿 吸附 毛细 Jurin Kelvin Langmuir"],
    ["chapter=colloids","胶体与分散体系","ζ zeta DLVO 德拜 胶体 沉降 布朗 胶束 CMC"],
    ["chapter=electro","电化学","Nernst Faraday Tafel 浓差极化"],
    ["chapter=electro&topic=electrolyte","电解质溶液","活度系数 Debye–Hückel 离子强度 迁移数"],
    ["chapter=electro&topic=pourbaix","Pourbaix 图","电位 pH 稳定区 铁水"],
  ],
  polymer:[
    ["chapter=fundamentals","结构、分类与分子量","黏均 质均 数均 M_w M_n 分散度"],
    ["chapter=step","缩聚与逐步聚合","Carothers 卡罗瑟斯 官能团"],
    ["chapter=radicals","自由基聚合","引发 增长 终止 链转移 Mayo"],
    ["chapter=copolymer","自由基共聚与组成漂移","Mayo Lewis 竞聚率"],
    ["chapter=mechanisms","离子、配位与开环聚合","活性链 丙交酯 Ziegler Natta"],
    ["chapter=methods","聚合实施方法","悬浮 乳液 本体 溶液"],
    ["chapter=modification","接枝、交联与降解","凝胶点 断链 Flory"],
  ],
  inorganic:[
    ["chapter=bonding","原子结构与化学键","VSEPR Lewis 电子排布 分子构型"],
    ["chapter=equilibrium","化学反应、反应商与平衡","反应进度 氨 NH₃ 化学平衡"],
    ["chapter=acid","酸碱平衡与缓冲","滴定 pH pKa 弱酸 当量点"],
    ["chapter=precipitation","沉淀溶解与同离子效应","溶度积 Ksp AgCl"],
    ["chapter=redox","氧化还原与电极电势","锌铜 电池 配平"],
    ["chapter=coordination","配位平衡与晶体场","络合 高自旋 低自旋 晶体场 CFSE"],
    ["chapter=mainGroup","主族元素及典型化合物","碳酸盐 硅酸盐 两性 氧化态"],
    ["chapter=transition","过渡元素与稀土","锰 高锰酸根 镧系 铜 铁"],
  ],
  testing:[
    ["q=XRD","XRD · X 射线衍射","物相 晶面指数 衍射"],
    ["q=SEM","SEM · 扫描电子显微镜","电镜 形貌"],
    ["q=EDS","EDS · 能量色散 X 射线谱","EDX 能谱 元素组成"],
    ["q=XPS","XPS · X 射线光电子能谱","表面 化学态"],
    ["q=FTIR","FTIR · 傅里叶变换红外光谱","红外 官能团"],
    ["q=拉伸","拉伸试验","抗拉 屈服 延伸率"],
    ["q=硬度","硬度测试","洛氏 布氏 维氏 显微硬度"],
    ["q=疲劳","疲劳测试","寿命 SN S-N 循环"],
  ],
};

function catalogTerms(s){
  return s.normalize("NFKC").toLowerCase().replace(/[\s/.,，、–—\-·]+/g," ").trim();
}

function catalogIndex(routes){
  const row=(key,category,alias="")=>({href:"#"+key,title:routes[key][0],label:category,keywords:alias+" "+routes[key][1]});
  const extra = {
    physchem:["corrosion"],
    testing:["xrd","tensile"],
  };
  return libraryCourses.flatMap(([id,summary])=>{
    const course = routes[id][0];
    const chapters = (libraryLessons[id] ?? []).map(([params,title,keywords])=>
      ({href:"#"+id+"?"+params,title,label:course,keywords}));
    const materials = id==="materials" ? materialGroups.flatMap(([,label, ,keys])=>
      keys.map(key=>row(key,label,materialAliases[key]))) : [];
    return [row(id,"课程",summary),...materials,...chapters,...(extra[id]??[]).map(key=>row(key,course))];
  });
}

const courseMeta = {
  materials: {
    badge: "6 大专题 · 22 页",
    tags: ["晶胞与滑移", "铁碳/三元相图", "扩散与渗层", "钢的热处理"],
    icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 20 7.5 20 16.5 12 21 4 16.5 4 7.5"/><path d="M12 12v9M12 12l8-4.5M12 12 4 7.5"/></svg>',
  },
  physchem: {
    badge: "6 大章 · 15+ 推导与计算",
    tags: ["热力学/统计热力学", "动力学/气液平衡", "表面与胶体 DLVO", "电化学/Pourbaix"],
    icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18h16"/><path d="M6 16c2.5-7 5-10 7.5-10S17 11 19 15"/><circle cx="13.5" cy="6" r="1.5" fill="currentColor" stroke="none"/></svg>',
  },
  testing: {
    badge: "表征方法库 + 2 练习",
    tags: ["XRD/SEM/XPS", "FTIR/热分析", "XRD 标峰", "拉伸与断口"],
    icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 19h18"/><path d="M5 19l3-6 2.5 4 3.5-11 3 10 2-3"/></svg>',
  },
  polymer: {
    badge: "7 章 · 8 组交互",
    tags: ["分子量分布", "Carothers 缩聚", "Mayo–Lewis 共聚", "凝胶与断链"],
    icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="14" r="2.2"/><circle cx="12" cy="8" r="2.2"/><circle cx="19" cy="14" r="2.2"/><path d="M6.8 12.6 10.2 9.4M13.8 9.4 17.2 12.6"/></svg>',
  },
  inorganic: {
    badge: "8 章 · 10 组交互",
    tags: ["VSEPR 构型", "酸碱/沉淀平衡", "晶体场高低自旋", "元素氧化态"],
    icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v5l-5 9.5A2 2 0 0 0 6.8 20h10.4a2 2 0 0 0 1.8-2.5L14 8V3"/><path d="M7.5 14h9"/></svg>',
  },
};

const materialKinds = {
  indices: "三维视图",
  structures: "三维视图",
  pointdefects: "教材专题",
  defects: "三维动画",
  slip: "三维 + 投影",
  reciprocal: "倒易 + 球面",
  freeenergy: "教材专题",
  binary: "相图练习",
  iron: "相图交互",
  ternary: "三维相图",
  nucleation: "教材专题",
  solidification: "投影交互",
  fick: "曲线模拟",
  diffusion: "渗层联动",
  markers: "教材专题",
  fit: "拟合练习",
  "data-diffusion": "实验数据",
  interfaces: "教材专题",
  annealing: "教材专题",
  "data-annealing": "实验数据",
  heat: "工艺路线",
  aging: "教材专题",
};

const catalogHotTerms = ["铁碳相图", "Fick", "XRD", "三元凝固", "施密德因子", "Pourbaix", "VSEPR", "共聚"];

const catalogPathways = [
  ["晶体与力学入门", "建立晶向晶面、点阵与滑移系直观概念", [
    ["#indices", "晶向与晶面"],
    ["#structures", "晶体结构"],
    ["#slip", "滑移与极射投影"],
  ]],
  ["相图与热处理核心", "从二元杠杆定律延伸到铁碳、三元凝固与选钢", [
    ["#binary", "二元相图"],
    ["#iron", "铁碳相图"],
    ["#solidification", "三元凝固过程"],
    ["#heat", "钢的热处理"],
  ]],
  ["扩散与实验数据", "解析解、相界推进与论文实测数据拟合对照", [
    ["#fick", "Fick 解析解"],
    ["#diffusion", "扩散与渗层"],
    ["#data-diffusion", "渗碳实验工作台"],
  ]],
  ["表征与化学高频工具", "常用物相表征、高温氧化及水溶液平衡工具", [
    ["#xrd", "XRD 标峰"],
    ["#physchem?chapter=thermo&topic=ellingham", "Ellingham 图"],
    ["#physchem?chapter=electro&topic=pourbaix", "Pourbaix 图"],
    ["#inorganic?chapter=bonding", "VSEPR 与轨道盒"],
  ]],
];

const recentStorageKey = "materials-recent-v1";
const courseRouteFields = {
  testing: ["q"],
  physchem: ["chapter", "topic"],
  polymer: ["chapter"],
  inorganic: ["chapter"],
  xrd: ["sample", "peak"],
};

function courseRouteParameters(key, parameters) {
  const result = new URLSearchParams();
  for (const field of courseRouteFields[key] ?? []) {
    const value = parameters.get(field);
    if (value) result.set(field, value.slice(0, 80));
  }
  return result;
}

function recentRoute(key, parameters) {
  const query = parameters.toString();
  return query ? key + "?" + query : key;
}

function loadRecentVisits(routes) {
  try {
    const raw = JSON.parse(localStorage.getItem(recentStorageKey));
    if (!Array.isArray(raw)) return [];
    const items = new Set();
    for (const entry of raw) {
      if (typeof entry !== "string") continue;
      const [key, query] = entry.split("?", 2);
      if (!Object.hasOwn(routes, key) || key === "catalog" || key === "materials") continue;
      items.add(recentRoute(key, courseRouteParameters(key, new URLSearchParams(query))));
      if (items.size === 4) break;
    }
    return [...items];
  } catch {
    return [];
  }
}

function recordRecentVisit(key, parameters, routes) {
  const route = recentRoute(key, parameters);
  try {
    const next = [route, ...loadRecentVisits(routes).filter(item => item !== route)].slice(0, 4);
    localStorage.setItem(recentStorageKey, JSON.stringify(next));
  } catch {}
}

function renderRecentVisits(routes) {
  const container = document.getElementById("catalog-recent");
  if (!container) return;
  const items = loadRecentVisits(routes);
  const input = document.getElementById("catalog-search");
  const searching = Boolean(input && catalogTerms(input.value));
  container.replaceChildren();
  if (!items.length || searching) {
    container.hidden = true;
    return;
  }
  container.hidden = false;
  const label = document.createElement("span");
  label.className = "recent-label";
  label.textContent = "最近访问";
  const links = document.createElement("div");
  links.className = "recent-links";
  for (const route of items) {
    const [key, query] = route.split("?", 2);
    const a = document.createElement("a");
    a.href = "#" + route;
    const lesson = libraryLessons[key]?.find(([params]) => new URLSearchParams(params).toString() === query);
    a.textContent = lesson?.[1] ?? routes[key][0];
    links.append(a);
  }
  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "recent-clear";
  clear.textContent = "清除记录";
  clear.onclick = () => {
    try { localStorage.removeItem(recentStorageKey); } catch {}
    renderRecentVisits(routes);
  };
  container.append(label, links, clear);
}

function initCatalog(routes){
  const input=document.getElementById("catalog-search");
  const matches=document.getElementById("catalog-matches");
  const resultList=document.getElementById("catalog-results");
  const status=document.getElementById("catalog-status");
  const courses=document.getElementById("catalog-courses");
  const overview=document.getElementById("catalog-overview");
  const chips=document.getElementById("catalog-chips");
  const paths=document.getElementById("catalog-paths");
  const clear=document.getElementById("catalog-reset");
  const rows=catalogIndex(routes).map(row=>({...row,
    name:catalogTerms(row.title), searchable:catalogTerms(row.title+" "+row.label+" "+row.keywords)}));
  courses.innerHTML=libraryCourses.map(([id,summary])=>{
    const meta=courseMeta[id];
    return '<li><a href="#'+id+'">'
      +'<div class="course-card-top"><span class="course-icon" aria-hidden="true">'+meta.icon+'</span>'
      +'<span class="course-badge">'+meta.badge+'</span></div>'
      +'<strong class="course-name">'+routes[id][0]+'</strong>'
      +'<span class="course-summary">'+summary+'</span>'
      +'<div class="course-tags">'+meta.tags.map(tag=>'<em>'+tag+'</em>').join("")+'</div>'
      +'<em class="course-enter" aria-hidden="true">进入课程 →</em>'
      +'</a></li>';
  }).join("");

  if (chips) {
    chips.replaceChildren();
    const label = document.createElement("span");
    label.className = "chips-label";
    label.textContent = "常用直达：";
    chips.append(label);
    for (const term of catalogHotTerms) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = term;
      btn.onclick = () => {
        input.value = term;
        update();
        input.focus();
      };
      chips.append(btn);
    }
  }

  if (paths) {
    paths.innerHTML = '<div class="catalog-section-head"><h2>按学习任务快速开始</h2><span>直达常用组合与核心交互实验</span></div>'
      + '<div class="path-grid">' + catalogPathways.map(([title, desc, links]) =>
        '<article class="path-card"><h3>' + title + '</h3><p>' + desc + '</p><div class="path-links">'
        + links.map(([href, text]) => '<a href="' + href + '">' + text + '</a>').join("")
        + '</div></article>').join("") + '</div>';
  }

  function update(){
    const query=catalogTerms(input.value);
    const words=query.split(" ");
    matches.hidden=!query;
    courses.hidden=Boolean(query);
    if (overview) overview.hidden=Boolean(query);
    clear.hidden=!input.value;
    resultList.replaceChildren();
    renderRecentVisits(routes);
    if (!query) return;
    const results=rows.filter(row=>words.every(word=>row.searchable.includes(word)));
    results.sort((a,b)=>Number(b.name.includes(query))-Number(a.name.includes(query)));
    status.textContent=results.length ? "找到 "+results.length+" 个入口" : "没有匹配的入口。可换用主题名称或缩写。";
    for (const row of results){
      const li=document.createElement("li");
      const link=document.createElement("a");
      const name=document.createElement("strong"), label=document.createElement("span");
      link.href=row.href;
      name.textContent=row.title;
      label.textContent=row.label;
      link.append(name,label);
      li.append(link);
      resultList.append(li);
    }
  }
  input.addEventListener("input",update);
  input.addEventListener("keydown",event=>{
    if (event.key==="Escape"&&input.value) {
      input.value="";
      update();
    } else if (event.key==="Enter"&&catalogTerms(input.value)) {
      const first=resultList.querySelector("a");
      if (first) { event.preventDefault(); first.click(); }
    }
  });
  clear.onclick=()=>{
    input.value="";
    input.focus();
    update();
  };
  update();
  return { refreshRecent: () => renderRecentVisits(routes) };
}
