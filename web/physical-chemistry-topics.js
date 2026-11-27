"use strict";

const pcTextbookTop = ["傅献彩等《物理化学》第五版·上册", "https://xuanshu.hep.com.cn/front/book/findBookDetails?bookId=59cf716bba9eb884cf822ec0"];
const pcTextbookBottom = ["傅献彩等《物理化学》第五版·下册", "https://xuanshu.hep.com.cn/front/book/findBookDetails?bookId=59cf83acba9eb884cf8236fe"];

const pcTextbookTopics = {
  foundations: {
    title:"热力学基础与热化学",
    intro:"从能量守恒和熵判据出发，分辨过程量与状态量，再计算不同温度下的反应热。",
    models:["paths","kirchhoff"],
    lessons:[
      {
        title:"第一定律、体积功与过程路径",
        condition:"封闭体系，仅有体积功。取吸热 Q 和体系对外做功 W 为正；准静态机械平衡时 p外 近似等于体系压力。",
        steps:[
          ["写出能量收支","dU = δQ − δW<br>δW = p<sub>外</sub> dV","U 是状态函数。热和功取决于过程，所以分别用 δQ、δW。膨胀时 dV 为正，体系对外做功。"],
          ["在 p–V 图上积分","W = ∫ p<sub>外</sub> dV<br>W<sub>等温</sub> = nRT ln(V₂/V₁)","对可逆等温理想气体代入 p = nRT/V。曲线下的面积就是膨胀功。"],
          ["选一条具有相同始末态的折线路径","p₂ = nRT/V₂<br>W<sub>等容＋等压</sub> = p₂(V₂−V₁)","先从初态等容降压到 p₂，再等压膨胀至 V₂。等容段没有体积功。两条路径都回到同一温度，ΔU = 0，各自的总吸热等于各自的膨胀功。"],
        ],
        example:"1 mol 理想气体在 350 K 从 10 L 到 20 L，可逆等温路径做功约 2.017 kJ，折线路径约 1.455 kJ。",
        calculator:"paths",
      },
      {
        title:"焓、热容与反应热的温度修正",
        condition:"封闭体系只做体积功。定压换热过程忽略宏观动能和势能。对同一标准反应，温度修正时反应物和产物取明确相态。",
        steps:[
          ["引入便于定压计算的状态函数","H = U + pV<br>dH = dU + p dV + V dp","在机械平衡的等压过程中，p dV 抵消体积功，得到 Qₚ = ΔH。定容时 Qᵥ = ΔU。"],
          ["把热容写成状态函数对温度的导数","Cₚ = (∂H/∂T)ₚ<br>Cᵥ = (∂U/∂T)ᵥ","固定组成的理想气体有 H−U = nRT，因此摩尔热容之差为 R。"],
          ["由 Hess 定律合并反应步骤","ΔᵣH° = Σνᵢ Δ<sub>f</sub>Hᵢ°","对相同初末态，中间反应步骤的焓变可相加；生成物的计量系数取正，反应物取负。"],
          ["积分得到 Kirchhoff 修正","dΔᵣH°/dT = ΔᵣCₚ° = Σνᵢ Cₚ,ᵢ°<br>ΔᵣH°(T₂) = ΔᵣH°(T₁) + ∫ₜ₁ᵀ² ΔᵣCₚ° dT","若热容差近似恒定，积分是 ΔᵣCₚ°(T₂−T₁)。跨相变时要分段计入相变焓。"],
        ],
        example:"若 298.15 K 时 ΔᵣH° = −100 kJ/mol，ΔᵣCₚ° = 20 J/(mol·K)，则 700 K 时约为 −91.96 kJ/mol。",
        calculator:"kirchhoff",
      },
      {
        title:"第二定律、熵变与 Gibbs 判据",
        condition:"熵变用连接相同平衡态的可逆路径来算。下述 Gibbs 判据用于恒温恒压、封闭、无非体积功的系统。",
        steps:[
          ["用可逆热定义熵变","dS = δQ<sub>rev</sub>/T<br>ΔS<sub>总</sub> = ΔS<sub>体系</sub> + ΔS<sub>环境</sub> ≥ 0","可逆过程的总熵变为零，自发不可逆过程的总熵变为正。体系自身的熵可以下降。"],
          ["沿等温路径求气体熵变","ΔS = ∫₁² p dV/T = nR ln(V₂/V₁)","等温理想气体 ΔU = 0，故可逆热等于可逆功。另一条路径的体系熵变仍相同，因为初末态相同。"],
          ["把恒温恒压条件代入总熵判据","ΔS<sub>环境</sub> = −ΔH<sub>体系</sub>/T<br>ΔG = ΔH−TΔS = −TΔS<sub>总</sub>","固定温度下 G = H−TS。能自发推进的方向使 G 降低；可连续改变的内部变量在稳定平衡处使 G 取极小值。"],
        ],
        example:"等温可逆体积加倍时，1 mol 理想气体有 ΔS = R ln 2 ≈ 5.763 J/K。等温热库损失同样的熵。",
        calculator:"paths",
      },
    ],
    sources:[pcTextbookTop,["MIT · 热力学第一定律","https://ocw.mit.edu/ans7870/16/16.unified/thermoF03/chapter_4.htm"]],
  },
  vapor: {
    title:"溶液与气液平衡",
    intro:"从化学势相等出发画泡点、露点和等温系线。先看理想溶液，再改相互作用参数观察共沸。",
    models:["vle"],
    lessons:[
      {
        title:"偏摩尔量、化学势与气液平衡",
        condition:"二元体系，两组分都挥发。示意模型使用理想气体，忽略液相 Poynting 修正。",
        steps:[
          ["把混合物的量写成偏摩尔量","X̄ᵢ = (∂X/∂nᵢ)<sub>T,p,nⱼ</sub>，X = Σ nᵢ X̄ᵢ<br>μᵢ = Ḡᵢ","固定温压和其余组分，添加极少的 i 所造成的 G 变化率就是化学势。"],
          ["让组分在两相间自由转移","dG = (μᵢ<sup>g</sup>−μᵢ<sup>l</sup>) dnᵢ<sup>g</sup> ⇒ μᵢ<sup>g</sup> = μᵢ<sup>l</sup>","以组分 i 的纯液体及其饱和蒸气为参照，两相相等时得 yᵢP = xᵢ γᵢ pᵢ*。γᵢ = 1 给出 Raoult 定律。"],
          ["由纯组分沸点计算饱和蒸气压","ln[pᵢ*(T)/P₀] ≈ (Δ<sub>vap</sub>Hᵢ/R)(1/T<sub>b,i</sub> − 1/T)","积分 Clausius–Clapeyron 方程，取汽化焓恒定、蒸气理想并忽略液相摩尔体积。这里 P₀ = 101.325 kPa，Tᵦ,ᵢ 是该压力下的纯组分沸点。"],
          ["区分两个临界温度","泡点：P = Σ xᵢ γᵢ pᵢ*(T)<br>理想液相露点：1/P = Σ yᵢ/pᵢ*(T)","加热液体时，泡点对应第一小泡气体。冷却气体时，露点对应第一小滴液体。非理想露点须同时求未知的液相组成与 γᵢ。"],
        ],
        example:"固定压力，在图的浅蓝区域选点。系线与绿线交点给出液相 xₐ，与橙线交点给出气相 yₐ。",
        calculator:"vle",
      },
      {
        title:"气液杠杆定律与共沸点",
        condition:"等温等压下气液达到平衡。非理想液用对称的双后缀 Margules 模型，Aₘ 为无量纲参数，本页限制 Aₘ＜2 以保留单一液相。",
        steps:[
          ["对总组分写物料衡算","zₐ = (1−β)xₐ + βyₐ<br>β = (zₐ−xₐ)/(yₐ−xₐ)","β 为气相所占摩尔份额。即使气相端点在左边，使用有符号的差值也会得到正确比例。"],
          ["从过剩自由能导出活度系数","Gₘᴱ/(RT) = Aₘ xₐ xᵦ<br>ln γₐ = Aₘ(1−xₐ)²，ln γᵦ = Aₘ xₐ²","对总过剩自由能求偏摩尔导数，和已有正规溶液推导使用同一方法。"],
          ["令气液两相的组成相同","xₐ = yₐ ⇒ γₐ pₐ* = γᵦ pᵦ* = P<br>ln(pₐ*/pᵦ*) + Aₘ(1−2xₐ) = 0","此时两相组成重合，分母为零，单靠总体组成无法算相比例；还须给总焓或过程信息。"],
        ],
        example:"把 Aₘ 从 0 改到 1.5。会出现最低沸点共沸点，且共沸点两边气相相对富集的组分不同。",
        calculator:"vle",
      },
    ],
    sources:[pcTextbookTop,["MIT · 多组分气液平衡与活度","https://ocw.mit.edu/courses/2-43-advanced-thermodynamics-spring-2024/mit2_43_s24_lec16.pdf"]],
  },
  electrolyte: {
    title:"电解质溶液",
    intro:"先由解离与电荷数算离子强度，再区分活度修正、电导率、摩尔电导率和离子迁移数。",
    models:["activity","conductance"],
    lessons:[
      {
        title:"离子强度与 Debye–Hückel 极限式",
        condition:"25 ℃ 水溶液，稀且完全解离；活度系数用质量摩尔浓度标度，公式里的 I 以 mol/kg 代入。",
        steps:[
          ["由化学计量列出每种离子的浓度","I = ½ Σ mᵢ zᵢ²<br>I(NaCl) = m，I(CaCl₂) = 3m","CaCl₂ 解离后有 m 的 Ca²⁺ 和 2m 的 Cl⁻。二价离子的权重是电荷数平方。"],
          ["从屏蔽电势中扣除中心离子的裸电势","ψ(r) = [zᵢe/(4πεr)]e<sup>−κr</sup><br>ψ<sub>离子气氛</sub> = lim<sub>r→0</sub>[ψ(r) − zᵢe/(4πεr)] = −zᵢeκ/(4πε)","对 Poisson–Boltzmann 方程作线性近似，得到屏蔽参数 κ 与 √I 成正比。相反电荷占优的离子气氛会降低中心离子的电势能。"],
          ["将充电功换成活度修正","k<sub>B</sub>T ln γᵢ = ½ zᵢeψ<sub>离子气氛</sub><br>log₁₀ γᵢ ≈ −A zᵢ²√I","把中心电荷从零线性充到 zᵢe 时，气氛电势也随之建立，所以积分带有 ½。常数 A 在 25 ℃ 的水中约为 0.509（mol/kg 标度）。"],
          ["按盐的化学计量取几何平均","γ± = (γ₊<sup>ν₊</sup>γ₋<sup>ν₋</sup>)<sup>1/(ν₊+ν₋)</sup><br>log₁₀ γ± = −A |z₊ z₋| √I","把单离子结果加权相加，利用电中性 ν₊z₊+ν₋z₋=0。电解质热力学通常报告可由整盐性质求得的平均活度系数。"],
        ],
        example:"盐浓度都为 1 mmol/kg，NaCl 的 I 为 1 mmol/kg，CaCl₂ 为 3 mmol/kg，两者的 γ± 都小于 1。",
        calculator:"activity",
      },
      {
        title:"电导率、摩尔电导率与迁移数",
        condition:"均匀的理想稀溶液，离子独立迁移，温度固定。电场小，无浓度梯度干扰。",
        steps:[
          ["从单种离子的漂移通量开始","Jᵢ = (zᵢF/RT) Dᵢ cᵢ 𝓔<br>jᵢ = zᵢF Jᵢ","𝓔 为电场。阴、阳离子漂移方向相反，二者对电流方向的贡献相同。"],
          ["对各离子的电流贡献求和","κ = j/𝓔 = (F²/RT) Σ zᵢ² Dᵢ cᵢ<br>Λₘ = κ/c<sub>盐</sub>","电导率 κ 与样品几何无关。摩尔电导率按盐的物质的量浓度归一；极稀时每种离子的贡献可相加。"],
          ["取某个离子的电流分数","tᵢ = zᵢ² Dᵢ cᵢ / Σ zⱼ² Dⱼ cⱼ","迁移数的和等于 1。Ca²⁺ 的结果同时受扩散系数、电荷和配对阴离子计量数影响。"],
        ],
        example:"在此稀溶液模型中把 NaCl 浓度加倍，κ 也加倍；Λₘ 和 Na⁺ 的迁移数维持极限值。",
        calculator:"conductance",
      },
    ],
    sources:[pcTextbookBottom,["IUPAC · 离子强度","https://goldbook.iupac.org/terms/view/I03180"],
      ["IUPAC · Debye–Hückel 方程","https://goldbook.iupac.org/terms/view/D01534"]],
  },
  statistical: {
    title:"统计热力学",
    intro:"从微观能级推导宏观的内能、熵和热容。双能级模型的占据图和热容图共享同一个温度。",
    models:["states"],
    lessons:[
      {
        title:"微观状态、Boltzmann 权重与配分函数",
        condition:"固定温度的平衡系统。示意模型采用相互独立、可区分的粒子或格点，能级上有 gᵢ 个等能态。",
        steps:[
          ["由热库的微观状态数得到 Boltzmann 权重","S<sub>库</sub>(E−εᵢ) ≈ S<sub>库</sub>(E) − εᵢ/T<br>Ω<sub>库</sub> ∝ e<sup>S库/kᴮ</sup> ⇒ P<sub>微观态 i</sub> ∝ e<sup>−εᵢ/(kᴮT)</sup>","系统取得能量 εᵢ 后，热库能量减少相同的量。对大热库用 ∂S/∂E = 1/T 作一阶展开，高能态的单态权重因此较小。"],
          ["用配分函数使概率归一","Z = Σᵢ gᵢ e<sup>−εᵢ/(kᴮT)</sup><br>Pᵢ = gᵢ e<sup>−εᵢ/(kᴮT)</sup>/Z","这里的求和对能级进行。能量改用每摩尔能级差 Δεₘ 时，分母改用 RT。"],
          ["将通式用于双能级","Z = g₀+g₁e<sup>−Δεₘ/(RT)</sup><br>p₁ = g₁e<sup>−Δεₘ/(RT)</sup>/Z","低温主要占据基态。高温极限趋向 g₁/(g₀+g₁)，由两个能级的简并度决定。"],
        ],
        example:"Δεₘ = 6 kJ/mol，两个能级都不简并时，300 K 的激发态占据约为 8.28%。",
        calculator:"states",
      },
      {
        title:"由配分函数得到内能、熵与热容",
        condition:"双能级能量间隔固定，不计振动、平动或其他自由度的热容贡献。",
        steps:[
          ["按概率求平均能量","Uₘ = Σ Pᵢ εᵢ,ₘ = Δεₘ p₁<br>Uₘ = RT²(∂ln Z/∂T)ᵥ","直接对 ln Z 求导，可得到同一个平均能量。基态取零。"],
          ["代入熵的概率表达式","Sₘ = −R Σ<sub>微观态 j</sub> pⱼ ln pⱼ = R ln Z + Uₘ/T","这个求和对微观态进行。若基态简并且系统保持正则平衡，低温极限为 R ln g₀。"],
          ["对内能求温度导数","Cᵥ,ₘ = (∂Uₘ/∂T)ᵥ = R[Δεₘ/(RT)]² p₁(1−p₁)","低温时激发极少，高温时分布趋向饱和，两端的热容贡献都趋向零。中间的峰叫 Schottky 热容峰。"],
        ],
        example:"保持简并度不变，将能级差加倍，峰值温度也加倍，热容峰高保持相同。",
        calculator:"states",
      },
    ],
    sources:[pcTextbookTop,["MIT · 双能级系统的热容","https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/8060bdb2909016322cc323d867682179_MIT8_044S13_L13.pdf"]],
  },
  colloids: {
    title:"胶体与分散体系",
    intro:"从布朗扩散、沉降和电荷屏蔽解释颗粒分散，用陶瓷浆料的趋势示意理解絮凝。",
    models:["dlvo","settling","cmc"],
    lessons:[
      {
        title:"双电层、ζ 电位与 DLVO 势能",
        condition:"25 ℃ 水中、1∶1 电解质、相同球形粒子、低且固定的表面电势。球半径远大于表面间距及德拜长度。忽略水化力、位阻和多体作用。",
        steps:[
          ["在线性化条件下得到屏蔽长度","d²ψ/dx² = κ²ψ ⇒ ψ(x) = ψ₀e<sup>−κx</sup><br>λᴅ = 1/κ = √[εkᴮT/(2Nₐe²I)]","I 以 mol/m³ 代入，假定体相电中性。较高盐浓度压缩双电层。ζ 是电动滑移面电势，而 ψ₀ 是模型的表面电势。"],
          ["把平板界面能换成球间作用力","W<sub>vdW</sub> = −Aₕ/(12πh²)<br>W<sub>el</sub> ≈ 2εκψ₀²/[1+e<sup>κh</sup>]<br>F(h) ≈ 2π(a/2) W(h)","W 是单位面积的平板相互作用自由能。第二项来自低电势、恒电势的平板近似。Derjaguin 近似把近平行面间的贡献加总，两等大球的有效半径是 a/2。"],
          ["从远处积分得到势能","U(h) = ∫ₕ<sup>∞</sup> F(s) ds<br>U<sub>vdW</sub> ≈ −Aₕa/(12h)<br>U<sub>el</sub> ≈ 2πεaψ₀² ln[1+e<sup>−κh</sup>]","以无限远为势能零点。吸引项采用近接触非延迟近似，h 从两球表面之间量。"],
          ["把两部分相加并观察势垒","U<sub>DLVO</sub> = U<sub>vdW</sub> + U<sub>el</sub>","在本模型下提高盐浓度会缩短排斥作用距离、降低势垒。实际浆料还会受 pH、吸附分散剂和体积分数影响。"],
        ],
        example:"在默认参数下把盐浓度由 2 提到 8 mmol/L，德拜长度约从 6.8 nm 减半到 3.4 nm。",
        calculator:"dlvo",
      },
      {
        title:"布朗扩散与沉降竞争",
        condition:"稀体系，球形颗粒，液体静止且为牛顿流体，忽略边界，使用低 Reynolds 数的 Stokes 阻力。",
        steps:[
          ["把球的阻力换成扩散系数","f = 6πηa<br>D = kᴮT/f，⟨Δx²⟩ = 2Dt","随机热运动造成的均方根位移按 √t 增大。x 为一个方向，三维总均方位移为 6Dt。"],
          ["平衡浮重和阻力","(4πa³/3) Δρg = 6πηav<br>v = 2Δρga²/(9η)","沉降速度随半径平方增大；恒定 v 下，沉降距离按 t 线性增大。"],
          ["用同一长度单位比较两种运动","ℓ<sub>布朗</sub> = √(2Dt)，ℓ<sub>沉降</sub> = vt","布朗位移是统计尺度，沉降位移是有方向的平均漂移。较小颗粒的随机运动相对更明显。"],
        ],
        example:"把同一种颗粒的半径加倍，D 减半、沉降速度增至四倍。",
        calculator:"settling",
      },
      {
        title:"表面活性剂、胶束与 CMC",
        condition:"平衡示意模型。用近似分段的单体浓度表达临界胶束浓度附近的变化。",
        steps:[
          ["从表面吸附观察浓度效应","dγ = −Γ RT dln a","在选定溶剂 Gibbs 分割面、适用单一表面活性组分表达式时，正吸附使表面张力随活度增加而下降。"],
          ["按单体当量写总量守恒","c<sub>总</sub> = c<sub>游离单体</sub> + c<sub>胶束所含单体当量</sub>","超过 CMC 后，新增表面活性剂主要进入胶束；在教学近似中游离单体浓度基本保持在 CMC。"],
          ["用折点判读","c<sub>单体</sub> ≈ min(c<sub>总</sub>, CMC)","因此表面张力对总浓度的响应出现转折。真实转变往往有一段浓度范围，实验可结合张力或电导曲线判断。"],
        ],
        example:"若 CMC = 8 mmol/L、总浓度 = 20 mmol/L，约 12 mmol/L 为进入胶束的单体当量。",
        calculator:"cmc",
      },
    ],
    sources:[pcTextbookBottom,["Hogg、Healy、Fuerstenau · 双电层近似","https://doi.org/10.1039/TF9666201638"],
      ["陶瓷胶体悬浮体系的研究","https://doi.org/10.1080/23746149.2016.1254064"],
      ["IUPAC · ζ 电位","https://goldbook.iupac.org/terms/view/E01968"],
      ["IUPAC · 临界胶束浓度","https://goldbook.iupac.org/terms/view/C01395"]],
  },
  ellingham: {
    dataSources:true,
    title:"Ellingham 图 · 高温氧化",
    intro:"将氧化反应统一到每消耗 1 mol O₂，比较温度和氧分压对生成氧化物的驱动力。",
    models:["ellingham"],
    lessons:[
      {
        title:"从生成自由能画出氧化线与氧分压线",
        condition:"纯凝聚相的活度取 1，氧气按理想气体，标准压力为 1 bar。只比较所列生成反应，金属按 JANAF 规定的元素参考态。",
        steps:[
          ["统一化学计量与纵轴","(2a/b) M + O₂ → (2/b)MₐOᵦ<br>ΔᵣG° = (2/b)Δ<sub>f</sub>G°(MₐOᵦ)","例：4/3 Fe + O₂ → 2/3 Fe₂O₃。线越低，在同温和标准氧压力下，该生成反应越有利。"],
          ["代入给定氧分压","Q = 1/(pO₂/p°)<br>ΔᵣG = ΔᵣG° − RT ln(pO₂/p°)","黑虚线是实际氧的化学势修正项。曲线若在黑虚线以下，其 ΔᵣG＜0。"],
          ["反解平衡阈值","log₁₀(pO₂,eq/p°) = ΔᵣG°/(RT ln 10)","高于阈值有利于生成所列氧化物，低于阈值有利于所写反应的逆向。氧化膜生长速率需用扩散和界面动力学判定。"],
        ],
        example:"1000 K 的 Fe₂O₃ 线约为 −374.58 kJ/mol O₂，对应 log₁₀(pO₂,eq/bar) ≈ −19.57。",
        calculator:"ellingham",
      },
    ],
    sources:[["MIT · Ellingham 图读法","https://ocw.mit.edu/courses/3-00-thermodynamics-of-materials-fall-2002/aeea454c0b3b8efbc3415f047ff8830d_lecture_33_oneside.PDF"],
      ["NIST–JANAF · Cu₂O","https://janaf.nist.gov/tables/Cu-019.html"],["NIST–JANAF · Fe₂O₃","https://janaf.nist.gov/tables/Fe-030.html"],
      ["NIST–JANAF · α-Al₂O₃","https://janaf.nist.gov/tables/Al-096.html"],["NIST–JANAF · MgO","https://janaf.nist.gov/tables/Mg-008.html"]],
  },
  pourbaix: {
    dataSources:true,
    title:"Pourbaix 图 · 铁–水体系",
    intro:"用电极方程和溶解平衡构造 E–pH 图。点图判读所列铁物种的稳定区域。",
    models:["pourbaix"],
    lessons:[
      {
        title:"用 Nernst 方程和溶解平衡画边界",
        condition:"25 ℃，相对标准氢电极。模型只比较 Fe、Fe²⁺、Fe³⁺、无定形 Fe(OH)₃ 四种物种，指定两个水溶离子的参考活度。忽略其他氧化物、络合物与盐。",
        steps:[
          ["只有电子参与时得到水平线","Fe²⁺ + 2e⁻ ⇌ Fe<br>E = −0.447 V + (0.05916 V/2) log₁₀ a(Fe²⁺)","在给定离子活度时该线与 pH 无关。Fe³⁺/Fe²⁺ 采用 E° = 0.771 V，并按两者活度比修正。"],
          ["只有质子参与时得到竖线","Fe(OH)₃(am) + 3H⁺ ⇌ Fe³⁺ + 3H₂O<br>log₁₀ a(Fe³⁺) + 3pH = log₁₀ K = 4.891","该酸溶反应不含电子。在选定的离子活度下，pH 决定两物种之间的平衡。"],
          ["把两个反应相加得到斜线","Fe(OH)₃(am) + 3H⁺ + e⁻ ⇌ Fe²⁺ + 3H₂O<br>E = 0.771 + 0.05916[4.891 − log₁₀a(Fe²⁺) − 3pH]（V）","对应斜率为 −0.1775 V/pH。实际高亮区域由四个物种在同一 pH、电位下逐一比较平衡稳定性得出，只保留相邻稳定区的边界。"],
          ["叠上水的稳定线","E<sub>H₂</sub> = −0.05916 pH<br>E<sub>O₂</sub> = 1.229 − 0.05916 pH（V）","两条线采用 H₂、O₂ 分压各为 1 bar。图中的热力学稳定区不会给出腐蚀速度，氢氧化物稳定也不能单独判定保护膜是否致密。"],
        ],
        example:"a(Fe²⁺) = 10⁻⁶ 时，Fe²⁺/Fe 水平边界约为 −0.624 V。提高离子活度会移动该边界。",
        calculator:"pourbaix",
      },
    ],
    sources:[
      ["MIT · Pourbaix 图与水的稳定线","https://ocw.mit.edu/courses/10-626-electrochemical-energy-systems-spring-2014/3810acd9feaaf35e0f5e0c4f64f8cf84_MIT10_626S14_Lec11.pdf"],
      ["OpenStax · 标准半电池电位表","https://openstax.org/books/chemistry-atoms-first-2e/pages/l-standard-electrode-half-cell-potentials"],
      ["USGS · PHREEQC 数据库，Fe(OH)₃(am) 溶解常数","https://pubs.usgs.gov/wri/1995/4227/report.pdf"],
    ],
    topicLink:["已有腐蚀极化图 ↗","index.html#corrosion"],
  },
};

