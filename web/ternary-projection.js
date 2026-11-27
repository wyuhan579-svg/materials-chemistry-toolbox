"use strict";

const projectionEps = 1e-8;
const projectionMix = (a,b,f) => a.map((v,i)=>v+(b[i]-v)*f);
const projectionSame = (a,b) => a.every((v,i)=>Math.abs(v-b[i])<projectionEps);
const projectionCross = (a,b) => a[0]*b[1]-a[1]*b[0];
const projectionSub = (a,b) => a.map((v,i)=>v-b[i]);
const solutionVertices = concentration => compositionVertices.map((_,i)=>symbols.map((_,j)=>i===j?1-2*concentration:concentration));
const courseProjectionModels=new Map();
const courseZoneColors={eutectic:"#0f604d",peritectic:"#862148",both:"#483576",residual:"#98500a",single:"#267345",double:"#59377c"};
const courseBranchColors=["#8f3156","#087367","#285b9b"];
const courseOutletColors=["#59377c","#146952"];
const courseOverlapStroke="#28163f";

function projectionWeights(x,[a,b,c]) {
  const u=projectionSub(b,a),v=projectionSub(c,a),w=projectionSub(x,a);
  const d=projectionCross(u,v);
  if(Math.abs(d)<projectionEps)return null;
  const s=projectionCross(w,v)/d,t=projectionCross(u,w)/d;
  return [1-s-t,s,t];
}

function projectionInside(x,triangle) {
  return projectionWeights(x,triangle)?.every(v=>v>=-projectionEps) ?? false;
}

function projectionRay(origin,through,a,b) {
  const ray=projectionSub(through,origin),line=projectionSub(b,a),shift=projectionSub(a,origin);
  const d=projectionCross(ray,line);
  if(Math.abs(d)<projectionEps)return null;
  const factor=projectionCross(shift,line)/d,along=projectionCross(shift,ray)/d;
  return {factor,along,point:projectionMix(a,b,Math.min(1,Math.max(0,along)))};
}

function projectionParameter(x,a,b) {
  const axis=b.reduce((best,v,i)=>Math.abs(v-a[i])>Math.abs(b[best]-a[best])?i:best,0);
  const t=(x[axis]-a[axis])/(b[axis]-a[axis]);
  return t>=-projectionEps&&t<=1+projectionEps&&projectionSame(x,projectionMix(a,b,t))?t:null;
}

function projectionModel(type,traverse) {
  const [a,b,c]=compositionVertices;
  const node=(name,point,t)=>({name,point,t});
  const edge=(from,to,pair,consumes=null)=>({from,to,pair,consumes});
  const field=(phase,...points)=>({phase,points});
  if(!traverse&&type===ternaryTypes.p3){
    if(courseProjectionModels.has(type))return courseProjectionModels.get(type);
    const A=node("A",a,1),B=node("B",b,.96),C=node("C",c,.25);
    const ab=node("e₁",[.56,.44,0],.70),ac=node("p₁",[.33,0,.67],.34),bc=node("p₂",[0,.39,.61],.32);
    const P=node("P",[.15,.34,.51],.48);
    const solids=[[.73,.10,.17],[.10,.75,.15],[.25,.345,.405]];
    const lines=[edge(ab,P,[0,1]),edge(P,ac,[0,2],0),edge(P,bc,[1,2],1)];
    const binarySolids=[[[.87,.13,0],[.12,.88,0]],[[.82,0,.18],[.47,0,.53]],[[0,.80,.20],[0,.48,.52]]];
    const model={course:true,ternaryPeritectic:true,phases:["α","β","γ"],solids,hot:solids,cold:solutionVertices(.068),
      fields:[field(0,A,ab,P,ac),field(1,B,bc,P,ab),field(2,C,ac,P,bc)],
      lines,corners:[A,B,C],nodes:[ab,ac,bc,P],invariant:P,reaction:type.reaction};
    lines.forEach((line,i)=>{
      const atP=line.pair.map(phase=>solids[phase]);
      line.solidEndpoints=line.from===P?[atP,binarySolids[i]]:[binarySolids[i],atP];
    });
    courseProjectionModels.set(type,model);
    return model;
  }
  const twoInlets=type===ternaryTypes.ppeIn,peritecticOutlet=type===ternaryTypes.ppe;
  if(!traverse&&(twoInlets||peritecticOutlet||type===ternaryTypes.eep)){
    if(courseProjectionModels.has(type))return courseProjectionModels.get(type);
    const A=node("A",a,1),B=node("B",b,twoInlets?.94:peritecticOutlet?.24:.57),C=node("C",c,.90);
    const ab=node("p₁",twoInlets?[.26,.74,0]:[.338,.662,0],.76);
    const ac=node(twoInlets?"p₂":"e₁",twoInlets?[.24,0,.76]:[.505,0,.495],.65);
    const bc=node(twoInlets?"e":peritecticOutlet?"p₂":"e₂",
      twoInlets?[0,.49,.51]:peritecticOutlet?[0,.675,.325]:[0,.739,.261],.31);
    const P=node("P",twoInlets?[.19,.48,.33]:[.185,.58,.235],.48);
    const solids=twoInlets?[[.70,.14,.16],[.31,.56,.13],[.37,.24,.39]]:
      [[.70,.17,.13],[.395,.455,.15],[.21,.13,.66]];
    const out=edge(P,bc,[1,2],peritecticOutlet?2:null);
    const lines=[edge(ab,P,[0,1],0),edge(ac,P,[0,2],twoInlets?0:null),out];
    const binarySolids=twoInlets?[[[.79,.21,0],[.38,.62,0]],[[.79,0,.21],[.46,0,.54]],[[0,.88,.12],[0,.26,.74]]]:
      [[[.83,.17,0],[.53,.47,0]],[[.90,0,.10],[.26,0,.74]],
        peritecticOutlet?[[0,.60,.40],[0,.13,.87]]:[[0,.89,.11],[0,.28,.72]]];
    lines.forEach((line,i)=>{
      const atP=line.pair.map(phase=>solids[phase]);
      line.solidEndpoints=line===out?[atP,binarySolids[i]]:[binarySolids[i],atP];
    });
    const model={course:true,phases:["α","β","γ"],solids,
      hot:solids,cold:solutionVertices(.068),
      fields:[field(0,A,ab,P,ac),field(1,B,bc,P,ab),field(2,C,ac,P,bc)],
      lines,corners:[A,B,C],
      nodes:[ab,ac,bc,P],invariant:P,reaction:type.reaction};
    courseProjectionModels.set(type,model);
    return model;
  }
  if(traverse){
    const A=node("A",a,1.02),B=node("B",b,.98),C=node("C",c,.91);
    const p0=node("p₁",[.30,.70,0],.76),e0=node("e₁",[.14,.86,0],.60);
    const e1=node("e₂",[0,.45,.55],.56),e2=node("e₃",[.63,0,.37],.69);
    const P=node("P",[.42,.22,.36],.48),E=node("E",[.24,.34,.42],.32);
    return {traverse,phases:["α","β","γ","δ"],solids:[a,b,c,[.58,.42,0]],
      fields:[field(0,A,p0,P,e2),field(1,B,e1,E,e0),field(2,C,e2,P,E,e1),field(3,p0,e0,E,P)],
      lines:[edge(p0,P,[0,3],0),edge(e2,P,[0,2]),edge(P,E,[3,2]),edge(e0,E,[3,1]),edge(e1,E,[1,2])],
      nodes:[p0,e0,e1,e2,P,E],invariant:E,peritectic:P,reaction:"L → δ + β + γ"};
  }
  const corners=compositionVertices.map((p,i)=>node(symbols[i],p,type.melt[i]));
  const center=node(type.edges.includes("P")?"P":"E",type.center,type.invariant);
  const ends=pairOrder.map((_,i)=>node(type.edges[i].toLowerCase()+(i+1),binaryPoint(type,i),type.binary[i]));
  return {traverse,phases:type.solid,solids:compositionVertices,solution:type.solution,
    hot:type.solution?solutionVertices(type.solution):null,cold:type.solution?solutionVertices(.68*type.solution):null,
    fields:corners.map((p,i)=>field(i,p,ends[i],center,ends[(i+2)%3])),
    lines:ends.map((p,i)=>edge(p,center,pairOrder[i],type.edges[i]==="P"?0:null)),
    nodes:[...ends,center],invariant:center,reaction:type.reaction};
}

