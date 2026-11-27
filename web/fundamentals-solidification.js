"use strict";

function fDrawIngot(canvas){
  const plot=diffOpenPlot(canvas);
  if(!plot)return;
  const {ctx,width,height}=plot,left=12,top=45,w=width-24,h=height-91;
  const bands=[0,.10,.33,.67,.90,1];
  const palettes=[
    ["#9cbdca","#bad2da","#a5c6d3"],["#d8ba84","#e7d0a1","#c9ae80"],
    ["#afd2c4","#c7e0d4","#9fc3b5"],["#d8ba84","#e7d0a1","#c9ae80"],
    ["#9cbdca","#bad2da","#a5c6d3"]
  ];
  const sizes=[22,12,19,12,22];
  const aspects=sizes.map((_,i)=>w*(bands[i+1]-bands[i])/h/(i%2===1?4:1));
  const sites=sizes.map((count,i)=>fGrainSites(count,aspects[i]));
  const columns=Math.ceil(w/2),rows=Math.ceil(h/2);
  const labels=new Uint16Array(columns*rows);
  for(let row=0;row<rows;row++){
    const y=(row+.5)/rows;
    const py=top+Math.round(row*h/rows),nextY=top+Math.round((row+1)*h/rows);
    const waviness=.013*Math.sin(16*y)+.007*Math.sin(37*y+1);
    const edges=[0,bands[1]+.4*waviness,bands[2]+waviness,bands[3]-waviness,bands[4]-.4*waviness,1];
    for(let col=0,zone=0;col<columns;col++){
      const x=(col+.5)/columns;
      while(x>=edges[zone+1])zone++;
      const xInZone=(x-edges[zone])/(edges[zone+1]-edges[zone]);
      const grain=fNearestGrain(xInZone,y,sites[zone],aspects[zone]).index;
      const i=row*columns+col,label=zone*32+grain;
      labels[i]=label;
      const edge=(col>0&&labels[i-1]!==label)||(row>0&&labels[i-columns]!==label);
      const palette=palettes[zone];
      ctx.fillStyle=edge?"#f8faf7":palette[grain%palette.length];
      const px=left+Math.round(col*w/columns),nextX=left+Math.round((col+1)*w/columns);
      ctx.fillRect(px,py,nextX-px,nextY-py);
    }
  }
  ctx.strokeStyle="#77918a";
  ctx.strokeRect(left,top,w,h);
  diffText(ctx,"模壁冷激层",left,top-12,"#355e88");
  diffText(ctx,"中心等轴晶",width/2,top-12,"#376d60","center");
  diffText(ctx,"模壁冷激层",width-left,top-12,"#355e88","right");
  diffText(ctx,"柱状晶 →",left+.215*w,top+h+18,"#735526","center");
  diffText(ctx,"← 柱状晶",left+.785*w,top+h+18,"#735526","center");
  diffText(ctx,"典型铸锭横截面 · 靠模壁向内生长",width/2,height-9,"#334a48","center");
}

