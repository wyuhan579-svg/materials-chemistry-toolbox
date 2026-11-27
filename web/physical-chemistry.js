"use strict";

const pcR = 8.314462618;
const pcF = 96485.33212;
const pcTemperature = ["T", "绝对温度 T", "K", 298.15, 1, 5000];
const pcReactionQuotient = ["q", "反应商 Q", "无量纲", 10, 1e-90, 1e90];

const pcCalculators = {
  thermo: {
    title: "反应方向与平衡常数",
    note: "负的 ΔᵣG 表示正向趋势。图中改变 Q，温度与标准反应自由能保持固定。",
    fields: [pcTemperature, ["dg", "标准反应自由能 ΔᵣG°", "kJ/mol", -10, -2000, 2000], pcReactionQuotient],
    evaluate({T, dg, q}) {
      const logQ = Math.log10(q);
      const slope = pcR * T * Math.LN10 / 1000;
      const energy = dg + slope * logQ;
      const logK = -dg / slope;
      const direction = Math.abs(energy) < 1e-9 ? "接近平衡" : energy < 0 ? "正向" : "逆向";
      return {
        values: [["ΔᵣG", pcFormat(energy) + " kJ/mol"], ["平衡常数 K", pcPowerOfTen(logK)], ["反应趋势", direction]],
        chart: {x: "log₁₀ Q", y: "ΔᵣG / (kJ/mol)", from: logQ - 2, to: logQ + 2, point: logQ, at: x => dg + slope * x},
      };
    },
  },
  kinetics: {
    title: "一级反应浓度与半衰期",
    note: "圆点对应输入的时间。纵轴是相对于初始浓度的剩余百分比。",
    fields: [
      ["initial", "初始浓度 c₀", "mol/L", 1, 1e-9, 1e4],
      ["rate", "速率常数 k", "s⁻¹", 0.02, 1e-8, 1e3],
      ["time", "反应时间 t", "s", 60, 0, 1e9],
    ],
    evaluate({initial, rate, time}) {
      const fraction = Math.exp(-rate * time);
      const halfLife = Math.LN2 / rate;
      return {
        values: [["剩余浓度 c", pcFormat(initial * fraction) + " mol/L"], ["剩余比例", pcFormat(100 * fraction) + "%"],
          ["半衰期", pcFormat(halfLife) + " s"]],
        chart: {x: "t / s", y: "c/c₀ / %", from: 0, to: Math.max(4 * halfLife, time * 1.15),
          point: time, at: x => 100 * Math.exp(-rate * x), percent: true},
      };
    },
  },
  surface: {
    title: "Langmuir 表面覆盖率",
    note: "给定 K，改变主体相活度 a，看覆盖率怎样逐渐接近饱和。",
    fields: [["adsorption", "吸附平衡常数 K", "无量纲", 4, 1e-6, 1e6], ["activity", "主体相活度 a", "无量纲", 0.25, 0, 1e6]],
    evaluate({adsorption, activity}) {
      const coverageAt = a => adsorption * a / (1 + adsorption * a);
      return {
        values: [["覆盖率 θ", pcFormat(100 * coverageAt(activity)) + "%"], ["半覆盖所需活度", pcFormat(1 / adsorption)]],
        chart: {x: "活度 a", y: "θ / %", from: 0, to: Math.max(5 / adsorption, activity * 1.15),
          point: activity, at: a => 100 * coverageAt(a), percent: true},
      };
    },
  },
  electro: {
    title: "Nernst 电动势",
    note: "按同一个总反应填写 E°、n 和 Q。默认值为 Zn–Cu 电池算例。",
    fields: [["voltage", "标准电动势 E°", "V", 1.1, -10, 10], ["electrons", "转移电子数 n", "正整数", 2, 1, 100, 1],
      pcTemperature, pcReactionQuotient],
    evaluate({voltage, electrons, T, q}) {
      const logQ = Math.log10(q);
      const slope = -pcR * T * Math.LN10 / (electrons * pcF);
      const potential = voltage + slope * logQ;
      return {
        values: [["电动势 E", pcFormat(potential, 6) + " V"], ["ΔᵣG", pcFormat(-electrons * pcF * potential / 1000) + " kJ/mol"]],
        chart: {x: "log₁₀ Q", y: "E / V", from: logQ - 2, to: logQ + 2, point: logQ, at: x => voltage + slope * x},
      };
    },
  },
};

