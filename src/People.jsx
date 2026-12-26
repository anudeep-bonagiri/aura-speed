import React from "react";
import lashley from "./data/lashley1941.json";
import others from "./data/others.json";
import { analyse, wholeDrawingRange, steadyMarks, MAP_2003 } from "./lib/aura.js";

const f2 = (n) => n.toFixed(2);
const one = (name, note, fronts) => ({ name, note, fronts, range: wholeDrawingRange(fronts), ...steadyMarks(fronts), second: steadyMarks(fronts, MAP_2003) });
const AURAS = [
  one("Lashley", "5 drawings, 10 minutes", lashley.fronts),
  one("Person 2, left side", "10 drawings, 9 minutes", others["pvv-left"]),
  one("Person 2, right side", "6 drawings, 5 minutes", others["pvv-right"]),
  one("Person 3", "5 drawings, 20 minutes", others.p5),
];
export const SPEEDS = AURAS.map((a) => a.r.slope);

// How far the wave had gone since the first drawing. Every panel has the same two scales, so a steeper line is a faster wave.
function Path({ a }) {
  const { t, mm, slope, intercept } = a.r;
  const X = (m) => 34 + m * 7.6, Y = (v) => 150 - v * 3.7;
  const line = (m) => intercept + slope * m - mm[0];
  const end = t.at(-1);
  return (
    <svg viewBox="0 0 200 184" role="img" aria-label={`${a.name}. Distance the wave had gone on the cortex: ${t.map((m, i) => `${m - t[0]} minutes, ${(mm[i] - mm[0]).toFixed(1)} mm`).join("; ")}.`}>
      <path className="rule" d={`M ${X(0)} ${Y(15)} H ${X(20)} M ${X(0)} ${Y(30)} H ${X(20)}`} />
      <path className="scale" d={`M ${X(0)} ${Y(36)} V ${Y(0)} H ${X(20)}`} />
      {[0, 15, 30].map((v) => <text key={v} className="deg" x="28" y={Y(v) + 5} textAnchor="end">{v}</text>)}
      {[0, 10, 20].map((m) => <text key={m} className="deg" x={X(m)} y="167" textAnchor="middle">{m}</text>)}
      <line className="fit" x1={X(0)} y1={Y(line(t[0]))} x2={X(end - t[0])} y2={Y(line(end))} />
      {t.map((m, i) => <circle key={m} className="dot" cx={X(m - t[0])} cy={Y(mm[i] - mm[0])} r="4.5"><title>{`${m - t[0]} minutes: ${(mm[i] - mm[0]).toFixed(1)} mm`}</title></circle>)}
    </svg>
  );
}

