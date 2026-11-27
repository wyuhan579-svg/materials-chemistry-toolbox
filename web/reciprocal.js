"use strict";

const recDot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const recCross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const recUnit=v=>{const length=Math.hypot(...v);return v.map(x=>x/length);};
function recAllowed(type,indices){
  const parity=indices.map(i=>Math.abs(i)%2);
  return type==="fcc"?parity.every(n=>n===parity[0]):parity.reduce((s,n)=>s+n,0)%2===0;
}
function recGeometry(a,hkl,wavelength,angle){
  const u=recUnit(hkl);
  const guide=Math.abs(u[2])<.85?[0,0,1]:[0,1,0];
  const v=recUnit(recCross(guide,u)), w=recCross(u,v);
  const rad=angle*Math.PI/180, c=Math.cos(rad), s=Math.sin(rad);
  function orient(point){
    const x=recDot(point,u),y=recDot(point,v);
    return [c*x-s*y,s*x+c*y,recDot(point,w)];
  }
  const d=a/Math.hypot(...hkl), radius=1/wavelength;
  const G=orient(hkl.map(n=>n/a));
  const error=Math.hypot(G[0]+radius,G[1])-radius;
  const ratio=wavelength/(2*d);
  const theta=ratio<=1?Math.asin(ratio)*180/Math.PI:null;
  return {d,radius,G,error,theta,orient,normal:u};
}

const recCube=Array.from({length:8},(_,i)=>[0,1,2].map(j=>i&(1<<j)?.5:-.5));
const recEdges=recCube.flatMap((p,i)=>[0,1,2].filter(axis=>!(i&(1<<axis))).map(axis=>[p,recCube[i|(1<<axis)]]));
function recPlane(normal){
  const points=[];
  const add=p=>{if(!points.some(q=>Math.hypot(...q.map((v,i)=>v-p[i]))<1e-9))points.push(p);};
  for(const [a,b] of recEdges){
    const x=recDot(a,normal), y=recDot(b,normal);
    if(Math.abs(x)<1e-10)add(a);
    if(Math.abs(y)<1e-10)add(b);
    if(x*y<0){
      const t=x/(x-y);
      add(a.map((v,i)=>v+t*(b[i]-v)));
    }
  }
  const u=recUnit(recCross(normal,Math.abs(normal[2])<.86?[0,0,1]:[0,1,0])),v=recCross(normal,u);
  const polar=p=>Math.atan2(recDot(p,v),recDot(p,u));
  return points.sort((p,q)=>polar(p)-polar(q));
}

function recPaintCell(canvas,m,hkl){
  const view=diffOpenPlot(canvas);
  if(!view)return;
  const {ctx,width,height}=view, scale=Math.min(width,height)*.53;
  const project=p=>{
    const [x,y,z]=m.orient(p);
    return [width*.5+scale*(.86*x-.5*y),height*.47+scale*(.32*x+.53*y-.82*z)];
  };
  for(const [a,b] of recEdges)diffLine(ctx,"#80958f",[project(a),project(b)]);
  const plane=recPlane(m.normal).map(project);
  ctx.beginPath();plane.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));
  ctx.closePath();ctx.fillStyle="rgba(25,116,99,.33)";ctx.fill();
  ctx.strokeStyle=practiceColors.green;ctx.lineWidth=2;ctx.stroke();
  const n=m.normal.map(x=>x*.75);
  diffLine(ctx,practiceColors.orange,[project([0,0,0]),project(n)]);
  diffDot(ctx,...project(n),practiceColors.orange,4);
  diffText(ctx,"("+hkl.join(" ")+")",18,23,practiceColors.green);
  diffText(ctx,"橙色 · 晶面法向",18,height-15,practiceColors.orange);
}

