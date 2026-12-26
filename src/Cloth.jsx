import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import lashley from "./data/lashley1941.json";
import { A, E2, toCortex, analyse, steps } from "./lib/aura.js";

// The first screen: a tangent screen seen straight on. One black cloth, two shapes.
// Every stitch, pin and letter is drawn at a straight blend between its place in the
// visual field (f = 0) and its place on the flat V1 map w = A log(z / E2 + 1) (f = 1).
const PAPER = "#141414", STITCH = "#6B6A66", INK = "#EFEAE0", ACCENT = "#35C9D6";
const DISPLAY = '"Jost Variable", Futura, "Century Gothic", sans-serif';
const FRONTS = lashley.fronts;
const M0 = FRONTS[0].minute, M1 = FRONTS.at(-1).minute;
const SWAY_MS = 700, MIN_MS = 480, PIN_MS = 200, THREAD_MS = 300;
const timeAt = (m) => m * MIN_MS; // one steady clock from minute 0, so the growth on screen keeps its true relative pace
const minuteAt = (t) => Math.min(M1, t / MIN_MS);
const END_MS = timeAt(M1) + THREAD_MS; // the playhead stops here: every edge pinned
const ARRIVE_MS = END_MS + 900; // the toggle hops here, as an invitation
const AUTO_MS = END_MS + 5000; // nobody has pulled by now, so the cord pulls itself once
const HOLD_MS = 6000; // how long it holds itself down, long enough to read the number
const HEM = 184; // height of the strip under the hem: the cord, its button and the safety line
const HEM_PHONE = 206, HEM_LOW = 88; // LOW: a phone held sideways, where the button has to fit beside the cord
const SPEED_H = 116; // on a phone the speed sits in this much cloth above the hem
const RUN_S = 10;
const MAX_ECC = 20;
const MAJOR = [1, 5, 10, 15, 20];
const LABEL_AT = [2, 6, 0, 2, 2];
const f2 = (n) => n.toFixed(2);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// A point as [degrees x, degrees y, mm x, mm y]: its two homes.
const mk = (ex, ey) => { const w = toCortex(Math.hypot(ex, ey), (Math.atan2(ey, ex) * 180) / Math.PI); return [ex, ey, w.x, w.y]; };
const polar = (ecc, az) => { const a = (az * Math.PI) / 180; return mk(ecc * Math.cos(a), ecc * Math.sin(a)); };
// The map run backwards, for the sentence that is set straight on the cortex.
const unmap = (wx, wy) => { const m = Math.exp(wx / A), a = wy / A; return [E2 * (m * Math.cos(a) - 1), E2 * m * Math.sin(a), wx, wy]; };
const flat = (pts) => Float32Array.from(pts.flat());

const ring = (e) => Array.from({ length: 37 }, (_, i) => polar(e, -90 + i * 5));
const spoke = (az, to = MAX_ECC) => Array.from({ length: 41 }, (_, i) => polar((to * i * i) / 1600, az));
const RINGS = Array.from({ length: MAX_ECC }, (_, i) => ({ e: i + 1, p: flat(ring(i + 1)) }));
const SPOKES = Array.from({ length: 13 }, (_, i) => flat(spoke(-90 + i * 15))); // half of the 24 meridians
const CENTRE = flat([...spoke(-90, 1), ...ring(1), ...spoke(90, 1).reverse()]);
const RING_AT = MAJOR.map((e) => ({ e, p: flat([polar(e, 0)]) }));
const PINS = FRONTS.map((fr) => flat(fr.points.map((p) => polar(p.ecc_deg, p.az_deg))));
const CHALK = FRONTS.map((fr, i) => {
  const here = fr.points[LABEL_AT[i]];
  const before = i === 0 ? here.ecc_deg * 0.5 : FRONTS[i - 1].points[LABEL_AT[i]].ecc_deg;
  return flat([polar(E2 * (Math.sqrt((here.ecc_deg / E2 + 1) * (before / E2 + 1)) - 1), here.az_deg)]); // halfway in mm, not in degrees
});

// The zigzag. This is a drawing, not data: only its outer edge, between the pins, comes from Lashley.
// The look follows Hubert Airy's description of his own (Phil Trans 1870, pages 256 and 257): a horseshoe open on the
// side of the centre of sight, small fine teeth on the near arm, larger and larger on the far arm, and a bright line
// with dark behind it. Teeth are cut evenly in log-polar steps, so each one is a fixed share of its distance out.
// [polar angle, how far in from the last pin on that side as a share of ln(distance / E2 + 1)], read loosely from the 2009 figure.
const ARM_NEAR = [[-22, 0], [-9, -0.053], [5, -0.107], [24, -0.217], [42, -0.32], [62, -0.457]];
const ARM_FAR = [[-76, -0.045], [-70, -0.01], [-64.5, 0.002], [-58, 0]];
const between = (table, x) => {
  let i = 1;
  while (i < table.length - 1 && x > table[i][0]) i++;
  const [x0, y0] = table[i - 1], [x1, y1] = table[i];
  return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
};
// ln(distance / E2 + 1) of the outer edge of drawing i at a polar angle. This is distance on the cortex over A.
const edgeLog = (i, az) => {
  const pins = FRONTS[i].points.map((q) => [q.az_deg, Math.log(q.ecc_deg / E2 + 1)]).sort((a, b) => a[0] - b[0]);
  if (az > pins.at(-1)[0]) return pins.at(-1)[1] * (1 + between(ARM_NEAR, az));
  return az < pins[0][0] ? pins[0][1] * (1 + between(ARM_FAR, az)) : between(pins, az);
};
const TEETH = (() => {
  const last = FRONTS.length - 1, walk = [[-76, 0]];
  for (let az = -75.5; az <= 62; az += 0.5) {
    const slope = Math.log((Math.exp(edgeLog(last, az)) - 1) / (Math.exp(edgeLog(last, az - 0.5)) - 1));
    walk.push([az, walk.at(-1)[1] + Math.hypot(slope, Math.PI / 360)]);
  }
  const N = 15, wide = Array.from({ length: N }, (_, i) => 1 + 0.24 * Math.sin(i * 2.4 + 1)), all = wide.reduce((a, b) => a + b);
  const where = walk.map(([az, d]) => [(d / walk.at(-1)[1]) * all, az]);
  const out = [];
  let d = 0;
  const add = (at, dent) => { const az = between(where, at); out.push({ az, dent, u: FRONTS.map((_, i) => edgeLog(i, az)) }); };
  wide.forEach((w, i) => {
    add(d, 0);
    add(d + w * (0.5 + 0.13 * Math.sin(i * 1.7)), 0.15 + 0.035 * Math.sin(i * 3.1));
    d += w;
  });
  add(all, 0);
  return out;
})();
const HIGH = 3.2, LOW = 15.3; // the arch at minute 15, in degrees over and under the cross
// Where the teeth are at a given minute. Between two drawings the edge moves evenly on the cortex. Before the first it is run back at the average pace.
function zigzag(minute) {
  const n = FRONTS.length;
  let i = 1;
  while (i < n - 1 && minute > FRONTS[i].minute) i++;
  const early = minute < M0, a = early ? 0 : i - 1, b = early ? n - 1 : i;
  const k = (minute - FRONTS[a].minute) / (FRONTS[b].minute - FRONTS[a].minute);
  return TEETH.map((v) => ({ az: v.az, dent: v.dent, ecc: E2 * (Math.exp(v.u[a] + (v.u[b] - v.u[a]) * k) - 1) }));
}
// Glimmer. Each tooth swells and dims once every 2.5 s, one after the other, and the whole thing goes still after GLIM_MS.
// Real auras flicker many times a second. This page never does, because people with migraine or epilepsy may be looking.
const GLIM_HZ = 0.4, GLIM_DEPTH = 0.26, GLIM_MS = 16000;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const dim = (c, v) => { const p = hex(PAPER), q = hex(c); return `rgb(${p.map((a, i) => Math.round(a + (q[i] - a) * v)).join(",")})`; }; // v = 1 is the colour, 0 is cloth

