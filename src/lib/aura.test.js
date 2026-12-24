import { describe, it, expect } from "vitest";
import { A, E2, toCortex, cortexMm, fitLine, analyse, jitterTest, steps, wholeDrawingTest, leaveOneOut, rescaled, steadyControl } from "./aura.js";
import lashley from "../data/lashley1941.json";

describe("retinotopic map", () => {
  it("puts fixation at the origin", () => {
    expect(toCortex(0, 0)).toEqual({ x: 0, y: 0 });
    expect(cortexMm(0, -40)).toBeCloseTo(0, 9);
  });
  it("matches A*ln(ecc/E2+1) on the horizontal meridian", () => {
    for (const e of [1, 5, 10, 15]) {
      expect(toCortex(e, 0).x).toBeCloseTo(A * Math.log(e / E2 + 1), 9);
      expect(cortexMm(e, 0)).toBeCloseTo(A * Math.log(e / E2 + 1), 9);
    }
    // Grid positions read off Figure 1(b) of Dahlem and Hadjikhani 2009: 5 deg near 35 mm, 15 deg near 52 mm.
    expect(toCortex(5, 0).x).toBeGreaterThan(34);
    expect(toCortex(5, 0).x).toBeLessThan(36);
    expect(toCortex(15, 0).x).toBeGreaterThan(51);
    expect(toCortex(15, 0).x).toBeLessThan(54);
  });
  it("path length along a polar angle agrees with summing small steps on the map", () => {
    let sum = 0, prev = toCortex(0, -40);
    for (let i = 1; i <= 20000; i++) {
      const p = toCortex((10 * i) / 20000, -40);
      sum += Math.hypot(p.x - prev.x, p.y - prev.y);
      prev = p;
    }
    expect(cortexMm(10, -40)).toBeCloseTo(sum, 3);
  });
  it("mirrors the upper and lower field", () => {
    expect(toCortex(4, 30).y).toBeCloseTo(-toCortex(4, -30).y, 9);
  });
});

describe("line fit", () => {
  it("recovers an exact line", () => {
    const f = fitLine([1, 2, 3, 4], [5, 8, 11, 14]);
    expect(f.slope).toBeCloseTo(3, 9);
    expect(f.intercept).toBeCloseTo(2, 9);
    expect(f.r2).toBeCloseTo(1, 9);
  });
});

describe("Lashley 1941 outlines", () => {
  const r = analyse(lashley.fronts);
  it("has five timed outlines on the same polar angles", () => {
    expect(r.t).toEqual([5, 7, 9, 11, 15]);
    const n = lashley.fronts[0].points.length;
    for (const f of lashley.fronts) expect(f.points.length).toBe(n);
  });
  it("gives the same numbers as the Python spike", () => {
    expect(r.slope).toBeCloseTo(2.69, 2);
    expect(r.r2).toBeCloseTo(0.982, 3);
    expect(r.ratioDeg).toBeCloseTo(2.26, 2);
    expect(r.ratioMm).toBeCloseTo(1.02, 2);
    expect(r.v1Band[0]).toBeCloseTo(2.14, 2);
    expect(r.v1Band[1]).toBeCloseTo(3.39, 2);
  });
  it("has uneven neighbour steps on the cortex, as the page draws them", () => {
    const s = steps(r.t, r.mm);
    [3.89, 1.47, 4.13, 2.04].forEach((v, i) => expect(s[i]).toBeCloseTo(v, 2));
  });
  it("speeds up in the visual field but not on the cortex", () => {
    expect(r.ratioDeg).toBeGreaterThan(2);
    expect(Math.abs(r.ratioMm - 1)).toBeLessThan(0.2);
  });
  it("speeds up in the visual field and not on the cortex wherever the aura is split", () => {
    expect(r.splits.map((s) => s.minute)).toEqual([7, 9, 11]);
    [[1.44, 0.62], [2.26, 1.02], [1.36, 0.65]].forEach(([deg, mm], i) => {
      expect(r.splits[i].deg).toBeCloseTo(deg, 2);
      expect(r.splits[i].mm).toBeCloseTo(mm, 2);
    });
    for (const s of r.splits) {
      expect(s.deg).toBeGreaterThan(1.3);
      expect(s.mm).toBeLessThan(1.05);
    }
  });
  it("moves less under tracing jitter than across V1 sizes", () => {
    const j = jitterTest(lashley.fronts, 0.5, 500);
    expect(j.high - j.low).toBeLessThan(r.v1Band[1] - r.v1Band[0]);
    expect(j.low).toBeGreaterThan(2);
    expect(j.high).toBeLessThan(5);
  });
  it("gives the same jitter result on every run", () => {
    expect(jitterTest(lashley.fronts, 0.5, 200)).toEqual(jitterTest(lashley.fronts, 0.5, 200));
  });
  it("gives the page's jitter range: the middle 95 percent of 2000 runs", () => {
    const j = jitterTest(lashley.fronts, 0.5, 2000);
    expect(j.low).toBeCloseTo(2.64, 2);
    expect(j.high).toBeCloseTo(2.76, 2);
  });
  it("holds up when a whole drawing is off, one is left out, or the degree scale is wrong", () => {
    const whole = wholeDrawingTest(lashley.fronts, 0.5);
    expect(whole.low).toBeCloseTo(2.34, 2);
    expect(whole.high).toBeCloseTo(3.08, 2);
    const out = leaveOneOut(lashley.fronts);
    expect(out.low).toBeCloseTo(2.52, 2);
    expect(out.high).toBeCloseTo(2.99, 2);
    expect(analyse(rescaled(lashley.fronts)).slope).toBeCloseTo(2.74, 2);
  });
  it("is not what the map does to any edge: a steady one gives 0.46 on the cortex", () => {
    const c = steadyControl(lashley.fronts);
    expect(c.ratioDeg).toBeCloseTo(1, 9);
    expect(c.ratioMm).toBeCloseTo(0.46, 2);
  });
});
