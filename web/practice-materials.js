"use strict";

const binaryModels = {
  iso: {name:"匀晶", boundaries:[
    [[0,1050],[50,1180],[100,1350]], [[0,1050],[50,1090],[100,1350]],
  ]},
  eutectic: {name:"共晶", reaction:{t:720,endpoints:[14,45,83],condition:[14,83],text:"L → α + β"}, boundaries:[
    [[0,1200],[45,720],[100,1100]], [[0,1200],[14,720]], [[83,720],[100,1100]],
    [[4,400],[14,720]], [[83,720],[93,400]],
  ]},
  peritectic: {name:"包晶", reaction:{t:850,endpoints:[18,36,58],condition:[18,58],text:"L + α → β"}, boundaries:[
    [[0,1300],[58,850],[100,700]], [[0,1300],[18,850]], [[36,850],[100,700]],
    [[7,400],[18,850]], [[24,400],[36,850]],
  ]},
};
const binaryColors = {α:"#d8bf85", β:"#78b2aa", L:"#9bbad6", E:"#ab83a8"};

function binaryInterpolate(points, value, queryIndex) {
  const segment = points.slice(1).map((b,i) => [points[i], b]).find(([a,b]) =>
    value >= Math.min(a[queryIndex],b[queryIndex]) && value <= Math.max(a[queryIndex],b[queryIndex]));
  if (!segment) {
    const end = Math.abs(value-points[0][queryIndex]) < Math.abs(value-points.at(-1)[queryIndex]) ? points[0] : points.at(-1);
    return end[1-queryIndex];
  }
  const [a,b] = segment, i = 1-queryIndex;
  const f = (value-a[queryIndex])/(b[queryIndex]-a[queryIndex]);
  return a[i] + f*(b[i]-a[i]);
}

function binaryState(kind, carbon, temperature, allowInvariant = true) {
  const model = binaryModels[kind], [liquidus, alphaSolidus, betaSolidus, alphaSolvus, betaSolvus] = model.boundaries;
  const single = name => ({name, phases:[[name,1]]});
  const pure = binaryPureReaction(kind,carbon);
  if (allowInvariant && pure?.t === temperature) {
    const after = single(pure.solid);
    return {name:"L + "+pure.solid,invariant:pure,before:single("L"),after,phases:after.phases};
  }
  const tie = (left, right, a, b) => {
    if (carbon <= a + 1e-8) return single(left);
    if (carbon >= b - 1e-8) return single(right);
    const fraction = (b-carbon)/(b-a);
    return {name:left+" + "+right, phases:[[left,fraction],[right,1-fraction]], tie:[a,b]};
  };
  const cut = line => binaryInterpolate(line, temperature, 1);
  if (kind === "iso") {
    if (temperature <= 1050) return single("α");
    if (temperature >= 1350) return single("L");
    return tie("L","α",cut(liquidus),cut(alphaSolidus));
  }
  const {reaction} = model;
  if (allowInvariant && temperature === reaction.t && carbon > reaction.condition[0] && carbon < reaction.condition[1]) {
    const before = binaryState(kind,carbon,temperature+1e-6,false);
    const after = binaryState(kind,carbon,temperature-1e-6,false);
    return {name:"L + α + β", invariant:reaction, before, after, phases:after.phases};
  }
  if (kind === "eutectic") {
    if (temperature <= reaction.t) return tie("α","β",cut(alphaSolvus),cut(betaSolvus));
    if (carbon < 45 && temperature < 1200) return tie("α","L",cut(alphaSolidus),cut(liquidus.slice(0,2)));
    if (carbon > 45 && temperature < 1100) return tie("L","β",cut(liquidus.slice(1)),cut(betaSolidus));
    return single("L");
  }
  if (temperature > reaction.t) {
    if (temperature >= 1300) return single("L");
    return tie("α","L",cut(alphaSolidus),cut(liquidus.slice(0,2)));
  }
  const betaLeft = cut(betaSolvus);
  if (carbon < betaLeft) return tie("α","β",cut(alphaSolvus),betaLeft);
  if (temperature <= 700) return single("β");
  return tie("β","L",cut(betaSolidus),cut(liquidus.slice(1)));
}

