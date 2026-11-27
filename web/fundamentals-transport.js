"use strict";

const markerD=1e-11;
fundamentalsPages.markers={
  title:"扩散偶、标记面与俣野法",
  topics:[
    {
      title:"柯肯达尔标记面",
      intro:"把 B 的摩尔分数由左侧 0.10 连接到右侧 0.90。改变 A、B 的本征扩散速率差，比较标记面与俣野面。",
      inputs:[["kappa","本征扩散差 (Dᵦ−Dₐ)/D̃",-.95,.95,.05,.65,""],["hours","扩散时间",1,24,.5,4,"h"]],
      charts:["同一浓度曲线上的两种参考面"],
      derivation:`<p class="fundamentals-formula">D̃ = (1−xᵦ)Dᵦ + xᵦDₐ<br>vₖ = (Dᵦ−Dₐ) ∂xᵦ/∂z<br>∫(z−zₘ) dxᵦ = 0</p>
        <p>采用二元、等偏摩尔体积、平面半无限扩散偶。构造 Dᵦ = D̃(1+κxᵦ)，Dₐ = D̃[1−κ(1−xᵦ)]，所以互扩散系数恒定，浓度保持误差函数形状。标记跟随晶格。将标记深度写为 zₖ = 2ηₖ√(D̃t)，代入速度得 ηₖ exp(ηₖ²) = 0.4κ/√π。对称的物料衡算参考面 zₘ = 0。</p>
        <p><a href="https://onemine.org/documents/diffusion-mobility-and-their-interrelation-through-free-energy-in-binary-metallic-systems" target="_blank" rel="noopener noreferrer">Darken · 二元系扩散、迁移率与自由能</a></p>`,
      exercise:"<p>令 κ = 0，两条线重合。把 κ 调成正值，标记向右侧 B 富集端移动。再把时间从 4 h 调到 16 h，标记位移加倍。浓度曲线仍关于初始接合面成对称互补。</p>",
      draw([canvas],{kappa,hours}){
        const m=fMarkerProfile(kappa,hours,markerD);
        const domain=2.7*m.width;
        const axes=fAxes(canvas,-domain,domain,0,1,"距初始接合面 / mm","B 摩尔分数");
        if(axes){
          axes.line(fColors.green,pSeries(-domain,domain,m.concentration),2.5);
          axes.line(fColors.blue,[[0,0],[0,1]],1.3,[4,4]);
          axes.line(fColors.orange,[[m.marker,0],[m.marker,1]],1.8,[3,3]);
          axes.dot(m.marker,m.cK,fColors.orange);
        }
        const displacement=1e3*m.marker;
        return [["蓝虚线 · 俣野面","0 μm"],["橙虚线 · 标记面",pNumber(displacement)+" μm"],
          ["标记所在成分",m.cK.toFixed(4)],
          ["标记处本征扩散",`Dₐ = ${m.dA.toExponential(2)} · Dᵦ = ${m.dB.toExponential(2)} m²/s`]];
      },
    },
    {
      title:"从剖面反算 D(C)",
      intro:"移动成分探针。左图把俣野面两侧的负、正积分贡献分开着色，右图读出该成分的互扩散系数。",
      inputs:[["broadening","剖面展宽参数 a",0,.40,.01,.18,""],["hours","扩散时间",1,24,.5,4,"h"],
        ["composition","探针 B 摩尔分数",.14,.86,.01,.70,""]],
      charts:["橙色 · 负面积　蓝色 · 正面积","按成分求互扩散系数"],
      derivation:`<p class="fundamentals-formula">D̃(C) = −(1/2t) (dz/dC) ∫<sub>Cₗ</sub><sup>C</sup>(z(C′)−zₘ) dC′</p>
        <ol><li>将成分曲线改写为 z(C)，由全剖面溶质衡算求 zₘ。本例的 z(C) 关于 C = 0.5 反对称，所以 zₘ = 0。</li>
        <li>以 η 为中间变量，设 C = 0.5 + 0.4 erf η，z = 2√(D₀t)(η + aη³)。沿成分轴积分，俣野面左侧 z − zₘ 为负，右侧为正，跨面时两块面积相减。</li>
        <li>代回得到 D̃(C) = D₀[1+3aη²][1+a(η²+1)]。D₀ 取 10⁻¹¹ m²/s。用下方读数手算时，先把两项 mm 都换成 m、时间换成 s。真实离散数据需平滑后估斜率，端点附近尤其敏感。</li></ol>
        <p><a href="https://doi.org/10.1002/bbpc.19620660412" target="_blank" rel="noopener noreferrer">Sauer 与 Freise · 二元扩散的分析</a> · <a href="${fBook}" target="_blank" rel="noopener noreferrer">教材目录 · 8.5</a></p>`,
      exercise:"<p>令 a = 0，右图变成 D₀ 的水平线。令 a = 0.20 且 C = 0.50，计算出 1.20D₀。保持 a 和 C，时间加倍会拉宽左图，反求的扩散系数维持原值。</p>",
      draw([profile,curve],{broadening,hours,composition}){
        const m=fMatanoProfile(broadening,hours,markerD,composition);
        const extent=m.depth(2.55), eta=m.eta;
        const axes=fAxes(profile,-extent,extent,.1,.9,"距俣野面 / mm","B 摩尔分数");
        if(axes){
          const points=pSeries(-2.55,2.55,z=>z,190).map(([z])=>[m.depth(z),m.composition(z)]);
          const {ctx}=axes;
          const fillContribution=(from,to,color)=>{
            const area=pSeries(from,to,z=>z,100).map(([z])=>[m.depth(z),m.composition(z)]);
            ctx.fillStyle=color;
            ctx.beginPath();ctx.moveTo(axes.x(0),axes.y(m.composition(from)));
            area.forEach(([x,c])=>ctx.lineTo(axes.x(x),axes.y(c)));
            ctx.lineTo(axes.x(0),axes.y(m.composition(to)));ctx.closePath();ctx.fill();
          };
          fillContribution(-2.55,Math.min(0,eta),"rgba(174,78,44,.22)");
          if(eta>0)fillContribution(0,eta,"rgba(53,94,136,.23)");
          axes.line(fColors.green,points,2.4);
          axes.line(fColors.blue,[[0,.1],[0,.9]],1.35,[4,4]);
          axes.dot(m.depth(eta),composition,fColors.orange);
        }
        const etaMax=fRoot(0,4,z=>m.composition(z)-.86);
        const dist=pSeries(-etaMax,etaMax,m.diffusivity,140).map(([z,d])=>[m.composition(z),d/markerD]);
        const upper=Math.max(1.2,1.1*Math.max(...dist.map(([,d])=>d)));
        const result=fAxes(curve,.14,.86,0,upper,"B 摩尔分数","D̃ / (10⁻¹¹ m²/s)");
        if(result){
          result.line(fColors.green,dist,2.6);
          result.dot(composition,m.diffusivity(eta)/markerD,fColors.orange);
        }
        const integral=-m.scale*.4/Math.sqrt(Math.PI)*
          (1+broadening*(eta*eta+1))*Math.exp(-(eta**2));
        const slope=m.scale*(1+3*broadening*eta*eta)*Math.sqrt(Math.PI)/(0.8*Math.exp(-(eta**2)));
        return [["探针所在深度",pNumber(m.depth(eta))+" mm"],["积分到当前成分",pNumber(integral)+" mm"],
          ["局部斜率 dz/dC",pNumber(slope)+" mm"],["反算互扩散 D̃",m.diffusivity(eta).toExponential(3)+" m²/s"]];
      },
    },
  ],
};
