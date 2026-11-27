"use strict";
const defectInfo={
  edge:{title:"刃型位错",b:"b ⟂ ξ",slip:"位错线沿 z，沿 x 滑移",note:"额外半原子面终止于位错线。位错通过时，晶格两侧发生一个柏氏矢量的相对位移。"},
  screw:{title:"螺型位错",b:"b ∥ ξ",slip:"滑移面在几何上不唯一。实际滑移受晶体允许的滑移系和受力条件约束，图示位错沿 x 移动。",note:"绕位错线一周，原子面沿 z 错开一个柏氏矢量，形成螺旋台阶。"},
  perfect:{title:"FCC 单位位错",b:"a/2⟨110⟩",slip:"在 {111} 滑移面内",note:"经过区域发生整晶格平移，平移后仍维持 ABC 密排堆垛。"},
  shockley:{title:"Shockley 不全位错",b:"a/6⟨112⟩",slip:"两条不全位错可在 {111} 内滑移",note:"在 (111) 上，a/2[1 −1 0] = a/6[2 −1 −1] + a/6[1 −2 1]。两条不全位错之间保留层错带。"},
  frank:{title:"Frank 不全位错",b:"a/3⟨111⟩",slip:"b 垂直于 {111} 层错面",note:"演示空位型 Frank 位错环，缺失密排原子片的边缘形成不全位错环。普通滑移无法让该环在层错面内扩张。"},
  source:{title:"Frank–Read 源",b:"b 位于滑移面内",slip:"钉扎点固定，位错线在面内弓出",note:"弓形越过半圆后，反平行线段相遇并湮灭，释放闭合环并恢复钉扎段。"}
};
const rectangle=(l,r,b,t,z=0)=>[[l,b,z],[r,b,z],[r,t,z],[l,t,z]];
function basicDefect(key,t){
  const m=solidModel([0,0,0],2.75),x0=(t-.5)*2.25;
  poly(m,[[-2.13,0,-1.2],[2.13,0,-1.2],[2.13,0,1.2],[-2.13,0,1.2]],ink.plane,.13,1.1);
  for(let k=-2;k<=2;k++){
    for(let j=-3;j<=3;j++)for(let i=-4;i<=4;i++){
      const x=i*.49,y=j*.48,z=k*.54,dx=x-x0,rr=Math.hypot(dx,y);
      const p=key==="screw"?[x,y,z+.48*Math.atan2(y,dx)/(2*Math.PI)]:[
        x+.115*Math.tanh(dx/.51)*Math.exp(-rr*.57)*Math.sign(y),
        y+.16*Math.exp(-rr*.75)*Math.tanh((y+.13)*2.4),
        z
      ];
      atom(m,p,k===0?"#6cbee4":"#6dc8b1",.081);
    }
    if(key==="edge")for(let j=1;j<=3;j++)atom(m,[x0+.21,j*.47,k*.54],"#ffc477",.103);
  }
  line(m,[x0,0,-1.29],[x0,0,1.43],ink.line,4);
  label(m,[x0,0,1.6],"ξ",ink.line);
  if(key==="edge"){arrow(m,[x0,-1.04,1.34],[x0+.68,-1.04,1.34]);label(m,[x0+.77,-1.04,1.41],"b",ink.vector);}
  else{arrow(m,[x0+.66,0,.31],[x0+.66,0,1.18]);label(m,[x0+.8,0,1.3],"b",ink.vector);}
  return m;
}
function circlePoints(x,y,r,z=0,q=64){
  return Array.from({length:q+1},(_,i)=>[x+r*Math.cos(i*Math.PI*2/q),y+r*Math.sin(i*Math.PI*2/q),z]);
}
function fccDefect(key,t){
  const m=solidModel([0,0,0],2.78),x=-1.34+2.68*t,gap=.83*t;
  const frank=key==="frank",shockley=key==="shockley";
  const strength=clamp(t/.16,0,1);
  const colors=["#82d3af","#70bffc","#efb980"],layerLabels=["A","B","C"];
  poly(m,rectangle(-2.05,2.05,-1.57,1.57,frank?.02:-.195),ink.plane,.14);
  for(let k=-2;k<=2;k++){
    const index=(k+3)%3,z=k*.39;
    for(let i=-4;i<=4;i++)for(let j=-3;j<=3;j++){
      const yy=j*.38+index*.127,xx=i*.44+(j%2)*.22+index*.22;
      const dist=Math.hypot(xx,yy),fault=dist<t*1.33;
      if(frank&&k===0&&fault)continue;
      let shift=0,shiftY=0;
      if(k>=0&&!frank){
        if(shockley){
          const first=Number(xx<gap)*strength,second=Number(xx< -gap)*strength;
          shift=.22*(first+second);shiftY=.13*(first-second);
        }
        else shift=.44*(xx<x);
      }
      const collapse=frank&&Math.abs(k)===1&&fault?-Math.sign(k)*.14*t:0;
      const faulted=shockley&&strength>.5&&xx>=-gap&&xx<gap;
      atom(m,[xx+shift,yy+shiftY,z+collapse],collapse?ink.line:colors[faulted?(index+1)%3:index],.092);
    }
    label(m,[2.31,-1.18,z],layerLabels[index],colors[index]);
  }
  if(frank){
    const r=t*1.33;
    if(r>.015){const ring=circlePoints(0,0,r,.05);poly(m,ring,ink.line,.34);pathLine(m,ring,ink.line,3.5);}
    arrow(m,[0,0,.4],[0,0,1.15]);label(m,[0,0,1.32],"b",ink.vector);
  }else{
    const left=shockley?-gap:x,right=shockley?gap:x;
    if(shockley&&gap>.007)poly(m,rectangle(left,right,-1.53,1.53,-.175),ink.line,.35,0);
    line(m,[left,-1.53,-.165],[left,1.53,-.165],ink.line,3.2);
    if(shockley&&gap>.01)line(m,[right,-1.53,-.165],[right,1.53,-.165],"#c58cfd",3.2);
    if(shockley){
      const p0=[-.65,-1.78,1.05],p1=[.05,-1.37,1.05],p2=[.75,-1.78,1.05];
      arrow(m,p0,p2,ink.vector);label(m,[-.12,-1.92,1.22],"b",ink.vector);
      arrow(m,p0,p1,"#c58cfd");label(m,[-.30,-1.52,.92],"b₁","#c58cfd");
      arrow(m,p1,p2,ink.line);label(m,[.58,-1.50,1.05],"b₂",ink.line);
    }else{
      arrow(m,[-.35,-1.65,.9],[.61,-1.65,.9]);label(m,[.77,-1.65,.95],"b",ink.vector);
    }
  }
  return m;
}
const frankReadSemicircle=.42,frankReadRelease=.72;
const frankReadSamples=24,frankReadZ=.08;
const frankReadEase=t=>t*t*(3-2*t);

