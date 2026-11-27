"use strict";

const libraryTypes = [
  {name: "三相 · 两道相界", count: 3},
  {name: "四相 · 三道相界", count: 4},
  {name: "窄中间层 · 两道相界", count: 3, narrow: true},
  {name: "反向扩散 · 四相", count: 4, reverse: true},
];
const librarySymbols = ["α", "β", "γ", "δ"];
const libraryColors = ["#986026", "#347886", "#376a4f", "#855582"];
const libraryFills = ["#f6e8d2", "#d9edf1", "#dcece3", "#ede0ed"];

function libraryCase(seed) {
  const type = libraryTypes[(seed - 1) % libraryTypes.length];
  let state = Math.imul(seed, 2654435761) >>> 0;
  const draw = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const center = 810 + Math.round(draw() * 180);
  const gap = Array.from({length: type.count - 1}, (_, i) =>
    (type.narrow && i === 1 ? 0.04 + 0.035 * draw() : 0.22 + 0.21 * draw()));
  const jumps = gap.map(() => 0.09 + 0.18 * draw());
  const variation = gap.map(() => 2 * draw() - 1);
  return {seed, type, center, gap, jumps, variation, core: 4 + 8 * draw(),
    surface: 86 + 9 * draw(), tail: 0.12 + 0.36 * draw(), referenceD: 0.045 + 0.09 * draw()};
}

// Inverse construction of similarity profiles with a common D.
// Starting at the core, choose each next slope to satisfy the moving-interface balance.
function librarySlice(example, temperature, hours) {
  const theta = (temperature - example.center) / 100;
  const {type, core, surface} = example;
  const mirror = value => type.reverse ? 100 - value : value;
  const list = librarySymbols.slice(0, type.count).map((name, i) => ({name, color: libraryColors[i], fill: libraryFills[i]}));
  const phases = type.reverse ? list : [...list].reverse();
  const intervals = [];
  const interfaces = [];
  let position = 0;
  for (const [i, delta] of example.gap.entries()) {
    const variation = example.variation[i];
    position += delta * (1 + 0.22 * theta * variation);
    interfaces.push({eta: position, jump: example.jumps[i] * (1 - 0.24 * theta * variation)});
  }
  let slope = example.tail * (1 + 0.18 * theta);
  let intercept = slope;
  intervals[type.count - 1] = {intercept, slope};
  for (let i = interfaces.length - 1; i >= 0; i--) {
    const edge = interfaces[i];
    const e = diffusionErf(edge.eta);
    edge.inner = intercept - slope * e;
    edge.outer = edge.inner + edge.jump;
    slope += edge.jump * edge.eta * Math.sqrt(Math.PI) * Math.exp(edge.eta ** 2);
    intercept = edge.outer + slope * e;
    intervals[i] = {intercept, slope};
  }
  const scale = (surface - core) / intercept;
  const carbon = raw => mirror(core + scale * raw);
  const diffusivity = example.referenceD * Math.exp(-100000 / 8.314462618 *
    (1 / (temperature + 273.15) - 1 / (example.center + 273.15)));
  const length = 2 * Math.sqrt(diffusivity * hours);
  const maxEta = interfaces.at(-1).eta + 1.26;
  const layers = intervals.map(({intercept: a, slope: b}, i) => ({
    ...phases[i],
    slope: (type.reverse ? -1 : 1) * scale * b,
    from: interfaces[i - 1]?.eta ?? 0,
    to: interfaces[i]?.eta ?? maxEta,
    at: eta => carbon(a - b * diffusionErf(eta)),
  }));
  const edges = interfaces.map((edge, i) => ({
    eta: edge.eta,
    depth: edge.eta * length,
    outer: carbon(edge.outer),
    inner: carbon(edge.inner),
    before: layers[i],
    after: layers[i + 1],
  }));
  return {edges, layers, length, maxEta, max: maxEta * length, core: mirror(core), surface: mirror(surface), diffusivity};
}

const bank = document.getElementById("diff-bank");
const bankCanvas = document.getElementById("bank-plot");
const bankForm = document.getElementById("bank-form");
const bankReveal = document.getElementById("bank-reveal");
const bankProbe = document.getElementById("bank-depth");
const bankRange = document.getElementById("bank-range");
let bankExample;
let bankTemperature;
let bankDepth = 0;
let bankModel;
let bankSections;

const bankSet = (id, text) => { document.getElementById(id).textContent = text; };
const bankNumber = value => value.toFixed(2);
const bankDepthText = value => value.toFixed(3) + " mm";

