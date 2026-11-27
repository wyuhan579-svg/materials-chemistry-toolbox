"use strict";

const slipColors={axis:"#a54827",normal:"#5d448c",direction:"#096c61"};
const slipCoordinates=["x","y","z"];
const slipPresetAxes=[[0,0,1],[0,1,1],[1,1,1],[1,2,3]];
const slipTieTolerance=1e-10;

function slipPlotFrame(canvas){
  const {clientWidth:width,clientHeight:height}=canvas;
  return {width,height,x:width/2,y:height/2,r:Math.max(1,Math.min(width,height)/2-27)};
}

function drawSlipProjection(canvas,axis,systems,selected,showNet){
  const {width,height,x,y,r}=slipPlotFrame(canvas);
  if(!width||!height)return;
  const ratio=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.round(width*ratio);
  canvas.height=Math.round(height*ratio);
  const ctx=canvas.getContext("2d");
  ctx.setTransform(ratio,0,0,ratio,0,0);
  const pixel=([u,v])=>[x+u*r,y-v*r];

  function curve(points,color,width=1,dash=[]){
    ctx.beginPath();
    points.forEach((point,i)=>i?ctx.lineTo(...pixel(point)):ctx.moveTo(...pixel(point)));
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.beginPath();
  ctx.arc(x,y,r,0,2*Math.PI);
  ctx.fillStyle="#ffffff";
  ctx.fill();
  if(showNet){
    for(let angle=-75;angle<=75;angle+=15){
      const rad=angle*Math.PI/180;
      const cos=Math.cos(rad),sin=Math.sin(rad);
      const parallel=Array.from({length:61},(_,i)=>{
        const longitude=Math.PI*i/60;
        return stereographicPoint([cos*Math.cos(longitude),sin,cos*Math.sin(longitude)]);
      });
      const color=angle?"#dce7e5":"#a9c3be";
      curve(parallel,color);
      for(const meridian of stereographicPlaneTrace([cos,0,-sin]))curve(meridian,color);
    }
  }
  ctx.beginPath();
  ctx.arc(x,y,r,0,2*Math.PI);
  ctx.strokeStyle="#496760";
  ctx.lineWidth=1.5;
  ctx.stroke();

  // Each side joins two directions along a great circle, including the curved side.
  const triangle=slipPresetAxes.slice(0,3);
  const sides=triangle.flatMap((a,i)=>{
    const b=triangle[(i+1)%triangle.length];
    return Array.from({length:24},(_,j)=>stereographicPoint(V.lerp(a,b,j/24)));
  });
  ctx.beginPath();
  sides.forEach((point,i)=>i?ctx.lineTo(...pixel(point)):ctx.moveTo(...pixel(point)));
  ctx.closePath();
  ctx.fillStyle="#0f665c15";
  ctx.fill();
  ctx.strokeStyle="#419185";
  ctx.lineWidth=1.35;
  ctx.stroke();

  const poles=new Map();
  for(const {normal} of systems){
    const point=stereographicPoint(normal);
    poles.set(point.map(v=>v.toFixed(8)).join(":"),point);
  }
  for(const point of poles.values()){
    ctx.beginPath();
    ctx.arc(...pixel(point),2.3,0,2*Math.PI);
    ctx.fillStyle="#819992";
    ctx.fill();
  }
  for(const trace of stereographicPlaneTrace(selected.normal))curve(trace,slipColors.normal,1.8,[6,4]);

  const marks=[
    [selected.normal,slipColors.normal,"square"],
    [selected.direction,slipColors.direction,"triangle"],
    [axis,slipColors.axis,"ring"]
  ];
  for(const [vector,color,shape] of marks){
    const [px,py]=pixel(stereographicPoint(vector));
    ctx.beginPath();
    if(shape==="square")ctx.rect(px-3.7,py-3.7,7.4,7.4);
    if(shape==="triangle"){
      ctx.moveTo(px,py-5);ctx.lineTo(px+4.5,py+3.5);ctx.lineTo(px-4.5,py+3.5);ctx.closePath();
    }
    if(shape==="ring")ctx.arc(px,py,7,0,2*Math.PI);
    ctx.strokeStyle=shape==="ring"?color:"#ffffff";
    ctx.lineWidth=shape==="ring"?2.8:1;
    if(shape!=="ring"){ctx.fillStyle=color;ctx.fill();}
    ctx.stroke();
  }
  ctx.font="600 11px system-ui, sans-serif";
  ctx.textBaseline="middle";
  ctx.fillStyle="#304e48";
  ctx.strokeStyle="#ffffff";
  ctx.lineWidth=3;
  const labels=[
    [[0,0,1],"[001]",9,11],[[0,1,1],"[011]",-30,-7],[[1,1,1],"[111]",8,-8],
    [[0,1,0],"[010]",-14,-12],[[1,0,0],"[100]",-24,14]
  ];
  for(const [vector,name,dx,dy] of labels){
    const [px,py]=pixel(stereographicPoint(vector));
    ctx.strokeText(name,px+dx,py+dy);
    ctx.fillText(name,px+dx,py+dy);
  }
}

function showSlipCell(structure,axis,selected){
  const m=solidModel(cube.center,1.05);
  wire(m,cube);
  for(const p of cellAtoms(structures[structure],structures[structure].basis,1))atom(m,p.p,"#8faeaf",.034);
  const {normal,direction}=selected;
  const cut=planeCut(cube,normal,V.dot(normal,cube.center));
  poly(m,cut,"#b69cf7",.35,2.1);
  const [a,b]=clipDirection(cube,false,cube.center,direction);
  arrow(m,V.lerp(a,b,.12),V.lerp(a,b,.90),"#6ce0bb",3.4);
  const delta=V.mul(V.unit(axis),.67);
  const end=V.add(cube.center,delta);
  line(m,V.sub(cube.center,delta),end,"#ffae76",2.3,[6,4]);
  arrow(m,V.lerp(cube.center,end,.78),end,"#ffae76",2.9);
  label(m,V.lerp(cube.center,end,1.14),"载荷","#ffcfb1");
  legend([["滑移面","#b69cf7"],["滑移方向","#6ce0bb"],["载荷轴","#ffae76"]]);
  setModel(m,structure.toUpperCase()+" 滑移晶胞");
}

function initSlip(){
  const panel=$("slip-panel"),list=$("slip-list"),controls=$("controls");
  panel.innerHTML=`
    <header class="slip-plot-heading"><h2>极射投影</h2><label><input id="slip-net" type="checkbox" checked> 吴尔夫网</label></header>
    <canvas id="slip-projection" role="img" aria-label="[001] 极射投影"></canvas>
    <ul class="slip-key"><li><i class="slip-load-mark"></i>载荷轴</li><li><i class="slip-pole-mark"></i>面极点</li><li><i class="slip-dir-mark"></i>滑移方向</li><li><i class="slip-trace-mark"></i>面迹</li></ul>
    <p class="hint slip-plot-note">点选圆内位置改变载荷轴。投影以上半球 [001] 为中心，下半球取对跖点，圆周对径点等价。青线围出 [001]–[011]–[111] 标准三角形。</p>`;
  controls.innerHTML=`
    <h2>滑移与极射投影</h2>
    <form id="slip-form" novalidate>
      <label class="field">晶体结构<select id="slip-structure">${options([["fcc","面心立方 FCC"],["bcc","体心立方 BCC"]])}</select></label>
      <label class="field">滑移系族<select id="slip-family"></select></label>
      <fieldset>
        <legend>单轴载荷方向 [u v w]</legend>
        <div class="parts">${slipCoordinates.map((name,i)=>`<label>${"uvw"[i]}<input id="slip-axis-${name}" aria-label="载荷方向 ${"uvw"[i]}" type="number" step="any" required value="${i===2?1:0}"></label>`).join("")}</div>
        <div class="chips slip-presets">${slipPresetAxes.map(vector=>`<button type="button" data-axis="${vector.join(",")}">${displayIndex(vector)}</button>`).join("")}</div>
        <button type="submit" class="primary">计算施密德因子</button>
      </fieldset>
      <p id="slip-message" class="message" role="status"></p>
    </form>
    <div class="slip-detail"><p id="slip-summary" aria-live="polite"></p><div id="slip-selected" aria-live="polite"></div></div>
    <details><summary>计算与读图</summary><p class="hint">φ 是载荷轴与滑移面法线的锐夹角，λ 是载荷轴与滑移方向的锐夹角。m = |cos φ · cos λ|，最大可能值为 0.5。因子比较反映分切应力的几何条件。判断实际先滑移的系还要比较各系的临界分切应力。</p><p class="hint">紫色虚线是所选晶面与球面相交的大圆在图上的面迹。其极点在立方晶体中对应 [h k l]，滑移方向应落在面迹上。</p></details>`;
  list.innerHTML=`
    <header><h2>滑移系排序</h2><p class="hint">点选一行可切换晶胞和投影的高亮。</p></header>
    <div class="slip-table-wrap" tabindex="0" role="region" aria-label="滑移系排序表">
      <table><thead><tr><th scope="col">滑移面与方向</th><th scope="col">滑移系族</th><th scope="col">因子 m</th></tr></thead><tbody id="slip-rows"></tbody></table>
    </div>`;
  const canvas=$("slip-projection"),structure=$("slip-structure"),family=$("slip-family");
  const form=$("slip-form"),rows=$("slip-rows"),net=$("slip-net");
  const inputs=slipCoordinates.map(name=>$("slip-axis-"+name));
  let axis=[0,0,1],ranked=[],selectedId;

  function drawPlot(){
    if(!ranked.length)return;
    const selected=ranked.find(system=>system.id===selectedId);
    drawSlipProjection(canvas,axis,ranked,selected,net.checked);
    const direction=axis.every(Number.isInteger)?displayIndex(axis):"("+axis.map(v=>String(v)).join(", ")+")";
    canvas.setAttribute("aria-label","[001] 极射投影。载荷轴 "+direction+"，滑移面 "+
      displayIndex(selected.normal,true)+"，滑移方向 "+displayIndex(selected.direction)+"。");
  }

  function showSelection(){
    const selected=ranked.find(system=>system.id===selectedId);
    for(const row of rows.querySelectorAll("[data-slip-id]"))row.setAttribute("aria-pressed",String(row.dataset.slipId===selectedId));
    $("slip-selected").innerHTML=`<strong>${displayIndex(selected.normal,true)} ${displayIndex(selected.direction)}</strong>
      <span>φ ${selected.phi.toFixed(2)}° · λ ${selected.lambda.toFixed(2)}°</span>
      <span>m = ${selected.factor.toFixed(4)}</span>`;
    showSlipCell(structure.value,axis,selected);
    drawPlot();
  }

  function recalculate(){
    ranked=rankSlipSystems(enumerateSlipSystems(structure.value,family.value),axis);
    const best=ranked[0].factor;
    const tied=sys=>Math.abs(sys.factor-best)<slipTieTolerance;
    selectedId=ranked[0].id;
    const count=ranked.filter(tied).length;
    $("slip-summary").textContent="最大 "+best.toFixed(4)+(count>1?" · "+count+" 个并列":"")+" · "+ranked.length+" 个滑移系";
    rows.innerHTML=ranked.map(sys=>`<tr${tied(sys)?' class="slip-best"':""}>
      <td><button type="button" data-slip-id="${sys.id}" aria-pressed="false">${displayIndex(sys.normal,true)} ${displayIndex(sys.direction)}</button></td>
      <td>{${sys.family}}</td><td>${sys.factor.toFixed(4)}</td></tr>`).join("");
    $("slip-list").querySelector(".slip-table-wrap").scrollTop=0;
    showSelection();
  }

  function setAxis(values){
    axis=values;
    inputs.forEach((input,i)=>{input.value=axis[i]});
    status($("slip-message"),"");
    recalculate();
  }

  function updateFamilies(){
    const families=slipFamilies[structure.value];
    const entries=families.map(({key,label,count})=>[key,label+" · "+count]);
    const total=families.reduce((sum,item)=>sum+item.count,0);
    family.innerHTML=options(entries.length===1?entries:[["all","常用滑移系族 · "+total],...entries]);
    recalculate();
  }

  form.onsubmit=event=>{
    event.preventDefault();
    const values=inputs.map(input=>input.valueAsNumber);
    if(values.some(value=>!Number.isFinite(value)||Math.abs(value)>1000)||Math.hypot(...values)<1e-9){
      status($("slip-message"),"请输入三个有效分量（−1000 至 1000），且方向不能全为零。图中保留上次计算结果。",true);
      return;
    }
    setAxis(values);
  };
  form.addEventListener("click",event=>{
    const preset=event.target.closest("button[data-axis]");
    if(preset)setAxis(preset.dataset.axis.split(",").map(Number));
  });
  rows.onclick=event=>{
    const target=event.target.closest("button[data-slip-id]");
    if(!target)return;
    selectedId=target.dataset.slipId;
    showSelection();
  };
  structure.onchange=updateFamilies;
  family.onchange=recalculate;
  net.onchange=drawPlot;
  canvas.onclick=event=>{
    const rect=canvas.getBoundingClientRect();
    const {x,y,r}=slipPlotFrame(canvas);
    const u=(event.clientX-rect.left-canvas.clientLeft-x)/r;
    const v=(y-event.clientY+rect.top+canvas.clientTop)/r;
    if(Math.hypot(u,v)>1+1e-9)return;
    setAxis(stereographicDirection(u,v).map(value=>Number(value.toFixed(6))));
  };
  const observer=new ResizeObserver(drawPlot);
  observer.observe(canvas);

  $("workspace").classList.add("show-slip");
  panel.hidden=list.hidden=false;
  $("results").hidden=true;
  updateFamilies();
  return ()=>{
    observer.disconnect();
    panel.hidden=list.hidden=true;
    $("results").hidden=false;
    $("workspace").classList.remove("show-slip");
    panel.replaceChildren();
    list.replaceChildren();
  };
}