function frankReadHalfArc(angle){
  const radius=angle>0?1/Math.sin(angle):0;
  return Array.from({length:frankReadSamples*3+1},(_,i)=>{
    const u=i/(frankReadSamples*3),a=angle*(1-u);
    return angle>0?[-radius*Math.sin(a),radius*(Math.cos(a)-Math.cos(angle)),frankReadZ]:[u-1,0,frankReadZ];
  });
}

function frankReadWrap(progress,release=0){
  const rx=1+.66*progress+.12*release,ry=1+.48*progress+.20*release,cy=.30*progress;
  const start=(1-progress)*Math.PI/2;
  const indent=([x,y,z])=>{
    const near=Math.max(0,1-Math.sqrt(Math.abs(x)/.95));
    return [x,y+Math.max(0,-y)*.56*near*progress*(1-release),z];
  };
  const lobe=Array.from({length:frankReadSamples*3+1},(_,i)=>{
    const angle=start+(Math.PI-start)*i/(frankReadSamples*3);
    return [i===frankReadSamples*3?0:-rx*Math.sin(angle),cy-ry*Math.cos(angle),frankReadZ];
  });
  const attach=lobe[0],pin=[-1,0,frankReadZ];
  const inner=V.lerp(pin,[-.72,-.28,frankReadZ],progress);
  const near=V.lerp(attach,[attach[0],.10,frankReadZ],.8*progress);
  const tail=Array.from({length:frankReadSamples+1},(_,i)=>{
    const u=i/frankReadSamples,v=1-u;
    return indent(pin.map((x,k)=>v**3*x+3*v*v*u*inner[k]+3*v*u*u*near[k]+u**3*attach[k]));
  });
  return {tail,lobe:lobe.map(indent)};
}

