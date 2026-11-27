"use strict";

const chemTemperature = 298.15;
const chemNernst = pcR * chemTemperature * Math.LN10 / pcF;
const chemPercent = x => pcUnit(x * 100, "%");
const chemField = (name, label, unit, value, min, max, step) => [name, label, unit, value, min, max, step];
const chemLine = (x, y, from, to, point, at) => ({x,y,from,to,point,at,yPrecision:4});
const chemSection = (title,note,fields,pick,evaluate) => ({title,note,fields,pick,evaluate});

function chemCopolymer(f, r1, r2) {
  const g = 1-f, cross = f*g;
  return (r1*f*f+cross)/(r1*f*f+2*cross+r2*g*g);
}

function chemFeedHistory(initial, r1, r2) {
  const f = [initial], dx = 0.001;
  const slope = (x,z) => (z-chemCopolymer(pcClamp(z,0,1),r1,r2))/(1-x);
  for(let i=0;i<950;i++){
    const x=i*dx, z=f[i];
    const k1=slope(x,z), k2=slope(x+dx/2,z+dx*k1/2);
    const k3=slope(x+dx/2,z+dx*k2/2), k4=slope(x+dx,z+dx*k3);
    f.push(pcClamp(z+dx*(k1+2*k2+2*k3+k4)/6,0,1));
  }
  return fraction=>{
    const index=pcClamp(fraction/dx,0,950), j=Math.min(949,Math.floor(index));
    return f[j]+(index-j)*(f[j+1]-f[j]);
  };
}

function chemGelFraction(f,p) {
  if(p*(f-1)<=1) return 0;
  const minimum=(1/(p*(f-1)))**(1/(f-2));
  const u=pcBisect(x=>1-p+p*x**(f-1)-x,0,0,minimum);
  return pcClamp(1-u**f,0,1);
}

function chemAcidTitration(pKa, initial, titrant, equivalent) {
  const k=10**(-pKa), dilution=1+equivalent*initial/titrant;
  const total=initial/dilution, sodium=initial*equivalent/dilution;
  return pcBisect(ph=>{
    const h=10**(-ph);
    return h+sodium-1e-14/h-total*k/(k+h);
  },0,0,14);
}

function chemSilverEquilibrium(ag,chloride,ksp) {
  if(ag*chloride<=ksp) return {ag,chloride,solid:0};
  const difference=chloride-ag, discriminant=Math.hypot(difference,2*Math.sqrt(ksp));
  const less=2*ksp/(discriminant+Math.abs(difference));
  const freeAg=difference>=0?less:less-difference;
  const freeCl=difference>=0?less+difference:less;
  return {ag:freeAg,chloride:freeCl,solid:Math.min(ag,chloride)-less};
}

const chemSymbols="H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr".split(" ");
const chemOrbitals=[["1s",2],["2s",2],["2p",6],["3s",2],["3p",6],["4s",2],["3d",10],["4p",6]];

function chemElectronConfig(z) {
  let remaining=z;
  const filled=chemOrbitals.map(([name,capacity])=>{
    const electrons=Math.min(capacity,remaining);
    remaining-=electrons;
    return {name,electrons,orbitals:capacity/2};
  });
  if(z===24||z===29){filled[5].electrons--;filled[6].electrons++;}
  return filled;
}

function chemDrawOrbitalRows(ctx,width,height,groups) {
  const rows=groups.filter(row=>row.electrons||row.showEmpty);
  const rowHeight=Math.min(25,(height-23)/rows.length);
  const size=Math.min(25,(width-90)/6);
  ctx.textBaseline="middle";
  for(const [i,row] of rows.entries()){
    const y=(height-rows.length*rowHeight)/2+i*rowHeight;
    ctx.font="600 13px system-ui";
    ctx.fillStyle="#23454a";
    ctx.fillText(row.name,15,y+rowHeight/2);
    for(let j=0;j<row.orbitals;j++){
      const x=68+j*(size+5);
      const electrons=Number(row.electrons>j)+Number(row.electrons>j+row.orbitals);
      ctx.fillStyle=electrons?"#e7f2ef":"#f4f5f8";
      ctx.fillRect(x,y+2,size,rowHeight-4);
      ctx.strokeStyle="#7b9994";
      ctx.strokeRect(x,y+2,size,rowHeight-4);
      ctx.fillStyle="#126d60";
      ctx.font="12px system-ui";
      ctx.fillText(["","↑","↑↓"][electrons],x+3,y+rowHeight/2);
    }
  }
}