export default function People() {
  const low = Math.min(...SPEEDS), high = Math.max(...SPEEDS);
  const passes = AURAS.slice(1).filter((a) => a.second.steady).length;
  return (
    <section className="below" aria-labelledby="people-title">
      <h2 id="people-title">Three people, side by side</h2>
      <p>
        Two more people have drawn their own aura against a clock. I put their drawings through the same map and the same line.{" "}
        <b>Every wave ran slower after its middle drawing than before it. Lashley's slowed the least.</b>
      </p>
      <figure className="people">
        <div className="four">
          {AURAS.map((a) => (
            <div key={a.name}>
              <h3>{a.name}</h3>
              <Path a={a} />
              <p className="n"><b>{f2(a.r.slope)}</b> mm a minute</p>
              <p className="soft">{f2(a.range.low)} to {f2(a.range.high)}</p>
              <p>Later speed: {f2(a.r.ratioMm)}× the earlier. <b>{a.steady ? "Close to steady." : "It slowed down."}</b></p>
            </div>
          ))}
        </div>
        <figcaption>
          <b>Fig. 5.</b> Millimetres the wave had gone on the cortex map, by minutes since the first drawing. A steady wave would sit on its dashed line.
          The range is for whole drawings off by 0.5°, worst case. Person 2 is a research engineer who drew a line every minute
          (<a href="https://doi.org/10.1371/journal.pone.0005007" target="_blank" rel="noopener noreferrer">Dahlem and Hadjikhani 2009, Fig. 3</a>). Person 3 drew about
          every five minutes, with a string holding her eyes 40 cm from the paper (<a href="https://doi.org/10.3390/vision5040052" target="_blank" rel="noopener noreferrer">Wilkinson 2021, Fig. 1</a>).
        </figcaption>
      </figure>
      <p className="after">
        <b>They did not pass my test.</b> Before measuring them I wrote down what would count as steady and{" "}
        <a href="https://github.com/anudeep-bonagiri/aura-speed/blob/main/docs/OTHER_PEOPLE_PLAN.md" target="_blank" rel="noopener noreferrer">put it online</a>.
        Lashley's drawings fit it, but they helped me set it. Person 2 missed two of the three marks in both auras, and person 3 missed all three. So a near-steady wave is his result, not a rule.
      </p>
      <p>
        The speeds run from {f2(low)} to {f2(high)} mm a minute. Person 2 alone had one aura at {f2(SPEEDS[1])} and one at {f2(SPEEDS[2])}.
        Three people cannot show what is normal, so please do not judge your own aura by these numbers.
      </p>

      <details>
        <summary>The test, and every number</summary>
        <p>
          The three marks: a straight line on the cortex with R² of 0.95 or more; a later speed between 0.67 and 1.5 times the earlier one; and that number nearer to 1
          than in the field of view, and nearer than the control's. The control is a made-up zigzag that crosses the sight at a steady speed.
        </p>
        <div className="wide" tabIndex={0} role="group" aria-label="Table">
          <table className="splits">
            <thead><tr><th scope="col">Aura</th><th scope="col">Marks met</th><th scope="col">R²</th><th scope="col">Later speed, sight</th><th scope="col">Later speed, cortex</th><th scope="col">Control, cortex</th></tr></thead>
            <tbody>
              {AURAS.map((a) => <tr key={a.name}><td>{a.name}</td><td>{a.marks.filter(Boolean).length} of 3</td><td>{a.r.r2.toFixed(3)}</td><td>{f2(a.r.ratioDeg)}×</td><td>{f2(a.r.ratioMm)}×</td><td>{f2(a.control)}×</td></tr>)}
            </tbody>
          </table>
        </div>
        <p>
          I cannot tell why theirs slowed. The map squeezes late steps by itself, as the control shows. It is also an average brain, not theirs. And person 2's paper says one wave
          went back and forth between minutes 11 and 13. The answer also leans on the map: on the second one (Dougherty 2003) {passes} of their 3 auras would meet all three marks. I set the marks on the first map, so the answer stays no.
        </p>
        <figure className="check">
          <img src={`${import.meta.env.BASE_URL}others.png`} width="1500" height="1343" loading="lazy" alt="Three published drawings with my measured points as black dots on the timed edges: person 2's left side, person 2's right side, and person 3's pencil drawing." />
          <figcaption>
            <b>Fig. 6.</b> My points, as black dots, on the published drawings. Top: person 2, left and right side, Dahlem and Hadjikhani 2009. Below: person 3, Wilkinson 2021. Both CC BY, cropped, points added.
          </figcaption>
        </figure>
        <h3>Speeds others have published</h3>
        <div className="wide" tabIndex={0} role="group" aria-label="Table">
          <table className="splits">
            <thead><tr><th scope="col">Source</th><th scope="col">mm per minute</th><th scope="col">How</th><th scope="col">Who</th></tr></thead>
            <tbody>
              <tr><td>Lashley 1941, restated in 2009</td><td>about 3</td><td>drawings</td><td>1 person, himself</td></tr>
              <tr><td><a href="https://doi.org/10.1073/pnas.071582498" target="_blank" rel="noopener noreferrer">Hadjikhani 2001</a></td><td>3.5 ± 1.1</td><td>brain scans during auras</td><td>3 people, 5 attacks studied</td></tr>
              <tr><td>Hansen 2013</td><td>2 to 3</td><td>drawings</td><td>1 person, over 1000 attacks</td></tr>
              <tr><td>This page</td><td>{f2(low)} to {f2(high)}</td><td>drawings</td><td>3 people, 4 auras</td></tr>
            </tbody>
          </table>
        </div>
        <p>
          The person in Hansen 2013 is probably person 2: his published name is among its authors. I read only that paper's abstract.
          Drawings I had to leave out, and why, are in <a href="https://github.com/anudeep-bonagiri/aura-speed/blob/main/docs/OTHER_PEOPLE_PLAN.md" target="_blank" rel="noopener noreferrer">the plan</a>.
        </p>
      </details>
    </section>
  );
}
