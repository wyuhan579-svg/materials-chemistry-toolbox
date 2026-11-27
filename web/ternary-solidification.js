"use strict";

const courseFractionEps=1e-6;
const courseSolidFloor=.14;
const courseColdTemperature=.04;

function courseTie(line,t){
  const [upper,lower]=line.solidEndpoints;
  return [...upper.map((point,i)=>projectionMix(point,lower[i],t)),projectionMix(line.from.point,line.to.point,t)];
}

function courseBinarySegment(model,line){
  const atEnd=line.from===model.invariant;
  const node=atEnd?line.to:line.from;
  const tie=courseTie(line,atEnd?1:0);
  const parent=line.pair.indexOf(line.consumes);
  return {node,tie,parent,range:parent<0?tie.slice(0,2):[tie[parent],node.point]};
}

function courseReaction(model,line){
  const [a,b]=line.pair.map(id=>model.phases[id]);
  if(line.consumes===null)return "L → "+a+" + "+b;
  const parent=line.pair.indexOf(line.consumes);
  return "L + "+[a,b][parent]+" → "+[b,a][parent];
}

function courseInvariantLiquidTriangles(model){
  return model.lines.filter(line=>line.from===model.invariant)
    .map(line=>({line,points:[...line.pair.map(id=>model.hot[id]),model.invariant.point]}));
}

function courseInvariantPolygon(model){
  const {hot,invariant,ternaryPeritectic}=model;
  return ternaryPeritectic?[hot[0],hot[1],invariant.point]:[hot[0],hot[1],invariant.point,hot[2]];
}

function courseReactionSteps(steps){
  return steps.filter(step=>step.branch&&(step.enter||step.plateau));
}

function courseOverlappingGrooves(model,steps){
  const visits=courseReactionSteps(steps);
  return visits.length>1?{visits,viaP:steps.some(step=>step.invariant===model.invariant.name)}:null;
}

function coursePeritecticLiquidBand(model,line){
  const {node,tie,parent}=courseBinarySegment(model,line);
  const product=tie[1-parent],prime=model.hot[line.pair[1-parent]],P=model.invariant.point;
  // Sweep the product–liquid tie between the binary endpoint and P.
  return {polygon:[product,node.point,P,prime],dashed:[product,prime,P]};
}

function courseGrooveResiduals(steps){
  return steps.filter(step=>step.branch&&step.peritecticLiquid);
}

function courseRoots(value){
  const c=value(0),end=value(1),mid=value(.5);
  const a=2*(c+end-2*mid),b=end-c-a;
  if(Math.abs(a)<1e-12)return Math.abs(b)<1e-12?[]:[-c/b];
  const d=b*b-4*a*c;
  return d<0?[]:[(-b-Math.sqrt(d))/(2*a),(-b+Math.sqrt(d))/(2*a)];
}

function courseSpans(line,bulk){
  // A side of a linearly moving tie triangle crosses the bulk point at a quadratic root.
  const roots=[0,1,...[0,1,2].flatMap(i=>courseRoots(t=>{
    const tie=courseTie(line,t),a=tie[i],b=tie[(i+1)%3];
    return projectionCross(projectionSub(b,a),projectionSub(bulk,a));
  }))].filter(t=>t>=0&&t<=1).sort((a,b)=>a-b);
  const spans=[];
  const weights=t=>projectionWeights(bulk,courseTie(line,t));
  for(let i=0;i<roots.length-1;i++){
    const start=roots[i],end=roots[i+1];
    if(end-start<projectionEps||!weights((start+end)/2)?.every(f=>f>=-projectionEps))continue;
    if(spans.length&&Math.abs(spans.at(-1).end-start)<projectionEps)spans.at(-1).end=end;
    else spans.push({line,start,end});
  }
  return spans.map(span=>{
    const {start,end}=span;
    return {...span,enter:weights(start)??weights(start+Math.min(1e-7,(end-start)/4)),
      leave:weights(end)??weights(end-Math.min(1e-7,(end-start)/4))};
  });
}

function courseEdgePoint(point,opposite){
  return point.map((v,i)=>i===opposite?0:v/(1-point[opposite]));
}

