import React, { useRef } from "react";
import lashley from "./data/lashley1941.json";
import { toCortex } from "./lib/aura.js";

// One sheet, two coordinate sets. Every point is drawn at a straight blend between
// its place in the visual field (f = 0) and its place on the flat V1 map (f = 1).
// The sheet is 400 by 400: the chart takes the top 344, the ruler the strip below.
const CHART_H = 344;
const FIELD = { x: 30, y: 90, k: 17.3 }; // px per degree. Cropped to the part Lashley drew in.
const CORTEX = { x: 28, y: 172, k: 6.4 }; // px per mm. The whole half map out to 20 degrees.
const MAX_ECC = 20;
const MAJOR_RINGS = [1, 5, 10, 15, 20];
const RINGS = Array.from({ length: MAX_ECC }, (_, i) => i + 1);
const SPOKES = Array.from({ length: 13 }, (_, i) => -90 + i * 15);
const RULER = { x0: 14, x1: 262, y: 374 };
// Which traced point carries each minute number. Staggered so the 7 and the 9 do not touch.
const LABEL_AT = [2, 6, 0, 2, 2];

function place(ecc, az, f) {
  const a = (az * Math.PI) / 180;
  const fx = FIELD.x + ecc * Math.cos(a) * FIELD.k;
  const fy = FIELD.y - ecc * Math.sin(a) * FIELD.k;
  if (f === 0) return [fx, fy];
  // Same way up as the visual field, as in Dahlem and Hadjikhani 2009, Figure 1(b).
  const w = toCortex(ecc, az);
  const cx = CORTEX.x + w.x * CORTEX.k;
  const cy = CORTEX.y - w.y * CORTEX.k;
  return [fx + (cx - fx) * f, fy + (cy - fy) * f];
}

const join = (list) => list.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
const ring = (e, f) => Array.from({ length: 37 }, (_, i) => place(e, -90 + i * 5, f));
const spoke = (az, f, to = MAX_ECC) => Array.from({ length: 41 }, (_, i) => place((to * i * i) / 1600, az, f));

export default function Chart({ f, shown, r, titleId, title, onFold, reduced }) {
  const drag = useRef(null);
  const fronts = lashley.fronts;
  const t = r.t;
  const last = t.length - 1;

  // Ruler: where each outline sits between the first and the last, in this drawing.
  const norm = (y) => y.map((v) => (v - y[0]) / (y[last] - y[0]));
  const nd = norm(r.deg);
  const nm = norm(r.mm);
  const pos = nd.map((v, i) => v + (nm[i] - v) * f);
  const rx = (v) => RULER.x0 + v * (RULER.x1 - RULER.x0);

  const down = (e) => {
    if (!onFold) return;
    drag.current = { x: e.clientX, f, w: e.currentTarget.getBoundingClientRect().width };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const next = Math.min(1, Math.max(0, d.f + ((e.clientX - d.x) / d.w) * 1.25));
    onFold(reduced ? Math.round(next) : next);
  };
  const up = () => { drag.current = null; };

  const centre = [...spoke(-90, f, 1), ...ring(1, f), ...spoke(90, f, 1).reverse()];
  const fix = place(0, 0, f);

  return (
    <svg
      viewBox="0 0 400 400"
      role="img"
      aria-labelledby={titleId}
      className={onFold ? "chart drag" : "chart"}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <title id={titleId}>{title}</title>
      <defs>
        <clipPath id={`${titleId}-clip`}><rect x="0" y="0" width="400" height={CHART_H} /></clipPath>
      </defs>
      <g clipPath={`url(#${titleId}-clip)`}>
        <polygon className="centre" points={join(centre)} />
        {RINGS.map((e) => (
          <polyline key={e} className={MAJOR_RINGS.includes(e) ? "rule major" : "rule"} points={join(ring(e, f))} />
        ))}
        {SPOKES.map((a) => (
          <polyline key={a} className={a % 45 === 0 ? "rule major" : "rule"} points={join(spoke(a, f))} />
        ))}
        {MAJOR_RINGS.map((e) => {
          const p = place(e, 0, f);
          const tight = p[0] > 368;
          // On the cortex the 15 degree ring sits too close to the 20 degree edge to carry a label.
          const fade = e === 15 ? Math.max(0, 1 - 2 * f) : 1;
          return <text key={e} className="deg" opacity={fade} x={tight ? Math.min(p[0] - 3, 394) : p[0] + 4} y={tight ? p[1] + 19 : p[1] - 5} textAnchor={tight ? "end" : "start"}>{e}°</text>;
        })}
        <path className="fix" d={`M ${fix[0] - 6} ${fix[1]} h 12 M ${fix[0]} ${fix[1] - 6} v 12`} />
        {fronts.slice(0, shown).map((fr, i) => {
          const pts = fr.points.map((p) => place(p.ecc_deg, p.az_deg, f));
          // The minute sits inside the crescent: between this edge and the one before it.
          const at = LABEL_AT[i] ?? 2;
          const here = fr.points[at];
          const before = i === 0 ? here.ecc_deg * 0.5 : fronts[i - 1].points[at].ecc_deg;
          const lab = place((here.ecc_deg + before) / 2, here.az_deg, f);
          return (
            <g key={fr.minute}>
              <polyline className={i === shown - 1 ? "front live" : "front"} points={join(pts)} />
              <text className="minute" x={lab[0]} y={lab[1] + 5} textAnchor="middle">{fr.minute}</text>
            </g>
          );
        })}
        <text className="where" x="392" y="22" textAnchor="end" opacity={Math.max(0, 1 - 2 * f)}>Visual field, right half</text>
        <text className="where" x="392" y="22" textAnchor="end" opacity={Math.max(0, 2 * f - 1)}>Visual cortex, flat V1 map</text>
        <g opacity={f}>
          <path className="scale" d={`M 14 334 v -5 h ${10 * CORTEX.k} v 5`} />
          <text className="deg" x={14 + 5 * CORTEX.k} y="323" textAnchor="middle">10 mm</text>
        </g>
      </g>

      <path className="sheet-rule" d={`M 0 ${CHART_H} H 400`} />
      <path className="scale" d={`M ${RULER.x0} ${RULER.y} H ${RULER.x1}`} />
      {t.map((m, i) => (
        <g key={m}>
          <path className="pace" d={`M ${rx((m - t[0]) / (t[last] - t[0]))} ${RULER.y} v 7`} />
          {i < shown && (
            <>
              <path className={i === shown - 1 ? "tick live" : "tick"} d={`M ${rx(pos[i])} ${RULER.y} v -9`} />
              <text className="ruler-min" x={rx(pos[i])} y={RULER.y - 12} textAnchor="middle">{m}</text>
            </>
          )}
        </g>
      ))}
      <text className="deg" x={RULER.x0} y="396">lower ticks: a steady pace</text>
      <text className="now" x="392" y="372" textAnchor="end">minute {fronts[shown - 1].minute}</text>
      <text className="deg" x="392" y="396" textAnchor="end">edge {shown} of {fronts.length}</text>
    </svg>
  );
}