function projectionFieldContains(field,point) {
  return field.points.slice(1,-1).some((p,i)=>
    projectionInside(point,[field.points[0].point,p.point,field.points[i+2].point]));
}

function projectionTrace(model,bulk) {
  if(model.course)return projectionCourseTrace(model,bulk);
  const {phases,solids,fields,lines,invariant,peritectic,solution,traverse}=model;
  const steps=[];
  const label=ids=>ids.map(i=>phases[i]).join(" + ");
  const add=(title,reaction,note,point,next=point,area="")=>steps.push({title,reaction,note,point,next,area});
  const inside=(point,ids)=>projectionInside(point,ids.map(i=>solids[i]));
  const complete=(ids,point,note="剩余液相耗尽。")=>add("凝固结束",label(ids),note,point);
  const limit=(point,note)=>add("到达示意图边界","",note,point);
  const binary=bulk.some(amount=>amount<projectionEps);

  function coolSolid(phase,point) {
    complete([phase],point,"进入模型的单相固溶体区。");
    const coldLimit=.68*solution;
    const precipitates=bulk.flatMap((amount,i)=>i!==phase&&amount>coldLimit+projectionEps?[i]:[]);
    if(!precipitates.length)return;
    const matrix=phases[phase],products=precipitates.map(i=>phases[i]+"Ⅱ").join(" + ");
    add(precipitates.length===1?"固态单析":"固态双析",matrix+" → "+matrix+" + "+products,
      precipitates.length===1?"冷却越过固溶度线，从同一个固溶体析出一种其他固溶体。":
      "所选成分落入示意的低温三固相区。母固溶体析出两种其他固溶体，起析温度可以不同。",point);
    steps.at(-1).area=precipitates.length===1?"single":"cold";
  }

  function finish(location,hasAlpha) {
    if(traverse&&projectionSame(location,peritectic.point)){
      if(hasAlpha)add("四相包共晶","L + α → δ + γ","P 点处原初晶 α 与液相参与反应。",location);
      if(inside(bulk,[3,1,2])){
        add("包晶后剩余液相","L 与 δ、γ 共存","残液沿 δ + γ 的共晶线继续向 E 点移动。",location);
        follow(lines.find(line=>line.from===peritectic),location);
      }else if(inside(bulk,[0,3,2])){
        complete([0,3,2],location,"总成分落在 α、δ、γ 固相三角形内，液相在 P 点耗尽。");
      }else limit(location,"这个成分的后续路线需要更完整的固液平衡数据。");
    }else if(traverse||invariant.name==="E"){
      if(traverse&&!inside(bulk,[3,1,2])){
        limit(location,"总成分不在 E 点的三个终凝固相所围成的三角形内，此教学近似无法继续判读。");
        return;
      }
      add("三元共晶",model.reaction,"E 点发生四相不变反应。",location,location,"reaction");
      complete(traverse?[3,1,2]:[0,1,2],location);
    }else{
      if(hasAlpha)add("四相包共晶",model.reaction,"到达 P 点，液相与 α 参与四相不变反应。",location);
      limit(location,"原有包共晶模型画到 P 点。低温残液路线可在「包晶后接共晶示例」中查看。");
    }
  }

  function follow(line,point,primary=null) {
    const {from,to,pair,consumes}=line;
    const onBinary=binary&&projectionSame(point,from.point);
    if(consumes===null){
      const reaction="L → "+label(pair);
      if(onBinary){
        add("二元共晶",reaction,"所选成分在二元边上，剩余液相在二元共晶点耗尽。",point);
        complete(pair,point);
      }else{
        if(!projectionSame(point,to.point))add("沿两相共晶线",reaction,"两种固相同时析晶，残液成分沿共晶线向低温端移动。",point,to.point);
        finish(to.point,pair.includes(0)||primary===0);
      }
      return;
    }
    const product=pair.find(i=>i!==consumes);
    const reaction="L + "+phases[consumes]+" → "+phases[product];
    if(primary!==null&&primary!==consumes){
      limit(point,"液相从包晶产物一侧抵达界线。此处需要共存相端点才能判定后续路径。");
      return;
    }
    if(!traverse){
      if(primary===consumes)add("包晶转变",reaction,"原初晶被液相消耗并生成包晶相。",point,onBinary?point:to.point);
      if(onBinary)limit(point,"二元边的后续过程需要包晶温度下的固相端点和固相线。");
      else finish(to.point,primary===consumes);
      return;
    }
    if(onBinary){
      add("二元包晶",reaction,"反应沿二元边进行。",point);
      if(bulk[1]<solids[product][1]-projectionEps)complete([consumes,product],point,"此成分的液相先耗尽，部分原初晶保留。");
      else if(projectionSame(bulk,solids[product]))complete([product],point,"液相与原初晶同时耗尽。");
      else grow(product,point,line);
      return;
    }
    const exhausted=projectionRay(solids[product],bulk,from.point,to.point);
    const start=projectionParameter(point,from.point,to.point);
    if(exhausted&&start!==null&&exhausted.factor>=1-projectionEps&&
        exhausted.along>=start-projectionEps&&exhausted.along<1-projectionEps){
      add("沿包晶线转变",reaction,"随着包晶反应进行，初生 "+phases[consumes]+" 被消耗。在离线点，原初晶耗尽而液相仍存在。",point,exhausted.point);
      grow(product,exhausted.point,line);
    }else{
      if(!projectionSame(point,to.point))add("沿包晶线转变",reaction,"原初晶尚存在，液相沿包晶线向 P 点移动。",point,to.point);
      finish(to.point,true);
    }
  }

  function grow(phase,point,avoid=null) {
    const origin=solids[phase],name=phases[phase];
    const next=lines.filter(line=>line!==avoid&&line.pair.includes(phase))
      .map(line=>({line,hit:projectionRay(origin,point,line.from.point,line.to.point)}))
      .filter(({hit})=>hit&&hit.factor>=1-projectionEps&&hit.along>=-projectionEps&&hit.along<=1+projectionEps)
      .sort((a,b)=>a.hit.factor-b.hit.factor)[0];
    if(!avoid&&solution&&bulk.every((amount,i)=>i===phase||amount<=solution+projectionEps)){
      add("匀晶 · 初晶析出","L → "+name,"先生成 "+name+" 固溶体。选点位于端部固溶体区。",point,point,"field-"+phase);
      coolSolid(phase,point);
    }else if(next){
      const title=avoid?"包晶后继续匀晶":"匀晶 · 初晶析出";
      const note=avoid?"原初晶已耗尽。剩余液相进入 "+name+" 初晶区并继续析出 "+name+"。":
        "合金从 "+name+" 初晶区开始冷却。蓝色路径表示剩余液相的成分变化。";
      add(title,"L → "+name,note,point,next.hit.point,"field-"+phase);
      follow(next.line,next.hit.point,phase);
    }else limit(point,"此成分的后续路线需要更完整的固液平衡数据。");
  }

  const pure=compositionVertices.findIndex(vertex=>projectionSame(bulk,vertex));
  if(pure>=0){
    add("纯组元结晶","L → "+phases[pure],"该点只有组元 "+symbols[pure]+"。",bulk);
    complete([pure],bulk);
  }else if(projectionSame(invariant.point,bulk)||peritectic&&projectionSame(peritectic.point,bulk)){
    finish(bulk,false);
  }else{
    const onLine=lines.find(line=>projectionParameter(bulk,line.from.point,line.to.point)!==null);
    if(onLine&&onLine.consumes!==null){
      if(traverse)grow(onLine.pair.find(i=>i!==onLine.consumes),bulk,onLine);
      else limit(bulk,"初始液相位于包晶界线，需由共存相端点判定继续冷却时进入哪一侧。");
    }else if(onLine)follow(onLine,bulk);
    else{
      const field=fields.find(item=>projectionFieldContains(item,bulk));
      if(field)grow(field.phase,bulk);
      else limit(bulk,"成分点未落在绘制区域内。");
    }
  }
  return steps;
}