function courseSolidCells(vertices){
  const one=vertices.map((point,i)=>[compositionVertices[i],courseEdgePoint(point,(i+2)%3),
    point,courseEdgePoint(point,(i+1)%3)]);
  const two=pairOrder.map(([i,j])=>{
    const k=3-i-j;
    return [vertices[i],vertices[j],courseEdgePoint(vertices[j],k),courseEdgePoint(vertices[i],k)];
  });
  return [
    ...one.map((polygon,i)=>({ids:[i],polygon})),
    ...two.map((polygon,i)=>({ids:pairOrder[i],polygon})),
    {ids:[0,1,2],polygon:vertices}
  ];
}

function courseSolidCell(vertices,point){
  return courseSolidCells(vertices).find(({polygon})=>polygon.slice(1,-1)
    .some((p,i)=>projectionInside(point,[polygon[0],p,polygon[i+2]])));
}

function courseLiquidus(model,bulk,phase){
  const [corner,...points]=model.fields[phase].points;
  for(let i=0;i<points.length-1;i++){
    const nodes=[corner,points[i],points[i+1]];
    const w=projectionWeights(bulk,nodes.map(node=>node.point));
    if(w?.every(f=>f>=-projectionEps))return w.reduce((sum,f,j)=>sum+f*nodes[j].t,0);
  }
  return model.invariant.t;
}