function bankReadProbe() {
  const eta = bankDepth / bankModel.length;
  const edge = bankModel.edges.find(item => Math.abs(item.eta - eta) < 1e-8);
  if (edge) {
    bankSet("bank-probe", bankDepthText(bankDepth) + " · " + edge.before.name + " " + bankNumber(edge.outer) + "% B → " +
      edge.after.name + " " + bankNumber(edge.inner) + "% B");
    return;
  }
  const layer = bankModel.layers.find(item => eta <= item.to + 1e-12) ?? bankModel.layers.at(-1);
  bankSet("bank-probe", bankDepthText(bankDepth) + " · " + layer.name + " · " + bankNumber(layer.at(eta)) + " wt% B");
}

function bankLayout(width, height) {
  const left = 43, sideWidth = Math.max(54, Math.min(width * 0.2, 154));
  const side = width - sideWidth - 10, right = side - 14;
  const top = 31, upper = Math.round(height * 0.46), lower = upper + 49, bottom = height - 23;
  return {left, side, right, top, upper, lower, bottom, sideWidth,
    c: value => left + value / 100 * (right - left),
    t: value => upper - (value - bankExample.center + 100) / 200 * (upper - top),
    x: depth => lower + depth / bankModel.max * (bottom - lower),
  };
}

function bankDrawDiagram(ctx, a) {
  const edges = section => [0, ...section.edges.flatMap(edge => [edge.outer, edge.inner]).sort((u, v) => u - v), 100];
  const rows = bankSections.map(([temp, model]) => ({y: a.t(temp), borders: edges(model)}));
  const phases = [...bankModel.layers].sort((u, v) => u.at(u.from) - v.at(v.from));
  const labels = phases.flatMap((phase, i) => i === phases.length - 1 ? [phase.name] : [phase.name, phase.name + "+" + phases[i + 1].name]);
  const current = edges(bankModel);
  const pointsAt = i => rows.map(row => [a.c(row.borders[i]), row.y]);
  for (let i = 0; i < labels.length; i++) {
    const outer = pointsAt(i);
    const inner = pointsAt(i + 1).reverse();
    ctx.fillStyle = i % 2 ? "#f2f3ef" : phases[i / 2].fill;
    ctx.beginPath();
    [...outer, ...inner].forEach((point, index) => index ? ctx.lineTo(...point) : ctx.moveTo(...point));
    ctx.closePath();
    ctx.fill();
    if (i > 0) diffLine(ctx, "#647c75", outer);
    const room = a.c(current[i + 1]) - a.c(current[i]);
    if (room > (i % 2 ? 26 : 11)) {
      diffText(ctx, labels[i], a.c((current[i] + current[i + 1]) / 2),
        a.t(bankTemperature) + (a.t(bankTemperature) < a.top + 19 ? 17 : -8), "#3b544c", "center");
    }
  }
  const tempY = a.t(bankTemperature);
  diffLine(ctx, "#72837c", [[a.left, a.top], [a.left, a.upper], [a.right, a.upper]]);
  for (const t of [bankExample.center - 100, bankExample.center, bankExample.center + 100]) {
    diffText(ctx, String(t), a.left - 5, a.t(t) + 4, "#4d625f", "right");
  }
  diffText(ctx, "℃", a.left - 5, 18, "#4d625f", "right");
  diffText(ctx, "二元 A–B 相图", a.left, 18);
  diffLine(ctx, "#a94728", [[a.left, tempY], [a.right, tempY]]);
  diffText(ctx, bankTemperature + " ℃", a.side, tempY + 4, "#a94728");
  const dropXs = bankModel.edges.flatMap(edge => [a.c(edge.outer), a.c(edge.inner)]);
  for (const [label, value] of [["表面", bankModel.surface], ["心部", bankModel.core]]) {
    const drawX = a.c(value);
    diffDot(ctx, drawX, tempY, "#275a83", 3);
    ctx.save();
    if (a.right - a.left < 240) ctx.font = "11px system-ui, sans-serif";
    const tw = ctx.measureText(label).width;
    let y = tempY + (tempY > a.upper - 25 ? -9 : 15);
    let align = value < 50 ? "left" : "right";
    let lx = drawX + (value < 50 ? 4 : -4);
    const fitsAt = (cx, textAlign) => {
      const leftEdge = textAlign === "left" ? cx : textAlign === "right" ? cx - tw : cx - tw / 2;
      const rightEdge = leftEdge + tw;
      if (leftEdge < a.left + 2 || rightEdge > a.right - 2) return false;
      return y < tempY || !dropXs.some(dx => dx > leftEdge - 3 && dx < rightEdge + 3);
    };
    if (!fitsAt(lx, align)) {
      const gapLeft = Math.max(a.left, ...dropXs.filter(dx => dx < drawX - 1)) + 2;
      const gapRight = Math.min(a.right, ...dropXs.filter(dx => dx > drawX + 1)) - 2;
      if (y > tempY && gapRight - gapLeft >= tw) {
        align = "center";
        lx = Math.max(gapLeft + tw / 2, Math.min(gapRight - tw / 2, drawX));
      } else {
        y = tempY < a.top + 32 ? tempY - 9 : tempY - 22;
        align = "center";
        lx = Math.max(a.left + tw / 2 + 2, Math.min(a.right - tw / 2 - 2, drawX));
      }
    }
    diffText(ctx, label, lx, y, "#275a83", align);
    ctx.restore();
  }
  for (const value of [0, 25, 50, 75, 100]) {
    diffText(ctx, String(value), a.c(value), a.upper + 14, "#4d625f", "center");
  }
  diffText(ctx, "wt% B", a.side + 1, a.upper + 14, "#4d625f");
}