// One headline at the top, the drawing under it, and the cord and its button on the hem.
// Everything starts on the left edge fx. The second headline takes the first one's place.
function layout(W, H) {
  const low = W >= 700 && H <= 480, wide = W >= 900 || low, hem = H - (low ? HEM_LOW : wide ? HEM : HEM_PHONE);
  const pull = low ? 22 : 64; // px of cord travel from eye to cortex
  const at = (px, base, k, zero) => ({ em: px / k, x: 0, y: base.map((b) => (zero - b) / k) });
  if (wide) {
    const lead = low ? 36 : 52, gap = low ? 26 : 40; // room for the name above the headline, and for the caption under it
    const p1 = Math.min(116, W * 0.062, H * 0.11), base = lead + 0.76 * p1, cap = base + 0.3 * p1;
    const fx = Math.max(40, Math.round((W - 760) / 2 + 16)); // the same left edge as the text further down
    // The whole arch fits between the caption and the hem
    const kF = Math.min((hem - 12 - cap - gap) / (HIGH + LOW), (W - fx - 40) / MAX_ECC), fy = Math.round(cap + gap + HIGH * kF);
    const p2 = Math.min(p1, (W - fx - 40) / 13.9), top = lead + 0.76 * p2 + (low ? 26 : 36);
    const kC = Math.min((hem - 14 - top) / 54.6, (W - fx - 250) / 57.4), cy = Math.round(top + 27.4 * kC);
    const nx = Math.round(fx + 57.4 * kC + 44);
    return {
      W, H, hem, wide, low, pull, fx, fy, kF, cx: fx, cy, kC, cap, kx: Math.round(fx + 21 * kF), ky: Math.round(low ? fy + 3 * kF : Math.min(fy + 7 * kF, hem - 160)), cord: fx + 12, nx, ny: Math.round(cy - (low ? 66 : 88)), ns: Math.min(low ? 84 : 132, (W - nx - 24) / 2),
      s1: { lines: ["The zigzag speeds up."], ...at(p1, [base], kF, fy) },
      s2: { lines: ["The wave underneath does not."], ...at(p2, [lead + 0.76 * p2], kC, cy) },
    };
  }
  // Phone: two big lines when the screen is tall enough, one line when it is short
  const fx = Math.max(24, Math.round((W - 760) / 2 + 16)), tall = hem > 520;
  const p1 = tall ? Math.min(74, (W - fx - 16) / 4.9) : Math.min(40, (W - fx - 12) / 10);
  const base = tall ? [44 + 0.76 * p1, 44 + 1.72 * p1] : [40 + 0.76 * p1], cap = base.at(-1) + 0.32 * p1;
  const top0 = cap + (W < 580 ? 50 : 28); // under the caption, which takes two lines on a phone
  const kF = Math.min((W - fx - 14) / MAX_ECC, (hem - 12 - top0) / (HIGH + LOW)), fy = Math.round(hem - 12 - LOW * kF);
  const p2 = Math.min(38, (W - fx - 16) / 9.6), top = 40 + 1.95 * p2 + 10;
  const kC = Math.min((W - fx - 12) / 57.4, Math.max(5.2, (hem - SPEED_H - top) / 54.6));
  // On a short screen the speed covers the empty lowest part of the map, never the pins
  const cy = Math.round(Math.min(top + 27.4 * kC, hem - SPEED_H - 8 - 17.2 * kC));
  return {
    W, H, hem, wide, pull, fx, fy, kF, cx: fx, cy, kC, cap, kx: Math.round(fx + 13.2 * kF), ky: Math.round(fy + Math.max(20, 2 * kF)), cord: fx + 20, nx: fx - 4, ny: Math.round(Math.min(cy + 27.4 * kC + 6, hem - SPEED_H)), ns: 76,
    s1: { lines: tall ? ["The zigzag", "speeds up."] : ["The zigzag speeds up."], ...at(p1, base, kF, fy) },
    s2: { lines: ["The wave underneath", "does not."], ...at(p2, [40 + 0.76 * p2, 40 + 1.86 * p2], kC, cy) },
  };
}

const bx = (p, i, L, f) => (L.fx + p[i] * L.kF) * (1 - f) + (L.cx + p[i + 2] * L.kC) * f;
const by = (p, i, L, f) => (L.fy - p[i + 1] * L.kF) * (1 - f) + (L.cy - p[i + 3] * L.kC) * f;

function line(ctx, p, L, f, part = 1) {
  const n = Math.max(2, Math.ceil((p.length / 4) * part));
  ctx.beginPath();
  ctx.moveTo(bx(p, 0, L, f), by(p, 0, L, f));
  for (let i = 1; i < n; i++) ctx.lineTo(bx(p, i * 4, L, f), by(p, i * 4, L, f));
}

