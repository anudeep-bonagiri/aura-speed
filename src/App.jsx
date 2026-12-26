import React, { useEffect, useMemo, useState } from "react";
import lashley from "./data/lashley1941.json";
import { analyse, jitterTest, steps, fitLine, wholeDrawingTest, leaveOneOut, rescaled, steadyControl, straightAcross, MAP_2003, BLIND_SPOT_2009, BLIND_SPOT_2021 } from "./lib/aura.js";
import Cloth, { Tape } from "./Cloth.jsx";
import Trace from "./Trace.jsx";
import People from "./People.jsx";

const f1 = (n) => n.toFixed(1);
const f2 = (n) => n.toFixed(2);
const media = (q) => typeof window !== "undefined" && window.matchMedia(q).matches;

function FoldControl({ id, f, setF, reduced }) {
  const cortex = f >= 0.5;
  return (
    <div className="fold">
      <label className="fold-label" htmlFor={id}>Stretch: sight to cortex</label>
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
        <button type="button" className={cortex ? "end" : "end on"} onClick={() => setF(0)} aria-pressed={f === 0}>his visual field</button>
        <button type="button" className={cortex ? "end on" : "end"} onClick={() => setF(1)} aria-pressed={f === 1}>visual cortex</button>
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
  const checks = useMemo(() => ({
    whole: wholeDrawingTest(lashley.fronts, 0.5),
    out: leaveOneOut(lashley.fronts),
    spot: analyse(rescaled(lashley.fronts)).slope,
    steady: steadyControl(lashley.fronts),
    two: analyse(lashley.fronts, 0, null, MAP_2003),
    twoSteady: steadyControl(lashley.fronts, MAP_2003),
    across: straightAcross(lashley.fronts),
  }), []);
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
            <li>sight is lost, or a dark curtain comes across it</li>
            <li>a very bad headache came on suddenly</li>
            <li>the aura has lasted more than an hour</li>
            <li>this has not happened to you before and you are not sure what it is</li>
          </ul>
          <p>Do not try to tell a stroke from a migraine yourself. This page teaches and measures. It cannot tell you whether an episode is migraine.</p>
        </aside>

        <section className="below" aria-labelledby="replay-title">
          <h2 id="replay-title">Karl Lashley's own aura, drawn in 1941</h2>
          <p>
            Lashley was a psychologist who studied the brain. He sketched the edge of his own aura and timed it.
          </p>

          <figure className="steps">
            <StepBars r={r} f={f} />
            <FoldControl id="fold-steps" f={f} setF={setF} reduced={reduced} />
            <figcaption>
              <b>Fig. 1.</b> Speed between neighbouring drawings. Slide to the cortex: the steps stop growing.
            </figcaption>
          </figure>

          <details id="how">
            <summary>How the number was made</summary>
            <div className="readout">
              <p className="big"><span className="num">{f1(r.slope)}</span> mm per minute, on the cortex<span className="basis">one aura, five timed edges</span></p>
            </div>
            <Tape r={r} jit={jit} />
            <p>
              I measured the five edges from the figure in Dahlem and Hadjikhani 2009, 19 points on each, put every
              point through the map below and fitted a straight line: {f2(r.slope)} mm per minute, R² {r.r2.toFixed(3)}.
            </p>
            <p>
              A straight line also fits the visual field well (R² {r.r2Deg.toFixed(3)}), so R² does not separate the two.
              Late speed over early speed does. Here it is at every drawing the aura can be split at. The pair under the cloth is
              the middle one, minute {r.t[Math.floor(n / 2)]}.
            </p>
            <table className="splits">
              <thead><tr><th scope="col">Split at</th><th scope="col">Visual field</th><th scope="col">Cortex</th><th scope="col">Control, cortex</th></tr></thead>
              <tbody>
                {r.splits.map((s, i) => <tr key={s.minute}><td>minute {s.minute}</td><td>{f2(s.deg)}</td><td>{f2(s.mm)}</td><td>{f2(checks.steady.splits[i].mm)}</td></tr>)}
              </tbody>
            </table>
            <p>
              Above 1 means it sped up. In the visual field his zigzag did, wherever I split it. On the cortex it did not. It slowed a little.
              The map squeezes late steps by itself, so a smaller number on the cortex proves little. The control is a made-up zigzag that crosses
              the visual field at a steady speed: the map turns it into {f2(checks.steady.ratioMm)} at minute 9, further from even than his {f2(r.ratioMm)}.
            </p>
            <p>
              <b>A second published map gives {f1(checks.two.slope)}, not {f1(r.slope)}.</b> Dougherty 2003 fitted it to brain scans, and calls one of its two constants not robust.
              On that map his ratio is {f2(checks.two.ratioMm)} and the control's is {f2(checks.twoSteady.ratioMm)}. So the speed depends on the map. That it does not build up holds on both.
            </p>
            <h3>What moves the number</h3>
            <table className="splits">
              <thead><tr><th scope="col">If</th><th scope="col">mm per minute</th></tr></thead>
              <tbody>
                <tr><td>nothing is changed</td><td>{f2(r.slope)}</td></tr>
                <tr><td>every point is off by up to 0.5°, in 95 of 100 runs</td><td>{f2(jit.low)} to {f2(jit.high)}</td></tr>
                <tr><td>whole drawings are off by 0.5°, worst case</td><td>{f2(checks.whole.low)} to {f2(checks.whole.high)}</td></tr>
                <tr><td>one drawing is left out</td><td>{f2(checks.out.low)} to {f2(checks.out.high)}</td></tr>
                <tr><td>his blind spot sat at {BLIND_SPOT_2021}°, not the {BLIND_SPOT_2009}° the 2009 paper assumes</td><td>{f2(checks.spot)}</td></tr>
                <tr><td>the map is the one from Dougherty 2003</td><td>{f2(checks.two.slope)}</td></tr>
                <tr><td>the speed is taken straight across the wave, not out from the centre of sight</td><td>{f2(checks.across)}</td></tr>
                <tr><td>his V1 was small or large, a 2.5 fold spread in area</td><td>{f2(r.v1Band[0])} to {f2(r.v1Band[1])}</td></tr>
              </tbody>
            </table>
            <p>
              The ratio is more fragile than the speed. Take the minute 9 split, with whole drawings off by 0.5°. In the visual field it stays above 1 in
              all {checks.whole.runs} combinations. On the cortex it goes above 1 in {checks.whole.over} of them, up to {f2(checks.whole.ratioMmMax)}.
            </p>
            <p>
              Published: about 3 (Lashley 1941, restated by Dahlem and Hadjikhani 2009), and 2 to 3 from another person's
              drawings (Hansen 2013). The first comes from the same drawings as mine, so it checks my method and is not new evidence.
            </p>
            <figure className="check">
              <img src={`${import.meta.env.BASE_URL}overlay.png`} width="1502" height="700" loading="lazy" alt="Figure 1 of Dahlem and Hadjikhani 2009 with my measured points in blue. On both panels they lie along the outer edge of each of the five outlines." />
              <figcaption>
                <b>Fig. 2.</b> A check against the source. My points, in blue, on Figure 1 of Dahlem and Hadjikhani 2009 (CC BY, colours changed). Left, his visual field. Right, the
                cortex map the authors drew themselves. My points land within 0.8 mm of their lines, and reading the speed straight off their map gives 2.50.
              </figcaption>
            </figure>
            <p>
              Between neighbouring drawings the edge moves {sd.map(f2).join(", ")} degrees per minute in the visual field
              and {sm.map(f2).join(", ")} mm per minute on the cortex. Every step he saw was faster than the one before. In Fig. 1 the width of a bar is the time between its two drawings.
            </p>
            <p>
              Map: w = A log(z / E2 + 1), with z the place in the visual field in degrees as a complex number,
              A = 17.3 and E2 = 0.75, as used by Dahlem and Hadjikhani 2009. Both that paper and Benson et al. 2021 credit those constants to Horton and Hoyt 1991.
              The V1 range takes this map as the middle of the spread. The grey patch at the cross is the central 1 degree. The map is drawn the same way up as the visual
              field, as in the 2009 figure. In the head, the lower half of the field lies on the upper bank of the calcarine sulcus.
            </p>
            <div className="plots">
              <figure>
                <Plot r={r} shown={n} ys={r.deg} unit="degrees" title="Edge position in the visual field against time. The late steps are the steeper ones." />
                <figcaption>
                  <b>Fig. 3.</b> What he saw: degrees from the centre of his gaze.{" "}
                  <span className="note">After minute 9 the edge covers {f2(r.ratioDeg)} times as much ground per minute as before it.</span>
                </figcaption>
              </figure>
              <figure>
                <Plot r={r} shown={n} ys={r.mm} unit="mm" line title="Edge position on the cortex against time, with a straight-line fit." />
                <figcaption>
                  <b>Fig. 4.</b> The same edges on a flat map of V1, the first part of the cortex that signals from the eyes reach.{" "}
                  <span className="note">On the cortex that ratio is {f2(r.ratioMm)}. The speed does not build up.</span>
                </figcaption>
              </figure>
            </div>
          </details>

          <details>
            <summary>What a migraine aura is</summary>
            <p>
              An aura is a set of short-lived symptoms, most often in sight: a zigzag edge that grows over minutes. It is thought to come from a slow
              wave of changed activity crossing the cortex, called cortical spreading depression. The exact cause is not known.
              The centre of your sight takes up far more of the visual cortex than the edge does, so a wave at an even pace there looks faster as it moves out.
            </p>
            <p>
              Why zigzags? One model says the wave wakes up cells that each answer to a line at one angle, so you see short lines at changing angles
              (<a href="https://pubmed.ncbi.nlm.nih.gov/10712657/" target="_blank" rel="noopener noreferrer">Dahlem 2000</a>). I measured only the outer edge, not the zigzags.
            </p>
            <p>
              <b>The zigzag at the top of this page is a drawing.</b> Its outer edge follows Lashley's five edges where the dots are. The teeth, and the arch past the dots,
              are mine. They follow what Hubert Airy wrote about his own aura in 1870: a horseshoe, open on one side, with small fine teeth on the arm near the centre of sight and
              larger and larger ones on the other (<a href="https://doi.org/10.1098/rstl.1870.0013" target="_blank" rel="noopener noreferrer">Airy 1870</a>). A real one
              flickers several times a second. This one glimmers slowly on purpose, and holds still if your device asks for less motion.
            </p>
            <p>
              Not every aura moves outward. In one person's drawings of more than 1000 attacks, some began at the side and moved in (Hansen 2013).
              This page can only measure an edge that moves out.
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

        <People />

        <Trace ask={ask} />

        <section className="below" aria-labelledby="limits-title">
          <h2 id="limits-title">Limits</h2>
          <ul>
            <li>The 2.5 is one person and five drawings from 1941. The two other people I measured did not match it.</li>
            <li>The steps on the cortex run from {f2(Math.min(...sm))} to {f2(Math.max(...sm))} mm per minute. I claim the speed does not build up, not that it is constant.</li>
            <li>The map is an average, flat model of one brain area. Real brains are folded and differ in size.</li>
            <li>Only the stretch where all five edges are clearly separate was measured ({az0}° to {az1}° polar angle).</li>
            <li>Nobody has used the tracing sheet during a real aura, and no doctor has reviewed this page.</li>
          </ul>
        </section>

        <footer className="below">
          <details>
            <summary>Sources</summary>
            <ul>
              <li><a href="https://doi.org/10.1001/archneurpsyc.1941.02280200137007" target="_blank" rel="noopener noreferrer">Lashley KS (1941). Arch Neurol Psychiatry 46(2): 331-339</a>. The original drawings.</li>
              <li><a href="https://doi.org/10.1371/journal.pone.0005007" target="_blank" rel="noopener noreferrer">Dahlem MA, Hadjikhani N (2009). PLoS ONE 4(4): e5007</a>. Open access, CC BY. Source of the outlines, the figure, the map formula and its constants. Its Figure 3 is where person 2's lines come from.</li>
              <li><a href="https://doi.org/10.3390/vision5040052" target="_blank" rel="noopener noreferrer">Wilkinson F (2021). Vision 5(4): 52</a>. Open access, CC BY. Person 3's drawing.</li>
              <li><a href="https://doi.org/10.1073/pnas.071582498" target="_blank" rel="noopener noreferrer">Hadjikhani N et al. (2001). PNAS 98(8): 4687-4692</a>. Brain scans during auras: 3.5 ± 1.1 mm per minute.</li>
              <li><a href="https://doi.org/10.1001/archopht.1991.01080060080030" target="_blank" rel="noopener noreferrer">Horton JC, Hoyt WF (1991). Arch Ophthalmol 109(6): 816-824</a>. Credited with the constants. I have not read it in full.</li>
              <li><a href="https://doi.org/10.7554/eLife.67685" target="_blank" rel="noopener noreferrer">Benson NC et al. (2021). eLife 10: e67685</a>. Gives the same two constants from Horton and Hoyt.</li>
              <li><a href="https://doi.org/10.1167/3.10.1" target="_blank" rel="noopener noreferrer">Dougherty RF et al. (2003). J Vis 3(10): 586-598</a>. V1 size varies by about a factor of 2.5. Also the second map: A = 29.2, E2 = 3.67.</li>
              <li><a href="https://doi.org/10.1093/brain/awt309" target="_blank" rel="noopener noreferrer">Hansen JM et al. (2013). Brain 136(12): 3589-3595</a>. Cortical speed of 2 to 3 mm per minute, one person, more than 1000 attacks.</li>
              <li><a href="https://doi.org/10.1371/journal.pone.0254195" target="_blank" rel="noopener noreferrer">Ling X, Silson EH, McIntosh RD (2021). PLoS ONE 16(11): e0254195</a>. The blind spot is about 16 degrees out.</li>
              <li><a href="https://doi.org/10.1098/rstl.1870.0013" target="_blank" rel="noopener noreferrer">Airy H (1870). Phil Trans R Soc 160: 247-264</a>. How a zigzag looks, for the drawing at the top. <a href="https://archive.org/details/philtrans08855334" target="_blank" rel="noopener noreferrer">Free scan</a>.</li>
              <li>What an aura is: <a href="https://ichd-3.org/1-migraine/1-2-migraine-with-aura/" target="_blank" rel="noopener noreferrer">International Classification of Headache Disorders</a> and <a href="https://migrainetrust.org/understand-migraine/types-of-migraine/migraine-with-aura/" target="_blank" rel="noopener noreferrer">The Migraine Trust</a>.</li>
              <li>Urgent signs: <a href="https://www.nhs.uk/conditions/migraine/" target="_blank" rel="noopener noreferrer">NHS, migraine</a>, <a href="https://www.nhs.uk/conditions/stroke/symptoms/" target="_blank" rel="noopener noreferrer">NHS, stroke</a>, <a href="https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/retinal-detachment" target="_blank" rel="noopener noreferrer">National Eye Institute, retinal detachment</a> and <a href="https://migrainetrust.org/understand-migraine/migraine-and-stroke/" target="_blank" rel="noopener noreferrer">The Migraine Trust, migraine and stroke</a>.</li>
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