const pcExtraCalculators = {
  thermo: {
    title: "理想混合自由能",
    note: "改变组成或温度，观察混合自由能曲线。曲线以同温同压的纯组元为参考。",
    fields: [pcTemperature, ["fraction", "B 的摩尔分数 xᵦ", "0–1", 0.5, 0, 1]],
    evaluate({T, fraction}) {
      const xLogX = x => x === 0 ? 0 : x * Math.log(x);
      const energyAt = x => pcR * T * (xLogX(x) + xLogX(1 - x)) / 1000;
      return {
        values: [["ΔmixGₘ", pcFormat(energyAt(fraction)) + " kJ/mol"]],
        chart: {x: "xᵦ", y: "ΔmixGₘ / (kJ/mol)", from: 0, to: 1, point: fraction, at: energyAt},
      };
    },
  },
  kinetics: {
    title: "Arrhenius 温度与速率比",
    note: "固定 T₁ 和活化能，纵轴为相对 T₁ 的速率常数之比的常用对数。请在同一反应机理适用的温区内解读。",
    fields: [["reference", "参照温度 T₁", "K", 300, 1, 5000], ["target", "目标温度 T₂", "K", 330, 1, 5000],
      ["activation", "活化能 Eₐ", "kJ/mol", 60, -500, 500]],
    evaluate({reference, target, activation}) {
      const logRatioAt = T => activation * 1000 / (pcR * Math.LN10) * (1 / reference - 1 / T);
      const from = Math.min(reference, target);
      const to = Math.max(reference, target);
      const margin = Math.max((to - from) * 0.15, from * 0.05);
      const logRatio = logRatioAt(target);
      return {
        values: [["速率常数比 k₂/k₁", pcPowerOfTen(logRatio)], ["log₁₀(k₂/k₁)", pcFormat(logRatio)]],
        chart: {x: "T / K", y: "log₁₀[k(T)/k(T₁)]", from: Math.max(1, from - margin),
          to: Math.min(5000, to + margin), point: target, at: logRatioAt},
      };
    },
  },
  surface: {
    title: "球形液滴的 Laplace 压差",
    note: "压差取液滴内压减外压，计算采用单一球形液–气界面。",
    fields: [["tension", "表面张力 γ", "mN/m", 72, 0.001, 3000], ["radius", "液滴半径 r", "μm", 10, 0.001, 1e6]],
    evaluate({tension, radius}) {
      const pressureAt = r => 2 * tension / r;
      return {
        values: [["内外压差 Δp", pcFormat(pressureAt(radius)) + " kPa"]],
        chart: {x: "r / μm", y: "Δp / kPa", from: radius / 4, to: radius * 4, point: radius, at: pressureAt},
      };
    },
  },
  electro: {
    title: "Faraday 电沉积质量",
    note: "默认以铜沉积为例。曲线假定电流和效率在整段时间内固定。",
    fields: [["current", "电流 I", "A", 0.5, 0, 1e5], ["duration", "时间 t", "s", 600, 0, 1e7],
      ["molarMass", "目标产物摩尔质量 M", "g/mol", 63.546, 0.001, 1e5],
      ["chargeNumber", "每粒子转移电子数 z", "正整数", 2, 1, 100, 1],
      ["efficiency", "电流效率", "%", 100, 0, 100]],
    evaluate({current, duration, molarMass, chargeNumber, efficiency}) {
      const massAt = t => molarMass * efficiency / 100 * current * t / (chargeNumber * pcF);
      return {
        values: [["沉积质量 m", pcFormat(massAt(duration)) + " g"], ["电荷量 Q", pcFormat(current * duration) + " C"]],
        chart: {x: "t / s", y: "m / g", from: 0, to: Math.max(duration * 1.15, 1), point: duration, at: massAt},
      };
    },
  },
};

