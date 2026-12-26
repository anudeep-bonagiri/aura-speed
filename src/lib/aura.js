// Core maths for Aura Speed. No DOM in this file, so it is tested directly.
// Map: w = A * log(z / E2 + 1), z = visual field position in degrees as a complex number.
// Constants as used by Dahlem and Hadjikhani 2009, attributed to Horton and Hoyt 1991.
export const A = 17.3;
export const E2 = 0.75;
// A second published map, to see how much the answer leans on the first. Dougherty et al. 2003 fitted it to brain
// scans of people looking at 2 to 12 degrees, and say their E2 is not robust.
export const MAP_2003 = { A: 29.2, E2: 3.67 };
const MAP = { A, E2 };
// V1 surface area varies by about a factor of 2.5 between people (Dougherty et al. 2003).
// Lengths on the cortex scale with the square root of area.
export const V1_AREA_FACTOR = 2.5;

const rad = (d) => (d * Math.PI) / 180;

// Visual field point (eccentricity and polar angle in degrees) to flat cortex x, y in mm.
export function toCortex(ecc, az) {
  const re = (ecc * Math.cos(rad(az))) / E2 + 1;
  const im = (ecc * Math.sin(rad(az))) / E2;
  return { x: A * Math.log(Math.hypot(re, im)), y: A * Math.atan2(im, re) };
}

// Distance in mm from the foveal end of V1 to (ecc, az), along the line of constant polar angle.
export function cortexMm(ecc, az, { A, E2 } = MAP) {
  const c = Math.cos(rad(az));
  const s = Math.abs(Math.sin(rad(az)));
  if (s < 1e-9) return A * Math.log(ecc / E2 + 1);
  return A * (Math.asinh((ecc + E2 * c) / (E2 * s)) - Math.asinh(c / s));
}

export function fitLine(xs, ys) {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (xs[i] - mx) ** 2;
    sxy += (xs[i] - mx) * (ys[i] - my);
    syy += (ys[i] - my) ** 2;
  }
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx, r2: (sxy * sxy) / (sxx * syy) };
}

// Speed between neighbouring outlines: change in position over change in time.
export function steps(t, y) {
  return t.slice(1).map((_, i) => (y[i + 1] - y[i]) / (t[i + 1] - t[i]));
}

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

// fronts: [{ minute, points: [{ az_deg, ecc_deg }] }], same polar angles in every front.
// jitter (degrees) and rand are used only by the tracing-jitter test.
export function analyse(fronts, jitter = 0, rand = null, map = MAP) {
  const t = fronts.map((f) => f.minute);
  const ecc = fronts.map((f) => f.points.map((p) => p.ecc_deg + (rand ? (rand() * 2 - 1) * jitter : 0)));
  const az = fronts[0].points.map((p) => p.az_deg);
  const mm = ecc.map((row) => row.map((e, j) => cortexMm(Math.max(e, 0.01), az[j], map)));
  const deg = ecc.map(mean);
  const mmMean = mm.map(mean);
  // Late speed over early speed, with the aura cut in two at drawing number m.
  const lateOverEarly = (y, m = Math.floor(t.length / 2)) =>
    (y[y.length - 1] - y[m]) / (t[t.length - 1] - t[m]) / ((y[m] - y[0]) / (t[m] - t[0]));
  const line = fitLine(t, mmMean);
  const k = Math.pow(V1_AREA_FACTOR, 0.25);
  return {
    t, deg, mm: mmMean, ...line,
    r2Deg: fitLine(t, deg).r2,
    perAngle: az.map((_, j) => fitLine(t, mm.map((row) => row[j])).slope),
    ratioDeg: lateOverEarly(deg),
    ratioMm: lateOverEarly(mmMean),
    // The same ratio at every drawing the aura could be cut at, so the headline pair is not a picked one.
    splits: t.slice(1, -1).map((minute, i) => ({ minute, deg: lateOverEarly(deg, i + 1), mm: lateOverEarly(mmMean, i + 1) })),
    v1Band: [line.slope / k, line.slope * k],
  };
}

// Small seeded random number generator so the jitter test gives the same answer every time.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// Nudge every traced point by up to +/- jitter degrees, many times. Returns the 95% range of the slope.
export function jitterTest(fronts, jitter = 0.5, runs = 1000, seed = 1941) {
  const rand = seeded(seed);
  const slopes = [];
  let minR2 = 1;
  for (let i = 0; i < runs; i++) {
    const r = analyse(fronts, jitter, rand);
    slopes.push(r.slope);
    minR2 = Math.min(minR2, r.r2);
  }
  slopes.sort((p, q) => p - q);
  return { low: slopes[Math.floor(runs * 0.025)], high: slopes[Math.ceil(runs * 0.975) - 1], minR2 };
}

// The checks below each change one thing about Lashley's drawings and fit the line again.