function recArrow(ctx,begin,end,color){
  ctx.lineWidth=2;
  diffLine(ctx,color,[begin,end]);
  const angle=Math.atan2(end[1]-begin[1],end[0]-begin[0]);
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(...end);
  for(const delta of [-.5,.5])ctx.lineTo(end[0]-9*Math.cos(angle+delta),end[1]-9*Math.sin(angle+delta));
  ctx.closePath();ctx.fill();
}
function recPaintSphere(canvas,m,type,a,showAbsent,hkl){
  const view=diffOpenPlot(canvas);
  if(!view)return;
  const {ctx,width,height}=view;
  const K=m.radius, G=m.G;
  const left=Math.min(-2*K,G[0]), right=Math.max(.25*K,G[0]), vertical=Math.max(K,Math.abs(G[1]));
  const scale=Math.min((width-34)/(right-left),(height-64)/(2*vertical));
  const origin=[(width-scale*(right-left))/2-left*scale,(height-27)/2];
  const xy=(x,y)=>[origin[0]+scale*x,origin[1]-scale*y];
  const center=xy(-K,0), target=xy(G[0],G[1]);
  ctx.lineWidth=1.6;
  ctx.beginPath();ctx.arc(...center,K*scale,0,2*Math.PI);
  ctx.fillStyle="#f1f8f5";ctx.fill();ctx.strokeStyle="#759286";ctx.stroke();
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)for(let k=-5;k<=5;k++){
    if(i===0&&j===0&&k===0)continue;
    const [x,y,z]=m.orient([i/a,j/a,k/a]);
    if(Math.abs(z)>1e-8)continue;
    const point=xy(x,y);
    if(point[0]<8||point[0]>width-8||point[1]<13||point[1]>height-30)continue;
    if(recAllowed(type,[i,j,k]))diffDot(ctx,...point,"#658878",2.1);
    else if(showAbsent){
      ctx.strokeStyle="#adbcb6";ctx.lineWidth=1;ctx.beginPath();ctx.arc(...point,2.8,0,2*Math.PI);ctx.stroke();
    }
  }
  recArrow(ctx,center,origin,practiceColors.blue);
  recArrow(ctx,origin,target,practiceColors.orange);
  const matched=Math.abs(m.error)<1e-6;
  if(matched)recArrow(ctx,center,target,practiceColors.green);
  else{
    ctx.lineWidth=1.35;diffLine(ctx,"#899a93",[center,target],[4,4]);
  }
  diffDot(ctx,...center,"#577168",3.4);
  diffDot(ctx,...origin,practiceColors.blue,3.7);
  if(target[0]>=3&&target[0]<=width-3&&target[1]>=4&&target[1]<=height-25){
    diffDot(ctx,...target,practiceColors.orange,4.5);
    diffText(ctx,"("+hkl.join("")+")",target[0]+(target[0]>width-48?-7:7),target[1]-7,practiceColors.orange,target[0]>width-48?"right":"left");
  }
  diffText(ctx,"O",origin[0]+6,origin[1]+14,practiceColors.blue);
  diffText(ctx,"蓝 · 入射　橙 · G　"+(matched?"绿 · 衍射":"灰虚线 · 到所选点"),12,height-14);
}

const recSample=pId("rec-sample"),recPeak=pId("rec-peak"),recAngle=pId("rec-angle"),recLambda=pId("rec-wavelength");
const recCell=pId("rec-cell"),recSphere=pId("rec-sphere"),recAlign=pId("rec-align"),recAbsent=pId("rec-absent");
function recCurrent(){
  const sample=xrdSamples[recSample.value];
  return {sample,hkl:sample.indices[Number(recPeak.value)]};
}
function recDraw(){
  const {sample,hkl}=recCurrent(), angle=recAngle.valueAsNumber;
  const valid=recLambda.validity.valid;
  recAlign.disabled=!valid;
  pWrite("rec-angle-label",pNumber(angle,5)+"°");
  const embedded=document.documentElement.classList.contains("is-embed");
  const link=new URL(embedded?"index.html":"practice.html",location.href);
  if(embedded){
    link.hash="xrd?"+new URLSearchParams({sample:recSample.value,peak:recPeak.value});
  }else{
    link.search=new URLSearchParams({lab:"xrd",sample:recSample.value,peak:recPeak.value});
  }
  pId("rec-xrd").href=link.href;
  if(!valid){
    recCell.hidden=recSphere.hidden=true;
    pId("rec-readout").textContent="波长须在 0.05–0.25 nm。";
    return;
  }
  recCell.hidden=recSphere.hidden=false;
  const m=recGeometry(sample.a,hkl,recLambda.valueAsNumber,angle);
  recAlign.disabled=m.theta===null;
  recPaintCell(recCell,m,hkl);
  recPaintSphere(recSphere,m,recSample.value,sample.a,recAbsent.checked,hkl);
  const rows=[
    ["晶面间距",m.d.toFixed(5)+" nm"],["布拉格峰位 2θ",m.theta===null?"当前波长下无一阶解":(2*m.theta).toFixed(3)+"°"],
    ["偏离球面",Math.abs(m.error)<1e-6?"0 nm⁻¹":pNumber(m.error,5)+" nm⁻¹"],
    ["衍射条件",Math.abs(m.error)<1e-6?"所选倒易点落在 Ewald 球面":"所选倒易点未到球面"],
  ];
  pId("rec-readout").innerHTML=rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join("");
}
function recSetSample(){
  recPeak.innerHTML=xrdSamples[recSample.value].indices.map((p,i)=>`<option value="${i}">{${p.join("")}}</option>`).join("");
  recDraw();
}
recSample.addEventListener("change",recSetSample);
recPeak.addEventListener("change",recDraw);
recAngle.addEventListener("input",recDraw);
recLambda.addEventListener("input",recDraw);
recAbsent.addEventListener("change",recDraw);
recAlign.addEventListener("click",()=>{
  const {sample,hkl}=recCurrent();
  const {theta}=recGeometry(sample.a,hkl,recLambda.valueAsNumber,0);
  if(theta!==null){recAngle.value=90+theta;recDraw();}
});
recSetSample();
pWatch(recDraw,recCell,recSphere);