const pcChapterCalculators = {
  thermo: {
    title: "正规溶液与理想活度对照",
    note: "以纯 B 为标准态。均匀相曲线可延伸到可能分相的成分区间，实际相平衡还需比较自由能。",
    fields: [["T", "绝对温度 T", "K", 1000, 250, 2500], ["omega", "相互作用参数 Ω", "kJ/mol", 4, -20, 20],
      ["xB", "B 的摩尔分数 xᵦ", "0–1", 0.2, 0, 1]],
    evaluate({T, omega, xB}) {
      const ratio = omega * 1000 / (pcR * T);
      const activityAt = x => x * Math.exp(ratio * (1 - x) ** 2);
      const excessMu = omega * (1 - xB) ** 2;
      return {
        values: [["B 的活度 aᵦ", pcFormat(activityAt(xB))],
          [xB === 0 ? "活度系数 γᵦ（极限）" : "活度系数 γᵦ", pcFormat(Math.exp(ratio * (1 - xB) ** 2))],
          [xB === 0 ? "化学势过剩项 μᵦᴱ（极限）" : "化学势过剩项 μᵦᴱ", pcFormat(excessMu) + " kJ/mol"],
          ...(xB === 0 ? [] : [["无限稀释斜率 aᵦ/xᵦ", pcFormat(Math.exp(ratio))]])],
        chart: {x: "xᵦ", y: "活度 aᵦ", from: 0, to: 1, point: xB,
          series: [{label: "理想溶液 aᵦ = xᵦ", at: x => x, color: "#576979", dash: [5, 4]},
            {label: "正规溶液 aᵦ", at: activityAt, color: "#0f665c"}]},
      };
    },
  },
  kinetics: {
    title: "A → B → C 的浓度曲线与峰值",
    note: "纵轴以初始 A 的浓度为 100%。即使 k₁ = k₂，也可以查看 B 的峰值和当前组成。",
    fields: [["first", "第一步速率 k₁", "s⁻¹", 0.12, 0.001, 2], ["second", "第二步速率 k₂", "s⁻¹", 0.04, 0.001, 2],
      ["elapsed", "取样时间 t", "s", 12, 0, 6000]],
    evaluate({first, second, elapsed}) {
      const gap = Math.abs(second - first), slower = Math.min(first, second);
      const peak = gap === 0 ? 1 / first : Math.log1p(gap / slower) / gap;
      const a = t => 100 * Math.exp(-first * t);
      const b = t => 100 * first * Math.exp(-slower * t) * (gap === 0 ? t : -Math.expm1(-gap * t) / gap);
      const c = t => Math.max(0, 100 - a(t) - b(t));
      return {
        values: [["B 的峰值时间", pcFormat(peak) + " s"], ["B 的峰值比例", pcFormat(b(peak)) + "%"],
          ["当前 A / B / C", [a, b, c].map(at => pcFormat(at(elapsed), 4) + "%").join(" / ")]],
        chart: {x: "t / s", y: "相对初始浓度 / %", from: 0, to: Math.max(5 / slower, elapsed * 1.1),
          percent: true, point: elapsed, samples: [peak, ...Array.from({length: 24}, (_, i) => (i + 1) / (4 * Math.max(first, second)))],
          series: [{label: "A 反应物", at: a, color: "#0f665c"}, {label: "B 中间体", at: b, color: "#ad4829"},
            {label: "C 产物", at: c, color: "#4658a7", dash: [5, 3]}]},
      };
    },
  },
  surface: {
    title: "接触角与毛细升降高度",
    note: "h 以外部液面为零点，取向上为正。管半径应远小于毛细长度 √(γ/Δρg)。",
    fields: [["gamma", "表面张力 γ", "mN/m", 72, 1, 2000], ["density", "液气密度差 Δρ", "kg/m³", 1000, 100, 20000],
      ["tube", "圆管内半径 r", "mm", 0.5, 0.01, 5], ["angle", "平衡接触角 θ", "°", 30, 0, 180]],
    evaluate({gamma, density, tube, angle}) {
      const gravity = 9.80665;
      const capillaryLength = Math.sqrt(gamma * 1000 / (density * gravity));
      const heightAt = deg => deg === 90 ? 0 : 2 * gamma * 1000 * Math.cos(deg * Math.PI / 180) / (density * gravity * tube);
      const height = heightAt(angle);
      return {
        values: [["液面高度 h", pcFormat(height) + " mm"], ["液面变化", height > 0 ? "上升" : height < 0 ? "下降" : "齐平"],
          ["毛细长度", pcFormat(capillaryLength) + " mm"], ["管半径 / 毛细长度", pcFormat(tube / capillaryLength)]],
        chart: {x: "θ / °", y: "h / mm", from: 0, to: 180, point: angle, at: heightAt},
      };
    },
  },
  electro: {
    title: "扩散极限电流与浓差过电位",
    note: "输入阴极电流占极限的百分比。图中只画反应物浓度引起的电位差。",
    fields: [["T", "绝对温度 T", "K", 298.15, 250, 1000], ["electrons", "转移电子数 n", "正整数", 1, 1, 12, 1],
      ["bulk", "主体浓度 Cᵦ", "mmol/L", 1, 0.001, 100], ["diffusivity", "扩散系数 D", "10⁻⁹ m²/s", 2, 0.005, 20],
      ["film", "扩散膜厚度 δ", "μm", 100, 1, 10000], ["percent", "电流达到极限的比例", "%", 80, 0, 100]],
    evaluate({T, electrons, bulk, diffusivity, film, percent}) {
      const limit = electrons * pcF * diffusivity * bulk / film * 1e-3;
      const at = p => 1000 * pcR * T / (electrons * pcF) * Math.log1p(-p / 100);
      const depleted = percent === 100;
      return {
        values: [["极限电流密度 jlim", pcFormat(limit) + " A/m²"], ["当前电流密度 |j|", pcFormat(limit * percent / 100) + " A/m²"],
          ["阴极表面浓度 Cₛ", pcFormat(bulk * (1 - percent / 100)) + " mmol/L"],
          ["浓差过电位 ηc", depleted ? "趋向 −∞（模型极限）" : pcFormat(at(percent)) + " mV"]],
        chart: {x: "|j| / jlim (%)", y: "ηc / mV", from: 0, to: depleted ? 99.99 : Math.max(99, percent), xPrecision: 5,
          point: depleted ? null : percent, samples: [90, 95, 98, 99, 99.5, 99.9, 99.99], at},
        chartNote: depleted ? "表面浓度到达零，图线止于 99.99%。" : undefined,
      };
    },
  },
};

