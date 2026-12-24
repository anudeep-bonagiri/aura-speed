import React, { useEffect, useMemo, useState } from "react";
import lashley from "./data/lashley1941.json";
import { analyse, jitterTest, toCortex } from "./lib/aura.js";

const COLORS = ["#ffd166", "#f4a259", "#ef6f6c", "#c77dff", "#56cfe1"];
const STEP_MS = 1400;
const f2 = (n) => n.toFixed(2);

function polyline(points, map) {
  return points.map((p) => map(p).join(",")).join(" ");
}

function VisualField({ shown }) {
  // Right half of the visual field. 20 px per degree, fixation at (20, 200).
  const at = (ecc, az) => [20 + ecc * 20 * Math.cos((az * Math.PI) / 180), 200 - ecc * 20 * Math.sin((az * Math.PI) / 180)];
  return (
    <svg viewBox="0 0 380 560" role="img" aria-labelledby="vf-title">
      <title id="vf-title">Visual field, right half. The edge of the aura at each drawn time.</title>
      {[1, 5, 10, 15].map((e) => (
        <g key={e}>
          <path className="grid" d={`M ${at(e, 90)} A ${e * 20} ${e * 20} 0 0 1 ${at(e, -90)}`} />
          <text className="tick" x={at(e, 90)[0] + 3} y={Math.max(at(e, 90)[1] - 3, 10)}>{e}°</text>
        </g>
      ))}
      {[-90, -45, 0, 45, 90].map((a) => <line key={a} className="grid" x1="20" y1="200" x2={at(18, a)[0]} y2={at(18, a)[1]} />)}
      <path className="cross" d="M 12 200 H 28 M 20 192 V 208" />
      {lashley.fronts.slice(0, shown).map((f, i) => (
        <g key={f.minute}>
          <polyline className="front" stroke={COLORS[i]} points={polyline(f.points, (p) => at(p.ecc_deg, p.az_deg))} />
          <text className="label" fill={COLORS[i]} x={at(f.points[0].ecc_deg, -58)[0] - 4} y={at(f.points[0].ecc_deg, -58)[1] + 16}>{f.minute}</text>
        </g>
      ))}
    </svg>
  );
}

function Cortex({ shown }) {
  // Flat V1 map. 6 px per mm, foveal end at (20, 150). Lower visual field maps to the upper part.
  const at = (ecc, az) => { const w = toCortex(ecc, az); return [20 + w.x * 6, 150 + w.y * 6]; };
  const ray = (az) => Array.from({ length: 60 }, (_, i) => at((18 * i * i) / 3481, az).join(",")).join(" ");
  const ring = (e) => Array.from({ length: 37 }, (_, i) => at(e, -90 + i * 5).join(",")).join(" ");
  return (
    <svg viewBox="0 0 400 300" role="img" aria-labelledby="cx-title">
      <title id="cx-title">Flat map of the primary visual cortex. The same edges, mapped from the visual field.</title>
      {[-90, -45, 0, 45, 90].map((a) => <polyline key={a} className="grid" points={ray(a)} />)}
      {[1, 5, 10, 15].map((e) => (
        <g key={e}>
          <polyline className="grid" points={ring(e)} />
          <text className="tick" x={at(e, 0)[0] + 3} y={at(e, 0)[1] - 3}>{e}°</text>
        </g>
      ))}
      <path className="axis" d="M 20 285 H 380" />
      {[0, 10, 20, 30, 40, 50, 60].map((m) => <text key={m} className="tick" x={20 + m * 6} y="297" textAnchor="middle">{m}</text>)}
      {lashley.fronts.slice(0, shown).map((f, i) => (
        <polyline key={f.minute} className="front" stroke={COLORS[i]} points={polyline(f.points, (p) => at(p.ecc_deg, p.az_deg))} />
      ))}
    </svg>
  );
}