fundamentalsPages.nucleation = {
  title:"形核、长大与偏析",
  topics:[
    {
      title:"均匀与非均匀形核",
      intro:"改过冷度、界面能和接触角，对比球形晶核与平坦基底上球冠晶核的能垒。",
      inputs:[["under","过冷度 ΔT",10,180,1,70,"K"],["gamma","固液界面能 γ",0.08,0.34,0.01,0.2,"J/m²"],
        ["angle","接触角 θ",0,180,1,70,"°"]],
      charts:["自由能变化与临界半径"],
      derivation:`<p class="fundamentals-formula">|Δgᵥ| ≈ Lᵥ ΔT/Tₘ<br>ΔG(r) = 4πr²γ − 4πr³|Δgᵥ|/3<br>r* = 2γ/|Δgᵥ|，ΔG* = 16πγ³/(3|Δgᵥ|²)</p>
        <p>对 r 求导找极大值。取教学常数 Tₘ = 1350 K，体积熔化潜热 Lᵥ = 1.8 × 10⁹ J/m³。平坦基底上的球冠模型将整条曲线乘 f(θ) = (2 + cos θ)(1 − cos θ)²/4。θ 为 0° 时能垒为零，此图保留曲率半径作为几何参照。</p>
        <p><a href="${fBook}" target="_blank" rel="noopener noreferrer">教材目录 · 9.2 形核</a></p>`,
      exercise:"<p>固定 γ，把过冷度从 60 K 调到 120 K。临界半径变为一半，均匀形核能垒变为四分之一。再把 θ 调成 90°，球冠能垒等于同条件下均匀形核能垒的一半。</p>",
      draw([canvas],{under,gamma,angle}){
        const model=fClassicalNucleation(under,gamma,angle), r=model.radius*1e9, barrier=model.barrier/1e-18;
        const at=x=>{const q=x/r;return barrier*(3*q*q-2*q*q*q);};
        const xmax=1.67*r;
        const axes=fAxes(canvas,0,xmax,Math.min(-.2*barrier,at(xmax)),1.16*barrier,"晶核曲率半径 / nm","ΔG / (10⁻¹⁸ J)");
        if(axes){
          axes.line(fColors.green,pSeries(0,xmax,at),2.4);
          axes.line(fColors.orange,pSeries(0,xmax,x=>at(x)*model.cap),2,[5,4]);
          axes.line(fColors.blue,[[r,0],[r,barrier]],1,[4,3]);
          axes.dot(r,barrier,fColors.green);axes.dot(r,barrier*model.cap,fColors.orange);
        }
        return [["临界曲率半径",pNumber(r)+" nm"],["绿实线 · 均匀形核能垒",model.barrier.toExponential(3)+" J"],
          ["橙虚线 · 球冠能垒", (model.barrier*model.cap).toExponential(3)+" J"],["形状因子 f(θ)",model.cap.toFixed(4)]];
      },
    },
    {
      title:"平衡凝固与 Scheil 偏析",
      intro:"切换 k 的大小，读残液成分和刚形成的固相成分。两幅图都用固相分数作横轴。",
      inputs:[["c0","初始成分 C₀",0.2,6,0.1,2,"wt%"],["k","分配系数 k",0.30,1.55,0.01,0.55,""],
        ["solid","已凝固比例",0,0.92,0.01,0.65,""]],
      charts:["残液成分","界面新形成的固相成分"],
      derivation:`<p class="fundamentals-formula">界面分配 Cₛ = k Cₗ<br>平衡 Cₗ = C₀/[1+(k−1)fₛ]<br>Scheil Cₗ = C₀(1−fₛ)ᵏ⁻¹</p>
        <p>平衡式来自两相的总溶质守恒，两相充分扩散。Scheil 式取液相完全混合、固相无扩散、界面局部平衡，由 d[(1−fₛ)Cₗ] = −Cₛ dfₛ 积分。计算用常数 k，范围截至 fₛ = 0.92。遇到共晶、包晶等新反应时应改用相应的反应模型。</p>
        <p><a href="${fBook}" target="_blank" rel="noopener noreferrer">教材目录 · 9.4 固溶体长大及偏析</a></p>`,
      exercise:"<p>取 C₀ = 2 wt%、k = 0.5、fₛ = 0.75。平衡残液为 3.2 wt%，Scheil 残液为 4.0 wt%，此刻刚形成的固相分别为 1.6 和 2.0 wt%。把 k 改为 1，两幅图都变成水平线。</p>",
      draw(charts,{c0,k,solid}){
        const now=fSolidificationPaths(c0,k,solid);
        for(const [i,[a,b]] of [["equilibrium","scheil"],["equilibriumSolid","scheilSolid"]].entries()){
          const get=(x,key)=>fSolidificationPaths(c0,k,x)[key];
          const ymax=1.14*Math.max(get(0,a),get(.92,a),get(.92,b));
          const axes=fAxes(charts[i],0,.92,0,ymax,"固相分数 fₛ","溶质 / wt%");
          if(!axes)continue;
          axes.line(fColors.green,pSeries(0,.92,x=>get(x,a)),2.5);
          axes.line(fColors.orange,pSeries(0,.92,x=>get(x,b)),2,[5,4]);
          axes.line(fColors.blue,[[solid,0],[solid,Math.max(now[a],now[b])]],1,[3,3]);
          axes.dot(solid,now[a],fColors.green);axes.dot(solid,now[b],fColors.orange);
        }
        return [["绿实线 · 平衡残液",now.equilibrium.toFixed(3)+" wt%"],["橙虚线 · Scheil 残液",now.scheil.toFixed(3)+" wt%"],
          ["平衡新固相",now.equilibriumSolid.toFixed(3)+" wt%"],["Scheil 新固相",now.scheilSolid.toFixed(3)+" wt%"]];
      },
    },
    {
      title:"成分过冷与铸锭组织",
      intro:"左图计算平面界面前方的成分过冷区，两条线均以界面温度为零。右图给出常见铸锭横截面，分区仅作定性对照。",
      inputs:[["k","分配系数 k",0.30,0.95,0.01,0.55,""],["speed","界面速度 R",1,30,0.5,4,"μm/s"],
        ["gradient","实际温度梯度 G",0.5,35,0.5,4,"K/mm"]],
      charts:["界面前方实际温度与局部液相线","铸锭的典型晶粒分区 · 独立示意"],
      derivation:`<p class="fundamentals-formula">Cₗ(z) = C₀[1+(1/k−1) exp(−zR/Dₗ)]<br>成分过冷条件 G &lt; |m| C₀ (1/k−1) R/Dₗ</p>
        <p>用稳态平面前沿、液相纯扩散、固相不扩散和直线液相线近似。示意取 C₀ = 3 wt%、|m| = 4 K/(wt%)、Dₗ = 3 × 10⁻⁹ m²/s。阴影表示局部液相线高于实际温度。右图是常见的铸锭晶粒分区，分区取决于散热、形核和长大等条件。</p>
        <p><a href="https://www.phase-trans.msm.cam.ac.uk/2026/constitutional_supercooling_calculator.html" target="_blank" rel="noopener noreferrer">剑桥大学 · 定向凝固的成分过冷</a></p>`,
      exercise:"<p>固定 k 和 R，逐渐提高 G。当 G 越过临界梯度，正温差区消失。右图从靠模壁的细等轴冷激层，经沿热流反方向生长的柱状晶，可到中心等轴晶区。点击前两个主题可对照形核与偏析的作用。</p>",
      draw([temperature,structure],{k,speed,gradient}){
        const m=fConstitutional(k,speed,gradient);
        const max=Math.min(8,Math.max(2,4*m.length));
        const axes=fAxes(temperature,0,max,0,1.12*Math.max(m.actual(max),m.liquidus(max)),"距界面 z / mm","相对温度 / K");
        if(axes){
          if(m.extent>0){
            const end=Math.min(max,m.extent);
            const positive=pSeries(0,end,z=>z,100).map(([z])=>z);
            const {ctx}=axes;
            ctx.fillStyle="rgba(174,78,44,.16)";
            ctx.beginPath();ctx.moveTo(axes.x(0),axes.y(0));
            positive.forEach(z=>ctx.lineTo(axes.x(z),axes.y(m.liquidus(z))));
            positive.slice().reverse().forEach(z=>ctx.lineTo(axes.x(z),axes.y(m.actual(z))));
            ctx.closePath();ctx.fill();
          }
          axes.line(fColors.orange,pSeries(0,max,m.liquidus),2.2);
          axes.line(fColors.green,pSeries(0,max,m.actual),2.2);
          if(m.extent>0&&m.extent<=max)axes.dot(m.extent,m.actual(m.extent),fColors.blue);
        }
        fDrawIngot(structure);
        return [["绿线 · 实际温度梯度",pNumber(gradient)+" K/mm"],["橙线 · 界面处液相线斜率",pNumber(m.threshold)+" K/mm"],
          ["当前判读",gradient<m.threshold?"前沿有成分过冷区":"本算例无成分过冷区"],
          ["过冷区终点",m.extent>0?pNumber(m.extent)+" mm"+(m.extent>max?"（超出图示范围）":""):"—"],
          ["最大成分过冷",pNumber(m.liquidus(m.peak)-m.actual(m.peak))+" K"]];
      },
    },
  ],
};

