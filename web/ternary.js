"use strict";
const ternaryTypes={
  imm:{name:"固态互不溶解的三元共晶相图",solid:["A","B","C"],melt:[.97,.88,1.02],binary:[.63,.57,.66],center:[.34,.29,.37],invariant:.34,edges:["E","E","E"],solution:0, reaction:"L → A + B + C"},
  lim:{name:"固态有限互溶的三元共晶相图",solid:["α","β","γ"],melt:[1.01,.89,.96],binary:[.66,.59,.62],center:[.31,.34,.35],invariant:.37,edges:["E","E","E"],solution:.115,reaction:"L → α + β + γ"},
  ppeIn:{name:"两包一共型 · AB、AC 包晶",solid:["α","β","γ"],melt:[1.00,.94,.90],binary:[.76,.31,.65],binaryPoints:[[.26,.74,0],[0,.49,.51],[.24,0,.76]],center:[.19,.48,.33],invariant:.48,edges:["P","E","P"],solution:.09,reaction:"L + α → β + γ",hot:[[.70,.14,.16],[.31,.56,.13],[.37,.24,.39]]},
  ppe:{name:"两包一共型 · AB、BC 包晶",solid:["α","β","γ"],melt:[1.00,.24,.90],binary:[.76,.31,.65],binaryPoints:[[.338,.662,0],[0,.675,.325],[.505,0,.495]],center:[.185,.58,.235],invariant:.48,edges:["P","P","E"],solution:.09,reaction:"L + α → β + γ",hot:[[.70,.17,.13],[.395,.455,.15],[.21,.13,.66]]},
  eep:{name:"两共一包型三元包共晶相图",solid:["α","β","γ"],melt:[1.00,.57,.90],binary:[.76,.31,.65],binaryPoints:[[.338,.662,0],[0,.739,.261],[.505,0,.495]],center:[.185,.58,.235],invariant:.48,edges:["P","E","E"],solution:.10,reaction:"L + α → β + γ",hot:[[.70,.17,.13],[.395,.455,.15],[.21,.13,.66]]},
  p3:{name:"三元包晶 · 一进两出",projectionOnly:true,reaction:"L + α + β → γ"}
};
const pairOrder=[[0,1],[1,2],[2,0]];
function binaryPoint(type,edge){
  if(type.binaryPoints?.[edge])return type.binaryPoints[edge];
  const [i,j]=pairOrder[edge];
  const fraction=type.edges[edge]==="P"?(i===0?.64:j===0?.36:.54):.5;
  return V.lerp(compositionVertices[i],compositionVertices[j],fraction);
}
const compositionVertices=[[1,0,0],[0,1,0],[0,0,1]];
const ternPalette={L:"#59b5d6",LA:"#f3a051",LB:"#5cbcaf",LC:"#9e83eb",LAB:"#de7969",LBC:"#43a5c5",LCA:"#c482c8",
  A:"#f6b981",B:"#85d6bc",C:"#bea6fa",AB:"#e4a465",BC:"#70c7d5",CA:"#df9ac9",ABC:"#b6b961",R:"#db3380"};