function pcFormat(number, precision = 5) {
  if (number !== 0 && (Math.abs(number) < 0.001 || Math.abs(number) >= 1e6)) {
    return number.toExponential(precision - 1);
  }
  return String(Number(number.toPrecision(precision)));
}

function pcPowerOfTen(logValue) {
  if (logValue >= -3 && logValue < 6) return pcFormat(10 ** logValue);
  const exponent = Math.floor(logValue);
  return pcFormat(10 ** (logValue - exponent), 4) + " × 10^" + exponent;
}

function pcDrawChart(canvas, plot) {
  const {clientWidth: width, clientHeight: height} = canvas;
  if (!plot || !width || !height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  if (plot.render) {
    plot.render(ctx, width, height);
    return;
  }

  const selected = Number.isFinite(plot.point);
  const extra = selected ? [plot.point, ...(plot.samples ?? [])] : (plot.samples ?? []);
  const samples = [...new Set([...Array.from({length: 101}, (_, i) => plot.from + i / 100 * (plot.to - plot.from)),
    ...extra.filter(x => x >= plot.from && x <= plot.to)])].sort((a, b) => a - b);
  const series = plot.series ?? [{at: plot.at, color: "#0f665c"}];
  const curves = series.map(line => samples.map(x => [x, line.at(x)]));
  const ordinates = curves.flatMap(curve => curve.map(([, y]) => y));
  const min = Math.min(...ordinates), max = Math.max(...ordinates);
  const pad = Math.max((max - min) * 0.12, 1e-12);
  const [lower, upper] = plot.yRange ?? (plot.percent ? [0, 100] : [min - pad, max + pad]);
  const steps = [0, 0.25, 0.5, 0.75, 1];
  const yTicks = steps.map(step => pcFormat(lower + step * (upper - lower), plot.yPrecision ?? 6));
  ctx.font = "11px system-ui, sans-serif";
  const left = Math.ceil(Math.max(...yTicks.map(value => ctx.measureText(value).width))) + 11;
  const right = width - 29, top = 26, bottom = height - 37;
  const xy = (x, y) => [left + (x - plot.from) / (plot.to - plot.from) * (right - left),
    bottom - (y - lower) / (upper - lower) * (bottom - top)];
  function trace(points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(...xy(x, y));
      else ctx.lineTo(...xy(x, y));
    });
  }
  for (const region of plot.regions ?? []) {
    if (region.points.length < 3) continue;
    trace(region.points);
    ctx.closePath();
    ctx.fillStyle = region.fill;
    ctx.fill();
    if (region.stroke) {
      ctx.strokeStyle = region.stroke;
      ctx.stroke();
    }
  }
  ctx.fillStyle = "#3d5156";
  ctx.fillText(plot.y, left, 15);
  ctx.textAlign = "right";
  ctx.fillText(plot.x, right, height - 4);
  ctx.textBaseline = "middle";
  steps.forEach((step, i) => {
    const y = bottom - step * (bottom - top);
    ctx.strokeStyle = "#e1eae7";
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
    ctx.fillText(yTicks[i], left - 6, y);
  });
  ctx.strokeStyle = "#6b827a";
  ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, bottom); ctx.lineTo(right, bottom); ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (const step of plot.xTicks ?? [0, 0.5, 1]) {
    const value = plot.from + step * (plot.to - plot.from);
    ctx.fillText(pcFormat(value, plot.xPrecision ?? 3), left + step * (right - left), bottom + 6);
  }

  ctx.save();
  ctx.beginPath(); ctx.rect(left, top, right - left, bottom - top); ctx.clip();
  if (selected && !plot.cursor) {
    const [x, y] = xy(plot.point, series[0].at(plot.point));
    ctx.strokeStyle = plot.series ? "#6b827a" : "#af522d";
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(x, plot.series ? top : y); ctx.lineTo(x, bottom); ctx.stroke();
  }
  ctx.lineWidth = 2.25;
  curves.forEach((curve, index) => {
    const line = series[index];
    ctx.strokeStyle = line.color;
    ctx.setLineDash(line.dash ?? []);
    trace(curve);
    ctx.stroke();
  });
  for (const segment of plot.segments ?? []) {
    ctx.strokeStyle = segment.color ?? "#333c52";
    ctx.lineWidth = segment.width ?? 1.6;
    ctx.setLineDash(segment.dash ?? []);
    trace(segment.points);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  if (selected && !plot.cursor) {
    series.forEach(line => {
      const [x, y] = xy(plot.point, line.at(plot.point));
      ctx.fillStyle = plot.series ? line.color : "#af522d";
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 2 * Math.PI); ctx.fill();
    });
  }
  if (plot.cursor) {
    const [x, y] = xy(...plot.cursor);
    ctx.strokeStyle = "#283343";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom);
    ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#e16c2d";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, 5, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  return (x, y) => x >= left && x <= right && y >= top && y <= bottom ?
    [plot.from + (x - left) / (right - left) * (plot.to - plot.from),
      lower + (bottom - y) / (bottom - top) * (upper - lower)] : null;
}