function binaryPureReaction(kind, carbon) {
  if (carbon !== 0 && carbon !== 100) return null;
  const t = binaryInterpolate(binaryModels[kind].boundaries[0], carbon, 0);
  const solid = carbon === 0 || kind === "iso" ? "α" : "β";
  return {t,solid,text:"L → "+solid,endpoints:[carbon]};
}

function binaryConstituents(kind, carbon, temperature, state) {
  if (kind === "eutectic" && temperature <= 720 && carbon > 14 && carbon < 83) {
    const primary = carbon < 45 ? "α" : "β";
    const eutectic = carbon <= 45 ? (carbon - 14)/(45 - 14) : (83-carbon)/(83-45);
    return {label: `${eutectic < 1 ? "初生 "+primary+" "+(100*(1-eutectic)).toFixed(3)+"% + " : ""}共晶组织 (α + β) ${(100*eutectic).toFixed(3)}%（按通过共晶温度时计）`,
      tiles: [[primary,1-eutectic],["E",eutectic]]};
  }
  if (kind === "peritectic" && temperature <= 850 && carbon > 18 && carbon < 58) {
    const onlyBeta = state.phases.length === 1 && state.phases[0][0] === "β";
    const tail = carbon < 36
      ? (onlyBeta ? "液相先耗尽，继续冷却时保留的 α 已溶入单相 β" : "液相先耗尽，平台后保留 α")
      : carbon > 36
        ? (onlyBeta ? "α 先耗尽，平台后保留液相，继续冷却时已全部转为 β" : "α 先耗尽，平台后保留液相，继续冷却时析出 β")
        : "α 和液相同时耗尽，平台结束时全部转为 β";
    return {label:"形成包晶 β。"+tail+"。圆截面按当前相组成着色。",tiles:state.phases};
  }
  return {label:"圆截面按当前相组成着色。",tiles:state.phases};
}

function binaryCooling(kind, carbon) {
  const model = binaryModels[kind];
  const candidates = [1400,400];
  for (const line of model.boundaries) {
    for (let i = 1; i < line.length; i++) {
      const a=line[i-1],b=line[i];
      if (carbon >= Math.min(a[0],b[0]) && carbon <= Math.max(a[0],b[0])) {
        candidates.push(binaryInterpolate([a,b],carbon,0));
      }
    }
  }
  const invariant = model.reaction;
  const hold = binaryPureReaction(kind,carbon) ??
    (invariant && carbon > invariant.condition[0] && carbon < invariant.condition[1] ? invariant : null);
  if (hold) candidates.push(hold.t);
  const events = [...new Set(candidates)].sort((a,b)=>b-a).filter(t => {
    if (t === 1400 || t === 400 || t === hold?.t) return true;
    return binaryState(kind,carbon,t+.001,false).name !== binaryState(kind,carbon,t-.001,false).name;
  });
  const markers = [];
  const points = [[0,1400]];
  let time = 0;
  for (let i = 1; i < events.length; i++) {
    const t = events[i], prev = events[i-1];
    const band = binaryState(kind,carbon,(prev+t)/2);
    time += (prev-t)*(band.name.includes("L +") || band.name.includes("+ L") ? 1.7 : 1);
    points.push([time,t]);
    if (t === hold?.t) {
      time += 95;
      points.push([time,t]);
      markers.push({time:time-47.5,t,label:hold.text,platform:true});
    } else if (t > 400) {
      const a = binaryState(kind,carbon,t+.001,false).name, b = binaryState(kind,carbon,t-.001,false).name;
      markers.push({time,t,label:a+" → "+b});
    }
  }
  return {points,markers,time};
}

