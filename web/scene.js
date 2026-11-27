"use strict";
const V = {
  add:(a,b)=>a.map((v,i)=>v+b[i]), sub:(a,b)=>a.map((v,i)=>v-b[i]),
  mul:(a,s)=>a.map(v=>v*s), dot:(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0),
  cross:([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d],
  length:a=>Math.hypot(...a),
  unit(a){return V.mul(a,1/(V.length(a)||1))},
  lerp:(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),
  avg(points){return V.mul(points.reduce(V.add,[0,0,0]),1/points.length)}
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ink={edge:"#88aead",dim:"#486e70",plane:"#53bcf5",vector:"#ffac66",line:"#ff79ad",mint:"#6ce0bb"};
const edgesOfRing=(n)=>Array.from({length:n},(_,i)=>[i,(i+1)%n]);
function prismEdges(n){
  const ring=edgesOfRing(n);
  return [...ring,...ring.map(e=>e.map(i=>i+n)),...ring.map(([i])=>[i,i+n])];
}
const cube = {
  p:[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]],
  e:prismEdges(4), center:[.5,.5,.5]
};
const hexHeight=Math.sqrt(8/3);
function hexCell(h=hexHeight){
  const ring=Array.from({length:6},(_,i)=>[Math.cos(i*Math.PI/3),Math.sin(i*Math.PI/3),0]);
  return {p:[...ring,...ring.map(([x,y])=>[x,y,h])],e:prismEdges(6),center:[0,0,h/2]};
}
function solidModel(center=[0,0,0],radius=1.25){
  return {center,radius,items:[]};
}
function line(m,a,b,c=ink.edge,w=1.35,dash=[]){m.items.push({kind:"line",p:[a,b],c,w,dash});}
function poly(m,p,c,fill=.24,w=1.2){if(p.length>=3)m.items.push({kind:"poly",p,c,fill,w});}
function atom(m,p,c,r=.085,key){m.items.push({kind:"atom",p:[p],c,r,key});}
function label(m,p,text,c="#e8fffa"){m.items.push({kind:"label",p:[p],text,c});}
function arrow(m,a,b,c=ink.vector,w=3){m.items.push({kind:"arrow",p:[a,b],c,w});}
function wire(m,geom,c=ink.edge,w=1.25){geom.e.forEach(([a,b])=>line(m,geom.p[a],geom.p[b],c,w));}
function pathLine(m,ps,c,w=3){for(let i=1;i<ps.length;i++)line(m,ps[i-1],ps[i],c,w);}
function planeCut(cell,normal,level){
  const hits=[];
  const push=p=>{if(!hits.some(q=>V.length(V.sub(p,q))<1e-8))hits.push(p)};
  for(const [a,b] of cell.e){
    const p=cell.p[a],q=cell.p[b],x=V.dot(normal,p)-level,y=V.dot(normal,q)-level;
    if(Math.abs(x)<1e-8)push(p);
    if(Math.abs(y)<1e-8)push(q);
    if(x*y < -1e-16)push(V.lerp(p,q,x/(x-y)));
  }
  if(hits.length<3)return hits;
  const mid=V.avg(hits),u=V.unit(V.sub(hits[0],mid)),v=V.unit(V.cross(normal,u));
  return hits.sort((a,b)=>{
    const angle=p=>Math.atan2(V.dot(V.sub(p,mid),v),V.dot(V.sub(p,mid),u));
    return angle(a)-angle(b);
  });
}
function displayIndex(values,plane=false){
  return (plane?"(":"[")+values.map(v=>v<0?String(-v).split("").map(a=>a+"\u0305").join(""):v).join(" ")+(plane?")":"]");
}
function sceneRenderer(canvas,getModel){
  const context=canvas.getContext("2d"), fingers=new Map(), starts=new Map();
  let az=-.65,el=.46,zoom=1,select=null,drag=null,picks=[], moved=false;
  let frame=0;
  function paint(){
    frame=0;
    const model=getModel();
    if(!model || canvas.clientWidth===0)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    context.setTransform(dpr,0,0,dpr,0,0);
    const bg=context.createRadialGradient(w*.51,h*.43,0,w*.51,h*.43,Math.max(w,h)*.67);
    bg.addColorStop(0,"#1f4547");bg.addColorStop(1,"#10272b");
    context.fillStyle=bg;context.fillRect(0,0,w,h);
    context.fillStyle="#a8d5ce22";
    for(let x=14;x<w;x+=22)for(let y=14;y<h;y+=22)context.fillRect(x,y,1,1);
    const scale=Math.min(w,h)*.415*zoom/model.radius;
    const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
    function project(p){
      const [x,y,z]=V.sub(p,model.center),u=ca*x-sa*y,v=sa*x+ca*y;
      return [w*.5+scale*u,h*.51-scale*(ce*z-se*v),ce*v+se*z];
    }
    const queue=model.items.map(o=>{
      const p=o.p.map(project);
      const depth=p.reduce((s,q)=>s+q[2],0)/p.length;
      return {...o,p,depth:depth+(o.kind==="label"?100:0)};
    }).sort((a,b)=>a.depth-b.depth);
    function trace(p,close=false){
      context.beginPath();context.moveTo(p[0][0],p[0][1]);
      for(const [x,y] of p.slice(1))context.lineTo(x,y);
      if(close)context.closePath();
    }
    picks=[];
    for(const item of queue){
      const {p,c,w:width,kind}=item;
      const [x,y]=p[0];
      context.lineCap="round";context.lineJoin="round";context.strokeStyle=c;context.fillStyle=c;
      context.lineWidth=width||1;context.setLineDash(item.dash||[]);
      if(kind==="atom"){
        const r=Math.max(2,item.r*scale);
        const g=context.createRadialGradient(x-r*.32,y-r*.38,r*.06,x,y,r);
        g.addColorStop(0,"#edffff");g.addColorStop(.42,c);g.addColorStop(1,"#18393e");
        context.fillStyle=g;context.beginPath();context.arc(x,y,r,0,2*Math.PI);context.fill();
        context.strokeStyle=c;context.globalAlpha=.7;context.stroke();context.globalAlpha=1;
        if(item.key!==undefined)picks.push({x,y,r,key:item.key});
      }else if(kind==="label"){
        context.font="600 14px Microsoft YaHei, sans-serif";context.textAlign="center";context.textBaseline="middle";
        context.lineWidth=3;context.strokeStyle="#102a2e";context.strokeText(item.text,x,y);context.fillText(item.text,x,y);
      }else{
        trace(p,kind==="poly");
        if(kind==="poly"){context.globalAlpha=item.fill;context.fill();context.globalAlpha=1}
        if(kind!=="poly"||width>0)context.stroke();
        if(kind==="arrow"){
          const [bx,by]=p[1],a=Math.atan2(by-y,bx-x);
          if(Math.hypot(bx-x,by-y)>8){
            trace([[bx,by],[bx-13*Math.cos(a-.42),by-13*Math.sin(a-.42)],[bx-13*Math.cos(a+.42),by-13*Math.sin(a+.42)]],true);context.fill();
          }
        }
      }
    }
    const origin=[w-48,h-43],axis=["x","y","z"],colors=["#ffa575","#94dfba","#79c8f4"];
    const base=project(model.center);
    for(let i=0;i<3;i++){
      const dir=[0,0,0];dir[i]=1;
      const dest=project(V.add(model.center,dir));
      const end=[origin[0]+(dest[0]-base[0])*25/scale,origin[1]+(dest[1]-base[1])*25/scale];
      context.setLineDash([]);context.strokeStyle=colors[i];context.lineWidth=1.6;trace([origin,end]);context.stroke();
      context.font="12px sans-serif";context.fillStyle=colors[i];context.textAlign="center";context.fillText(axis[i],end[0]+5,end[1]-3);
    }
  }
  function request(){if(!frame)frame=requestAnimationFrame(paint);}
  function scaleBy(f){zoom=clamp(zoom*f,.45,3.6);request();}
  function reset(a=-.65,e=.46){az=a;el=e;zoom=1;request();}
  canvas.addEventListener("pointerdown",e=>{
    if(fingers.size===0)moved=false;
    fingers.set(e.pointerId,[e.clientX,e.clientY]);starts.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove",e=>{
    if(!fingers.has(e.pointerId))return;
    const from=fingers.get(e.pointerId),to=[e.clientX,e.clientY];
    const other=[...fingers].find(([id])=>id!==e.pointerId)?.[1];
    if(other){
      const ratio=V.length(V.sub(to,other))/Math.max(5,V.length(V.sub(from,other)));
      scaleBy(ratio);moved=true;
    }else{
      const start=starts.get(e.pointerId)||from;
      if(!moved&&Math.hypot(to[0]-start[0],to[1]-start[1])<=5)return;
      const [dx,dy]=V.sub(to,moved?from:start);
      if(dx||dy){if(!drag?.(dx,dy)){az+=dx*.009;el=clamp(el+dy*.009,-1.56,1.56);}moved=true;}
    }
    fingers.set(e.pointerId,to);request();
  });
  canvas.addEventListener("pointerup",e=>{
    fingers.delete(e.pointerId);starts.delete(e.pointerId);
    if(!moved&&select){
      const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
      const hit=picks.slice().reverse().find(p=>Math.hypot(x-p.x,y-p.y)<=Math.max(7,p.r));
      if(hit)select(hit.key);
    }
  });
  canvas.addEventListener("pointercancel",e=>{fingers.delete(e.pointerId);starts.delete(e.pointerId);});
  canvas.addEventListener("wheel",e=>{e.preventDefault();scaleBy(Math.exp(-e.deltaY*.001));},{passive:false});
  canvas.addEventListener("keydown",e=>{
    const moves={ArrowLeft:[-.13,0],ArrowRight:[.13,0],ArrowUp:[0,-.13],ArrowDown:[0,.13]};
    if(moves[e.key]){
      const [a,b]=moves[e.key];az+=a;el=clamp(el+b,-1.56,1.56);request();
    }else if(["+","=","-","Home"].includes(e.key)){
      if(e.key==="Home")reset();else scaleBy(e.key==="-"?.86:1.16);
    }else return;
    e.preventDefault();
  });
  new ResizeObserver(request).observe(canvas);
  return {request,reset,scaleBy,hit(fn){select=fn;},drag(fn){drag=fn;},save(){
    paint();
    const image=canvas.toDataURL("image/png");
    const filename="材料化学工具箱-"+document.querySelector("h1").textContent+".png";
    if(typeof window.MaterialsAndroid?.savePngNamed==="function"){
      window.MaterialsAndroid.savePngNamed(image,filename);
      return;
    }
    if(typeof window.MaterialsAndroid?.savePng==="function"){
      window.MaterialsAndroid.savePng(image);
      return;
    }
    const link=document.createElement("a");
    link.href=image;
    link.download=filename;
    link.click();
  }};
}

