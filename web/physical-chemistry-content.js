"use strict";

const pcChapters = [
  {
    id: "thermo",
    name: "热力学",
    question: "反应往哪边进行，平衡位置又怎样随温度改变？",
    quiz: {
      prompt: "恒压二元相图的两相区，指定温度以后，整体成分还能沿同一条等温连线改变吗？",
      options: ["可以，通过改变两相的比例", "不可以，两相的比例和各自成分都已固定", "可以，两相各自的成分随整体成分一起移动"],
      answer: 0,
      explanation: "温度一经指定，连线两端固定了各相的平衡成分。整体成分沿连线移动时，用杠杆定律得到的相比例会改变。",
    },
    sources: [
      ["OpenStax · 自由能与化学平衡", "https://openstax.org/books/chemistry-2e/pages/16-4-free-energy"],
      ["MIT · 反应平衡与范特霍夫方程", "https://ocw.mit.edu/courses/3-020-thermodynamics-of-materials-spring-2021/resources/mit3_020s21_lecture_14_1080p_v2_mp4/"],
      ["MIT · 单组元相平衡讲义", "https://live.ocw.mit.edu/courses/3-020-thermodynamics-of-materials-spring-2021/mit3_020s21_l11.pdf"],
      ["MIT · 相律与溶液热力学（第 26、31 讲）", "https://ocw.mit.edu/courses/3-00-thermodynamics-of-materials-fall-2002/pages/lecture-notes/"],
      ["MIT · 活度、稀溶液与正规溶液（第 17 讲）", "https://ocw.mit.edu/courses/3-020-thermodynamics-of-materials-spring-2021/mit3_020s21_l17.pdf"],
    ],
    lessons: [
      {
        title: "反应吉布斯自由能与平衡常数",
        condition: "给定温度、压力，反应商用无量纲活度表示。νᵢ 对生成物取正，对反应物取负。",
        steps: [
          ["用反应进度描述组分变化", "dnᵢ = νᵢ dξ", "恒温恒压下 dG = Σμᵢ dnᵢ。用 ξ 记录反应沿已写出的方程推进了多少。"],
          ["代入各组分的化学势", "ΔᵣG = (∂G/∂ξ)<sub>T,p</sub> = Σνᵢ μᵢ<br>μᵢ = μᵢ° + RT ln aᵢ", "μᵢ° 是所选标准态下的化学势，aᵢ 是相对于该标准态的活度。"],
          ["把对数项合并成反应商", "Q = ∏ aᵢ<sup>νᵢ</sup><br>ΔᵣG = ΔᵣG° + RT ln Q", "ΔᵣG 对应当前组成。它的符号给出沿所写反应方向增加 ξ 时，G 的变化方向。"],
          ["在平衡点代入 Q = K", "0 = ΔᵣG° + RT ln K<br>ΔᵣG° = −RT ln K", "当正逆方向均可进行时，平衡处 ΔᵣG = 0。若 Q < K，正向推进会降低 G。"],
        ],
        example: "298.15 K 下，若 ΔᵣG° = −10.0 kJ/mol、Q = 10，则 RT ln Q ≈ 5.71 kJ/mol，ΔᵣG ≈ −4.29 kJ/mol。K ≈ 56.48，体系有正向反应趋势。",
      },
      {
        title: "范特霍夫方程",
        condition: "比较同一个反应在不同温度下的平衡常数。积分式在这段温区内近似取 ΔᵣH° 为常数。",
        steps: [
          ["写出 G/T 的温度导数", "∂(G/T)/∂T = [T(∂G/∂T)<sub>p</sub> − G]/T² = −H/T²", "在恒压、固定组成下使用 (∂G/∂T)ₚ = −S 和 H = G + TS。"],
          ["应用于标准反应量", "d(ΔᵣG°/T)/dT = −ΔᵣH°/T²<br>ΔᵣG°/T = −R ln K", "对各组分标准态的摩尔量按化学计量数加总，再代入平衡关系。"],
          ["整理微分式并积分", "d ln K/dT = ΔᵣH°/(RT²)<br>ln(K₂/K₁) ≈ (ΔᵣH°/R)(1/T₁ − 1/T₂)", "当 ΔᵣH° 在温区内变化明显时，应把 ΔᵣH°(T) 留在积分号内。"],
        ],
        example: "吸热反应的 ΔᵣH° ≈ 40 kJ/mol，从 298 K 升到 318 K 时，ln(K₂/K₁) ≈ 1.015，K₂ ≈ 2.76 K₁。",
      },
      {
        title: "Clapeyron 方程",
        condition: "单组元体系中，α 和 β 两相沿压力–温度共存线保持平衡，且相变摩尔体积差非零。",
        steps: [
          ["从两相化学势相等出发", "μᵅ = μᵝ ⇒ dμᵅ = dμᵝ", "沿同一条共存线改变温度和压力，两相的化学势仍相等。"],
          ["展开微分并相减", "dμ = −Sₘ dT + Vₘ dp<br>ΔₜᵣSₘ dT = ΔₜᵣVₘ dp", "Sₘ、Vₘ 分别为摩尔熵和摩尔体积。此处 Δ 均按 β 相减 α 相。"],
          ["用共存处的相变焓替换熵", "ΔₜᵣGₘ = 0 ⇒ ΔₜᵣSₘ = ΔₜᵣHₘ/T<br>dp/dT = ΔₜᵣHₘ/(T ΔₜᵣVₘ)", "斜率单位为 Pa/K。正负由相变焓与摩尔体积差的符号共同决定。"],
        ],
        example: "冰熔化时取 T = 273.15 K，ΔₜᵣHₘ ≈ 6.0 kJ/mol、ΔₜᵣVₘ ≈ −1.6 cm³/mol，得到 dp/dT ≈ −13.7 MPa/K。",
      },
      {
        title: "Gibbs 相律与二元相图区",
        condition: "体系达到相平衡，含 C 个独立组元和 P 个相。只计温度、压力与各相组成造成的自由度，各平衡约束独立。",
        steps: [
          ["先数状态变量", "变量总数 = 2 + P(C − 1)", "各相共享温度 T 与压力 p。每个相内 C 个摩尔分数之和为 1，所以只有 C − 1 个独立成分变量。"],
          ["再数相平衡约束", "μᵢ⁽¹⁾ = μᵢ⁽²⁾ = ⋯ = μᵢ⁽ᴾ⁾<br>约束数 = C(P − 1)", "每个独立组元在 P 个相中的化学势相等。以第一相为参照，其余每相提供一个约束。"],
          ["相减并处理定压条件", "F = C − P + 2<br>定压时 Fₚ = C − P + 1", "在压力为独立变量时，预先固定它会少一个自由度。Fₚ 统计的是各相平衡状态的强度变量，相量可通过物料衡算求出。"],
        ],
        example: "定压二元两相区 Fₚ = 1。给定温度就确定了等温连线两个端点。连线内不同整体成分对应不同相比例。",
      },
      {
        title: "理想溶液的混合吉布斯自由能",
        condition: "纯 A 和纯 B 在相同 T、p 下混成一个理想相。标准态取同温同压的纯组元，x 是 B 的摩尔分数。",
        steps: [
          ["用理想活度写化学势", "aᵢ = xᵢ ⇒ μᵢ = μᵢ* + RT ln xᵢ", "μᵢ* 是纯组元化学势。在理想溶液中，活度等于摩尔分数。"],
          ["从混合后的 G 扣除纯组元的 G", "G = Σ nᵢ μᵢ<br>Δ<sub>mix</sub>G = G − Σ nᵢ μᵢ* = RT Σ nᵢ ln xᵢ", "T、p 相同，按混合前的纯组元物质的量扣除参考值。"],
          ["折算为每摩尔混合物", "Δ<sub>mix</sub>Gₘ = RT[(1 − x) ln(1 − x) + x ln x]", "纯组元端点取极限 0·ln 0 → 0。曲线关于 x = 0.5 对称，最低点在等摩尔组成。"],
        ],
        example: "298.15 K 时等摩尔理想混合，ΔmixGₘ = −RT ln 2 ≈ −1.718 kJ/mol。",
      },
      {
        title: "正规溶液的活度与 Henry 稀释极限",
        condition: "对称二元正规溶液，以纯组元为标准态。混合熵取理想值，Ω 为等温等压下与成分无关的相互作用参数。以下关系描述指定成分的均匀相。",
        steps: [
          ["为理想混合加上相互作用项", "Gₘ<sup>E</sup> = Δ<sub>mix</sub>Gₘ − Δ<sub>mix</sub>Gₘ<sup>ideal</sup> = Ωxₐxᵦ", "Ω 大于零时，混合焓为正。这里把 A、B 的非理想相互作用归入过剩摩尔自由能 Gₘᴱ。"],
          ["从过剩总自由能求 B 的偏摩尔量", "μᵦ<sup>E</sup> = (∂[nGₘ<sup>E</sup>]/∂nᵦ)<sub>T,p,nₐ</sub><br>= (∂[Ωnₐnᵦ/(nₐ+nᵦ)]/∂nᵦ)<sub>T,p,nₐ</sub> = Ωxₐ²", "加一小量 B 会同时增加总物质的量 n 并改变成分，因此对总量 nGₘᴱ 求导。"],
          ["用活度系数表达化学势的偏差", "μᵦ<sup>E</sup> = RT ln γᵦ = Ω(1−xᵦ)²<br>aᵦ = xᵦ exp[Ω(1−xᵦ)²/(RT)]", "Ω 为正时，B 的活度高于同组成的理想值。Ω 为负时，B 的活度较低。"],
          ["检查纯组元和无限稀释两个极限", "xᵦ → 1 ⇒ γᵦ → 1<br>xᵦ → 0 ⇒ aᵦ/xᵦ → γᵦ<sup>∞</sup> = exp[Ω/(RT)]", "B 接近纯态时达到 Raoult 极限，作为极稀溶质时则达到 Henry 线性极限。若改用 Henry 标准态，活度须除以 γᵦ∞，相应的标准化学势也要改变。"],
        ],
        example: "T = 1000 K、Ω = 4.00 kJ/mol、xᵦ = 0.20 时，μᵦᴱ = 2.56 kJ/mol、γᵦ ≈ 1.36、aᵦ ≈ 0.272。",
        calculator: true,
      },
    ],
  },
  {
    id: "kinetics",
    name: "动力学",
    question: "反应要多久，升温会怎样改变速率？",
    quiz: {
      prompt: "温度和 k 保持固定。单一反应物二级反应的初始浓度加倍，半衰期怎样变？",
      options: ["加倍", "保持原值", "减半"],
      answer: 2,
      explanation: "二级反应的半衰期为 1/(kc₀)。初始浓度加倍后，相同条件下第一次减半所需的时间缩短为原来的一半。",
    },
    sources: [
      ["OpenStax · 积分速率方程", "https://openstax.org/books/chemistry-atoms-first-2e/pages/17-4-integrated-rate-laws"],
      ["OpenStax · Arrhenius 方程", "https://openstax.org/books/chemistry-atoms-first-2e/pages/17-5-collision-theory"],
      ["MIT · 稳态与平衡近似", "https://ocw.mit.edu/courses/5-60-thermodynamics-kinetics-spring-2008/resources/lecture-32-steady-state-and-equilibrium-approximations/"],
      ["MIT · 一级串联反应（第 31 讲）", "https://ocw.mit.edu/courses/5-60-thermodynamics-kinetics-spring-2008/a25d1dc948c08305678f7f6618b4c960_5_60_lecture31.pdf"],
    ],
    lessons: [
      {
        title: "一级反应的积分式与半衰期",
        condition: "反应物消耗服从一级速率律，温度固定，k 在观测期间为常数。c 表示该反应物的浓度。",
        steps: [
          ["写出微分速率律", "−dc/dt = kc", "浓度越高，单位时间减少的浓度越大。以秒计时时，一级反应 k 的单位为 s⁻¹。"],
          ["分离变量，再代入初始条件", "dc/c = −k dt<br>∫<sub>c₀</sub><sup>c</sup> dc′/c′ = −k∫<sub>0</sub><sup>t</sup> dt′", "在 t = 0 时，浓度为 c₀。积分上下限需对应同一段反应过程。"],
          ["得到浓度随时间的关系", "ln(c/c₀) = −kt<br>c = c₀ exp(−kt)", "作 ln(c/c₀) 对 t 的图，在一级动力学适用时斜率为 −k。"],
          ["令剩余浓度为初始值的一半", "c/c₀ = 1/2 ⇒ t<sub>1/2</sub> = ln 2/k", "在相同条件下，一级反应半衰期与初始浓度无关。"],
        ],
        example: "c₀ = 1.00 mol/L，k = 0.020 s⁻¹。60 s 后 c = exp(−1.2) mol/L ≈ 0.301 mol/L，半衰期约 34.66 s。",
      },
      {
        title: "Arrhenius 方程的两温度形式",
        condition: "两种温度处在同一机理下，指前因子 A 和表观活化能 Eₐ 在所取温区内可近似视为常数。",
        steps: [
          ["以 Arrhenius 经验关系为起点", "k = A exp[−Eₐ/(RT)]", "这一步采用模型。Eₐ 用 J/mol、T 用 K，A 与 k 的单位相同。"],
          ["取自然对数得到可拟合直线", "ln k = ln A − (Eₐ/R)(1/T)", "用同一单位表示各温度的 k。纵轴以 k 的数值取对数，斜率为 −Eₐ/R。"],
          ["把两个温度的式子相减", "ln(k₂/k₁) = (Eₐ/R)(1/T₁ − 1/T₂)", "相减消去 ln A，可根据速率常数之比反求 Eₐ，也能预测窄温区内的 k₂。"],
        ],
        example: "Eₐ = 60 kJ/mol，从 300 K 升到 330 K，ln(k₂/k₁) ≈ 2.187，因此 k₂ ≈ 8.91 k₁。",
      },
      {
        title: "零级和二级反应的积分式",
        condition: "单一反应物，耗减律为 −dc/dt = kcⁿ，恒温，k 固定。这一形式也可表示两个反应物等浓度、等量消耗的二级反应。",
        steps: [
          ["零级反应对时间积分", "−dc/dt = k ⇒ c = c₀ − kt<br>t₁/₂ = c₀/(2k)", "c 对 t 作图为直线，直到反应物耗尽或模型失效。浓度用 mol/L、时间用 s 时，k 的单位为 mol/(L·s)。"],
          ["二级反应分离变量", "−dc/dt = kc² ⇒ ∫<sub>c₀</sub><sup>c</sup> dc′/c′² = −∫<sub>0</sub><sup>t</sup> k dt′<br>1/c − 1/c₀ = kt", "1/c 对 t 作图为直线。浓度用 mol/L、时间用 s 时，k 的单位为 L/(mol·s)。"],
          ["代入半浓度", "二级：1/(c₀/2) − 1/c₀ = kt₁/₂ ⇒ t₁/₂ = 1/(kc₀)", "初始浓度增大时，零级的半衰期变长，二级的半衰期变短。一级半衰期与初始浓度无关。"],
        ],
        example: "二级反应取 c₀ = 0.50 mol/L，k = 0.20 L/(mol·s)。10 s 后 1/c = 2 + 2 = 4 L/mol，故 c = 0.25 mol/L。",
      },
      {
        title: "中间体的稳态近似",
        condition: "A 与 I 可逆互化，I 再生成 P，三个基元步骤均为一级。I 的调整远快于 A 的变化，考察初始瞬态之后的时段。",
        steps: [
          ["列出中间体的收支", "d[I]/dt = k₁[A] − (k₋₁ + k₂)[I]", "k₁ 表示 A 生成 I，k₋₁ 表示 I 回到 A，k₂ 表示 I 转为产物 P。"],
          ["用近似为零的净积累解出 I", "d[I]/dt ≈ 0 ⇒ [I] ≈ k₁[A]/(k₋₁ + k₂)", "I 持续生成并持续消耗。通常要求 1/(k₋₁ + k₂) 远短于反应物 A 浓度的变化时标。"],
          ["代回产物的生成速率", "d[P]/dt = k₂[I] ≈ k₁k₂[A]/(k₋₁ + k₂)", "若 k₋₁ 还远大于 k₂，可进一步得到前两步近似平衡时的速率式 k₂(k₁/k₋₁)[A]。"],
        ],
        example: "令 k₁ = 0.03 s⁻¹、k₋₁ = 0.8 s⁻¹、k₂ = 0.2 s⁻¹。稳态区内 [I] ≈ 0.03[A]，对应表观一级速率常数 0.006 s⁻¹。",
      },
      {
        title: "一级串联反应与中间体的峰值",
        condition: "恒容批式体系，A → B → C 均为不可逆、一级且化学计量为 1∶1。两步速率常数固定，初始只有 A。",
        steps: [
          ["先求反应物 A", "d[A]/dt = −k₁[A] ⇒ [A] = [A]₀ e<sup>−k₁t</sup>", "第二步只消耗 B，所以 A 的衰减由 k₁ 单独决定。"],
          ["给 B 的方程乘以积分因子", "d[B]/dt + k₂[B] = k₁[A]₀e<sup>−k₁t</sup><br>d([B]e<sup>k₂t</sup>)/dt = k₁[A]₀e<sup>(k₂−k₁)t</sup>", "积分因子 eᵏ²ᵗ 把左边改写成一个乘积的导数。"],
          ["积分，并从总量扣出 C", "[B]/[A]₀ = k₁(e<sup>−k₁t</sup>−e<sup>−k₂t</sup>)/(k₂−k₁)<br>[C] = [A]₀−[A]−[B]", "当 k₂ = k₁ = k 时，上一步的右边为常数，直接积分得到 [B]/[A]₀ = kt e⁻ᵏᵗ。"],
          ["令 B 的生成速率等于消耗速率", "k₁[A] = k₂[B] ⇒ t<sub>峰</sub> = ln(k₂/k₁)/(k₂−k₁)<br>k₂ = k₁ = k 时，t<sub>峰</sub> = 1/k", "峰值前 B 净积累，峰值后 B 净消耗。改变第二步速率可查看峰值及可积累的 B 比例如何变化。"],
        ],
        example: "k₁ = 0.12 s⁻¹、k₂ = 0.04 s⁻¹ 时，B 在约 13.73 s 达到峰值，占初始 A 的约 57.74%。",
        calculator: true,
      },
    ],
  },
  {
    id: "surface",
    name: "表面化学",
    question: "液滴为何有接触角，曲率怎样产生压差，表面能吸附多少？",
    quiz: {
      prompt: "同温下，两颗纯水滴都符合 Kelvin 模型。半径更小的那颗，平衡蒸气压怎样变？",
      options: ["更低", "更高", "与半径无关"],
      answer: 1,
      explanation: "对凸液滴，ln(pᵣ/p∞) 与 1/r 成正比。小液滴曲率较大，需要更高的蒸气压才能与液体达到平衡。",
    },
    sources: [
      ["MIT · 润湿、接触角与界面现象", "https://ocw.mit.edu/courses/18-357-interfacial-phenomena-fall-2010/e369568808bf7dcb1b7ca09b2822b4bc_MIT18_357F10_Lecture4.pdf"],
      ["MIT · 表面张力与 Laplace 压差", "https://ocw.mit.edu/courses/18-357-interfacial-phenomena-fall-2010/b81f78e3a31d681b62fa93fff791c2e0_MIT18_357F10_Lecture3.pdf"],
      ["Langmuir · 单层覆盖率与吸附等温式", "https://www.nobelprize.org/uploads/2018/06/langmuir-lecture.pdf"],
      ["IUPAC · Gibbs 表面过剩量的定义", "https://goldbook.iupac.org/terms/view/G02627"],
      ["MIT · Kelvin 曲率效应", "https://ocw.mit.edu/courses/12-335-experimental-atmospheric-chemistry-fall-2014/376aae5d06c3664fc856d98e3d287ccb_MIT12_335F14_Lecture3_2.pdf"],
      ["MIT · 毛细升降（界面现象第 8 章）", "https://ocw.mit.edu/courses/18-357-interfacial-phenomena-fall-2010/04759cfc15c79928ca9f72a18b3864dd_MIT18_357F10_lec_all.pdf"],
    ],
    lessons: [
      {
        title: "Young 润湿方程",
        condition: "在平坦光滑、化学均匀的固体表面达到部分润湿平衡。θ 从液相一侧量取。",
        steps: [
          ["识别三相接触线的三种界面", "γ<sub>SV</sub> · γ<sub>SL</sub> · γ<sub>LV</sub>", "S、L、V 分别表示固相、液相和气相。每个 γ 对应一个界面的单位面积自由能。"],
          ["沿固体表面写平衡", "γ<sub>SV</sub> − γ<sub>SL</sub> − γ<sub>LV</sub> cos θ = 0", "固–气与固–液两项在相反方向。液–气项沿固体表面的分量大小由 cos θ 决定。"],
          ["解出接触角的余弦", "cos θ = (γ<sub>SV</sub> − γ<sub>SL</sub>)/γ<sub>LV</sub>", "界面能使用同一单位。表面粗糙、化学不均或有接触角滞后时，实际测到的是表观接触角。"],
        ],
        example: "若 γSV = 60、γSL = 24、γLV = 72 mN/m，则 cos θ = (60−24)/72 = 0.500，θ = 60°。",
      },
      {
        title: "球形液滴的 Young–Laplace 压差",
        condition: "单一球形界面，表面张力 γ 均匀。r 是球半径，Δp 定义为内压减外压。",
        steps: [
          ["令球半径虚增 dr", "A = 4πr²，dA = 8πr dr<br>V = 4πr³/3，dV = 4πr² dr", "用一次很小的膨胀比较压力做功与新增界面所需的自由能。"],
          ["写出机械平衡的虚功式", "Δp · dV = γ dA", "内外压差做功 A·Pa 乘位移可写成 Pa·m³，单位与 γ dA 一样是 J。"],
          ["约去公共项", "Δp = γ(dA/dV) = 2γ/r", "这一式对应一个液–气界面。薄皂泡有内外两个界面，在半径近似相等时压差约为 4γ/r。"],
        ],
        example: "取水滴 γ ≈ 0.072 N/m、r = 10 μm，Δp ≈ 14.4 kPa。r 减半时，此模型下压差加倍。",
      },
      {
        title: "Langmuir 单层吸附等温式",
        condition: "恒温、单一吸附组分、均一独立位点。每个位点最多吸附一个分子，分子间相互作用忽略。",
        steps: [
          ["用覆盖率拆分位点", "已占位分率 = θ，空位分率 = 1 − θ", "覆盖率范围是 0 到 1。a 是主体相的无量纲活度，理想气体可用分压与标准压强之比。"],
          ["写出吸附和脱附速率", "r<sub>ads</sub> = k<sub>a</sub> a(1 − θ)<br>r<sub>des</sub> = k<sub>d</sub> θ", "吸附需要空位，脱附来自已占位。此处速率以单位位点计。"],
          ["令两速率在平衡时相等", "k<sub>a</sub> a(1 − θ) = k<sub>d</sub> θ<br>θ = Ka/(1 + Ka)，K = k<sub>a</sub>/k<sub>d</sub>", "在 Ka 远小于 1 时近似线性。Ka 越大，覆盖率越接近 1。"],
        ],
        example: "K = 4、a = 0.25 时 Ka = 1，覆盖率为 50%。若 a 加倍到 0.50，覆盖率增至约 66.7%。",
      },
      {
        title: "Gibbs 吸附方程",
        condition: "恒温下的平面界面，体相处于平衡。考虑溶剂 1 和非离子溶质 2，选取溶剂表面过剩量为零的 Gibbs 分割面。",
        steps: [
          ["写出界面 Gibbs–Duhem 关系", "dγ = −Γ₁ dμ₁ − Γ₂ dμ₂", "Γᵢ 是第 i 组分相对于分割面参考体相的表面过剩量，按单位界面面积计，单位为 mol/m²。"],
          ["固定分割面的定义并代入活度", "Γ₁ = 0 ⇒ dγ = −Γ₂ dμ₂<br>dμ₂ = RT d ln a₂", "取恒温以及固定溶质标准态（例如固定参考压力）下的组成变化。稀溶液中活度系数近似恒定时，可用浓度比代替活度比。"],
          ["用斜率反算表面过剩量", "Γ₂ = −(1/RT)(∂γ/∂ ln a₂)<sub>T</sub>", "表面张力随活度升高而下降时，Γ₂ 为正，表示溶质相对于所选参考体相在界面富集。"],
        ],
        example: "298.15 K 时，γ 对 ln a₂ 的局部斜率为 −5.0 mN/m，得到 Γ₂ ≈ 2.02 × 10⁻⁶ mol/m²。",
      },
      {
        title: "Kelvin 方程与液滴蒸气压",
        condition: "同温下比较凸球形纯液滴与平液面。液体视为不可压缩，蒸气近似理想气体，γ 取常数。半径 r 要足以使用连续介质近似。",
        steps: [
          ["用 Laplace 方程比较液相压力", "p<sub>l,r</sub> = pᵣ + 2γ/r<br>p<sub>l,∞</sub> = p∞", "pᵣ 是液滴的平衡蒸气压，p∞ 是平面液体的平衡蒸气压。"],
          ["对两种平衡状态分别写化学势", "Δμ<sub>l</sub> = Vₘ(pᵣ − p∞ + 2γ/r)<br>Δμ<sub>v</sub> = RT ln(pᵣ/p∞)", "Vₘ 是液体摩尔体积。液相用 dμ = Vₘ dp，蒸气相用理想气体关系进行积分。两处液体各自与蒸气平衡，所以两种状态之间的 Δμ 相等。"],
          ["取曲率压力为主项", "ln(pᵣ/p∞) ≈ 2γVₘ/(rRT)", "这里要求 |pᵣ − p∞| 远小于 2γ/r。按该近似，r 越小，凸液滴平衡蒸气压越高。"],
        ],
        example: "对 298.15 K 的水，取 γ ≈ 0.072 N/m、Vₘ ≈ 18 cm³/mol。r = 10 nm 时 pᵣ/p∞ ≈ 1.110。",
      },
      {
        title: "毛细上升与下降（Jurin 定律）",
        condition: "竖直圆管接入敞开液池，管外液面近似平坦。细管半径远小于毛细长度，忽略弯月面体积。接触角 θ 从液相一侧量取，并使用平衡角。",
        steps: [
          ["取表面张力的竖直分量", "F<sub>z</sub> = (2πr)γ cos θ", "沿圆形接触线积分。若 θ 小于 90°，竖直分量向上。"],
          ["用液柱的静水压平衡", "πr² Δρ g h = 2πrγ cos θ", "Δρ = ρ液 − ρ气。h 以管外液面为零点，取向上为正，静水压差用有符号的 h 计算。"],
          ["解出高度，并判断方向", "h = 2γ cos θ/(Δρ g r)", "θ 小于 90° 时上升，等于 90° 时液面齐平，大于 90° 时下降。在其他条件固定时，把管径减半会使升降幅度加倍。"],
        ],
        example: "取 γ = 72 mN/m、Δρ = 1000 kg/m³、r = 0.50 mm、θ = 30°，得到 h ≈ 25.43 mm。若 θ 变为 150°，得到 h ≈ −25.43 mm。",
        calculator: true,
      },
    ],
  },
  {
    id: "electro",
    name: "电化学",
    question: "组成如何改变电动势，电量如何换算质量，开路时又为何会腐蚀？",
    quiz: {
      prompt: "金属在稳定开路状态发生腐蚀，电流表显示外电路电流为零。此时阳极溶解速率一定为零吗？",
      options: ["一定为零", "可以大于零，阳极和阴极分电流大小相等", "可以大于零，阳极分电流必须始终大于阴极分电流"],
      answer: 1,
      explanation: "混合电位处，金属氧化释放的电子被阴极还原反应消耗。两种分电流相互抵消，溶解仍可持续。",
    },
    sources: [
      ["OpenStax · 自由能、电动势与 Nernst 方程", "https://openstax.org/books/chemistry-2e/pages/17-4-potential-free-energy-and-equilibrium"],
      ["OpenStax · 电解和电量关系", "https://openstax.org/books/chemistry-2e/pages/17-7-electrolysis"],
      ["MIT · 电极动力学与 Butler–Volmer 方程", "https://ocw.mit.edu/courses/10-626-electrochemical-energy-systems-spring-2014/pages/lecture-notes/"],
      ["Electrochemical Society · 腐蚀的混合电位与极化", "https://knowledge.electrochem.org/encycl/art-c02-corrosion.htm"],
      ["MIT · 浓差极化与极限电流（第 16 讲）", "https://ocw.mit.edu/courses/10-626-electrochemical-energy-systems-spring-2014/4fc4a8de47107536179698a3b77a77b6_MIT10_626S14_S11lec16.pdf"],
    ],
    lessons: [
      {
        title: "从自由能到 Nernst 方程",
        condition: "恒温恒压的可逆电池。n 为所写总反应每推进 1 mol 转移的电子摩尔数，Q 用活度计算。",
        steps: [
          ["用可逆电功连接电动势与自由能", "ΔᵣG = −nFE，ΔᵣG° = −nFE°", "电池沿自发方向输出电功时 E 为正，反应吉布斯自由能为负。F ≈ 96485 C/mol。"],
          ["代入非标准组成的反应自由能", "−nFE = −nFE° + RT ln Q", "Q 按电池总反应的化学计量数构造。活度为 1 的纯固体因子可省略。"],
          ["移项求电动势", "E = E° − (RT/nF) ln Q", "298.15 K 下使用常用对数时，RT ln(10)/F ≈ 0.05916 V。所写总反应达到平衡时 Q = K，E = 0。"],
        ],
        example: "取 Zn–Cu 电池 E° = 1.10 V、n = 2、a(Zn²⁺)/a(Cu²⁺) = 10。298.15 K 时 E ≈ 1.0704 V。",
      },
      {
        title: "Faraday 电解质量定律",
        condition: "用电流的大小计算通过装置的电量。z 为每生成一个目标粒子所需的电子数，ηF 是目标过程的电流效率。",
        steps: [
          ["把电流积分成电量", "q = ∫ I dt<br>恒流时 q = It", "I 用 A、t 用 s，得到电量 q，单位为 C。"],
          ["把目标过程的电量换成生成量", "n<sub>e,目标</sub> = η<sub>F</sub>q/F<br>n<sub>产物</sub> = n<sub>e,目标</sub>/z", "ηF 用 0 到 1 的分数表示。Cu²⁺ + 2e⁻ → Cu 的 z 等于 2。"],
          ["用摩尔质量换算质量", "m = Mη<sub>F</sub>q/(zF)<br>恒流时 m = Mη<sub>F</sub>It/(zF)", "取 M 为 g/mol 时 m 得到 g。副反应分走电流时，目标产物质量降低。"],
        ],
        example: "按 100% 电流效率计算，0.50 A 持续 600 s 通过 Cu²⁺ 还原过程，理论产铜约 0.0988 g。",
      },
      {
        title: "由 Butler–Volmer 方程得到 Tafel 关系",
        condition: "以简单单电子电荷转移为例。采用阳极电流密度为正，η = E − Eeq，近似保持界面活度和温度固定。",
        steps: [
          ["写出两方向的分电流密度", "j<sub>a</sub> = j₀ exp(α<sub>a</sub>Fη/RT)<br>|j<sub>c</sub>| = j₀ exp(−α<sub>c</sub>Fη/RT)", "j₀ 是交换电流密度。αa、αc 是正的转移系数，η = 0 时两支大小相等。"],
          ["相减得到净电流", "j = j₀[exp(α<sub>a</sub>Fη/RT) − exp(−α<sub>c</sub>Fη/RT)]", "净电流反映两方向速率之差。阴极方向占优时 j 为负。"],
          ["在单支占优区取对数", "阳极支　η ≈ (2.303RT/α<sub>a</sub>F) log₁₀(j/j₀)<br>阴极支　η ≈ −(2.303RT/α<sub>c</sub>F) log₁₀(|j|/j₀)", "拟合应取电荷转移控制、反向分电流可忽略的区间，并处理欧姆降。"],
        ],
        example: "单电子模型在 298.15 K、αa = 0.5 时，阳极 Tafel 斜率约为 118 mV/dec。拟合不同电极时，应报告所用区间。",
      },
      {
        title: "浓差电池的电动势",
        condition: "两个半电池用同种纯金属 M，金属离子 Mᶻ⁺ 的活度不同，两侧温度相同。计算可逆电动势时忽略液接电势。",
        steps: [
          ["把两个电极都写成还原反应", "Mᶻ⁺ + z e⁻ ⇌ M<br>E<sub>red</sub> = E° + (RT/zF) ln a(Mᶻ⁺)", "纯金属的活度取 1。因此离子活度越高，还原电极电势越高。"],
          ["选出阴极与阳极", "E<sub>高活度</sub> &gt; E<sub>低活度</sub>", "正向放电时，高活度侧为阴极，消耗金属离子。低活度侧为阳极，金属溶解补充离子。"],
          ["两侧相减", "E<sub>电池</sub> = E<sub>阴极</sub> − E<sub>阳极</sub> = (RT/zF) ln(a<sub>高</sub>/a<sub>低</sub>)", "两侧使用同一个标准电极电势 E°，相减时抵消。两边的活度趋同，电动势也趋于零。"],
        ],
        example: "298.15 K、z = 2，若 a高 = 0.10、a低 = 0.0010，则 E ≈ 0.05916 V。",
      },
      {
        title: "腐蚀混合电位与腐蚀电流",
        condition: "稳态开路，同一金属表面有一个主要阳极反应和一个主要阴极反应。两支在交点附近均服从活化控制的 Tafel 关系，忽略传质与欧姆降。",
        steps: [
          ["给两个反应写各自的极化关系", "E = Eₐ + bₐ log₁₀(jₐ/j₀ₐ)<br>E = E<sub>c</sub> − b<sub>c</sub> log₁₀(|j<sub>c</sub>|/j₀<sub>c</sub>)", "Eₐ、Ec 是两个反应各自的平衡电位，用同一参比。bₐ、bc 是正的斜率大小，j₀ₐ、j₀c 是各自的交换电流密度。"],
          ["在同一电位令净电流为零", "jₐ − |j<sub>c</sub>| = 0 ⇒ jₐ = |j<sub>c</sub>| = j<sub>corr</sub>", "所有电流密度使用同一面积基准与单位。两支在该电位抵消，j<sub>corr</sub> 表示其中一支的大小。"],
          ["联立求电流，再回代求电位", "log₁₀(j<sub>corr</sub>/j₀ₐ) = [E<sub>c</sub> − Eₐ + b<sub>c</sub> log₁₀(j₀<sub>c</sub>/j₀ₐ)]/(bₐ + b<sub>c</sub>)<br>E<sub>corr</sub> = Eₐ + bₐ log₁₀(j<sub>corr</sub>/j₀ₐ)", "在 E–log₁₀|j| 图上，两个 Tafel 支的交点给出 E<sub>corr</sub> 与 j<sub>corr</sub>。还需检查交点是否位于两支的有效区间。"],
        ],
        example: "设 Eₐ = −0.60 V、Ec = −0.20 V、两支斜率大小均为 0.10 V/dec，且交换电流密度都等于 j₀。此时 E_corr = −0.40 V，j_corr = 100j₀。",
      },
      {
        title: "浓差极化与扩散极限电流",
        condition: "平面阴极在稳态下消耗稀溶液中的反应物 O。扩散膜厚度 δ 与扩散系数 D 固定，支持电解质使迁移可忽略，膜内忽略对流，还原产物活度保持固定。",
        steps: [
          ["用浓度梯度算反应物供应量", "J<sub>入</sub> = D(C<sub>b</sub>−C<sub>s</sub>)/δ<br>|j| = nFJ<sub>入</sub>", "Cᵦ 是扩散膜外的主体浓度，Cₛ 是阴极表面浓度。电流以阴极分电流的大小表示，n 为每个反应物粒子消耗的电子数。"],
          ["令表面浓度趋近零，得到传质上限", "j<sub>lim</sub> = nFDC<sub>b</sub>/δ<br>C<sub>s</sub>/C<sub>b</sub> = 1−|j|/j<sub>lim</sub>", "膜变薄或主体浓度增加时，给定条件下可供给的最大通量增大。"],
          ["用 Nernst 方程换算浓差造成的电位差", "η<sub>c</sub> = E<sub>eq,s</sub>−E<sub>eq,b</sub> = (RT/nF) ln(C<sub>s</sub>/C<sub>b</sub>)<br>= (RT/nF) ln(1−|j|/j<sub>lim</sub>)", "对 O + ne⁻ → R 且 R 活度固定的模型，表面反应物越少，该项越负。趋近极限电流时，模型中该项发散。总极化还可含活化过电位和欧姆降。"],
        ],
        example: "n = 1、T = 298.15 K、Cᵦ = 1 mmol/L、D = 2×10⁻⁹ m²/s、δ = 100 μm 时，jlim ≈ 1.930 A/m²。在 80% 极限电流时，Cₛ = 0.20 mmol/L、ηc ≈ −41.35 mV。",
        calculator: true,
      },
    ],
  },
];