function binaryDrawSection(canvas, tiles) {
  const plot = diffOpenPlot(canvas);
  if (!plot) return;
  const {ctx,width,height} = plot;
  const radius = Math.min(width,height)*0.425, cx = width/2, cy=height/2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx,cy,radius,0,Math.PI*2);
  ctx.clip();
  const grains = Array.from({length:28}, (_,i) => {
    const angle = i*2.3999632297;
    const r = Math.sqrt((i+.5)/28);
    return [r*Math.cos(angle),r*Math.sin(angle),i];
  });
  const size=2.4;
  for (let y=-radius; y<radius; y+=size) {
    for (let x=-radius; x<radius; x+=size) {
      const u=x/radius,v=y/radius;
      if (u*u+v*v>1.02) continue;
      let first=Infinity, second=Infinity, grain;
      for (const [a,b,i] of grains) {
        const distance=(u-a)**2+(v-b)**2;
        if (distance<first) {second=first; first=distance; grain=i;}
        else if (distance<second) second=distance;
      }
      if (tiles.length>1 || tiles[0][0]!=="L") {
        if (second-first<0.009) {ctx.fillStyle="#f6f5ed";ctx.fillRect(cx+x,cy+y,size+.25,size+.25);continue;}
      }
      const choose=((grain*17)%28+.5)/28;
      const token=tiles.length===1 || choose < tiles[0][1] ? tiles[0][0] : tiles[1][0];
      ctx.fillStyle = token==="E" ? binaryColors[(Math.floor((x+y*.55+grain*7)/4)%2===0)?"α":"β"] : binaryColors[token];
      ctx.fillRect(cx+x,cy+y,size+.25,size+.25);
    }
  }
  ctx.restore();
  ctx.strokeStyle="#637971";
  ctx.lineWidth=1.6;
  ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.stroke();
}