const symbols=["A","B","C"];
const temperatureMin=.04,temperatureMax=1.02;
function baryWorld([a,b,c],t){
  return [b-a,(c-1/3)*Math.sqrt(3),(t-temperatureMin)*1.93];
}
function regionInfo(type,key){
  if(key==="R")return {name:type.reaction,kind:"四相不变反应",hint:`示意反应温度 T = ${type.invariant.toFixed(2)}。`};
  const p=[...key].map(s=>s==="L"?"L":type.solid[symbols.indexOf(s)]);
  const kind={L:"单液相",LA:"液固两相",LB:"液固两相",LC:"液固两相",LAB:"含液三相",LBC:"含液三相",LCA:"含液三相",
    A:"固溶体",B:"固溶体",C:"固溶体",AB:"固态两相",BC:"固态两相",CA:"固态两相",ABC:"三固相"}[key];
  const hint=key==="L"?"所在成分尚未进入凝固区。":key.includes("L")?"冷却后先后与一种或两种固相共存。":"观察低温固相组合及端部固溶度。";
  return {name:p.join(" + "),kind,hint};
}
function signedArea(ps){
  let sum=0;
  for(let i=0;i<ps.length;i++){
    const a=ps[i],b=ps[(i+1)%ps.length];
    sum+=a[0]*b[1]-a[1]*b[0];
  }
  return sum/2;
}
function clipPolygon(ps,fn){
  if(!ps.length)return [];
  const out=[];
  for(let i=0;i<ps.length;i++){
    const a=ps[i],b=ps[(i+1)%ps.length],x=fn(a),y=fn(b);
    if(x>=-1e-10)out.push(a);
    if((x>1e-10&&y< -1e-10)||(x< -1e-10&&y>1e-10))out.push(V.lerp(a,b,x/(x-y)));
  }
  return out;
}
function keyForIndices(ids){
  if(ids.length===3)return "ABC";
  if(ids.length===1)return symbols[ids[0]];
  return ids.join(",")==="0,2"?"CA":ids.map(i=>symbols[i]).join("");
}
function sectionRegions(type,t){
  const out=[];
  function insert(id,key,p){
    if(p.length>=3&&Math.abs(signedArea(p))>1e-10)out.push({id,key,p});
  }
  if(t>type.melt.reduce((a,b)=>Math.max(a,b),0)+1e-9){
    insert("melt","L",compositionVertices);return out;
  }
  const solidusBottom=Math.min(type.invariant,...type.binary);
  if(t<solidusBottom-1e-9){
    if(!type.solution){insert("solid","ABC",compositionVertices);return out;}
    const sol=type.solution*(.68+.32*(t-temperatureMin)/(solidusBottom-temperatureMin));
    for(let i=1;i<8;i++){
      let p=compositionVertices;
      const present=[];
      for(let j=0;j<3;j++){
        const has=!!(i&(1<<j));
        if(has)present.push(j);
        p=clipPolygon(p,v=>has?v[j]-sol:sol-v[j]);
      }
      insert("solid-"+i,keyForIndices(present),p);
    }
    return out;
  }
  pairOrder.forEach(([i,j],edge)=>{
    const center=type.center,te=type.invariant,tb=type.binary[edge];
    const E=binaryPoint(type,edge),third=3-i-j;
    const peritectic=type.edges[edge]==="P",product=type.melt[i]>=type.melt[j]?j:i;
    const solidPair=keyForIndices([i,j].sort());
    const pair="L"+symbols[i]+symbols[j];
    const isOutlet=tb<te-1e-9;
    for(const v of [i,j]){
      const corner=compositionVertices[v],melt=type.melt[v],id=edge+"-"+v;
      const meltFrac=melt>te?clamp((melt-t)/(melt-te),0,1):0;
      const cut=1-type.solution*meltFrac;
      function addPrimary(p){
        insert(id+"-solid",symbols[v],clipPolygon(p,w=>w[v]-cut));
        insert(id+"-two","L"+symbols[v],clipPolygon(p,w=>cut-w[v]));
      }
      if(isOutlet){
        if(t>=te){
          if(t>melt+1e-9){
            insert(id+"-liq","L",[corner,E,center]);
          }else{
            const r=melt>te?V.lerp(corner,center,clamp((melt-t)/(melt-te),0,1)):corner;
            const q=melt>tb?V.lerp(corner,E,clamp((melt-t)/(melt-tb),0,1)):corner;
            addPrimary([corner,q,r]);
            insert(id+"-liq","L",[q,E,center,r]);
          }
        }else{
          const outProgress=te>tb?clamp((te-t)/(te-tb),0,1):1;
          const d=V.lerp(center,E,outProgress);
          const mid=V.lerp(center,d,.4+.6*outProgress);
          if(t<=melt+1e-9){
            const q=melt>tb?V.lerp(corner,E,clamp((melt-t)/(melt-tb),0,1)):corner;
            const cutSolid=1-type.solution;
            addPrimary([corner,q,d]);
            insert(id+"-liq","L",[q,E,d]);
            insert(id+"-triple",pair,[corner,mid,d]);
            insert(id+"-frozen-solid",symbols[v],clipPolygon([corner,center,mid],w=>w[v]-cutSolid));
            const frozenOut=clipPolygon([corner,center,mid],w=>cutSolid-w[v]);
            if(peritectic){
              const productLimit=E[product]-.085*outProgress;
              insert(id+"-product",symbols[product],clipPolygon(frozenOut,w=>w[product]-productLimit));
              insert(id+"-frozen",solidPair,clipPolygon(frozenOut,w=>productLimit-w[product]));
            }else insert(id+"-frozen",solidPair,frozenOut);
          }else{
            const s=te>melt?V.lerp(center,corner,clamp((te-t)/(te-melt),0,1)):center;
            const frozenB=[center,s,mid];
            if(peritectic){
              const productLimit=E[product]-.085*outProgress;
              insert(id+"-product",symbols[product],clipPolygon(frozenB,w=>w[product]-productLimit));
              insert(id+"-frozen",solidPair,clipPolygon(frozenB,w=>productLimit-w[product]));
            }else insert(id+"-frozen",solidPair,frozenB);
            insert(id+"-triple",pair,[s,mid,d]);
            const midL=V.lerp(s,corner,.45),midD=V.lerp(d,E,.45);
            insert(id+"-two","L"+symbols[v],[s,d,midD,midL]);
            insert(id+"-liq","L",[midL,midD,E,corner]);
          }
        }
        continue;
      }
      if(t>=tb){
        if(t>melt+1e-9){
          insert(id+"-liq","L",[corner,E,center]);
        }else{
          const r=melt>te?V.lerp(corner,center,clamp((melt-t)/(melt-te),0,1)):corner;
          const q=melt>tb?V.lerp(corner,E,clamp((melt-t)/(melt-tb),0,1)):corner;
          addPrimary([corner,q,r]);
          insert(id+"-liq","L",[q,E,center,r]);
        }
      }else if(t>=te){
        if(t>melt+1e-9){
          insert(id+"-liq","L",[corner,E,center]);
        }else{
          const r=melt>te?V.lerp(corner,center,clamp((melt-t)/(melt-te),0,1)):corner;
          const progress=tb>te?clamp((tb-t)/(tb-te),0,1):1,d=V.lerp(E,center,progress);
          addPrimary([corner,d,r]);
          const wedge=[corner,E,d],cutoff=d[third]*progress;
          insert(id+"-triple",pair,clipPolygon(wedge,w=>w[third]-cutoff));
          const frozen=clipPolygon(wedge,w=>cutoff-w[third]);
          if(peritectic){
            const productLimit=E[product]-.085*(1-progress);
            insert(id+"-product",symbols[product],clipPolygon(frozen,w=>w[product]-productLimit));
            insert(id+"-frozen",solidPair,clipPolygon(frozen,w=>productLimit-w[product]));
          }else insert(id+"-frozen",solidPair,frozen);
          insert(id+"-liq","L",[r,d,center]);
        }
      }else{
        if(t<=melt+1e-9){
          const cutSolid=1-type.solution;
          insert(id+"-solid",symbols[v],clipPolygon([corner,E,center],w=>w[v]-cutSolid));
          const frozen=clipPolygon([corner,E,center],w=>cutSolid-w[v]);
          if(peritectic){
            const productLimit=E[product];
            insert(id+"-product",symbols[product],clipPolygon(frozen,w=>w[product]-productLimit));
            insert(id+"-frozen",solidPair,clipPolygon(frozen,w=>productLimit-w[product]));
          }else insert(id+"-frozen",solidPair,frozen);
        }else{
          const u=tb>melt?V.lerp(E,corner,clamp((tb-t)/(tb-melt),0,1)):E;
          const s=te>melt?V.lerp(center,corner,clamp((te-t)/(te-melt),0,1)):center;
          const frozen=[u,E,center,s];
          if(peritectic){
            const productLimit=E[product];
            insert(id+"-product",symbols[product],clipPolygon(frozen,w=>w[product]-productLimit));
            insert(id+"-frozen",solidPair,clipPolygon(frozen,w=>productLimit-w[product]));
          }else insert(id+"-frozen",solidPair,frozen);
          const midU=V.lerp(u,corner,.45),midS=V.lerp(s,corner,.45);
          insert(id+"-two","L"+symbols[v],[u,s,midS,midU]);
          insert(id+"-liq","L",[midU,midS,corner]);
        }
      }
    }
  });
  return out;
}
function segmentInterval(p,a,b){
  const sign=Math.sign(signedArea(p));
  let low=0,high=1;
  for(let i=0;i<p.length;i++){
    const u=p[i],v=p[(i+1)%p.length],ex=v[0]-u[0],ey=v[1]-u[1];
    const f=q=>sign*(ex*(q[1]-u[1])-ey*(q[0]-u[0]));
    const fa=f(a),fb=f(b),slope=fb-fa;
    if(Math.abs(slope)<1e-11){if(fa< -1e-9)return null;continue;}
    const cross=-fa/slope;
    if(slope>0)low=Math.max(low,cross);else high=Math.min(high,cross);
    if(high-low<1e-8)return null;
  }
  return [clamp(low,0,1),clamp(high,0,1)];
}
function fmtComp(p){return p.map((v,i)=>symbols[i]+(Math.round(v*10000)/100)+"%").join(" · ");}
function temperatureSamples(type,count){
  const events=[type.invariant,...type.binary,...type.melt].filter(t=>t>temperatureMin&&t<temperatureMax);
  const regular=Array.from({length:count+1},(_,i)=>temperatureMin+(temperatureMax-temperatureMin)*i/count);
  return [...new Set([...regular,...events])].sort((a,b)=>a-b);
}
function worldLayer(m,type,regions,t,selected,only,offset,mode){
  for(const patch of regions){
    const {p,key}=patch;if(only&&key!==selected)continue;
    const is=key===selected,c=ternPalette[key];
    const points=p.map(v=>V.add(baryWorld(v,t),is?offset:[0,0,0]));
    if(mode==="floor")poly(m,points,c,is?.42:.21,is?1.8:.65);
    if(mode==="contour"&&is)poly(m,points,c,.085,1.2);
  }
}
function spaceDiagram(type,selected,only,offset,slice){
  const m=solidModel([0,0,.86],1.58);
  const bottom=compositionVertices.map(v=>baryWorld(v,temperatureMin)),top=compositionVertices.map(v=>baryWorld(v,temperatureMax));
  wire(m,{p:[...bottom,...top],e:prismEdges(3)},"#88aead",1.2);
  symbols.forEach((s,i)=>label(m,V.add(bottom[i],[0,0,-.11]),s));
  for(const t of [.25,.50,.75,1]){
    const r=compositionVertices.map(v=>baryWorld(v,t));
    edgesOfRing(3).forEach(([a,b])=>line(m,r[a],r[b],"#50807c",.85,[3,6]));
    label(m,V.add(r[0],[-.15,-.08,0]),t.toFixed(2),"#b1d8d0");
  }
  label(m,V.add(top[0],[-.12,0,.1]),"T");
  const ts=temperatureSamples(type,25);
  for(let i=0;i<ts.length-1;i++){
    const a=ts[i],b=ts[i+1],middle=(a+b)/2;
    const sheet=sectionRegions(type,middle), lower=sectionRegions(type,a+(b-a)*1e-4), upper=sectionRegions(type,b-(b-a)*1e-4);
    if(!slice&&i%7===0)worldLayer(m,type,sheet,middle,selected,only,offset,"contour");
    for(const cell of sheet){
      if((only||slice)&&cell.key!==selected)continue;
      const self=cell.key===selected, c=ternPalette[cell.key],d=self?offset:[0,0,0];
      const qa=lower.find(p=>p.id===cell.id);
      const qb=upper.find(p=>p.id===cell.id);
      if(!qa||!qb||qa.p.length!==qb.p.length)continue;
      for(const [j,k] of edgesOfRing(qa.p.length)){
        const p=[baryWorld(qa.p[j],a),baryWorld(qa.p[k],a),baryWorld(qb.p[k],b),baryWorld(qb.p[j],b)];
        poly(m,p.map(q=>V.add(q,d)),c,self?(slice?.06:.14):.046,0);
      }
    }
  }
  if(selected==="R"||!only){
    const inv=baryWorld(type.center,type.invariant),moved=selected==="R"?offset:[0,0,0],p=V.add(inv,moved);
    const hasPeritectic=type.edges.includes("P");
    if(hasPeritectic&&type.hot){
      const tiePoly=[type.hot[0],type.hot[1],type.center,type.hot[2]].map(pt=>V.add(baryWorld(pt,type.invariant),moved));
      poly(m,tiePoly,ternPalette.R,selected==="R"?.28:.14,selected==="R"?1.8:1.1);
    }
    atom(m,p,ternPalette.R,.046,"R");label(m,V.add(p,[0,0,.1]),hasPeritectic?"P":"E", "#ffb8d8");
    pairOrder.forEach((_,edge)=>{
      const start=baryWorld(binaryPoint(type,edge),type.binary[edge]);
      const end=inv,isOutlet=type.binary[edge]<type.invariant-1e-9;
      const fromPt=V.add(isOutlet?end:start,moved),toPt=V.add(isOutlet?start:end,moved);
      const col=type.edges[edge]==="P"?"#ff9cc8":"#c4c482";
      line(m,fromPt,toPt,col,isOutlet?1.85:1.45,[5,3]);
      arrow(m,fromPt,V.lerp(fromPt,toPt,.65),col,isOutlet?2.2:1.6);
      if(selected==="R"){
        const pair=pairOrder[edge].map(i=>symbols[i]).join("");
        const dir=hasPeritectic?(isOutlet?" 出线":" 入线"):"";
        label(m,V.add(V.add(start,moved),[0,0,.08]),type.edges[edge]+" "+pair+dir);
      }
    });
  }
  if(slice?.mode==="horizontal"){
    const pts=compositionVertices.map(v=>baryWorld(v,slice.t));
    poly(m,pts,ink.plane,.36,2.3);
    worldLayer(m,type,sectionRegions(type,slice.t),slice.t+.003,selected,only,[0,0,0],"floor");
  }
  if(slice?.mode==="vertical"){
    const [a,b]=slice.points;
    poly(m,[baryWorld(a,temperatureMin),baryWorld(b,temperatureMin),baryWorld(b,temperatureMax),baryWorld(a,temperatureMax)],ink.plane,.38,2.5);
    const placeEndpoint=(pt,tag)=>{
      const nearCorner=compositionVertices.some(v=>Math.hypot(pt[0]-v[0],pt[1]-v[1],pt[2]-v[2])<.18);
      const pos=nearCorner?V.add(baryWorld(V.lerp(pt,[1/3,1/3,1/3],.06),temperatureMin),[0,0,.11]):V.add(baryWorld(pt,temperatureMin),[0,0,-.13]);
      label(m,pos,tag);
    };
    placeEndpoint(a,"P₁");placeEndpoint(b,"P₂");
  }
  return m;
}
function plotSection(canvas,type,slice,selected,only){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
  if(w===0)return [];
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle="#f9fcfb";ctx.fillRect(0,0,w,h);
  const keys=new Set();
  function patch(points,key,stroke=true){
    if(only&&key!==selected)return;
    keys.add(key);const c=ternPalette[key];
    ctx.fillStyle=c;ctx.globalAlpha=selected===key?.85:.54;
    ctx.beginPath();ctx.moveTo(...points[0]);points.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.fill();
    ctx.globalAlpha=1;
    if(stroke){ctx.strokeStyle=selected===key?"#1c4f49":"#536e6e90";ctx.lineWidth=selected===key?1.7:.7;ctx.stroke();}
  }
  function text(t,x,y,align="center"){
    ctx.font="600 13px Microsoft YaHei, sans-serif";ctx.textAlign=align;ctx.fillStyle="#243d41";ctx.fillText(t,x,y);
  }
  function rule(a,b,c="#7e9994",width=1,dashes=[]){
    ctx.strokeStyle=c;ctx.lineWidth=width;ctx.setLineDash(dashes);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();ctx.setLineDash([]);
  }
  if(slice.mode==="horizontal"){
    const size=Math.min(w-90,(h-70)*2/Math.sqrt(3)),cx=w/2,base=h-35;
    const map=([a,b,c])=>[cx+(b-a)*size/2,base-c*size*Math.sqrt(3)/2];
    const regions=sectionRegions(type,slice.t);
    regions.forEach(({p,key})=>patch(p.map(map),key));
    for(const [i,j] of pairOrder)rule(map(compositionVertices[i]),map(compositionVertices[j]));
    [0,1,2].forEach(i=>{const [x,y]=map(compositionVertices[i]);text(symbols[i],x+(i===0?-13:i===1?13:0),y+(i===2?-8:16));});
    const labels=new Map();
    for(const {p,key} of regions){
      const area=Math.abs(signedArea(p));
      if(area>.011&&(!only||key===selected)&&area>(labels.get(key)?.area||0))labels.set(key,{p,area});
    }
    const pointDist=(px,py,pts)=>{
      let minD=Infinity;
      for(let i=0;i<pts.length;i++){
        const [x1,y1]=pts[i],[x2,y2]=pts[(i+1)%pts.length];
        const dx=x2-x1,dy=y2-y1,l2=dx*dx+dy*dy;
        const u=l2?clamp(((px-x1)*dx+(py-y1)*dy)/l2,0,1):0;
        minD=Math.min(minD,Math.hypot(px-(x1+u*dx),py-(y1+u*dy)));
      }
      return minD;
    };
    const polyCentroid=(pts)=>{
      let area2=0,sumX=0,sumY=0;
      for(let i=0;i<pts.length;i++){
        const [x0,y0]=pts[i],[x1,y1]=pts[(i+1)%pts.length],cross=x0*y1-x1*y0;
        area2+=cross;sumX+=(x0+x1)*cross;sumY+=(y0+y1)*cross;
      }
      return Math.abs(area2)>1e-12?[sumX/(3*area2),sumY/(3*area2)]:[pts.reduce((s,q)=>s+q[0],0)/pts.length,pts.reduce((s,q)=>s+q[1],0)/pts.length];
    };
    const outerEdgeNormal={AB:[0,1],BC:[Math.sqrt(3)/2,-.5],CA:[-Math.sqrt(3)/2,-.5]};
    for(const [key,{p}] of labels){
      const name=regionInfo(type,key).name,pts=p.map(map);
      let [x,y]=polyCentroid(pts),bestD=pointDist(x,y,pts);
      for(const v of pts){
        const mx=(x+v[0])/2,my=(y+v[1])/2,d=pointDist(mx,my,pts);
        if(d>bestD){bestD=d;x=mx;y=my;}
      }
      if(outerEdgeNormal[key]&&bestD<12){
        const edgeIdx=key==="AB"?2:key==="BC"?0:1;
        const edgePts=p.filter(pt=>pt[edgeIdx]<1e-6);
        if(edgePts.length>=2){
          const [ex,ey]=map(V.avg(edgePts)),[nx,ny]=outerEdgeNormal[key];
          const nearCorner=compositionVertices.some(v=>{const [vx,vy]=map(v);return Math.hypot(ex-vx,ey-vy)<28;});
          if(!nearCorner){
            const tx=ex+nx*(key==="AB"?0:10),ty=ey+ny*(key==="AB"?17:6)+(key==="AB"?0:3);
            rule([ex,ey],[ex+nx*6,ey+ny*6],"#5a7570",1);
            ctx.font="600 12px Microsoft YaHei, sans-serif";
            ctx.textAlign=key==="AB"?"center":key==="CA"?"right":"left";
            ctx.fillStyle="#243d41";ctx.fillText(name,tx,ty);
            continue;
          }
        }
      }
      ctx.font=bestD<13?"600 11px Microsoft YaHei, sans-serif":"600 13px Microsoft YaHei, sans-serif";
      ctx.textAlign="center";ctx.lineWidth=3;ctx.lineJoin="round";ctx.strokeStyle="#f9fcfb";
      ctx.strokeText(name,x,y+4);ctx.fillStyle="#243d41";ctx.fillText(name,x,y+4);
    }
    if(Math.abs(slice.t-type.invariant)<1e-8&&(!only||selected==="R")){
      const p=map(type.center);ctx.fillStyle=ternPalette.R;ctx.beginPath();ctx.arc(...p,5,0,Math.PI*2);ctx.fill();keys.add("R");
    }
  }else{
    const left=49,right=w-24,top=33,bottom=h-41;
    const map=(u,t)=>[left+u*(right-left),bottom-(t-temperatureMin)/(temperatureMax-temperatureMin)*(bottom-top)];
    const width=right-left,height=bottom-top;
    const binary=symbols.map((_,j)=>j).filter(j=>slice.points.some(point=>point[j]>1e-9));
    const sectionRows=[];
    function tint(color,alpha){
      const components=color.slice(1).match(/.{2}/g).map(c=>parseInt(c,16));
      return "rgb("+components.map((v,i)=>Math.round(v*alpha+[249,252,251][i]*(1-alpha))).join(",")+")";
    }
    for(let row=0;row<height;row++){
      const t=temperatureMax-(row+.5)/height*(temperatureMax-temperatureMin),ranges=[];
      for(const {p,key} of sectionRegions(type,t)){
        const range=segmentInterval(p,...slice.points);
        if(!range)continue;
        const phase=!type.solution&&key==="ABC"&&binary.length===2?keyForIndices(binary):key;
        if(!only||phase===selected)ranges.push({phase,lo:range[0],hi:range[1]});
      }
      const bands=[];
      ranges.sort((a,b)=>a.lo-b.lo);
      for(const range of ranges){
        const last=bands.at(-1);
        if(last?.phase===range.phase&&range.lo<=last.hi+1e-7)last.hi=Math.max(last.hi,range.hi);
        else bands.push(range);
      }
      for(const {phase,lo,hi} of bands){
        const a=Math.round(lo*width),b=Math.round(hi*width);
        if(b<=a)continue;
        keys.add(phase);
        ctx.fillStyle=tint(ternPalette[phase],selected===phase?.84:.54);
        ctx.fillRect(left+a,top+row,b-a,1);
      }
      sectionRows.push(bands);
    }
    const labels=[];
    for(const key of keys){
      const name=regionInfo(type,key).name;
      const minWidth=Math.max(50,name.length*7+12)/width;
      let best;
      for(let row=16;row<sectionRows.length-16;row+=3){
        for(const band of sectionRows[row]){
          if(band.phase!==key)continue;
          const mid=(band.lo+band.hi)/2;
          const close=(bands)=>bands.find(b=>b.phase===key&&b.lo<mid&&b.hi>mid);
          const above=close(sectionRows[row-12]),below=close(sectionRows[row+12]);
          if(!above||!below)continue;
          const common=Math.min(band.hi,above.hi,below.hi)-Math.max(band.lo,above.lo,below.lo);
          const x=left+mid*width,y=top+row;
          if(common<minWidth||labels.some(p=>Math.abs(p.x-x)<64&&Math.abs(p.y-y)<24))continue;
          const score=common*(1-.14*Math.abs(row/height-.5));
          if(!best||score>best.score)best={x,y,score};
        }
      }
      if(best)labels.push({...best,name});
    }
    for(const t of [.25,.5,.75,1]){
      const [x,y]=map(0,t);rule([x,y],[x+width,y],"#46685c88",1,[4,5]);text(t.toFixed(2),x-6,y+4,"right");
    }
    const a=map(0,temperatureMin),b=map(0,temperatureMax),c=map(1,temperatureMin);
    rule(a,b);rule(a,c);text("T",a[0]-20,15);text("P₁",a[0],bottom+19);text("P₂",c[0],bottom+19);
    text("沿 P₁—P₂ 的成分比例",left+width/2,bottom+24);
    if(binary.length===3){
      const [x,y]=map(0,type.invariant);
      rule([x,y],[right,y],"#bc4778a0",1.3,[6,4]);
      ctx.textAlign="left";ctx.fillStyle="#bc4778";
      ctx.font="600 11px Microsoft YaHei, sans-serif";ctx.fillText("T",right+3,y+3);
      ctx.font="600 8px Microsoft YaHei, sans-serif";ctx.fillText(type.edges.includes("P")?"P":"E",right+10,y+5);
    }
    for(const {x,y,name} of labels)text(name,x,y);
  }
  if(only&&keys.size===0)text("所选相区与此截面无交集",w/2,16);
  return [...keys];
}
function initTernary(standalone=false){
  let typeKey="imm",type=ternaryTypes[typeKey],selected="LA",mode="horizontal",slice=null,offset=[0,0,0];
  $("controls").innerHTML=`<h2>相图与截面</h2>
    <label class="field">相图类型<select id="tern-type">${options(Object.entries(ternaryTypes).map(([k,v])=>[k,v.name]))}</select></label>
    <div id="tern-spatial-controls"><details id="tern-regions" open><summary>相区选择</summary><div id="tern-palette" class="region-grid"></div></details>
    <label class="check"><input type="checkbox" id="tern-only">仅显示选中相区</label>
    <label class="check"><input type="checkbox" id="tern-drag">拖动选中相区</label>
    <button id="tern-home" hidden>相区归位</button>
    <fieldset><legend>截面方向</legend><div class="row" id="tern-mode">${buttons([["horizontal","水平 · 等温"],["vertical","垂直 · 变温"]])}</div></fieldset>
    <form id="tern-form" novalidate>
      <div id="tern-horizontal"><label class="field">归一化温度 T
        <input id="tern-t" type="number" min="${temperatureMin}" max="${temperatureMax}" step="0.01" value="0.55"></label></div>
      <div id="tern-vertical" hidden>${[[100,0,0],[0,100,0]].map((p,i)=>`<fieldset><legend>成分点 P${i+1}</legend><div class="parts">
        ${p.map((v,j)=>`<label>${symbols[j]} %<input id="tern-${i}-${j}" aria-label="P${i+1} ${symbols[j]} %" type="number" min="0" max="100" step="any" value="${v}"></label>`).join("")}</div></fieldset>`).join("")}</div>
      <div class="row"><button type="submit" class="primary">显示截面</button><button type="button" id="tern-clear">清除截面</button><button type="button" id="tern-view-slice" hidden>查看二维截面</button></div>
    </form><p class="message" id="tern-status" role="status"></p></div>`;
  const projection=initTernaryProjection(()=>ternaryTypes[$("tern-type").value],()=>typeKey);
  function regionKeys(){
    return ["L","LA","LB","LC","LAB","LBC","LCA",...(type.solution?["A","B","C"]:[]),"AB","BC","CA","ABC","R"];
  }
  function regionButtons(){
    $("tern-palette").innerHTML=regionKeys().map(key=>{
      const info=regionInfo(type,key),label=key==="R"?"不变反应":info.name;
      return `<button type="button" data-value="${key}" aria-pressed="false"><i class="swatch" style="background:${ternPalette[key]}"></i>${label}</button>`;
    }).join("");
  }
  function readComp(i){
    const fields=symbols.map((s,j)=>$("tern-"+i+"-"+j));
    if(fields.some(f=>f.value===""))throw Error(`P${i+1} 的三个组元都需要填写。`);
    const values=fields.map(f=>Number(f.value));
    if(values.some(v=>!Number.isFinite(v)||v<0||v>100))throw Error(`P${i+1} 的各组元须在 0–100% 之间。`);
    const sum=values.reduce((a,b)=>a+b,0);
    if(Math.abs(sum-100)>1e-6)throw Error(`P${i+1} 三个组元合计须为 100%，当前为 ${Number(sum.toFixed(6))}%。`);
    return values.map(v=>v/sum);
  }
  function render(){
    const only=$("tern-only").checked,drag=$("tern-drag");
    drag.disabled=!!slice;
    if(slice)drag.checked=false;
    $("tern-home").hidden=!offset.some(Boolean);
    $("tern-clear").disabled=!slice;
    $("slice-wrap").hidden=!slice;
    $("tern-view-slice").hidden=!slice;
    $("workspace").classList.toggle("has-slice",!!slice);
    choose($("tern-palette"),selected);choose($("tern-mode"),mode);
    $("tern-horizontal").hidden=mode!=="horizontal";$("tern-vertical").hidden=mode!=="vertical";
    setModel(spaceDiagram(type,selected,only,offset,slice),projection.isOpen()?"液相面水平投影":"温度—成分空间");
    const keys=slice?plotSection($("slice"),type,slice,selected,only):[];
    if(slice)$("slice-name").textContent=slice.mode==="horizontal"?"等温截面 · T = "+slice.t.toFixed(2):"垂直截面 · P₁ 至 P₂";
    legend((slice?keys:only?[selected]:regionKeys().filter(k=>k!=="L")).map(key=>[key==="R"?"不变反应":regionInfo(type,key).name,ternPalette[key]]));
    const info=regionInfo(type,selected),hasP=type.edges.includes("P");
    const edges=pairOrder.map(([i,j],k)=>{
      const kind=type.edges[k]==="E"?"共晶":"包晶";
      const flow=hasP?(type.binary[k]<type.invariant-1e-9?"出线（流出 P）":"入线（汇入 P）"):"";
      return symbols[i]+symbols[j]+" "+kind+flow;
    }).join(" · ");
    const rows=[["相区",info.kind],["二元边界",edges],["不变反应",type.reaction],["示意温度",type.invariant.toFixed(2)]];
    if(slice?.mode==="vertical")rows.push(["P₁",fmtComp(slice.points[0])],["P₂",fmtComp(slice.points[1])]);
    drawReadout(info.name,rows,info.hint+" 相界采用分段线性教学几何，包晶拓扑为简化示意。温度和成分仅用于读图练习。");
  }
  function select(v){selected=v;offset=[0,0,0];render();}
  function clear(updateMessage=true){
    slice=null;
    if(updateMessage)status($("tern-status"),"");
    render();
  }
  bindButtons($("tern-palette"),select);
  bindButtons($("tern-mode"),v=>{if(v!==mode){mode=v;clear();}});
  $("tern-type").onchange=e=>{
    const next=ternaryTypes[e.target.value];
    if(!next.projectionOnly){
      typeKey=e.target.value;type=next;selected="LA";offset=[0,0,0];regionButtons();clear();
    }
    projection.typeChanged();
  };
  $("tern-only").onchange=render;
  $("tern-drag").onchange=()=>{
    $("gestures").textContent=$("tern-drag").checked?"拖动画布移动选中相区 · 取消勾选后可拖动旋转":"拖动旋转 · 滚轮或双指缩放 · 方向键旋转";
  };
  $("tern-home").onclick=()=>{offset=[0,0,0];render();};
  $("tern-clear").onclick=()=>clear();
  $("tern-view-slice").onclick=()=>$("slice-wrap").scrollIntoView({block:"nearest"});
  $("tern-form").onsubmit=e=>{
    e.preventDefault();
    try{
      if(mode==="horizontal"){
        const input=$("tern-t"),t=Number(input.value);
        if(!input.value||!Number.isFinite(t)||t<temperatureMin||t>temperatureMax)throw Error("温度 T 须在 0.04–1.02 之间。");
        slice={mode,t};
      }else{
        const points=[readComp(0),readComp(1)];
        if(V.length(V.sub(...points))<1e-8)throw Error("P1 和 P2 须为两个不同的成分点。");
        slice={mode,points};
      }
      offset=[0,0,0];render();$("tern-drag").onchange();
      status($("tern-status"),"已显示空间切面和二维截面。");
    }catch(error){status($("tern-status"),error.message,true);}
  };
  camera.hit(select);
  camera.drag((dx,dy)=>{
    if(!$("tern-drag").checked)return false;
    offset[0]=clamp(offset[0]+dx*.006,-.9,.9);
    offset[2]=clamp(offset[2]-dy*.006,-.7,.7);
    render();return true;
  });
  const observer=new ResizeObserver(()=>{
    if(slice)plotSection($("slice"),type,slice,selected,$("tern-only").checked);
  });
  observer.observe($("slice"));
  regionButtons();render();
  if(standalone||new URLSearchParams(location.search).get("view")==="projection")projection.open();
  if(standalone){
    const toggle=$("tern-projection-toggle");
    toggle.removeAttribute("aria-pressed");
    toggle.textContent="返回三元相图";
    toggle.onclick=()=>{location.hash="ternary";};
  }
  return ()=>{
    projection.dispose();observer.disconnect();camera.drag(null);$("workspace").classList.remove("has-slice");
    $("gestures").textContent="拖动旋转 · 滚轮或双指缩放 · 方向键旋转";
  };
}