function bankDrawProfile(ctx, a) {
  diffText(ctx, "浓度剖面", a.left, a.lower - 9);
  diffText(ctx, "相序", a.side + a.sideWidth / 2, a.lower - 9, "#4d625f", "center");
  for (const C of [0, 25, 50, 75, 100]) diffLine(ctx, "#e4ebe7", [[a.c(C), a.lower], [a.c(C), a.bottom]]);
  for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
    const depth = fraction * bankModel.max;
    const y = a.x(depth);
    diffLine(ctx, "#e4ebe7", [[a.left, y], [a.right, y]]);
    diffText(ctx, Number(depth.toPrecision(3)).toString(), a.left - 5, y + 4, "#4d625f", "right");
  }
  diffText(ctx, "mm ↓", a.left - 4, a.bottom + 17, "#4d625f", "right");
  diffText(ctx, "wt% B", a.right, a.bottom + 17, "#4d625f", "right");
  for (const layer of bankModel.layers) {
    const from = a.x(layer.from * bankModel.length), to = a.x(layer.to * bankModel.length);
    ctx.fillStyle = layer.fill;
    ctx.fillRect(a.side, from, a.sideWidth, to - from);
    if (to - from >= 14) diffText(ctx, layer.name, a.side + a.sideWidth / 2, (from + to) / 2 + 4, layer.color, "center");
    ctx.lineWidth = 2.3;
    diffLine(ctx, layer.color, Array.from({length: 61}, (_, i) => {
      const eta = layer.from + (layer.to - layer.from) * i / 60;
      return [a.c(layer.at(eta)), a.x(eta * bankModel.length)];
    }));
  }
  for (const edge of bankModel.edges) {
    const y = a.x(edge.depth);
    const from = a.c(edge.outer), to = a.c(edge.inner);
    ctx.lineWidth = 1;
    diffLine(ctx, edge.before.color, [[from, a.t(bankTemperature)], [from, y]], [3, 4]);
    diffLine(ctx, edge.after.color, [[to, a.t(bankTemperature)], [to, y]], [3, 4]);
    ctx.lineWidth = 2;
    diffLine(ctx, "#a94728", [[from, y], [to, y]], [4, 3]);
    diffLine(ctx, "#a94728", [[a.side, y], [a.side + a.sideWidth, y]]);
    diffDot(ctx, from, y, edge.before.color, 3);
    diffDot(ctx, to, y, edge.after.color, 3);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#879a90";
  ctx.strokeRect(a.side, a.lower, a.sideWidth, a.bottom - a.lower);
  diffLine(ctx, "#72837c", [[a.left, a.bottom], [a.left, a.lower], [a.right, a.lower]]);
  const edge = bankModel.edges.find(item => Math.abs(item.depth - bankDepth) < 1e-8);
  const probeY = a.x(bankDepth);
  const mark = "#275a83";
  if (edge) {
    diffLine(ctx, mark, [[Math.max(a.c(edge.outer), a.c(edge.inner)) + 4, probeY], [a.right, probeY]], [4, 3]);
  } else {
    diffLine(ctx, mark, [[a.left, probeY], [a.right, probeY]], [4, 3]);
    const eta = bankDepth / bankModel.length;
    const local = bankModel.layers.find(layer => eta <= layer.to + 1e-12);
    if (local) diffDot(ctx, a.c(local.at(eta)), probeY, mark);
  }
  diffLine(ctx, mark, [[a.side + 7, probeY], [a.side + a.sideWidth - 7, probeY]], [4, 3]);
}

function bankRedraw() {
  bankCanvas.classList.toggle("bank-answered", bankReveal.checked);
  const plot = diffOpenPlot(bankCanvas);
  if (!plot) return;
  const a = bankLayout(plot.width, plot.height);
  bankDrawDiagram(plot.ctx, a);
  if (bankReveal.checked) bankDrawProfile(plot.ctx, a);
}