function frankReadGeometry(t){
  const reflect=points=>points.slice().reverse().map(([x,y,z])=>[-x,y,z]);
  if(t<=frankReadSemicircle){
    const left=frankReadHalfArc(t/frankReadSemicircle*Math.PI/2);
    return {source:[...left,...reflect(left).slice(1)],loop:null,contacts:null};
  }
  if(t<frankReadRelease){
    const u=frankReadEase((t-frankReadSemicircle)/(frankReadRelease-frankReadSemicircle));
    const {tail,lobe}=frankReadWrap(u),left=[...tail,...lobe.slice(1)];
    return {source:[...left,...reflect(left).slice(1)],loop:null,contacts:[tail.at(-1),reflect([tail.at(-1)])[0]]};
  }
  const u=frankReadEase((t-frankReadRelease)/(1-frankReadRelease));
  // Both new lines start at the same neck as the pre-release curve.
  const tail=frankReadWrap(1).tail.map(([x,y,z])=>[x,y*(1-u),z]);
  const {lobe}=frankReadWrap(1,u);
  return {source:[...tail,...reflect(tail).slice(1)],loop:[...lobe,...reflect(lobe).slice(1)],contacts:null};
}

function sourceDefect(t,history){
  const m=solidModel([0,.25,0],2.90);
  const square=rectangle(-2.36,2.36,-1.92,2.42,0);
  poly(m,square,ink.plane,.16);
  for(let i=-2;i<=2;i++)for(let j=-1;j<=2;j++)atom(m,[i,j,0],"#437773",.045);
  const {source,loop,contacts}=frankReadGeometry(t);
  const previousLoop=history?frankReadGeometry(1).loop:[];
  for(let i=0;i<history;i++){
    const growth=1+.09*(i+t);
    const ring=previousLoop.map(([x,y,z])=>[x*growth,.30+(y-.30)*growth,z]);
    const opacity=history===3&&i===2?1-frankReadEase(t):1;
    pathLine(m,ring,"rgba(143,205,182,"+opacity+")",1.6);
  }
  pathLine(m,source,ink.line,4);
  if(loop)pathLine(m,loop,ink.vector,3);
  for(const [x,n] of [[-1,"P₁"],[1,"P₂"]]){
    atom(m,[x,0,.09],"#ffc282",.092);label(m,[x,-.13,.25],n);
  }
  if(contacts&&t>=.60)contacts.forEach(([x,y,z],i)=>{
    atom(m,[x,y,z],ink.vector,.046);
    label(m,[x+(i===0?-.15:.15),y-.18,.2],i===0?"m":"n",ink.vector);
  });
  if(t===frankReadRelease)label(m,[0,-.67,.23],"m · n",ink.vector);
  return m;
}
function initDefects(){
  const families={basic:["edge","screw"],fcc:["perfect","shockley","frank"],source:["source"]};
  const progressNames={basic:"滑移位置",fcc:"形成进度",source:"增殖进程"};
  const playNames={basic:"滑移",fcc:"形成",source:"增殖"};
  const saved={basic:{key:"edge",t:.5},fcc:{key:"perfect",t:0},source:{key:"source",t:0}};
  let family="basic",key="edge",t=.5,speed=1,loops=0,raf=0,playing=false,last=0,direction=1;
  $("controls").innerHTML=`<h2>位错实验</h2><fieldset><legend>实验类型</legend><div class="row" id="df-family">${buttons([["basic","基础位错"],["fcc","FCC 位错"],["source","F-R 源"]])}</div></fieldset><div id="df-options"></div>`;
  function stop(){playing=false;cancelAnimationFrame(raf);raf=0;const b=$("df-play");if(b)b.textContent="播放"+playNames[family];}
  function reset(){stop();t=family==="basic"?.5:0;loops=0;update();}
  function rebuild(){
    choose($("df-family"),family);
    $("df-options").innerHTML=`${family==="source"?"":`<label class="field">位错类型<select id="df-kind">${options(families[family].map(k=>[k,defectInfo[k].title]))}</select></label>`}
      <label class="field" for="df-time">${progressNames[family]} <output id="df-progress"></output><input id="df-time" type="range" min="0" max="100" step="1"></label>
      ${family==="source"?'<label class="field">播放速度<select id="df-speed">'+options([["0.6","0.6×"],["1","1.0×"],["1.5","1.5×"]])+'</select></label>':""}
      <div class="row"><button id="df-play" class="primary">播放${playNames[family]}</button><button id="df-step">单步</button><button id="df-reset">${family==="basic"?"位错归位":family==="fcc"?"过程归零":"清空位错环"}</button></div>
      ${family==="source"?`<fieldset><legend>关键帧</legend><div class="row" id="df-source-frames">${buttons([[.42,"临界半圆"],[.66,"回卷"],[.72,"接触放环"],[1,"源段恢复"]])}</div></fieldset>`:""}`;
    if($("df-kind")){
      $("df-kind").value=key;
      $("df-kind").onchange=e=>{key=e.target.value;if(family==="fcc")reset();else{stop();update();}};
    }
    $("df-time").oninput=e=>{stop();t=Number(e.target.value)/100;update();};
    const speedControl=$("df-speed");
    if(speedControl){speedControl.value=speed;speedControl.onchange=e=>speed=Number(e.target.value);}
    const frames=$("df-source-frames");
    if(frames)bindButtons(frames,value=>{stop();t=Number(value);update();});
    $("df-play").onclick=()=>{
      if(playing){stop();return;}
      if(t>=1&&family==="fcc")t=0;
      playing=true;last=0;$("df-play").textContent="暂停"+playNames[family];raf=requestAnimationFrame(tick);
    };
    $("df-step").onclick=()=>{
      stop();
      if(t>=1&&family==="source"){loops=Math.min(3,loops+1);t=0;}
      else t=Math.min(1,t+.1);
      update();
    };
    $("df-reset").onclick=reset;
    update();
  }
  function tick(now){
    if(!playing)return;
    const dt=last?Math.min(50,now-last)/1000:0;
    last=now;
    if(family==="basic"){
      t+=direction*dt*.9/4.4;
      if(t>=1||t<=0){t=clamp(t,0,1);direction=t>=1?-1:1;}
    }else if(family==="fcc"){
      t=Math.min(1,t+dt*.24);
      if(t>=1)stop();
    }else{
      t+=dt*.18*speed;
      if(t>=1){t%=1;loops=Math.min(3,loops+1);}
    }
    update();
    if(playing)raf=requestAnimationFrame(tick);
  }
  function update(){
    const info=defectInfo[key],progress=Math.round(t*100);
    $("df-time").value=progress;
    $("df-progress").value=family==="basic"?((t-.5)*4.4).toFixed(2)+" b":progress+"%";
    $("df-time").setAttribute("aria-valuetext",$("df-progress").value);
    let stage,m;
    if(family==="basic"){
      m=basicDefect(key,t);stage=Math.abs(t-.5)<.02?"位错线位于中央":t<.5?"位错线位于左侧":"位错线位于右侧";
    }else if(family==="fcc"){
      m=fccDefect(key,t);
      stage=key==="shockley"?(t<.12?"单位位错尚未分解":t<.82?"两条 Shockley 不全位错分离":"两条不全位错夹持层错带"):
        key==="frank"?(t<.18?"空位在 {111} 面凝聚":t<.78?"空位盘扩展并塌缩":"缺失原子片形成层错环"):
          t<.08?"选定 {111} 滑移面":t<.9?"单位位错扫过滑移面":"完成一个点阵平移";
    }else{
      m=sourceDefect(t,loops);
      choose($("df-source-frames"),String(t));
      stage=t<.2?"钉扎段开始弓出":t<frankReadSemicircle?"接近临界半圆":t===frankReadSemicircle?"达到临界半圆":t<.64?"两端绕钉扎点回卷":
        t<frankReadRelease?"反平行线段逐渐靠近":t<.8?"接触湮灭 · 闭合环脱离":t<1?"位错环继续扩展 · 源段恢复":"源段恢复 · 可再次放环";
    }
    const lines=[["柏氏矢量",info.b],["滑移几何",info.slip],["当前阶段",stage]];
    if(family==="fcc")lines.push(["{111} 堆垛对照",key==="perfect"?"滑移前后均为 ABCABC":"完整区 ABCABC · 层错区 ABCAB│ABCA"]);
    const visibleLoops=Math.min(3,loops+Number(t>=frankReadRelease));
    if(family==="source")lines.push(["已释放位错环",String(visibleLoops)]);
    const r=$("results"),tag=key+stage+(family==="source"?visibleLoops:"");
    if(r.dataset.defect!==tag||!r.firstChild){drawReadout(info.title,lines,info.note+" 动画为教学运动学示意。");r.dataset.defect=tag;}
    if(!$("legend").firstChild)legend([["滑移面",ink.plane],["位错线 / 层错",ink.line],["柏氏矢量或脱离环",ink.vector]]);
    setModel(m,info.title);
  }
  bindButtons($("df-family"),v=>{
    if(v===family)return;
    stop();saved[family]={key,t};family=v;({key,t}=saved[family]);rebuild();
  });
  rebuild();return stop;
}