function projectionCourseTrace(model,bulk){
  const {phases,corners,fields,lines,hot,cold,invariant:P,ternaryPeritectic}=model;
  const reactants=ternaryPeritectic?[0,1]:[0];
  const products=ternaryPeritectic?[2]:[1,2];
  const steps=[],history=[];
  const label=ids=>ids.map(i=>phases[i]).join(" + ");
  const perc=f=>Math.max(0,f*100).toFixed(2)+"%";
  const reaction=line=>courseReaction(model,line);
  const names=line=>line.from.name+" → "+line.to.name;
  const at=(line,t)=>line.from.t+(line.to.t-line.from.t)*t;
  let temperature=1.10,liquid=bulk,matrix,solids=[],lastExit=null,selectedOutlet=null;

  function add(title,reaction,note,nextT,options={}){
    const {next=liquid,plateau=false}=options;
    const t=Math.min(temperature,nextT);
    steps.push({title,reaction,note,point:liquid,next,temperature:[temperature,t],...options,plateau});
    temperature=t;
    liquid=next;
  }
  const remember=(text,ids,group=label(ids))=>history.push({text,ids,group});
  const constituent=(id,point=bulk,fraction=1)=>({id,point,fraction});

  function finish(parts,note,options={}){
    solids=parts.filter(part=>part.fraction>courseFractionEps);
    add("凝固结束",label(solids.map(part=>part.id)),note+"残液 0%。",temperature,{marker:bulk,...options});
  }

  function grow(phase,end,next,note){
    const title=lastExit?.peritectic?"包晶后继续匀晶":history.length?"继续匀晶":"匀晶 · 初晶析出";
    add(title,"L → "+phases[phase],note,end,{next,area:"field-"+phase});
    remember("匀晶形成的 "+phases[phase],[phase]);
  }

  function finishPrimary(phase,reason){
    const origin=corners[phase].point;
    const candidates=lines.filter(line=>line.pair.includes(phase))
      .map(line=>({line,hit:projectionRay(origin,liquid,line.from.point,line.to.point)}))
      .filter(({hit})=>hit&&hit.factor>1+projectionEps&&hit.along>=0&&hit.along<=1)
      .sort((a,b)=>a.hit.factor-b.hit.factor);
    const hit=candidates[0];
    const finalT=Math.max(courseSolidFloor,temperature*.74+(hit?at(hit.line,hit.hit.along)*.12:0));
    // The two-phase interpolation terminates at S=C0 and fL=0.
    const lastDrop=hit?projectionMix(liquid,hit.hit.point,.64):liquid;
    grow(phase,finalT,lastDrop,reason+"末滴成分沿本模型的液固两相路径移动，凝固终点的固溶体成分等于合金总成分。");
    finish([constituent(phase)],"液相先耗尽，保留 "+phases[phase]+" 固溶体。");
  }

  function invariant(before,incoming){
    const ids=[...incoming.pair,3];
    const solidWeights=projectionWeights(bulk,hot);
    const inside=solidWeights.every(f=>f>=-projectionEps);
    const exit=inside?null:courseInvariantLiquidTriangles(model).map(triangle=>({...triangle,
      weights:projectionWeights(bulk,triangle.points)})).find(({weights})=>weights.every(f=>f>=-projectionEps));
    const remaining=inside?0:exit.weights[2];
    const remainingIds=inside?[0,1,2]:exit.line.pair;
    const afterWeights=inside?solidWeights:exit.weights;
    const depleted=reactants.filter(id=>!remainingIds.includes(id)||afterWeights[remainingIds.indexOf(id)]<=courseFractionEps);
    selectedOutlet=exit&&(!ternaryPeritectic||depleted.length===1)?exit.line:null;
    const beforeText=ids.map((id,i)=>[id===3?"L":phases[id],before[i]])
      .filter(([,f])=>f>courseFractionEps).map(([name,f])=>name+" "+perc(f)).join("，");
    const verdict=inside?(depleted.length?"L 与 "+label(depleted)+" 同时耗尽，保留 "+
      label(remainingIds.filter((_,i)=>afterWeights[i]>courseFractionEps)).replaceAll(" + "," 和 ")+"。":
      "液相在四相反应阶段耗尽，"+label(reactants)+" 尚有剩余。"):
      depleted.map(id=>phases[id]).join(" 和 ")+(depleted.length>1?" 同时耗尽":" 先耗尽")+"，还剩液相 "+perc(remaining)+"，"+
      (selectedOutlet?"沿 "+names(selectedOutlet)+" 继续"+(selectedOutlet.consumes===null?"共晶。":"包晶。"):
        "进入 L + "+label(products)+" 两相区，继续匀晶。");
    const title=ternaryPeritectic?"四相包晶":"四相包共晶";
    add(title,model.reaction,"到达 P 时 "+beforeText+"。"+verdict,P.t,{next:P.point,area:"reaction",plateau:true,
      tie:courseInvariantPolygon(model),fromTie:[...incoming.pair.map(id=>hot[id]),P.point],
      afterTie:inside?hot:selectedOutlet?exit.points:[hot[products[0]],P.point],
      invariant:P.name,depleted,outlet:selectedOutlet,liquidFraction:remaining,
      peritecticLiquid:remaining>courseFractionEps});
    remember(title+"产物（"+label(products)+"）",products,ternaryPeritectic?"γ":"(β + γ)");
    if(inside){
      finish(solidWeights.map((f,id)=>constituent(id,hot[id],f)),"总成分落在三固相共存三角形，L 在 P 对应的温度耗尽。",
        {area:"hot",tie:hot});
      return "solid";
    }
    matrix=products[0];
    if(selectedOutlet)return "out";
    lastExit={fraction:remaining,peritectic:true};
    return "liquid";
  }

  function follow(span){
    const {line,start,end,enter,leave}=span,tieStart=courseTie(line,start),tieEnd=courseTie(line,end);
    const outflow=line.from===P;
    if(!projectionSame(liquid,tieStart[2])||temperature>at(line,start)+projectionEps){
      const note=lastExit?
        "在 L + "+phases[matrix]+" 两相区继续匀晶，液相分数从 "+perc(lastExit.fraction)+" 降至 "+perc(enter[2])+
        " 后抵达 "+names(line)+" 的共存线。":
        phases[matrix]+" 先长大，残液抵达 "+names(line)+" 的共存线。";
      grow(matrix,at(line,start),tieStart[2],note);
    }
    const left=line.pair.filter((_,i)=>leave[i]>courseFractionEps);
    const hasLiquid=leave[2]>courseFractionEps;
    const parentIndex=line.pair.indexOf(line.consumes);
    const parentGone=parentIndex>=0&&leave[parentIndex]<=courseFractionEps;
    const peritecticLiquid=hasLiquid&&parentGone;
    const toP=!outflow&&end>=1-projectionEps&&hasLiquid&&reactants.every(id=>leave[line.pair.indexOf(id)]>courseFractionEps);
    const leaves=left.length===1?"，保留 "+label(left):"";
    let note;
    if(toP)note="L 和 "+label(reactants)+" 均保留到 P，进入四相等温反应。";
    else if(!hasLiquid)note="液相先耗尽"+leaves+"。";
    else if(parentGone)note=phases[line.consumes]+" 先耗尽，仍有液相 "+perc(leave[2])+"，残液离开包晶线。";
    else if(left.length===1){
      const lost=line.pair.find(id=>id!==left[0]);
      note=phases[lost]+" 降到零，仍有液相 "+perc(leave[2])+"，进入 L + "+label(left)+" 区。";
    }else note="保持三相共存，低温端仍有液相 "+perc(leave[2])+"。";
    if(!hasLiquid&&parentIndex>=0&&parentGone)note="液相与 "+phases[line.consumes]+" 同时耗尽。";
    if(!hasLiquid&&outflow&&left.length===2)note+="固态保留 "+label(left)+"。";
    const title=outflow?(line.consumes===null?"沿出线继续共晶":"沿出线继续包晶"):
      line.consumes===null?"沿两相共晶线":"沿包晶线转变";
    add(title,reaction(line),names(line)+"。"+note,at(line,end),{next:tieEnd[2],branch:line,
      tie:tieEnd,exitTie:peritecticLiquid?[tieEnd[1-parentIndex],tieEnd[2]]:null,
      enter,leave,fromTie:tieStart,liquidFraction:Math.max(0,leave[2]),peritecticLiquid});
    if(line.consumes===null)remember("两相共晶（"+label(line.pair)+"）",line.pair,"("+label(line.pair)+")");
    else remember("包晶形成的 "+phases[line.pair[1-parentIndex]],[line.pair[1-parentIndex]]);
    if(!hasLiquid){
      finish(line.pair.map((id,i)=>constituent(id,tieEnd[i],leave[i])),
        outflow?"在出线上终凝。":"到达 "+names(line)+" 的固相线。",{branch:line,tie:tieEnd.slice(0,2)});
      return "solid";
    }
    if(toP){
      lastExit=null;
      return invariant(leave,line);
    }
    lastExit={fraction:leave[2],peritectic:peritecticLiquid};
    matrix=left[0]??matrix;
    return "liquid";
  }

  function binary(i){
    const line=lines.find(({pair})=>!pair.includes(i));
    const {node,tie,parent,range:segment}=courseBinarySegment(model,line);
    const [p,q]=line.pair;
    const ids=[p,q],project=x=>x[q],x=project(bulk),l=project(node.point);
    const atBinary=projectionSame(bulk,node.point);
    const ab=ids.map((_,j)=>project(tie[j]));
    const range=(v,a,b)=>v>=Math.min(a,b)-projectionEps&&v<=Math.max(a,b)+projectionEps;
    const pairParts=()=>{
      const f=(x-ab[0])/(ab[1]-ab[0]);
      return ids.map((id,j)=>constituent(id,tie[j],j===0?1-f:f));
    };
    if(line.consumes===null){
      matrix=x<l?p:q;
      add("液态冷却","L","总成分位于 "+symbols[p]+symbols[q]+" 二元边。",atBinary?node.t:courseLiquidus(model,bulk,matrix));
      if(!range(x,...segment.map(project))){finishPrimary(matrix,"合金在端部单相固溶范围内，共晶温度之前液相已耗尽。");return;}
      const endpoint=segment.findIndex(point=>projectionSame(point,bulk));
      if(endpoint>=0){
        grow(ids[endpoint],node.t,node.point,"冷却到共晶温度时刚好达到固相线。");
        finish([constituent(ids[endpoint])],"二元共晶温度下的该固溶体端点只剩固相。");
        return;
      }
      if(!atBinary)grow(matrix,node.t,node.point,"初晶析出，末段残液到达二元共晶成分。");
      add("二元共晶",reaction(line),"在二元共晶温度，残液全部转化成两种固相。",node.t,
        {branch:line,tie,plateau:true,invariant:node.name});
      remember("二元共晶（"+label(ids)+"）",ids,"("+label(ids)+")");
      finish(pairParts(),"二元共晶反应终凝。",{tie:tie.slice(0,2)});
      return;
    }
    const product=1-parent,productPhase=ids[product];
    const reacts=range(x,...segment.map(project))&&Math.abs(x-l)>projectionEps&&Math.abs(x-ab[parent])>projectionEps;
    matrix=reacts?line.consumes:range(x,ab[parent],l)&&!atBinary?line.consumes:
      ((x-ab[parent])*(l-ab[parent])<0?line.consumes:productPhase);
    add("液态冷却","L","总成分位于 "+symbols[p]+symbols[q]+" 二元边。",atBinary?node.t:courseLiquidus(model,bulk,matrix));
    if(projectionSame(bulk,tie[parent])){
      grow(matrix,node.t,node.point,"冷却到包晶温度时刚好达到固相线。");
      finish([constituent(matrix)],"二元包晶温度下的该固溶体端点只剩固相。");
      return;
    }
    if(!reacts){finishPrimary(matrix,atBinary?"全液态抵达二元包晶成分，缺少 "+phases[line.consumes]+"，由产物侧匀晶。":
      "残液在模型的液固两相区内结晶。");return;}
    grow(matrix,node.t,node.point,"初晶析出，残液抵达二元包晶成分。");
    const noLiquid=range(x,ab[parent],ab[product]);
    const same=Math.abs(x-ab[product])<=projectionEps;
    const left=(x-ab[product])/(l-ab[product]);
    add("二元包晶",reaction(line),same?"L 与 "+phases[matrix]+" 同时耗尽。":noLiquid?
      "液相先耗尽，保留部分 "+phases[matrix]+"。":phases[matrix]+" 先耗尽，仍有残液 "+perc(left)+"。",node.t,
      {branch:line,tie,exitTie:noLiquid?null:[tie[product],tie[2]],plateau:true,invariant:node.name,
        liquidFraction:noLiquid?0:left,peritecticLiquid:!noLiquid});
    remember("包晶形成的 "+phases[productPhase],[productPhase]);
    if(noLiquid)finish(pairParts(),"在二元包晶温度终凝。",{tie:tie.slice(0,2)});
    else{
      lastExit={fraction:left,peritectic:true};
      finishPrimary(productPhase,"残液继续析出包晶产物 "+phases[productPhase]+"。");
    }
  }

  function solidCooling(){
    const low=courseSolidCell(cold,bulk);
    const retained=solids.filter(part=>low.ids.includes(part.id));
    const mother=retained.reduce((largest,part)=>part.fraction>(largest?.fraction??0)?part:largest,null);
    const cell=mother&&courseSolidCell(cold,mother.point);
    const products=cell?.ids.filter(id=>id!==mother.id&&low.ids.includes(id))??[];
    const frozen=temperature,freezeRange=frozen-courseColdTemperature;
    const precipitates=[];
    if(!products.length){
      const changed=low.ids.filter(id=>!solids.some(part=>part.id===id));
      add(changed.length?"固态相平衡调整":"固态继续冷却",label(low.ids),changed.length?
        "降温改变了固相平衡。示意截面只给出低温相组合，无法把新相唯一归给某一种母固溶体。":
        "按低温固溶度界线判读，主要母固溶体未出现新的二次析出。",frozen-freezeRange*.55,
        {area:"cold",tie:low.polygon,marker:bulk});
    }
    if(products.length){
      const {id,point}=mother;
      const onsets=products.map(product=>{
        // Interpolate a separate illustrative solvus for each solute in the mother phase.
        const margin=id===1?(product===0?.15:.04):.085;
        const capacity=Math.max(point[product],hot[id][product])+margin;
        const progress=(capacity-point[product])/(capacity-cold[id][product]);
        return {product,progress};
      }).sort((a,b)=>a.progress-b.progress);
      for(let i=0;i<onsets.length;i++){
        const {product,progress}=onsets[i],newPhases=[product];
        if(onsets[i+1]&&Math.abs(onsets[i+1].progress-progress)<projectionEps)newPhases.push(onsets[++i].product);
        const old=precipitates.map(id=>phases[id]+"Ⅱ");
        precipitates.push(...newPhases);
        const oldStructure=[phases[id],...old].join(" + ");
        const newStructure=[phases[id],...precipitates.map(id=>phases[id]+"Ⅱ")].join(" + ");
        const dual=precipitates.length===2;
        const band=dual?cell:courseSolidCells(cold).find(({ids})=>ids.length===2&&ids.includes(id)&&ids.includes(product));
        add(dual?"固态双析":"固态单析",oldStructure+" → "+newStructure,
          "主要母固溶体 "+phases[id]+" 越过示意固溶度线，析出 "+label(newPhases)+"。"+
          (dual?"同一母固溶体累计析出两种二次固溶体。":""),frozen-freezeRange*progress,
          {area:dual?"cold":"single",tie:band.polygon,marker:point,precipitation:precipitates.length});
      }
    }
    const inherited=retained.map(part=>part.id);
    const preserved=history.filter(item=>item.ids.every(id=>inherited.includes(id)));
    const remaining=inherited.filter(id=>!preserved.some(item=>item.ids.includes(id)));
    const groups=[...new Set([...preserved.map(item=>item.group),...remaining.map(id=>phases[id])])];
    groups.push(...precipitates.map(id=>phases[id]+"Ⅱ"),
      ...low.ids.filter(id=>!inherited.includes(id)&&!precipitates.includes(id)).map(id=>phases[id]));
    const origins=[...new Set(preserved.map(item=>item.text))];
    add("最终组织",groups.join(" + "),"低温平衡相为 "+label(low.ids)+"。"+
      (origins.length?"可辨认的凝固组织来源包括"+origins.join("、")+"。":"")+
      (precipitates.length?phases[mother.id]+" 基体内有 "+precipitates.map(id=>phases[id]+"Ⅱ").join("、")+"。Ⅱ 表示固态二次析出。":""),courseColdTemperature,
      {area:"cold",tie:low.polygon,marker:bulk});
  }

  const pure=compositionVertices.findIndex(point=>projectionSame(point,bulk));
  const zero=bulk.findIndex(v=>v<=projectionEps);
  if(pure>=0){
    add("液态冷却","L","该成分位于纯组元顶点。",corners[pure].t);
    add("纯组元结晶","L → "+phases[pure],"在该纯组元的熔点等温结晶。",corners[pure].t,{plateau:true,invariant:symbols[pure]});
    finish([constituent(pure)],"纯组元全部凝固。");
  }else if(zero>=0)binary(zero);
  else{
    const spans=lines.flatMap(line=>courseSpans(line,bulk));
    const pSpan=spans.find(span=>span.line.to===P&&span.end>=1-projectionEps&&span.leave[2]>courseFractionEps&&
      reactants.every(id=>span.leave[span.line.pair.indexOf(id)]>courseFractionEps));
    const diagonal=ternaryPeritectic?null:projectionParameter(bulk,hot[0],P.point);
    const atP=projectionSame(bulk,P.point);
    const onLine=lines.find(line=>projectionParameter(bulk,line.from.point,line.to.point)!==null);
    matrix=fields.find(field=>projectionFieldContains(field,bulk)).phase;
    if(atP)matrix=products[0];
    else if(onLine&&onLine.consumes!==null)matrix=onLine.pair.find(id=>id!==onLine.consumes);
    const hasReactant=span=>{
      const i=span.line.pair.indexOf(span.line.consumes);
      return i<0||span.enter[i]>courseFractionEps;
    };
    const canEnter=span=>{
      const i=span.line.pair.indexOf(matrix);
      if(i<0||span.enter[2]<=courseFractionEps||span.enter[1-i]>courseFractionEps||
        !hasReactant(span)||at(span.line,span.start)>temperature+projectionEps)return false;
      if(!lastExit)return true;
      const nextLiquid=courseTie(span.line,span.start)[2];
      // The intervening L + S path keeps the same solid and spends, rather than creates, liquid.
      return span.enter[2]<=lastExit.fraction+courseFractionEps&&
        projectionFieldContains(fields[matrix],projectionMix(liquid,nextLiquid,.5));
    };
    const atOut=()=>spans.find(span=>span.line===selectedOutlet&&span.start<projectionEps&&hasReactant(span));
    let first=pSpan??spans.filter(canEnter).sort((a,b)=>at(b.line,b.start)-at(a.line,a.start))[0];
    if(pSpan){
      const live=pSpan.line.pair.filter((_,i)=>pSpan.enter[i]>courseFractionEps);
      if(live.length===1)matrix=live[0];
    }
    const startT=courseLiquidus(model,bulk,matrix);
    add("液态冷却","L","液相成分等于合金总成分，合金总成分标记始终固定。",Math.max(startT,first?at(first.line,first.start):0));
    if(diagonal!==null&&diagonal>projectionEps&&diagonal<1-projectionEps&&!pSpan){
      grow(0,P.t,P.point,"α 与剩余液相沿 a′P 连线抵达不变反应温度。");
      first=null;
      if(invariant([1-diagonal,0,diagonal],lines[0])==="out")first=atOut();
    }
    const visited=new Set();
    while(first&&!solids.length){
      visited.add(first);
      const next=follow(first);
      if(next==="solid")break;
      first=next==="out"?atOut():
        spans.filter(span=>!visited.has(span)&&canEnter(span)).sort((a,b)=>at(b.line,b.start)-at(a.line,a.start))[0];
    }
    if(!solids.length){
      const exact=onLine&&onLine.consumes!==null;
      const reason=history.length?"已离开三相平衡线，剩余液相处在单固相结晶区。":
        atP?"全液态抵达 P，由产物侧继续凝固。":
        exact?"初始成分位于包晶线，先按产物侧的液固平衡冷却。":
        "沿初晶区的液固两相路径冷却，在到达下一条反应线前终凝。";
      finishPrimary(matrix,reason);
    }
  }
  solidCooling();
  return steps;
}