function projectionScale(canvas) {
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const size=Math.max(1,Math.min(w-48,(h-51)*2/Math.sqrt(3)));
  const height=size*Math.sqrt(3)/2,base=(h-height)/2-2;
  return {
    w,h,
    map:([a,b,c])=>[w/2+(b-a)*size/2,base+c*height],
    inverse:(x,y)=>{
      const c=(y-base)/height,b=.5*((x-w/2)*2/size+1-c);
      return [1-c-b,b,c];
    }
  };
}

function paintProjection(canvas,model,bulk,steps,active,area,small=false) {
  const {w,h,map}=projectionScale(canvas);
  if(!w||!h)return;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const ctx=canvas.getContext("2d");
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle="#fbfdfc";ctx.fillRect(0,0,w,h);
  const colors=["#f9dfbd","#ceeae3","#e6dcf8","#d6e4f7"];
  const hotColor="#b33356",coldColor="#956321";
  const step=steps[active];
  const reaction=model.course?courseInvariantPolygon(model):model.hot;
  const bands=model.course&&area==="residual"?model.lines.filter(line=>line.consumes!==null)
    .map(line=>coursePeritecticLiquidBand(model,line)):[];
  const outletTriangles=model.course&&(area==="binary"||area==="p-residual")?courseInvariantLiquidTriangles(model):[];
  const overlap=area==="binary"?outletTriangles.map(({points})=>points):[];
  let overlapContours=[];
  function trace(points){
    ctx.beginPath();
    points.forEach((p,i)=>i?ctx.lineTo(...map(p)):ctx.moveTo(...map(p)));
  }
  function clipOutside(polygons){
    trace(compositionVertices);ctx.closePath();
    for(const polygon of polygons){
      polygon.forEach((point,i)=>i?ctx.lineTo(...map(point)):ctx.moveTo(...map(point)));
      ctx.closePath();
    }
    ctx.clip("evenodd");
  }
  function path(points,stroke,weight,dash=[],fill=null){
    trace(points);
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=weight;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);}
  }
  function text(value,x,y,color="#223e40",size=13){
    ctx.font="700 "+size+"px system-ui, sans-serif";ctx.textAlign="center";
    ctx.textBaseline="middle";ctx.fillStyle=color;
    ctx.lineWidth=3;ctx.lineJoin="round";ctx.strokeStyle="#fbfdfc";ctx.strokeText(value,x,y);ctx.fillText(value,x,y);
  }
  function arrow(a,b,color,at=.62){
    const [x0,y0]=map(a),[x1,y1]=map(b);
    if(Math.hypot(x1-x0,y1-y0)<12)return;
    const angle=Math.atan2(y1-y0,x1-x0),x=x0+(x1-x0)*at,y=y0+(y1-y0)*at;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.lineTo(x-7*Math.cos(angle-.48),y-7*Math.sin(angle-.48));
    ctx.lineTo(x-7*Math.cos(angle+.48),y-7*Math.sin(angle+.48));
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function dot(point,r,fill,stroke){
    ctx.beginPath();ctx.arc(...map(point),r,0,2*Math.PI);ctx.fillStyle=fill;ctx.fill();
    ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();
  }
  function region(key,contains,color){
    const {polygons,contours}=courseRegionGeometry(model,key,contains);
    ctx.beginPath();
    for(const polygon of polygons){
      polygon.forEach((point,i)=>i?ctx.lineTo(...map(point)):ctx.moveTo(...map(point)));
      ctx.closePath();
    }
    ctx.fillStyle=color+"62";
    ctx.fill();
    return contours;
  }
  ctx.save();
  trace(compositionVertices);
  ctx.closePath();ctx.clip();
  for(const field of model.fields){
    const fill=area==="initial"?["#a9672266","#17695066","#5d438866"][field.phase]:
      area==="field-"+field.phase?colors[field.phase]:area?colors[field.phase]+"44":colors[field.phase]+"88";
    path(field.points.map(node=>node.point),null,0,[],fill);
  }
  if(model.course){
    if(area==="binary"){
      ctx.save();
      clipOutside(overlap);
      const allBranches=(1<<model.lines.length)-1;
      for(const [i,color] of courseBranchColors.entries()){
        region("single-branch-"+i,bits=>(bits&allBranches)===(1<<i),color);
      }
      overlapContours=region("direct-overlap",bits=>!!(bits&courseRegionFlags.directOverlap),courseZoneColors.both);
      ctx.restore();
      for(const polygon of overlap)path(polygon,null,0,[],courseZoneColors.both+"62");
    }else if(area==="residual"){
      for(const band of bands)path(band.polygon,null,0,[],courseZoneColors.residual+"62");
    }else if(area==="p-residual"){
      outletTriangles.forEach(({points},i)=>path(points,null,0,[],courseOutletColors[i]+"62"));
    }else if(area==="precip-one"||area==="precip-two"){
      const type=area==="precip-one"?"single":"double";
      region(area,bits=>!!(bits&courseRegionFlags[type]),courseZoneColors[type]);
    }else if(!step?.tie&&(area==="solid-one"||area==="single")){
      for(const cell of courseSolidCells(model.cold).filter(cell=>cell.ids.length===(area==="solid-one"?1:2))){
        path(cell.polygon,"#375d4c",1,[],courseZoneColors.single+"62");
      }
    }else if(step?.branch&&(step.enter||step.plateau)){
      const index=model.lines.indexOf(step.branch),flag=1<<index;
      const color=courseBranchColors[index];
      region("branch-"+flag,bits=>!!(bits&flag),color);
    }
  }
  if(area==="reaction"&&reaction)path(reaction,null,0,[],courseZoneColors.peritectic+"5c");
  if(area==="hot"&&model.hot)path(model.hot,null,0,[],hotColor+"50");
  if(area==="cold"&&model.cold&&!step?.tie)path(model.cold,null,0,[],coldColor+"50");
  const edgePoint=(point,i)=>{
    const sum=1-point[i];
    return point.map((v,index)=>index===i?0:v/sum);
  };
  if(model.cold)for(const [i,j] of pairOrder){
    const k=3-i-j,a=model.cold[i],b=model.cold[j],x=edgePoint(a,k),y=edgePoint(b,k);
    path([a,x],"#665223",small?1:1.7,[5,4]);
    path([b,y],"#665223",small?1:1.7,[5,4]);
    if(area==="single"&&!step?.tie&&!model.course){
      const field=model.fields.find(field=>projectionFieldContains(field,bulk))?.phase;
      if(i===field||j===field){
        const band=clipPolygon(clipPolygon([a,b,y,x],p=>model.solution-p[k]),p=>p[i===field?j:i]-.68*model.solution);
        const matrix=clipPolygon(band,p=>model.solution-p[i===field?j:i]);
        if(matrix.length)path(matrix,null,0,[],courseZoneColors.single+"55");
      }
    }
  }
  if(model.hot){
    model.hot.forEach((point,i)=>{
      path([point,model.invariant.point],"#482942",small?1.1:1.95,[6,4]);
      path([point,model.cold[i]],"#665223",small?1:1.7,[5,4]);
    });
    if(model.course)path([...reaction,reaction[0]],"#b33356",area==="reaction"?2.8:1.25,[5,4]);
    path([...model.hot,model.hot[0]],hotColor,area==="hot"?2.8:1.55);
    path([...model.cold,model.cold[0]],coldColor,area==="cold"?2.8:1.5);
  }
  if(model.course)for(const line of model.lines){
    const [first,second]=line.solidEndpoints;
    for(let i=0;i<first.length;i++)path([first[i],second[i]],"#293d60",small?1:1.7,[6,4]);
  }
  for(const band of bands)path(band.dashed,courseZoneColors.residual,1.8,[6,4]);
  if(step?.fromTie)path([...step.fromTie,step.fromTie[0]],"#575d78",1.5,[4,4]);
  if(step?.tie&&step.area!=="reaction"){
    const tie=step.exitTie??step.tie;
    path(tie.length===2?tie:[...tie,tie[0]],"#985222",1.9,[4,3],tie.length>2?"#edc89553":null);
  }
  if(step?.afterTie)path([...step.afterTie,step.afterTie[0]],"#794629",2,[3,3],"#f4ad6050");
  if(!small)for(let i=0;i<3;i++)for(const level of [.2,.4,.6,.8]){
    const origin=compositionVertices[i];
    path(compositionVertices.filter((_,index)=>index!==i).map(p=>projectionMix(p,origin,level)),"#66878644",.85);
  }
  ctx.restore();
  path([...compositionVertices,compositionVertices[0]],area==="outer"?"#18372f":"#526c69",1.5);
  ctx.lineCap="round";
  for(const [i,line] of model.lines.entries()){
    const {from,to,consumes}=line;
    const color=model.course?courseBranchColors[i]:courseZoneColors[consumes===null?"eutectic":"peritectic"];
    const width=line===step?.branch?3.05:small?1.65:model.course?2.25:1.5;
    path([from.point,to.point],color,width,model.course||consumes===null?[]:[6,3]);
    arrow(from.point,to.point,color);
  }
  if(overlap.length){
    const width=small?2.1:2.75;
    ctx.lineJoin="round";
    for(const polygon of overlap)path([...polygon,polygon[0]],courseOverlapStroke,width);
    ctx.beginPath();
    for(const [a,b] of overlapContours){
      ctx.moveTo(...map(a));ctx.lineTo(...map(b));
    }
    ctx.lineWidth=width;ctx.strokeStyle=courseOverlapStroke;ctx.stroke();
  }
  if(model.course&&!small)for(const [index,line] of model.lines.entries()){
    const isPeritectic=line.consumes!==null;
    const color=courseBranchColors[index];
    const side=line.pair.map(i=>symbols[i]).join("");
    const formula=courseReaction(model,line);
    const [i,j]=line.pair;
    const abLabelPosition=model.ternaryPeritectic?(w<390?.30:.25):(w<360?.35:.41);
    const fraction=side==="AB"?abLabelPosition:.64;
    const edge=projectionMix(compositionVertices[i],compositionVertices[j],fraction);
    const [x,y]=map(edge),kind=isPeritectic?"包晶":"共晶";
    const labelX=side==="AB"?x:Math.max(38,Math.min(w-38,x+(side==="AC"?-47:47)));
    if(side==="AB")text(side+" "+kind+"  "+formula,labelX,y-15,color,12);
    else{
      text(side+" "+kind,labelX,y-8,color,12);
      text(formula,labelX,y+7,color,11);
    }
  }
  if(!small||area==="initial")for(const field of model.fields){
    const [fx,fy]=map(V.avg(field.points.map(node=>node.point)));
    const nudgeBeta=model.course&&!model.ternaryPeritectic&&field.phase===1;
    const dx=nudgeBeta?(small?3:w<400?-2:8):0;
    const dy=nudgeBeta?(small?-2:w<400?5:11):3;
    text(model.phases[field.phase]+" 初晶",fx+dx,fy+dy,"#2d4949",w<400?11:13);
  }
  for(const node of model.nodes){
    const [x,y]=map(node.point),important=node.name==="P"||node.name==="E";
    if(small&&!important)continue;
    if(model.course&&important)dot(node.point,1.7,"#355550","#355550");
    else dot(node.point,important?4:2.5,"white","#365550");
    if(small){
      text(node.name,x+9,y+10,"#344d4b",10);
    }else if(important&&model.course&&!model.ternaryPeritectic&&w<400){
      text(node.name,x+9,y+13,"#344d4b",12);
    }else{
      const labelBelow=model.ternaryPeritectic&&node.point[2]===0&&w<390;
      text(node.name,x+(labelBelow?14:important?11:0),
        y+(labelBelow?10:node.point[2]===0?-11:-12),"#344d4b",12);
    }
  }
  compositionVertices.forEach((point,i)=>{
    const [x,y]=map(point);
    text(symbols[i],x+(i===0?-13:i===1?13:0),y+(i===2?14:-11));
  });
  if(!small)for(const [triangle,names,color] of [[model.hot,["a′","b′","c′"],hotColor],[model.cold,["f′","g′","h′"],coldColor]]){
    triangle?.forEach((point,i)=>{
      const [x,y]=map(point);
      dot(point,2.1,"#fff",color);
      const insideP=model.ternaryPeritectic&&triangle===model.hot&&i===2;
      text(names[i],insideP?x+13:x+(i===0?-9:i===1?9:-12),insideP?y-10:y+(i===2?9:3),color,11);
    });
  }
  steps.forEach(({point,next},i)=>{
    if(projectionSame(point,next))return;
    const color=i===active?"#a74420":active<0?"#172c47":"#778a9c99";
    const width=i===active?3.25:2.1;
    if(!model.course)path([point,next],"#fdfdfc",width+2);
    path([point,next],color,width);arrow(point,next,color,.72);
    dot(next,model.course?2.2:3.2,"#fff",color);
  });
  if(step){
    dot(step.marker??step.point,4.6,"white","#a74420");
    if(!projectionSame(step.point,step.next))dot(step.next,4.6,"white","#a74420");
  }
  if(area==="residual"&&model.course){
    for(const {exitTie} of courseGrooveResiduals(steps)){
      path(exitTie,courseZoneColors.residual,1.75,[4,3]);
      dot(exitTie[0],2.6,"#fff",courseZoneColors.residual);
      dot(exitTie[1],2.6,courseZoneColors.residual,"#fff");
    }
  }
  if(bulk)dot(bulk,step?.marker&&projectionSame(bulk,step.marker)?3:5.3,"white","#124e96");
}

