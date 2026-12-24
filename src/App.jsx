import React, { useEffect, useMemo, useRef, useState } from "react";
import lashley from "./data/lashley1941.json";
import { analyse, jitterTest, steps, fitLine } from "./lib/aura.js";
import Chart from "./Chart.jsx";
import Trace from "./Trace.jsx";

const STEP_MS = 1400;
const FOLD_MS = 900;
const f1 = (n) => n.toFixed(1);
const f2 = (n) => n.toFixed(2);
const media = (q) => typeof window !== "undefined" && window.matchMedia(q).matches;

function FoldControl({ id, f, setF, go, reduced, children }) {
  const cortex = f >= 0.5;
  return (
    <div className={children ? "fold with-play" : "fold"}>
      <label className="fold-label" htmlFor={id}>Unfold: eye to brain</label>
      <input
        id={id}
        type="range"
        min="0"
        max="1"
        step={reduced ? 1 : 0.01}
        value={f}
        onChange={(e) => setF(Number(e.target.value))}
        aria-valuetext={f === 0 ? "visual field" : f === 1 ? "visual cortex" : `${Math.round(f * 100)} percent unfolded`}
      />
      {children}
      <div className="ends">
        <button type="button" className={cortex ? "end" : "end on"} onClick={() => go(0)} aria-pressed={f === 0}>eye: visual field</button>
        <button type="button" className={cortex ? "end on" : "end"} onClick={() => go(1)} aria-pressed={f === 1}>brain: visual cortex</button>
      </div>
    </div>
  );
}

function StepBars({ r, f }) {
  const t = r.t;
  const last = t.length - 1;
  const sd = steps(t, r.deg);
  const sm = steps(t, r.mm);
  // Each end is drawn in units of its own average speed, so the two sets of bars share one height scale.
  const avg = (y) => (y[last] - y[0]) / (t[last] - t[0]);
  const fitDeg = fitLine(t, r.deg).slope;
  const h = sd.map((v, i) => v / avg(r.deg) + (sm[i] / avg(r.mm) - v / avg(r.deg)) * f);
  const fit = fitDeg / avg(r.deg) + (r.slope / avg(r.mm) - fitDeg / avg(r.deg)) * f;
  const cortex = f >= 0.5;
  const X = (m) => 30 + (m - t[0]) * 34;
  const Y = (v) => 150 - v * 62;
  const label = `Speed between neighbouring drawings. Visual field: ${sd.map(f2).join(", ")} degrees per minute. Cortex: ${sm.map(f2).join(", ")} mm per minute, fitted line ${f2(r.slope)}.`;
  return (
    <svg viewBox="0 26 440 154" role="img" aria-label={label}>
      {h.map((v, i) => (
        <g key={t[i]}>
          <rect className="bar" x={X(t[i]) + 1} y={Y(v)} width={X(t[i + 1]) - X(t[i]) - 2} height={150 - Y(v)} />
          <text className="bar-n" x={(X(t[i]) + X(t[i + 1])) / 2} y="143" textAnchor="middle">{f2(cortex ? sm[i] : sd[i])}</text>
        </g>
      ))}
      <path className="fit" d={`M 24 ${Y(fit)} H 376`} />
      <text className="deg" x="381" y={Y(fit) + 4}>fit {f2(cortex ? r.slope : fitDeg)}</text>
      <path className="scale" d="M 24 150 H 376" />
      {t.map((m) => <text key={m} className="deg" x={X(m)} y="165" textAnchor="middle">{m}</text>)}
      <text className="deg" x="376" y="178" textAnchor="end">minutes</text>
      <text className="deg" x="24" y="40">{cortex ? "mm per minute, on the cortex" : "degrees per minute, in the visual field"}</text>
    </svg>
  );
}