function pcLessonMarkup(lesson, index) {
  return `<details class="pc-lesson"${index === 0 ? " open" : ""}>
    <summary>${lesson.title}</summary>
    <div class="pc-lesson-body">
      <p class="pc-condition"><strong>适用条件</strong>${lesson.condition}</p>
      <ol class="pc-steps">${lesson.steps.map(([name, formula, explanation], i) =>
        `<li${i ? " hidden" : ""}><h3>${name}</h3><div class="pc-equation">${formula}</div><p>${explanation}</p></li>`).join("")}</ol>
      <div class="pc-step-nav" aria-label="推导进度">
        <span class="pc-step-count" role="status"></span>
        <button type="button" data-step="prev">上一步</button>
        <button type="button" data-step="next">下一步</button>
        <button type="button" data-step="all" aria-pressed="false">显示全部</button>
      </div>
      <p class="pc-example"><strong>代入算例</strong>${lesson.example}</p>
      ${lesson.calculator ? '<button type="button" class="pc-lesson-tools">用计算器查看曲线</button>' : ""}
    </div>
  </details>`;
}

function pcBindLesson(card) {
  const steps = [...card.querySelectorAll(".pc-steps li")];
  const count = card.querySelector(".pc-step-count");
  const prev = card.querySelector('[data-step="prev"]');
  const next = card.querySelector('[data-step="next"]');
  const all = card.querySelector('[data-step="all"]');
  let shown = 0, expanded = false;

  function show() {
    steps.forEach((step, i) => {
      step.hidden = !expanded && shown !== i;
      step.value = i + 1;
    });
    count.textContent = expanded ? "共 " + steps.length + " 步" : "第 " + (shown + 1) + " 步 / 共 " + steps.length + " 步";
    prev.disabled = expanded || shown === 0;
    next.disabled = expanded || shown === steps.length - 1;
    all.setAttribute("aria-pressed", String(expanded));
    all.textContent = expanded ? "逐步查看" : "显示全部";
  }

  prev.onclick = () => { shown--; show(); };
  next.onclick = () => { shown++; show(); };
  all.onclick = () => { expanded = !expanded; show(); };
  show();
}

function pcCalculatorMarkup(model, index) {
  return `<div class="pc-calculator"${index === 0 ? "" : " hidden"}>
    <p class="pc-calc-note">${model.note}</p>
    <form class="pc-form" novalidate>
      <div class="pc-fields">${model.fields.map(([name, label, unit, value, min, max, step = "any"]) => {
        const choices = model.choices?.[name];
        const control = choices ? `<select name="${name}">${choices.map(([index, text]) =>
          `<option value="${index}"${index === value ? " selected" : ""}>${text}</option>`).join("")}</select>` :
          `<input name="${name}" type="number" min="${min}" max="${max}" step="${step}" value="${value}" required>`;
        return `<label><span>${label} <small>${unit}</small></span>${control}</label>`;
      }).join("")}</div>
      <div class="pc-calc-actions"><button type="reset">恢复算例</button>
        ${model.action ? `<button type="button" class="pc-model-action">${model.action.label}</button>` : ""}</div>
      <p class="pc-error" role="status" hidden></p>
    </form>
    <ul class="pc-chart-legend" aria-label="图例" hidden></ul>
    <canvas class="pc-chart${model.pick ? ' pc-chart-pick' : ''}" role="img"></canvas>
    <p class="pc-chart-note">橙点对应当前输入</p>
    <dl class="pc-values" aria-live="polite"></dl>
    ${model.secondary ? '<ul class="pc-chart-legend pc-secondary-legend" aria-label="下图图例" hidden></ul><canvas class="pc-chart pc-chart-secondary" role="img"></canvas>' : ''}
  </div>`;
}

