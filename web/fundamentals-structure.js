"use strict";

function fDrawGrains(canvas,transformed,recovery,count=26){
  const plot=diffOpenPlot(canvas);
  if(!plot)return;
  const {ctx,width,height}=plot;
  const left=11,top=12,w=width-22,h=height-38,aspect=w/h;
  const oldSites=fGrainSites(26,aspect/3.2);
  const newSites=fGrainSites(count,aspect);
  const columns=Math.ceil(w/2),rows=Math.ceil(h/2);
  const cells=Array.from({length:columns*rows},(_,i)=>{
    const x=(i%columns+.5)/columns,y=(Math.floor(i/columns)+.5)/rows;
    const old=transformed<1?fNearestGrain(x,y,oldSites,aspect/3.2).index:0;
    const fresh=transformed>0?fNearestGrain(x,y,newSites,aspect):null;
    const weight=fresh?0.74+0.52*((((fresh.index*2654435761)>>>0)%97)/96):1;
    return {old,fresh,score:fresh?fresh.distance*weight:Infinity};
  });
  // Increase the growth radius around distributed nuclei until the sketch covers the model fraction.
  let cutoff=transformed===1?Infinity:-Infinity;
  if(transformed>0&&transformed<1){
    const scores=cells.map(cell=>cell.score).sort((a,b)=>a-b);
    cutoff=scores[Math.ceil(transformed*cells.length)-1];
  }
  const labels=cells.map(({old,fresh,score})=>fresh&&score<=cutoff?fresh.index+oldSites.length:old);
  const oldColors=["#d9bb8c","#ebd0a5","#c6a274","#e2c394"];
  const newColors=["#a9d5c8","#c5e3d7","#91bfb4","#d3e9df"];
  labels.forEach((label,i)=>{
    const column=i%columns,row=Math.floor(i/columns);
    const x=left+Math.round(column*w/columns),xNext=left+Math.round((column+1)*w/columns);
    const y=top+Math.round(row*h/rows),yNext=top+Math.round((row+1)*h/rows);
    const edge=(column>0&&labels[i-1]!==label)||(row>0&&labels[i-columns]!==label);
    const fresh=label>=oldSites.length;
    ctx.fillStyle=edge?"#f8faf7":fresh?newColors[(label-oldSites.length)%4]:oldColors[label%4];
    ctx.fillRect(x,y,xNext-x,yNext-y);
    if(!fresh&&!edge&&(column*5+row*11)%31<4*(1-recovery)){
      ctx.fillStyle="#79664e";ctx.fillRect(x+.6,y+1,2.4,.8);
    }
  });
  const caption=transformed===0?"冷加工 · 拉长晶粒":transformed<1?"棕色 · 变形晶粒    绿色 · 再结晶晶粒":"再结晶后 · 等轴晶粒";
  diffText(ctx,caption,left,height-9);
  canvas.setAttribute("aria-label",caption+"，再结晶分数 "+fPct(transformed));
}

