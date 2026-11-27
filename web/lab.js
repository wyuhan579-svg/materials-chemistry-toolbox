"use strict";
const $=id=>document.getElementById(id);
const tabs={
  catalog:["课程总目录","",null],
  materials:["材料科学与基础","",null],
  indices:["晶向与晶面","构造晶向与晶面，观察指数、层位和晶带关系。",initIndices],
  structures:["晶体结构","在晶胞、最近邻配位与间隙之间切换。",initStructures],
  defects:["位错","观察滑移过程、层错形成和位错环的增殖。",initDefects],
  slip:["滑移与极射投影","计算 FCC、BCC 的施密德因子，联动观察极射投影与三维晶胞。",initSlip],
  ternary:["三元相图","观察空间相区与截面，也可在液相面投影上点选成分，追踪凝固过程。",initTernary],
  solidification:["三元凝固过程","在水平投影上点选成分，追踪反应、残液、冷却曲线与最终组织。",()=>initTernary(true)],
  iron:["铁碳相图","Fe–Fe₃C 相图、冷却路径和室温组织。","iron-carbon-thermal-lab.html"],
  binary:["二元相图、冷却曲线与组织","匀晶、共晶和包晶的等温截面、杠杆定律与圆形组织。","practice.html?lab=binary"],
  heat:["钢的热处理","从钢号到工艺路径与目标组织。","steel-heat-treatment.html"],
  testing:["材料分析与测试","实验表征、性能测试与检验方法参考目录。","materials-analysis-testing.html"],
  physchem:["物理化学","热力学、动力学、表面化学与电化学的公式推导、算例及交互图。","physical-chemistry.html"],
  polymer:["高分子化学","从分子量分布、聚合机理到聚合方法和聚合物反应。","polymer-chemistry.html"],
  inorganic:["普通无机化学","原子与成键、水溶液四类平衡、主族和过渡元素化学。","inorganic-chemistry.html"],
  "statistical-thermodynamics":["统计热力学","从 Boltzmann 分布和配分函数推导双能级占据、内能和热容。","statistical-thermodynamics.html"],
  "colloid-chemistry":["胶体与分散体系","联动查看 DLVO 势垒、布朗扩散与沉降，以及临界胶束浓度。","colloid-chemistry.html"],
  diffusion:["扩散与渗层","铁碳渗碳与随机相图库，联动等温截面、浓度剖面和相序。","diffusion.html"],
  fick:["Fick 定律与解析解","由物料守恒推导 Fick 第二定律，比较四组初始及边界条件下的解析解。","fick-laws.html"],
  fit:["渗碳拟合 · 模型算例","用模拟测点比较单点法与全曲线拟合的误差。","practice.html?lab=fit"],
  xrd:["XRD 谱图判读","根据衍射峰位给立方晶体标指数，反算晶格常数。","practice.html?lab=xrd"],
  tensile:["拉伸曲线与断口判读","在工程应力–应变曲线上读屈服、颈缩和断裂，比较显微断口。","practice.html?lab=tensile"],
  corrosion:["腐蚀极化图","拖动两条 Tafel 分支，观察混合电位和腐蚀电流密度。","practice.html?lab=corrosion"],
  nucleation:["形核、长大与偏析","比较形核能垒、平衡与 Scheil 凝固路径、成分过冷与铸锭组织。","fundamentals.html?lab=nucleation"],
  annealing:["冷加工、回复与再结晶","改变冷轧量和退火条件，观察再结晶分数与后续晶粒长大。","fundamentals.html?lab=annealing"],
  freeenergy:["自由能与相图","用公切线构造相图的等温截面，区分共存线、旋节线和杠杆比例。","fundamentals.html?lab=freeenergy"],
  interfaces:["界面、晶界与颗粒钉扎","比较小角度位错阵列、界面迁移、钉扎及三岔口平衡。","fundamentals.html?lab=interfaces"],
  aging:["时效与析出强化","比较时效阶段、硬度趋势，以及位错切过和绕过颗粒的门槛。","fundamentals.html?lab=aging"],
  markers:["扩散偶、标记面与俣野法","在同一剖面上定位标记面与俣野面，再由浓度曲线估算 D(C)。","fundamentals.html?lab=markers"],
  reciprocal:["倒易点阵与 Ewald 球","联动旋转实空间晶面和倒易点，核对衍射条件并带入 XRD 谱图。","reciprocal.html"],
  pointdefects:["点缺陷与离子扩散","对照空位、Schottky 与 Frenkel 缺陷，查看平衡浓度和离子跳跃。","fundamentals.html?lab=pointdefects"],
  "data-diffusion":["渗碳剖面 · 实验与模型","对照论文碳浓度测点、半无限体模型和残差，支持 CSV。","data-workbench.html?kind=carburizing"],
  "data-annealing":["再结晶动力学 · 实验与模型","对照 IF 钢的实验体积分数与 JMAK 模型，支持 CSV。","data-workbench.html?kind=recrystallization"],
};
const topPages=new Set(["materials","physchem","testing","polymer","inorganic"]);
const sectionParents={xrd:"testing",tensile:"testing",corrosion:"physchem",
  "statistical-thermodynamics":"physchem","colloid-chemistry":"physchem"};
