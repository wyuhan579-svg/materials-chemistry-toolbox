"use strict";

// Shared low-carbon Fe–Fe₃C boundaries, [wt% C, °C].
const feCarbonEquilibrium = {
  eutectoid: 0.77,
  eutectoidT: 727,
  gammaMax: 2.11,
  eutecticT: 1148,
  alphaAtA1: 0.0218,
  get a3() { return [[0, 912], [this.eutectoid, this.eutectoidT]]; },
  get acm() { return [[this.eutectoid, this.eutectoidT], [this.gammaMax, this.eutecticT]]; },
  get alphaGamma() { return [[0, 912], [this.alphaAtA1, this.eutectoidT]]; },
  carbonAt([[c0, t0], [c1, t1]], temperature) {
    return c0 + (c1 - c0) * (temperature - t0) / (t1 - t0);
  },
  solidSlice(temperature) {
    const t = Math.min(temperature, 912);
    return {
      alpha: this.carbonAt(this.alphaGamma, t),
      gamma: this.carbonAt(this.a3, t),
      carbide: this.carbonAt(this.acm, temperature),
    };
  },
};