// One sentence as loose letters. Each letter keeps its place and its local stretch in its home sheet.
function letters(ctx, spec, home) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `500 100px ${DISPLAY}`;
  const out = [];
  spec.lines.forEach((text, li) => {
    for (let i = 0; i < text.length; i++) {
      if (text[i] === " ") continue;
      const a = ctx.measureText(text.slice(0, i)).width, b = ctx.measureText(text.slice(0, i + 1)).width;
      const hx = spec.x + ((a + b) / 200) * spec.em, hy = spec.y[li] + 0.33 * spec.em, d = spec.em * 0.2;
      out.push({ ch: text[i], k: spec.em / 100 / d, p: Float32Array.from([...home(hx, hy), ...home(hx + d, hy), ...home(hx, hy + d)]) });
    }
  });
  return out;
}

function sew(ctx, list, L, f, dpr, alpha = 1) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `500 100px ${DISPLAY}`;
  ctx.strokeStyle = PAPER;
  ctx.lineJoin = "round";
  // Two passes: first the cloth is cleared behind every letter, then the letters go on,
  // so no stitched line runs through a word.
  for (const halo of [true, false]) for (const g of list) {
    const x = bx(g.p, 0, L, f), y = by(g.p, 0, L, f);
    const ax = (bx(g.p, 4, L, f) - x) * g.k, ay = (by(g.p, 4, L, f) - y) * g.k;
    const ux = -(bx(g.p, 8, L, f) - x) * g.k, uy = -(by(g.p, 8, L, f) - y) * g.k;
    const size = Math.hypot(ux, uy) * 100;
    if (size < 2.5) continue;
    ctx.setTransform(dpr * ax, dpr * ay, dpr * ux, dpr * uy, dpr * x, dpr * y);
    if (halo) { ctx.lineWidth = Math.min(10, size * 0.26) / Math.hypot(ax, ay); ctx.strokeText(g.ch, 0, 33); }
    else ctx.fillText(g.ch, 0, 33);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
}

function drawZigzag(ctx, L, f, v, seen, glim) {
  const last = v.length - 1;
  const at = (q, out) => { const p = polar(q.ecc * out * (1 - q.dent), q.az); return [bx(p, 0, L, f), by(p, 0, L, f)]; };
  const stroke = (i, out, width, bright) => {
    const [x0, y0] = at(v[i], out), [x1, y1] = at(v[i + 1], out);
    ctx.strokeStyle = bright === null ? PAPER : dim(INK, bright);
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    ctx.stroke();
  };
  ctx.globalAlpha = seen;
  const size = (i) => clamp(v[i].ecc * L.kF * 0.021, 1.4, L.wide ? 5 : 4.2); // small teeth get a thin line
  // The two inner lines are dim: they change the screen by less than a tenth of full brightness as they pass
  for (let i = 0; i < last; i++) { stroke(i, 0.83, size(i) * 0.7, 0.17); stroke(i, 0.91, size(i) * 0.85, 0.27); }
  for (let i = 0; i < last; i++) stroke(i, 1, size(i) + 5, null); // dark behind the bright line
  for (let i = 0; i < last; i++) {
    const end = clamp((Math.min(i, last - 1 - i) + 1.5) / 4); // the open ends trail off
    const wave = glim.depth * (0.5 + 0.5 * Math.sin(2 * Math.PI * GLIM_HZ * glim.t - i * 0.55));
    stroke(i, 1, size(i), end * (1 - wave));
  }
  ctx.globalAlpha = 1;
}