// Move each whole drawing in, not at all, or out by `shift` degrees, in all 243 combinations.
// The lowest and highest slope, so this is the worst case and not a 95% range. Also the late over early ratios at their worst.
export function wholeDrawingTest(fronts, shift = 0.5) {
  const runs = 3 ** fronts.length;
  let low = Infinity, high = -Infinity, ratioDegMin = Infinity, ratioMmMax = -Infinity, over = 0;
  for (let c = 0; c < runs; c++) {
    const { slope, ratioDeg, ratioMm } = analyse(fronts.map((f, i) => {
      const by = ((Math.floor(c / 3 ** i) % 3) - 1) * shift;
      return { ...f, points: f.points.map((p) => ({ ...p, ecc_deg: p.ecc_deg + by })) };
    }));
    low = Math.min(low, slope);
    high = Math.max(high, slope);
    ratioDegMin = Math.min(ratioDegMin, ratioDeg);
    ratioMmMax = Math.max(ratioMmMax, ratioMm);
    if (ratioMm > 1) over += 1;
  }
  return { low, high, ratioDegMin, ratioMmMax, over, runs };
}

// Leave out one drawing at a time. The lowest and highest slope.
export function leaveOneOut(fronts) {
  const slopes = fronts.map((_, i) => analyse(fronts.filter((_, j) => j !== i)).slope);
  return { low: Math.min(...slopes), high: Math.max(...slopes) };
}

// The 2009 figure sets its degrees by assuming the blind spot is 10 degrees out. A 2021 study puts it near 16.
// Redo the scale on the same flat sheet with the blind spot somewhere else.
export const BLIND_SPOT_2009 = 10;
export const BLIND_SPOT_2021 = 16;
export function rescaled(fronts, to = BLIND_SPOT_2021, from = BLIND_SPOT_2009) {
  const k = Math.tan(rad(to)) / Math.tan(rad(from));
  return fronts.map((f) => ({ ...f, points: f.points.map((p) => ({ ...p, ecc_deg: (Math.atan(k * Math.tan(rad(p.ecc_deg))) * 180) / Math.PI })) }));
}

// Control: an edge with the same start and end that crosses the visual field at a steady speed.
// The map alone squeezes its late steps, so this is what "nothing going on" looks like on the cortex.
export function steadyControl(fronts, map = MAP) {
  const a = fronts[0], b = fronts.at(-1);
  return analyse(fronts.map((f) => ({
    minute: f.minute,
    points: a.points.map((p, j) => ({ az_deg: p.az_deg, ecc_deg: p.ecc_deg + ((b.points[j].ecc_deg - p.ecc_deg) * (f.minute - a.minute)) / (b.minute - a.minute) })),
  })), 0, null, map);
}

// The speed above follows each line out from the centre of sight. The edges lie at a slant on the cortex, so the wave
// covers less ground measured straight across. From each point to the nearest place on the next edge, over the time
// between them. Points that would run off the end of the next edge are left out.
export function straightAcross(fronts) {
  const c = fronts.map((f) => f.points.map((p) => toCortex(p.ecc_deg, p.az_deg)));
  let ground = 0;
  for (let i = 0; i + 1 < c.length; i++) {
    const next = c[i + 1], near = [];
    for (const p of c[i]) {
      let best = { d: Infinity };
      for (let j = 0; j + 1 < next.length; j++) {
        const a = next[j], vx = next[j + 1].x - a.x, vy = next[j + 1].y - a.y;
        const u = ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy), k = Math.max(0, Math.min(1, u));
        const d = Math.hypot(p.x - a.x - k * vx, p.y - a.y - k * vy);
        if (d < best.d) best = { d, off: (j === 0 && u < 0) || (j === next.length - 2 && u > 1) };
      }
      if (!best.off) near.push(best.d);
    }
    ground += mean(near);
  }
  return ground / (fronts.at(-1).minute - fronts[0].minute);
}

// The lowest and highest slope of wholeDrawingTest without trying every combination. Each drawing adds its own share to the
// slope, so the worst case is the worst choice drawing by drawing. Needed for ten drawings, where there are 59,049 combinations.
export function wholeDrawingRange(fronts, shift = 0.5) {
  const t = fronts.map((f) => f.minute), mt = mean(t), sxx = t.reduce((a, x) => a + (x - mt) ** 2, 0);
  let low = 0, high = 0;
  fronts.forEach((f, i) => {
    const share = [-shift, 0, shift].map((s) => (mean(f.points.map((p) => cortexMm(Math.max(p.ecc_deg + s, 0.01), p.az_deg))) * (t[i] - mt)) / sxx);
    low += Math.min(...share);
    high += Math.max(...share);
  });
  return { low, high };
}

// The three marks for "steady on the cortex", written down in docs/OTHER_PEOPLE_PLAN.md before anyone but Lashley was measured.
// They were set on the first map. The second one is passed in only to show what would change.
const off = (ratio) => (ratio > 0 ? Math.abs(Math.log(ratio)) : Infinity); // how far a ratio is from 1, as a multiple
export function steadyMarks(fronts, map = MAP) {
  const r = analyse(fronts, 0, null, map), control = steadyControl(fronts, map).ratioMm;
  const marks = [r.r2 >= 0.95, r.ratioMm >= 0.67 && r.ratioMm <= 1.5, off(r.ratioMm) < off(r.ratioDeg) && off(r.ratioMm) < off(control)];
  return { r, control, marks, steady: marks.every(Boolean) };
}