const courseRegionMeshes=new WeakMap();
const courseRegionFlags={single:8,double:16,directOverlap:32};

function courseReactionRegions(model,steps){
  let mask=0,precipitation=0;
  for(const {branch} of courseReactionSteps(steps))mask|=1<<model.lines.indexOf(branch);
  for(const step of steps){
    precipitation=Math.max(precipitation,step.precipitation??0);
  }
  const overlap=courseOverlappingGrooves(model,steps);
  if(overlap&&!overlap.viaP)mask|=courseRegionFlags.directOverlap;
  return mask|(precipitation===2?courseRegionFlags.double:precipitation===1?courseRegionFlags.single:0);
}

function courseRegionMesh(model){
  if(courseRegionMeshes.has(model))return courseRegionMeshes.get(model);
  const n=40;
  const evaluated=new Map(),layers=new Map();
  function sample(point){
    const key=point.map(v=>v.toFixed(8)).join(",");
    if(evaluated.has(key))return evaluated.get(key);
    // Evaluate the interior limit on the three edges of the ternary projection.
    const interior=point.some(v=>v<=projectionEps)?projectionMix(point,[1/3,1/3,1/3],1e-5):point;
    const node={point,mask:courseReactionRegions(model,projectionCourseTrace(model,interior))};
    evaluated.set(key,node);
    return node;
  }
  const nodes=Array.from({length:n+1},(_,a)=>Array.from({length:n-a+1},(_,b)=>sample([a/n,b/n,(n-a-b)/n])));
  const faces=[];
  for(let a=0;a<n;a++)for(let b=0;b<n-a;b++){
    faces.push([nodes[a][b],nodes[a+1][b],nodes[a][b+1]]);
    if(b<n-a-1)faces.push([nodes[a+1][b],nodes[a+1][b+1],nodes[a][b+1]]);
  }
  const mesh={faces,sample,layers};
  courseRegionMeshes.set(model,mesh);
  return mesh;
}

