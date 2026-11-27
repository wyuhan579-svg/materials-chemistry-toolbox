"use strict";

const diffForm = document.getElementById("diff-controls");
const diffCanvas = document.getElementById("diff-plot");
const diffTemperature = document.getElementById("diff-temperature");
const diffDepth = document.getElementById("diff-depth");
const diffZoom = document.getElementById("diff-zoom");
const diffPresets = {
  moving: {temperature: 825, hours: 4, surface: 0.9, core: 0.006, target: 0.2},
  single: {temperature: 950, hours: 4, surface: 1.1, core: 0.2, target: 0.4},
};
const diffColors = {alpha: "#b17b3e", gamma: "#117568", alphaGamma: "#829375", carbide: "#9d618a"};
const diffFills = {alpha: "#f6e9cc", gamma: "#d5ece5", alphaGamma: "#e6ecd7", carbide: "#f1e3ec"};
const diffAccent = "#a94728";
const diffProbeColor = "#225585";
const diffTargetColor = "#9866a0";
let diffState;
let diffProbe = 0;
let diffOnBoundary = false;
let diffZoomed = true;

const diffCarbonText = value => value.toFixed(4) + " wt% C";
const diffDepthText = value => (value > 0 && value < 0.001 ? value.toExponential(2) : value.toFixed(3)) + " mm";
const diffWrite = (id, value) => { document.getElementById(id).textContent = value; };

function diffLayout() {
  const width = diffCanvas.clientWidth;
  const height = diffCanvas.clientHeight;
  const left = 46;
  const sideWidth = Math.min(194, Math.max(69, width * 0.24));
  const side = width - sideWidth - 9;
  const end = side - 14;
  const top = 36;
  const phaseBottom = Math.round(height * 0.445);
  const profileTop = phaseBottom + 72;
  const bottom = height - 28;
  return {
    width, height, left, side, end, top, phaseBottom, profileTop, bottom, sideWidth,
    carbon: C => left + C / carbonDiffusion.limits.maxCarbon * (end - left),
    temperature: T => phaseBottom - (T - 727) / (carbonDiffusion.limits.maxTemperature - 727) * (phaseBottom - top),
    depth: (x, max) => profileTop + x / max * (bottom - profileTop),
  };
}

function diffDrawPhase(ctx, layout, state) {
  const {left, end, side, sideWidth, top, phaseBottom, carbon, temperature} = layout;
  const xy = ([C, T]) => [carbon(C), temperature(T)];
  const {alphaGamma, a3, acm, gammaMax} = feCarbonEquilibrium;
  const rightLimit = feCarbonEquilibrium.solidSlice(1100).carbide;
  const phaseRegion = (phase, points) => {
    ctx.fillStyle = diffFills[phase];
    ctx.beginPath();
    points.forEach((point, i) => i ? ctx.lineTo(...xy(point)) : ctx.moveTo(...xy(point)));
    ctx.closePath();
    ctx.fill();
  };
  phaseRegion("alpha", [[0, 727], ...alphaGamma.slice().reverse()]);
  phaseRegion("alphaGamma", [...alphaGamma, a3[1]]);
  phaseRegion("gamma", [...a3, [rightLimit, 1100], [0, 1100]]);
  phaseRegion("carbide", [acm[0], [rightLimit, 1100], [gammaMax, 1100], [gammaMax, 727]]);
  ctx.lineWidth = 1;
  for (const t of [727, 800, 900, 1000, 1100]) {
    const y = temperature(t);
    diffLine(ctx, "#dce7e3", [[left, y], [end, y]]);
    diffText(ctx, String(t), left - 5, y + 3, "#4d625f", "right");
  }
  ctx.lineWidth = 1.5;
  diffLine(ctx, diffColors.alpha, alphaGamma.map(xy));
  diffLine(ctx, diffColors.gamma, a3.map(xy));
  diffLine(ctx, diffColors.carbide, [acm[0], [rightLimit, 1100]].map(xy));
  ctx.lineWidth = 1;
  diffLine(ctx, "#7a8a84", [[left, top], [left, phaseBottom], [end, phaseBottom]]);
  diffText(ctx, "Fe–Fe₃C 相图截取", left, 17);
  diffText(ctx, "℃", left - 11, 28, "#4d625f", "right");
  diffText(ctx, "α + γ", carbon(0.22), temperature(760), "#3e5448");
  diffText(ctx, "γ", carbon(0.82), temperature(1027), diffColors.gamma);
  diffText(ctx, "γ + Fe₃C", carbon(1.69), temperature(860), diffColors.carbide, "center");
  const y = temperature(state.temperature);
  ctx.lineWidth = 1.5;
  diffLine(ctx, diffAccent, [[left, y], [end, y]]);
  const active = state.model.slice;
  if (state.temperature < 912) {
    ctx.lineWidth = 3.5;
    diffLine(ctx, diffAccent, [[carbon(active.alpha), y], [carbon(active.gamma), y]]);
    diffDot(ctx, carbon(active.alpha), y, diffColors.alpha);
    diffDot(ctx, carbon(active.gamma), y, diffColors.gamma);
  }
  diffDot(ctx, carbon(active.carbide), y, diffColors.carbide);
  if (state.model.sample && !diffOnBoundary) diffDot(ctx, carbon(state.model.sample(diffProbe)), y, diffProbeColor, 3.5);
  ctx.lineWidth = 1;
  diffText(ctx, state.temperature + " ℃", end - 3, y + (y < top + 21 ? 15 : -6), diffAccent, "right");
  const legend = [["γ 奥氏体", diffColors.gamma], ["α 铁素体", diffColors.alpha],
    ["探针", diffProbeColor], ["目标", diffTargetColor]];
  legend.forEach(([label, color], index) => {
    const lx = side + (sideWidth > 110 ? 13 : 1);
    const ly = top + 20 + index * 21;
    diffDot(ctx, lx + 4, ly - 4, color, 3);
    diffText(ctx, label, lx + 13, ly);
  });
}

