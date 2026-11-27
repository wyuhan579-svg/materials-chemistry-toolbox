"use strict";
const F=[[0,0,0],[0,.5,.5],[.5,0,.5],[.5,.5,0]];
const simple=[[0,0,0]], body=[...simple,[.5,.5,.5]];
const wrap=n=>((n%1)+1)%1;
const pointsAt=(positions,s)=>positions.map(p=>({p:p.map(wrap),s}));
const shifted=(positions,d)=>positions.map(p=>V.add(p,d).map(wrap));
const fOrbit=bases=>bases.flatMap(b=>shifted(F,b));
const ions={
  Cu:"#72d5bd",Fe:"#72bff0",Mg:"#9fd78a",Cl:"#9fdf87",Cs:"#d6a6ff",Na:"#7ebeff",Zn:"#81c1ff",S:"#ffc976",
  Ca:"#c3acff",F:"#87dfbc",Ti:"#99b8ff",O:"#ff9b91",Si:"#e9cc83",Al:"#89beff"
};
const half=Array.from({length:8},(_,i)=>[i&1,(i>>1)&1,(i>>2)&1].map(v=>.25+.5*v));
const diamond=[...F,...shifted(F,[.25,.25,.25])];
const silicaO=fOrbit([[.125,.125,.125],[.125,.875,.875],[.875,.125,.875],[.875,.875,.125]]);
const ox=.261;
const spinelO=fOrbit([
  [ox,ox,ox],[ox,.25-ox,.25-ox],[.25-ox,ox,.25-ox],[.25-ox,.25-ox,ox]
].flatMap(p=>[p,V.mul(p,-1)]));
const structures={
  fcc:{label:"面心立方 FCC",lattice:"面心立方",counts:"4",metric:[1,1,1],example:"Cu，a ≈ 0.3615 nm",radii:{Cu:.35355},cn:{Cu:12},basis:pointsAt(F,"Cu"),bravais:F,slip:"{111} 面 · ⟨110⟩ 方向",stack:"ABCABC"},
  bcc:{label:"体心立方 BCC",lattice:"体心立方",counts:"2",metric:[1,1,1],example:"α-Fe，a ≈ 0.2866 nm",radii:{Fe:.43301},cn:{Fe:8},basis:pointsAt(body,"Fe"),bravais:body,slip:"{110} 为最密晶面 · ⟨111⟩ 为最密方向"},
  hcp:{label:"密排六方 HCP",lattice:"六方",counts:"六棱柱 6 · 原胞 2",metric:[1,1,hexHeight],hex:true,prism:true,example:"理想 HCP，c/a = √(8/3)；Mg 的 a ≈ 0.321 nm、c ≈ 0.521 nm",radii:{Mg:.5},cn:{Mg:12},basis:pointsAt([[0,0,0],[1/3,2/3,.5]],"Mg"),bravais:simple,slip:"(0001) 基面 · ⟨112̄0⟩ 方向",stack:"ABABAB"},
  cscl:{label:"CsCl 型结构",lattice:"简单立方",counts:"Cs 1 · Cl 1",metric:[1,1,1],example:"CsCl，a ≈ 0.412 nm",radii:{Cs:.406,Cl:.439},cn:{Cs:8,Cl:8},basis:[...pointsAt(simple,"Cl"),...pointsAt([[.5,.5,.5]],"Cs")],bravais:simple,note:"两种离子分别占据角点和体心。"},
  nacl:{label:"NaCl 型结构",lattice:"面心立方",counts:"Na 4 · Cl 4",metric:[1,1,1],example:"NaCl，a ≈ 0.564 nm",radii:{Na:.181,Cl:.319},cn:{Na:6,Cl:6},basis:[...pointsAt(F,"Cl"),...pointsAt(shifted(F,[.5,0,0]),"Na")],bravais:F,note:"Na⁺ 占据 Cl⁻ 面心立方骨架的全部八面体位。"},
  blende:{label:"立方 ZnS 型结构（闪锌矿）",lattice:"面心立方",counts:"Zn 4 · S 4",metric:[1,1,1],example:"立方 ZnS，a ≈ 0.541 nm",radii:{Zn:.139,S:.294},cn:{Zn:4,S:4},basis:[...pointsAt(F,"S"),...pointsAt(shifted(F,[.25,.25,.25]),"Zn")],bravais:F,note:"Zn²⁺ 占据 S²⁻ 骨架的一半四面体位。"},
  wurtzite:{label:"六方 ZnS 型结构（纤锌矿）",lattice:"六方",counts:"Zn 2 · S 2",metric:[1,1,hexHeight],hex:true,example:"理想纤锌矿，u = 3/8；ZnS 的 a ≈ 0.382 nm",radii:{Zn:.12,S:.48},cn:{Zn:4,S:4},basis:[...pointsAt([[0,0,0],[1/3,2/3,.5]],"S"),...pointsAt([[0,0,.375],[1/3,2/3,.875]],"Zn")],bravais:simple,note:"六方堆垛，每个离子的最近邻构成四面体。"},
  caf:{label:"CaF₂ 型结构",lattice:"面心立方",counts:"Ca 4 · F 8",metric:[1,1,1],example:"CaF₂，a ≈ 0.546 nm",radii:{Ca:.184,F:.245},cn:{Ca:8,F:4},basis:[...pointsAt(F,"Ca"),...pointsAt(half,"F")],bravais:F,note:"F⁻ 占据 Ca²⁺ 面心立方骨架的全部四面体位。"},
  perov:{label:"CaTiO₃ 型结构（理想钙钛矿）",lattice:"简单立方",counts:"Ca 1 · Ti 1 · O 3",metric:[1,1,1],example:"理想立方钙钛矿；代表性伪立方晶格常数约 0.38 nm",radii:{Ca:.32,Ti:.16,O:.35},cn:{Ca:12,Ti:6,O:6},basis:[...pointsAt(simple,"Ca"),...pointsAt([[.5,.5,.5]],"Ti"),...pointsAt([[.5,.5,0],[.5,0,.5],[0,.5,.5]],"O")],bravais:simple,note:"角点 Ca，体心 Ti，面心 O。O 的第一配位层为 2 Ti + 4 Ca，分属两个距离。"},
  rutile:{label:"TiO₂（金红石）型结构",lattice:"简单四方",counts:"Ti 2 · O 4",metric:[1,1,.644],example:"金红石，a ≈ 0.459 nm、c ≈ 0.296 nm",radii:{Ti:.132,O:.306},cn:{Ti:6,O:3},basis:[...pointsAt(body,"Ti"),...pointsAt([[.305,.305,0],[-.305,-.305,0],[.805,.195,.5],[.195,.805,.5]],"O")],bravais:simple,note:"TiO₆ 为轻微畸变八面体，Ti–O 距离有两个近邻值。"},
  silica:{label:"SiO₂（β-方石英）型结构",lattice:"面心立方",counts:"Si 8 · O 16",metric:[1,1,1],example:"理想 β-方石英，a 约 0.71 nm",radii:{Si:.07,O:.152},cn:{Si:4,O:2},basis:[...pointsAt(diamond,"Si"),...pointsAt(silicaO,"O")],bravais:F,note:"理想高温平均结构用氧桥连接 SiO₄ 四面体，氧位放在 Si–Si 连线中点。"},
  spinel:{label:"MgAl₂O₄ 型结构（正尖晶石）",lattice:"面心立方",counts:"Mg 8 · Al 16 · O 32",metric:[1,1,1],example:"正尖晶石，a ≈ 0.808 nm；氧位置参数 u ≈ 0.261",radii:{Mg:.09,Al:.066,O:.168},cn:{Mg:4,Al:6,O:4},basis:[
    ...pointsAt(fOrbit([[.125,.125,.125],[.875,.875,.875]]),"Mg"),
    ...pointsAt(fOrbit([[.5,.5,.5],[.5,.25,.25],[.25,.5,.25],[.25,.25,.5]]),"Al"),...pointsAt(spinelO,"O")
  ],bravais:F,note:"Mg 占四面体位，Al 占八面体位，O 的配位为 1 Mg + 3 Al。"}
};
function cart(d,[x,y,z]){
  return d.hex?[x-y/2,Math.sqrt(3)*y/2,z*d.metric[2]]:[x*d.metric[0],y*d.metric[1],z*d.metric[2]];
}
function periodic(d,basis,lo,hi){
  const points=[];
  for(let i=lo;i<hi;i++)for(let j=lo;j<hi;j++)for(let k=lo;k<hi;k++)
    for(const {p,s} of basis){const f=V.add(p,[i,j,k]);points.push({p:cart(d,f),f,s});}
  return points;
}
function boxFor(d,shift=[0,0,0]){
  const p=cube.p.map(v=>cart(d,V.add(v,shift)));
  return {p,e:prismEdges(4),center:V.avg(p)};
}
function cellAtoms(d,basis,span){
  const all=periodic(d,basis,d.prism?-2:0,span+1);
  const cell=hexCell(d.metric[2]),seen=new Set();
  return all.filter(a=>{
    if(d.prism){
      const [x,y,z]=a.p;
      if(z< -1e-8||z>span*d.metric[2]+1e-8)return false;
      const offsets=span===1?[[0,0]]:[[0,0],[1.5,Math.sqrt(3)/2],[0,Math.sqrt(3)],[1.5,1.5*Math.sqrt(3)]];
      if(!offsets.some(([ox,oy])=>cell.p.slice(0,6).every((_,i)=>{
        const t=(i+.5)*Math.PI/3;
        return (x-ox)*Math.cos(t)+(y-oy)*Math.sin(t)<=Math.sqrt(3)/2+1e-8;
      })))return false;
    }else if(a.f.some(x=>x>span+1e-8))return false;
    const key=pointKey(a);if(seen.has(key))return false;
    seen.add(key);return true;
  });
}
const pointKey=a=>a.s+":"+a.p.map(x=>x.toFixed(6)).join(",");
function nearest(d,p,species,count){
  return periodic(d,d.basis,-2,3).filter(a=>V.length(V.sub(a.p,p))>1e-7&&(!species||species(a.s)))
    .map(a=>({...a,r:V.length(V.sub(a.p,p))})).sort((a,b)=>a.r-b.r).slice(0,count);
}
const voidData={
  fcc:{tet:[[.25,.25,.25],8,.225],oct:[[.5,.5,.5],4,.414]},
  bcc:{tet:[[.5,.25,0],12,.291],oct:[[.5,0,0],6,.155]},
  hcp:{tet:[[1/3,2/3,1/8],12,.225],oct:[[-1/3,-2/3,1/4],6,.414]}
};
function polyhedron(m,points,color){
  const n=points.length,faces=new Set();
  for(let a=0;a<n;a++)for(let b=a+1;b<n;b++)for(let c=b+1;c<n;c++){
    const normal=V.cross(V.sub(points[b],points[a]),V.sub(points[c],points[a]));
    if(V.length(normal)<1e-8)continue;
    const ds=points.map(p=>V.dot(normal,V.sub(p,points[a])));
    if(ds.some(d=>d>1e-8)&&ds.some(d=>d< -1e-8))continue;
    const ids=ds.map((d,i)=>Math.abs(d)<1e-8?i:-1).filter(i=>i>=0);
    const key=ids.join(",");if(faces.has(key))continue;
    faces.add(key);
    const ps=ids.map(i=>points[i]),center=V.avg(ps),x=V.unit(V.sub(ps[0],center)),y=V.unit(V.cross(normal,x));
    const angle=p=>Math.atan2(V.dot(V.sub(p,center),y),V.dot(V.sub(p,center),x));
    ps.sort((p,q)=>angle(p)-angle(q));poly(m,ps,color,.14,1.55);
  }
}
function initStructures(){
  const modes={cell:"晶胞模型",lattice:"空间点阵",coord:"配位数",close:"最密面与方向",tet:"四面体间隙",oct:"八面体间隙",ions:"离子位置",size:"实际尺寸",stack:"堆垛模型"};
  const metal=Object.keys(structures).slice(0,3),ionic=Object.keys(structures).slice(3);
  let family="metal",key="fcc",mode="cell",focus,span=1,stackLayers=6;
  $("controls").innerHTML=`<h2>结构与观察模式</h2><fieldset><legend>结构类别</legend><div class="row" id="cs-family">${buttons([["metal","纯金属"],["ionic","离子晶体"]])}</div></fieldset>
    <label class="field">晶体结构<select id="structure"></select></label><label class="field">观察模式<select id="structure-mode"></select></label><div id="structure-controls"></div>`;
  function rebuild(){
    const d=structures[key],choices=family==="metal"?metal:ionic;
    choose($("cs-family"),family);
    $("structure").innerHTML=options(choices.map(k=>[k,structures[k].label]));$("structure").value=key;
    const modesFor=family==="metal"?["cell","lattice","coord","close","tet","oct","size",...(d.stack?["stack"]:[])]:["cell","lattice","coord","ions","size"];
    if(!modesFor.includes(mode))mode="cell";
    $("structure-mode").innerHTML=options(modesFor.map(k=>[k,modes[k]]));$("structure-mode").value=mode;
    const elements=Object.keys(d.cn);
    if(!elements.includes(focus))focus=elements[0];
    $("structure-controls").innerHTML=
      (["cell","lattice","size","ions"].includes(mode)?`<label class="check"><input id="adjacent" type="checkbox" ${span>1?"checked":""}>显示相邻晶胞（2×2×2）</label>`:"")+
      (["coord","ions"].includes(mode)?`<label class="field">${mode==="coord"?"中心元素":"高亮元素"}<select id="focus">${options(elements.map(s=>[s,s]))}</select></label>`:"")+
      (mode==="stack"?`<label class="field">显示层数 <output id="stack-count">${stackLayers}</output><input id="stack-level" type="range" min="1" max="6" value="${stackLayers}"></label>`:"");
    if($("focus"))$("focus").value=focus;
    update();
  }
  function update(){
    const d=structures[key],multi=["cell","lattice","size","ions"].includes(mode)?span:1;
    const cell=d.prism?hexCell(d.metric[2]):boxFor(d);
    let m=solidModel(multi===2?(d.prism?[.75,Math.sqrt(3)*.75,d.metric[2]]:cart(d,[1,1,1])):cell.center,d.prism?1.35*multi:1.04*multi);
    let entries=Object.keys(d.cn).map(s=>[s,ions[s]]),rows=[["布拉菲点阵",d.lattice],["每晶胞计数",d.counts],["配位数",Object.entries(d.cn).map(([s,n])=>s+" "+n).join(" · ")]];
    let note=d.note||"球心由理想晶格计算。";
    if(d.prism){
      const offsets=multi===1?[[0,0]]:[[0,0],[1.5,Math.sqrt(3)/2],[0,Math.sqrt(3)],[1.5,1.5*Math.sqrt(3)]];
      for(const [x,y] of offsets)for(let z=0;z<multi;z++)wire(m,{p:cell.p.map(p=>V.add(p,[x,y,z*d.metric[2]])),e:cell.e},ink.dim);
    }else for(let x=0;x<multi;x++)for(let y=0;y<multi;y++)for(let z=0;z<multi;z++)wire(m,boxFor(d,[x,y,z]),ink.dim);
    if(["cell","lattice","size","ions","close"].includes(mode)){
      const basis=mode==="lattice"?pointsAt(d.bravais,"格点"):d.basis;
      const a=cellAtoms(d,basis,multi);
      for(const {p,s} of a){
        const normal=!["ions"].includes(mode)||s===focus;
        atom(m,p,mode==="lattice"?ink.mint:normal?ions[s]:"#5b7578",mode==="size"?d.radii[s]:normal?.086:.044);
      }
      if(mode==="lattice"){entries=[["布拉菲格点",ink.mint]];note="每个格点附带相同的结构基元。";}
      if(mode==="ions"){rows.push(["高亮元素",focus]);note+=" 可用下拉框逐种查看离子位置。";}
      if(mode==="size"){rows.push(["尺度示例",d.example]);note+=" 球径按金属接触半径或代表性离子半径绘制。离子半径会随配位环境改变。";m.radius*=1.19;}
      if(mode==="close"){
        const [n,k,a,b]=key==="fcc"?[[1,1,1],1,[.565,.065,.565],[.065,.565,.565]]:key==="bcc"?[[1,1,0],1,[1.065,.065,0],[.065,1.065,1]]:[[0,0,1],0,[-1,0,.05],[1,0,.05]];
        poly(m,planeCut(cell,n,k),ink.plane,.4,2);arrow(m,a,b);
        entries.push(["代表晶面",ink.plane],["最密原子列",ink.vector]);rows.push(["最密几何",d.slip]);
      }
    }
    if(mode==="coord"){
      const candidates=d.basis.filter(a=>a.s===focus).map(a=>cart(d,a.p));
      const center=candidates.sort((a,b)=>V.length(V.sub(a,cell.center))-V.length(V.sub(b,cell.center)))[0];
      const around=nearest(d,center,family==="metal"?null:s=>s!==focus,d.cn[focus]);
      m=solidModel(center,1.03);
      around.forEach(a=>{line(m,center,a.p,ink.edge,2);atom(m,a.p,ions[a.s],.105);});
      polyhedron(m,around.map(a=>a.p),ink.plane);atom(m,center,ink.vector,.137);label(m,V.add(center,[0,0,.17]),focus);
      const tally=Object.entries(around.reduce((map,a)=>(map[a.s]=(map[a.s]||0)+1,map),{})).map(([s,n])=>n+" "+s).join(" + ");
      rows.push(["配位壳",tally],["中心到配位壳",`${around[0].r.toFixed(3)}–${around.at(-1).r.toFixed(3)} a`]);
      entries.push(["中心位点",ink.vector]);
    }
    if(mode==="tet"||mode==="oct"){
      const [f,count,ratio]=voidData[key][mode],center=cart(d,f);
      const neighbors=nearest(d,center,null,mode==="tet"?4:6);
      m=solidModel(center,.99);
      polyhedron(m,neighbors.map(a=>a.p),ink.plane);
      neighbors.forEach(a=>{line(m,center,a.p,ink.dim,1.1,[3,4]);atom(m,a.p,ions[a.s],.123);});
      atom(m,center,mode==="tet"?"#c58cfd":ink.vector,.079);
      entries.push(["间隙中心",mode==="tet"?"#c58cfd":ink.vector]);
      rows.push(["每晶胞间隙数",String(count)],["临界半径比 r/R",ratio.toFixed(3)],["中心近邻",mode==="tet"?"4":"6"]);
      note=key==="bcc"&&mode==="oct"?"BCC 八面体位畸变，2 个最近邻与 4 个较远邻共同形成六顶点配位壳。":"半径比采用等球硬球几何，画面采用缩小球以呈现间隙多面体。";
    }
    if(mode==="stack"){
      const color=["#73dfbe","#6bbaf5","#f7af7d"],types=[...d.stack].slice(0,stackLayers),height=Math.sqrt(2/3);
      m=solidModel([.35,.38,height*(types.length-1)/2],Math.max(1.64,types.length*.49));
      types.forEach((t,k)=>{
        const i="ABC".indexOf(t),z=k*height,shift=i/3;
        for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)atom(m,[a+b*.5+shift*1.5,(b+shift)*Math.sqrt(3)/2,z],color[i],.33);
        label(m,[1.98,.45,z],t,color[i]);
      });
      entries=["A","B","C"].slice(0,key==="hcp"?2:3).map((t,i)=>[t+" 层",color[i]]);
      rows.push(["层序",types.join(" → ")]);note="沿密排方向逐层增加，观察堆垛周期。";
    }
    legend(entries);drawReadout(d.label,rows,note);setModel(m,modes[mode]);
  }
  bindButtons($("cs-family"),v=>{family=v;key=v==="metal"?"fcc":"cscl";mode="cell";rebuild();});
  $("structure").onchange=e=>{key=e.target.value;rebuild();};
  $("structure-mode").onchange=e=>{mode=e.target.value;rebuild();};
  $("structure-controls").oninput=e=>{
    if(e.target.id==="adjacent")span=e.target.checked?2:1;
    if(e.target.id==="focus")focus=e.target.value;
    if(e.target.id==="stack-level"){stackLayers=Number(e.target.value);$("stack-count").value=stackLayers;}
    update();
  };
  rebuild();
}

