"use strict";

const xrdSamples = {
  fcc: {a: 0.3615, indices: [[1,1,1],[2,0,0],[2,2,0],[3,1,1],[2,2,2]], intensity: [100,43,28,31,14]},
  bcc: {a: 0.28665, indices: [[1,1,0],[2,0,0],[2,1,1],[2,2,0],[3,1,0]], intensity: [100,23,38,16,22]},
};
const xrdWavelength = 0.15406;
const xrdOffsets = [0.025,-0.020,0.034,-0.027,0.015];

function xrdPeaks(sample) {
  return sample.indices.map((hkl, i) => {
    const n = hkl.reduce((total, index) => total + index ** 2, 0);
    const exact = 360 / Math.PI * Math.asin(xrdWavelength * Math.sqrt(n) / (2 * sample.a));
    const angle = exact + xrdOffsets[i];
    const d = xrdWavelength / (2 * Math.sin(angle * Math.PI / 360));
    return {hkl, n, angle, d, a: d * Math.sqrt(n), intensity: sample.intensity[i]};
  });
}

practiceLabs.xrd = {
  title: "XRD 谱图判读",
  parent: "testing",
  markup: `
  <section class="practice-card" aria-labelledby="xrd-head">
    <h2 id="xrd-head">从峰位反算晶格常数</h2>
    <p class="practice-note">教学谱采用单原子基元立方晶体，Cu Kα₁，λ = 0.15406 nm。峰位加入少量读数偏差，峰强用于读图练习。</p>
    <div class="practice-controls">
      <label>样品<select id="xrd-sample"><option value="fcc">FCC · 面心立方</option><option value="bcc">BCC · 体心立方</option></select></label>
      <label>选峰<select id="xrd-peak"></select></label>
    </div>
    <canvas class="practice-chart practice-pick" id="xrd-chart" role="img" aria-label="粉末衍射强度和二倍衍射角，点选峰位"></canvas>
    <p class="practice-status" id="xrd-readout" role="status"></p>
    <form id="xrd-form" class="practice-controls">
      <label>给这一个峰标指数<input id="xrd-hkl" type="text" maxlength="22" autocomplete="off" placeholder="例如 2 2 0"></label>
      <button>核对指数</button>
    </form>
    <p id="xrd-feedback" class="practice-status" role="status"></p>
    <details class="practice-details">
      <summary>逐峰答案、消光条件与晶格常数</summary>
      <p>用 θ = (2θ)/2 代入 d = λ/(2 sin θ)。立方晶体 a = d√(h² + k² + l²)。FCC 允许 h、k、l 全奇或全偶。BCC 允许 h + k + l 为偶数。表中同一峰的一组等价晶面用 {hkl} 表示。</p>
      <div class="practice-table-wrap"><table class="practice-table">
        <thead><tr><th>峰</th><th>2θ / °</th><th>d / nm</th><th>{hkl}</th><th>a / nm</th></tr></thead><tbody id="xrd-table"></tbody>
      </table></div>
      <p id="xrd-mean"></p>
      <p><a href="https://dictionary.iucr.org/Reflection_conditions" target="_blank" rel="noopener noreferrer">IUCr · 反射条件</a></p>
    </details>
    <p class="practice-note"><a href="index.html#reciprocal" target="_top">看倒易点阵与 Ewald 球 ↗</a></p>
  </section>`,
  mount() {
    const canvas = pId("xrd-chart"), sample = pId("xrd-sample"), select = pId("xrd-peak");
    let peaks;
    let axes;
    const intensity = angle => 4 + 0.014 * (angle - 25) + 0.65 * Math.sin(angle * 1.91) +
      peaks.reduce((total, peak) => total + peak.intensity * Math.exp(-(((angle - peak.angle) / 0.31) ** 2)), 0);

    function draw() {
      axes = pPlot(canvas, {xMin: 30, xMax: 123, yMin: 0, yMax: 112, xLabel: "2θ / °", yLabel: "相对强度", xTicks: [30,50,70,90,110]});
      if (!axes) return;
      axes.line(practiceColors.green, pSeries(30, 123, intensity, 1400), 1.8);
      const peak = peaks[Number(select.value)];
      axes.line(practiceColors.orange, [[peak.angle, 0], [peak.angle, intensity(peak.angle)]], 1.2, [4,3]);
      axes.dot(peak.angle, intensity(peak.angle), practiceColors.orange);
    }
    function selectPeak() {
      const i = Number(select.value);
      const {angle, d} = peaks[i];
      pWrite("xrd-readout", `峰 ${i + 1} · 2θ = ${angle.toFixed(3)}° · θ = ${(angle/2).toFixed(3)}° · d = ${d.toFixed(5)} nm`);
      pId("xrd-hkl").value = "";
      pWrite("xrd-feedback", "");
      draw();
    }
    function setSample(startPeak=0) {
      peaks = xrdPeaks(xrdSamples[sample.value]);
      select.innerHTML = peaks.map((_, i) => `<option value="${i}">峰 ${i + 1}</option>`).join("");
      if(Number.isInteger(startPeak)&&startPeak>=0&&startPeak<peaks.length)select.value=startPeak;
      pId("xrd-table").innerHTML = peaks.map((peak, i) => `<tr><td>${i + 1}</td><td>${peak.angle.toFixed(3)}</td>
        <td>${peak.d.toFixed(5)}</td><td>{${peak.hkl.join("")}}</td><td>${peak.a.toFixed(5)}</td></tr>`).join("");
      const mean = peaks.reduce((sum, peak) => sum + peak.a, 0) / peaks.length;
      const maxError = Math.max(...peaks.map(peak => Math.abs(peak.a - mean)));
      pWrite("xrd-mean", `各峰 a 的平均值为 ${mean.toFixed(5)} nm，单峰与平均值的最大偏差为 ${maxError.toFixed(5)} nm。`);
      selectPeak();
    }
    pId("xrd-form").addEventListener("submit", event => {
      event.preventDefault();
      const raw = pId("xrd-hkl").value.trim().replace(/[()[\]{}]/g,"").replace(/−/g,"-");
      const tokens = /^\d{3}$/.test(raw) ? raw.split("") : raw.split(/[\s,，]+/);
      if (tokens.length !== 3 || tokens.some(token => !/^-?\d+$/.test(token))) {
        pWrite("xrd-feedback","请输入三个整数，例如 2 2 0。");
        return;
      }
      const input = tokens.map(token => Math.abs(Number(token))).sort((a,b) => b-a);
      const peak = peaks[Number(select.value)];
      pWrite("xrd-feedback", input.every((value,i) => value === peak.hkl[i])
        ? `正确。该峰给出 a = ${peak.d.toFixed(5)} × √${peak.n} ≈ ${peak.a.toFixed(5)} nm。`
        : "再检查消光条件，并按 h² + k² + l² 由小到大排序。");
    });
    canvas.addEventListener("click", event => {
      const hit = pPointer(event, canvas, axes);
      if (!hit?.inside) return;
      const nearest = peaks.reduce((best, peak, i) => Math.abs(peak.angle-hit.x) < Math.abs(peaks[best].angle-hit.x) ? i : best, 0);
      select.value = nearest;
      selectPeak();
    });
    select.addEventListener("change", selectPeak);
    sample.addEventListener("change", () => setSample(0));
    const requested=new URLSearchParams(location.search), source=requested.get("sample");
    if(Object.hasOwn(xrdSamples,source))sample.value=source;
    setSample(Number(requested.get("peak")));
    pWatch(draw, canvas);
  },
};