const chemShapeModes=[
  ["CO₂","AX₂","直线形","180°",2,0,[[1,0,0],[-1,0,0]],"C","O"],
  ["BF₃","AX₃","平面三角形","120°",3,0,[[0,-1,0],[0.866,0.5,0],[-0.866,0.5,0]],"B","F"],
  ["CH₄","AX₄","正四面体","109.47°",4,0,[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]],"C","H"],
  ["NH₃","AX₃E","三角锥形","约 107°",3,1,[[0,0.36,0.93],[0.806,0.36,-0.465],[-0.806,0.36,-0.465],[0,-1,0]],"N","H"],
  ["H₂O","AX₂E₂","折线形","约 104.5°",2,2,[[0.791,0.612,0],[-0.791,0.612,0],[0,-0.577,0.816],[0,-0.577,-0.816]],"O","H"],
  ["PCl₅","AX₅","三角双锥形","90° / 120° / 180°",5,0,[[1,0,0],[-0.5,0,0.866],[-0.5,0,-0.866],[0,1,0],[0,-1,0]],"P","Cl"],
  ["SF₆","AX₆","正八面体","90° / 180°",6,0,[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],"S","F"],
];

function chemDrawMolecule(ctx,width,height,mode,angle) {
  const [, , , , bonded,,vectors,center,ligand]=mode;
  const az=angle*Math.PI/180, tilt=0.29, radius=Math.min(width,height)*0.32;
  const origin=[width/2,height/2];
  const points=vectors.map(([x,y,z],i)=>{
    const length=Math.hypot(x,y,z);
    const rotatedX=(x*Math.cos(az)+z*Math.sin(az))/length;
    const rotatedZ=(z*Math.cos(az)-x*Math.sin(az))/length;
    return {x:origin[0]+radius*rotatedX,
      y:origin[1]+radius*(y/length*Math.cos(tilt)-rotatedZ*Math.sin(tilt)),
      depth:y/length*Math.sin(tilt)+rotatedZ*Math.cos(tilt),label:i<bonded?ligand:"••",lone:i>=bonded};
  }).sort((a,b)=>a.depth-b.depth);
  function atom(point,isCenter=false){
    ctx.beginPath();
    ctx.fillStyle=isCenter?"#0f665c":point.lone?"#f2e4f7":"#e2eef6";
    ctx.strokeStyle=point.lone?"#9173a0":"#527b85";
    ctx.arc(point.x,point.y,isCenter?20:15,0,2*Math.PI);
    ctx.fill();ctx.stroke();
    ctx.fillStyle=isCenter?"#fff":point.lone?"#754885":"#24484f";
    ctx.font="700 13px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(point.label,point.x,point.y);
  }
  for(const point of points){
    ctx.beginPath();ctx.strokeStyle=point.lone?"#9e79af":"#437188";
    ctx.lineWidth=point.lone?1.5:Math.max(2,4+2*point.depth);
    ctx.setLineDash(point.lone?[5,4]:[]);
    ctx.moveTo(...origin);ctx.lineTo(point.x,point.y);ctx.stroke();
  }
  ctx.setLineDash([]);ctx.lineWidth=1;
  points.filter(p=>p.depth<0).forEach(p=>atom(p));
  atom({x:origin[0],y:origin[1],label:center},true);
  points.filter(p=>p.depth>=0).forEach(p=>atom(p));
}

function chemCrystalOccupancy(n,high) {
  const lower=Math.min(n,high?3:6);
  let t=lower,e=Math.min(n-lower,high?2:4);
  const remaining=n-t-e;
  t+=Math.min(6-t,remaining);
  e=n-t;
  const pairs=Math.max(0,t-3)+Math.max(0,e-2);
  return {t,e,pairs,unpaired:n-2*pairs,cfse:-0.4*t+0.6*e};
}