function Plot({ r, shown, title, ys, unit, line }) {
  const max = Math.max(...ys) * 1.1;
  const X = (t) => 40 + (t - 4) * 26;
  const Y = (v) => 150 - (v / max) * 135;
  return (
    <svg viewBox="0 0 340 180" role="img" aria-label={title}>
      <path className="axis" d="M 40 15 V 150 H 335" />
      {r.t.map((t) => <text key={t} className="tick" x={X(t)} y="165" textAnchor="middle">{t}</text>)}
      <text className="tick" x="335" y="178" textAnchor="end">minutes</text>
      <text className="tick" x="4" y="12">{unit}</text>
      <text className="tick" x="36" y={Y(ys[ys.length - 1]) + 4} textAnchor="end">{ys[ys.length - 1].toFixed(0)}</text>
      {line && shown >= r.t.length && (
        <line className="fit" x1={X(4)} y1={Y(r.intercept + r.slope * 4)} x2={X(15.5)} y2={Y(r.intercept + r.slope * 15.5)} />
      )}
      {!line && <polyline className="grid" points={r.t.slice(0, shown).map((t, i) => `${X(t)},${Y(ys[i])}`).join(" ")} />}
      {r.t.slice(0, shown).map((t, i) => <circle key={t} cx={X(t)} cy={Y(ys[i])} r="5" fill={COLORS[i]} />)}
    </svg>
  );
}