function paintProjectionCooling(canvas,steps,active){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h||!steps.length)return;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const ctx=canvas.getContext("2d"),left=32,right=w-22,top=18,bottom=h-24;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.strokeStyle="#6b827f";ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(left,top);ctx.lineTo(left,bottom);ctx.lineTo(right,bottom);ctx.stroke();
  ctx.font="11px system-ui, sans-serif";ctx.fillStyle="#395452";
  ctx.fillText("相对温度",3,12);ctx.fillText("时间",right-18,h-7);
  const start=steps[0].temperature[0],end=steps.at(-1).temperature[1];
  const durations=steps.map(stage=>{
    const [high,low]=stage.temperature;
    if(stage.plateau)return .15;
    const pace=stage.branch?1.85:stage.area?.startsWith("field-")?1.4:1;
    return (high-low)*pace;
  });
  const sum=durations.reduce((a,b)=>a+b,0);
  let x=left;
  const points=[[left,top+4],...steps.map((stage,i)=>{
    x+=durations[i]/sum*(right-left);
    return [x,top+4+(start-stage.temperature[1])/(start-end)*(bottom-top-12)];
  })];
  const frozen=steps.findIndex(stage=>stage.title==="凝固结束");
  if(frozen>=0){
    const [x,y]=points[frozen+1];
    ctx.strokeStyle="#869b96";ctx.lineWidth=1;ctx.setLineDash([3,3]);
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,bottom);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle="#395452";ctx.fillText("终凝",Math.min(right-22,x+4),bottom-5);
  }
  for(let i=0;i<steps.length;i++){
    const [x0,y0]=points[i],[x1,y1]=points[i+1],plateau=steps[i].plateau;
    ctx.strokeStyle=i===active?"#a74420":plateau?"#a04662":"#124e96";
    ctx.lineWidth=i===active||plateau?3:1.8;
    ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();
    if(plateau){
      ctx.fillStyle="#90334f";ctx.fillText(steps[i].invariant+" 等温平台",Math.max(left,x0-5),y0-8);
    }
    if(i===active||i===frozen){
      ctx.beginPath();ctx.arc(x1,y1,4,0,2*Math.PI);
      ctx.fillStyle=i===active?"#a74420":"#124e96";ctx.fill();
      if(i===active)ctx.fillText("第 "+(i+1)+" 步",Math.min(right-38,x1+6),Math.min(bottom-1,y1+15));
    }
  }
  return points.slice(0,-1).map(([left],i)=>[left,points[i+1][0]]);
}

