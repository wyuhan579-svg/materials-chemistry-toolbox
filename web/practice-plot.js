"use strict";

const practiceLabs = {};
const practiceColors = {green: "#197463", orange: "#ae4e2c", blue: "#355e88", purple: "#805381"};
const pId = id => document.getElementById(id);
const pWrite = (id, value) => { pId(id).textContent = value; };
const pNumber = (value, digits = 4) => String(Number(value.toPrecision(digits)));
const pSeries = (lo, hi, at, count = 220) => Array.from({length: count + 1}, (_, i) => {
  const x = lo + (hi - lo) * i / count;
  return [x, at(x)];
});

function pPlot(canvas, specification) {
  const plot = diffOpenPlot(canvas);
  if (!plot) return null;
  const {ctx, width, height} = plot;
  const {xMin, xMax, yMin, yMax, xLabel, yLabel} = specification;
  const left = 51, right = width - 17, top = 29, bottom = height - 33;
  const x = value => left + (value - xMin) / (xMax - xMin) * (right - left);
  const y = value => bottom - (value - yMin) / (yMax - yMin) * (bottom - top);
  const assumedTicks = (lo, hi) => Array.from({length: 5}, (_, i) => lo + (hi - lo) * i / 4);
  for (const tick of specification.yTicks ?? assumedTicks(yMin, yMax)) {
    diffLine(ctx, "#e1eae7", [[left, y(tick)], [right, y(tick)]]);
    diffText(ctx, pNumber(tick), left - 5, y(tick) + 4, "#526864", "right");
  }
  for (const tick of specification.xTicks ?? assumedTicks(xMin, xMax)) {
    diffLine(ctx, "#e1eae7", [[x(tick), top], [x(tick), bottom]]);
    diffText(ctx, pNumber(tick), x(tick), bottom + 14, "#526864", "center");
  }
  diffLine(ctx, "#748980", [[left, top], [left, bottom], [right, bottom]]);
  diffText(ctx, yLabel, left, 17);
  diffText(ctx, xLabel, right, height - 4, "#526864", "right");
  return {
    ctx, x, y, left, right, top, bottom, specification,
    line(color, points, width = 2, dashed = []) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, right - left, bottom - top);
      ctx.clip();
      ctx.lineWidth = width;
      diffLine(ctx, color, points.map(([a, b]) => [x(a), y(b)]), dashed);
      ctx.restore();
    },
    dot(a, b, color, radius = 4) { diffDot(ctx, x(a), y(b), color, radius); },
  };
}

function pPointer(event, canvas, axes) {
  if (!axes) return null;
  const box = canvas.getBoundingClientRect();
  const px = event.clientX - box.left - canvas.clientLeft;
  const py = event.clientY - box.top - canvas.clientTop;
  const {left, right, top, bottom, specification: s} = axes;
  return {
    inside: px >= left && px <= right && py >= top && py <= bottom,
    x: s.xMin + (px - left) / (right - left) * (s.xMax - s.xMin),
    y: s.yMin + (bottom - py) / (bottom - top) * (s.yMax - s.yMin),
  };
}

function pWatch(draw, ...nodes) {
  const observer = new ResizeObserver(draw);
  nodes.forEach(node => observer.observe(node));
  draw();
}