function pcAddSecondaryNav(chapterId, ids) {
  const chapter = document.getElementById("pc-panel-" + chapterId);
  const group = document.createElement("div");
  group.className = "pc-subtopics";
  const nav = document.createElement("div");
  nav.className = "pc-subnav";
  nav.setAttribute("role", "group");
  nav.setAttribute("aria-label", "补充章节");
  group.append(nav);
  chapter.querySelector(".pc-intro-row").after(group);
  const overview = chapter.querySelector(":scope > .pc-grid");
  const overviewSources = chapter.querySelector(":scope > .pc-sources");
  const jumpTools = chapter.querySelector(".pc-jump-tools");
  const overviewButton = document.createElement("button");
  overviewButton.type = "button";
  overviewButton.textContent = "本章概览";
  overviewButton.setAttribute("aria-pressed", "true");
  nav.append(overviewButton);

  const entries = ids.map(id => {
    const label = pcTextbookTopics[id].title;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "pc-topic-" + id);
    nav.append(button);

    const panel = document.createElement("section");
    panel.className = "pc-topic-panel";
    panel.id = "pc-topic-" + id;
    panel.hidden = true;
    panel.setAttribute("aria-label", label);
    group.append(panel);
    return {id, button, panel, redraw:null};
  });
  function showTopic(entry) {
    overview.hidden = overviewSources.hidden = jumpTools.hidden = Boolean(entry);
    overviewButton.setAttribute("aria-pressed", String(!entry));
    entries.forEach(item => {
      const active = item === entry;
      item.panel.hidden = !active;
      item.button.setAttribute("aria-expanded", String(active));
    });
    if (entry) {
      entry.redraw ??= pcRenderTopic(entry.panel, pcTextbookTopics[entry.id], pcExtraModels);
      entry.redraw();
    }
  }
  overviewButton.onclick = () => showTopic(null);
  entries.forEach(entry => { entry.button.onclick = () => showTopic(entry.panel.hidden ? entry : null); });
  const params = new URLSearchParams(location.search);
  const initial = params.get("chapter") === chapterId && entries.find(entry => entry.id === params.get("topic"));
  if (initial) showTopic(initial);
}

const pcSeparateTopic = document.querySelector("[data-pc-topic]");
if (pcSeparateTopic) pcRenderTopic(pcSeparateTopic, pcTextbookTopics[pcSeparateTopic.dataset.pcTopic], pcExtraModels);
if (document.getElementById("pc-tabs")) {
  pcAddSecondaryNav("thermo", ["foundations","vapor","ellingham"]);
  pcAddSecondaryNav("electro", ["electrolyte","pourbaix"]);
  if (typeof window.pcRegisterTopicChapter === "function") {
    window.pcRegisterTopicChapter("statistical", pcTextbookTopics.statistical.title,
      panel => pcRenderTopic(panel, pcTextbookTopics.statistical, pcExtraModels), "thermo");
    window.pcRegisterTopicChapter("colloids", pcTextbookTopics.colloids.title,
      panel => pcRenderTopic(panel, pcTextbookTopics.colloids, pcExtraModels), "surface");
  }
}