const chemModels = {
  masses:chemSection("分子量分布与不同平均值","点图改长链的条数比例。黏均值用同一溶剂、温度下的 Mark–Houwink 指数 a。",[
    chemField("low","短链分子量","kg/mol",20,1,100),chemField("high","长链分子量","kg/mol",100,100,1000),
    chemField("fraction","长链占总条数","%",20,0,100),chemField("exponent","黏度指数 a","",0.7,0.2,1.2)],["fraction"],({low,high,fraction,exponent})=>{
    const n=x=>(1-x/100)*low+x/100*high;
    const w=x=>((1-x/100)*low**2+x/100*high**2)/n(x);
    const z=x=>((1-x/100)*low**3+x/100*high**3)/((1-x/100)*low**2+x/100*high**2);
    const v=x=>(((1-x/100)*low**(1+exponent)+x/100*high**(1+exponent))/n(x))**(1/exponent);
    return {values:[["数均 Mₙ",pcUnit(n(fraction),"kg/mol")],["质均 M_w",pcUnit(w(fraction),"kg/mol")],
      ["黏均 M_v",pcUnit(v(fraction),"kg/mol")],["z 均 M_z",pcUnit(z(fraction),"kg/mol")],["分散度 Đ = M_w/Mₙ",pcFormat(w(fraction)/n(fraction))],
      ["长链质量份额",chemPercent(fraction/100*high/n(fraction))]],
      chart:{x:"长链条数比例 / %",y:"平均分子量 / (kg/mol)",from:0,to:100,point:fraction,yPrecision:4,
        series:[pcSeries("数均 Mₙ",pcTeal,n),pcSeries("质均 M_w",pcAmber,w,[5,3]),
          pcSeries("黏均 M_v",pcViolet,v,[4,2]),pcSeries("z 均 M_z",pcBlue,z,[2,3])]}};
  }),
  carothers:chemSection("逐步聚合的转化率与计量偏差","A₂＋B₂ 线性反应，r = A/B 初始官能团计量比（少 / 多），p 是少量官能团反应程度。",[
    chemField("p","官能团反应程度 p","%",98,0,99.9),chemField("r","计量比 r","0–1",0.98,0.5,1)],["p"],({p,r})=>{
    const xn=(x,ratio)=>(1+ratio)/(1+ratio-2*ratio*x/100);
    return {values:[["当前数均聚合度 Xₙ",pcFormat(xn(p,r))],["精确等当量时 Xₙ",pcFormat(xn(p,1))],
      ["当前配比在 p→1 的上限",r===1?"无有限上限":pcFormat((1+r)/(1-r))]],
      chart:{x:"p / %",y:"log₁₀ Xₙ",from:0,to:99.9,point:p,samples:[90,95,98,99,99.5,99.9],yPrecision:4,
        series:[pcSeries("输入配比",pcTeal,x=>Math.log10(xn(x,r))),pcSeries("等当量",pcAmber,x=>Math.log10(xn(x,1)),[5,3])]},
      chartNote:"纵轴取对数以保留高转化率附近的陡增；上面的 Xₙ 仍为线性值。"};
  }),
  radical:chemSection("自由基稳态与链转移","模型按偶合终止计算平均纯动力学链长和 Xₙ。I 的单位为 mmol/L，忽略黏度反馈，链转移后立即重新引发。",[
    chemField("I","引发剂 [I]","mmol/L",2,0.01,20),chemField("M","单体 [M]","mol/L",3,0.1,8),
    chemField("kd","分解常数 k_d","10⁻⁵ s⁻¹",2,0.1,20),chemField("kp","增长常数 k_p","L/(mol·s)",300,10,3000),
    chemField("kt","终止常数 k_t","10⁷ L/(mol·s)",1,0.1,30),chemField("transfer","转移项 C_S[S]/[M]","10⁻³",0.5,0,10)],["I"],({I,M,kd,kp,kt,transfer})=>{
    const initiation=x=>2*0.6*kd*1e-5*x*1e-3;
    const radicals=x=>Math.sqrt(initiation(x)/(2*kt*1e7));
    const rate=x=>kp*M*radicals(x);
    const length=rate(I)/initiation(I);
    const dp=1/(1/(2*length)+transfer*1e-3);
    return {values:[["自由基浓度",pcUnit(radicals(I),"mol/L")],["聚合速率 Rₚ",pcUnit(1000*rate(I),"mmol/(L·s)")],
      ["动力学链长 ν̄",pcFormat(length)],["含转移的数均聚合度 Xₙ",pcFormat(dp)]],
      chart:chemLine("[I] / (mmol/L)","Rₚ / [mmol/(L·s)]",0.01,20,I,x=>1000*rate(x)),
      chartNote:"引发效率取 0.60。其他输入固定时，图线按引发剂浓度的平方根增长。"};
  }),
  copolymer:{
    ...chemSection("共聚组成与批式漂移","f₁ 为液相单体 1 的摩尔分数，F₁ 是此刻生成的共聚物中单体 1 的摩尔分数。上图点选初始进料。",[
      chemField("feed","初始 f₁,₀","0–1",0.5,0,1),chemField("r1","竞聚率 r₁","",1.8,0.03,8),
      chemField("r2","竞聚率 r₂","",0.35,0.03,8),chemField("X","整体转化率 X","%",50,0,95)],["feed"],({feed,r1,r2,X})=>{
      const instantaneous=x=>chemCopolymer(x,r1,r2);
      const history=chemFeedHistory(feed,r1,r2);
      const x=X/100,current=history(x);
      const cumulative=t=>t===0?instantaneous(feed):pcClamp((feed-(1-t)*history(t))/t,0,1);
      const azeo=Math.abs(2-r1-r2)>1e-12?(1-r2)/(2-r1-r2):NaN;
      return {values:[["当前剩余单体 f₁",chemPercent(current)],["当前瞬时共聚 F₁",chemPercent(instantaneous(current))],
        ["累计产物中单体 1",chemPercent(cumulative(x))],["内部恒比点",azeo>0&&azeo<1?pcFormat(azeo,4):r1===1&&r2===1?"任意组成均恒比":"无"]],
        chart:{x:"剩余单体组成 f₁",y:"瞬时共聚组成 F₁",from:0,to:1,point:feed,yRange:[0,1],yPrecision:3,
          series:[pcSeries("瞬时共聚组成",pcTeal,instantaneous),pcSeries("F₁ = f₁",pcAmber,v=>v,[5,3])]},
        secondaryChart:{x:"批式转化率 X / %",y:"单体 1 的摩尔比例 / %",from:0,to:95,point:X,percent:true,
          series:[pcSeries("剩余 f₁",pcBlue,t=>100*history(t/100)),pcSeries("累计 F₁",pcAmber,t=>100*cumulative(t/100),[5,3])]},
        chartNote:"上图绿线为瞬时组成，橙虚线是等组成线。下图蓝线是剩余单体组成，橙虚线是累计共聚组成。"};
    }),secondary:true,
  },
  living:chemSection("理想活性链的分子量控制","瞬时引发，每个有效引发中心形成一条活性链。反应中无链终止和不可逆链转移。",[
    chemField("X","单体转化率","%",75,0,100),chemField("ratio","初始单体／引发剂摩尔比","",100,1,1000),
    chemField("eta","形成有效链的比例","%",100,1,100),chemField("monomer","单体摩尔质量","g/mol",144.13,20,500),
    chemField("units","每单体形成的重复单元数","",2,1,2,1)],["X"],({X,ratio,eta,monomer,units})=>{
    const added=x=>ratio*x/eta;
    return {values:[["每条链消耗的单体分子数",pcFormat(added(X))],["按重复单元计的 Xₙ",pcFormat(units*added(X))],
      ["主链的 Mₙ（未计端基）",pcUnit(added(X)*monomer/1000,"kg/mol")]],
      chart:chemLine("转化率 / %","主链 Mₙ / (kg/mol)",0,100,X,x=>added(x)*monomer/1000),
      chartNote:"默认是丙交酯，单体摩尔质量约 144.13 g/mol，每个开环并入 2 个乳酸重复单元。"};
  }),
  processes:chemSection("聚合放热的绝热温升量级","均匀热容、恒定放热、绝热的能量守恒示意。用来比较稀释前后的量级。",[
    chemField("X","单体转化率","%",60,0,100),chemField("loading","体系初始单体质量份额","%",50,1,100),
    chemField("heat","单体聚合放热","kJ/kg 单体",450,100,1000),chemField("cp","体系比热容","kJ/(kg·K)",2,1,5)],["X"],({X,loading,heat,cp})=>{
    const rise=x=>loading/100*x/100*heat/cp;
    return {values:[["体系放出的热",pcUnit(rise(X)*cp,"kJ/kg")],["模型绝热温升 ΔT",pcUnit(rise(X),"K")]],
      chart:chemLine("转化率 / %","ΔT / K",0,100,X,rise)};
  }),
  gel:chemSection("交联网络与凝胶点","理想的等官能度 f 个位点体系。每个键独立、反应概率相同、忽略闭环。真实凝胶点还取决于官能团配比和空间结构。",[
    chemField("f","每个单体官能度 f","整数",3,3,6,1),chemField("p","位点成键概率 p","%",65,0,100)],["p"],({f,p})=>{
    const threshold=1/(f-1), gel=x=>100*chemGelFraction(f,x/100);
    return {values:[["凝胶临界 p_c",chemPercent(threshold)],["沿一个支路的平均后续分支数",pcFormat(p/100*(f-1))],
      ["无限网络中的单体比例",pcUnit(gel(p),"%")]],
      chart:{...chemLine("位点成键率 / %","凝胶比例 / %",0,100,p,gel),percent:true,samples:[threshold*100],
        segments:[{points:[[threshold*100,0],[threshold*100,100]],dash:[4,4],color:pcBlue}]},
      chartNote:"蓝线标出理论凝胶点，橙点为当前成键概率。"};
  }),
  scission:chemSection("随机断链与数均聚合度","固定结构单元总数，每断一根主链键，链条数增加一条。忽略交联和溶出。",[
    chemField("initial","初始 Xₙ","",500,10,10000),chemField("q","初始主链键断裂比例","%",1,0,10)],["q"],({initial,q})=>{
    const dp=x=>1/(1/initial+x/100*(1-1/initial));
    return {values:[["老化后 Xₙ",pcFormat(dp(q))],["链条数倍数",pcFormat(initial/dp(q))]],chart:chemLine("断键比例 / %","Xₙ",0,10,q,dp)};
  }),
  atoms:chemSection("电子排布与轨道盒","输入中性原子的原子序数 Z。1–36 号元素采用基态排布，含 Cr 和 Cu 的常见基态特例。",[
    chemField("Z","原子序数 Z","整数",26,1,36,1)],null,({Z})=>{
    const groups=chemElectronConfig(Z), occupied=groups.filter(g=>g.electrons);
    const unpaired=occupied.reduce((sum,g)=>sum+Math.min(g.electrons,2*g.orbitals-g.electrons),0);
    return {values:[["元素",chemSymbols[Z-1]],["基态电子排布",occupied.map(g=>g.name+"["+g.electrons+"]").join(" ")],
      ["示意中的未成对电子",String(unpaired)]],
      chart:{label:"中性原子基态电子排布的轨道盒",render:(ctx,w,h)=>chemDrawOrbitalRows(ctx,w,h,groups)},
      chartNote:"每个盒代表一个空间轨道，箭头表示自旋。过渡金属阳离子须按离子能级重新判断。"};
  }),
  shapes:{
    ...chemSection("VSEPR 分子形状与旋转","选择分子，再改观察角。实线为键，紫色虚线指向孤对电子区域。",[
      chemField("species","分子","",4),chemField("angle","旋转角","°",25,-180,180)],null,({species,angle})=>{
      const mode=chemShapeModes[species], [name,notation,shape,bondAngle,bonded,lone]=mode;
      return {values:[["分子 / 类型",name+" · "+notation],["分子构型",shape],["典型键角",bondAngle],["成键区 / 孤对",bonded+" / "+lone]],
        chart:{label:name+" 的空间结构示意",render:(ctx,w,h)=>chemDrawMolecule(ctx,w,h,mode,angle)},
        chartNote:"视角改变的是投影；读键角看数值栏。键长、原子大小和孤对形状为示意。"};
    }),choices:{species:chemShapeModes.map((row,i)=>[i,row[0]])},
  },
  equilibrium:chemSection("反应进度、反应商与平衡压力","教学模型 N₂ + 3H₂ ⇌ 2NH₃。理想气体，起始为 1 mol N₂、3 mol H₂ 和可调的惰性气体。",[
    chemField("pressure","总压 P","bar",10,1,100),chemField("inert","初始惰性气体","mol",0,0,20),
    chemField("logK","给定温度的 log₁₀K","",-2,-8,8),chemField("extent","读图反应进度 ξ","mol",0.4,0.0001,0.9999)],["extent"],({pressure,inert,logK,extent})=>{
    const logQ=x=>2*Math.log10(2*x)-Math.log10(1-x)-3*Math.log10(3*(1-x))+2*Math.log10((4-2*x+inert)/pressure);
    const eq=pcBisect(logQ,logK,1e-12,1-1e-12);
    const difference=logQ(extent)-logK;
    return {values:[["平衡进度 ξ",pcUnit(eq,"mol")],["平衡产物 NH₃",pcUnit(2*eq,"mol")],["当前 log₁₀Q",pcFormat(logQ(extent))],
      ["当前驱动力",Math.abs(difference)<1e-8?"接近平衡":difference<0?"正向生成 NH₃":"逆向消耗 NH₃"]],
      chart:{x:"反应进度 ξ / mol",y:"log₁₀ Q 或 log₁₀ K",from:0.0001,to:0.9999,point:extent,samples:[eq,0.99,0.999],
        series:[pcSeries("log Q",pcTeal,logQ),pcSeries("log K",pcAmber,()=>logK,[5,3])],yPrecision:4}};
  }),
  acid:chemSection("一元弱酸滴定和缓冲区","理想稀溶液，25 ℃，强碱滴定单质子酸。计算统一解电荷守恒，自动包含水的自解离。",[
    chemField("pKa","弱酸 pKₐ","",4.76,2,11),chemField("acid","初始弱酸浓度","mol/L",0.1,0.0001,0.2),
    chemField("base","滴定碱浓度","mol/L",0.1,0.0001,0.2),chemField("ratio","加入碱的当量比","",0.5,0,2)],["ratio"],({pKa,acid,base,ratio})=>{
    const ph=x=>chemAcidTitration(pKa,acid,base,x);
    return {values:[["当前 pH",pcFormat(ph(ratio))],["半当量 pH",pcFormat(ph(0.5))],["当量点 pH",pcFormat(ph(1))],
      ["达到当量点所需 V碱 / V酸",pcFormat(acid/base)]],
      chart:{...chemLine("碱的当量比 n(OH⁻)/n₀(HA)","pH",0,2,ratio,ph),yRange:[0,14],
        samples:[0.99,0.999,1,1.001,1.01],segments:[{points:[[1,0],[1,14]],dash:[4,4],color:pcBlue}]},
      chartNote:"蓝线是当量点。pH 用平衡求解，半当量附近常可近似 pH≈pKₐ。"};
  }),
  precipitation:chemSection("AgCl 沉淀量与两个游离离子","把输入看成混合后的分析浓度。25 ℃，用 Kₛₚ=1.8×10⁻¹⁰，忽略络合及活度修正。",[
    chemField("ag","总加入银","μmol/L",100,1,10000),chemField("logCl","log₁₀(加入 Cl / mol·L⁻¹)","",-3,-8,-2)],["logCl"],({ag,logCl})=>{
    const ksp=1.8e-10, A=ag*1e-6;
    const eq=x=>chemSilverEquilibrium(A,10**x,ksp), now=eq(logCl);
    return {values:[["初始 Qₛₚ/Kₛₚ",pcFormat(A*10**logCl/ksp)],["平衡游离 Ag⁺",pcUnit(now.ag*1e6,"μmol/L")],
      ["平衡游离 Cl⁻",pcUnit(now.chloride*1e6,"μmol/L")],["生成 AgCl 当量",pcUnit(now.solid*1e6,"μmol/L")]],
      chart:{x:"log₁₀(加入 Cl / mol·L⁻¹)",y:"银的量 / (μmol/L)",from:-8,to:-2,point:logCl,yPrecision:4,
        samples:[Math.log10(ksp/A),Math.log10(A)],series:[pcSeries("游离 Ag⁺",pcTeal,x=>1e6*eq(x).ag),pcSeries("沉淀 AgCl",pcAmber,x=>1e6*eq(x).solid,[5,3])]}};
  }),
  redox:chemSection("Zn–Cu 电池的反应趋势","25 ℃。Zn(s)+Cu²⁺ ⇌ Zn²⁺+Cu(s)，物种活度为无量纲。E°取 1.102 V。",[
    chemField("logQ","log₁₀[a(Zn²⁺)/a(Cu²⁺)]","",2,-12,12)],["logQ"],({logQ})=>{
    const emf=q=>1.102-chemNernst*q/2;
    return {values:[["电动势 E",pcUnit(emf(logQ),"V")],["反应自由能 ΔᵣG",pcUnit(-2*pcF*emf(logQ)/1000,"kJ/mol")],
      ["达到平衡所需 log₁₀Q",pcFormat(2*1.102/chemNernst)]],chart:chemLine("log₁₀ Q","E / V",-12,12,logQ,emf)};
  }),
  complex:chemSection("1∶1 配位的质量守恒","理想稀溶液 M+L ⇌ ML。K 是可调的教学参数，默认数值用来说明有限配体和游离配体的差别。",[
    chemField("metal","总金属浓度","mmol/L",1,0.01,10),chemField("ligand","总配体浓度","mmol/L",2,0,20),
    chemField("logK","log₁₀K_f（浓度式）","",4,1,9)],["ligand"],({metal,ligand,logK})=>{
    const invK=1000*10**(-logK);
    const bound=L=>{
      const B=metal+L+invK;
      return 2*metal*L/(B+Math.sqrt((metal-L)**2+2*(metal+L)*invK+invK**2));
    };
    const ml=bound(ligand);
    return {values:[["配合物 [ML]",pcUnit(ml,"mmol/L")],["游离配体 [L]",pcUnit(ligand-ml,"mmol/L")],
      ["金属被配位比例",chemPercent(ml/metal)]],
      chart:{...chemLine("总配体 / (mmol/L)","配位金属 / %",0,20,ligand,x=>100*bound(x)/metal),percent:true,samples:[metal]}};
  }),
  crystalField:chemSection("八面体晶体场的高低自旋","比较理想八面体的轨道分裂与电子配对能。图示只画能量较低的占据；能量相等时采用一种示意。",[
    chemField("n","d 电子数","整数",6,0,10,1),chemField("delta","分裂 Δₒ","kJ/mol",150,20,450),
    chemField("pair","每一对电子的代价 P","kJ/mol",200,20,450)],null,({n,delta,pair})=>{
    const high=chemCrystalOccupancy(n,true), low=chemCrystalOccupancy(n,false);
    const eH=delta*high.cfse+pair*high.pairs, eL=delta*low.cfse+pair*low.pairs;
    const mode=eH<=eL?high:low;
    const state=high.t===low.t?"两种填法相同":Math.abs(eH-eL)<1e-8?"两种能量相同":eH<eL?"高自旋":"低自旋";
    return {values:[["有利占据",state],["t₂g / e_g 电子数",mode.t+" / "+mode.e],["未成对电子",String(mode.unpaired)],
      ["晶体场稳定能 CFSE",pcUnit(mode.cfse*delta,"kJ/mol")],["高／低自旋总能差 E_H−E_L",pcUnit(eH-eL,"kJ/mol")]],
      chart:{label:"八面体晶体场分裂与电子占据",render:(ctx,width,height)=>{
        const lower=height*0.71, upper=height*0.26;
        const arrowX=Math.max(width/2+72,width-54);
        ctx.font="13px system-ui";ctx.fillStyle="#344b52";ctx.textBaseline="middle";
        for(const [label,count,orbitals,y] of [["e_g",mode.e,2,upper],["t₂g",mode.t,3,lower]]){
          ctx.fillText(label,12,y);
          for(let i=0;i<orbitals;i++){
            const x=width/2+(i-(orbitals-1)/2)*42;ctx.strokeStyle="#668984";ctx.fillStyle="#e8f2f0";
            ctx.fillRect(x-16,y-13,32,26);ctx.strokeRect(x-16,y-13,32,26);
            ctx.fillStyle="#205d55";ctx.fillText(["","↑","↑↓"][Number(count>i)+Number(count>i+orbitals)],x-10,y);
          }
          const tickStart=width/2+(orbitals-1)*21+22;
          ctx.strokeStyle="#8aa39d";ctx.lineWidth=1;ctx.setLineDash([4,3]);
          ctx.beginPath();ctx.moveTo(tickStart,y);ctx.lineTo(arrowX+6,y);ctx.stroke();
        }
        ctx.setLineDash([]);ctx.strokeStyle="#4d6864";ctx.fillStyle="#4d6864";ctx.lineWidth=1.4;
        ctx.beginPath();ctx.moveTo(arrowX,upper+3);ctx.lineTo(arrowX,lower-3);ctx.stroke();
        for(const [yTip,dir] of [[upper,1],[lower,-1]]){
          ctx.beginPath();ctx.moveTo(arrowX,yTip);
          ctx.lineTo(arrowX-3.5,yTip+dir*6.5);ctx.lineTo(arrowX+3.5,yTip+dir*6.5);
          ctx.closePath();ctx.fill();
        }
        ctx.lineWidth=1;ctx.fillStyle="#354d56";ctx.fillText("Δₒ",arrowX+8,(upper+lower)/2);
      }},
      chartNote:"能级高低作示意，图中 Δₒ 的像素高度固定。配对能计入总能，CFSE 只计 d 轨道分裂项。"};
  }),
  carbonate:chemSection("碳酸体系的三种物种分布","25 ℃ 封闭水相中的总无机碳。H₂CO₃* 合并 CO₂(aq) 和 H₂CO₃。使用表观 pKₐ₁=6.35、pKₐ₂=10.33。",[
    chemField("pH","设定 pH","",8.3,3,13)],["pH"],({pH})=>{
    function fractions(ph){
      const a=10**(ph-6.35),b=10**(2*ph-6.35-10.33),sum=1+a+b;
      return [1/sum,a/sum,b/sum];
    }
    const ions=["H₂CO₃*","HCO₃⁻","CO₃²⁻"], colors=[pcTeal,pcAmber,pcBlue];
    return {values:ions.map((name,i)=>[name,chemPercent(fractions(pH)[i])]),
      chart:{x:"pH",y:"物种比例 / %",from:3,to:13,point:pH,percent:true,samples:[6.35,10.33],
        series:ions.map((name,i)=>pcSeries(name,colors[i],ph=>100*fractions(ph)[i],i?[5,2*i]:undefined))}};
  }),
  manganese:chemSection("高锰酸根还原电位与 pH","25 ℃，代表性半反应采用单位含锰水溶物种活度、纯 MnO₂ 和水。纵轴为相对于 SHE 的平衡电位。",[
    chemField("pH","pH","",7,0,14)],["pH"],({pH})=>{
    const ionE0=1.507, oxideToIonE0=1.23;
    const oxideE0=(5*ionE0-2*oxideToIonE0)/3;
    const toIon=ph=>ionE0-8/5*chemNernst*ph;
    const toOxide=ph=>oxideE0-4/3*chemNernst*ph;
    return {values:[["MnO₄⁻/Mn²⁺",pcUnit(toIon(pH),"V")],["MnO₄⁻/MnO₂",pcUnit(toOxide(pH),"V")]],
      chart:{x:"pH",y:"E / V（vs SHE）",from:0,to:14,point:pH,yPrecision:4,
        series:[pcSeries("MnO₄⁻/Mn²⁺",pcTeal,toIon),pcSeries("MnO₄⁻/MnO₂",pcAmber,toOxide,[5,3])]},
      chartNote:"两条线只比较选定的半反应。产物还取决于实际电位、还原剂、其他锰物种及动力学。"};
  }),
};
