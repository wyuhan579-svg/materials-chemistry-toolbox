# 材料化学工具箱

面向材料科学与化学课程的离线教学工具。可查找课程章节、观察晶体与相图、调整实验参数，以及导入 CSV 比较测量数据与模型。包含材料科学与基础、物理化学、材料分析与测试、高分子化学和普通无机化学五门课程。

[下载 Android APK](https://github.com/wyuhan579-svg/materials-chemistry-toolbox/releases/download/v1.15.1/materials-chemistry-toolbox-v1.15.1.apk) · [下载 Windows EXE](https://github.com/wyuhan579-svg/materials-chemistry-toolbox/releases/download/v1.15.1/materials-chemistry-toolbox-v1.15.1.exe)

## 功能预览

### 三元相图

选定两个成分点 P₁ 和 P₂，在三维相图中切出垂直截面。右图沿横轴从 P₁ 走向 P₂，沿纵轴升高温度，可以直接读出沿途经过的相区。

![三元相图的三维相区和对应的二维截面](docs/screenshots/ternary.webp)

### 晶面与衍射

选择晶面指数，调整入射角，观察倒易点与 Ewald 球的位置关系，判断这组晶面何时满足衍射条件。

![左侧晶胞中的晶面和右侧 Ewald 球上的衍射几何](docs/screenshots/ewald.webp)

### 理想溶液的混合自由能

沿着公式推导阅读，再改变摩尔分数，观察所选组成在混合自由能曲线上的位置。

![理想溶液的混合自由能推导与组成曲线并排显示](docs/screenshots/mixing.webp)

### 渗碳剖面与实验数据

导入深度和碳含量两列 CSV 数据，将测点与扩散模型叠加。再看右侧残差图，找出模型在哪段深度高估或低估了碳含量。

![碳含量随深度变化的测点、模型曲线和逐点残差](docs/screenshots/carburizing.webp)

## 在浏览器里使用

下载并解压仓库，双击 `web/index.html`。网页可以直接离线运行。请保留整个 `web/` 文件夹，其中的页面、脚本、样式和图片通过相对路径加载。

## 源码目录

| 路径 | 内容 |
| --- | --- |
| `web/` | 网页源码，同时用作 Android 安装包的离线资源 |
| `android/` | Android 清单、应用图标、界面资源及 Java WebView 容器 |
| `windows/` | Windows 离线启动器源码 |
| `scripts/` | Windows EXE 和 Android APK 构建脚本 |
| `tests/browser.cjs` | 桌面与窄屏布局、课程交互、离线访问及模拟 WebView 回归 |

## 构建 Windows 版

在装有 .NET Framework 4.8 和 PowerShell 7.4 或更新版的 Windows 电脑上，从仓库根目录运行：

```powershell
./scripts/build-windows.ps1
```

生成的单文件 EXE 位于 `outputs/`。首次使用时，启动器将内置课程资源解压到当前用户的 `%LOCALAPPDATA%\MaterialsChemistryToolbox` 目录，随后优先使用 Edge 独立窗口打开首页。未安装 Edge 时使用默认浏览器。v1.15.1 的 Windows 下载包未经代码签名，系统可能显示“未知发布者”。

## 构建 Android 版

当前版本为 1.15.1（versionCode 28），适用于 Android 8.0 及以上。Windows 构建环境需要 PowerShell 7.4 或更新版、Python 3、JDK 17、Android SDK Platform 35 和 Android SDK Build Tools 35。将 JDK 的 bin 目录加入 PATH 或设置 JAVA_HOME，并将 ANDROID_HOME 指向 SDK 目录。在仓库根目录运行：

```powershell
./scripts/build-apk.ps1 -SdkRoot $env:ANDROID_HOME
```

生成的安装包保存在 `outputs/`。首次本地构建会在 `.local-signing/` 生成测试用签名并在以后复用。要覆盖升级已发布的版本，请通过 `-SigningDirectory` 指定原签名目录，其中需包含 `toolbox-signing.p12` 和 `toolbox-signing-password.txt`。密钥和密码应保存在本地。

## 运行浏览器回归

安装 Node.js 22 或更新版及 Chrome 后，从仓库根目录运行以下命令。Chrome 安装在自定义位置时，用环境变量 `CHROME_PATH` 指定可执行文件。测试截图和浏览器配置写入 `work/`。

```powershell
node tests/browser.cjs
node tests/browser.cjs --apk-assets
```

## 作者与素材

项目作者为 ChatGPT（OpenAI，Codex）和 Gemini（Google）。完整署名见 [AUTHORS.md](AUTHORS.md)。第三方断口照片的署名与许可、实验数据的原始图号、热化学表值和热处理案例出处见 [图片与数据来源清单](THIRD_PARTY.md)。

## 软件许可与教学改编

本项目中维护者有权授权的软件代码采用 GNU 通用公共许可证第 3 版（`GPL-3.0-only`）。教师和企业均可运行、修改软件，也可将其用于收费课程。[许可证全文](LICENSE)

- **课堂使用或内部修改**：可以更换实验数据、调整模型或在自己的服务器上运行修改版。仅运行软件或通过网络提供交互，通常无需向公众发布修改源码。
- **分发软件副本**：向学生、客户或其他接收者提供原版或修改版时，请保留适用的版权和许可声明，并附 GPLv3 全文。分发修改版还须注明修改及日期，并依 GPLv3 授权受该许可覆盖的修改作品。
- **分发 APK 或 EXE**：按 GPLv3 第 6 条向接收者提供该二进制版本的完整相应源码（包括所需的构建脚本）。通过网页提供下载时，可在二进制下载旁提供同一版本的相应源码下载入口，供接收者无需另付费用获取。

第三方照片、引用的数据及资料按各自来源的条款使用。教学改编和再分发时，请一并保留[第三方来源与署名](THIRD_PARTY.md)。