fundamentalsPages.annealing={
  title:"冷加工、回复与再结晶",
  topics:[
    {
      title:"冷轧与等温退火",
      intro:"先选冷轧压下率，再选温度和保温时间。绿线记录模型再结晶分数，橙线表示回复进度。",
      inputs:[["reduction","冷轧压下率",20,85,1,60,"%"],["temp","退火温度",610,900,5,780,"℃"],
        ["seconds","保温时间",0,1800,5,80,"s"]],
      charts:["回复与再结晶随保温演变","组织截面示意"],
      derivation:`<p class="fundamentals-formula">X = 1 − exp[−ln(2)(t/t₀.₅)ⁿ]，n = 1.65<br>t₀.₅ = 78 s · (60/压下率)¹·⁴⁵ · exp[(125 kJ/mol)/R(1/T − 1/1053.15 K)]</p>
        <p>用 JMAK 型曲线演示新晶粒分数。右图示意分散形核、新晶粒长大与相遇，绿色区域随计算分数扩大。回复可与再结晶重叠。不同材料的形核位置取决于原组织和变形方式。</p>
        <p><a href="https://ocw.mit.edu/courses/3-40j-physical-metallurgy-fall-2009/MIT3_40JF09_lec1011.pdf" target="_blank" rel="noopener noreferrer">MIT · 回复、再结晶及长大</a> · <a href="index.html#heat" target="_top">热处理 · 冷轧 IF 钢案例</a></p>`,
      exercise:"<p>固定温度，比较 40% 和 70% 压下率达到一半再结晶所需的时间。再把保温时间调回 0，两者都从拉长晶粒开始。长时间且再结晶接近完成后，切换「晶粒长大」继续观察。</p>",
      draw([chart,sketch],{reduction,temp,seconds}){
        const model=fAnnealing(reduction,temp,seconds);
        const end=Math.max(160,seconds*1.10,model.t95*1.35);
        const axes=fAxes(chart,0,end,0,100,"保温时间 / s","分数 / %");
        if(axes){
          axes.line(fColors.green,pSeries(0,end,t=>100*fAnnealing(reduction,temp,t).transformed),2.5);
          axes.line(fColors.orange,pSeries(0,end,t=>100*fAnnealing(reduction,temp,t).recovery),1.9,[5,4]);
          axes.line(fColors.blue,[[seconds,0],[seconds,100]],1,[4,4]);
          axes.dot(seconds,100*model.transformed,fColors.green);
          axes.dot(seconds,100*model.recovery,fColors.orange);
        }
        fDrawGrains(sketch,model.transformed,model.recovery);
        return [["绿线 · 再结晶分数",fPct(model.transformed)],["橙线 · 回复进度",fPct(model.recovery)],
          ["达到一半再结晶",pNumber(model.half)+" s"],["硬度示意",pNumber(model.hardness,3)+" HV"]];
      },
    },
    {
      title:"晶粒长大",
      intro:"从已再结晶的等轴组织出发，调初始粒径与保温时间，观察平均粒径和截面形貌变化。",
      inputs:[["initial","初始平均晶粒直径",7,38,1,16,"μm"],["rate","长大常数 K",0.1,3,0.1,1,"μm²/min"],
        ["minutes","继续保温",0,360,2,120,"min"]],
      charts:["平均晶粒直径","长大后的等轴组织示意"],
      derivation:`<p class="fundamentals-formula">d² − d₀² = Kt</p>
        <p>采用正常晶粒长大的理想抛物律。K 在一次等温算例中固定。真实长大指数可能随界面迁移和第二相阻碍变化。少数晶粒优先生长可表现为异常长大，应检查粒径分布。</p>
        <p><a href="${fBook}" target="_blank" rel="noopener noreferrer">教材目录 · 10.4 晶粒长大</a></p>`,
      exercise:"<p>设 d₀ = 16 μm、K = 1 μm²/min。要长到 20 μm，解得 t = 144 min。试用探针核对，再把 K 加倍，保持同样粒径所需的时间减半。</p>",
      draw([chart,sketch],{initial,rate,minutes}){
        const diameter=t=>Math.sqrt(initial**2+rate*t);
        const axes=fAxes(chart,0,360,0,1.09*diameter(360),"额外保温 / min","平均晶粒直径 / μm");
        if(axes){axes.line(fColors.green,pSeries(0,360,diameter),2.5);axes.dot(minutes,diameter(minutes),fColors.orange);}
        const growth=diameter(minutes)/initial;
        fDrawGrains(sketch,1,1,Math.max(5,Math.round(40/growth**2)));
        return [["当前平均晶粒直径",pNumber(diameter(minutes))+" μm"],["相对初始粒径",pNumber(growth)+" ×"],
          ["d² − d₀²",pNumber(rate*minutes)+" μm²"]];
      },
    },
  ],
};