function courseRegionGuide(model){
  const branches=model.lines.map(line=>line.pair.map(i=>symbols[i]).join("")+" "+courseReaction(model,line));
  const invariantNote=model.ternaryPeritectic?
    "a′b′P 是四相包晶反应的总成分范围。反应后 a′b′c′ 区在 P 终凝，a′c′P 区因 β 先耗尽而转入 AC 出线，b′c′P 区因 α 先耗尽而转入 BC 出线。":
    "四边形 a′b′Pc′ 表示 P 点反应范围。反应后 b′c′P 一侧仍有液相，a′b′c′ 一侧已经凝固。b′c′ 上两种反应物同时耗尽。";
  return [
    ["initial","液相面与初晶区","从总成分所在的液相面读初晶。","L → α　 L → β　 L → γ"],
    ["binary","二元共晶／包晶区","AB 用玫红，AC 用青绿，BC 用钴蓝。粗紫边圈出同一成分先后经过多条沟线的区域。包晶留下的液相用 L 与产物固相的连线判读。",branches.join("　")],
    ["reaction","四相平衡反应区",invariantNote,model.reaction],
    ["solid-one","固相单相区","低温固相三角形外侧的三个角区。落在其中的成分在低温分别为 α、β 或 γ 单相。","α　 β　 γ"],
    ["precip-one","固态单析区","终凝后的主要母固溶体析出一种其他固溶体。颜色表示最终只发生单析的成分。","如 α → α + βⅡ"],
    ["precip-two","固态双析区","终凝后的同一母固溶体析出两种其他固溶体。图中保留低温大三角形供判读。","如 α → α + βⅡ + γⅡ"]
  ].map(([layer,title,note,reactions])=>{
    const card=document.createElement("figure");
    card.className="tern-region-card";
    const name=document.createElement("h4");
    name.textContent=title;
    const figure=document.createElement("canvas");
    figure.dataset.layer=layer;
    figure.setAttribute("role","img");
    figure.setAttribute("aria-label",title+"在三元成分图中的示意范围");
    const caption=document.createElement("figcaption"),formula=document.createElement("strong"),description=document.createElement("p");
    formula.textContent=reactions;description.textContent=note;
    caption.append(formula,description);
    card.append(name,figure,caption);
    return card;
  });
}