const materialDirectory=$("material-directory");
materialDirectory.innerHTML=materialGroups.map(([id,group,summary,keys],index)=>`
  <details class="material-group" id="material-group-${id}">
    <summary>
      <div class="group-title-row"><em class="group-step">0${index+1}</em><strong>${group}</strong><em class="group-count">${keys.length} 项</em></div>
      <span>${summary}</span>
      <small class="group-preview">${keys.slice(0,3).map(k=>tabs[k][0]).join(" · ")}${keys.length>3?" 等":""}</small>
    </summary>
    <ul class="material-cards">${keys.map(key=>`<li><a href="#${key}"><em class="card-kind">${materialKinds[key]||"交互"}</em><strong>${tabs[key][0]}</strong><span>${tabs[key][1]}</span></a></li>`).join("")}</ul>
  </details>`).join("");
const materialGuide=$("material-guide");
materialGuide.innerHTML=`
  <div class="material-guide-head">
    <div><strong>推荐学习顺序（01 → 06）</strong><span>先建晶体几何与相图基础，再进入凝固、扩散、界面组织与热处理；也可点击右上角一键展开。</span></div>
    <button type="button" id="material-toggle-all">展开全部</button>
  </div>
  <div class="material-quick-links"><span>高频直达：</span>${[["indices","晶向与晶面"],["iron","铁碳相图"],["solidification","三元凝固过程"],["fick","Fick 定律"],["heat","钢的热处理"]].map(([k,label])=>`<a href="#${k}">${label}</a>`).join("")}</div>`;
const materialGroupNodes=[...materialDirectory.querySelectorAll(".material-group")];
const syncMaterialToggle=()=>{
  const btn=$("material-toggle-all");
  if(!btn)return;
  const allOpen=materialGroupNodes.length>0&&materialGroupNodes.every(el=>el.open);
  btn.textContent=allOpen?"收起全部":"展开全部";
};
$("material-toggle-all").addEventListener("click",()=>{
  const shouldOpen=!materialGroupNodes.every(el=>el.open);
  materialGroupNodes.forEach(el=>{el.open=shouldOpen;});
  syncMaterialToggle();
});
materialGroupNodes.forEach(el=>el.addEventListener("toggle",syncMaterialToggle));
const catalogController=initCatalog(tabs);

function showCourseTrail(key,parent){
  const trail=$("course-trail");
  const materialGroup=materialGroups.find(([, , ,items])=>items.includes(key));
  const subchapter={"statistical-thermodynamics":["thermo","热力学"],"colloid-chemistry":["surface","表面化学"],corrosion:["electro","电化学"]}[key];
  const parts=[];
  if (materialGroup) {
    parts.push(["#materials",tabs.materials[0]],["#materials?group="+materialGroup[0],materialGroup[1]]);
    $("material-group-"+materialGroup[0]).open=true;
  } else if (sectionParents[key]) {
    parts.push(["#"+parent,tabs[parent][0]]);
    if (subchapter) parts.push(["#physchem?chapter="+subchapter[0],subchapter[1]]);
  }
  trail.innerHTML=parts.map(([url,label])=>`<a href="${url}">${label}</a>`).join('<span aria-hidden="true">›</span>');
  trail.hidden=!parts.length;
}

