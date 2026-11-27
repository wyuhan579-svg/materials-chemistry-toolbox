"use strict";

const inorganicBook=["严宣申等《普通无机化学》第二版·中国科学院大学参考书目","https://jwba.ucas.ac.cn/sc/course/courseplan/195235"];
const inorganicOutline=["北京大学·普通化学教学大纲","https://www.chem.pku.edu.cn/zhangj/pthx/jxdg/index.htm"];
const inorganicElements=["宋天佑等《无机化学》第四版下册·高教社","https://xuanshu.hep.com.cn/front/book/findBookDetails?bookId=5d11059ab0b2bda7c523b71e"];
const electroTable=["OpenStax · 标准电极电势表","https://openstax.org/books/chemistry-2e/pages/l-standard-electrode-half-cell-potentials"];

const inorganicCourse = {
  groups:[
    ["结构与基本原理",["bonding","equilibrium"]],
    ["水溶液中的四类平衡",["acid","precipitation","redox","coordination"]],
    ["元素化学",["mainGroup","transition"]],
  ],
  sources:[inorganicBook,inorganicOutline,inorganicElements],
  chapters:{
    bonding:{
      title:"原子结构与化学键",intro:"从中性原子的电子排布出发，用 Lewis 结构和电子域模型判断分子空间构型。",
      models:["atoms","shapes"],sources:[inorganicOutline,["OpenStax · 分子构型和极性","https://openstax.org/books/chemistry-2e/pages/7-6-molecular-structure-and-polarity"]],
      lessons:[
        {
          title:"轨道填充与元素周期性",
          condition:"讨论中性多电子原子的基态，轨道盒表示空间轨道并按教学构造顺序排列。",
          steps:[
            ["先确定电子总数和每个亚层的容量","中性原子 Nₑ=Z；s、p、d 亚层最多容纳 2、6、10 个电子。","每个空间轨道最多容纳两个相反自旋的电子，简并轨道按 Hund 规则先单占再配对。"],
            ["按构造顺序写排布并核对例外","[Ar] 后先填 4s，再填 3d；Cr 为 [Ar]3d⁵4s¹，Cu 为 [Ar]3d¹⁰4s¹。","原子和离子的能级顺序可能不同。写过渡金属常见阳离子时，往往先去掉 n 较大的 ns 电子。"],
            ["用有效核电荷理解周期趋势","同周期向右通常原子半径减小、第一电离能总体增大；同族向下层数增加。","有效核电荷和屏蔽共同作用。第一电离能的局部转折需要看亚层能量和电子配对。"],
          ],example:"Fe 的中性基态是 [Ar]3d⁶4s²；Fe²⁺ 通常写成 [Ar]3d⁶。",calculator:"atoms",
        },
        {
          title:"Lewis 结构、VSEPR 与分子极性",
          condition:"用分子中一个中心原子的价层电子域作近似。键角随分子和环境而变化。",
          steps:[
            ["从价电子数试写 Lewis 式","形式电荷 = 价电子数 − 非键合电子数 − ½ 成键电子数","分子总形式电荷等于净电荷。离子键、共价键与金属键可从电荷聚集与成键轨道的不同特征理解。"],
            ["把键和孤对计成电子域","单键、双键、三键各算一个成键域；每对孤对另算一个域。","四个电子域近似按四面体排列。一个孤对时常为三角锥，两个孤对时常为折线形。"],
            ["从电子域排布取出原子构型","NH₃：AX₃E；H₂O：AX₂E₂；CO₂：AX₂。<br>分子偶极矩为各键偶极等贡献的矢量和。","对称的 CO₂ 两根键有极性，但分子净偶极为零。H₂O 弯曲，两个键偶极不能完全抵消。"],
          ],example:"把模型从 CH₄ 切到 NH₃、H₂O，查看成键原子与孤对的区别。",calculator:"shapes",
        },
      ],
    },
    equilibrium:{
      title:"化学反应、反应商与平衡",intro:"用一条反应把分子式、物料衡算、分压、反应商和反应方向连起来。",
      models:["equilibrium"],sources:[inorganicOutline],
      lessons:[
        {
          title:"从反应进度求理想气相平衡",
          condition:"理想气体，给定温度和总压。模型不预测反应所需时间。",
          steps:[
            ["先列反应计量表","N₂ + 3H₂ ⇌ 2NH₃<br>n(N₂)=1−ξ，n(H₂)=3−3ξ，n(NH₃)=2ξ。","ξ 是所写总反应推进的摩尔数。反应每推进 1 mol，气体总摩尔数净减少 2 mol。"],
            ["由分压构造无量纲反应商","pᵢ = yᵢP<br>Q = (pNH₃/p°)² / [(pN₂/p°)(pH₂/p°)³]","固定组成时 Q 与 P 的负二次方成正比。惰性气体在恒压与恒容的影响要分别判断。"],
            ["将反应商与平衡常数比较","ΔᵣG = RT ln(Q/K)<br>平衡解满足 Q(ξ)=K。","给定温度下 K 固定。提高总压后，需要改变 ξ 才能重新满足平衡。催化剂可影响趋近平衡的速度。"],
          ],example:"输入更高的总压，读取平衡 ξ 和 NH₃ 生成量的变化。",calculator:"equilibrium",
        },
      ],
      topicLink:["查看物理化学的自由能推导 ↗","index.html#physchem"],
    },
    acid:{
      title:"酸碱平衡与缓冲",intro:"从质子转移出发，让一条滴定曲线覆盖弱酸、缓冲、当量和过量碱。",
      models:["acid"],sources:[inorganicOutline,["OpenStax · 酸碱滴定","https://openstax.org/books/chemistry-2e/pages/14-7-acid-base-titrations"]],
      lessons:[
        {
          title:"从平衡式和电荷守恒求 pH",
          condition:"一元弱酸 HA，用强碱 NaOH 滴定；25 ℃，以稀溶液浓度近似活度。",
          steps:[
            ["写酸解离和平衡守恒","Kₐ = h[A⁻]/[HA]，K_w=[H⁺][OH⁻]。<br>Cₐ = [HA]+[A⁻]。","h=[H⁺]。Cₐ 与 Na⁺ 的分析浓度都需用混合后的总体积重算。"],
            ["用总酸量消去两个未知浓度","[A⁻]=Cₐ Kₐ/(Kₐ+h)，[OH⁻]=K_w/h。<br>h+[Na⁺]=[A⁻]+[OH⁻]。","左边是正电荷，右边是负电荷。代入后只剩一个 h，可以数值求解。"],
            ["从通式识别滴定的各段","pH=pKₐ+log₁₀([A⁻]/[HA])","缓冲区有同时显著的 HA 与 A⁻。半当量时通常近似 pH=pKₐ；当量点有共轭碱水解；再加碱时游离 OH⁻ 上升。"],
          ],example:"默认 pKₐ=4.76，半当量附近 pH 约 4.76，当量点会偏碱。缓冲容量还取决于总浓度。",calculator:"acid",
        },
      ],
    },
    precipitation:{
      title:"沉淀溶解与同离子效应",intro:"先判断是否开始沉淀，再用两种离子的守恒求平衡游离浓度。",
      models:["precipitation"],sources:[inorganicOutline,["OpenStax · 沉淀和溶解","https://openstax.org/books/chemistry-2e/pages/15-1-precipitation-and-dissolution"]],
      lessons:[
        {
          title:"从 Qₛₚ 到 AgCl 沉淀量",
          condition:"混合后达到溶解平衡。25 ℃ 稀溶液，只考虑 AgCl 固相、游离 Ag⁺ 和 Cl⁻。",
          steps:[
            ["先比混合瞬间的离子积","AgCl(s) ⇌ Ag⁺ + Cl⁻<br>Qₛₚ=[Ag⁺]₀[Cl⁻]₀。","Qₛₚ 超过 Kₛₚ 时生成固相有利。若未饱和，且混合物中没有固相，游离浓度等于初始分析浓度。"],
            ["沉淀时对两种离子各写一次守恒","[Ag⁺] = C<sub>Ag</sub>−s， [Cl⁻] = C<sub>Cl</sub>−s。<br>(C<sub>Ag</sub>−s)(C<sub>Cl</sub>−s)=Kₛₚ。","s 是每升中生成的 AgCl 当量，必须位于 0 与两种分析浓度的较小者之间。"],
            ["检查同离子和耦合平衡","AgCl(s) + 2NH₃ ⇌ [Ag(NH₃)₂]⁺ + Cl⁻","适量增加游离 Cl⁻ 会压低游离 Ag⁺。若发生络合，游离银和总溶解银需要分别记账，当前计算器只求无络合的情形。"],
          ],example:"把 Cl 总浓度向上调，曲线从未饱和转为沉淀区，沉淀的银逐渐接近加入总量。",calculator:"precipitation",
        },
      ],
    },
    redox:{
      title:"氧化还原与电极电势",intro:"用半反应做电子守恒，再用电势和自由能判断反应方向。",
      models:["redox"],sources:[inorganicOutline,electroTable],
      lessons:[
        {
          title:"配平和 Zn–Cu 原电池判读",
          condition:"以 Zn 和 Cu 的水溶液电池为例，纯固体活度取 1，简化判断忽略过电位与液接电势。",
          steps:[
            ["先配平两条半反应","Zn → Zn²⁺ + 2e⁻<br>Cu²⁺ + 2e⁻ → Cu","氧化和还原分别配平原子和电荷。酸性水溶液可用 H₂O、H⁺、e⁻ 补齐；碱性要再用 OH⁻ 消去 H⁺。"],
            ["统一用还原电势相减","E°<sub>电池</sub> = E°(Cu²⁺/Cu) − E°(Zn²⁺/Zn)<br>ΔᵣG = −nFE","标准表中的两条值都用还原方向。半反应倍乘用于电子守恒，电极电势保持其强度量性质。"],
            ["改用当前离子活度","E=E°−(RT/2F) ln[a(Zn²⁺)/a(Cu²⁺)]","正 E 表示按照题面写出的总反应具有正向热力学驱动力，实际电流还会受极化和传质影响。"],
          ],example:"离子活度比增大 10 倍，25 ℃ 时 E 下降约 29.6 mV。",calculator:"redox",
        },
      ],
      topicLink:["查看物理化学的浓差极化与 Pourbaix 图 ↗","index.html#physchem"],
    },
    coordination:{
      title:"配位平衡与晶体场",intro:"按配位原子、配位数和金属氧化数读化学式，再比较 1∶1 络合和八面体高低自旋。",
      models:["complex","crystalField"],sources:[inorganicOutline,["OpenStax · 配合物的光谱与磁性","https://openstax.org/books/chemistry-atoms-first-2e/pages/19-3-spectroscopic-and-magnetic-properties-of-coordination-compounds"]],
      lessons:[
        {
          title:"配位数、配合物组成与守恒",
          condition:"计量关系以一个中心离子结合一个配体为示范。实际配体可能多齿、分步络合或质子化。",
          steps:[
            ["先分配体个数和给体原子个数","[Co(NH₃)₆]Cl₃：Co 为 +3，配位数 6。<br>每个乙二胺可提供两个 N 给体。","配位数按直接配位的给体原子数计。括号外的 Cl⁻ 用于电中性；配合物也可能有顺反或光学异构。"],
            ["用游离浓度写形成常数","M + L ⇌ ML<br>K_f = [ML]/([M][L])","计算器以 mol/L 浓度式输入 K_f，单位 L/mol。加入配体时要区分总配体和游离配体。"],
            ["联立两个守恒求物理根","m=C<sub>M</sub>−x，l=C<sub>L</sub>−x。<br>x=K_f(C<sub>M</sub>−x)(C<sub>L</sub>−x)。","x=[ML]，取 0 到 min(C_M,C_L) 内的根。配体不够时，即使 K_f 很大也无法结合全部金属。"],
          ],example:"在强络合且总配体只有总金属一半时，金属被配位的比例最多约为一半。",calculator:"complex",
        },
        {
          title:"八面体高、低自旋的能量比较",
          condition:"理想八面体，只考虑晶体场分裂 Δₒ 与每对电子的配对代价 P。",
          steps:[
            ["从几何取出较高能的两条轨道","t₂g：每电子 −0.4Δₒ；e_g：每电子 +0.6Δₒ。","六个配体沿轴接近，指向轴的 e_g 轨道能量较高。按 3+2 个轨道加权，能级重心保持。"],
            ["分别写高低自旋填法","d⁶ 高自旋 t₂g⁴e_g²；d⁶ 低自旋 t₂g⁶。","高自旋先尽量单占，低自旋优先在低能轨道成对。八面体 d⁴ 到 d⁷ 才有这两种不同填法。"],
            ["用 CFSE 加配对能判断","E = (−0.4n<sub>t</sub>+0.6n<sub>e</sub>)Δₒ + N<sub>对</sub>P。<br>d⁶：E_H−E_L=2(Δₒ−P)。","Δₒ 较大时低自旋有利。未成对电子较多时，通常有更明显的自旋顺磁性。"],
          ],example:"d⁶ 的高自旋有 4 个未成对电子，低自旋有 0 个。",calculator:"crystalField",
        },
      ],
    },
    mainGroup:{
      title:"主族元素及典型化合物",intro:"用价层电子数、氧化数和反应类型组织主族元素，从钙的碳酸盐读到硅酸盐。",
      models:["carbonate"],sources:[inorganicBook,inorganicElements,
        ["USGS · 碳酸体系的平衡常数","https://water.usgs.gov/water-resources/memos/memo.php?id=2098"]],
      lessons:[
        {
          title:"Na、Ca、Al、Si 与常见固体",
          condition:"选取代表性物质串联氧化物酸碱性、溶解度和平衡，具体性质随组成和结构而变。",
          steps:[
            ["从 s 区氢氧化物和盐看离子特性","CaO + H₂O → Ca(OH)₂<br>CaCO₃(s) ⇌ Ca²⁺ + CO₃²⁻","钠盐、钾盐中很多可溶，Ca²⁺ 形成的碳酸盐可微溶。碳酸盐反应还会受溶液 pH 和 CO₂ 分压影响。"],
            ["用铝的两性对照典型碱性氧化物","Al(OH)₃ + 3H⁺ → Al³⁺ + 3H₂O<br>Al(OH)₃ + OH⁻ ⇌ [Al(OH)₄]⁻","Al(OH)₃ 可对酸和强碱起反应。两性与酸性、碱性都弱的概念应分别判断。"],
            ["从成键网络认识硅酸盐","SiO₄ 四面体以共享氧组成岛状、链状、层状或三维网络。","桥氧比例、修饰离子和网络连接度会改变玻璃与陶瓷的性质。硅和碳同族，但常见氧化物的成键与结构差异很大。"],
          ],example:"酸性使 CO₃²⁻ 进一步质子化，所以碳酸盐与酸反应时要同时考虑沉淀和酸碱平衡。",calculator:"carbonate",
        },
        {
          title:"N、P、S、Cl 的氧化态和水中反应",
          condition:"用常见状态辨认反应类型，方程作计量示例，不代表一整族在任何介质中的稳定性图。",
          steps:[
            ["比较同族不同氧化态的常见物种","N：NH₄⁺(−3)、NO₂⁻(+3)、NO₃⁻(+5)；P：磷酸盐中为 +5。","氨与铵根的转化是质子转移，氮的氧化数不变。亚硝酸根转为硝酸根则涉及氧化。"],
            ["对照含硫阴离子","S²⁻ 中 S 为 −2，SO₃²⁻ 中为 +4，SO₄²⁻ 中为 +6。","硫化物、亚硫酸盐、硫酸盐的溶解性和酸碱性质不同。读反应时先写真实存在的物种。"],
            ["用卤素歧化识别同一元素的两条去路","Cl₂ + H₂O ⇌ HClO + H⁺ + Cl⁻","Cl 从零价分别到 +1 和 −1。改 pH 还会改变 HClO/ClO⁻ 比例。"],
          ],example:"碳酸体系的分布图展示一个含氧酸有多级解离时，如何按介质条件判读优势物种。",calculator:"carbonate",
        },
        {
          title:"碳酸的两级解离与物种分布",
          condition:"固定总无机碳、给定 pH。25 ℃ 稀水相，以 H₂CO₃* 合并溶解 CO₂ 和 H₂CO₃。",
          steps:[
            ["写两级解离","H₂CO₃* ⇌ H⁺ + HCO₃⁻；HCO₃⁻ ⇌ H⁺ + CO₃²⁻","用表观一级常数 K₁ 描述 H₂CO₃*，用 K₂ 描述 HCO₃⁻ 的再次解离。"],
            ["统一改写为 H₂CO₃* 的倍数","[HCO₃⁻]/[H₂CO₃*]=K₁/h<br>[CO₃²⁻]/[H₂CO₃*]=K₁K₂/h²","h 用给定 pH 计算。在同一总体基准下，三个比例按 1、K₁/h、K₁K₂/h² 归一。"],
            ["在交叉处读常数","pH=pK₁ 时 [H₂CO₃*]=[HCO₃⁻]。<br>pH=pK₂ 时 [HCO₃⁻]=[CO₃²⁻]。","给定 pH 下的分布与大气交换、沉淀或总碱度问题可以进一步耦合。"],
          ],example:"pH 约 8.3 时以 HCO₃⁻ 为主。",calculator:"carbonate",
        },
      ],
    },
    transition:{
      title:"过渡元素与稀土",intro:"以 Fe、Cu、Zn、Mn 和镧系为代表，对照价态、络合、磁性和介质对氧化还原的影响。",
      models:["manganese"],sources:[inorganicElements,
        ["OpenStax · 过渡金属与其化合物","https://openstax.org/books/chemistry-2e/pages/19-1-occurrence-preparation-and-properties-of-transition-metals-and-their-compounds"],
        electroTable],
      lessons:[
        {
          title:"从 d 电子看常见离子、颜色和价态",
          condition:"对比代表性离子及其水合或配位状态，颜色和稳定性可随配体、晶体结构和氧化还原条件变化。",
          steps:[
            ["把常见价态换成 d 电子数","Fe²⁺ 为 d⁶，Fe³⁺ 为 d⁵；Cu⁺ 为 d¹⁰，Cu²⁺ 为 d⁹；Zn²⁺ 为 d¹⁰。","形成阳离子时先扣 ns 占据。d⁰、d¹⁰ 不发生同一离子的 d–d 跃迁，仍可因电荷转移等机制显色。"],
            ["把变化与材料案例对应","钛常见 +4，铬可见 +3 和 +6，锰有多个常见氧化态。","同一成分的过渡元素材料可能因价态、配位环境或缺陷而显出不同颜色和磁性。"],
            ["认识镧系的共性和差异","镧系常见 +3，La³⁺ 到 Lu³⁺ 半径总体下降。","4f 屏蔽效果有限，净核吸引增强带来镧系收缩。相邻元素性质相似，分离常利用细小的络合差异；Ce(IV) 等是重要价态例外。"],
          ],example:"在代表性锰反应中改变 pH，观察含质子数不同的反应线斜率。",calculator:"manganese",
        },
        {
          title:"高锰酸根的两条还原线",
          condition:"25 ℃，用单位含锰水溶物种活度和纯 MnO₂ 概括两个代表性还原半反应。",
          steps:[
            ["分别做质量与电荷守恒","MnO₄⁻ + 8H⁺ + 5e⁻ → Mn²⁺ + 4H₂O<br>MnO₄⁻ + 4H⁺ + 3e⁻ → MnO₂(s) + 2H₂O","两条半反应的氧、氢、电荷分别配平。产物氧化数从 +7 分别变到 +2、+4。"],
            ["把质子活度写进 Nernst 方程","E ≈ E° − (0.05916 m/n) pH","m 为反应消耗的质子数，n 为电子数。比较的是两个平衡电位，不能仅凭这两条线断定反应最终产物。"],
            ["用自由能加和求第二条线的截距","E°(MnO₄⁻/MnO₂) = [5E°(MnO₄⁻/Mn²⁺) − 2E°(MnO₂/Mn²⁺)]/3","相减的是反应自由能，不能直接相减电势。代入 1.507 V 和 1.23 V，得到约 1.692 V。"],
          ],example:"酸性二价锰路径的斜率为约 −94.7 mV/pH，二氧化锰路径约 −78.9 mV/pH。",calculator:"manganese",
        },
      ],
    },
  },
};
