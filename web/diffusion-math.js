"use strict";

// erfc(x) · exp(x²), x ≥ 0. The scaled form avoids underflow in tail ratios.
function diffusionErfcScaled(x) {
  if (x === 0) return 1;
  const u = 1 / (1 + 0.5 * x);
  const terms = [0.17087277, -0.82215223, 1.48851587, -1.13520398, 0.27886806,
    -0.18628806, 0.09678418, 0.37409196, 1.00002368];
  return u * Math.exp(-1.26551223 + u * terms.reduce((value, term) => value * u + term));
}

function diffusionErfc(x) {
  return x < 0 ? 2 - diffusionErfc(-x) : diffusionErfcScaled(x) * Math.exp(-(x ** 2));
}

function diffusionErf(x) {
  if (Math.abs(x) < 0.02) {
    const x2 = x * x;
    return 2 * x / Math.sqrt(Math.PI) * (1 - x2 / 3 + x2 * x2 / 10);
  }
  return x < 0 ? -diffusionErf(-x) : 1 - diffusionErfc(x);
}
