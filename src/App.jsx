import React, { useEffect, useMemo, useState } from "react";
import lashley from "./data/lashley1941.json";
import { analyse, jitterTest, steps, fitLine } from "./lib/aura.js";
import Cloth, { Tape } from "./Cloth.jsx";
import Trace from "./Trace.jsx";

const f1 = (n) => n.toFixed(1);
const f2 = (n) => n.toFixed(2);
const media = (q) => typeof window !== "undefined" && window.matchMedia(q).matches;

function FoldControl({ id, f, setF, reduced }) {
  const cortex = f >= 0.5;
  return (
    <div className="fold">
      <label className="fold-label" htmlFor={id}>Stretch: eye to brain</label>
      <input
        id={id}
        type="range"
        min="0"
        max="1"
        step={reduced ? 1 : 0.01}
        value={f}
        onChange={(e) => setF(Number(e.target.value))}
        aria-valuetext={f === 0 ? "visual field" : f === 1 ? "visual cortex" : `${Math.round(f * 100)} percent stretched`}
      />
      <div className="ends">
        <button type="button" className={cortex ? "end" : "end on"} onClick={() => setF(0)} aria-pressed={f === 0}>eye: visual field</button>
        <button type="button" className={cortex ? "end on" : "end"} onClick={() => setF(1)} aria-pressed={f === 1}>brain: visual cortex</button>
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
  const Y = (v) => 210 - v * 98;
  const label = `Speed between neighbouring drawings. Visual field: ${sd.map(f2).join(", ")} degrees per minute. Cortex: ${sm.map(f2).join(", ")} mm per minute, fitted line ${f2(r.slope)}.`;
  return (
    <svg viewBox="0 22 440 230" role="img" aria-label={label}>
      {h.map((v, i) => (
        <g key={t[i]}>
          <rect className="bar" x={X(t[i]) + 1} y={Y(v)} width={X(t[i + 1]) - X(t[i]) - 2} height={210 - Y(v)} />
          <text className="bar-n" x={(X(t[i]) + X(t[i + 1])) / 2} y="201" textAnchor="middle">{f2(cortex ? sm[i] : sd[i])}</text>
        </g>
      ))}
      <path className="fit" d={`M 24 ${Y(fit)} H 376`} />
      <text className="deg" x="380" y={Y(fit) + 5}>fit {f2(cortex ? r.slope : fitDeg)}</text>
      <path className="scale" d="M 24 210 H 376" />
      {t.map((m) => <text key={m} className="deg" x={X(m)} y="227" textAnchor="middle">{m}</text>)}
      <text className="deg" x="376" y="243" textAnchor="end">minutes</text>
      <text className="deg" x="24" y="37">{cortex ? "mm per minute, on the cortex" : "degrees per minute, in the visual field"}</text>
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

export default function App() {
  const r = useMemo(() => analyse(lashley.fronts), []);
  const jit = useMemo(() => jitterTest(lashley.fronts, 0.5, 2000), []);
  const n = lashley.fronts.length;
  const [f, setF] = useState(0);
  const [ask, setAsk] = useState(0); // counts presses of "Trace it yourself" on the cloth
  const [reduced, setReduced] = useState(() => media("(prefers-reduced-motion: reduce)"));

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const az0 = lashley.fronts[0].points[0].az_deg;
  const az1 = lashley.fronts[0].points.at(-1).az_deg;
  const sm = steps(r.t, r.mm);
  const sd = steps(r.t, r.deg);

  return (
    <main>
      <section className="scene" aria-labelledby="hook-title">
        <Cloth r={r} fold={f} onFold={setF} reduced={reduced} onPractice={() => setAsk((k) => k + 1)} />
      </section>

      <div className="rest">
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

        <section className="below" aria-labelledby="replay-title">
          <h2 id="replay-title">Karl Lashley's own aura, drawn in 1941</h2>
          <p>
            Lashley, a neuroscientist, sketched the edge of his aura with the minute written beside it.
          </p>

          <figure className="steps">
            <StepBars r={r} f={f} />
            <FoldControl id="fold-steps" f={f} setF={setF} reduced={reduced} />
            <figcaption>
              <b>Fig. 2.</b> Speed between neighbouring drawings. The steps are uneven at both ends of the pull.
            </figcaption>
          </figure>

          <details id="how">
            <summary>How the number was made</summary>
            <div className="readout">
              <p className="big"><span className="num">{f1(r.slope)}</span> mm per minute, on the cortex<span className="basis">one aura, five timed edges</span></p>
              <ul className="key">
                <li>Across brain (V1) sizes: {f1(r.v1Band[0])} to {f1(r.v1Band[1])}</li>
                <li>Traced points off by up to half a degree: {f1(jit.low)} to {f1(jit.high)} in 95 of every 100 runs</li>
                <li>Published: about 3 (Lashley 1941, restated by Dahlem and Hadjikhani 2009), 2 to 3 (Hansen 2013)</li>
                <li>Late speed over early speed: {f2(r.ratioDeg)} times in the eye, {f2(r.ratioMm)} on the cortex</li>
              </ul>
            </div>
            <Tape r={r} jit={jit} />
            <p>
              The five edges were measured from the redrawn figure in Dahlem and Hadjikhani 2009, 19 points on each.
            </p>
            <p>
              Straight-line fit: {f2(r.slope)} mm per minute on the reference map, R² {r.r2.toFixed(3)}.
              The range covers how much the size of this brain area differs between people.
            </p>
            <p>
              A straight line also fits the visual field well (R² {r.r2Deg.toFixed(3)}), so R² alone does not
              separate the two. The clear difference is late speed over early speed. The two ratios under the
              cloth split the aura at the middle drawing, minute {r.t[Math.floor(n / 2)]}. Here is every split:
            </p>
            <table className="splits">
              <thead><tr><th scope="col">Early and late split at</th><th scope="col">Visual field</th><th scope="col">Cortex</th></tr></thead>
              <tbody>
                {r.splits.map((s) => <tr key={s.minute}><td>minute {s.minute}</td><td>{f2(s.deg)}</td><td>{f2(s.mm)}</td></tr>)}
              </tbody>
            </table>
            <p>
              Whichever drawing we split at, the edge speeds up in the visual field ({f2(Math.min(...r.splits.map((s) => s.deg)))} to{" "}
              {f2(Math.max(...r.splits.map((s) => s.deg)))} times) and does not on the cortex ({f2(Math.min(...r.splits.map((s) => s.mm)))} to{" "}
              {f2(Math.max(...r.splits.map((s) => s.mm)))}). At two of the three splits the edge slows down on the cortex.
              The jitter range is the middle 95 percent of 2000 runs, each nudging every traced point by up to half a degree.
            </p>
            <p>
              Between neighbouring drawings the edge moves {sd.map(f2).join(", ")} degrees per minute in the visual field
              and {sm.map(f2).join(", ")} mm per minute on the cortex, around the fitted {f2(r.slope)}.
              In the eye the late steps are faster. On the cortex they do not build up. In Fig. 2 the width of a bar is the time between its two drawings.
            </p>
            <p>
              Map: w = A log(z / E2 + 1), with z the place in the visual field in degrees as a complex number,
              A = 17.3 and E2 = 0.75, as used by Dahlem and Hadjikhani 2009 and attributed there to Horton and Hoyt 1991.
              The grey patch at the cross is the central 1 degree. The map is drawn the same way up as the visual
              field, as in the 2009 figure. In the head, the lower half of the field lies on the upper bank of the calcarine sulcus.
            </p>
            <div className="plots">
              <figure>
                <Plot r={r} shown={n} ys={r.deg} unit="degrees" title="Edge position in the visual field against time. The gaps grow." />
                <figcaption>
                  <b>Fig. 3.</b> What he saw: degrees from the centre of his gaze, as the rings on the cloth count them.{" "}
                  <span className="note">Late on, the edge covers {f2(r.ratioDeg)} times as much ground per minute as early on.</span>
                </figcaption>
              </figure>
              <figure>
                <Plot r={r} shown={n} ys={r.mm} unit="mm" line title="Edge position on the cortex against time, with a straight-line fit." />
                <figcaption>
                  <b>Fig. 4.</b> The same edges on a flat map of the visual cortex, in mm. This part, V1, is the first to receive what the eyes see.{" "}
                  <span className="note">On the cortex that ratio is {f2(r.ratioMm)}. The speed does not build up.</span>
                </figcaption>
              </figure>
            </div>
          </details>

          <details>
            <summary>What a migraine aura is</summary>
            <p>
              A migraine aura is a slow wave of activity crossing the part of the brain that handles sight.
              You see its edge as a zigzag that grows and seems to speed up.
              On the brain's surface the same wave moves a few millimetres a minute and does not build up speed.
            </p>
          </details>

          <details>
            <summary>The numbers behind Lashley's replay</summary>
            <table>
              <thead><tr><th scope="col">Minute</th><th scope="col">Visual field (degrees)</th><th scope="col">Cortex (mm)</th></tr></thead>
              <tbody>
                {r.t.map((t, i) => <tr key={t}><td>{t}</td><td>{f2(r.deg[i])}</td><td>{f2(r.mm[i])}</td></tr>)}
              </tbody>
            </table>
          </details>
        </section>

        <Trace ask={ask} />

        <section className="below" aria-labelledby="limits-title">
          <h2 id="limits-title">Limits</h2>
          <ul>
            <li>One person, five drawings, with uneven steps between them. The fit is good, not perfect.</li>
            <li>The map is an average, flat model of one brain area. Real brains are folded and differ in size.</li>
            <li>Measured only where all five edges are clearly separate ({az0}° to {az1}° polar angle).</li>
            <li>An error shared by a whole drawing would move the answer more than the half-degree test does.</li>
          </ul>
        </section>

        <footer className="below">
          <details>
            <summary>Sources</summary>
            <ul>
              <li>Lashley KS (1941). Patterns of cerebral integration indicated by the scotomas of migraine. Arch Neurol Psychiatry 46: 331-339.</li>
              <li><a href="https://doi.org/10.1371/journal.pone.0005007" target="_blank" rel="noopener noreferrer">Dahlem MA, Hadjikhani N (2009). PLoS ONE 4(4): e5007</a>. Open access, CC BY. Source of the outlines, the map formula and its constants (A = 17.3, E2 = 0.75, attributed there to Horton and Hoyt 1991).</li>
              <li><a href="https://doi.org/10.1001/archopht.1991.01080060080030" target="_blank" rel="noopener noreferrer">Horton JC, Hoyt WF (1991). Arch Ophthalmol 109: 816-824</a>.</li>
              <li><a href="https://doi.org/10.1167/3.10.1" target="_blank" rel="noopener noreferrer">Dougherty RF et al. (2003). J Vis 3(10): 586-598</a>. V1 size varies by about a factor of 2.5.</li>
              <li><a href="https://doi.org/10.1093/brain/awt309" target="_blank" rel="noopener noreferrer">Hansen JM et al. (2013). Brain 136: 3589-3595</a>. Cortical speed of 2 to 3 mm per minute.</li>
              <li>Urgent signs: <a href="https://my.clevelandclinic.org/health/diseases/hemiplegic-migraine" target="_blank" rel="noopener noreferrer">Cleveland Clinic, hemiplegic migraine</a> and <a href="https://www.medicalnewstoday.com/articles/when-is-a-migraine-a-emergency" target="_blank" rel="noopener noreferrer">Medical News Today, when a migraine is an emergency</a>.</li>
            </ul>
          </details>
        </footer>

        <div className="back">
          <button type="button" className="chip" onClick={() => { setF(1); document.getElementById("cloth").scrollIntoView(); }}>{f < 0.5 ? "Pull the cord" : "Back to the cloth"}</button>
        </div>
      </div>
    </main>
  );
}
