"use strict";

const fickCases = {
  couple: {
    condition: "全空间 · 左侧初始浓度 0.85，右侧 0.15。接合面位于 x = 0。",
    domain: span => [-span, span],
    concentration: (x, dt) => 0.5 - 0.35 * diffusionErf(x / (2 * Math.sqrt(dt))),
    summary: () => "接合面 c = 0.500，两侧过渡区随时间展宽。",
  },
  carburize: {
    condition: "半无限 · 表面恒为 0.90，心部初值 0.15。",
    domain: span => [0, span],
    concentration: (x, dt) => 0.15 + 0.75 * diffusionErfc(x / (2 * Math.sqrt(dt))),
    summary: dt => "表面 c = 0.900。η = 1 的深度为 " + (2 * Math.sqrt(dt)).toFixed(3) + " mm。",
  },
  gaussian: {
    condition: "全空间 · x = 0 瞬时薄层源。纵轴为归一化浓度增量，曲线面积固定。",
    domain: span => [-span, span],
    concentration: (x, dt) => Math.exp(-(x ** 2) / (4 * dt)) / Math.sqrt(4 * Math.PI * dt),
    summary: dt => "峰值 " + (1 / Math.sqrt(4 * Math.PI * dt)).toPrecision(4) + " · 标准差 " +
      Math.sqrt(2 * dt).toFixed(3) + " mm · 归一化总剂量为 1。",
  },
  sine: {
    condition: "有限平板 · 长度 4 mm，两端恒为 0.50，初始正弦振幅 0.4。",
    domain: () => [0, 4],
    concentration: (x, dt, n) => {
      const k = n * Math.PI / 4;
      return 0.5 + 0.4 * Math.sin(k * x) * Math.exp(-(k ** 2) * dt);
    },
    summary: (dt, n) => "n = " + n + " · 剩余振幅为初始的 " +
      (100 * Math.exp(-((n * Math.PI / 4) ** 2) * dt)).toPrecision(4) + "%。",
  },
};

const fickCanvas = document.getElementById("fick-plot");
const fickSelector = document.getElementById("fick-case");
const fickD = document.getElementById("fick-d");
const fickTime = document.getElementById("fick-time");
const fickMode = document.getElementById("fick-mode");

function fickRender() {
  const valid = fickD.validity.valid;
  document.getElementById("fick-error").hidden = valid;
  document.getElementById("fick-mode-label").hidden = fickSelector.value !== "sine";
  fickCanvas.hidden = !valid;
  const readout = document.getElementById("fick-readout");
  readout.hidden = !valid;
  const t = fickTime.valueAsNumber;
  document.getElementById("fick-time-value").textContent = t + " h";
  const model = fickCases[fickSelector.value];
  document.getElementById("fick-condition").textContent = model.condition;
  const plot = diffOpenPlot(fickCanvas);
  if (!valid || !plot) return;
  const {ctx, width, height} = plot;
  const D = fickD.valueAsNumber;
  const n = Number(fickMode.value);
  const ref = Math.abs(t - 1) > 1e-12 ? 1 : 0.25;
  const [min, max] = model.domain(6 * Math.sqrt(D * Math.max(t, ref)));
  const series = [ref, t].map(hours => Array.from({length: 161}, (_, i) => {
    const x = min + (max - min) * i / 160;
    return [x, model.concentration(x, hours * D, n)];
  }));
  const upper = Math.max(1, ...series.flat().map(point => 1.08 * point[1]));
  const left = 46, right = width - 20, top = 39, bottom = height - 33;
  for (const step of [0, 0.25, 0.5, 0.75, 1]) {
    const y = bottom - (bottom - top) * step;
    diffLine(ctx, "#e1eae6", [[left, y], [right, y]]);
    diffText(ctx, Number((upper * step).toPrecision(3)).toString(), left - 5, y + 4, "#4d625f", "right");
    const tick = min + step * (max - min);
    diffText(ctx, Number(tick.toPrecision(3)).toString(), left + step * (right - left), bottom + 15, "#4d625f", "center");
  }
  diffText(ctx, "归一化浓度", left, 18);
  diffText(ctx, "x / mm", right, height - 4, "#4d625f", "right");
  diffLine(ctx, "#738781", [[left, top], [left, bottom], [right, bottom]]);
  const colors = ["#526d81", "#16766a"];
  series.forEach((points, i) => {
    ctx.lineWidth = i ? 2.5 : 1.6;
    diffLine(ctx, colors[i], points.map(([x, value]) => [
      left + (x - min) / (max - min) * (right - left),
      bottom - value / upper * (bottom - top),
    ]), i ? [] : [5, 4]);
  });
  readout.textContent = "虚线 " + ref + " h · 实线 " + t + " h。 " + model.summary(D * t, n);
  fickCanvas.setAttribute("aria-label", fickSelector.selectedOptions[0].textContent + "，两条时间曲线。");
}

[fickSelector, fickMode].forEach(field => field.addEventListener("change", fickRender));
[fickD, fickTime].forEach(field => field.addEventListener("input", fickRender));
new ResizeObserver(fickRender).observe(fickCanvas);
fickRender();
