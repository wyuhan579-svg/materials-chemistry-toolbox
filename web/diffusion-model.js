"use strict";

const carbonDiffusion = {
  limits: {minTemperature: 735, maxTemperature: 1100, maxCarbon: feCarbonEquilibrium.gammaMax},
  phases: {alpha: "α 铁素体", gamma: "γ 奥氏体", alphaGamma: "α + γ", carbide: "γ + Fe₃C"},
  diffusivity(phase, temperature) {
    const [prefactor, activation] = phase === "alpha" ? [6.2e-7, 80000] : [2.3e-5, 148000];
    return prefactor * Math.exp(-activation / (8.314462618 * (temperature + 273.15)));
  },
  classify(carbon, temperature, slice) {
    if (temperature < 912 && carbon <= slice.alpha) return "alpha";
    if (carbon < slice.gamma) return "alphaGamma";
    return carbon <= slice.carbide ? "gamma" : "carbide";
  },
  solve({temperature, surface, core, hours}) {
    const slice = feCarbonEquilibrium.solidSlice(temperature);
    const left = this.classify(surface, temperature, slice);
    const right = this.classify(core, temperature, slice);
    const leftD = this.diffusivity(left, temperature);
    const rightD = this.diffusivity(right, temperature);
    const time = hours * 3600;
    const leftLength = Math.sqrt(leftD * time) * 1000;
    const rightLength = Math.sqrt(rightD * time) * 1000;
    if (left === right && (left === "alpha" || left === "gamma")) {
      const sample = depth => core + (surface - core) * diffusionErfc(depth / (2 * leftLength));
      return {slice, left, right, leftD, rightD, sample, maxDepth: 6 * leftLength};
    }
    if (left !== "gamma" || right !== "alpha" || surface <= slice.gamma) {
      return {slice, left, right, error: left === "gamma" && right === "alpha"
        ? "表面须高于 γ 端点，才能为向内推进的 γ 层提供碳。"
        : "当前组合超出模型范围。可选同一单相，或选择 γ 单相表面与 α 单相心部。"};
    }
    const alpha = slice.alpha;
    const gamma = slice.gamma;
    const ratio = Math.sqrt(leftD / rightD);
    // Flux balance multiplied by sqrt(t). Common density is canceled.
    const balance = lambda => {
      const mu = lambda * ratio;
      const leftFlux = (surface - gamma) * Math.sqrt(leftD / Math.PI) * Math.exp(-(lambda ** 2)) / diffusionErf(lambda);
      const rightFlux = (alpha - core) * Math.sqrt(rightD / Math.PI) / diffusionErfcScaled(mu);
      return leftFlux - rightFlux - lambda * Math.sqrt(leftD) * (gamma - alpha);
    };
    const lambda = diffusionBisect(0, 8, balance);
    const mu = lambda * ratio;
    const boundary = 2 * lambda * leftLength;
    const leftAt = depth => surface + (gamma - surface) * diffusionErf(depth / (2 * leftLength)) / diffusionErf(lambda);
    const rightAt = depth => {
      const eta = depth / (2 * rightLength);
      return core + (alpha - core) * Math.exp((mu - eta) * (mu + eta)) *
        diffusionErfcScaled(eta) / diffusionErfcScaled(mu);
    };
    const sample = depth => depth < boundary ? leftAt(depth) : rightAt(depth);
    return {slice, left, right, leftD, rightD, sample, boundary, leftAt, rightAt,
      maxDepth: Math.max(1.65 * boundary, boundary + 4.25 * rightLength, 3 * leftLength)};
  },
  targetDepth(model, target, surface, core) {
    if (!model.sample) return {label: "当前组合无解"};
    if (target === surface && target === core) return {label: "全深度浓度相同"};
    if (target === surface) return {depth: 0, label: "表面"};
    if (target === core) return {label: "渐近心部值，无有限交点"};
    if (target < Math.min(surface, core) || target > Math.max(surface, core)) return {label: "超出浓度范围"};
    if (model.boundary !== undefined && target >= model.slice.alpha && target <= model.slice.gamma) {
      const atLimit = target === model.slice.alpha || target === model.slice.gamma;
      return {depth: model.boundary, label: atLimit ? "相界一侧的平衡值" : "相界跃变跨过目标"};
    }
    const sign = Math.sign(surface - core);
    let end = model.maxDepth;
    while (sign * (model.sample(end) - target) > 0) end *= 2;
    return {depth: diffusionBisect(0, end, x => sign * (model.sample(x) - target)), label: "浓度曲线交点"};
  },
};

function diffusionBisect(low, high, descendingFunction) {
  for (let i = 0; i < 64; i++) {
    const mid = (high + low) / 2;
    if (descendingFunction(mid) > 0) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}