const tensileCurves = {
  ductile: [[0,0],[0.125,250],[0.25,275],[0.4,290],[1.5,320],[6,425],[12,495],[18,535],[25,470],[30,400]],
  brittle: [[0,0],[0.05,100],[0.1,200],[0.15,300],[0.19,380],[0.205,410]],
};
const tensileLabels = {yield: "0.2% 规定塑性延伸强度", maximum: "抗拉强度", neck: "颈缩起点", fracture: "断裂点"};
const tensileElasticSlope = 2000;

function tensileEvents(points) {
  const offset = strain => tensileElasticSlope * (strain - 0.2);
  let yieldPoint = null;
  for (let i = 1; i < points.length; i++) {
    const [x0,y0] = points[i-1], [x1,y1] = points[i];
    const v0 = y0 - offset(x0), v1 = y1 - offset(x1);
    if (v0 > 0 && v1 <= 0) {
      const f = v0 / (v0 - v1);
      yieldPoint = [x0 + f * (x1-x0), y0 + f * (y1-y0)];
      break;
    }
  }
  const maximum = points.reduce((best, point) => point[1] > best[1] ? point : best);
  const fracture = points.at(-1);
  return {yield: yieldPoint, maximum, neck: maximum !== fracture ? maximum : null, fracture};
}