fundamentalsPages.interfaces={
  title:"界面、晶界与颗粒钉扎",
  topics:[
    {
      title:"小角度晶界",
      intro:"转动两个晶粒，比较位错阵列间距。示意图用竖向中心线表示对称倾侧晶界。",
      inputs:[["angle","两侧取向差 θ",0,15,0.2,6,"°"],["burgers","柏氏矢量大小 b",0.18,0.36,0.001,0.256,"nm"]],
      charts:["相邻晶格与晶界位错阵列","位错间距与取向差"],
      derivation:`<p class="fundamentals-formula">D = b/[2 sin(θ/2)] ≈ b/θ</p>
        <p>用一列同号刃型位错构成小角度对称倾侧晶界。小角近似中 θ 用弧度。取向差很大时，单独位错芯的近似失效。示意图中的位错个数用于比较密度。</p>
        <p><a href="${fBook}" target="_blank" rel="noopener noreferrer">教材目录 · 4.25 小角度晶界</a></p>`,
      exercise:"<p>给定 b = 0.256 nm，比较 3° 和 6°。小角近似给出间距约从 4.89 nm 降到 2.45 nm，位错阵列更密。</p>",
      draw([sketch,chart],{angle,burgers}){
        const spacing=t=>burgers/(2*Math.sin(t*Math.PI/360));
        const plot=diffOpenPlot(sketch);
        if(plot){
          const {ctx,width,height}=plot;
          const center=width/2, top=24,bottom=height-31;
          for(const [side,color] of [[-1,"#bce1d7"],[1,"#e9d2a9"]]){
            ctx.save();ctx.beginPath();ctx.rect(side<0?11:center,top,center-11,bottom-top);ctx.clip();
            ctx.fillStyle=color;ctx.fillRect(0,top,width,bottom-top);
            ctx.translate(center,height/2);ctx.rotate(side*angle*Math.PI/360);
            for(let i=-height;i<height;i+=15)diffLine(ctx,"#6b8279",[[-width,i],[width,i]]);
            ctx.restore();
          }
          diffLine(ctx,"#465c51",[[center,top],[center,bottom]],[4,4]);
          const marks=angle===0?0:Math.max(1,Math.round(angle*.65));
          for(let i=0;i<marks;i++){
            const y=top+(i+1)*(bottom-top)/(marks+1);
            ctx.lineWidth=2;
            diffLine(ctx,fColors.orange,[[center-6,y],[center+6,y]]);
            diffLine(ctx,fColors.orange,[[center,y-8],[center,y]]);
          }
          diffText(ctx,angle===0?"取向相同":"橙色 ⊥ 表示刃型位错",11,height-9);
        }
        const axes=fAxes(chart,.5,15,0,1.1*spacing(.5),"取向差 / °","位错间距 / nm");
        if(axes){
          axes.line(fColors.green,pSeries(.5,15,spacing),2.5);
          if(angle>=.5)axes.dot(angle,spacing(angle),fColors.orange);
        }
        return [["位错间距 D",angle===0?"∞ · 两侧取向一致":pNumber(spacing(angle))+" nm"],
          ["正弦关系中的角度",pNumber(angle*Math.PI/180)+" rad"]];
      },
    },
    {
      title:"迁移与颗粒钉扎",
      intro:"比较曲率推动压力和第二相颗粒的钉扎压力。右图示意晶界受到颗粒阻碍。",
      inputs:[["energy","各向同性晶界能 γ",0.2,1.1,0.05,0.5,"J/m²"],["radius","曲率半径 R",1,20,0.5,6,"μm"],
        ["particle","颗粒半径 r",15,160,1,45,"nm"],["fraction","颗粒体积分数",0,4,0.1,1.4,"%"]],
      charts:["曲率驱动与颗粒钉扎压力","颗粒截面与晶界位置示意"],
      derivation:`<p class="fundamentals-formula">P<sub>驱动</sub> = 2γ/R<br>P<sub>钉扎</sub> ≈ 3fγ/(2r)<br>v = M(P<sub>驱动</sub> − P<sub>钉扎</sub>)，正值时取沿驱动方向</p>
        <p>驱动采用球面曲率，Zener 钉扎采用稀疏球形颗粒、均匀分散的简化估计。当钉扎压力不小于驱动时，沿驱动方向的可用压力取零。右图示意接触与脱钉两种状态，压力差用于判读，晶界形状按定性示意绘制。</p>
        <p><a href="${fBook}" target="_blank" rel="noopener noreferrer">教材目录 · 第 7 章界面</a></p>`,
      exercise:"<p>把体积分数设为零，颗粒的钉扎压力降到零。固定体积分数缩小颗粒，钉扎压力增大。两压力接近时，少量颗粒粗化就可能改变晶界能否通过。</p>",
      draw([chart,sketch],{energy,radius,particle,fraction}){
        const m=fBoundaryMotion(energy,radius,particle,fraction);
        const pressureAt=r=>fBoundaryMotion(energy,radius,r,fraction).pinning/1000;
        const drive=m.curvature/1000;
        const axes=fAxes(chart,15,160,0,1.12*Math.max(drive,pressureAt(15)),"颗粒半径 / nm","压力 / kPa");
        if(axes){
          axes.line(fColors.green,[[15,drive],[160,drive]],2.2);
          axes.line(fColors.orange,pSeries(15,160,pressureAt),2.2,[5,4]);
          axes.dot(particle,m.pinning/1000,fColors.orange);
        }
        const view=diffOpenPlot(sketch);
        if(view){
          const {ctx,width,height}=view,y=height*.55;
          const centers=[width*.18,width*.48,width*.78],r=5+particle/18;
          const pinned=fraction>0&&m.net===0;
          const caption=fraction===0?"无颗粒钉扎":pinned?"颗粒钉扎 · 晶界在颗粒间弓出":"克服钉扎 · 晶界越过颗粒";
          if(fraction>0){
            for(const x of centers)diffDot(ctx,x,y,"#dbbb9e",r);
            if(!pinned)diffLine(ctx,"#839a92",[[10,y],[width-34,y]],[4,4]);
          }
          const attach=y-r;
          const front=fraction>0?attach-25:y;
          ctx.strokeStyle=fColors.green;ctx.lineWidth=2.8;ctx.beginPath();
          if(pinned){
            const [a,b,c]=centers;
            ctx.moveTo(10,attach-16);ctx.quadraticCurveTo(10+(a-10)*.55,attach-16,a,attach);
            ctx.quadraticCurveTo((a+b)/2,attach-38,b,attach);
            ctx.quadraticCurveTo((b+c)/2,attach-38,c,attach);
            ctx.quadraticCurveTo(c+(width-34-c)*.45,attach-16,width-34,attach-16);
          }else{
            ctx.moveTo(10,front);ctx.quadraticCurveTo(width*.46,front-26,width-34,front);
          }
          ctx.stroke();
          const arrow=width-22;
          diffLine(ctx,"#526864",[[arrow,y+12],[arrow,y-48],[arrow-4,y-42]]);
          diffLine(ctx,"#526864",[[arrow,y-48],[arrow+4,y-42]]);
          diffText(ctx,"驱动方向",width-9,y-56,"#526864","right");
          diffText(ctx,caption,width/2,height-18,"#334a48","center");
          sketch.setAttribute("aria-label",caption);
        }
        return [["绿实线 · 曲率压力",pNumber(drive)+" kPa"],["橙虚线 · 钉扎压力",pNumber(m.pinning/1000)+" kPa"],
          ["沿驱动方向的可用压力",pNumber(m.net/1000)+" kPa"],["条件判读",m.net>0?"可克服钉扎":"钉扎可抵消驱动"]];
      },
    },
    {
      title:"三岔口的界面能平衡",
      intro:"两条斜界面的能量相同。改变第三条边界的相对能量，观察界面张力平衡时的角度。",
      inputs:[["ratio","第三条与另外两条的晶界能之比",0.3,2.3,0.01,1,""]],
      charts:["三条界面的张力方向"],
      derivation:`<p class="fundamentals-formula">γ₃ = 2γ cos φ<br>两条斜界面的夹角为 2φ，第三条与任一斜界面的夹角为 180° − φ。</p>
        <p>各向同性时，张力沿各自界面的切向。在图中的对称配置，两个竖直分量抵消。若 γ₃/γ 达到 2，有限张开角消失。</p>
        <p><a href="${fBook}" target="_blank" rel="noopener noreferrer">教材目录 · 7.6 界面与形貌</a></p>`,
      exercise:"<p>设 γ₃ = γ，三个夹角都为 120°。把比值调到 1.5，观察两条斜界面收拢。把比值调过 2，读出有限角度平衡为何消失。</p>",
      draw([canvas],{ratio}){
        const angle=ratio<2?Math.acos(ratio/2):0;
        const view=diffOpenPlot(canvas);
        if(view){
          const {ctx,width,height}=view,cx=width*.5,cy=height*.47;
          const len=Math.min(width*.31,height*.32);
          diffDot(ctx,cx,cy,"#556d62",5);
          for(const [a,color,label,side] of [[Math.PI-angle,fColors.green,"γ",1],[Math.PI+angle,fColors.green,"γ",-1],[0,fColors.orange,"γ₃",0]]){
            const x=cx+Math.cos(a)*len, y=cy+Math.sin(a)*len;
            ctx.lineWidth=3;diffLine(ctx,color,[[cx,cy],[x,y]]);
            ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x,y);
            ctx.lineTo(x-10*Math.cos(a-.43),y-10*Math.sin(a-.43));
            ctx.lineTo(x-10*Math.cos(a+.43),y-10*Math.sin(a+.43));ctx.closePath();ctx.fill();
            const lx=x+Math.cos(a)*14, ly=y+Math.sin(a)*14+side*6*Math.cos(angle);
            ctx.save();ctx.textBaseline="middle";
            diffText(ctx,label,lx,ly,color,"center");
            ctx.restore();
          }
          diffText(ctx,ratio<2?"有限角度张力平衡":"共线极限示意 · 无有限角度平衡",width/2,height-16,"#334a48","center");
        }
        const degrees=angle*180/Math.PI;
        return [["两斜界面之间",ratio<2?pNumber(2*degrees)+"°":"—"],
          ["第三条与任一斜界面",ratio<2?pNumber(180-degrees)+"°":"—"],
          ["三岔口",ratio<2?"存在有限角度平衡":"有限角度平衡消失"]];
      },
    },
  ],
};