function pcUpdateLegend(legend, plot) {
  if (!legend) return;
  const keys = [...(plot?.regions ?? []).filter(region => region.label), ...(plot?.series ?? [])];
  legend.hidden = !keys.length;
  legend.replaceChildren(...keys.map(line => {
    const label = document.createElement("li");
    label.style.setProperty("--curve-color", line.color ?? line.fill);
    label.classList.toggle("dashed", Boolean(line.dash));
    label.classList.toggle("region-key", Boolean(line.fill));
    label.textContent = line.label;
    return label;
  }));
}

function pcBindCalculator(panel, model) {
  const form = panel.querySelector(".pc-form");
  const error = form.querySelector(".pc-error");
  const values = panel.querySelector(".pc-values");
  const canvas = panel.querySelector(".pc-chart");
  const secondary = panel.querySelector(".pc-chart-secondary");
  const legend = panel.querySelector(".pc-chart-legend");
  const secondaryLegend = panel.querySelector(".pc-secondary-legend");
  const note = panel.querySelector(".pc-chart-note");
  let plot = null, secondPlot = null, position;
  const draw = () => {
    position = pcDrawChart(canvas, plot);
    if (secondary) pcDrawChart(secondary, secondPlot);
  };
  const readNumber = input => input.tagName === "SELECT" ? Number(input.value) : input.valueAsNumber;

  function update() {
    const invalid = model.fields.find(([name]) => !form.elements[name].validity.valid);
    error.hidden = !invalid;
    values.hidden = canvas.hidden = note.hidden = Boolean(invalid);
    if (secondary) secondary.hidden = Boolean(invalid);
    if (invalid) {
      const [name, label, unit, , min, max, step] = invalid;
      const input = form.elements[name];
      input.setAttribute("aria-invalid", "true");
      error.textContent = "请检查「" + label + "」，有效范围为 " + min + " 至 " + max +
        (step === 1 ? "，且须为整数。" : " " + unit + "。");
      plot = null;
      secondPlot = null;
      position = undefined;
    } else {
      const args = Object.fromEntries(model.fields.map(([name]) => [name, readNumber(form.elements[name])]));
      const result = model.evaluate(args);
      values.replaceChildren(...result.values.flatMap(([label, number]) => {
        const dt = document.createElement("dt"), dd = document.createElement("dd");
        dt.textContent = label;
        dd.textContent = number;
        return [dt, dd];
      }));
      plot = result.chart;
      secondPlot = result.secondaryChart;
      note.textContent = result.chartNote ?? (plot.series ? "竖向虚线和圆点对应当前输入" : "橙点对应当前输入");
      const chartLabel = plot.label ?? (plot.y + " 随 " + plot.x + " 变化");
      canvas.setAttribute("aria-label", chartLabel + "。当前 " + result.values.map(value => value.join(" ")).join("，"));
      if (secondary) secondary.setAttribute("aria-label", secondPlot.y + " 随 " + secondPlot.x + " 变化");
      draw();
    }
    pcUpdateLegend(legend, plot);
    pcUpdateLegend(secondaryLegend, secondPlot);
    for (const [name] of model.fields) {
      if (!invalid || name !== invalid[0]) form.elements[name].removeAttribute("aria-invalid");
    }
  }

  form.oninput = event => { if (event.target.tagName !== "SELECT") update(); };
  form.onchange = event => { if (event.target.tagName === "SELECT") update(); };
  form.onsubmit = event => { event.preventDefault(); update(); };
  form.onreset = () => requestAnimationFrame(update);
  if (model.action) panel.querySelector(".pc-model-action").onclick = () => {
    const args = Object.fromEntries(model.fields.map(([name, , , fallback]) => {
      const input = form.elements[name];
      return [name, input.validity.valid ? readNumber(input) : fallback];
    }));
    const changes = model.action.apply(args);
    for (const [name, value] of Object.entries({...args, ...changes})) form.elements[name].value = Number(value.toPrecision(12));
    update();
  };
  if (model.pick) canvas.onclick = event => {
    const rect = canvas.getBoundingClientRect();
    const point = position?.(event.clientX - rect.left, event.clientY - rect.top);
    if (!point) return;
    const inputs = model.pickAt ? model.pickAt(point) : point;
    model.pick.forEach((name, i) => {
      if (name) form.elements[name].value = Number(inputs[i].toFixed(4));
    });
    update();
  };
  if (model.pick) canvas.title = "点图更新选点";
  new ResizeObserver(draw).observe(canvas);
  update();
  return draw;
}

function pcQuizMarkup(quiz, id) {
  return `<details class="pc-quiz">
    <summary>章末自测</summary>
    <form>
      <fieldset>
        <legend>${quiz.prompt}</legend>
        ${quiz.options.map((option, index) => `<label>
          <input type="radio" name="quiz-${id}" value="${index}"><span>${option}</span>
        </label>`).join("")}
      </fieldset>
      <button type="submit">检查答案</button>
      <p class="pc-quiz-feedback" role="status"></p>
    </form>
  </details>`;
}

