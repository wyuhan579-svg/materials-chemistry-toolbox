"use strict";
const indexConfig={
  cubic:{cell:()=>cube,plane:["h","k","l"],dir:["u","v","w"],p:[[1,0,0],[1,1,0],[1,1,1],[1,-1,1]],d:[[1,0,0],[1,1,0],[1,1,1],[1,-1,0]],defaults:[[1,1,1],[1,-1,0]]},
  hex:{cell:()=>hexCell(),plane:["h","k","i","l"],dir:["u","v","t","w"],p:[[0,0,0,1],[1,0,-1,0],[1,1,-2,0],[1,0,-1,1]],d:[[0,0,0,1],[2,-1,-1,0],[1,1,-2,0],[1,0,-1,1]],defaults:[[0,0,0,1],[2,-1,-1,0]]}
};
function geometryIndices(values,hex,isPlane){
  if(!hex)return values;
  const [a,b,c,d]=values;
  return isPlane?[a,(a+2*b)/Math.sqrt(3),d/hexHeight]:[a-(b+c)/2,Math.sqrt(3)*(b-c)/2,d*hexHeight];
}
function clipDirection(cell,hex,origin,vector){
  const boundaries=hex?[
    ...Array.from({length:6},(_,i)=>{
      const angle=(i+.5)*Math.PI/3;return [[Math.cos(angle),Math.sin(angle),0],Math.sqrt(3)/2];
    }),[[0,0,1],hexHeight],[[0,0,-1],0]
  ]:Array.from({length:3},(_,i)=>{
    const a=[0,0,0];a[i]=1;return [[a,1],[V.mul(a,-1),0]];
  }).flat();
  let lo=-Infinity,hi=Infinity;
  for(const [n,c] of boundaries){
    const d=V.dot(n,vector);
    if(Math.abs(d)<1e-9)continue;
    const s=(c-V.dot(n,origin))/d;
    if(d>0)hi=Math.min(hi,s);else lo=Math.max(lo,s);
  }
  return [V.add(origin,V.mul(vector,lo)),V.add(origin,V.mul(vector,hi))];
}
function readIndices(form,system,type){
  const names=indexConfig[system][type];
  const values=[...form.querySelectorAll("input")].map(node=>node.value.trim());
  if(values.some(s=>!/^[-+−]?\d+$/.test(s)))throw Error("请为每个指数输入整数。");
  const ns=values.map(s=>Number(s.replace("−","-")));
  if(ns.some(n=>Math.abs(n)>50))throw Error("单个指数须在 −50 至 50 之间。");
  if(ns.every(n=>n===0))throw Error("指数须至少有一个非零分量。");
  if(system==="hex"&&ns[0]+ns[1]+ns[2]!==0)throw Error(`六方指数须满足 ${names.slice(0,3).join(" + ")} = 0。`);
  return ns;
}
function initIndices(){
  let system="cubic",mode="overlay";
  const memory={cubic:{plane:[1,1,1],dir:[1,-1,0],layer:1},hex:{plane:[0,0,0,1],dir:[2,-1,-1,0],layer:1}};
  $("controls").innerHTML=`<div id="index-controls"><h2>几何参数</h2>
  <fieldset><legend>晶系</legend><div class="row" id="index-system">${buttons([["cubic","立方"],["hex","六方"]])}</div></fieldset>
  <fieldset><legend>观察对象</legend><div class="row" id="index-mode">${buttons([["dir","晶向"],["plane","晶面"],["overlay","叠加"]])}</div></fieldset>
  <div id="index-fields"></div><p class="message" id="index-status" role="status"></p>
  <details><summary>指数输入与层位</summary><p class="hint">用负号输入负指数，读数以数字上划线显示。六方采用四指数，c/a = √(8/3)。层位 n 表示 h·x + k·y + l·z = n（分数坐标）。</p></details>
  <p class="hint"><a class="material-related" href="#slip">打开滑移与极射投影 ↗</a></p></div>`;
  const fields=$("index-fields"),message=$("index-status");
  function renderFields(){
    const c=indexConfig[system],s=memory[system];
    function group(type,title){
      const examples=type==="plane"?c.p:c.d;
      return `<fieldset id="ix-${type}"><legend>${title}</legend><div class="parts">${c[type].map((n,i)=>`<label>${n}<input type="text" inputmode="text" maxlength="4" autocomplete="off" aria-label="${title} ${n}" value="${s[type][i]}"></label>`).join("")}</div><div class="chips">${examples.map(ns=>`<button type="button" data-type="${type}" data-indices="${ns.join(",")}">${displayIndex(ns,type==="plane")}</button>`).join("")}</div></fieldset>`;
    }
    fields.innerHTML=(mode==="dir"?"":group("plane","晶面指数"))
      +(mode==="plane"?"":group("dir","晶向指数"))
      +(mode==="dir"?"":`<label class="field">层位 n <input id="index-layer" type="number" step="1" value="${s.layer}"></label><div class="row"><button id="lower-layer">上一层</button><button id="upper-layer">下一层</button></div>`);
    choose($("index-system"),system);choose($("index-mode"),mode);update();
  }
  function update(){
    const hex=system==="hex",cell=indexConfig[system].cell(),m=solidModel(cell.center,hex?1.34:1.01),s=memory[system];
    wire(m,cell,hex?ink.mint:ink.edge);
    cell.p.forEach(p=>atom(m,p,"#79a9ac",.038));
    const axisStart=hex?[0,0,0]:[0,0,0];
    const axis=hex?[[1.22,0,0],[-.61,1.06,0],[-.61,-1.06,0],[0,0,hexHeight+.14]]:[[1.12,0,0],[0,1.12,0],[0,0,1.12]];
    axis.forEach((end,i)=>{
      line(m,axisStart,end,ink.dim,1,[4,4]);
      label(m,V.mul(end,1.04),hex?["a₁","a₂","a₃","c"][i]:["x","y","z"][i],"#b0d4cf");
    });
    status(message,"");
    const rows=[],entries=[];
    let normal,cut=[],direction,layerNote="";
    try{
      if(mode!=="dir"){
        const indices=readIndices($("ix-plane"),system,"plane");
        const input=$("index-layer"),level=Number(input.value);
        if(!input.value||!Number.isSafeInteger(level))throw Error("层位须为整数。");
        s.plane=indices;s.layer=level;
        normal=geometryIndices(indices,hex,true);
        const dots=cell.p.map(p=>V.dot(normal,p));
        const min=Math.ceil(Math.min(...dots)-1e-8),max=Math.floor(Math.max(...dots)+1e-8);
        input.min=min;input.max=max;
        $("lower-layer").disabled=level<=min;$("upper-layer").disabled=level>=max;
        rows.push(["晶面",displayIndex(indices,true)],["候选层位",`${min} 至 ${max}`],["面间距",`${(1/V.length(normal)).toFixed(4)} a`]);
        const named=hex?["a₁","a₂","a₃","c"]:["x","y","z"];
        rows.push(["轴截距",indices.map((v,i)=>named[i]+" "+(v===0?"∥":Number((level/v).toFixed(4)))).join(" · ")]);
        cut=planeCut(cell,normal,level);
        if(cut.length>=3){
          poly(m,cut,ink.plane,.43,2.4);entries.push(["晶面截面",ink.plane]);
        }else{
          if(cut.length===2)line(m,...cut,ink.plane,4);
          if(cut.length===1)atom(m,cut[0],ink.plane,.063);
          layerNote=cut.length?`该层只与晶胞相交于${cut.length===1?"一个顶点":"一条棱"}。`:"该层在当前晶胞外。";
          status(message,layerNote,true);
        }
      }
      if(mode!=="plane"){
        const indices=readIndices($("ix-dir"),system,"dir");
        s.dir=indices;direction=V.unit(geometryIndices(indices,hex,false));
        const origin=cut.length>=3?V.avg(cut):cell.center;
        let [a,b]=clipDirection(cell,hex,origin,direction);
        if(V.length(V.sub(a,b))<.02)[a,b]=clipDirection(cell,hex,cell.center,direction);
        const start=V.lerp(a,b,.025),end=V.lerp(a,b,.975);
        arrow(m,start,end);entries.push(["晶向",ink.vector]);rows.push(["晶向",displayIndex(indices)]);
        if(normal){
          const cosine=clamp(Math.abs(V.dot(V.unit(normal),direction)),0,1);
          const angle=Math.asin(cosine)*180/Math.PI;
          rows.push(["晶向与晶面",cosine<1e-9?"平行 · 满足晶带定律":`夹角 ${angle.toFixed(2)}°`]);
        }
      }
      if(!layerNote)status(message,"已更新三维几何。");
    }catch(error){status(message,error.message,true);}
    if(rows.length)drawReadout("几何读数",rows,hex?"六方轴截距用各轴晶格常数表示。":"立方轴截距以晶格常数 a 为单位。");
    else $("results").innerHTML="";
    legend(entries);setModel(m,hex?"六方晶胞":"立方晶胞");
  }
  bindButtons($("index-system"),v=>{system=v;renderFields()});
  bindButtons($("index-mode"),v=>{mode=v;renderFields()});
  fields.addEventListener("input",update);
  fields.addEventListener("click",e=>{
    if(e.target.dataset.indices){
      const values=e.target.dataset.indices.split(",");
      $("ix-"+e.target.dataset.type).querySelectorAll("input").forEach((input,i)=>input.value=values[i]);
      update();
    }
    if(["lower-layer","upper-layer"].includes(e.target.id)){
      const field=$("index-layer");
      if(e.target.id==="upper-layer")field.stepUp();else field.stepDown();
      update();
    }
  });
  renderFields();
}