function Plot({ r, shown, title, ys, unit, line }) {
  const max = Math.max(...ys) * 1.1;
  const X = (t) => 40 + (t - 4) * 26;
  const Y = (v) => 150 - (v / max) * 135;
  return (
    <svg viewBox="0 0 340 180" role="img" aria-label={title}>
      <path className="scale" d="M 40 15 V 150 H 335" />
      {r.t.map((t) => <text key={t} className="deg" x={X(t)} y="165" textAnchor="middle">{t}</text>)}
      <text className="deg" x="335" y="178" textAnchor="end">minutes</text>
      <text className="deg" x="4" y="12">{unit}</text>
      <text className="deg" x="36" y={Y(ys[ys.length - 1]) + 4} textAnchor="end">{ys[ys.length - 1].toFixed(0)}</text>
      {line && shown >= r.t.length && (
        <line className="fit" x1={X(4)} y1={Y(r.intercept + r.slope * 4)} x2={X(15.5)} y2={Y(r.intercept + r.slope * 15.5)} />
      )}
      {!line && <polyline className="join" points={r.t.slice(0, shown).map((t, i) => `${X(t)},${Y(ys[i])}`).join(" ")} />}
      {r.t.slice(0, shown).map((t, i) => (
        <circle key={t} className={i === shown - 1 ? "dot live" : "dot"} cx={X(t)} cy={Y(ys[i])} r={i === shown - 1 ? 5.5 : 4} />
      ))}
    </svg>
  );
}

function SpeedScale({ r, jit }) {
  const X = (v) => 12 + (v - 1) * 76;
  return (
    <svg
      className="speed-scale"
      viewBox="0 0 252 56"
      role="img"
      aria-label={`Speed scale from 1 to 4 mm per minute. Fit ${f2(r.slope)}. Across V1 sizes ${f2(r.v1Band[0])} to ${f2(r.v1Band[1])}. Tracing jitter ${f2(jit.low)} to ${f2(jit.high)}. Published 2 to 3 and about 3.`}
    >
      <defs>
        <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path className="hatch-line" d="M 0 0 V 5" />
        </pattern>
      </defs>
      <rect fill="url(#hatch)" x={X(2)} y="2" width={X(3) - X(2)} height="32" />
      <path className="pub-three" d={`M ${X(3)} 0 V 36`} />
      <rect className="band" x={X(r.v1Band[0])} y="9" width={X(r.v1Band[1]) - X(r.v1Band[0])} height="18" />
      <rect className="jit" x={X(jit.low)} y="13" width={Math.max(X(jit.high) - X(jit.low), 2)} height="10" />
      <path className="scale" d="M 12 36 H 240" />
      {[1, 2, 3, 4].map((v) => (
        <g key={v}>
          <path className="scale" d={`M ${X(v)} 36 v 4`} />
          <text className="deg" x={X(v)} y="53" textAnchor="middle">{v}</text>
        </g>
      ))}
    </svg>
  );
}