const fAgePeak=fRoot(1,35,t=>fAgeHardness(t-.001)-fAgeHardness(t+.001));
const fPrecipitateReferenceRadius=40;
const fCutThreshold=r=>Math.sqrt(r/fPrecipitateReferenceRadius);
const fBypassThreshold=r=>fPrecipitateReferenceRadius/r;

const fAgeCells=(()=>{
  const cells=Array.from({length:48},(_,i)=>i);
  let state=0x13579bdf;
  for(let i=cells.length-1;i>0;i--){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    const j=state%(i+1);
    [cells[i],cells[j]]=[cells[j],cells[i]];
  }
  return cells;
})();
const fAgeHash=(n,seed)=>{
  let h=(n^seed)>>>0;
  h=Math.imul(h^(h>>>16),0x45d9f3b)>>>0;
  h=Math.imul(h^(h>>>16),0x45d9f3b)>>>0;
  return (h^(h>>>16))>>>0;
};

function fDrawAgeParticles(canvas,age){
  const plot=diffOpenPlot(canvas);
  if(!plot)return;
  const {ctx,width,height}=plot;
  const left=14,top=13,w=width-28,h=height-49;
  ctx.fillStyle="#e3efeb";
  ctx.fillRect(left,top,w,h);
  const progress=Math.min(1,age/fAgePeak);
  const coarsening=1+Math.max(0,age-fAgePeak)/24;
  const count=age===0?0:Math.max(1,Math.round(48*Math.sqrt(progress)/coarsening));
  const size=1.6+Math.min(w/8,h/6)*(.05+.1*Math.sqrt(progress))*Math.sqrt(coarsening);
  for(let i=0;i<count;i++){
    const cell=fAgeCells[i%48];
    const jx=.24+.52*((fAgeHash(i,0x243f6a88)&0xffff)/65535);
    const jy=.24+.52*((fAgeHash(i,0x85a308d3)&0xffff)/65535);
    const orient=fAgeHash(i,0xb7e15162)&1;
    const x=left+(cell%8+jx)*w/8;
    const y=top+(Math.floor(cell/8)+jy)*h/6;
    ctx.fillStyle=orient?"#456e80":"#376d60";ctx.beginPath();
    ctx.ellipse(x,y,size,Math.max(.9,size*.24),orient?Math.PI/2:0,0,2*Math.PI);ctx.fill();
  }
  const caption=age===0?"固溶淬火后 · 过饱和固溶体":age<fAgePeak*.9?"欠时效 · 析出物增多并长大":age<=fAgePeak*1.1?"接近峰值时效 · 细小弥散析出":"过时效 · 颗粒粗化，平均间距变宽";
  diffText(ctx,caption,left,height-12);
  canvas.setAttribute("aria-label",caption+"，等视野形貌示意");
}

