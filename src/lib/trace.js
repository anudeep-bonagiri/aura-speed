// Turns hand-drawn edges on a screen into fronts that analyse() can read. No DOM in this file.
import { analyse, jitterTest } from "./aura.js";

export const CARD_MM = 53.98; // short side of a bank card (ISO/IEC 7810 ID-1)
export const MIN_EDGES = 3;
export const MIN_MINUTES = 3;
export const HAND_JITTER = 1; // degrees. A guess at how far a hand strays, not a measured value.
const ANGLES = 9;
const MIN_OVERLAP = 8; // degrees of polar angle that every edge has to share

// Distance on the glass to degrees at the eye.
export const mmToDeg = (mm, distMm) => (Math.atan(mm / distMm) * 180) / Math.PI;
export const degToMm = (deg, distMm) => Math.tan((deg * Math.PI) / 180) * distMm;

// One screen point to eccentricity and polar angle. side is 1 for the right half of the field, -1 for the left.
// The left half is mirrored, so both halves use the same map. Returns null on the other side of the cross.
export function toPolar(p, cross, toDeg, side) {
  const dx = (p.x - cross.x) * side;
  const dy = cross.y - p.y;
  if (dx < 0) return null;
  return { ecc: toDeg(Math.hypot(dx, dy)), az: (Math.atan2(dy, dx) * 180) / Math.PI };
}

// Outer edge of one drawn line at one polar angle: the furthest crossing, or null when the line does not reach it.
function edgeAt(line, az) {
  let best = null;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    if ((a.az - az) * (b.az - az) > 0) continue;
    const k = a.az === b.az ? 0 : (az - a.az) / (b.az - a.az);
    const e = a.ecc + (b.ecc - a.ecc) * k;
    if (best === null || e > best) best = e;
  }
  return best;
}

// lines: [{ minute, points: [{ ecc, az }] }] -> { fronts } or { problem }
export function toFronts(lines) {
  const use = lines.filter((l) => l.points.length > 1).sort((a, b) => a.minute - b.minute);
  if (use.length < MIN_EDGES) return { problem: "few" };
  if (use.at(-1).minute - use[0].minute < MIN_MINUTES) return { problem: "short" };
  const lo = Math.max(...use.map((l) => Math.min(...l.points.map((p) => p.az))));
  const hi = Math.min(...use.map((l) => Math.max(...l.points.map((p) => p.az))));
  if (hi - lo < MIN_OVERLAP) return { problem: "apart" };
  const az = Array.from({ length: ANGLES }, (_, i) => lo + ((hi - lo) * (i + 0.5)) / ANGLES);
  const fronts = use.map((l) => ({ minute: l.minute, points: az.map((a) => ({ az_deg: a, ecc_deg: edgeAt(l.points, a) })) }));
  if (fronts.some((f) => f.points.some((p) => p.ecc_deg === null))) return { problem: "apart" };
  return { fronts };
}

export function measure(lines) {
  const got = toFronts(lines);
  if (got.problem) return got;
  const r = analyse(got.fronts);
  if (!(r.slope > 0)) return { problem: "still", fronts: got.fronts };
  return { fronts: got.fronts, r, jit: jitterTest(got.fronts, HAND_JITTER, 600) };
}