let current,currentLocation,dispose,model;
const camera=sceneRenderer($("scene"),()=>model);
function setModel(m,title){
  model=m;$("scene-name").textContent=title;camera.request();
}
function legend(entries){
  $("legend").innerHTML=entries.map(([name,color])=>`<span><i style="background:${color}"></i>${name}</span>`).join("");
}
function status(el,message,error=false){
  el.textContent=message;el.classList.toggle("error",error);
}
function drawReadout(title,rows,note=""){
  $("results").innerHTML=`<div class="readout"><h3>${title}</h3><dl>${rows.map(([name,value])=>`<dt>${name}</dt><dd>${value}</dd>`).join("")}</dl>${note?`<p class="note">${note}</p>`:""}</div>`;
}
function choose(group,value){
  group.querySelectorAll("button[data-value]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.value===value)));
}
function buttons(choices){
  return choices.map(([value,label])=>`<button type="button" data-value="${value}" aria-pressed="false">${label}</button>`).join("");
}
function bindButtons(group,callback){
  group.addEventListener("click",e=>{const button=e.target.closest("button[data-value]");if(button)callback(button.dataset.value);});
}
function options(choices){
  return choices.map(([value,label])=>`<option value="${value}">${label}</option>`).join("");
}
function openTab(){
  const hash=location.hash.slice(1);
  const [route,query]=hash.split("?");
  const key=Object.hasOwn(tabs,route)?route:"catalog";
  const parameters=new URLSearchParams(query);
  const sourceParameters=courseRouteParameters(key,parameters);
  const destination=key+"?"+parameters.toString();
  if(currentLocation===destination)return;
  dispose?.();dispose=null;current=key;currentLocation=destination;
  const [title,subtitle,init]=tabs[key];
  $("title").textContent=title;$("subtitle").textContent=subtitle;$("subtitle").hidden=!subtitle;
  const activeTop=key==="catalog"?null:topPages.has(key)?key:sectionParents[key]??"materials";
  const homeLink=document.querySelector(".catalog-home");
  if (key==="catalog") homeLink.setAttribute("aria-current","page");
  else homeLink.removeAttribute("aria-current");
  document.querySelectorAll("[data-tab]").forEach(a=>{
    if(a.dataset.tab===activeTop)a.setAttribute("aria-current",key===activeTop?"page":"location");
    else a.removeAttribute("aria-current");
  });
  $("controls").innerHTML="";$("results").innerHTML="";$("slice-wrap").hidden=true;legend([]);camera.reset();camera.hit(null);
  const external=typeof init==="string";
  document.documentElement.classList.toggle("is-external-mode",external);
  document.body.classList.toggle("is-external-mode",external);
  const directory=key==="materials";
  const catalog=key==="catalog";
  document.body.classList.toggle("is-directory",directory||catalog);
  document.querySelector(".tabs").hidden=catalog;
  $("course-catalog").hidden=!catalog;
  showCourseTrail(key,activeTop);
  if (materialGuide) materialGuide.hidden=!directory;
  $("material-directory").hidden=!directory;
  if (!catalog && !directory) recordRecentVisit(key,sourceParameters,tabs);
  if (catalog) catalogController?.refreshRecent();
  $("workspace").hidden=external||directory||catalog;$("external").hidden=!external;
  $("external").innerHTML="";
  $("external").classList.toggle("is-loading",external);
  const inAndroid = typeof window.MaterialsAndroid === "object" && window.MaterialsAndroid !== null;
  const source=external?new URL(init,location.href):null;
  if (source) {
    for(const [field,value] of sourceParameters)source.searchParams.set(field,value);
  }
  const extActions=$("external-actions");
  if(extActions){
    const showExternalOpen=external && !inAndroid;
    extActions.hidden=!showExternalOpen;
    extActions.innerHTML=showExternalOpen?`<a class="external-open" href="${source.href}" target="_blank" rel="noopener">独立打开<span aria-hidden="true"> ↗</span></a>`:"";
  }
  if(external){
    source.searchParams.set("embed","1");
    const frame=document.createElement("iframe");
    frame.title=title;
    frame.addEventListener("load",()=>{
      frame.classList.add("is-loaded");
      $("external").classList.remove("is-loading");
    },{once:true});
    frame.src=source.href;
    $("external").appendChild(frame);
  }else if(init)dispose=init();
  window.scrollTo(0,0);
  if (directory) {
    const group=parameters.get("group");
    if (materialGroups.some(([id])=>id===group)) {
      const panel=$("material-group-"+group);
      panel.open=true;
      panel.scrollIntoView({block:"start"});
    }
    syncMaterialToggle();
  }
}
const navTabs=document.querySelector(".tabs");
if(navTabs){
  navTabs.addEventListener("keydown",e=>{
    const links=[...navTabs.querySelectorAll("a[data-tab]")];
    const idx=links.indexOf(document.activeElement);
    if(idx<0)return;
    let next=-1;
    if(e.key==="ArrowRight")next=(idx+1)%links.length;
    else if(e.key==="ArrowLeft")next=(idx-1+links.length)%links.length;
    else if(e.key==="Home")next=0;
    else if(e.key==="End")next=links.length-1;
    if(next>=0){e.preventDefault();links[next].focus();}
  });
}
$("camera-reset").onclick=()=>camera.reset();
$("zoom-out").onclick=()=>camera.scaleBy(.83);
$("zoom-in").onclick=()=>camera.scaleBy(1.2);
$("save").onclick=()=>camera.save();
addEventListener("hashchange",openTab);
openTab();