export default function App() {
  const r = useMemo(() => analyse(lashley.fronts), []);
  const jit = useMemo(() => jitterTest(lashley.fronts, 0.5, 1000), []);
  const n = lashley.fronts.length;
  const [shown, setShown] = useState(n);
  const [playing, setPlaying] = useState(false);
  // Phone opens on the visual field. Laptop shows both ends side by side, so the folding panel opens on the cortex.
  const [f, setFRaw] = useState(() => (media("(min-width: 900px)") ? 1 : 0));
  const [reduced, setReduced] = useState(() => media("(prefers-reduced-motion: reduce)"));
  const tween = useRef(0);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    if (!playing) return;
    if (shown >= n) { setPlaying(false); return; }
    const id = setTimeout(() => setShown((s) => s + 1), STEP_MS);
    return () => clearTimeout(id);
  }, [playing, shown, n]);

  useEffect(() => () => cancelAnimationFrame(tween.current), []);

  const setF = (v) => { cancelAnimationFrame(tween.current); setFRaw(v); };
  const go = (target) => {
    cancelAnimationFrame(tween.current);
    if (reduced) { setFRaw(target); return; }
    const from = f;
    const start = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - start) / FOLD_MS);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      setFRaw(from + (target - from) * e);
      if (k < 1) tween.current = requestAnimationFrame(tick);
    };
    tween.current = requestAnimationFrame(tick);
  };

  const play = () => { setShown(1); setPlaying(true); };
  const fieldTitle = "Visual field, right half. The edge of the aura at each drawn time.";
  const cortexTitle = "Flat map of the primary visual cortex. The same edges, mapped from the visual field.";
  const foldTitle = f === 0 ? fieldTitle : f === 1 ? cortexTitle : "The chart part way between the visual field and the flat map of the visual cortex.";
  const az0 = lashley.fronts[0].points[0].az_deg;
  const az1 = lashley.fronts[0].points.at(-1).az_deg;
  const sm = steps(r.t, r.mm);
  const sd = steps(r.t, r.deg);

  return (
    <main>
      <p className="mast"><span className="name">Aura Speed</span><span>A teaching tool, not a diagnosis</span></p>

      <section className="first" aria-labelledby="hook-title">
        <h1 id="hook-title">In Lashley's aura, the zigzag speeds up. The wave underneath does not.</h1>
        <figure className="sheet">
          <div className="panels">
            <div className="panel fixed">
              <Chart f={0} shown={shown} r={r} titleId="vf-title" title={fieldTitle} />
            </div>
            <div className="panel">
              <Chart f={f} shown={shown} r={r} titleId="cx-title" title={foldTitle} onFold={setF} reduced={reduced} />
            </div>
          </div>
          <div className="strip">
            <p className={f < 0.5 ? "cell on" : "cell"}>
              <span className="lab">In the eye</span> <span className="x">{f2(r.ratioDeg)}×</span>
              <span className="what">late speed compared to early speed. It speeds up.</span>
            </p>
            <p className={f < 0.5 ? "cell" : "cell on"}>
              <span className="lab">On the cortex</span> <span className="x">{f2(r.ratioMm)}×</span>
              <span className="what">late speed compared to early speed. Steady.</span>
            </p>
          </div>
          <FoldControl id="fold" f={f} setF={setF} go={go} reduced={reduced}>
            <button type="button" className="play" onClick={play} disabled={playing}>{playing ? "Playing" : "Replay the minutes"}</button>
          </FoldControl>
          <span className="sr" role="status">{`minute ${lashley.fronts[shown - 1].minute}, edge ${shown} of ${n}`}</span>
          <figcaption>
            <b>Fig. 1.</b> Karl Lashley's aura, 1941, after Dahlem and Hadjikhani 2009.
            Drag <b>Unfold</b> and watch the gaps between the edges.
          </figcaption>
        </figure>

        <div className="copy">
          <p className="hook">
            Karl Lashley timed his own migraine aura in 1941. Unfold his drawing onto a map of the visual cortex
            and the speed-up goes away: about {f1(r.slope)} mm per minute, or {f1(r.v1Band[0])} to {f1(r.v1Band[1])} depending
            on how big your V1 is. <a href="#trace">Trace your own</a>.
          </p>

          <aside className="urgent" aria-labelledby="urgent-title">
            <h2 id="urgent-title">Get urgent help now if</h2>
            <ul>
              <li>one side of the face droops, or an arm or leg goes weak or numb</li>
              <li>speech is slurred or words will not come</li>
              <li>sight is lost suddenly, like a curtain, with no moving edge</li>
              <li>this is the worst headache of your life, or it came on in seconds</li>
              <li>you have never had an aura before, or this one has lasted more than an hour</li>
            </ul>
            <p>Do not try to tell a stroke from a migraine yourself. This page teaches and measures. It cannot tell you whether an episode is migraine.</p>
          </aside>

          <div className="readout" aria-live="polite">
            <div className="measure">
              <p className="big"><span className="num">{f1(r.slope)}</span> mm per minute, on the cortex<span className="basis">one aura, five timed edges</span></p>
              <SpeedScale r={r} jit={jit} />
            </div>
            <ul className="key">
              <li><span className="sw band" /> Across brain (V1) sizes: {f1(r.v1Band[0])} to {f1(r.v1Band[1])}</li>
              <li><span className="sw jit" /> Traced points off by up to half a degree: {f1(jit.low)} to {f1(jit.high)}</li>
              <li><span className="sw pub" /> Published: 2 to 3 (Hansen 2013), about 3 (Dahlem 2009)</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="below" aria-labelledby="replay-title">
        <h2 id="replay-title">Replay: Karl Lashley's own aura, drawn in 1941</h2>
        <p>
          Lashley, a neuroscientist, sketched the edge of his aura with the minute written beside it.
          The five edges were measured from the redrawn figure in Dahlem and Hadjikhani 2009.
        </p>

        <figure className="steps">
          <StepBars r={r} f={f} />
          <FoldControl id="fold-steps" f={f} setF={setF} go={go} reduced={reduced} />
          <figcaption>
            <b>Fig. 2.</b> Speed between neighbouring drawings. The steps are uneven at both ends of the fold.
            In the visual field they run {sd.map(f2).join(", ")} degrees per minute, so the late steps are faster than the early ones.
            On the cortex they run {sm.map(f2).join(", ")} mm per minute around the fitted {f2(r.slope)}, with no build-up.
            Bar width is the time between drawings. The handle is the same one as under Fig. 1.
          </figcaption>
        </figure>

        <div className="plots">
          <figure>
            <Plot r={r} shown={shown} ys={r.deg} unit="degrees" title="Edge position in the visual field against time. The gaps grow." />
            <figcaption>
              <b>Fig. 3.</b> What he saw: degrees from where he was looking.{" "}
              <span className="note">Late on, the edge covers {f2(r.ratioDeg)} times as much ground per minute as early on.</span>
            </figcaption>
          </figure>
          <figure>
            <Plot r={r} shown={shown} ys={r.mm} unit="mm" line title="Edge position on the cortex against time, with a straight-line fit." />
            <figcaption>
              <b>Fig. 4.</b> The same edges on a flat map of the visual cortex, in mm.{" "}
              <span className="note">On the cortex that ratio is {f2(r.ratioMm)}. The speed does not build up.</span>
            </figcaption>
          </figure>
        </div>

        <details>
          <summary>How the number was made</summary>
          <p>
            Straight-line fit: {f2(r.slope)} mm per minute on the reference map, R² {r.r2.toFixed(3)}.
            The range covers how much the size of this brain area differs between people.
          </p>
          <p>
            A straight line also fits the visual field well (R² {r.r2Deg.toFixed(3)}), so R² alone does not
            separate the two. The clear difference is late speed over early speed: {f2(r.ratioDeg)} in the
            visual field and {f2(r.ratioMm)} on the cortex.
          </p>
          <p>
            Map: w = A log(z / E2 + 1), with z the place in the visual field in degrees as a complex number,
            A = 17.3 and E2 = 0.75, as used by Dahlem and Hadjikhani 2009 and attributed there to Horton and Hoyt 1991.
            The tinted patch on the chart is the central 1 degree. The map is drawn the same way up as the visual
            field, as in the 2009 figure. In the head, the lower half of the field lies on the upper bank of the calcarine sulcus.
          </p>
        </details>

        <details>
          <summary>What a migraine aura is</summary>
          <p>
            A migraine aura is a slow wave of activity crossing the part of the brain that handles sight.
            You see its edge as a zigzag that grows and seems to speed up.
            On the brain's surface the same wave moves a few millimetres a minute and does not build up speed.
          </p>
        </details>
      </section>

      <Trace />

      <section className="below" aria-labelledby="table-title">
        <h2 id="table-title">The numbers behind Lashley's replay</h2>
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
          <li>Only the part of each edge where all five drawings are clearly separate was measured ({az0}° to {az1}° polar angle).</li>
          <li>The half-degree test nudges each point on its own. An error shared by a whole drawing would move the answer more.</li>
        </ul>
      </section>

      <footer className="below">
        <h2>Sources</h2>
        <ul>
          <li>Lashley KS (1941). Patterns of cerebral integration indicated by the scotomas of migraine. Arch Neurol Psychiatry 46: 331-339.</li>
          <li><a href="https://doi.org/10.1371/journal.pone.0005007" target="_blank" rel="noopener noreferrer">Dahlem MA, Hadjikhani N (2009). PLoS ONE 4(4): e5007</a>. Open access, CC BY. Source of the outlines, the map formula and its constants (A = 17.3, E2 = 0.75, attributed there to Horton and Hoyt 1991).</li>
          <li><a href="https://doi.org/10.1001/archopht.1991.01080060080030" target="_blank" rel="noopener noreferrer">Horton JC, Hoyt WF (1991). Arch Ophthalmol 109: 816-824</a>.</li>
          <li><a href="https://doi.org/10.1167/3.10.1" target="_blank" rel="noopener noreferrer">Dougherty RF et al. (2003). J Vis 3(10): 586-598</a>. V1 size varies by about a factor of 2.5.</li>
          <li><a href="https://doi.org/10.1093/brain/awt309" target="_blank" rel="noopener noreferrer">Hansen JM et al. (2013). Brain 136: 3589-3595</a>. Cortical speed of 2 to 3 mm per minute.</li>
          <li>Urgent signs: <a href="https://my.clevelandclinic.org/health/diseases/hemiplegic-migraine" target="_blank" rel="noopener noreferrer">Cleveland Clinic, hemiplegic migraine</a> and <a href="https://www.medicalnewstoday.com/articles/when-is-a-migraine-a-emergency" target="_blank" rel="noopener noreferrer">Medical News Today, when a migraine is an emergency</a>.</li>
        </ul>
      </footer>
    </main>
  );
}