function diffSketchBand(ctx, layout, from, to, phase) {
  const {side, sideWidth} = layout;
  const height = to - from;
  if (height < 0.1) return;
  ctx.fillStyle = diffFills[phase];
  ctx.fillRect(side, from, sideWidth, height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(side, from, sideWidth, height);
  ctx.clip();
  ctx.lineWidth = 1;
  for (let offset = -Math.ceil(height); offset < sideWidth; offset += 10) {
    diffLine(ctx, phase === "alpha" ? "#e5c994" : "#afd5c8", [[side + offset, from], [side + offset + height, to]]);
  }
  ctx.restore();
  if (height >= 22) {
    const mid = from + height / 2;
    ctx.fillStyle = diffFills[phase];
    ctx.fillRect(side + sideWidth / 2 - 26, mid - 9, 52, 18);
    diffText(ctx, carbonDiffusion.phases[phase].split(" ")[0], side + sideWidth / 2, mid + 4, diffColors[phase], "center");
  }
}

function diffDrawProfile(ctx, layout, state) {
  const {left, end, side, sideWidth, profileTop, bottom, carbon, depth, temperature} = layout;
  const {model, response} = state;
  diffText(ctx, "深度－碳含量曲线", left, profileTop - 39);
  diffText(ctx, "相剖面", side + sideWidth / 2, profileTop - 19, "#334a48", "center");
  diffText(ctx, "mm ↓", left - 4, profileTop - 20, "#4d625f", "right");
  const ticks = [0, 0.5, 1, 1.5, 2.11];
  for (const value of ticks) {
    const x = carbon(value);
    diffLine(ctx, "#e1eae6", [[x, profileTop], [x, bottom]]);
    diffText(ctx, String(value), x, profileTop - 7, "#4d625f", "center");
  }
  diffText(ctx, "wt% C", end, bottom + 15, "#4d625f", "right");
  diffLine(ctx, "#7a8a84", [[left, bottom], [left, profileTop], [end, profileTop]]);
  if (!model.sample) {
    diffText(ctx, "修改成分后显示曲线", (left + end) / 2, (profileTop + bottom) / 2, "#6d807a", "center");
    return;
  }
  const max = Number(diffDepth.max);
  const yOf = x => depth(x, max);
  const onInterface = model.boundary !== undefined;
  for (const step of [0, 0.25, 0.5, 0.75, 1]) {
    const y = yOf(step * max);
    const tick = step * max;
    const label = max < 0.01 && tick ? tick.toExponential(1) : String(Number(tick.toPrecision(3)));
    diffLine(ctx, "#e1eae6", [[left, y], [end, y]]);
    diffText(ctx, label, left - 5, y + 4, "#4d625f", "right");
  }
  const boundaryY = onInterface ? yOf(model.boundary) : bottom;
  diffSketchBand(ctx, layout, profileTop, boundaryY, model.left);
  if (onInterface) diffSketchBand(ctx, layout, boundaryY, bottom, model.right);
  ctx.strokeStyle = "#9aa9a2";
  ctx.strokeRect(side, profileTop, sideWidth, bottom - profileTop);

  const plotBranch = (phase, from, to, at) => {
    const points = Array.from({length: 101}, (_, i) => {
      const x = from + (to - from) * i / 100;
      return [carbon(at(x)), yOf(x)];
    });
    ctx.lineWidth = 2.4;
    diffLine(ctx, diffColors[phase], points);
    ctx.lineWidth = 1;
  };
  if (onInterface) {
    plotBranch(model.left, 0, model.boundary, model.leftAt);
    plotBranch(model.right, model.boundary, max, model.rightAt);
    const y = temperature(state.temperature);
    const cx = carbon(model.slice.gamma), ax = carbon(model.slice.alpha);
    diffLine(ctx, diffColors.gamma, [[cx, y + 4], [cx, boundaryY]], [4, 4]);
    diffLine(ctx, diffColors.alpha, [[ax, y + 4], [ax, boundaryY]], [4, 4]);
    ctx.lineWidth = 2;
    diffLine(ctx, diffAccent, [[ax, boundaryY], [cx, boundaryY]], [4, 3]);
    ctx.lineWidth = 1;
    diffLine(ctx, diffAccent, [[side - 4, boundaryY], [side + sideWidth, boundaryY]]);
    diffDot(ctx, cx, boundaryY, diffColors.gamma, 3);
    diffDot(ctx, ax, boundaryY, diffColors.alpha, 3);
  } else {
    plotBranch(model.left, 0, max, model.sample);
    const surfaceX = carbon(state.surface);
    diffLine(ctx, diffColors[model.left], [[surfaceX, temperature(state.temperature)], [surfaceX, profileTop]], [4, 4]);
  }
  if (response.depth !== undefined && response.depth <= max) {
    const x = carbon(state.target);
    const y = yOf(response.depth);
    diffLine(ctx, diffTargetColor, [[x, profileTop], [x, y]], [2, 3]);
    if (response.label === "相界跃变跨过目标") {
      ctx.strokeStyle = diffTargetColor;
      ctx.strokeRect(x - 3, y - 3, 6, 6);
    } else {
      diffDot(ctx, x, y, diffTargetColor, 3);
    }
  }
  const y = yOf(diffProbe);
  const probeStart = diffOnBoundary ? carbon(model.slice.gamma) + 4 : left;
  diffLine(ctx, diffProbeColor, [[probeStart, y], [end, y]], [4, 4]);
  diffLine(ctx, diffProbeColor, [[side, y], [side + sideWidth, y]], [4, 4]);
  if (!diffOnBoundary) diffDot(ctx, carbon(model.sample(diffProbe)), y, diffProbeColor, 4);
}

function diffRender() {
  const plot = diffOpenPlot(diffCanvas);
  if (!plot) return;
  const layout = diffLayout();
  const {ctx} = plot;
  diffDrawPhase(ctx, layout, diffState);
  diffDrawProfile(ctx, layout, diffState);
}

function diffReadProbe() {
  const {model} = diffState;
  if (!model.sample) {
    diffWrite("diff-probe", "—");
    diffWrite("diff-depth-value", "—");
    return;
  }
  const atBoundary = model.boundary !== undefined && Math.abs(diffProbe - model.boundary) < 1e-9;
  diffOnBoundary = atBoundary;
  const label = atBoundary
    ? "γ 侧 " + diffCarbonText(model.slice.gamma) + " → α 侧 " + diffCarbonText(model.slice.alpha)
    : diffCarbonText(model.sample(diffProbe)) + " · " +
      carbonDiffusion.phases[model.boundary !== undefined && diffProbe > model.boundary ? model.right : model.left];
  diffWrite("diff-depth-value", diffDepthText(diffProbe));
  diffWrite("diff-probe", diffDepthText(diffProbe) + " · " + label);
  diffDepth.setAttribute("aria-valuetext", diffDepthText(diffProbe));
}

function diffSelectTemperature(value) {
  diffForm.elements.temperature.value = value;
  diffUpdate();
}

function diffUpdate(selectBoundary = false) {
  const controls = [...diffForm.querySelectorAll("input[type=number]")];
  const invalid = controls.find(input => !input.validity.valid);
  const error = document.getElementById("diff-error");
  controls.forEach(input => {
    if (input === invalid) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  });
  if (invalid) {
    error.textContent = "请填写有效数值。温度 735–1100 ℃，保温 0.01–200 h，碳含量 0–2.11 wt%。";
    error.hidden = false;
    diffDepth.disabled = true;
    diffZoom.hidden = true;
    document.getElementById("diff-readout").hidden = true;
    diffCanvas.hidden = true;
    return;
  }
  const params = Object.fromEntries(controls.map(input => [input.name, input.valueAsNumber]));
  diffTemperature.value = params.temperature;
  const model = carbonDiffusion.solve(params);
  const response = carbonDiffusion.targetDepth(model, params.target, params.surface, params.core);
  diffState = {...params, model, response};
  document.querySelectorAll("[data-example]").forEach(button => {
    const preset = diffPresets[button.dataset.example];
    button.setAttribute("aria-pressed", String(Object.keys(preset).every(name => params[name] === preset[name])));
  });
  diffCanvas.hidden = false;
  document.getElementById("diff-readout").hidden = false;
  error.hidden = !model.error;
  error.textContent = model.error ? "表面在 " + carbonDiffusion.phases[model.left] + " 区，心部在 " +
    carbonDiffusion.phases[model.right] + " 区。" + model.error : "";
  diffDepth.disabled = !model.sample;
  diffZoom.hidden = model.boundary === undefined;
  diffZoom.textContent = diffZoomed ? "显示全深度" : "放大相界";
  if (model.sample) {
    const fullDepth = Math.max(model.maxDepth, (response.depth ?? 0) * 1.03);
    const max = diffZoomed && model.boundary !== undefined ? Math.min(fullDepth, 4 * model.boundary) : fullDepth;
    diffDepth.max = max;
    diffProbe = selectBoundary || diffOnBoundary ? model.boundary ?? (selectBoundary ? 0 : diffProbe) : diffProbe;
    diffProbe = Math.min(diffProbe, max);
    diffDepth.value = diffProbe;
  }
  const slice = model.slice;
  const ends = params.temperature < 912 ? "Cα " + diffCarbonText(slice.alpha) + " · Cγ " + diffCarbonText(slice.gamma) : "α/γ 系线已闭合";
  diffWrite("diff-slice", params.temperature + " ℃ · " + ends + " · Acm " + diffCarbonText(slice.carbide));
  diffWrite("diff-boundary", !model.sample ? "—" : model.boundary === undefined
    ? carbonDiffusion.phases[model.left] + " 单相 · 无移动相界"
    : "γ → α · 相界 " + diffDepthText(model.boundary) + " · ΔC " + diffCarbonText(slice.gamma - slice.alpha));
  const beyondPlot = response.depth !== undefined && response.depth > Number(diffDepth.max);
  diffWrite("diff-target", (response.depth === undefined ? "" : diffDepthText(response.depth) + " · ") +
    response.label + (beyondPlot ? " · 在当前显示范围外" : ""));
  diffWrite("diff-diffusivity", !model.sample ? "" : "D" + carbonDiffusion.phases[model.left][0] + " = " +
    model.leftD.toExponential(3) + " m²/s" + (model.boundary === undefined ? "" : "　Dα = " + model.rightD.toExponential(3) + " m²/s"));
  diffCanvas.setAttribute("aria-label", "铁碳相图、深度成分曲线和相剖面。" + document.getElementById("diff-slice").textContent);
  diffReadProbe();
  diffRender();
}

function diffApplyPreset(name) {
  diffZoomed = true;
  Object.entries(diffPresets[name]).forEach(([field, value]) => { diffForm.elements[field].value = value; });
  diffUpdate(true);
}

diffForm.addEventListener("submit", event => event.preventDefault());
diffForm.querySelector(".diff-fields").addEventListener("input", () => diffUpdate());
diffTemperature.addEventListener("input", () => diffSelectTemperature(diffTemperature.value));
diffZoom.addEventListener("click", () => {
  diffZoomed = !diffZoomed;
  diffUpdate();
});
diffDepth.addEventListener("input", () => {
  diffProbe = diffDepth.valueAsNumber;
  diffReadProbe();
  diffRender();
});
diffCanvas.addEventListener("click", event => {
  const layout = diffLayout();
  const bounds = diffCanvas.getBoundingClientRect();
  const x = event.clientX - bounds.left - diffCanvas.clientLeft;
  const y = event.clientY - bounds.top - diffCanvas.clientTop;
  if (x >= layout.left && x <= layout.end && y >= layout.top && y <= layout.phaseBottom) {
    const fraction = (layout.phaseBottom - y) / (layout.phaseBottom - layout.top);
    diffSelectTemperature(Math.max(carbonDiffusion.limits.minTemperature,
      Math.round(727 + fraction * (carbonDiffusion.limits.maxTemperature - 727))));
  } else if (diffState.model.sample && x >= layout.left && y >= layout.profileTop && y <= layout.bottom) {
    const max = Number(diffDepth.max);
    const picked = (y - layout.profileTop) / (layout.bottom - layout.profileTop) * max;
    const boundary = diffState.model.boundary;
    diffProbe = boundary !== undefined && Math.abs(layout.depth(boundary, max) - y) <= 5 ? boundary : picked;
    diffDepth.value = diffProbe;
    diffReadProbe();
    diffRender();
  }
});
document.querySelectorAll("[data-example]").forEach(button => {
  button.addEventListener("click", () => diffApplyPreset(button.dataset.example));
});
diffApplyPreset("moving");
new ResizeObserver(diffRender).observe(diffCanvas);