const fFreeInputs=[["omega","相互作用参数 Ω",7,28,0.2,15,"kJ/mol"],["temperature","温度 T",300,1900,5,710,"K"],
  ["bulk","总体成分 xᵦ",0.02,0.98,0.005,0.45,""]];
function fDrawFreeEnergy(charts,modelData,showSpin){
  const {temperature,omega,bulk}=modelData;
  const omegaJ=omega*1000;
  const model=fRegularSolution(temperature,omegaJ);
  const curve=pSeries(0,1,model.g);
  const all=curve.map(p=>p[1]), min=Math.min(...all), max=Math.max(...all);
  const pad=Math.max(.04,.13*(max-min));
  const g=fAxes(charts[0],0,1,min-pad,max+pad,"B 摩尔分数","ΔGₘ / (kJ/mol)");
  const Tmin=270, Tmax=Math.max(1900,1.12*model.Tc);
  const phase=fAxes(charts[1],0,1,Tmin,Tmax,"B 摩尔分数","温度 / K");
  const binodal=[],spinodal=[];
  for(let i=0;i<=100;i++){
    const x=.001+.998*i/100;
    const Tb=omegaJ*(2*x-1)/(fR*Math.log(x/(1-x)));
    binodal.push([x,Math.abs(x-.5)<1e-10?model.Tc:Tb]);
    spinodal.push([x,2*omegaJ*x*(1-x)/fR]);
  }
  if(g){
    g.line(fColors.green,curve,2.4);
    if(model.bin!==undefined){
      const level=model.g(model.bin);
      g.line(fColors.orange,[[model.bin,level],[1-model.bin,level]],2.1);
      g.dot(model.bin,level,fColors.orange);g.dot(1-model.bin,level,fColors.orange);
      if(showSpin)g.line(fColors.purple,pSeries(model.spin,1-model.spin,model.g),3.4);
    }
    g.dot(bulk,model.g(bulk),fColors.blue);
  }
  if(phase){
    phase.line(fColors.green,binodal,2.5);
    if(showSpin)phase.line(fColors.purple,spinodal,2,[5,4]);
    phase.line(fColors.blue,[[0,temperature],[1,temperature]],1,[4,4]);
    phase.dot(bulk,temperature,fColors.blue);
    if(model.bin!==undefined){phase.dot(model.bin,temperature,fColors.orange);phase.dot(1-model.bin,temperature,fColors.orange);}
  }
  return model;
}
fundamentalsPages.freeenergy={
  title:"自由能与相图",
  topics:[
    {
      title:"公切线与杠杆定律",
      intro:"用对称正规溶液演示固溶度间隙。左图的两个公切点投影到右图同一条等温线上。",
      inputs:fFreeInputs,charts:["自由能与公切线","固溶度间隙与当前等温线"],
      derivation:`<p class="fundamentals-formula">ΔGₘ = RT[x ln x+(1−x)ln(1−x)] + Ωx(1−x)<br>两相平衡时两组元的化学势分别相等<br>fβ = (x₀−xα)/(xβ−xα)</p>
        <p>对称模型的两相公切线为水平线，可解 G′(xα)=0 及 xβ=1−xα。临界温度 T꜀=Ω/(2R)。当温度达到或超过临界温度，两相区闭合。</p><p><a href="https://ocw.mit.edu/courses/3-020-thermodynamics-of-materials-spring-2021/resources/mit3_020s21_lecture_21_1080p_mp4/" target="_blank" rel="noopener noreferrer">MIT · 相共存与相分离</a></p>`,
      exercise:"<p>固定 T 和 Ω，在两橙点之间拖动总体成分。两端成分维持原位，两相比例随总体成分变化。把温度提过 T꜀，只剩一条凸自由能曲线。</p>",
      draw(charts,values){
        const m=fDrawFreeEnergy(charts,values,false);
        const f=m.bin===undefined?null:(values.bulk-m.bin)/(1-2*m.bin);
        const split=f!==null&&f>0&&f<1;
        return [["临界温度",pNumber(m.Tc)+" K"],["同温平衡端点",m.bin===undefined?"两相区已闭合":m.bin.toFixed(4)+" / "+(1-m.bin).toFixed(4)],
          ["当前总体成分",split?"两相共存":"单一均匀相"],["杠杆定律",split?"α "+fPct(1-f)+" · β "+fPct(f):"—"]];
      },
    },
    {
      title:"亚稳区与调幅分解",
      intro:"绿色外线是共存曲线，紫色虚线是旋节线。用总体成分探针区别均匀相、亚稳区和自发失稳区。",
      inputs:fFreeInputs,charts:["负曲率区间用紫色加粗","共存曲线与旋节线"],
      derivation:`<p class="fundamentals-formula">G″ = RT/[x(1−x)] − 2Ω<br>旋节线满足 G″ = 0</p>
        <p>共存线与旋节线之间，均匀相对小扰动仍稳定，分相通常需越过形核能垒。旋节线以内 G″ &lt; 0，小的成分起伏可降低体自由能。真实调幅分解的波长还受成分梯度能和迁移率影响，本图只判读热力学区间。</p>
        <p><a href="${fBook}" target="_blank" rel="noopener noreferrer">教材目录 · 5.8 与 11.4</a></p>`,
      exercise:"<p>选 T &lt; T꜀，把总体成分从稀端拖到中心。依次跨过共存线与旋节线。升到 T꜀ 之上，两条边界都退出当前等温截面。</p>",
      draw(charts,values){
        const m=fDrawFreeEnergy(charts,values,true);
        const {bulk:x,temperature,omega}=values;
        const curvature=fR*temperature/(x*(1-x))/1000-2*omega;
        const status=m.bin===undefined||x<=m.bin||x>=1-m.bin?"均匀相稳定":curvature<-1e-8?"旋节区内 · 均匀相不稳定":
          Math.abs(curvature)<=1e-8?"旋节边界":"共存线内、旋节线外 · 亚稳区";
        return [["共存端点",m.bin===undefined?"—":m.bin.toFixed(4)+" / "+(1-m.bin).toFixed(4)],
          ["旋节端点",m.spin===undefined?"—":m.spin.toFixed(4)+" / "+(1-m.spin).toFixed(4)],
          ["当前 G″",pNumber(curvature)+" kJ/mol"],["热力学判读",status]];
      },
    },
  ],
};
