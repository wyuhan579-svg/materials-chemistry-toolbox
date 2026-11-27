"use strict";

const defectBoltzmannEv=8.617333262e-5, defectBoltzmannJ=1.380649e-23, defectElectronCharge=1.602176634e-19;
const defectNames=["金属空位","Schottky 缺陷","Frenkel 缺陷"];
const defectCountSites=[[8,20],[12,25],[26,43],[37,31]];
const defectColorA="#247d70",defectColorB="#677eaa",defectMark="#b35a37";

function diluteDefectFractions(type,temperature,energy,ratio){
  const base=Math.exp(-energy/((type===0?1:2)*defectBoltzmannEv*temperature));
  if(type===0)return [base];
  if(type===1)return [base,base];
  return [Math.sqrt(ratio)*base,base/Math.sqrt(ratio)];
}

function ionTransport(temperature,migration,intrinsic){
  const carrierFraction=intrinsic?Math.exp(-2/(2*defectBoltzmannEv*temperature)):1e-3;
  const D=3e-7*Math.exp(-migration/(defectBoltzmannEv*temperature));
  const conductivity=2e28*carrierFraction*defectElectronCharge**2*D/(defectBoltzmannJ*temperature);
  return {D,conductivity,carrierFraction};
}

function pointDefectLattice(canvas,type,count){
  const plot=diffOpenPlot(canvas);
  if(!plot)return;
  const {ctx,width,height}=plot;
  const step=Math.min((width-61)/7,(height-60)/5), x0=(width-7*step)/2,y0=23;
  const positions=Array.from({length:48},(_,i)=>[x0+i%8*step,y0+Math.floor(i/8)*step]);
  const sites=defectCountSites.slice(0,count);
  const vacant=new Set(sites.flatMap(([a,b])=>type===1?[a,b]:[a]));
  ctx.lineWidth=1;
  for(const [i,[x,y]] of positions.entries()){
    const ion=((i%8+Math.floor(i/8))%2===1);
    const color=type===0?defectColorA:ion?defectColorA:defectColorB;
    if(vacant.has(i)){
      ctx.beginPath();ctx.setLineDash([3,2]);ctx.strokeStyle=defectMark;ctx.arc(x,y,step*.19,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
    }else diffDot(ctx,x,y,color,step*.163);
  }
  if(type===2){
    for(const [i] of sites){
      const [x,y]=positions[i];
      const rx=x+step*.45,ry=y+step*.45;
      diffDot(ctx,rx,ry,defectMark,step*.128);
      ctx.lineWidth=1.8;diffLine(ctx,defectMark,[[x,y],[rx,ry]],[3,3]);
    }
  }
  diffText(ctx,type===0?"绿色 · 金属原子　虚圈 · 空位":"绿 · A⁺　蓝 · B⁻　虚圈 · 空位"+(type===2?"　橙 · 间隙 A⁺":""),11,height-13);
}

function ionHop(canvas,mode,progress){
  const plot=diffOpenPlot(canvas);
  if(!plot)return;
  const {ctx,width,height}=plot;
  const y=height*.45,offset=width*.17,step=width*.66/4,dy=Math.min(36,height*.2);
  const x=i=>offset+i*step;
  const originSite=[1,2],targetSite=[2,1];
  const vacant=new Set(mode===0?[originSite[0]+","+originSite[1],targetSite[0]+","+targetSite[1]]:[]);
  for(let row=0;row<3;row++){
    for(let col=0;col<5;col++){
      if(vacant.has(col+","+row))continue;
      const isA=(col+row)%2===1;
      diffDot(ctx,x(col),y+(row-1)*dy,isA?defectColorA:defectColorB,6.5);
    }
  }
  const a=mode===0?[x(originSite[0]),y+(originSite[1]-1)*dy]:[x(1)+step*.5,y-dy*.5];
  const b=mode===0?[x(targetSite[0]),y+(targetSite[1]-1)*dy]:[x(2)+step*.5,y-dy*.5];
  const ringRadius=mode===0?9:6.5;
  const drawRing=pt=>{
    ctx.beginPath();ctx.setLineDash([4,3]);ctx.strokeStyle=defectMark;
    ctx.arc(pt[0],pt[1],ringRadius,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
  };
  if(progress<1)drawRing(b);
  if(progress>0)drawRing(a);
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len;
  const tip=[b[0]-ux*11,b[1]-uz*11];
  ctx.lineWidth=1.8;
  diffLine(ctx,defectMark,[[a[0]+ux*10,a[1]+uz*10],tip],[4,3]);
  ctx.lineWidth=1;
  ctx.fillStyle=defectMark;ctx.beginPath();ctx.moveTo(tip[0],tip[1]);
  ctx.lineTo(tip[0]-8*ux-4*uz,tip[1]-8*uz+4*ux);
  ctx.lineTo(tip[0]-8*ux+4*uz,tip[1]-8*uz-4*ux);ctx.closePath();ctx.fill();
  const current=a.map((s,i)=>s+(b[i]-s)*progress);
  diffDot(ctx,...current,defectColorA,8);
  const legend=mode===0?"绿 · A⁺　蓝 · B⁻　虚圈 · 空位　橙虚线 · 跳跃方向":"绿 · A⁺　蓝 · B⁻　虚圈 · 间隙位　橙虚线 · 跳跃方向";
  diffText(ctx,legend,14,height-28,"#4d625f");
  diffText(ctx,mode===0?"A⁺ 向右跃入空位，空位等效向左移动":"A⁺ 在相邻间隙位之间迁移",14,height-10);
}

const defectRead="读图要点";
fundamentalsPages.pointdefects={
  title:"点缺陷与离子扩散",
  topics:[
    {
      title:"类型、电荷与缺陷数",
      intro:"切换缺陷类型，从一个缺陷到多对缺陷。图用二维单质金属或一价二元离子晶格作示意。",
      inputs:[["type","缺陷类型",0,2,1,0,"",defectNames],["count","缺陷或缺陷对数",1,4,1,2,""]],
      charts:["晶格占位与缺陷位置"],
      derivation:`<p class="fundamentals-formula">Schottky：Vₐ′ + Vᵦ•<br>Frenkel：Vₐ′ + Aᵢ•</p>
        <p>有效电荷以完整晶格为参考。正离子 A⁺ 离开原位留下 −1 的有效电荷，负离子 B⁻ 空位为 +1。Schottky 缺陷在该一价化合物中成对移去 A、B，保持化学计量。Frenkel 缺陷是一个 A⁺ 转到间隙，仍留在晶体内。</p>
        <p>单质金属页面用中性原子空位示意。高价离子或其他化学计量的化合物应按有效电荷和组分守恒重新计数。</p>
        <p><a href="${fBook}" target="_blank" rel="noopener noreferrer">教材目录 · 点缺陷和离子晶体中的扩散</a></p>`,
      readingTitle:defectRead,exercise:"<p>虚圈表示晶格空位。Schottky 产生两类空位。Frenkel 有一个空位和一个间隙离子，两者的有效电荷相抵。</p>",
      draw([canvas],{type,count}){
        pointDefectLattice(canvas,type,count);
        if(type===0)return [["金属空位",String(count)],["间隙粒子","0"],["总有效电荷","0"]];
        return [["阳离子空位",count+"（−1/个）"],["阴离子空位",type===1?count+"（+1/个）":"0"],
          ["间隙阳离子",type===2?count+"（+1/个）":"0"],["总有效电荷","0"]];
      },
    },
    {
      title:"平衡浓度与温度",
      intro:"调形成自由能和温度。两类成对缺陷使用每一对的能量，单个金属空位使用每个空位的能量。",
      inputs:[["type","缺陷类型",0,2,1,1,"",defectNames],["temperature","绝对温度",350,1400,5,850,"K"],
        ["energy","形成自由能",.6,4,.02,1.8,"eV"],["ratio","间隙位点数比 Nᵢ/Nₐ",.25,4,.05,1.5,""]],
      charts:["稀缺陷近似下的平衡分数"],
      derivation:`<p class="fundamentals-formula">金属 xᵥ ≈ exp(−Gf/kBT)<br>等位点 Schottky：xᵥₐ = xᵥᵦ ≈ exp[−G<sub>pair</sub>/(2kBT)]<br>Frenkel：xᵥₐ xᵢ ≈ exp[−G<sub>pair</sub>/kBT]，Nₐxᵥₐ = Nᵢxᵢ</p>
        <p>设各缺陷稀少、相互作用可忽略，形成自由能在本图温区视为常数。阴、阳离子子点阵等位点对应 Schottky 的相同摩尔分数。Frenkel 的空位分数和间隙分数分母不同，但缺陷个数相同。</p>`,
      readingTitle:defectRead,exercise:"<p>固定自由能升温，观察平衡分数增加。选择 Frenkel 后改变位点数比，两个分数可不同，乘各自位点数得到同样的缺陷数。</p>",
      draw([canvas],{type,temperature,energy,ratio}){
        const at=t=>diluteDefectFractions(type,t,energy,ratio);
        const values=at(temperature), low=Math.min(...at(350).map(Math.log10)), high=Math.max(...at(1400).map(Math.log10));
        const axes=fAxes(canvas,350,1400,Math.floor(low),Math.ceil(high),"温度 / K","log₁₀（位点分数）");
        if(axes)values.forEach((value,i)=>{
          const color=i?fColors.orange:fColors.green;
          axes.line(color,pSeries(350,1400,t=>Math.log10(at(t)[i])),i?1.6:2.6,i?[5,5]:[]);
          axes.dot(temperature,Math.log10(value),color);
        });
        const labels=type===0?["金属空位分数"]:type===1?["阳离子空位分数","阴离子空位分数"]:["阳离子空位分数","间隙占位分数"];
        return [...values.map((value,i)=>[labels[i],value.toExponential(3)]),["近似范围",
          values.some(v=>v>.05)?"当前分数较高，稀缺陷近似偏差会增大":"按稀缺陷近似计算"]];
      },
    },
    {
      title:"离子跳跃与电导率",
      intro:"拖动跳跃进度，看空位或间隙机制。对照本征载流子与固定载流子浓度下的温度趋势。",
      inputs:[["mode","迁移机制",0,1,1,0,"",["离子跃入空位","离子在间隙位跳跃"]],
        ["progress","跳跃进度",0,1,.01,.55,""],["temperature","绝对温度",400,1300,5,850,"K"],
        ["migration","迁移能垒",.20,1.50,.02,.78,"eV"]],
      charts:["单次跳跃示意","模型离子电导率"],
      derivation:`<p class="fundamentals-formula">D = D₀ exp(−Eₘ/kBT)，σ = nq²D/(kBT)</p>
        <p>用不相关跳跃的 Nernst–Einstein 近似，取单价载流子、位点数密度 2 × 10²⁸ m⁻³、示意 D₀ = 3 × 10⁻⁷ m²/s。为单独观察载流子数的影响，两条曲线用同一个迁移能垒。本征示意用 2 eV 成对形成能，固定载流子示意用 10⁻³ 位点分数。</p>`,
      readingTitle:defectRead,exercise:"<p>绿色线由形成与迁移共同控制。橙色虚线固定载流子分数，升温主要改变迁移速率。跳跃示意可以切换，模型中的等效载流子扩散系数相同。</p>",
      draw([sketch,chart],{mode,progress,temperature,migration}){
        ionHop(sketch,mode,progress);
        const curves=[true,false].map((intrinsic)=>pSeries(400,1300,t=>Math.log10(ionTransport(t,migration,intrinsic).conductivity)));
        const all=curves.flat().map(point=>point[1]);
        const axes=fAxes(chart,400,1300,Math.floor(Math.min(...all)),Math.ceil(Math.max(...all)),"温度 / K","log₁₀[σ / (S/m)]");
        if(axes)curves.forEach((points,i)=>{
          const color=i?fColors.orange:fColors.green;
          axes.line(color,points,i?1.9:2.5,i?[5,4]:[]);
          axes.dot(temperature,Math.log10(ionTransport(temperature,migration,!i).conductivity),color);
        });
        const a=ionTransport(temperature,migration,true), b=ionTransport(temperature,migration,false);
        return [["当前载流子 D",a.D.toExponential(3)+" m²/s"],["绿线 · 本征电导率",a.conductivity.toExponential(3)+" S/m"],
          ["橙线 · 固定载流子",b.conductivity.toExponential(3)+" S/m"]];
      },
    },
  ],
};