function pcBindQuiz(panel, quiz, id) {
  const form = panel.querySelector(".pc-quiz form");
  const feedback = form.querySelector(".pc-quiz-feedback");
  form.addEventListener("change", () => { feedback.textContent = ""; });
  form.addEventListener("submit", event => {
    event.preventDefault();
    const selected = form.elements.namedItem("quiz-" + id).value;
    if (selected === "") {
      feedback.textContent = "请先选择一个答案。";
    } else {
      const result = Number(selected) === quiz.answer ? "答对了。" : "再对照一下推导。";
      feedback.textContent = result + quiz.explanation;
    }
  });
}

function pcFocusAt(target){
  target.scrollIntoView({block:"start"});
  target.focus({preventScroll:true});
}

function pcRenderTopic(root, topic, catalog) {
  const models = topic.models.map(key => catalog[key]);
  root.innerHTML = `
    <div class="pc-intro-row pc-topic-head"><p class="pc-topic-intro">${topic.intro}</p><button type="button" class="pc-jump-tools">看图与计算 ↓</button></div>
    <div class="pc-grid">
      <div class="pc-lessons" aria-label="分步推导">${topic.lessons.map(pcLessonMarkup).join("")}</div>
      <aside class="pc-tools" aria-label="图表与计算">
        <label class="pc-calc-picker">图表与计算
          <select>${models.map((model, i) => `<option value="${i}">${model.title}</option>`).join("")}</select>
        </label>
        ${models.map(pcCalculatorMarkup).join("")}
        <button type="button" class="pc-return-lessons">回到推导 ↑</button>
      </aside>
    </div>
    <details class="pc-sources">
      <summary>参考资料${topic.dataSources ? "与数据出处" : ""}</summary>
      <ul>${topic.sources.map(([label, url]) => `<li><a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a></li>`).join("")}</ul>
    </details>
    ${topic.topicLink ? `<a class="pc-topic-link" href="${topic.topicLink[1]}" target="_top">${topic.topicLink[0]}</a>` : ""}
  `;
  const lessons = [...root.querySelectorAll(".pc-lesson")];
  const picker = root.querySelector("select");
  const calculators = [...root.querySelectorAll(".pc-calculator")];
  const redraw = calculators.map((calculator, i) => pcBindCalculator(calculator, models[i]));
  const choose = () => {
    calculators.forEach((calculator, i) => { calculator.hidden = i !== picker.selectedIndex; });
    redraw[picker.selectedIndex]();
  };
  picker.onchange = choose;
  root.querySelector(".pc-jump-tools").onclick = () => pcFocusAt(picker);
  root.querySelector(".pc-return-lessons").onclick = () => pcFocusAt(lessons[0].querySelector("summary"));
  lessons.forEach((lesson, i) => {
    pcBindLesson(lesson);
    lesson.querySelector(".pc-lesson-tools").onclick = () => {
      picker.selectedIndex = topic.models.indexOf(topic.lessons[i].calculator);
      choose();
      pcFocusAt(picker);
    };
  });
  return () => redraw[picker.selectedIndex]();
}