practiceLabs.binary = {
  title:"二元相图、冷却曲线与组织",
  parent:"materials",
  markup:`
  <section class="practice-card">
    <h2>选取成分与温度</h2>
    <p class="practice-note">三个虚拟二元体系，共用 B 组分质量百分数。点左图选成分和温度，或点冷却曲线选温度。</p>
    <div class="practice-controls">
      <label>相图<select id="binary-kind"><option value="iso">匀晶 · 完全固溶</option><option value="eutectic" selected>共晶</option><option value="peritectic">包晶</option></select></label>
      <label>总成分 <output id="binary-c-label"></output><input id="binary-c" type="range" min="0" max="100" step="0.1" value="33"></label>
      <label>温度 <output id="binary-t-label"></output><input id="binary-t" type="range" min="400" max="1400" step="1" value="650"></label>
    </div>
    <div class="practice-grid">
      <canvas class="practice-chart practice-pick" id="binary-phase" role="img" aria-label="二元相图与等温连线"></canvas>
      <canvas class="practice-chart practice-pick" id="binary-cooling" role="img" aria-label="所选成分的示意冷却曲线"></canvas>
    </div>
    <p class="practice-status" id="binary-readout" role="status"></p>
  </section>
  <div class="practice-grid">
    <section class="practice-card"><h2>冷却阶段与杠杆定律</h2>
      <div class="practice-table-wrap"><table class="practice-table"><thead><tr><th>温度 / ℃</th><th>反应或相区变化</th></tr></thead><tbody id="binary-events"></tbody></table></div>
      <p id="binary-lever" class="practice-status"></p>
      <p class="practice-note">相变平台示意恒温反应。时间轴采用相对刻度，曲线用于识别阶段。</p>
    </section>
    <section class="practice-card"><h2>圆形截面与组织组成</h2>
      <canvas class="practice-chart binary-section" id="binary-section" role="img" aria-label="当前组织的圆形教学示意"></canvas>
      <p class="practice-note" id="binary-organ"></p>
      <p class="practice-note">米色 α · 青色 β · 蓝色 L · 条带表示共晶组织。</p>
      <p class="practice-note"><a href="https://ocw.mit.edu/courses/3-091sc-introduction-to-solid-state-chemistry-fall-2010/pages/solid-solutions/34-binary-phase-diagrams-complete-solubility/" target="_blank" rel="noopener noreferrer">MIT · 二元相图</a></p>
    </section>
  </div>`,
  mount() {
    const type=pId("binary-kind"), composition=pId("binary-c"), temp=pId("binary-t");
    const phaseCanvas=pId("binary-phase"), coolingCanvas=pId("binary-cooling"), sectionCanvas=pId("binary-section");
    let phaseAxes, coolingAxes, coolingData;

    function paint() {
      const kind=type.value, c=composition.valueAsNumber, T=temp.valueAsNumber, model=binaryModels[kind];
      const state=binaryState(kind,c,T), organ=binaryConstituents(kind,c,T,state);
      coolingData=binaryCooling(kind,c);
      phaseAxes=pPlot(phaseCanvas,{xMin:0,xMax:100,yMin:400,yMax:1400,xLabel:"wt% B",yLabel:model.name+"相图 / ℃"});
      coolingAxes=pPlot(coolingCanvas,{xMin:0,xMax:1,yMin:400,yMax:1400,xLabel:"相对时间",yLabel:"温度 / ℃",xTicks:[0,.25,.5,.75,1]});
      if (phaseAxes) {
        for (const line of model.boundaries) phaseAxes.line(practiceColors.green,line,2);
        if (model.reaction) phaseAxes.line(practiceColors.purple,model.reaction.condition.map(x=>[x,model.reaction.t]),2);
        phaseAxes.line(practiceColors.blue,[[c,400],[c,1400]],1,[4,4]);
        phaseAxes.line(practiceColors.orange,[[0,T],[100,T]],1,[4,4]);
        const endpoints=state.invariant?.endpoints ?? state.tie;
        if (endpoints) {
          phaseAxes.line(practiceColors.orange,[[endpoints[0],T],[endpoints.at(-1),T]],3);
          for(const x of endpoints) phaseAxes.dot(x,T,practiceColors.orange);
        }
        phaseAxes.dot(c,T,practiceColors.blue);
        const samples = kind==="iso" ? [[20,1300],[49,1135],[68,820]] : kind==="eutectic"
          ? [[45,1190],[18,848],[73,832],[6,735],[92,717],[55,576]]
          : [[69,1040],[31,986],[8,864],[43,788],[79,763],[40,560],[14,604]];
        for (const [x,y] of samples) {
          diffText(phaseAxes.ctx,binaryState(kind,x,y).name,phaseAxes.x(x),phaseAxes.y(y), "#526864","center");
        }
      }
      if (coolingAxes) {
        coolingAxes.line(practiceColors.green,coolingData.points.map(([x,y])=>[x/coolingData.time,y]),2.3);
        for(const marker of coolingData.markers) coolingAxes.dot(marker.time/coolingData.time,marker.t,practiceColors.purple,3.5);
        const plateau = coolingData.markers.find(mark=>mark.t===T && mark.platform);
        const time = plateau?.time ?? binaryInterpolate(coolingData.points, T, 1);
        coolingAxes.dot(time/coolingData.time,T,practiceColors.orange);
      }
      binaryDrawSection(sectionCanvas,organ.tiles);
      pWrite("binary-c-label",c.toFixed(1)+" wt% B");
      pWrite("binary-t-label",T+" ℃");
      pWrite("binary-readout",state.invariant ? state.invariant.text+" · 平台前 "+state.before.name+" · 平台后 "+state.after.name+"。平台上的相量随反应进度改变。"
        : state.name+" · "+state.phases.map(([name,f])=>name+" "+(100*f).toFixed(3)+"%").join(" · "));
      if (state.tie) {
        const [a,b]=state.tie, [left,right]=state.phases;
        pWrite("binary-lever",`系线端点 ${a.toFixed(3)} 与 ${b.toFixed(3)} wt% B。w(${left[0]}) = (${b.toFixed(3)} − ${c.toFixed(3)}) / (${b.toFixed(3)} − ${a.toFixed(3)}) = ${(100*left[1]).toFixed(3)}%。w(${right[0]}) = 1 − w(${left[0]}) = ${(100*right[1]).toFixed(3)}%。`);
      } else pWrite("binary-lever",state.invariant ? "这一帧的圆截面按平台结束侧示意。" : "该温度和成分落在单相区。");
      pWrite("binary-organ",organ.label);
      pId("binary-events").innerHTML=coolingData.markers.map(({t,label})=>`<tr><td>${t.toFixed(1)}</td><td>${label}</td></tr>`).join("") ||
        "<tr><td colspan='2'>从高温降到当前图下限，未进入新的相区。</td></tr>";
    }
    for(const field of [composition,temp]) field.addEventListener("input",paint);
    type.addEventListener("change",paint);
    phaseCanvas.addEventListener("click",event=>{
      const hit=pPointer(event,phaseCanvas,phaseAxes);
      if(hit?.inside){composition.value=hit.x.toFixed(1);temp.value=Math.round(hit.y);paint();}
    });
    coolingCanvas.addEventListener("click",event=>{
      const hit=pPointer(event,coolingCanvas,coolingAxes);
      if(hit?.inside){temp.value=Math.round(binaryInterpolate(coolingData.points,hit.x*coolingData.time,0));paint();}
    });
    pWatch(paint,phaseCanvas,coolingCanvas,sectionCanvas);
  },
};