function fDrawDislocationPath(canvas,mechanism){
  const plot=diffOpenPlot(canvas);
  if(!plot)return;
  const {ctx,width,height}=plot;
  const stages=mechanism==="both"?[["切过", "cut"],["绕过后", "loops"]]:
    mechanism==="bypass"?[["接近", "approach"],["颗粒间弓出", "bow"],["脱离后留环", "loops"]]:
      [["接近", "approach"],["切入颗粒", "cut"],["通过后", "pass"]];
  const gap=7,padding=10;
  const frame=(width-2*padding-gap*(stages.length-1))/stages.length;
  const top=29,bottom=height-48,y=(top+bottom)*.54,r=Math.min(11,frame*.102);
  const purple=fColors.purple;
  stages.forEach(([title,stage],i)=>{
    const x=padding+i*(frame+gap),left=x+6,right=x+frame-6;
    const a=x+frame*.30,b=x+frame*.70;
    ctx.fillStyle="#edf4f1";ctx.fillRect(x,top,frame,bottom-top);
    diffText(ctx,title,x+frame/2,18,"#334a48","center");
    for(const center of [a,b])diffDot(ctx,center,y,"#9dc7b8",r);
    ctx.lineWidth=2.3;
    if(stage==="bow"){
      const space=r+1.5,back=y+r+13,bow=y-Math.min(54,(b-a)*1.05);
      ctx.strokeStyle=purple;ctx.beginPath();ctx.moveTo(left,back);
      ctx.quadraticCurveTo(a-space,y+space,a,y+space);
      ctx.arc(a,y,space,Math.PI/2,0,true);
      ctx.bezierCurveTo(a+space,bow,b-space,bow,b-space,y);
      ctx.arc(b,y,space,Math.PI,Math.PI/2,true);
      ctx.quadraticCurveTo(b+space,y+space,right,back);ctx.stroke();
    }else{
      const front=stage==="approach"?y+r+16:stage==="cut"?y:y-r-25;
      diffLine(ctx,purple,[[left,front],[right,front]]);
    }
    if(stage==="loops"){
      ctx.lineWidth=1.8;ctx.strokeStyle=purple;
      for(const center of [a,b]){
        ctx.beginPath();ctx.arc(center,y,r+2.5,0,2*Math.PI);ctx.stroke();
      }
    }
  });
  diffText(ctx,"紫线 · 位错     绿色圆点 · 颗粒",width/2,height-26,"#334a48","center");
  diffText(ctx,mechanism==="both"?"两种门槛相同 · 分别示意": "滑移方向 ↑",width/2,height-9,"#334a48","center");
  canvas.setAttribute("aria-label",(mechanism==="both"?"两种门槛相同，分别示意，":"滑移方向向上，")+stages.map(([title])=>title).join("、"));
}