function draw(S) {
  const { ctx, L, dpr } = S;
  const f = S.f.x, t = S.t;
  // Bright lines go faint while the cloth moves fast and light up again as it slows, so none of them flickers past.
  const calm = 1 - 0.74 * clamp((Math.abs(S.f.v) - 0.1) / 0.25);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, L.W, L.H);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // The cloth ends at the hem. Under it hangs the cord.
  const sag = clamp(f, -0.2, 1.2) * 9;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(L.W, 0); ctx.lineTo(L.W, L.hem);
  ctx.quadraticCurveTo(L.W / 2, L.hem + 2 * sag, 0, L.hem);
  ctx.closePath();
  ctx.clip();

  // The central 1 degree
  line(ctx, CENTRE, L, f);
  ctx.closePath();
  ctx.fillStyle = "rgba(107,106,102,0.3)";
  ctx.fill();

  // Stitching: 20 rings (5 in heavy thread) and the 13 meridians of the right half-field
  ctx.strokeStyle = STITCH;
  ctx.setLineDash([]);
  ctx.lineWidth = 0.7;
  ctx.globalAlpha = 0.25;
  for (const r of RINGS) if (!MAJOR.includes(r.e)) { line(ctx, r.p, L, f); ctx.stroke(); }
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.3;
  ctx.setLineDash([5, 3.5]);
  for (const r of RINGS) if (MAJOR.includes(r.e)) { line(ctx, r.p, L, f); ctx.stroke(); }
  for (const s of SPOKES) { line(ctx, s, L, f); ctx.stroke(); }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // The drawn zigzag. It goes as the cord comes down, so it never reaches the cortex map.
  let live = -1;
  FRONTS.forEach((fr, i) => { if (t >= timeAt(fr.minute)) live = i; });
  const seen = S.wand.mode === "off" ? 1 - clamp(f / 0.2) : 0;
  const zig = seen > 0 ? zigzag(S.still ? FRONTS[Math.max(0, live)].minute : minuteAt(t)) : null;
  // How far out its band crosses the ring labels, which step aside for it
  const cross = zig ? zig.reduce((a, v) => (Math.abs(v.az + 7) < Math.abs(a.az + 7) ? v : a)).ecc * L.kF : 0;

  ctx.font = `500 13px ${DISPLAY}`;
  ctx.fillStyle = INK;
  ctx.textBaseline = "alphabetic";
  for (const r of RING_AT) {
    const x = bx(r.p, 0, L, f), y = by(r.p, 0, L, f);
    ctx.textAlign = r.e === 1 ? "left" : "right";
    ctx.globalAlpha = r.e === 15 ? 1 - clamp(f * 1.6) * 0.999 : r.e === 1 ? 0.85 * clamp(f * 2 - 0.6) : 0.85;
    if (zig) ctx.globalAlpha *= 1 - seen * (1 - clamp(Math.max(r.e * L.kF - 36 - cross, cross * 0.8 - r.e * L.kF) / 12));
    ctx.globalAlpha *= calm;
    ctx.fillText(`${r.e}°`, r.e === 1 ? x + 3 : x - 4, y + 15);
  }
  ctx.globalAlpha = 1;

  // Fixation cross
  const X0 = L.fx * (1 - f) + L.cx * f, Y0 = L.fy * (1 - f) + L.cy * f;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(X0 - 7, Y0); ctx.lineTo(X0 + 7, Y0); ctx.moveTo(X0, Y0 - 7); ctx.lineTo(X0, Y0 + 7);
  ctx.stroke();

  // Both sentences, each straight in its own sheet. Only one shows at a time. They fade where they stand and do not
  // stretch with the cloth: big white letters sweeping over a dark page would flash.
  if (S.g1) { sew(ctx, S.g1, L, 0, dpr, 1 - clamp(f / 0.2)); sew(ctx, S.g2, L, 1, dpr, clamp((f - 0.78) / 0.2)); }

  // Everything measured is drawn on top of the zigzag, so the drawing never hides it and no line blinks as it passes
  if (zig) drawZigzag(ctx, L, f, zig, seen, S.glim);

  // Lashley's whole path as a faint chalk line, there from the first frame, so the cloth is never empty
  ctx.strokeStyle = dim(INK, 0.62 * calm);
  ctx.lineWidth = 2;
  PINS.forEach((p, i) => { if (t < timeAt(FRONTS[i].minute) + THREAD_MS) { line(ctx, p, L, f); ctx.stroke(); } });

  // Lashley's outlines: 19 pins each, thread wound pin to pin, the minute chalked inside
  FRONTS.forEach((fr, i) => {
    const at = t - timeAt(fr.minute);
    if (at < 0) return;
    const p = PINS[i], n = p.length / 4;
    const landed = S.settled ? 1 : clamp(at / PIN_MS), wound = S.settled ? 1 : clamp(at / THREAD_MS);
    const col = dim(i === live ? ACCENT : INK, calm);
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    if (wound > 0) { ctx.lineWidth = i === live ? 3.4 : 2.4; line(ctx, p, L, f, wound); ctx.stroke(); }
    const gap = Math.hypot(bx(p, 4, L, f) - bx(p, 0, L, f), by(p, 4, L, f) - by(p, 0, L, f));
    const rad = clamp(gap * 0.46, 1.8, L.wide ? 4.2 : 3.4);
    for (let j = 0; j < n; j++) {
      const k = clamp(landed * n - j);
      if (k <= 0) break;
      ctx.beginPath();
      ctx.arc(bx(p, j * 4, L, f), by(p, j * 4, L, f), rad * k, 0, 6.2832);
      ctx.fill();
    }
  });

  // Every edge carries its minute from the first frame. At the eye end the label hangs past the
  // lower end of the edge; as the cloth is pulled it slides inside the band, where there is room.
  const inside = clamp((f - 0.25) / 0.4);
  const tags = FRONTS.map((fr, i) => {
    const p = PINS[i];
    const x0 = bx(p, 0, L, f), y0 = by(p, 0, L, f), dx = x0 - bx(p, 4, L, f), dy = y0 - by(p, 4, L, f), d = Math.hypot(dx, dy) || 1;
    // The last label sits outside its edge, clear of the zigzag that rests there
    const out = i === FRONTS.length - 1, ox = out ? L.wide && !L.low ? 42 : 34 : (dx / d) * 17, oy = out ? 4 : (dy / d) * 17 + 5;
    return {
      x: (x0 + ox) * (1 - inside) + bx(CHALK[i], 0, L, f) * inside,
      y: (y0 + oy) * (1 - inside) + (by(CHALK[i], 0, L, f) + 6) * inside,
    };
  });
  let room = 1e9;
  for (let i = 1; i < tags.length; i++) room = Math.min(room, Math.hypot(tags[i].x - tags[i - 1].x, tags[i].y - tags[i - 1].y));
  ctx.textAlign = "center";
  ctx.font = `500 ${L.low ? 12 : L.wide ? 17 : 14}px ${DISPLAY}`;
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 5;
  FRONTS.forEach((fr, i) => {
    // The unit goes on the label with the most room: the last one at the eye end, the first one on the cortex
    const text = room >= (L.wide && !L.low ? 70 : 40) || i === (inside > 0.5 ? 0 : FRONTS.length - 1) ? `${fr.minute} min` : String(fr.minute);
    ctx.fillStyle = dim(i === live ? ACCENT : INK, (t >= timeAt(fr.minute) ? 1 : 0.7) * calm);
    ctx.strokeText(text, tags[i].x, tags[i].y);
    ctx.fillText(text, tags[i].x, tags[i].y);
  });
  ctx.globalAlpha = 1;

  // The visitor's own hollow pins
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  for (const p of S.wand.pins) {
    ctx.beginPath();
    ctx.arc(bx(p.p, 0, L, f), by(p.p, 0, L, f), 5, 0, 6.2832);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.stroke();
  }

  // 10 mm of cortex, shown once the cloth is most of the way there. A phone has no room for it.
  const far = L.wide ? clamp(2 * f - 1) : 0;
  if (far > 0) {
    const y = L.cy - 27.4 * L.kC - 8;
    ctx.globalAlpha = far;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L.cx, y - 5); ctx.lineTo(L.cx, y); ctx.lineTo(L.cx + 10 * L.kC, y); ctx.lineTo(L.cx + 10 * L.kC, y - 5);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.textAlign = "left";
    ctx.font = `500 13px ${DISPLAY}`;
    ctx.fillText("10 mm of cortex", L.cx + 10 * L.kC + 8, y + 1);
    ctx.globalAlpha = 1;
  }

  // The wand: a matte stick with a white target on the end
  if (S.wand.mode === "ready" || S.wand.mode === "run") {
    const x = S.wand.pos ? S.wand.pos.x : L.fx, y = S.wand.pos ? S.wand.pos.y : L.fy;
    ctx.strokeStyle = "#2E2E2C";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 8); ctx.lineTo(x + L.W * 0.55, y + L.W * 0.75);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, 6.2832);
    ctx.fill();
  }

  ctx.restore();
  // The hem, sagging a little under the pull
  ctx.strokeStyle = STITCH;
  ctx.lineWidth = 1.3;
  ctx.setLineDash([5, 3.5]);
  for (const o of [0, 5]) {
    ctx.beginPath();
    ctx.moveTo(0, L.hem + o);
    ctx.quadraticCurveTo(L.W / 2, L.hem + o + 2 * sag, L.W, L.hem + o);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

// The tailor's tape: speed on the cortex with every range found, and the four uneven steps.
export function Tape({ r, jit }) {
  const X = (v) => 14 + (v - 0.9) * 94.86;
  const st = steps(r.t, r.mm);
  const marks = [];
  for (let i = 10; i <= 44; i++) marks.push(i / 10);
  // Close steps would print over each other, so each label is pushed clear of the one before it, half each way.
  const lab = [...st].sort((a, b) => a - b).map((v) => ({ v, x: X(v) }));
  for (let i = 1; i < lab.length; i++) {
    const over = 31 - (lab[i].x - lab[i - 1].x);
    if (over > 0) { lab[i - 1].x -= over / 2; lab[i].x += over / 2; }
  }
  return (
    <svg className="tape" viewBox="0 0 360 133" role="img"
      aria-label={`Tape from 1 to 4 mm per minute. Fitted speed ${f2(r.slope)}. Across V1 sizes ${f2(r.v1Band[0])} to ${f2(r.v1Band[1])}. Tracing jitter ${f2(jit.low)} to ${f2(jit.high)}. The four steps between drawings: ${st.map(f2).join(", ")}. Published: 2 to 3, Hansen 2013, and about 3, Dahlem 2009.`}>
      <rect className="tape-back" x="0" y="0" width="360" height="133" />
      <text className="tape-big" x="14" y="21">{f2(r.slope)} mm per minute</text>
      <text className="tape-note" x="346" y="21" textAnchor="end">one aura, five edges</text>
      <path className="tape-band" d={`M ${X(r.v1Band[0])} 31 v 10 M ${X(r.v1Band[0])} 36 H ${X(r.v1Band[1])} M ${X(r.v1Band[1])} 31 v 10`} />
      <path className="tape-jit" d={`M ${X(jit.low)} 36 H ${X(jit.high)}`} />
      <rect className="tape-body" x="14" y="46" width="332" height="26" />
      {marks.map((v) => <path key={v} className="tape-mark" d={`M ${X(v)} 72 v ${Number.isInteger(v) ? -26 : Number.isInteger(v * 2) ? -11 : -6}`} />)}
      {[1, 2, 3, 4].map((v) => <text key={v} className="tape-num" x={X(v) + 4} y="60">{v}</text>)}
      <path className="tape-fit" d={`M ${X(r.slope)} 29 V 72`} />
      <circle className="tape-pin" cx={X(r.slope)} cy="28" r="4" />
      {st.map((v, i) => <path key={i} className="tape-step" d={`M ${X(v)} 72 v 9`} />)}
      {lab.map((s) => <text key={s.v} className="tape-note" x={s.x} y="92" textAnchor="middle">{f2(s.v)}</text>)}
      <path className="tape-band" d={`M ${X(2)} 96 v 6 H ${X(3)} v -6`} />
      <path className="tape-pub" d={`M ${X(3)} 95 v 10`} />
    </svg>
  );
}

// Three ticks: the ground the edge covers in one early minute, then in one late minute.
// The late gap is k times the early one, so k near 1 draws even ticks.
function Pace({ k }) {
  const mid = 3 + 134 / (1 + k);
  return (
    <svg className="pace" viewBox="0 0 140 27" role="img" aria-label={`Ground covered in one early minute, then one late minute. The late gap is ${f2(k)} times the early one.`}>
      <path d={`M 3 7 H 137 M 3 1 V 13 M ${mid} 1 V 13 M 137 1 V 13`} />
      <text x={(3 + mid) / 2} y="25" textAnchor="middle">early</text>
      <text x={(mid + 137) / 2} y="25" textAnchor="middle">late</text>
    </svg>
  );
}

export default function Cloth({ r, fold, onFold, reduced, onPractice }) {
  const stage = useRef(null), canvas = useRef(null), cord = useRef(null), string = useRef(null), toggle = useRef(null);
  const hand = useRef(null), watchText = useRef(null), minuteText = useRef(null), speed = useRef(null), caption = useRef(null), legend = useRef(null), scrub = useRef(null);
  const S = useRef(null);
  const audio = useRef(null);
  const [sound, setSound] = useState(false);
  const [shown, setShown] = useState(FRONTS.length);
  const [brain, setBrain] = useState(fold >= 0.5); // which of the two numbers matches the cloth as it is now
  const [goal, setGoal] = useState(fold);
  const [pulled, setPulled] = useState(false); // tracing is offered once the cord has been down
  const [playing, setPlaying] = useState(false);
  const [wand, setWand] = useState({ mode: "off" });
  const soundRef = useRef(false), reducedRef = useRef(reduced), wandUI = useRef(setWand);
  soundRef.current = sound;
  reducedRef.current = reduced;

  const tick = (hz = 1900) => {
    const ac = audio.current;
    if (!ac || !soundRef.current) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = "square";
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + 0.05);
  };

  // Before the first paint, so nothing on the cloth is ever seen out of place
  useLayoutEffect(() => {
    const cv = canvas.current, ctx = cv.getContext("2d");
    const st = (S.current = {
      ctx, dpr: 1, L: null, g1: null, g2: null, raf: 0, last: 0, shown: -1, pulled: false,
      start: reducedRef.current ? -1e9 : performance.now(),
      // If nobody touches it, the cord pulls itself once after the first replay, holds, and lets go.
      auto: reducedRef.current ? 2 : 0, autoAt: 0,
      // The playhead. It runs once on arrival, then only when Play is pressed or the slider is moved.
      t: reducedRef.current ? END_MS : 0, playing: !reducedRef.current, settled: reducedRef.current, playShown: null,
      still: reducedRef.current, glim: { t: 0, depth: 0, left: reducedRef.current ? 0 : GLIM_MS }, // left: ms of glimmer still to run
      f: { x: fold, v: 0, target: fold, moving: false, soft: true },
      wand: { mode: "off", pins: [], pos: null, t0: 0, next: 1, from: null },
    });

    const finish = () => {
      const w = st.wand, pins = w.pins;
      const mx = pins.reduce((a, p) => a + p.p[0], 0), my = pins.reduce((a, p) => a + p.p[1], 0);
      const az = (Math.atan2(my, mx) * 180) / Math.PI;
      const ecc = pins.map((p) => Math.hypot(p.p[0], p.p[1]));
      const mid = Math.floor(ecc.length / 2);
      w.mode = "done";
      w.pos = null;
      if (!(ecc[mid] - ecc[0] > 0.3) || !(ecc.at(-1) - ecc[mid] > 0)) {
        wandUI.current({ mode: "done", problem: "The target has to keep moving out from the cross. Try again." });
        return;
      }
      // The same analyse() that measures Lashley's edges, on ten one-point edges along the thumb's own direction.
      const got = analyse(pins.map((_, i) => ({ minute: i + 1, points: [{ az_deg: az, ecc_deg: ecc[i] }] })));
      st.f.soft = true;
      st.f.target = 1;
      setGoal(1);
      onFold(1);
      wandUI.current({ mode: "done", eye: got.ratioDeg, cortex: got.ratioMm });
    };

    const frame = (now) => {
      st.raf = 0;
      const dt = Math.min(0.032, (now - st.last) / 1000 || 0.016);
      st.last = now;
      const s = st.f, w = st.wand;
      if (st.playing) {
        st.t += dt * 1000;
        if (st.t >= END_MS) { st.t = END_MS; st.playing = false; }
      }
      st.still = reducedRef.current;
      const gl = st.glim;
      if (st.still) gl.left = 0;
      if (st.playing) gl.left = st.still ? 0 : GLIM_MS - END_MS;
      gl.t += dt;
      gl.left = Math.max(0, gl.left - dt * 1000);
      gl.depth = GLIM_DEPTH * clamp(gl.left / 2000);
      if (reducedRef.current) { s.x = s.target; s.v = 0; }
      else {
        // A drag follows the thumb on a stiff spring. A press, or the cord's own pull, moves the cloth gently, with no overshoot.
        const [k, c] = s.soft ? [60, 15.5] : [330, 23];
        s.v += (k * (s.target - s.x) - c * s.v) * dt;
        s.x += s.v * dt;
        if (Math.abs(s.target - s.x) < 0.0006 && Math.abs(s.v) < 0.004) { s.x = s.target; s.v = 0; }
      }
      const since = now - st.start;
      if (st.auto === 0 && !st.playing && since >= AUTO_MS) {
        // Not while someone is reading further down the page
        if (reducedRef.current || st.t < END_MS || window.scrollY > st.L.H / 3) st.auto = 2;
        else { st.auto = 1; st.autoAt = now; s.soft = true; s.target = 1; setGoal(1); onFold(1); }
      } else if (st.auto === 1 && now >= st.autoAt + HOLD_MS) { st.auto = 2; s.soft = true; s.target = 0; setGoal(0); onFold(0); }
      const still = s.x === s.target;
      if (still && s.moving && (s.x === 0 || s.x === 1)) tick(900);
      s.moving = !still;

      if (w.mode === "run") {
        const el = (now - w.t0) / 1000;
        while (w.next <= RUN_S && el >= w.next) {
          w.pins.push({ p: Float32Array.from(mk(Math.max(0, (w.pos.x - st.L.fx) / st.L.kF), (st.L.fy - w.pos.y) / st.L.kF)) });
          w.next++;
          tick();
        }
        if (w.next > RUN_S) finish();
      }

      draw(st);

      // Things that sit on the cloth as plain elements
      const fc = clamp(s.x), t = now - st.start, sagging = clamp(s.x, -0.2, 1.2); // t: wall time since arrival, for the cord's one sway
      const sway = t > SWAY_MS && t < ARRIVE_MS ? 7 * Math.sin((t - SWAY_MS) / 150) * Math.exp(-(t - SWAY_MS) / 420) : 0;
      cord.current.style.transform = `translateY(${sagging * 9 * st.L.dip}px) rotate(${sway.toFixed(2)}deg)`;
      string.current.style.transform = `scaleY(${(26 + sagging * st.L.pull) / 26})`;
      const u = (t - (ARRIVE_MS - 800)) / 800;
      const hop = u > 0 && u < 1 ? 10 * Math.abs(Math.sin(u * 2 * Math.PI)) * (1 - u) : 0;
      toggle.current.style.transform = `translateY(${sagging * st.L.pull + hop}px)`;
      // The caption belongs to the eye end and the speed to the brain end
      for (const [el, v] of [[caption.current, 1 - clamp(fc / 0.3)], [legend.current, 1 - clamp(fc / 0.3)], [speed.current, clamp((fc - 0.62) / 0.38)]]) {
        el.style.opacity = v;
        el.style.visibility = v > 0 ? "visible" : "hidden";
      }
      const at = minuteAt(st.t);
      const run = w.mode === "run" ? (now - w.t0) / 1000 : 0;
      hand.current?.setAttribute("transform", `rotate(${(run * 36).toFixed(1)} 30 36)`);
      for (const [el, say] of [[watchText.current, `${Math.min(RUN_S, Math.floor(run))} s of ${RUN_S}`], [minuteText.current, `Minute ${Math.floor(at)} of ${M1}`]]) if (el && el.textContent !== say) el.textContent = say;
      const mark = at.toFixed(1);
      if (scrub.current.value !== mark) scrub.current.value = mark;
      if (scrub.current.getAttribute("aria-valuetext") !== `Minute ${Math.floor(at)} of ${M1}`) scrub.current.setAttribute("aria-valuetext", `Minute ${Math.floor(at)} of ${M1}`);
      if (st.playing !== st.playShown) { st.playShown = st.playing; setPlaying(st.playing); }
      const n = FRONTS.filter((fr) => st.t >= timeAt(fr.minute)).length;
      if (n !== st.shown) { st.shown = n; setShown(n); }
      if (fc >= 0.5 !== st.brain) { st.brain = fc >= 0.5; setBrain(st.brain); }
      if (!st.pulled && fc > 0.96) { st.pulled = true; setPulled(true); }

      if (s.x !== s.target || st.playing || w.mode === "run" || st.auto < 2 || (gl.left > 0 && s.x < 0.2)) st.raf = requestAnimationFrame(frame);
    };
    st.kick = () => { if (!st.raf) { st.last = performance.now(); st.raf = requestAnimationFrame(frame); } };
    st.finish = finish;

    const fit = () => {
      const b = stage.current.getBoundingClientRect();
      if (!b.width) return;
      st.dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(b.width * st.dpr);
      cv.height = Math.round(b.height * st.dpr);
      st.L = layout(b.width, b.height);
      st.L.dip = (4 * st.L.cord * (st.L.W - st.L.cord)) / st.L.W ** 2; // how much of the hem's sag there is where the cord hangs
      st.g1 = letters(ctx, st.L.s1, mk);
      st.g2 = letters(ctx, st.L.s2, unmap);
      for (const k of ["fx", "hem", "cap", "kx", "ky", "cord", "nx", "ny", "ns"]) stage.current.style.setProperty(`--${k}`, `${Math.round(st.L[k])}px`);
      st.kick();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage.current);
    document.fonts?.load(`500 100px "Jost Variable"`).then(fit, () => {});
    return () => { ro.disconnect(); cancelAnimationFrame(st.raf); audio.current?.close?.(); };
  }, []);

  // The handle under Fig. 1 moves the same cloth
  useEffect(() => {
    const st = S.current;
    if (st && st.f.target !== fold) { st.auto = 2; st.f.soft = Math.abs(fold - st.f.x) > 0.5; st.f.target = fold; setGoal(fold); st.kick(); }
  }, [fold]);

  const aim = (v, commit) => {
    const st = S.current;
    const next = reducedRef.current ? Math.round(v) : clamp(v);
    st.auto = 2;
    st.f.target = next;
    st.f.soft = !!commit && Math.abs(next - st.f.x) > 0.5;
    st.kick();
    if (commit) { setGoal(next); onFold(next); }
  };
  // A second press right away is a double click, and a press just as the cord pulls itself still means pull
  const lastFlip = useRef(-1e9);
  const flip = () => {
    const st = S.current, now = performance.now();
    if (now - lastFlip.current < 400) return;
    lastFlip.current = now;
    aim(st.f.target < 0.5 || (st.auto === 1 && now - st.autoAt < 900) ? 1 : 0, true);
  };

  // Cord: drag it down, tap it, or use the arrow keys
  const grab = useRef(null);
  const cordDown = (e) => { grab.current = { y: e.clientY, f: S.current.f.target, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); };
  const cordMove = (e) => {
    const g = grab.current;
    if (!g) return;
    if (Math.abs(e.clientY - g.y) > 5) g.moved = true;
    if (g.moved) aim(g.f + (e.clientY - g.y) / S.current.L.pull);
  };
  const cordUp = () => {
    const g = grab.current;
    if (!g) return;
    grab.current = null;
    if (g.moved) aim(S.current.f.target, true); else flip();
  };
  const cordKey = (e) => {
    const step = reducedRef.current ? 1 : 0.1, now = S.current.f.target;
    const to = { ArrowDown: now + step, ArrowRight: now + step, ArrowUp: now - step, ArrowLeft: now - step, Home: 0, End: 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); aim(to, true); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); }
  };

  // Cloth: drag sideways to stretch it. With the wand out, the drag moves the target instead.
  const at = (e) => { const b = canvas.current.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const startRun = (from) => {
    const st = S.current, w = st.wand;
    st.f.x = st.f.target = 0;
    st.f.v = 0;
    Object.assign(w, { mode: "run", pins: [], next: 1, t0: performance.now(), from, pos: { x: st.L.fx, y: st.L.fy } });
    setWand({ mode: "run" });
    if (!from) canvas.current.focus(); // the button that started it goes away, and the arrow keys have to land somewhere
    st.kick();
  };
  const clothDown = (e) => {
    const st = S.current, w = st.wand;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (w.mode === "ready") { startRun(at(e)); return; }
    if (w.mode === "off") grab.current = { x: e.clientX, f: st.f.target, cloth: true };
  };
  const clothMove = (e) => {
    const st = S.current, w = st.wand;
    if (w.mode === "run" && w.from) {
      const p = at(e);
      w.pos = { x: clamp(st.L.fx + p.x - w.from.x, st.L.fx, st.L.W - 4), y: clamp(st.L.fy + p.y - w.from.y, 4, st.L.hem - 4) };
      return;
    }
    const g = grab.current;
    if (g?.cloth && Math.abs(e.clientX - g.x) > 4) { g.moved = true; aim(g.f + (e.clientX - g.x) / (Math.min(st.L.W, 760) * 0.62)); }
  };
  const clothUp = () => {
    const st = S.current, w = st.wand;
    if (w.mode === "run" && w.from) {
      Object.assign(w, { mode: "ready", pins: [], pos: null });
      setWand({ mode: "ready", note: "Keep your thumb down for the whole ten seconds." });
      st.kick();
      return;
    }
    const g = grab.current;
    grab.current = null;
    if (g?.cloth && g.moved) aim(st.f.target, true);
  };
  // Keyboard run: the arrow keys move the target while the stopwatch runs
  const stageKey = (e) => {
    const st = S.current, w = st.wand;
    if (w.mode !== "run" || w.from) return;
    const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const k = st.L.kF * 0.4;
    w.pos = { x: clamp(w.pos.x + d[0] * k, st.L.fx, st.L.W - 4), y: clamp(w.pos.y + d[1] * k, 4, st.L.hem - 4) };
  };

  const takeWand = () => {
    const st = S.current;
    st.auto = 2;
    Object.assign(st.wand, { mode: "ready", pins: [], pos: null });
    st.f.soft = true;
    st.f.target = 0;
    setGoal(0);
    onFold(0);
    setWand({ mode: "ready" });
    stage.current.scrollIntoView({ block: "start" });
    st.kick();
  };
  const dropWand = () => {
    const st = S.current;
    Object.assign(st.wand, { mode: "off", pins: [], pos: null });
    setWand({ mode: "off" });
    st.kick();
  };
  // The clock: Play runs the minutes once and stops at 15. The slider holds any minute still.
  const run = (from) => { const st = S.current; st.auto = 2; st.t = from; st.settled = reducedRef.current; st.playing = true; st.kick(); };
  const playPause = () => {
    const st = S.current;
    if (st.playing) { st.auto = 2; st.playing = false; st.settled = true; st.kick(); }
    else run(st.t >= timeAt(M1) ? 0 : st.t);
  };
  const seek = (e) => { const st = S.current; st.auto = 2; st.t = timeAt(Number(e.target.value)); st.playing = false; st.settled = true; st.kick(); };
  const flipSound = () => {
    if (!sound && !audio.current) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) audio.current = new AC(); }
    audio.current?.resume?.();
    setSound(!sound);
  };

  const trace = () => { S.current.auto = 2; onPractice(); };

  const live = FRONTS[Math.max(0, shown - 1)];
  const off = wand.mode === "off";
  return (
    <>
      <div className={off ? "stage" : "stage wanding"} id="cloth" ref={stage} onKeyDown={stageKey}>
        <div className="cloth">
          <canvas ref={canvas} role="img" tabIndex={-1} onPointerDown={clothDown} onPointerMove={clothMove} onPointerUp={clothUp} onPointerCancel={clothUp}
            aria-label={`Black cloth with stitched rings. Lashley's five timed edges are pinned to it, ${brain ? "stretched onto a flat map of the visual cortex, where the speed does not build up" : "as he saw them, moving faster later on. A zigzag drawn as an illustration rides on the newest edge"}.`} />
          <h1 id="hook-title" className="sr">{brain ? "The wave underneath does not." : "The zigzag speeds up."}</h1>
          <span className="sr" role="status">{shown ? `minute ${live.minute}` : ""}</span>

          <p className="name">Aura Speed</p>
          <p className="caption" ref={caption}>In a migraine aura, a shimmering zigzag can grow across your sight for minutes.</p>
          <div className="legend" ref={legend}>
            <p><svg viewBox="0 0 34 14" aria-hidden="true"><path d="M 2 12 L 8 3 L 13 11 L 20 3 L 25 11 L 32 2" /></svg><b>Zigzag:</b> an illustration.</p>
            <p><svg viewBox="0 0 34 14" aria-hidden="true">{[3, 10, 17, 24, 31].map((x) => <circle key={x} cx={x} cy="7" r="2.6" />)}</svg><b>Dots:</b> Karl Lashley's drawings of his own aura, 1941.</p>
          </div>
          <p className="speed" ref={speed}>
            <span className="n">{r.slope.toFixed(1)}</span> <span className="u">mm per minute</span>{" "}
            <span className="b">On the visual cortex, {r.v1Band[0].toFixed(1)} to {r.v1Band[1].toFixed(1)} by brain size.</span>
          </p>

          {(wand.mode === "ready" || wand.mode === "run") && <p className="watch">
            <svg viewBox="0 0 60 66" aria-hidden="true">
              <path className="w-line" d="M 30 10 V 4 M 24 4 H 36" />
              <circle className="w-line" cx="30" cy="36" r="25" />
              {Array.from({ length: 12 }, (_, i) => <path key={i} className="w-mark" transform={`rotate(${i * 30} 30 36)`} d="M 30 14 v 4" />)}
              <path ref={hand} className="w-hand" d="M 30 36 V 16" />
              <circle className="w-hub" cx="30" cy="36" r="2.2" />
            </svg>
            <span ref={watchText} />
          </p>}

          <div
            id="fold" ref={cord} className="cord" role="slider" tabIndex={0}
            aria-label="Pull the cord: from what he saw to his visual cortex" aria-orientation="vertical" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(goal * 100)}
            aria-valuetext={goal === 0 ? "visual field" : goal === 1 ? "visual cortex" : `${Math.round(goal * 100)} percent stretched`}
            onPointerDown={cordDown} onPointerMove={cordMove} onPointerUp={cordUp} onPointerCancel={cordUp} onKeyDown={cordKey}
          >
            <span className="string" ref={string} />
            <span className={goal < 0.5 ? "toggle down" : "toggle"} ref={toggle} />
          </div>
          {off && (
            <div className="beside">
              <button type="button" className={goal < 0.5 ? "chip main" : "chip"} onClick={flip}>{goal < 0.5 ? "Pull the cord" : "Let the cord go"}</button>
              {pulled && <button type="button" className={goal < 0.5 ? "chip then" : "chip main then"} onClick={trace}>Trace it yourself</button>}
            </div>
          )}

          {!off && (
            <div className="turn">
              <div role="status">
                {wand.mode === "ready" && <p><b>Your turn.</b> Drag the white target out from the cross for ten seconds, as steady as you can. {wand.note}</p>}
                {wand.mode === "run" && <p><b>Keep going.</b> A hollow pin drops under your thumb at every tick.</p>}
                {wand.mode === "done" && wand.problem && <p>{wand.problem}</p>}
                {wand.mode === "done" && !wand.problem && (
                  <p>
                    <b>Your thumb, not an aura.</b> Late speed over early: {f2(wand.eye)}× as you see it, {f2(wand.cortex)}× on the cortex.
                    Lashley's aura: {f2(r.ratioDeg)}× and {f2(r.ratioMm)}×.{" "}
                    {wand.cortex < r.ratioMm - 0.15 ? "On the cortex a steady thumb slows down a lot. To match the aura, speed up as you go." : wand.cortex > 1.1 ? "Your thumb sped up even on the cortex. His aura did not." : "Close to the pace of his aura."}
                  </p>
                )}
              </div>
              <p className="row">
                {wand.mode === "ready" && <button type="button" className="chip" onClick={() => startRun(null)}>Start with arrow keys</button>}
                {wand.mode === "done" && <button type="button" className="chip" onClick={takeWand}>Try again</button>}
                <button type="button" className="chip" onClick={dropWand}>Put the wand away</button>
              </p>
            </div>
          )}

          <p className="safe">A teaching tool, not a diagnosis. Face droop, weak arm, slurred speech: call emergency services. <a href="#urgent-title">Full list</a></p>
        </div>
      </div>

      <div className="below under" role="group" aria-labelledby="ratio-title">
        <h2 id="ratio-title">How much it speeds up</h2>
        <div className="duo">
          <p className={brain ? "cell" : "cell on"}>
            <span className="lab">As he saw it</span>
            <span className="x">{f2(r.ratioDeg)}×</span>
            <Pace k={r.ratioDeg} />
            <span className="what">It speeds up.</span>
          </p>
          <p className={brain ? "cell on" : "cell"}>
            <span className="lab">On the cortex map</span>
            <span className="x">{f2(r.ratioMm)}×</span>
            <Pace k={r.ratioMm} />
            <span className="what">No speed-up.</span>
          </p>
        </div>
        <p className="also">
          <b>Is it like this for everyone? No.</b> I measured two more people's timed drawings, and on the brain map their waves slowed down more than his. <a href="#people-title">See all three people</a>
        </p>
        <div className="scrub">
          <button type="button" className="chip" onClick={playPause}>{playing ? "Pause" : "Play"}</button>
          <input ref={scrub} type="range" min="0" max={M1} step="0.1" defaultValue={M1} onChange={seek} aria-label={`Minute of the aura, 0 to ${M1}`} />
          <span ref={minuteText} aria-hidden="true" />
        </div>
        <div className="row">
          <a className="chip" href="#trace">Trace your own aura</a>
          <button type="button" className="chip" onClick={takeWand}>Ten second thumb game</button>
          <button type="button" className="switch" role="switch" aria-checked={sound} onClick={flipSound}>
            Ticking sound <span className="track" aria-hidden="true"><span className="knob" /></span> <span className="state">{sound ? "on" : "off"}</span>
          </button>
        </div>
      </div>
    </>
  );
}