function initTernaryProjection(getType,getSpatialTypeKey) {
  if(!document.getElementById("tern-projection-ui-style")){
    const style=document.createElement("style");
    style.id="tern-projection-ui-style";
    style.textContent=[
      ".tern-step-progress{height:4px;border-radius:999px;background:var(--line,#d4dedb);overflow:hidden;margin:4px 0 8px}",
      ".tern-step-progress-fill{height:100%;width:100%;background:var(--accent,#0f665c);border-radius:999px;transition:width .18s ease,opacity .18s ease}",
      ".tern-step-progress-fill.is-overview{opacity:.42}",
      ".tern-step-pills{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 10px}",
      ".tern-step-pill{min-height:28px;padding:3px 9px;border:1px solid var(--line,#d4dedb);border-radius:999px;background:var(--ui-surface,#fff);color:var(--muted,#5c6f74);font-size:.76rem;font-weight:600;line-height:1.2;cursor:pointer;white-space:nowrap}",
      ".tern-step-pill:hover:not([aria-pressed='true']){background:var(--ui-surface-hover,#e7f0ee);border-color:var(--ui-accent-line,#8abbb4);color:var(--ink,#162629)}",
      ".tern-step-pill[aria-pressed='true']{background:var(--accent,#0f665c);border-color:var(--accent,#0f665c);color:#fff}",
      ".tern-step-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px}",
      ".tern-step-badge{display:inline-flex;align-items:center;padding:2px 7px;border-radius:999px;font-size:.72rem;font-weight:700;line-height:1.2;border:1px solid transparent;white-space:nowrap}",
      ".tern-step-badge.is-liquid{background:#e7f4f8;color:#145b73;border-color:#b8deea}",
      ".tern-step-badge.is-primary{background:#e7f3ef;color:#145c4b;border-color:#b9ddd2}",
      ".tern-step-badge.is-peritectic{background:#faeaf1;color:#862148;border-color:#e8bfd0}",
      ".tern-step-badge.is-eutectic{background:#e5f3ee;color:#0f604d;border-color:#b2dbce}",
      ".tern-step-badge.is-invariant{background:#f1eaf8;color:#59377c;border-color:#d2c0e8}",
      ".tern-step-badge.is-solidus{background:#fbf2ea;color:#98500a;border-color:#e5c7ad}",
      ".tern-step-badge.is-solid{background:#eef2f1;color:#3d5156;border-color:#cdd8d5}"
    ].join("");
    document.head.appendChild(style);
  }
  const panel=$("tern-projection"),toggle=$("tern-projection-toggle");
  const typeSelect=$("tern-type"),projectionOnlyOption=typeSelect.querySelector('option[value="p3"]');
  projectionOnlyOption.disabled=projectionOnlyOption.hidden=true;
  const workspace=$("workspace"),side=$("tern-spatial-controls"),result=$("results");
  const settings=side.closest(".settings");
  panel.innerHTML=[
    '<div class="tern-projection-top"><p>点选合金总成分。蓝线和箭头跟踪残液成分。</p>',
    '<div class="row tern-presets"><button type="button" id="tern-projection-example" aria-pressed="false">包晶后接共晶示例</button>',
    '<button type="button" id="tern-projection-single">固态单析示例</button>',
    '<button type="button" id="tern-projection-double">固态双析示例</button></div></div>',
    '<div class="tern-projection-tools"><div class="row tern-step-nav" aria-label="逐步判读"><button type="button" id="tern-step-back">上一步</button><button type="button" class="primary" id="tern-step-next">下一步</button><button type="button" id="tern-step-all">全程</button><output id="tern-step-current" aria-live="polite"></output></div>',
    '<div class="row tern-areas" id="tern-projection-areas" aria-label="高亮投影区">'+buttons([["binary","二元反应区"],["residual","包晶线残液区"],["p-residual","P 点残液区"],["outer","成分三角形"],["hot","高温固相"],["reaction","四相反应区"],["single","两相带"],["cold","低温固相"]])+'</div></div>',
    '<p class="tern-residual-result" id="tern-residual-result" role="status" hidden></p>',
    '<p class="tern-p-residual-result" id="tern-p-residual-result" role="status" hidden></p>',
    '<p class="tern-overlap-result" id="tern-overlap-result" role="status" hidden></p>',
    '<details class="tern-region-guide" id="tern-region-guide" hidden><summary>各区域会发生什么反应</summary><div class="tern-region-grid" id="tern-region-grid"></div></details>',
    '<div class="tern-projection-layout"><div>',
    '<canvas id="tern-projection-canvas" aria-label="液相面水平投影。也可用下方的成分输入选择位置。"></canvas>',
    '<p class="tern-projection-key"><span class="tern-eutectic-key" data-generic-key>绿色 共晶</span><span class="tern-peritectic-key" data-generic-key>玫红 包晶</span><span class="tern-ab-key" data-reaction-edge hidden></span><span class="tern-ac-key" data-reaction-edge hidden></span><span class="tern-bc-key" data-reaction-edge hidden></span><span class="tern-combined-key">粗紫边 沟线交叠</span><span class="tern-residue-key" hidden>赭色 包晶线残液</span><span class="tern-p-residue-key" hidden>紫色 P 点残液</span><span class="tern-p-second-key" hidden>绿色 α 先耗尽</span><span class="tern-liquid-key">深蓝线 残液轨迹</span><span class="tern-guide-key">虚线 判读连线</span></p>',
    '<form id="tern-projection-form" class="tern-projection-form" novalidate><fieldset><legend>合金总成分</legend><div class="parts">',
    symbols.map(symbol=>'<label>'+symbol+' %<input id="tern-projection-'+symbol+'" type="number" min="0" max="100" step="any" required></label>').join(""),
    '</div></fieldset><button class="primary" type="submit">计算凝固过程</button></form>',
    '<p id="tern-projection-status" class="message" role="status"></p></div>',
    '<section class="tern-projection-story"><h3>凝固与冷却过程</h3><p id="tern-projection-comp" role="status"></p>',
    '<div id="tern-cooling-wrap" hidden><canvas id="tern-cooling-curve" role="img" aria-label="温度随时间下降的示意冷却曲线。反应温度平台与右侧步骤对应。"></canvas><p class="tern-curve-note">冷却曲线示意，坡度和时长未标定。玫红平台对应等温反应。</p></div>',
    '<div class="tern-step-progress" aria-hidden="true"><div id="tern-step-progress-fill" class="tern-step-progress-fill"></div></div>',
    '<div id="tern-step-pills" class="tern-step-pills" role="group" aria-label="步骤快速跳转"></div>',
    '<ol id="tern-projection-steps" class="tern-projection-steps"></ol></section></div>',
    '<p class="tern-projection-foot" id="tern-projection-foot"></p>',
    '<details class="tern-projection-foot" id="tern-projection-sources" hidden><summary>判读依据</summary><p>用合金总成分在三相共存三角形内的重心坐标求各相分数。沿包晶沟线降温时，产物固相与液相的共存连线扫过包晶线残液区。总成分落在某一条这样的连线上时，原固相已耗尽，液相与产物固相继续共存。</p><p id="tern-invariant-basis"></p><p>低温析出按示意固溶度界线判读。</p></details>'
  ].join("");
  const canvas=$("tern-projection-canvas"),list=$("tern-projection-steps"),pills=$("tern-step-pills"),progressFill=$("tern-step-progress-fill"),notice=$("tern-projection-status");
  const cooling=$("tern-cooling-curve"),areas=$("tern-projection-areas"),guide=$("tern-region-guide"),guideGrid=$("tern-region-grid");
  const combinedKey=panel.querySelector(".tern-combined-key"),residueKey=panel.querySelector(".tern-residue-key");
  const pResidueKey=panel.querySelector(".tern-p-residue-key"),pSecondKey=panel.querySelector(".tern-p-second-key");
  const branchKeys=[...panel.querySelectorAll("[data-reaction-edge]")],genericKeys=panel.querySelectorAll("[data-generic-key]");
  const inputs=symbols.map(symbol=>$("tern-projection-"+symbol));
  let open=false,traverse=false,model=projectionModel(getType(),false),bulk=[.60,.25,.15],steps=[],active=-1,area=null,curveSegments=[],guideModel=null;
  const highlight=()=>active>=0?(steps[active].area??""):(area??(model.course?"binary":""));
  const draw=()=>{
    if(!open)return;
    const layer=highlight(),residual=$("tern-residual-result"),pResidual=$("tern-p-residual-result"),overlap=$("tern-overlap-result");
    choose(areas,layer);
    combinedKey.hidden=layer!=="binary";
    residueKey.hidden=layer!=="residual";
    residual.hidden=layer!=="residual";
    pResidueKey.hidden=layer!=="p-residual";
    pSecondKey.hidden=layer!=="p-residual"||!model.ternaryPeritectic;
    pResidual.hidden=layer!=="p-residual";
    const crossing=model.course&&layer==="binary"?courseOverlappingGrooves(model,steps):null;
    overlap.hidden=!crossing;
    if(crossing){
      const text=step=>step.branch.from.name+" → "+step.branch.to.name+" "+(step.branch.consumes===null?"共晶":"包晶");
      const sequence=crossing.visits.map(text);
      const invariantName=model.ternaryPeritectic?"P 点四相包晶":"P 点四相包共晶";
      sequence.splice(1,0,crossing.viaP?invariantName:"产物固溶体继续匀晶");
      overlap.textContent="当前成分先经过 "+sequence.join("，随后 ")+ "。";
    }
    if(layer==="residual"){
      const exits=courseGrooveResiduals(steps);
      const pIndex=steps.findIndex(step=>step.area==="reaction"&&step.plateau);
      const amounts=exits.map(step=>{
        const {branch}=step;
        const place=step.plateau?step.invariant:branch.from.name+" → "+branch.to.name;
        const parent=model.phases[branch.consumes];
        const stage=pIndex>=0&&steps.indexOf(step)>pIndex?"经过 P 点四相反应后，":"";
        return stage+"在 "+place+" 上 "+parent+" 先耗尽，剩余液相 "+(step.liquidFraction*100).toFixed(2)+"%";
      });
      const laterEutectic=exits.some(exit=>steps.slice(steps.indexOf(exit)+1).some(step=>step.enter&&step.branch.consumes===null));
      residual.textContent="赭色带由包晶沟线和产物固相侧的虚线围成。"+
        (amounts.length?amounts.join("。")+"。"+(laterEutectic?"残液继续匀晶后接入共晶沟线。":""):
          "所选成分在包晶沟线上未发生原固相先耗尽并留液的情况。");
    }
    if(layer==="p-residual"){
      const pStep=steps.find(step=>step.area==="reaction"&&step.plateau);
      const boundary=model.ternaryPeritectic?
        "a′c′P 内 β 先耗尽，b′c′P 内 α 先耗尽，c′P 上两者同时耗尽。":
        "b′c′P 是 P 点反应后的 L + β + γ 区，b′c′ 为 L 与 α 同时耗尽的分界。";
      let result="所选成分未经历 P 点四相反应。";
      if(pStep?.peritecticLiquid){
        const {outlet,depleted,liquidFraction}=pStep;
        const phases=depleted.map(id=>model.phases[id]).join(" 和 ");
        const path=outlet?"沿 "+outlet.from.name+" → "+outlet.to.name+" 继续"+(outlet.consumes===null?"共晶。":"包晶。"):
          "进入 L + γ 两相区，继续匀晶。";
        result=phases+(depleted.length>1?" 同时耗尽":" 先耗尽")+"，P 点反应后剩余液相 "+(liquidFraction*100).toFixed(2)+"%，"+path;
      }else if(pStep){
        result="所选成分在 P 点终凝，剩余液相 0%。";
      }
      pResidual.textContent=boundary+result;
    }
    paintProjection(canvas,model,bulk,steps,active,layer);
    if(model.course)curveSegments=paintProjectionCooling(cooling,steps,active)??[];
  };
  function stepStateBadge(title){
    if(/液态冷却/.test(title))return ["液冷","is-liquid"];
    if(/匀晶|初晶|纯组元/.test(title))return ["匀晶","is-primary"];
    if(/四相|不变|三元共晶/.test(title))return ["不变反应","is-invariant"];
    if(/包晶/.test(title))return ["包晶","is-peritectic"];
    if(/共晶/.test(title))return ["共晶","is-eutectic"];
    if(/凝固结束/.test(title))return ["终凝","is-solidus"];
    if(/固态|最终组织/.test(title))return ["固态","is-solid"];
    return ["相变","is-primary"];
  }
  function selectStage(index){
    active=index;
    for(const [i,item] of [...list.children].entries()){
      item.querySelector("button").setAttribute("aria-pressed",String(i===active));
      item.classList.toggle("current",i===active);
    }
    for(const pill of pills.querySelectorAll("button[data-step]")){
      pill.setAttribute("aria-pressed",String(Number(pill.dataset.step)===active));
    }
    progressFill.classList.toggle("is-overview",active<0);
    progressFill.style.width=active<0?"100%":((active+1)/Math.max(1,steps.length)*100).toFixed(1)+"%";
    $("tern-step-current").textContent=active<0?"全程总览":
      "第 "+(active+1)+" / "+steps.length+" 步 · "+steps[active].title;
    $("tern-step-back").disabled=active<0;
    $("tern-step-next").disabled=active>=steps.length-1;
    $("tern-step-all").setAttribute("aria-pressed",String(active<0));
    draw();
  }
  const selectProgress=index=>{
    area=null;
    selectStage(index);
  };
  function drawGuide(){
    if(!open||!model.course||!guide.open)return;
    if(guideModel!==model){
      guideGrid.replaceChildren(...courseRegionGuide(model));
      guideModel=model;
    }
    for(const figure of guideGrid.querySelectorAll("canvas")){
      paintProjection(figure,model,null,[],-1,figure.dataset.layer,true);
    }
  }
  function showPoint(point){
    bulk=point;
    active=-1;
    inputs.forEach((input,i)=>input.value=Number((bulk[i]*100).toFixed(8)));
    $("tern-projection-comp").textContent=fmtComp(bulk);
    steps=projectionTrace(model,bulk);
    $("tern-cooling-wrap").hidden=!model.course;
    $("tern-projection-sources").hidden=!model.course;
    pResidueKey.textContent=model.ternaryPeritectic?"紫色 β 先耗尽":"紫色 P 点残液";
    $("tern-invariant-basis").textContent=model.ternaryPeritectic?
      "P 点反应前，a′b′P 的三相为 α、β 和 L。反应后，γ 与余下的反应物构成三个共存三角形。a′b′c′ 内 L 先耗尽，a′c′P 和 b′c′P 分别保留 L + α + γ 和 L + β + γ。c′P 上 α、β 同时耗尽，只剩 L 与 γ。":
      "P 点反应后，b′c′P 一侧为 L + β + γ，a′b′c′ 一侧为 α + β + γ，b′c′ 是 L 和 α 同时耗尽的分界。若低温出线也是包晶，液相还可能在出线上继续消耗另一种原固相。";
    guide.hidden=!model.course;
    const edgeLabels=model.course?model.lines.map(line=>line.pair.map(i=>symbols[i]).join("")+" 边 "+courseReaction(model,line)):[];
    canvas.setAttribute("aria-label",["液相面水平投影。可用下方的成分输入选择位置。",...edgeLabels].join(" "));
    genericKeys.forEach(key=>key.hidden=model.course);
    branchKeys.forEach((key,i)=>{
      key.hidden=!model.course;
      if(model.course){
        const line=model.lines[i];
        key.textContent=line.pair.map(j=>symbols[j]).join("")+" "+(line.consumes===null?"共晶":"包晶");
      }
    });
    for(const button of areas.querySelectorAll("button")){
      const layer=button.dataset.value;
      button.hidden=/^(binary|residual|p-residual)$/.test(layer)?!model.course:layer!=="outer"&&!model.hot;
    }
    $("tern-projection-foot").textContent=model.course?
      "a′b′c′ 是 P 温度的固相三角形，f′g′h′ 是低温固相三角形，"+
      (model.ternaryPeritectic?"a′b′P":"a′b′Pc′")+" 为四相反应区。温度和端点成分为示意值。":
      traverse?"独立的四固相拓展示例。箭头指向低温。":
      model.hot?"a′b′c′ 为共晶温度的固相三角形，f′g′h′ 为低温固相三角形。固溶度下降后的单析、双析近似按低温相区判读。":
      "固态互不溶解时，固相成分位于 A、B、C 三个顶点，三个成分三角形重合。";
    const overviewPill=document.createElement("button");
    overviewPill.type="button";overviewPill.className="tern-step-pill";overviewPill.dataset.step="-1";
    overviewPill.textContent="全程";overviewPill.setAttribute("aria-pressed","false");
    overviewPill.onclick=()=>selectProgress(-1);
    const pillButtons=[overviewPill];
    list.replaceChildren(...steps.map((step,i)=>{
      const [badgeText,badgeCls]=stepStateBadge(step.title);
      const pill=document.createElement("button");
      pill.type="button";pill.className="tern-step-pill";pill.dataset.step=String(i);
      pill.textContent=(i+1)+". "+badgeText;pill.title=step.title;pill.setAttribute("aria-pressed","false");
      pill.onclick=()=>selectProgress(active===i?-1:i);
      pillButtons.push(pill);
      const item=document.createElement("li"),head=document.createElement("div"),button=document.createElement("button"),badge=document.createElement("span");
      head.className="tern-step-head";
      button.type="button";button.textContent=step.title;button.setAttribute("aria-pressed","false");
      button.onclick=()=>selectProgress(active===i?-1:i);
      badge.className="tern-step-badge "+badgeCls;badge.textContent=badgeText;
      head.append(button,badge);
      const reaction=document.createElement("strong");
      reaction.textContent=step.reaction;
      reaction.hidden=!step.reaction;
      const note=document.createElement("p");note.textContent=step.note;
      item.append(head,reaction,note);
      return item;
    }));
    pills.replaceChildren(...pillButtons);
    status(notice,"");
    selectStage(-1);
    drawGuide();
  }
  function setModelMode(showExample,point=bulk){
    traverse=showExample;model=projectionModel(getType(),traverse);
    area=null;
    settings.hidden=open&&traverse;
    $("tern-projection-example").setAttribute("aria-pressed",String(traverse));
    if(open)$("scene-name").textContent=traverse?"包晶后接共晶 · 教学投影":"液相面水平投影";
    showPoint(point);
  }
  function setOpen(value){
    open=value;
    projectionOnlyOption.disabled=projectionOnlyOption.hidden=!open;
    if(!open&&typeSelect.value==="p3"){
      typeSelect.value=getSpatialTypeKey();
      model=projectionModel(getType(),false);
      area=null;
    }
    workspace.classList.toggle("show-tern-projection",open);
    side.hidden=open;result.hidden=open;panel.hidden=!open;
    settings.hidden=open&&traverse;
    toggle.setAttribute("aria-pressed",String(open));
    toggle.textContent=open?"返回三维与截面":"凝固过程";
    $("scene-name").textContent=open?(traverse?"包晶后接共晶 · 教学投影":"液相面水平投影"):"温度—成分空间";
    if(open)showPoint(bulk);
  }
  $("tern-projection-form").onsubmit=event=>{
    event.preventDefault();
    const values=inputs.map(input=>Number(input.value));
    const sum=values.reduce((a,b)=>a+b,0);
    if(inputs.some(input=>input.value==="")||values.some(v=>!Number.isFinite(v)||v<0||v>100)||Math.abs(sum-100)>.000001){
      status(notice,"A、B、C 各在 0–100% 之间，且合计须为 100%。",true);
      return;
    }
    showPoint(values.map(v=>v/sum));
  };
  canvas.onclick=event=>{
    const bounds=canvas.getBoundingClientRect();
    const x=event.clientX-bounds.left-canvas.clientLeft,y=event.clientY-bounds.top-canvas.clientTop;
    const scale=projectionScale(canvas);
    const binary=model.course?model.lines.flatMap(line=>courseBinarySegment(model,line).tie):[];
    const landmarks=[...compositionVertices,...model.nodes.map(node=>node.point),...(model.hot??[]),...(model.cold??[]),...binary];
    const nearest=landmarks.map(point=>{
      const [px,py]=scale.map(point);
      return {point,distance:Math.hypot(px-x,py-y)};
    }).sort((a,b)=>a.distance-b.distance)[0];
    if(nearest.distance<4){showPoint(nearest.point);return;}
    const values=scale.inverse(x,y);
    if(values.some(value=>value<-.02))return;
    const parts=values.map(value=>Math.round(Math.max(0,value)*10000));
    const major=parts.indexOf(Math.max(...parts));
    parts[major]+=10000-parts.reduce((a,b)=>a+b,0);
    showPoint(parts.map(p=>p/10000));
  };
  $("tern-projection-example").onclick=()=>setModelMode(!traverse,traverse?[.60,.25,.15]:[.48,.35,.17]);
  bindButtons(areas,value=>{
    const selected=highlight();
    area=selected===value?"":value;
    selectStage(-1);
  });
  $("tern-step-back").onclick=()=>selectProgress(active-1);
  $("tern-step-next").onclick=()=>selectProgress(active+1);
  $("tern-step-all").onclick=()=>selectProgress(-1);
  cooling.onclick=event=>{
    const x=event.clientX-cooling.getBoundingClientRect().left-cooling.clientLeft;
    const index=curveSegments.findIndex(([left,right])=>x>=left&&x<right);
    if(index>=0)selectProgress(index);
  };
  guide.ontoggle=drawGuide;
  function showPrecipitation(point){
    $("tern-type").value="lim";
    $("tern-type").dispatchEvent(new Event("change"));
    setModelMode(false,point);
  }
  $("tern-projection-single").onclick=()=>showPrecipitation([.895,.10,.005]);
  $("tern-projection-double").onclick=()=>showPrecipitation([.805,.106,.089]);
  toggle.hidden=false;
  toggle.onclick=()=>setOpen(!open);
  const observer=new ResizeObserver(()=>{draw();drawGuide();});observer.observe(canvas);observer.observe(cooling);observer.observe(guideGrid);
  return {
    typeChanged(){setModelMode(false);},
    open(){setOpen(true);},
    isOpen(){return open;},
    dispose(){setOpen(false);toggle.hidden=true;toggle.onclick=null;observer.disconnect();panel.replaceChildren();}
  };
}