function courseRegionGeometry(model,key,contains){
  const {faces,sample,layers}=courseRegionMesh(model);
  if(layers.has(key))return layers.get(key);
  const polygons=[],contours=[];
  const between=(a,b)=>sample(projectionMix(a.point,b.point,.5));
  function limit(inside,outside){
    for(let i=0;i<6;i++){
      const middle=between(inside,outside);
      if(contains(middle.mask))inside=middle;
      else outside=middle;
    }
    return inside.point;
  }
  function addIfInside(polygon){
    const center=polygon[0].map((_,i)=>polygon.reduce((sum,point)=>sum+point[i],0)/polygon.length);
    if(!contains(sample(center).mask))return false;
    polygons.push(polygon);
    return true;
  }
  function add(face,refine){
    const hits=face.map(node=>contains(node.mask));
    if(!hits.some(Boolean))return;
    if(hits.every(Boolean)&&addIfInside(face.map(node=>node.point)))return;
    if(refine){
      const a=between(face[0],face[1]),b=between(face[1],face[2]),c=between(face[2],face[0]);
      add([face[0],a,c],false);add([a,face[1],b],false);
      add([c,b,face[2]],false);add([a,b,c],false);
      return;
    }
    const polygon=[],crossings=[];
    for(let i=0;i<face.length;i++){
      const j=(i+1)%face.length;
      if(hits[i])polygon.push(face[i].point);
      if(hits[i]!==hits[j]){
        const boundary=hits[i]?limit(face[i],face[j]):limit(face[j],face[i]);
        polygon.push(boundary);
        crossings.push(boundary);
      }
    }
    if(polygon.length>=3&&!hits.every(Boolean)&&addIfInside(polygon)&&crossings.length===2)contours.push(crossings);
  }
  for(const face of faces)add(face,true);
  const geometry={polygons,contours};
  layers.set(key,geometry);
  return geometry;
}
