import { describe, it, expect } from "vitest";
import { A, E2, toCortex, cortexMm, fitLine, analyse, jitterTest, steps, wholeDrawingTest, leaveOneOut, rescaled, steadyControl, straightAcross, wholeDrawingRange, steadyMarks, MAP_2003 } from "./aura.js";
import lashley from "../data/lashley1941.json";
import others from "../data/others.json";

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
    expect(r.slope).toBeCloseTo(2.49, 2);
    expect(r.r2).toBeCloseTo(0.992, 3);
    expect(r.ratioDeg).toBeCloseTo(1.56, 2);
    expect(r.ratioMm).toBeCloseTo(0.76, 2);
    expect(r.v1Band[0]).toBeCloseTo(1.98, 2);
    expect(r.v1Band[1]).toBeCloseTo(3.13, 2);
  });
  it("reads the outer edge of each outline, not the inner edge of the next one", () => {
    // Where the outer edges sit on the authors' own cortex panel, Figure 1(b), along the line 40 degrees down, in mm on
    // its axis. The inner edges of the minute 7 and 11 outlines, easy to mistake for 5 and 9, sit at 24.3 and 34.5.
    const j = lashley.fronts[0].points.findIndex((p) => p.az_deg === -40);
    const x = lashley.fronts.map((f) => toCortex(f.points[j].ecc_deg, -40).x);
    [26.8, 32.1, 38.5, 43.4, 51.4].forEach((v, i) => expect(Math.abs(x[i] - v)).toBeLessThan(1));
  });
  it("gets faster at every step in the visual field, and does not on the cortex", () => {
    const d = steps(r.t, r.deg), s = steps(r.t, r.mm);
    [0.65, 1.06, 1.18, 1.41].forEach((v, i) => expect(d[i]).toBeCloseTo(v, 2));
    [2.69, 3.08, 2.51, 2.04].forEach((v, i) => expect(s[i]).toBeCloseTo(v, 2));
    for (let i = 1; i < d.length; i++) expect(d[i]).toBeGreaterThan(d[i - 1]);
    expect(s.at(-1)).toBeLessThan(s[0]);
  });
  it("speeds up in the visual field and not on the cortex wherever the aura is split", () => {
    expect(r.splits.map((s) => s.minute)).toEqual([7, 9, 11]);
    [[1.94, 0.9], [1.56, 0.76], [1.46, 0.74]].forEach(([deg, mm], i) => {
      expect(r.splits[i].deg).toBeCloseTo(deg, 2);
      expect(r.splits[i].mm).toBeCloseTo(mm, 2);
    });
    for (const s of r.splits) {
      expect(s.deg).toBeGreaterThan(1.4);
      expect(s.mm).toBeLessThan(1);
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
    expect(j.low).toBeCloseTo(2.44, 2);
    expect(j.high).toBeCloseTo(2.55, 2);
  });
  it("holds up when a whole drawing is off, one is left out, or the degree scale is wrong", () => {
    const whole = wholeDrawingTest(lashley.fronts, 0.5);
    expect(whole.low).toBeCloseTo(2.17, 2);
    expect(whole.high).toBeCloseTo(2.85, 2);
    expect(whole.ratioDegMin).toBeCloseTo(1.06, 2);
    expect(whole.ratioMmMax).toBeCloseTo(1.26, 2);
    expect([whole.over, whole.runs]).toEqual([27, 243]);
    const out = leaveOneOut(lashley.fronts);
    expect(out.low).toBeCloseTo(2.39, 2);
    expect(out.high).toBeCloseTo(2.79, 2);
    expect(analyse(rescaled(lashley.fronts)).slope).toBeCloseTo(2.53, 2);
  });
  it("is not what the map does to any edge: a steady one gives 0.50 on the cortex", () => {
    const c = steadyControl(lashley.fronts);
    expect(c.ratioDeg).toBeCloseTo(1, 9);
    expect(c.ratioMm).toBeCloseTo(0.5, 2);
    c.splits.forEach((s, i) => expect(r.splits[i].mm).toBeGreaterThan(s.mm));
  });
  it("does not build up speed on a second published map either, though the number is higher", () => {
    const two = analyse(lashley.fronts, 0, null, MAP_2003);
    expect(two.slope).toBeCloseTo(3.13, 2);
    expect(two.ratioMm).toBeCloseTo(0.93, 2);
    expect(steadyControl(lashley.fronts, MAP_2003).ratioMm).toBeCloseTo(0.6, 2);
    const s = steps(two.t, two.mm);
    expect(s.at(-1)).toBeLessThan(s[1]);
  });
  it("covers less ground measured straight across the wave", () => {
    expect(straightAcross(lashley.fronts)).toBeCloseTo(2.17, 2);
  });
});

describe("two more people, against the marks set before they were measured", () => {
  // The numbers printed by spike/others.py
  const say = [
    ["pvv-left", [4, 13, 10], 3.25, 0.971, 1.01, 0.49, 0.47, 2.56, 4.07, [true, false, false]],
    ["pvv-right", [3, 8, 6], 5.25, 0.959, 1.22, 0.59, 0.48, 3.81, 6.98, [true, false, false]],
    ["p5", [0, 20, 5], 1.67, 0.945, 1.5, 0.6, 0.4, 1.55, 1.8, [false, false, false]],
  ];
  for (const [key, [first, last, n], slope, r2, deg, mm, control, low, high, marks] of say) {
    it(`gives the same numbers as the Python script: ${key}`, () => {
      const fronts = others[key], got = steadyMarks(fronts), range = wholeDrawingRange(fronts);
      expect([fronts[0].minute, fronts.at(-1).minute, fronts.length]).toEqual([first, last, n]);
      for (const f of fronts) expect(f.points.map((p) => p.az_deg)).toEqual(fronts[0].points.map((p) => p.az_deg));
      [[got.r.slope, slope], [got.r.ratioDeg, deg], [got.r.ratioMm, mm], [got.control, control], [range.low, low], [range.high, high]].forEach(([a, b]) => expect(Math.abs(a - b)).toBeLessThan(0.0051));
      expect(got.r.r2).toBeCloseTo(r2, 3);
      expect(got.marks).toEqual(marks);
      expect(got.steady).toBe(false);
    });
  }
  it("puts Lashley inside the marks, which his drawings helped to set", () => {
    expect(steadyMarks(lashley.fronts).marks).toEqual([true, true, true]);
  });
  it("has every wave slower after the middle drawing than before it, his the least", () => {
    const ratio = Object.values(others).map((f) => analyse(f).ratioMm);
    for (const x of ratio) expect(x).toBeLessThan(analyse(lashley.fronts).ratioMm);
  });
  it("would pass person 3 on the second map, and still not person 2", () => {
    expect(["pvv-left", "pvv-right", "p5"].map((k) => steadyMarks(others[k], MAP_2003).steady)).toEqual([false, true, true]);
  });
  it("finds the worst case the quick way as by trying every combination", () => {
    const slow = wholeDrawingTest(lashley.fronts, 0.5), quick = wholeDrawingRange(lashley.fronts, 0.5);
    expect(quick.low).toBeCloseTo(slow.low, 9);
    expect(quick.high).toBeCloseTo(slow.high, 9);
  });
});