fundamentalsPages.aging={
  title:"时效与析出强化",
  topics:[
    {
      title:"欠时效、峰值与过时效",
      intro:"以 Al–Cu 时效为背景，改变时效时间，观察教学硬度曲线和析出物相对尺寸。",
      inputs:[["age","等温时效时间",0,72,0.25,6.75,"h"]],
      charts:["教学时效硬度曲线","析出物尺寸和间距示意"],
      derivation:`<p>过饱和固溶体经时效后析出第二相。析出物早期增多，随后长大及粗化。Al–Cu 中常见 GP 区及 θ″、θ′、θ 等析出阶段，取决于成分和热历程。</p>
        <p>曲线用一个随时间增长的强化项和一个随粗化下降的因子相乘，时间和硬度数值为教学设置。右图用相同视野示意可见片状析出物的投影。所画尺寸、颗粒数和粗化时点采用定性模型；实际析出相及形貌随合金成分和热历程而变。</p>
        <p><a href="${fBook}" target="_blank" rel="noopener noreferrer">教材目录 · 11.2、11.5 与 11.7</a> · <a href="https://www.phase-trans.msm.cam.ac.uk/abstracts/M24.html" target="_blank" rel="noopener noreferrer">剑桥大学 · 铝铜时效显微组织</a></p>`,
      exercise:"<p>先从小于峰值的时间逐渐增大到峰值，再加到 60 h。继续时效后硬度下降，图中颗粒变粗、间距加大。铝合金牌号与时效炉温需要另外给定才能确定真实工艺。</p>",
      draw([chart,sketch],{age}){
        const axes=fAxes(chart,0,72,50,158,"时效时间 / h","硬度示意 / HV");
        if(axes){
          axes.line(fColors.green,pSeries(0,72,fAgeHardness),2.5);
          axes.line(fColors.orange,[[fAgePeak,50],[fAgePeak,fAgeHardness(fAgePeak)]],1,[4,3]);
          axes.dot(fAgePeak,fAgeHardness(fAgePeak),fColors.orange);
          axes.dot(age,fAgeHardness(age),fColors.blue);
        }
        fDrawAgeParticles(sketch,age);
        const stage=age===0?"固溶淬火后 · 开始时效前":age<fAgePeak*.9?"欠时效":age<=fAgePeak*1.1?"接近峰值时效":"过时效";
        return [["时效阶段",stage],["蓝点 · 当前硬度",pNumber(fAgeHardness(age))+" HV（示意）"],
          ["橙点 · 峰值时间",pNumber(fAgePeak)+" h（示意）"]];
      },
    },
    {
      title:"位错切过与 Orowan 绕过",
      intro:"改变颗粒半径，比较通过颗粒的两条路径所需的相对应力。取门槛较低的路径作教学示意。",
      inputs:[["radius","颗粒半径",4,120,1,35,"nm"]],
      charts:["切过、绕过及较低门槛","滑移面俯视 · 位错通过析出颗粒"],
      derivation:`<p class="fundamentals-formula">示意切过门槛 τ<sub>cut</sub>/τ₀ = √(r/r₀)<br>示意绕过门槛 τ<sub>loop</sub>/τ₀ = r₀/r，r₀ = 40 nm</p>
        <p>切过时位错穿过可剪切颗粒。Orowan 绕过时，位错先在难以切过的颗粒之间弓出，随后弓出的线段重接，继续滑移的位错与颗粒周围留下的位错环分离。右图按过程分帧，示意滑移面内的轨迹。</p>
        <p>紫线取两条门槛曲线中的较低值。绕过式取固定颗粒体积分数并省略对数项；切过幂律与 40 nm 交点是教学设置，实际交点依材料和颗粒分布而变。纵轴会随当前读数扩展。</p>
        <p><a href="${fBook}" target="_blank" rel="noopener noreferrer">教材目录 · 11.7 沉淀强化机制</a> · <a href="https://doi.org/10.1016/j.actamat.2022.118144" target="_blank" rel="noopener noreferrer">切过与绕过的原子模拟</a></p>`,
      exercise:"<p>选 20 nm 与 80 nm，判断哪条曲线较低。达到交点附近，两条路径的门槛接近。实际出现哪一机制还受颗粒是否可剪切和空间分布控制。</p>",
      draw([chart,sketch],{radius}){
        const a=fCutThreshold(radius),b=fBypassThreshold(radius);
        const mechanism=Math.abs(a-b)<1e-9?"both":b<a?"bypass":"cut";
        const axes=fAxes(chart,4,120,0,Math.max(3,Math.ceil(b*1.1)),"颗粒半径 / nm","相对应力 τ/τ₀");
        if(axes){
          axes.line(fColors.green,pSeries(4,120,fCutThreshold),1.8);
          axes.line(fColors.orange,pSeries(4,120,fBypassThreshold),1.8,[5,3]);
          axes.line(fColors.purple,pSeries(4,120,r=>Math.min(fCutThreshold(r),fBypassThreshold(r))),2.8);
          axes.line(fColors.blue,[[fPrecipitateReferenceRadius,0],[fPrecipitateReferenceRadius,1]],1,[4,3]);
          axes.dot(fPrecipitateReferenceRadius,1,fColors.blue,3);
          if(mechanism!=="both"){axes.dot(radius,a,fColors.green);axes.dot(radius,b,fColors.orange);}
        }
        fDrawDislocationPath(sketch,mechanism);
        return [["绿线 · 切过门槛",pNumber(a)+" τ₀"],["橙虚线 · 绕过门槛",pNumber(b)+" τ₀"],
          ["紫线 · 较低门槛",pNumber(Math.min(a,b))+" τ₀"],
          ["门槛较低的机制",mechanism==="both"?"两机制门槛相同":mechanism==="bypass"?"绕过":"切过"]];
      },
    },
  ],
};
