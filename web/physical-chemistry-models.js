"use strict";

const pcTeal = "#126d60", pcAmber = "#b05725", pcBlue = "#405c9b", pcViolet = "#735a96";
const pcBoltzmann = 1.380649e-23;
const pcElectron = 1.602176634e-19;
const pcAvogadro = 6.02214076e23;
const pcWater298 = 78.37 * 8.8541878128e-12;
const pcSHE = pcR * 298.15 * Math.LN10 / pcF;
const pcUnit = (value, unit, precision) => pcFormat(value, precision) + (unit === "%" ? unit : " " + unit);
const pcSeries = (label, color, at, dash) => ({label, color, at, dash});
const pcClamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

function pcBisect(f, target, lo, hi) {
  const rising = f(hi) > f(lo);
  for (let i = 0; i < 42; i++) {
    const mid = (lo + hi) / 2;
    if ((f(mid) < target) === rising) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function pcVleEquilibrium(pressure, margules) {
  const vap = 33000 / pcR;
  const logAlpha = vap * (1 / 350 - 1 / 380);
  const alpha = Math.exp(logAlpha);
  const liquidFactor = x => x * Math.exp(margules * (1 - x) ** 2);
  const sumFactor = x => liquidFactor(x) + (1 - x) * Math.exp(margules * x ** 2) / alpha;
  const bubble = x => 1 / (1 / 350 - Math.log(pressure / (101.325 * sumFactor(x))) / vap);
  const vapor = x => liquidFactor(x) / sumFactor(x);
  const dew = y => bubble(y === 0 || y === 1 ? y : pcBisect(vapor, y, 0, 1));
  const azeotrope = margules > logAlpha ? (1 + logAlpha / margules) / 2 : null;
  return {bubble, dew, vapor, azeotrope};
}

function pcVleState(curves, z, temperature) {
  const bubblePoint = curves.bubble(z), dewPoint = curves.dew(z);
  const tolerance = 1e-7;
  if (temperature < bubblePoint - tolerance) return {phase: "单液相", x: z, vaporFraction: 0};
  if (temperature > dewPoint + tolerance) return {phase: "单气相", y: z, vaporFraction: 1};
  if (dewPoint - bubblePoint < tolerance) {
    return {phase: z === 0 || z === 1 ? "纯组分气液共存" : "共沸", x: z, y: z};
  }
  const [lo, hi] = curves.azeotrope !== null && z > curves.azeotrope ?
    [curves.azeotrope, 1] : [0, curves.azeotrope ?? 1];
  const x = pcBisect(curves.bubble, pcClamp(temperature, bubblePoint, dewPoint), lo, hi);
  const y = curves.vapor(x);
  return {phase: "气液两相", x, y, vaporFraction: pcClamp((z - x) / (y - x), 0, 1)};
}

// JANAF ΔfG° in kJ per mole of the named oxide, at 300, 400, …, 1200 K.
const pcOxides = [
  ["Cu₂O", pcAmber, 2, [-147.745,-140.092,-132.484,-124.944,-117.478,-110.087,-102.767,-95.517,-88.331,-81.208]],
  ["Fe₂O₃", "#a2494a", 2/3, [-743.014,-715.727,-688.929,-662.642,-636.837,-611.477,-586.510,-561.866,-537.171,-512.374]],
  ["α-Al₂O₃", pcBlue, 2/3, [-1581.696,-1550.226,-1518.718,-1487.319,-1456.059,-1424.931,-1393.908,-1361.437,-1328.286,-1295.228]],
  ["MgO", pcTeal, 2, [-568.745,-557.898,-547.078,-536.312,-525.600,-514.930,-504.289,-492.952,-481.399,-469.844]],
];

function pcJanafAt(values, temperature) {
  const index = (temperature - 300) / 100;
  const lower = Math.min(Math.floor(index), values.length - 2);
  return values[lower] + (index - lower) * (values[lower + 1] - values[lower]);
}

// Each potential is affine in pH and E, measured per mole of Fe in units of F.
function pcIronPhases(logActivity) {
  const ferrous = -0.447 + pcSHE * logActivity / 2;
  const ferric = 0.771;
  const hydroxideLogK = 4.891;
  return [
    {label: "Fe(s) 金属稳定", fill: "#e8e9f3", c: 0, p: 0, e: 0},
    {label: "Fe²⁺ 溶解态", fill: "#fae0cb", c: 2 * ferrous, p: 0, e: -2},
    {label: "Fe³⁺ 溶解态", fill: "#f1d8e1", c: 2 * ferrous + ferric, p: 0, e: -3},
    {label: "Fe(OH)₃(am) 固态稳定", fill: "#d7ece4",
      c: 2 * ferrous + ferric - pcSHE * (logActivity - hydroxideLogK), p: -3 * pcSHE, e: -3},
  ];
}

function pcPhaseScore(phase, [ph, potential]) {
  return phase.c + phase.p * ph + phase.e * potential;
}

function pcClipRegion(points, difference) {
  const result = [];
  for (let i = 0; i < points.length; i++) {
    const start = points[i], end = points[(i + 1) % points.length];
    const a = difference(start), b = difference(end);
    if (a <= 0) result.push(start);
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) {
      const f = a / (a - b);
      result.push([start[0] + f * (end[0] - start[0]), start[1] + f * (end[1] - start[1])]);
    }
  }
  return result;
}

const pcExtraModels = {
  paths: {
    title: "相同始末态的两条路径",
    note: "封闭理想气体。蓝线先等容冷却再等压膨胀，绿线可逆等温膨胀。点图可改变所选体积。",
    pick: ["vProbe"],
    fields: [["T","初末温度 T","K",350,200,900],["n","气体物质的量 n","mol",1,0.1,5],
      ["v0","初体积 V₁","L",10,2,50],["ratio","膨胀比 V₂/V₁","",2,1.05,5],["vProbe","读图体积 V","L",15,2,250]],
    evaluate({T,n,v0,ratio,vProbe}) {
      const v1 = v0 * ratio, nrt = n * pcR * T, pressure = v => nrt / v;
      const finalPressure = pressure(v1);
      const current = pcClamp(vProbe,v0,v1);
      const isothermal = nrt * Math.log(ratio) / 1000;
      const isobaric = finalPressure * (v1 - v0) / 1000;
      return {values:[["等温路径 W 与 Q",pcUnit(isothermal,"kJ")],["等容＋等压路径 W 与 Q",pcUnit(isobaric,"kJ")],
        ["共同 ΔU","0 kJ"],["共同 ΔS",pcUnit(n * pcR * Math.log(ratio),"J/K")],
        ["读图 V / 等温 p",pcUnit(current,"L") + " / " + pcUnit(pressure(current),"kPa")]],
        chart:{x:"V / L",y:"p / kPa",from:v0,to:v1,point:current,yPrecision:4,
          series:[pcSeries("等温",pcTeal,pressure),pcSeries("等容＋等压",pcBlue,()=>finalPressure,[5,3])],
          segments:[{points:[[v0,pressure(v0)],[v0,finalPressure]],color:pcBlue,dash:[5,3]}]},
        chartNote:"若输入的读图体积超出区间，圆点停在最近端点。蓝线竖段体积不变，面积为零。"};
    },
  },
  kirchhoff: {
    title: "反应焓随温度变化",
    note: "以 298.15 K 为参考。示意模型在温区内取恒定 ΔCₚ，不跨相变。",
    pick: ["T"],
    fields:[["T","目标温度","K",700,298.15,1200],["h","参考反应焓 ΔH°","kJ/mol",-100,-1000,1000],
      ["cp","热容差 ΔCₚ","J/(mol·K)",20,-500,500]],
    evaluate({T,h,cp}) {
      const delta = t => cp * (t - 298.15) / 1000;
      return {values:[["温度修正",pcUnit(delta(T),"kJ/mol")],["目标温度的 ΔᵣH°",pcUnit(h+delta(T),"kJ/mol")]],
        chart:{x:"T / K",y:"ΔᵣH° / (kJ/mol)",from:298.15,to:1200,point:T,at:t=>h+delta(t),yPrecision:4}};
    },
  },
  vle: {
    title: "二元气液平衡 T–x–y",
    note: "点图选整体组成和温度。A、B 是教学组分，正常沸点为 350、380 K，汽化焓均取 33 kJ/mol。Aₘ = 0 为理想溶液。",
    pick:["z","T"],
    action:{label:"定位共沸点",apply({P,A}) {
      let curves = pcVleEquilibrium(P,A);
      if (curves.azeotrope === null) {
        A = 1.5;
        curves = pcVleEquilibrium(P,A);
      }
      return {A,z:curves.azeotrope,T:curves.bubble(curves.azeotrope)};
    }},
    fields:[["z","整体 A 摩尔分数 zₐ","0–1",0.45,0,1],["T","温度","K",365,300,430],
      ["P","恒压 P","kPa",101.325,50,150],["A","Margules 参数 Aₘ","",0,0,1.8]],
    evaluate({z,T,P,A}) {
      const curves = pcVleEquilibrium(P,A);
      const state = pcVleState(curves,z,T);
      const comp = x => x === undefined ? "—" : pcFormat(x,5);
      const beta = state.vaporFraction === undefined ? "需由总焓或过程确定" : pcUnit(100 * state.vaporFraction,"%");
      const lines = [pcSeries("泡点线 xₐ（液）",pcTeal,curves.bubble),pcSeries("露点线 yₐ（气）",pcAmber,curves.dew,[6,3])];
      const xs = Array.from({length:101},(_,i)=>i/100);
      if (curves.azeotrope !== null) xs.push(curves.azeotrope);
      xs.sort((a,b)=>a-b);
      const fill = xs.map(x=>[x,curves.bubble(x)]).concat([...xs].reverse().map(x=>[x,curves.dew(x)]));
      const coolest = Math.min(...xs.map(curves.bubble),T);
      const warmest = Math.max(curves.bubble(0),curves.bubble(1),T);
      const yRange = [Math.max(300,Math.floor((coolest-3)/5)*5),Math.min(430,Math.ceil((warmest+3)/5)*5)];
      const segments = state.phase === "气液两相" ? [{points:[[state.x,T],[state.y,T]],color:pcBlue,width:3}] : [];
      return {values:[["当前相区",state.phase],["液相 xₐ",comp(state.x)],["气相 yₐ",comp(state.y)],["气相份额",beta],
        ["zₐ 处泡点 / 露点",pcUnit(curves.bubble(z),"K") + " / " + pcUnit(curves.dew(z),"K")],
        ["共沸点",curves.azeotrope === null ? "此参数下无内部共沸点" :
          "xₐ=yₐ=" + pcFormat(curves.azeotrope,4) + "，" + pcUnit(curves.bubble(curves.azeotrope),"K")]],
        chart:{x:"A 的摩尔分数 xₐ / yₐ / zₐ",y:"T / K",from:0,to:1,yRange,cursor:[z,T],
          samples:xs,series:lines,regions:[{points:fill,fill:"#e1edfa"}],segments,yPrecision:4},
        chartNote:"浅蓝为两相区。等温系线在泡点线和露点线上的交点分别给出液相和气相组成。"};
    },
  },
  activity: {
    title:"离子强度与平均活度系数",
    note:"25 ℃ 水溶液，默认盐完全解离。用相同的盐质量摩尔浓度比较 NaCl 和 CaCl₂，两者计算的 I 均限制在 0.01 mol/kg 以下。",
    pick:["m"],
    fields:[["m","盐的质量摩尔浓度 m","mmol/kg",1,0,3]],
    evaluate({m}) {
      const gamma = (c,mult,zProd) => 10 ** (-0.509 * zProd * Math.sqrt(mult * c / 1000));
      const nacl = c=>gamma(c,1,1), cacl = c=>gamma(c,3,2);
      return {values:[["NaCl 的 I / γ±",pcUnit(m,"mmol/kg") + " / " + pcFormat(nacl(m))],
        ["CaCl₂ 的 I / γ±",pcUnit(3*m,"mmol/kg") + " / " + pcFormat(cacl(m))]],
        chart:{x:"盐 m / (mmol/kg)",y:"平均活度系数 γ±",from:0,to:3,point:m,yRange:[0.8,1.02],yPrecision:4,
          series:[pcSeries("NaCl",pcTeal,nacl),pcSeries("CaCl₂",pcAmber,cacl,[5,3])]}};
    },
  },
  conductance: {
    title:"稀溶液电导与阳离子迁移数",
    note:"25 ℃ 理想稀溶液示意。D(Na⁺)、D(Ca²⁺)、D(Cl⁻) 分别取 1.33、0.79、2.03，单位 10⁻⁹ m²/s。浓度按物质的量浓度输入。",
    fields:[["c","盐浓度 c","mmol/L",1,0,3]],
    pick:["c"],
    evaluate({c}) {
      const factor = 1e-9 * pcF ** 2 / (pcR * 298.15);
      const nacl = concentration=>1000*factor*concentration*(1.33+2.03);
      const cacl = concentration=>1000*factor*concentration*(4*0.79+2*2.03);
      return {values:[["NaCl 电导率 / t₊",pcUnit(nacl(c),"mS/m")+" / "+pcFormat(1.33/(1.33+2.03),4)],
        ["CaCl₂ 电导率 / t₊",pcUnit(cacl(c),"mS/m")+" / "+pcFormat(4*0.79/(4*0.79+2*2.03),4)],
        ["NaCl / CaCl₂ 的 Λₘ⁰",pcFormat(10*nacl(1),4)+" / "+pcUnit(10*cacl(1),"S·cm²/mol",4)]],
        chart:{x:"盐 c / (mmol/L)",y:"电导率 / (mS/m)",from:0,to:3,point:c,yPrecision:4,
          series:[pcSeries("NaCl",pcTeal,nacl),pcSeries("CaCl₂",pcAmber,cacl,[5,3])]},
        chartNote:"迁移数按无限稀释极限给出。c=0 时没有溶质贡献的电流。"};
    },
  },
  states: {
    title:"双能级占据与 Schottky 热容",
    note:"一摩尔独立粒子。两个能级简并度可分别调节，基态能量取零。点上图或输入温度，两图的标记联动。",
    secondary:true, pick:["T"],
    fields:[["T","温度 T","K",300,5,2500],["gap","摩尔能级差 Δεₘ","kJ/mol",6,0.1,30],
      ["g0","基态简并度 g₀","整数",1,1,12,1],["g1","激发态简并度 g₁","整数",1,1,12,1]],
    evaluate({T,gap,g0,g1}) {
      const scaled = t=>gap*1000/(pcR*t);
      const weight = t=>g1*Math.exp(-scaled(t));
      const p = t=>weight(t)/(g0+weight(t));
      const heat = t=>pcR*scaled(t)**2*p(t)*(1-p(t));
      const u = gap*p(T);
      const from = 5, to = Math.min(2500,Math.max(T*1.1,550,gap*80));
      const samples = Array.from({length:85},(_,i)=>5+(to-5)*(i/84)**2);
      return {values:[["激发态占据",pcUnit(100*p(T),"%")],["单粒子配分函数 Z",pcFormat(g0+weight(T))],
        ["摩尔内能 Uₘ",pcUnit(u,"kJ/mol")],["摩尔熵 Sₘ",pcUnit(pcR*Math.log(g0+weight(T))+u*1000/T,"J/(mol·K)")],
        ["摩尔热容 Cᵥ,ₘ",pcUnit(heat(T),"J/(mol·K)")]],
        chart:{x:"T / K",y:"能级占据 / %",from,to,point:T,percent:true,samples,
          series:[pcSeries("基态占据",pcTeal,t=>100*(1-p(t))),pcSeries("激发态占据",pcAmber,t=>100*p(t),[5,3])]},
        secondaryChart:{x:"T / K",y:"Cᵥ,ₘ / [J/(mol·K)]",from,to,point:T,at:heat,samples,yPrecision:4},
        chartNote:"上图是占据比例，下图是该双能级贡献的热容，标记共享同一温度。"};
    },
  },
  dlvo: {
    title:"胶体粒子间的 DLVO 势能",
    note:"25 ℃ 水中的等大球形颗粒。盐视为 1∶1 电解质。改变盐浓度、表面电势和 Hamaker 常数，比较排斥与吸引。",
    pick:["h"],
    fields:[["h","表面间距 h","nm",3,0.5,25],["radius","粒子半径 a","nm",200,150,500],
      ["salt","盐浓度","mmol/L",2,0.1,30],["psi","表面电势绝对值 |ψ₀|","mV",22,0,25],
      ["hamaker","Hamaker 常数 Aₕ","10⁻²¹ J",8,1,40]],
    evaluate({h,radius,salt,psi,hamaker}) {
      const kt = pcBoltzmann * 298.15;
      const length = 1e9*Math.sqrt(pcWater298*kt/(2*pcAvogadro*pcElectron**2*salt));
      const repel = d=>2*Math.PI*pcWater298*radius*1e-9*(psi*1e-3)**2*Math.log1p(Math.exp(-d/length))/kt;
      const attract = d=>-hamaker*1e-21*radius/(12*d*kt);
      const total = d=>repel(d)+attract(d);
      let peak = 0.5;
      for (let i=1;i<=490;i++) {
        const sample = 0.5+i*0.05;
        if (total(sample) > total(peak)) peak = sample;
      }
      return {values:[["德拜长度 λᴅ",pcUnit(length,"nm")],["当前势能 U/kᴮT",pcFormat(total(h))],
        ["图内最大 U/kᴮT",pcFormat(total(peak),4)+"（h="+pcUnit(peak,"nm",3)+"）"],
        ["κa",pcFormat(radius/length,4)]],
        chart:{x:"h / nm",y:"U / (kᴮT)",from:0.5,to:25,point:h,samples:[peak],yPrecision:4,
          series:[pcSeries("总势能",pcTeal,total),pcSeries("双电层排斥",pcBlue,repel,[5,3]),
            pcSeries("范德华吸引",pcAmber,attract,[2,4])]},
        chartNote:radius/length < 10 ? "此时 κa 小于 10，曲率近似偏弱，读数仅用于比较趋势。"
          : "势能以远距离处为零；图内峰值用于比较聚集势垒。短程水化、位阻和高体积分数效应另计。"};
    },
  },
  settling: {
    title:"布朗扩散与沉降的距离对比",
    note:"稀分散、孤立球、连续流体、低 Reynolds 数。半径和黏度固定，比较单轴布朗均方根位移与重力沉降距离。",
    pick:["time"],
    fields:[["time","经过时间","s",30,0,120],["a","粒子半径","nm",250,20,1000],
      ["visc","动力黏度 η","mPa·s",1,0.5,10],["drho","颗粒与液体的密度差","kg/m³",2900,0,10000]],
    evaluate({time,a,visc,drho}) {
      const r=a*1e-9, eta=visc*1e-3;
      const D=pcBoltzmann*298.15/(6*Math.PI*eta*r);
      const v=2*drho*9.80665*r**2/(9*eta);
      const brown=t=>1e6*Math.sqrt(2*D*t), fall=t=>1e6*v*t;
      return {values:[["扩散系数 D",pcUnit(D*1e12,"μm²/s")],["沉降速度 v",pcUnit(v*1e6,"μm/s")],
        ["当前位置的布朗均方根位移",pcUnit(brown(time),"μm")],["沉降距离",pcUnit(fall(time),"μm")]],
        chart:{x:"t / s",y:"距离 / μm",from:0,to:120,point:time,yPrecision:4,
          series:[pcSeries("布朗均方根位移",pcTeal,brown),pcSeries("沉降距离",pcAmber,fall,[5,3])]}};
    },
  },
  cmc: {
    title:"临界胶束浓度及表面张力",
    note:"教学示意。用分段模型表示超过 CMC 后单体浓度近似恒定，表面张力趋近平台。",
    pick:["logC"],
    fields:[["logC","log₁₀(c / mmol·L⁻¹)","",0,-3,2],["cmc","临界胶束浓度","mmol/L",8,0.01,50],
      ["slope","张力下降幅度","mN/m",14,4,18]],
    evaluate({logC,cmc,slope}) {
      const concentration=10**logC;
      const tension=x=>72-slope*Math.log10(1+Math.min(10**x,cmc)/0.1);
      const bend=Math.log10(cmc);
      return {values:[["总浓度",pcUnit(concentration,"mmol/L")],["估计单体浓度",pcUnit(Math.min(concentration,cmc),"mmol/L")],
        ["胶束中所含的表面活性剂",pcUnit(Math.max(0,concentration-cmc),"mmol/L")],["表面张力",pcUnit(tension(logC),"mN/m")]],
        chart:{x:"log₁₀[c / (mmol/L)]",y:"γ / (mN/m)",from:-3,to:2,point:logC,at:tension,samples:[bend],yPrecision:4,
          segments:[{points:[[bend,tension(bend)],[bend,72]],color:pcBlue,dash:[4,4]}]},
        chartNote:"蓝虚线标出 CMC，橙点是选中总浓度。胶束中所含浓度按表面活性剂单体当量表示。"};
    },
  },
  ellingham: {
    title:"氧化反应的氧分压门槛",
    note:"四条氧化线来自 NIST–JANAF 的 ΔfG° 表值，300–1200 K 每 100 K 线性插值。点图可改变温度和氧分压。",
    pick:["T","logP"],
    pickAt([temperature,chemicalPotential]) {
      const logPressure = chemicalPotential * 1000 / (pcR * temperature * Math.LN10);
      return [temperature,pcClamp(logPressure,-210,0)];
    },
    fields:[["T","温度 T","K",1000,300,1200],["logP","log₁₀(pO₂ / bar)","",-24,-210,0]],
    evaluate({T,logP}) {
      const inputPotential=t=>pcR*t*Math.LN10*logP/1000;
      const lines=pcOxides.map(([name,color,scale,table])=>pcSeries(name,color,t=>scale*pcJanafAt(table,t)));
      const pEq=line=>line.at(T)*1000/(pcR*T*Math.LN10);
      const oxygen=pcSeries("实际 RT ln(pO₂/p°)","#343a45",inputPotential,[5,3]);
      return {values:[["温度 / log₁₀(pO₂/bar)",pcUnit(T,"K",6)+" / "+pcFormat(logP,5)],
        ...lines.map(line=>[line.label+" 平衡 log₁₀(pO₂/bar)",pcFormat(pEq(line),5)+" · "+
          (Math.abs(logP-pEq(line))<1e-7?"平衡":logP>pEq(line)?"氧化有利":"氧化不利")])],
        chart:{x:"T / K",y:"自由能 / (kJ/mol O₂)",from:300,to:1200,point:T,cursor:[T,inputPotential(T)],
          series:[...lines,oxygen],samples:Array.from({length:10},(_,i)=>300+100*i),yPrecision:4},
        chartNote:"黑虚线高于某条氧化线时，该条标准反应在所给氧压下有正向驱动力。"};
    },
  },
  pourbaix: {
    title:"Fe–H₂O 的电位–pH 图",
    note:"25 ℃，相对标准氢电极（SHE）。Fe²⁺、Fe³⁺按同一指定活度绘线，H₂ 和 O₂ 均取 1 bar。",
    pick:["pH","E"],
    fields:[["pH","pH","",7,0,14],["E","电位 E","V vs SHE",0.2,-1.2,1.4],
      ["logA","log₁₀(aFe²⁺) = log₁₀(aFe³⁺)","",-6,-10,-2]],
    evaluate({pH,E,logA}) {
      const bottom=-1.2, top=1.4;
      const phases=pcIronPhases(logA);
      const selected=[pH,E];
      const ranked=phases.map(phase=>[phase,pcPhaseScore(phase,selected)]).sort((a,b)=>a[1]-b[1]);
      const regions=phases.map(phase=>({
        points:phases.filter(other=>other!==phase).reduce((polygon,other)=>
          pcClipRegion(polygon,point=>pcPhaseScore(phase,point)-pcPhaseScore(other,point)),
        [[0,bottom],[14,bottom],[14,top],[0,top]]),
        fill:phase.fill,stroke:"#6a7b85",label:phase.label,
      }));
      const hydrogen=ph=>-pcSHE*ph, oxygen=ph=>1.229-pcSHE*ph;
      const stable=ranked.filter(([,score])=>Math.abs(score-ranked[0][1])<1e-8).map(([phase])=>phase.label).join(" / ");
      return {values:[["选点",pcFormat(pH,5)+" pH / "+pcUnit(E,"V",5)],["所列铁物种中稳定者",stable],
        ["水的稳定窗口",pcUnit(hydrogen(pH),"V")+" 至 "+pcUnit(oxygen(pH),"V")],
        ["水相判读",E<hydrogen(pH)?"低于析氢平衡线":E>oxygen(pH)?"高于析氧平衡线":"在两条水稳定线之间"]],
        chart:{x:"pH",y:"E / V（vs SHE）",from:0,to:14,yRange:[bottom,top],cursor:selected,regions,yPrecision:4,
          xTicks:[0,0.25,0.5,0.75,1],series:[pcSeries("H⁺/H₂",pcBlue,hydrogen,[5,4]),pcSeries("O₂/H₂O",pcAmber,oxygen,[5,4])]},
        chartNote:"色区比较所选四种物种的平衡稳定性。氢氧化物稳定也可能只形成沉淀；腐蚀速率由动力学决定。"};
    },
  },
};