export default function App() {
  const r = useMemo(() => analyse(lashley.fronts), []);
  const jit = useMemo(() => jitterTest(lashley.fronts, 0.5, 1000), []);
  const n = lashley.fronts.length;
  const [shown, setShown] = useState(n);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (shown >= n) { setPlaying(false); return; }
    const id = setTimeout(() => setShown((s) => s + 1), STEP_MS);
    return () => clearTimeout(id);
  }, [playing, shown, n]);

  const play = () => { setShown(1); setPlaying(true); };
  const done = shown >= n;

  return (
    <main>
      <header>
        <h1>Aura Speed</h1>
        <p className="lead">
          A migraine aura is a slow wave of activity crossing the part of the brain that handles sight.
          You see its edge as a zigzag that grows and seems to speed up.
          On the brain's surface the same wave moves at a steady walk of a few millimetres a minute.
        </p>
      </header>

      <aside className="urgent" aria-labelledby="urgent-title">
        <h2 id="urgent-title">Get urgent help now if</h2>
        <ul>
          <li>one side of the face droops, or an arm or leg goes weak or numb</li>
          <li>speech is slurred or words will not come</li>
          <li>sight is lost suddenly, like a curtain, with no moving edge</li>
          <li>this is the worst headache of your life, or it came on in seconds</li>
        </ul>
        <p>This page teaches and measures. It cannot tell you whether an episode is migraine.</p>
      </aside>

      <section aria-labelledby="replay-title">
        <h2 id="replay-title">Replay: Karl Lashley's own aura, drawn in 1941</h2>
        <p>
          Lashley, a neuroscientist, sketched the edge of his aura with the minute written beside it.
          The five edges below were measured from the redrawn figure in Dahlem and Hadjikhani 2009.
        </p>
        <p>
          <button type="button" onClick={play} disabled={playing}>{playing ? "Playing" : "Play the five drawings"}</button>
          <span className="status" role="status">Showing {shown} of {n}. Minute {lashley.fronts[shown - 1].minute}.</span>
        </p>
        <div className="panels">
          <figure>
            <figcaption>What he saw (degrees from where he was looking)</figcaption>
            <VisualField shown={shown} />
            <Plot r={r} shown={shown} ys={r.deg} unit="degrees" title="Edge position in the visual field against time. The gaps grow." />
            <p className="note">The edge covers {f2(r.ratioDeg)} times more ground per minute late on than early on.</p>
          </figure>
          <figure>
            <figcaption>Same edges on a flat map of the visual cortex (mm)</figcaption>
            <Cortex shown={shown} />
            <Plot r={r} shown={shown} ys={r.mm} unit="mm" line title="Edge position on the cortex against time, with a straight-line fit." />
            <p className="note">On the cortex that ratio is {f2(r.ratioMm)}. The speed does not build up.</p>
          </figure>
        </div>

        <div className={done ? "readout" : "readout dim"} aria-live="polite">
          <p className="big">{f2(r.v1Band[0])} to {f2(r.v1Band[1])} mm per minute</p>
          <p>
            Straight-line fit: {f2(r.slope)} mm per minute on the reference map, R² {r.r2.toFixed(3)}.
            The range covers how much the size of this brain area differs between people.
          </p>
          <svg viewBox="0 0 600 60" role="img" aria-label={`Speed scale from 0 to 6 mm per minute. This measurement ${f2(r.v1Band[0])} to ${f2(r.v1Band[1])}. Published 2 to 3 and about 3.`}>
            <path className="axis" d="M 20 40 H 580" />
            {[0, 1, 2, 3, 4, 5, 6].map((v) => <text key={v} className="tick" x={20 + v * 93.3} y="56" textAnchor="middle">{v}</text>)}
            <rect className="pub" x={20 + 2 * 93.3} y="24" width={93.3} height="14" />
            <rect className="band" x={20 + r.v1Band[0] * 93.3} y="8" width={(r.v1Band[1] - r.v1Band[0]) * 93.3} height="14" />
            <rect className="jit" x={20 + jit.low * 93.3} y="8" width={Math.max((jit.high - jit.low) * 93.3, 2)} height="14" />
          </svg>
          <ul className="key">
            <li><span className="sw band" /> This measurement across brain sizes</li>
            <li><span className="sw jit" /> If every traced point is off by up to half a degree: {f2(jit.low)} to {f2(jit.high)}</li>
            <li><span className="sw pub" /> Published: 2 to 3 (Hansen 2013), about 3 (Dahlem 2009)</li>
          </ul>
        </div>
      </section>

      <section aria-labelledby="table-title">
        <h2 id="table-title">The numbers</h2>
        <table>
          <thead><tr><th scope="col">Minute</th><th scope="col">Visual field (degrees)</th><th scope="col">Cortex (mm)</th></tr></thead>
          <tbody>
            {r.t.map((t, i) => <tr key={t}><td>{t}</td><td>{f2(r.deg[i])}</td><td>{f2(r.mm[i])}</td></tr>)}
          </tbody>
        </table>
        <h3>Limits</h3>
        <ul>
          <li>One person, five drawings. The steps between drawings are uneven: the fit is good, not perfect.</li>
          <li>The map is an average, flat model of one brain area (V1). Real brains are folded and differ in size.</li>
          <li>Only the part of each edge where all five drawings are clearly separate was measured ({lashley.fronts[0].points[0].az_deg}° to {lashley.fronts[0].points.at(-1).az_deg}° polar angle).</li>
          <li>The half-degree test nudges each point on its own. An error shared by a whole drawing would move the answer more.</li>
        </ul>
      </section>

      <section aria-labelledby="trace-title">
        <h2 id="trace-title">Trace your own aura</h2>
        <p>Not built yet. Nothing on this page records or stores anything.</p>
      </section>

      <footer>
        <h2>Sources</h2>
        <ul>
          <li>Lashley KS (1941). Patterns of cerebral integration indicated by the scotomas of migraine. Arch Neurol Psychiatry 46: 331-339.</li>
          <li><a href="https://doi.org/10.1371/journal.pone.0005007">Dahlem MA, Hadjikhani N (2009). PLoS ONE 4(4): e5007</a>. Open access, CC BY. Source of the outlines, the map formula and its constants (A = 17.3, E2 = 0.75, attributed there to Horton and Hoyt 1991).</li>
          <li><a href="https://doi.org/10.1001/archopht.1991.01080060080030">Horton JC, Hoyt WF (1991). Arch Ophthalmol 109: 816-824</a>.</li>
          <li><a href="https://doi.org/10.1167/3.10.1">Dougherty RF et al. (2003). J Vis 3(10): 586-598</a>. V1 size varies by about a factor of 2.5.</li>
          <li><a href="https://doi.org/10.1093/brain/awt309">Hansen JM et al. (2013). Brain 136: 3589-3595</a>. Cortical speed of 2 to 3 mm per minute.</li>
        </ul>
      </footer>
    </main>
  );
}
