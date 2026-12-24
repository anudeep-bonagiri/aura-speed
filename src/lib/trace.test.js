import { describe, it, expect } from "vitest";
import lashley from "../data/lashley1941.json";
import { analyse } from "./aura.js";
import { degToMm, mmToDeg, toPolar, toFronts, measure } from "./trace.js";

const DIST = 400, PX = 5;
const toDeg = (px) => mmToDeg(px / PX, DIST);
// Lashley's own edges, put on a screen in pixels the way a hand would draw them, then read back.
const draw = (cross, side) => lashley.fronts.map((f) => ({
  minute: f.minute,
  points: f.points.map((p) => {
    const d = degToMm(p.ecc_deg, DIST) * PX, a = (p.az_deg * Math.PI) / 180;
    return toPolar({ x: cross.x + side * d * Math.cos(a), y: cross.y - d * Math.sin(a) }, cross, toDeg, side);
  }),
}));

describe("tracing", () => {
  it("turns glass distance into degrees and back", () => {
    expect(mmToDeg(degToMm(12, 300), 300)).toBeCloseTo(12, 9);
    expect(mmToDeg(300, 300)).toBeCloseTo(45, 9);
  });
  it("gets Lashley's speed back from his edges drawn on a screen, on either side", () => {
    const want = analyse(lashley.fronts).slope;
    for (const side of [1, -1]) {
      const got = measure(draw({ x: 200, y: 150 }, side));
      expect(Math.abs(got.r.slope - want)).toBeLessThan(0.05);
    }
  });
  it("does not care which way or in what order the edges were drawn", () => {
    const a = measure(draw({ x: 0, y: 0 }, 1)).r.slope;
    const b = measure(draw({ x: 0, y: 0 }, 1).map((l) => ({ ...l, points: [...l.points].reverse() })).reverse()).r.slope;
    expect(b).toBeCloseTo(a, 9);
  });
  it("ignores points on the far side of the cross", () => {
    expect(toPolar({ x: 90, y: 100 }, { x: 100, y: 100 }, toDeg, 1)).toBe(null);
  });
  it("refuses instead of guessing", () => {
    const l = draw({ x: 0, y: 0 }, 1);
    expect(measure(l.slice(0, 2)).problem).toBe("few");
    expect(measure(l.map((x, i) => ({ ...x, minute: i / 10 }))).problem).toBe("short");
    expect(toFronts([...l, { minute: 17, points: [{ az: 60, ecc: 9 }, { az: 80, ecc: 9 }] }]).problem).toBe("apart");
    expect(measure(l.map((x, i) => ({ ...x, minute: 20 - i * 2 }))).problem).toBe("still");
  });
});