function tensileAt(curve, strain) {
  const i = curve.findIndex(([x]) => x >= strain);
  if (i <= 0) return i === 0 ? 0 : curve.at(-1)[1];
  const [x0,y0] = curve[i-1], [x1,y1] = curve[i];
  return y0 + (y1-y0) * (strain-x0)/(x1-x0);
}

practiceLabs.tensile = {
  title: "拉伸曲线与断口判读",
  parent: "testing",
  markup: `
  <section class="practice-card" aria-labelledby="tensile-head">
    <h2 id="tensile-head">工程应力–应变曲线</h2>
    <p class="practice-note">曲线是教学示例。选一个待判读特征，再点曲线或拖动应变探针。屈服练习会放大弹塑性转折附近。</p>
    <div class="practice-controls">
      <label>曲线<select id="tensile-case"><option value="ductile">有明显塑性和颈缩</option><option value="brittle">近似弹性后断裂</option></select></label>
      <label>待判读特征<select id="tensile-feature"><option value="yield">0.2% 规定塑性延伸强度</option><option value="maximum">抗拉强度</option><option value="neck">颈缩起点</option><option value="fracture">断裂点</option></select></label>
    </div>
    <canvas class="practice-chart practice-pick" id="tensile-chart" role="img" aria-label="工程应力应变曲线"></canvas>
    <label class="practice-note" for="tensile-probe">应变探针<input id="tensile-probe" type="range" min="0" step="any"></label>
    <p class="practice-status" id="tensile-readout" role="status"></p>
    <div class="practice-actions"><button type="button" id="tensile-check">核对探针</button><button type="button" id="tensile-reveal" aria-pressed="false">显示解析</button></div>
    <p class="practice-status" id="tensile-feedback" role="status"></p>
    <details class="practice-details"><summary>判据</summary>
      <p>工程应力以原始截面积计算。0.2% 规定塑性延伸强度由与弹性段平行、偏移 0.2% 的直线与曲线交点确定。均匀延伸后出现颈缩的试样，可用工程应力峰值定位颈缩的开始。断裂点是曲线终点。</p>
      <p><a href="https://ocw.mit.edu/courses/3-11-mechanics-of-materials-fall-1999/d4ea545640f151bb66e6d8bc0ba55ed4_MIT3_11F99_ss.pdf" target="_blank" rel="noopener noreferrer">MIT · 应力–应变曲线</a></p>
    </details>
  </section>
  <section class="practice-card" aria-labelledby="fracture-head">
    <h2 id="fracture-head">对照两种断口形貌</h2>
    <p class="practice-note">两张照片来自不同样品，用于比较断裂机制。上方的教学曲线独立构造。</p>
    <div class="practice-grid">
      <figure><img class="practice-image" src="fracture-dimples.png" alt="铝合金韧性断口扫描电镜图，表面有许多凹坑状韧窝" width="1018" height="858">
        <figcaption><strong>韧窝 · 微孔聚合</strong>。观察凹陷、撕裂棱和韧窝起伏。微孔形核、长大并连接，对应明显的局部塑性变形。</figcaption>
        <p class="practice-license"><a href="https://commons.wikimedia.org/wiki/File:Ductile_Fracture_Surface_6061-T6_Al_SEM.png" target="_blank" rel="noopener noreferrer">Bob Clemintime，6061-T6 铝合金 SEM</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></p>
      </figure>
      <figure><img class="practice-image" src="fracture-cleavage.jpg" alt="脆性解理断口扫描电镜图，有多个台阶相连的解理面" width="1024" height="888">
        <figcaption><strong>解理 · 晶面分离</strong>。观察较平的解理小面和台阶。局部台阶汇合可形成河流状花样，结合多个视场辅助判读。</figcaption>
        <p class="practice-license"><a href="https://commons.wikimedia.org/wiki/File:Spr%C3%B6dbruch.jpg" target="_blank" rel="noopener noreferrer">Eisenbeisser，解理断口 SEM</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></p>
      </figure>
    </div>
  </section>`,
  mount() {
    const canvas = pId("tensile-chart"), type = pId("tensile-case"), feature = pId("tensile-feature");
    const probe = pId("tensile-probe"), reveal = pId("tensile-reveal");
    let axes, curve, events, shown = false;
    function draw() {
      const local = feature.value === "yield" && type.value === "ductile";
      const xMax = local ? 0.7 : curve.at(-1)[0];
      const yMax = local ? 400 : type.value === "ductile" ? 600 : 450;
      axes = pPlot(canvas, {xMin: 0, xMax, yMin: 0, yMax, xLabel: "工程应变 / %", yLabel: "工程应力 / MPa"});
      if (!axes) return;
      axes.line(practiceColors.green, curve, 2.4);
      if (shown && local) axes.line(practiceColors.purple, [[0.2,0],[0.2+yMax/tensileElasticSlope,yMax]], 1.4, [5,4]);
      const at = probe.valueAsNumber;
      const stress = tensileAt(curve, at);
      axes.line(practiceColors.blue, [[at,0],[at,stress]], 1, [4,4]);
      axes.dot(at, stress, practiceColors.blue);
      const target = events[feature.value];
      if (target && shown) axes.dot(...target, practiceColors.orange, 5);
    }
    function read() {
      const at = probe.valueAsNumber;
      pWrite("tensile-readout", `探针 ε = ${pNumber(at)}%，σ = ${pNumber(tensileAt(curve,at))} MPa`);
      draw();
    }
    function answer() {
      const target = events[feature.value];
      return target ? `${tensileLabels[feature.value]} · ε = ${pNumber(target[0])}%，σ = ${pNumber(target[1])} MPa`
        : feature.value === "yield" ? "试样在 0.2% 偏移线与曲线相交前已断裂。"
        : "该曲线在达到抗拉强度时断裂，示例中没有可分辨的颈缩阶段。";
    }
    function reset() {
      curve = tensileCurves[type.value];
      events = tensileEvents(curve);
      probe.max = feature.value === "yield" && type.value === "ductile" ? 0.7 : curve.at(-1)[0];
      probe.value = 0;
      shown = false;
      reveal.setAttribute("aria-pressed","false");
      reveal.textContent = "显示解析";
      pWrite("tensile-feedback","");
      read();
    }
    pId("tensile-check").addEventListener("click", () => {
      const target = events[feature.value];
      const correct = target && Math.abs(target[0] - probe.valueAsNumber) <= Number(probe.max) * 0.037;
      pWrite("tensile-feedback", target ? correct ? "位置接近。" + answer() : "再试一次，或展开解析核对。" : answer());
    });
    reveal.addEventListener("click", () => {
      shown = !shown;
      reveal.setAttribute("aria-pressed",String(shown));
      reveal.textContent = shown ? "收起解析" : "显示解析";
      pWrite("tensile-feedback", shown ? answer() : "");
      draw();
    });
    type.addEventListener("change", reset);
    feature.addEventListener("change", reset);
    probe.addEventListener("input", read);
    canvas.addEventListener("click", event => {
      const hit = pPointer(event,canvas,axes);
      if (hit?.inside) { probe.value = hit.x; read(); }
    });
    reset();
    pWatch(draw,canvas);
  },
};
