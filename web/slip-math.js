'use strict';

const slipFamilies = {
  fcc: [
    {key: '111', label: '{111}⟨110⟩', count: 12},
  ],
  bcc: [
    {key: '110', label: '{110}⟨111⟩', count: 12},
    {key: '112', label: '{112}⟨111⟩', count: 12},
    {key: '123', label: '{123}⟨111⟩', count: 24},
  ],
};

function slipFamilyVectors(key) {
  const [a, b, c] = [...key].map(Number);
  const permutations = [
    [a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a],
  ];
  const vectors = new Map();
  for (const [x, y, z] of permutations) {
    for (const signY of [1, -1]) {
      for (const signZ of [1, -1]) {
        let vector = [x, y * signY, z * signZ].map(value => value || 0);
        // Treat antipodal plane normals and opposite directions as equivalent.
        if (vector.find(value => value !== 0) < 0) {
          vector = vector.map(value => -value || 0);
        }
        vectors.set(vector.join(','), vector);
      }
    }
  }
  return [...vectors.values()];
}

function slipDot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function slipUnit(vector) {
  if (!vector || vector.length !== 3 || !vector.every(Number.isFinite)) return null;
  const scale = Math.max(...vector.map(Math.abs));
  if (scale === 0) return null;
  const scaled = vector.map(value => value / scale);
  const length = Math.hypot(...scaled);
  return scaled.map(value => value / length);
}

function enumerateSlipSystems(structure, family = 'all') {
  const families = slipFamilies[structure];
  if (!Array.isArray(families)) return [];
  const directions = slipFamilyVectors(structure === 'fcc' ? '110' : '111');
  const systems = [];

  for (const {key} of families) {
    if (family !== 'all' && family !== key) continue;
    for (const normal of slipFamilyVectors(key)) {
      for (const direction of directions) {
        if (slipDot(normal, direction) !== 0) continue;
        systems.push({
          id: `${key}:${normal.join(',')}:${direction.join(',')}`,
          family: key,
          normal,
          direction,
        });
      }
    }
  }
  return systems;
}

function rankSlipSystems(systems, axis) {
  const loading = slipUnit(axis);
  if (!loading) return [];
  const angular = 180 / Math.PI;
  const ranked = systems.map(system => {
    const cosPhi = Math.min(1, Math.abs(slipDot(loading, slipUnit(system.normal))));
    const cosLambda = Math.min(1, Math.abs(slipDot(loading, slipUnit(system.direction))));
    return {
      ...system,
      factor: cosPhi * cosLambda,
      phi: Math.acos(cosPhi) * angular,
      lambda: Math.acos(cosLambda) * angular,
    };
  });
  // Sort stably when symmetry-equivalent products differ only by floating-point rounding.
  return ranked.sort((a, b) => Math.round(b.factor * 1e12) - Math.round(a.factor * 1e12));
}

function stereographicPoint(vector) {
  const unit = slipUnit(vector);
  if (!unit) return null;
  const [x, y, z] = unit;
  const sign = z < 0 ? -1 : 1;
  const denominator = 1 + Math.abs(z);
  return [sign * x / denominator || 0, sign * y / denominator || 0];
}

function stereographicDirection(x, y) {
  const radiusSquared = x * x + y * y;
  const denominator = 1 + radiusSquared;
  return [2 * x / denominator, 2 * y / denominator, (1 - radiusSquared) / denominator];
}

function stereographicPlaneTrace(normal) {
  const unit = slipUnit(normal);
  if (!unit) return [];
  const [nx, ny, nz] = unit;
  const horizontal = Math.hypot(nx, ny);
  const segments = 120;
  const points = [];
  if (horizontal === 0) {
    for (let i = 0; i <= segments; i++) {
      const angle = 2 * Math.PI * i / segments;
      points.push([Math.cos(angle), Math.sin(angle)]);
    }
    return [points];
  }

  // Form an orthonormal in-plane basis. The second vector has positive z.
  const equator = [-ny / horizontal, nx / horizontal, 0];
  const upper = [-nz * equator[1], nz * equator[0], horizontal];
  for (let i = 0; i <= segments; i++) {
    const angle = Math.PI * i / segments;
    const along = Math.cos(angle);
    const upward = i === segments ? 0 : Math.sin(angle);
    const vector = equator.map((value, axis) => value * along + upper[axis] * upward);
    points.push(stereographicPoint(vector));
  }
  return [points];
}