function pcStartChapters() {
const pcNav = document.getElementById("pc-tabs");
const pcContainer = document.getElementById("pc-chapters");
const pcDraw = new Map();
const pcModelsFor = id => [pcCalculators[id], pcExtraCalculators[id], pcChapterCalculators[id]];
pcNav.innerHTML = pcChapters.map(({id, name}) =>
  `<button type="button" role="tab" id="pc-tab-${id}" aria-controls="pc-panel-${id}">${name}</button>`).join("");
pcContainer.innerHTML = pcChapters.map(({id, question, lessons, sources, quiz}) => `
  <section id="pc-panel-${id}" role="tabpanel" aria-labelledby="pc-tab-${id}" tabindex="0" hidden>
    <div class="pc-intro-row">
      <p class="pc-intro">${question}</p>
      ${id === "kinetics" ? '<a class="pc-topic-link" href="index.html#fick" target="_top">Fick 定律与解析解 ↗</a>' : ""}
      ${id === "electro" ? '<a class="pc-topic-link" href="index.html#corrosion" target="_top">腐蚀极化图 ↗</a>' : ""}
      <button type="button" class="pc-jump-tools">看图与计算 ↓</button>
    </div>
    <div class="pc-grid">
      <div>
        <div class="pc-lessons" aria-label="公式推导">${lessons.map(pcLessonMarkup).join("")}</div>
        ${pcQuizMarkup(quiz, id)}
      </div>
      <aside class="pc-tools" aria-label="图表与计算">
        <label class="pc-calc-picker">图表与计算
          <select>
            ${pcModelsFor(id).map((model, i) => `<option value="${i}">${model.title}</option>`).join("")}
          </select>
        </label>
        ${pcModelsFor(id).map(pcCalculatorMarkup).join("")}
        <button type="button" class="pc-return-lessons">回到推导 ↑</button>
      </aside>
    </div>
    <details class="pc-sources"><summary>参考资料</summary>
      <ul>${sources.map(([label, url]) => `<li><a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a></li>`).join("")}</ul>
    </details>
  </section>`).join("");

for (const {id, quiz} of pcChapters) {
  const panel = document.getElementById("pc-panel-" + id);
  panel.querySelectorAll(".pc-lesson").forEach(pcBindLesson);
  pcBindQuiz(panel, quiz, id);
  const picker = panel.querySelector(".pc-calc-picker select");
  const focusTools = () => pcFocusAt(picker);
  panel.querySelector(".pc-jump-tools").onclick = focusTools;
  panel.querySelector(".pc-return-lessons").onclick = () => pcFocusAt(panel.querySelector(".pc-lesson summary"));
  const calculators = [...panel.querySelectorAll(".pc-calculator")];
  const redraw = calculators.map((calculator, i) => pcBindCalculator(calculator, pcModelsFor(id)[i]));
  const drawCurrent = () => redraw[picker.selectedIndex]();
  const chooseCalculator = () => {
    calculators.forEach((calculator, i) => { calculator.hidden = i !== picker.selectedIndex; });
    drawCurrent();
  };
  picker.addEventListener("change", chooseCalculator);
  panel.querySelector(".pc-lesson-tools").onclick = () => {
    picker.selectedIndex = calculators.length - 1;
    chooseCalculator();
    focusTools();
  };
  pcDraw.set(id, drawCurrent);
}

const pcEntries = pcChapters.map(({id}) => ({
  id,
  tab: document.getElementById("pc-tab-" + id),
  panel: document.getElementById("pc-panel-" + id),
  draw: pcDraw.get(id),
}));

function pcActivateEntry(entry, focus = false) {
  pcEntries.forEach(item => {
    const active = item === entry;
    item.tab.tabIndex = active ? 0 : -1;
    item.tab.setAttribute("aria-selected", String(active));
    item.panel.hidden = !active;
  });
  if (focus) {
    entry.tab.focus({preventScroll: true});
    window.scrollTo(0, 0);
  }
  entry.prepare?.();
  requestAnimationFrame(entry.draw);
}

function pcBindTab(entry) {
  entry.tab.onclick = () => pcActivateEntry(entry, true);
  entry.tab.onkeydown = event => {
    const i = pcEntries.indexOf(entry);
    const count = pcEntries.length;
    let to;
    if (event.key === "ArrowRight") to = (i + 1) % count;
    if (event.key === "ArrowLeft") to = (i + count - 1) % count;
    if (event.key === "Home") to = 0;
    if (event.key === "End") to = count - 1;
    if (to === undefined) return;
    event.preventDefault();
    pcActivateEntry(pcEntries[to], true);
  };
}

pcEntries.forEach(pcBindTab);
const initial = new URLSearchParams(location.search).get("chapter");
pcActivateEntry(pcEntries[Math.max(0, pcEntries.findIndex(entry => entry.id === initial))]);

window.pcRegisterTopicChapter = function(id, title, mountFn, afterId) {
  const tab = document.createElement("button");
  tab.type = "button";
  tab.setAttribute("role", "tab");
  tab.id = "pc-tab-" + id;
  tab.setAttribute("aria-controls", "pc-panel-" + id);
  tab.setAttribute("aria-selected", "false");
  tab.tabIndex = -1;
  tab.textContent = title;

  const panel = document.createElement("section");
  panel.id = "pc-panel-" + id;
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", tab.id);
  panel.tabIndex = 0;
  panel.className = "pc-topic-chapter";
  panel.hidden = true;

  let redraw = null;
  const entry = {
    id,
    tab,
    panel,
    prepare: () => {
      redraw ??= mountFn(panel);
    },
    draw: () => {
      redraw ??= mountFn(panel);
      redraw();
    },
  };

  const afterIndex = pcEntries.findIndex(item => item.id === afterId);
  if (afterIndex >= 0) {
    pcEntries[afterIndex].tab.after(tab);
    pcEntries[afterIndex].panel.after(panel);
    pcEntries.splice(afterIndex + 1, 0, entry);
  } else {
    pcNav.append(tab);
    pcContainer.append(panel);
    pcEntries.push(entry);
  }
  pcBindTab(entry);
  if (initial === id) pcActivateEntry(entry);
};
}

if (document.getElementById("pc-tabs")) pcStartChapters();
