# 第三方图片、数据与教学资料

材料测试页面展示以下两张 Wikimedia Commons 断口照片。项目沿用了原文件，并保留页面内的作者、来源和许可链接。

| 仓库文件 | 作者 | 原始文件 | 许可 |
| --- | --- | --- | --- |
| `web/fracture-dimples.png` | Bob Clemintime | [Ductile Fracture Surface 6061-T6 Al SEM.png](https://commons.wikimedia.org/wiki/File:Ductile_Fracture_Surface_6061-T6_Al_SEM.png) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `web/fracture-cleavage.jpg` | Eisenbeisser | [Sprödbruch.jpg](https://commons.wikimedia.org/wiki/File:Spr%C3%B6dbruch.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

两张照片均沿用原图。再发布时请保留作者、原始文件链接和许可链接；裁剪、标注或改色后请说明改动，分发改编图时遵循原许可的相同方式共享要求。

## 实验数据工作台

| 案例与来源 | 工具箱采用的数值 | 处理方式与使用边界 |
| --- | --- | --- |
| EN16MnCr5 低压渗碳。Radomir Atraszkiewicz、Piotr Zgórniak，2025，[论文图 2、表 1–2](https://doi.org/10.3390/ma18225173) | 图 2 的 CTC0.7 橙色系列，9 个深度–碳含量点，记录到 0.01 mm、0.01 wt% C。表中工况用于标注试样与处理时间。 | 由发表图近似读数。页面用恒表面浓度模型计算拟合曲线和残差。文章标示 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。 |
| 冷轧 IF 钢再结晶。Reyes Barragan 等，2019，[论文图 4(a)](https://doi.org/10.1155/2019/8674323) | 压下率 90%、780 ℃ 条件的 7 个时间–体积分数点。时间按文中保温系列，体积分数从图上约读至 1 个百分点。 | 页面用 JMAK 模型计算半转变时间和指数。文章的 [Crossref 许可记录](https://api.crossref.org/works/10.1155/2019/8674323) 指向 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。 |

两组读数及其单位、默认工况和模型见 [实验数据工作台源码](web/data-workbench.js)。复用这些点时请同时注明论文、图号和“按图近似读取”。使用者自行导入的 CSV 应记录其实际测量或供数来源。

## 热化学表值

Ellingham 图采用 NIST–JANAF Thermochemical Tables（NIST SRD 13）的标准生成吉布斯自由能。四种氧化物各取 300–1200 K 的 10 个温度点，间隔 100 K，单位为 kJ/mol 氧化物。程序在相邻表值间线性插值，并按反应计量换算氧化线。引用时请保留表号、物种和单位。数据库的复用条件以原发布方说明为准。[数据库记录](https://doi.org/10.18434/T42S31) · [数值与插值实现](web/physical-chemistry-models.js)

| 氧化物 | 原始热化学表 |
| --- | --- |
| Cu₂O | [Cu-019](https://janaf.nist.gov/tables/Cu-019.html) |
| Fe₂O₃ | [Fe-030](https://janaf.nist.gov/tables/Fe-030.html) |
| α-Al₂O₃ | [Al-096](https://janaf.nist.gov/tables/Al-096.html) |
| MgO | [Mg-008](https://janaf.nist.gov/tables/Mg-008.html) |

## 钢的热处理案例

[热处理页面](web/steel-heat-treatment.html)将工艺出处与各钢种、试样和热处理步骤对应。以下列出可定位具体工况、硬度或转变行为的资料。迁移到新案例时，请保留试样条件，并区分原文数值、页面设定和模型生成的组织示意。


- [厦门大学《金属材料与热处理实验二》](<https://cmlab.xmu.edu.cn/virtual_attach_file.vsb?afc=hLzG3bMRQ7MzrVnBNVfU8rfLlLaM7CGiUN7PUNlZnRUZnR70gihFp2hmCIa0UYyDnShfMkybMRUYnz-bnRQfnRCaUzAknmnVLm7iM4-iMzfFLmlaM4v4U4WFLzAVMNQ2gjfNQmOeMR-aCzQTCmCxo2UsM188M4nNgI7ZLD7xoI7bCtnAQtLDLDnmgjfNQmOeCDiOCI-0qIbtpYyPLR-Zg4LiLR7Jqdfnx&e=.pdf&nid=3501&oid=2081559019&tid=1028>)
- [《北京航空航天大学学报》：45 钢多种热处理实验](<https://html.rhhz.net/BJHKHTDXXBZRB/20181109.htm>)
- [《有色金属科学与工程》：45 钢与 40Cr 棒材的淬火、回火对照试验](<https://html.rhhz.net/YSJSYKXGC/html/202104007.htm>)
- [《材料研究学报》：GCr15 轴承钢硬化与低温回火实验](<https://www.cjmr.org/article/2025/1005-3093/1005-3093-2025-39-7-521.shtml>)
- [ARMCO 17-4 PH 技术资料，表 1 固溶与时效制度](<https://www.aksteel.nl/files/downloads/clf_datasheet_armco_17-4_ph_pdb_euro_102022_89.pdf>)
- [《北京航空航天大学学报》：45 钢热处理与硬度，表 1](<https://bhxb.buaa.edu.cn/bhzk/article/doi/10.13700/j.bh.1001-5965.2018.0086>)
- [《工程科学学报》：实测 40Cr 静态 CCT，图 3](<https://cje.ustb.edu.cn/cn/article/pdf/preview/10.13374/j.issn2095-9389.2015.09.006.pdf>)
- [《机械传动》：40Cr 链条销轴工艺实例](<https://qikan.cmes.org/jxcd/EN/PDF/10.16578/j.issn.1004.2539.2021.10.027>)

## 教学图示与延伸阅读

README 展示的四张图片是运行本工具箱时截取的界面。渗碳截图中的测点沿用上表所列论文读数；另外三张分别展示程序绘制的三元相图、衍射几何和理想溶液模型。[截图目录](docs/screenshots/)

课程还链接到术语、模型推导和实验方法资料，例如 [IUPAC Gold Book](https://goldbook.iupac.org/)、[IUCr 的 Ewald 球定义](https://dictionary.iucr.org/Ewald_sphere) 和 [MIT 的材料热力学讲义](https://ocw.mit.edu/courses/3-020-thermodynamics-of-materials-spring-2021/)。各章链接用于追溯或延伸阅读；复制原文、图表或整份资料前，应查阅该项的原始许可。教学控件中的可调参数和模型输出应标注为教学设定或计算结果。

## 二次开发时如何保留出处

沿用照片或读图数据时，将署名和来源随课堂讲义、修改版软件或数据表一并保留。替换案例时，记录新资料的作者、原文链接、图表号、单位、读数或插值方式及许可。项目自身的使用条款仅适用于项目有权授权的部分；第三方材料继续适用各自的许可。