const fitCases = {
  A:{c0:.2,cs:.95,hours:6,d:1.4e-11,depths:[.15,.34,.57,.83,1.12,1.52,1.83]},
  B:{c0:.33,cs:1.18,hours:12,d:7.8e-12,depths:[.19,.42,.68,.92,1.27,1.61,2.03]},
};
const fitNoise=[.028,-.022,.019,-.018,.014,-.008,.007];
const fitDiffusivityText = value => value.toExponential(3) + " m²/s";
function fitProfile(model,x,logD) {
  return model.c0+(model.cs-model.c0)*diffusionErfc(x/1000/(2*Math.sqrt(10**logD*model.hours*3600)));
}
function fitError(model,points,logD) {
  return Math.sqrt(points.reduce((total,[x,y])=>total+(fitProfile(model,x,logD)-y)**2,0)/points.length);
}
function fitOptimal(model,points) {
  let lo=-15, hi=-8;
  for(let i=0;i<75;i++){
    const a=(2*lo+hi)/3, b=(lo+2*hi)/3;
    if(fitError(model,points,a)>fitError(model,points,b))lo=a;
    else hi=b;
  }
  return (lo+hi)/2;
}

practiceLabs.fit = {
  title:"用渗碳数据反求扩散系数",
  parent:"materials",
  markup:`
  <section class="practice-card">
    <h2>比较一个测点和整条曲线</h2>
    <p class="practice-note">按恒表面浓度、半无限体、常 D 生成两组教学测点。勾选误差后位置固定，碳含量按给定偏差扰动。</p>
    <div class="practice-controls">
      <label>数据<select id="fit-case"><option>A</option><option>B</option></select></label>
      <label>单点法<select id="fit-point"></select></label>
    </div>
    <div class="practice-actions">
      <label><input type="checkbox" id="fit-noise" checked> 加入测量误差</label>
      <button class="primary" id="fit-run" type="button">拟合全部测点</button>
    </div>
    <p id="fit-conditions" class="practice-note"></p>
    <label class="practice-note" for="fit-trial">试算 log₁₀ D<input id="fit-trial" type="range" min="-15" max="-8" step="any" value="-11"></label>
    <canvas class="practice-chart practice-pick" id="fit-plot" role="img" aria-label="渗碳测点与拟合曲线"></canvas>
    <p id="fit-trial-result" class="practice-status" role="status"></p>
    <p id="fit-compare" class="practice-status" role="status"></p>
  </section>
  <section class="practice-card">
    <h2>测点与拟合依据</h2>
    <div class="practice-table-wrap"><table class="practice-table">
      <thead><tr><th>测点</th><th>深度 / mm</th><th>测得碳含量 / wt% C</th><th>试算残差 / wt% C</th></tr></thead><tbody id="fit-table"></tbody>
    </table></div>
    <p class="practice-note">模型 C = C₀ + (Cₛ − C₀) erfc[x/(2√Dt)]。单点法代一个测点求 D。全点法在 log₁₀ D 方向搜索，使各点浓度残差的均方根 RMSE 最小。教学测点把 C₀、Cₛ 和保温时间视为已知量。</p>
    <p class="practice-note"><a href="https://ocw.mit.edu/courses/3-091sc-introduction-to-solid-state-chemistry-fall-2010/pages/reactions-and-kinetics/24-diffusion/" target="_blank" rel="noopener noreferrer">MIT · 渗碳扩散解</a></p>
    <p class="practice-note"><a href="index.html#data-diffusion" target="_top">对照论文渗碳剖面 ↗</a></p>
  </section>`,
  mount() {
    const canvas=pId("fit-plot"), picker=pId("fit-point"), trial=pId("fit-trial");
    let model,points,axes,fitShown=false;
    function paint() {
      const selected=Number(picker.value), log=trial.valueAsNumber;
      const point=points[selected], single=fitOptimal(model,[point]);
      const xmax=points.at(-1)[0]*1.1;
      axes=pPlot(canvas,{xMin:0,xMax:xmax,yMin:0,yMax:1.3,xLabel:"深度 / mm",yLabel:"wt% C"});
      if(axes){
        axes.line(practiceColors.green,pSeries(0,xmax,x=>fitProfile(model,x,log)),2.3);
        axes.line(practiceColors.purple,pSeries(0,xmax,x=>fitProfile(model,x,single)),1.55,[4,4]);
        points.forEach(([x,y],i)=>axes.dot(x,y,i===selected?practiceColors.orange:practiceColors.blue, i===selected?5:3.8));
      }
      pWrite("fit-trial-result",`实线 D = ${fitDiffusivityText(10**log)}，全点 RMSE = ${fitError(model,points,log).toFixed(4)} wt% C。`);
      pWrite("fit-compare",`紫色虚线 · 单点 D = ${fitDiffusivityText(10**single)}，全点 RMSE = ${fitError(model,points,single).toFixed(4)} wt% C。`+
        (fitShown?` 全点最优 D = ${fitDiffusivityText(10**fitOptimal(model,points))}。模拟数据参考 D = ${fitDiffusivityText(model.d)}。`:""));
      pId("fit-table").innerHTML=points.map(([x,y],i)=>`<tr><td>${i+1}${selected===i?" · 已选":""}</td><td>${x.toFixed(2)}</td><td>${y.toFixed(4)}</td><td>${(y-fitProfile(model,x,log)).toFixed(4)}</td></tr>`).join("");
    }
    function load() {
      model=fitCases[pId("fit-case").value];
      points=model.depths.map((x,i)=>[x,fitProfile(model,x,Math.log10(model.d))+(pId("fit-noise").checked?fitNoise[i]:0)]);
      picker.innerHTML=points.map(([x],i)=>`<option value="${i}">测点 ${i+1} · ${x.toFixed(2)} mm</option>`).join("");
      picker.value=2;
      fitShown=false;
      pWrite("fit-conditions",`C₀ = ${model.c0.toFixed(2)} wt% C · Cₛ = ${model.cs.toFixed(2)} wt% C · 保温 ${model.hours} h`);
      paint();
    }
    picker.addEventListener("change",paint);
    trial.addEventListener("input",()=>{fitShown=false;paint();});
    pId("fit-run").addEventListener("click",()=>{trial.value=fitOptimal(model,points);fitShown=true;paint();});
    pId("fit-case").addEventListener("change",load);
    pId("fit-noise").addEventListener("change",load);
    canvas.addEventListener("click",event=>{
      const hit=pPointer(event,canvas,axes);
      if(!hit?.inside)return;
      picker.value=points.reduce((best,[x],i)=>Math.abs(x-hit.x)<Math.abs(points[best][0]-hit.x)?i:best,0);
      paint();
    });
    load();
    pWatch(paint,canvas);
  },
};