function bankUpdate() {
  const hoursField = bankForm.elements.hours;
  const error = document.getElementById("bank-error");
  error.hidden = hoursField.validity.valid;
  if (!hoursField.validity.valid) return;
  const hours = hoursField.valueAsNumber;
  bankModel = librarySlice(bankExample, bankTemperature, hours);
  bankProbe.max = bankModel.max;
  bankDepth = Math.min(bankDepth, bankModel.max);
  bankProbe.value = bankDepth;
  bankSet("bank-temp-value", bankTemperature + " ℃");
  bankSet("bank-condition", "表面 " + bankNumber(bankModel.surface) + " wt% B · 心部 " +
    bankNumber(bankModel.core) + " wt% B");
  const answer = document.getElementById("bank-answer");
  answer.hidden = !bankReveal.checked;
  bankSet("bank-sequence", bankModel.layers.map(layer => layer.name).join(" → "));
  const table = document.getElementById("bank-interfaces");
  table.replaceChildren(...bankModel.edges.map(edge => {
    const row = document.createElement("tr");
    [edge.before.name + " / " + edge.after.name, bankDepthText(edge.depth), bankNumber(edge.outer), bankNumber(edge.inner)].forEach(value => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.append(cell);
    });
    return row;
  }));
  bankReadProbe();
  bankRedraw();
}

function bankLoad(seed) {
  bankExample = libraryCase(seed);
  bankTemperature = bankExample.center;
  bankRange.min = bankExample.center - 100;
  bankRange.max = bankExample.center + 100;
  bankRange.value = bankTemperature;
  bankForm.elements.seed.value = seed;
  bankForm.elements.hours.value = 4;
  bankDepth = 0;
  bankReveal.checked = false;
  bankSections = Array.from({length: 45}, (_, i) => {
    const temperature = Number(bankRange.min) + 200 * i / 44;
    return [temperature, librarySlice(bankExample, temperature, 1)];
  });
  bankSet("bank-type", bankExample.type.name);
  bankUpdate();
}

bankForm.addEventListener("submit", event => {
  event.preventDefault();
  if (bankForm.elements.seed.reportValidity()) bankLoad(bankForm.elements.seed.valueAsNumber);
});

document.getElementById("bank-random").addEventListener("click", () => {
  const filter = bankForm.elements.kind.value;
  const index = filter === "all" ? Math.floor(Math.random() * libraryTypes.length) : Number(filter);
  const base = Math.floor(Math.random() * 249999) * libraryTypes.length + index + 1;
  const seed = base !== bankExample.seed ? base : (base + 4 > 999999 ? base - 4 : base + 4);
  bankLoad(seed);
});
bankForm.elements.hours.addEventListener("input", bankUpdate);
bankReveal.addEventListener("change", bankUpdate);
bankRange.addEventListener("input", () => {
  bankTemperature = bankRange.valueAsNumber;
  bankUpdate();
});
bankProbe.addEventListener("input", () => {
  bankDepth = bankProbe.valueAsNumber;
  bankReadProbe();
  bankRedraw();
});
bankCanvas.addEventListener("click", event => {
  const a = bankLayout(bankCanvas.clientWidth, bankCanvas.clientHeight);
  const bounds = bankCanvas.getBoundingClientRect();
  const x = event.clientX - bounds.left - bankCanvas.clientLeft;
  const y = event.clientY - bounds.top - bankCanvas.clientTop;
  if (x >= a.left && x <= a.right && y >= a.top && y <= a.upper) {
    bankTemperature = Math.round(bankExample.center - 100 + (a.upper - y) / (a.upper - a.top) * 200);
    bankRange.value = bankTemperature;
    bankUpdate();
  } else if (bankReveal.checked && x >= a.left && y >= a.lower && y <= a.bottom) {
    const nearest = bankModel.edges.reduce((best, edge) =>
      Math.abs(a.x(edge.depth) - y) < Math.abs(a.x(best.depth) - y) ? edge : best);
    bankDepth = Math.abs(a.x(nearest.depth) - y) <= 4 ? nearest.depth : (y - a.lower) / (a.bottom - a.lower) * bankModel.max;
    bankProbe.value = bankDepth;
    bankReadProbe();
    bankRedraw();
  }
});

document.querySelectorAll("[data-diff-view]").forEach(button => {
  button.addEventListener("click", () => {
    const showBank = button.dataset.diffView === "bank";
    bank.hidden = !showBank;
    document.getElementById("diff-iron").hidden = showBank;
    document.querySelectorAll("[data-diff-view]").forEach(control => {
      control.setAttribute("aria-pressed", String(control === button));
    });
    if (showBank) bankRedraw();
  });
});

bankLoad(419618);
new ResizeObserver(bankRedraw).observe(bankCanvas);
