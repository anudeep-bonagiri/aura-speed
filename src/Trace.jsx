import React, { useEffect, useMemo, useRef, useState } from "react";
import lashley from "./data/lashley1941.json";
import { analyse, toCortex } from "./lib/aura.js";
import { SPEEDS } from "./People.jsx";
import { CARD_MM, HAND_JITTER, MIN_EDGES, MIN_MINUTES, measure, mmToDeg, toPolar } from "./lib/trace.js";

const f1 = (n) => n.toFixed(1);
const f2 = (n) => n.toFixed(2);
const HIS = f1(analyse(lashley.fronts).slope);
const SAY = {
  few: `Draw at least ${MIN_EDGES} edges. A speed needs more than one step.`,
  short: `The first and last edges have to be at least ${MIN_MINUTES} minutes apart. Lashley's were ten.`,
  apart: "Your edges do not share a direction from the cross, so there is no place to measure them all. Try drawing the same stretch of the edge each time.",
  still: "The edge did not move outward between your drawings, so there is no speed to give.",
};

// The dark sheet: a cross to look at and nothing to read.
function Felt({ practice, side, pxPerMm, distMm, onDone, onClose }) {
  const box = useRef(null);
  const live = useRef(null);
  const start = useRef(null);
  const [size, setSize] = useState(null);
  const [lines, setLines] = useState([]);
  const [, redraw] = useState(0);
  const [asking, setAsking] = useState(false); // closing would throw a real trace away
  const [turned, setTurned] = useState(false); // the phone was turned after the first line

  useEffect(() => {
    const before = document.activeElement;
    // The cross moves with the screen until the first line is drawn. After that the lines belong to one way up.
    let was = null;
    const fit = () => {
      const { width: w, height: h } = box.current.getBoundingClientRect();
      if (start.current === null) { was = w > h; setSize({ w, h }); setTurned(false); } else setTurned(was !== w > h);
    };
    const seen = new ResizeObserver(fit);
    seen.observe(box.current);
    fit();
    box.current.focus();
    document.body.classList.add("held");
    let lock = null;
    navigator.wakeLock?.request("screen").then((l) => { lock = l; }, () => {});
    return () => { seen.disconnect(); document.body.classList.remove("held"); lock?.release().catch(() => {}); before?.focus?.(); };
  }, []);

  // A real trace cannot be drawn again, so the back button, Close and leaving the page all ask first.
  const keep = !practice && lines.length > 0;
  const close = () => (keep ? setAsking(true) : onClose());
  const stayHere = () => { setAsking(false); box.current.focus(); };
  const leave = useRef(close);
  leave.current = close;
  useEffect(() => {
    // The way back must not restore the old scroll place: it would jump away from the answer that has just appeared.
    const before = history.scrollRestoration;
    history.scrollRestoration = "manual";
    history.pushState({ sheet: true }, "");
    const back = () => { history.pushState({ sheet: true }, ""); leave.current(); };
    window.addEventListener("popstate", back);
    return () => { window.removeEventListener("popstate", back); if (history.state?.sheet) history.back();
      setTimeout(() => { history.scrollRestoration = before; }, 400);
    };
  }, []);
  useEffect(() => {
    if (!keep) return;
    const stay = (e) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [keep]);

  // Practice fits Lashley's drawing to the screen. A real trace uses true degrees at the eye.
  const geo = useMemo(() => {
    if (!size) return null;
    const { w, h } = size;
    if (!practice) return { cross: { x: side > 0 ? 34 : w - 34, y: (h - 76) / 2 }, toDeg: (px) => mmToDeg(px / pxPerMm, distMm) };
    const pts = lashley.fronts.flatMap((f) => f.points).map((p) => [p.ecc_deg * Math.cos((p.az_deg * Math.PI) / 180), p.ecc_deg * Math.sin((-p.az_deg * Math.PI) / 180)]);
    const k = Math.min((w - 80) / Math.max(...pts.map((p) => p[0])), (h - 190) / Math.max(...pts.map((p) => p[1])), 48);
    return { cross: { x: Math.max(40, (w - k * Math.max(...pts.map((p) => p[0]))) / 2), y: 70 }, k, toDeg: (px) => px / k };
  }, [size, practice, side, pxPerMm, distMm]);

  const at = (e) => { const b = box.current.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const down = (e) => {
    if (!geo || live.current || (practice && lines.length >= lashley.fronts.length)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const now = Date.now();
    start.current ??= now;
    live.current = { id: e.pointerId, minute: practice ? lashley.fronts[lines.length].minute : (now - start.current) / 60000, px: [at(e)] };
    redraw((n) => n + 1);
  };
  const move = (e) => {
    if (live.current?.id !== e.pointerId) return;
    const p = at(e), q = live.current.px.at(-1);
    if (Math.hypot(p.x - q.x, p.y - q.y) < 3) return;
    live.current.px.push(p);
    redraw((n) => n + 1);
  };
  const up = (e) => {
    if (live.current?.id !== e.pointerId) return;
    const l = live.current;
    live.current = null;
    if (l.px.length < 4) { if (!lines.length) start.current = null; redraw((n) => n + 1); return; }
    const next = [...lines, l];
    setLines(next);
    if (practice && next.length === lashley.fronts.length) finish(next);
  };
  const finish = (all) => {
    const s = practice ? 1 : side;
    onDone(all.map((l) => ({ minute: l.minute, points: l.px.map((p) => toPolar(p, geo.cross, geo.toDeg, s)).filter(Boolean) })));
  };
  const undo = () => { const next = lines.slice(0, -1); setLines(next); if (!next.length) start.current = null; };

  const pts = (l) => l.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const guide = practice && geo && lashley.fronts[lines.length];
  return (
    <div ref={box} className="felt-sheet" role="dialog" aria-modal="true" aria-label={practice ? "Practice tracing" : "Tracing sheet"} tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape") { if (asking) stayHere(); else close(); }
        if (e.key === "Tab") {
          const b = [...box.current.querySelectorAll("button:not(:disabled)")], i = b.indexOf(document.activeElement);
          e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length]?.focus();
        }
      }}>
      <svg className="felt-draw" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-hidden="true">
        {geo && <path className="felt-fix" d={`M ${geo.cross.x - 11} ${geo.cross.y} h 22 M ${geo.cross.x} ${geo.cross.y - 11} v 22`} />}
        {guide && <polyline className="felt-guide" points={guide.points.map((p) => {
          const a = (p.az_deg * Math.PI) / 180;
          return `${geo.cross.x + geo.k * p.ecc_deg * Math.cos(a)},${geo.cross.y - geo.k * p.ecc_deg * Math.sin(a)}`;
        }).join(" ")} />}
        {lines.map((l, i) => <polyline key={i} className="felt-line" points={pts(l.px)} />)}
        {live.current && <polyline className="felt-line live" points={pts(live.current.px)} />}
      </svg>
      {asking && <div className="felt-bar">
        <button type="button" onClick={onClose}>Throw away</button>
        <span role="status">{`Throw away ${lines.length} ${lines.length === 1 ? "edge" : "edges"}?`}</span>
        <button type="button" className="go" autoFocus onClick={stayHere}>Keep drawing</button>
      </div>}
      {!asking && <div className="felt-bar">
        <button type="button" onClick={close}>Close</button>
        <span role="status">{turned ? "Turn the screen back the way it was. Your lines are set for that." : practice ? (guide ? `Trace the dashed edge: minute ${guide.minute}` : "") : lines.length || live.current ? `${lines.length} ${lines.length === 1 ? "edge" : "edges"}` : "Look at the cross. Draw the outer edge now, and again each time it moves."}</span>
        <button type="button" onClick={undo} disabled={!lines.length}>Undo</button>
        {!practice && <button type="button" className="go" onClick={() => finish(lines)} disabled={lines.length < MIN_EDGES}>Finish</button>}
      </div>}
    </div>
  );
}

// The traced edges twice: as seen, and on the flat map. Each panel is scaled to fit its own edges.
function Pair({ fronts, side }) {
  const far = Math.max(...fronts.flatMap((f) => f.points.map((p) => p.ecc_deg)));
  const max = Math.max(5, Math.ceil(far / 5) * 5);
  const rings = [1, 2.5, 5, 10, 15, 20, 30, 40, 60].filter((e) => e <= max);
  const field = (e, a) => { const k = 128 / max, t = (a * Math.PI) / 180; return [(side > 0 ? 14 : 146) + side * e * Math.cos(t) * k, 140 - e * Math.sin(t) * k]; };
  const kx = 134 / toCortex(max, 0).x;
  const kc = Math.min(kx, 128 / Math.abs(toCortex(max, 90).y));
  const cortex = (e, a) => { const w = toCortex(e, a); return [14 + w.x * kc, 140 - w.y * kc]; };
  const arc = (e, put) => Array.from({ length: 37 }, (_, i) => put(e, -90 + i * 5));
  const ray = (a, put) => Array.from({ length: 31 }, (_, i) => put((max * i * i) / 900, a));
  const join = (l) => l.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return (
    <div className="pair">
      {[["As drawn", field], ["On the visual cortex", cortex]].map(([name, put]) => (
        <figure key={name}>
          <svg viewBox="0 0 160 280" role="img" aria-label={`${name}. ${fronts.length} edges out to ${f1(far)} degrees.`}>
            {rings.map((e) => <polyline key={e} className="rule major" points={join(arc(e, put))} />)}
            {[-90, -45, 0, 45, 90].map((a) => <polyline key={a} className="rule" points={join(ray(a, put))} />)}
            {fronts.map((f, i) => <polyline key={i} className={i === fronts.length - 1 ? "front live" : "front"} points={join(f.points.map((p) => put(p.ecc_deg, p.az_deg)))} />)}
          </svg>
          <figcaption>{name}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function Result({ got, practice, side, setup, when, again }) {
  if (got.problem) {
    return <div className="answer" role="status"><h3>No speed this time</h3><p>{SAY[got.problem]}</p><button type="button" className="play wide" onClick={again}>Draw again</button></div>;
  }
  const { r, jit, fronts } = got;
  return (
    <div className="answer">
      <div role="status">
        <h3>{practice ? "Lashley's aura, traced by you" : "Your aura"}</h3>
        <p className="big"><span className="num">{f1(r.slope)}</span> mm per minute, on the cortex<span className="basis">{fronts.length} edges over {+f1(r.t.at(-1) - r.t[0])} minutes</span></p>
      </div>
      {practice && <p>{f1(r.slope) === HIS ? "The same number his own edges give." : `His own edges give ${HIS}. The gap is your hand.`}</p>}
      <Pair fronts={fronts} side={side} />
      {/* Open for a real trace, because it goes on the printed page */}
      <details open={!practice}>
        <summary>How sure is this number?</summary>
        <ul>
          <li>{f1(r.v1Band[0])} to {f1(r.v1Band[1])} across the range of brain (V1) sizes. {practice ? "Lashley's" : "Yours"} is not known.</li>
          <li>{f1(jit.low)} to {f1(jit.high)} if each point is off by up to {HAND_JITTER} degree. That allowance is a guess at an unsteady hand.</li>
          <li>Published speeds: about 3 (Lashley 1941, restated by Dahlem and Hadjikhani 2009), 2 to 3 (Hansen 2013). The four auras on this page: {f1(Math.min(...SPEEDS))} to {f1(Math.max(...SPEEDS))}. A number far outside that may only be how it was drawn.</li>
        </ul>
        <table>
          <thead><tr><th scope="col">Minute</th><th scope="col">Visual field (degrees)</th><th scope="col">Cortex (mm)</th></tr></thead>
          <tbody>{r.t.map((t, i) => <tr key={i}><td>{f1(t)}</td><td>{f1(r.deg[i])}</td><td>{f1(r.mm[i])}</td></tr>)}</tbody>
        </table>
      </details>
      {!practice && (
        <p className="small">
          Drawn {when} in the {side > 0 ? "right" : "left"} half of the visual field, screen {setup.dist} cm from the eye
          {setup.sized ? ", screen size set with a card." : ". The screen size was never set with a card, so the degrees may be well off."}
          {" "}This is one hand-drawn trace. It cannot tell you what caused an episode.
        </p>
      )}
      {!practice && (
        <p className="small print-only">
          Made with Aura Speed, anudeepb.tech/hackathon/neuroquest. A teaching and self-measurement tool, not a diagnosis.
          Map: Dahlem and Hadjikhani 2009.
        </p>
      )}
      <div className="row no-print">
        <button type="button" className="play wide" onClick={again}>Draw again</button>
        {!practice && <button type="button" className="play wide plain" onClick={() => window.print()}>Print for my doctor</button>}
      </div>
    </div>
  );
}

export default function Trace({ ask = 0 }) {
  const [open, setOpen] = useState(null); // "practice" or "real"
  const [res, setRes] = useState(null);
  const [side, setSide] = useState(1);
  const [ppm, setPpm] = useState(() => (typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches ? 6 : 4.8));
  const [sized, setSized] = useState(false);
  const [dist, setDist] = useState(30);
  const [wide, setWide] = useState(() => (typeof window === "undefined" ? 390 : window.innerWidth));
  const out = useRef(null);

  useEffect(() => {
    const on = () => setWide(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  useEffect(() => {
    document.body.classList.toggle("has-own", Boolean(res && !res.practice && !res.got.problem));
    if (res) out.current?.scrollIntoView({ block: "start" });
  }, [res]);

  // The button on the cloth opens practice straight away
  useEffect(() => { if (ask) { setRes(null); setOpen("practice"); } }, [ask]);

  const reach = mmToDeg((wide - 44) / ppm, dist * 10);
  const done = (lines) => {
    const practice = open === "practice";
    setRes({ got: measure(lines), practice, side: practice ? 1 : side, setup: { dist, sized }, when: new Date().toLocaleDateString(undefined, { dateStyle: "long" }) });
    setOpen(null);
  };

  return (
    <section className="below trace" id="trace" aria-labelledby="trace-title">
      <div className="no-print">
        <h2 id="trace-title">Trace your own aura</h2>
        <p>
          Look at a cross and draw the edge of the zigzag each time it has moved. Every line is timed as you draw it.
        </p>
        <p>You get one page to show a doctor, or family who cannot see what you saw.</p>
        <div className="try">
          <p><b>No aura right now?</b> Trace Lashley's five edges and see how close your hand gets.</p>
          <button type="button" className="play wide" onClick={() => { setRes(null); setOpen("practice"); }}>Practice on Lashley's</button>
        </div>

        <details id="real">
          <summary>Set up for a real one</summary>
          <p>Do this before you need it. If any sign in the urgent help box fits, stop and get help instead of drawing.</p>
          <ol className="setup">
            <li>
              <label htmlFor="card">Hold the <b>short side</b> of a bank card along this box. Slide until they match.</label>
              <div className="card" style={{ width: `${CARD_MM * ppm}px` }}>short side of a card</div>
              <input id="card" type="range" min="3" max="7.2" step="0.02" value={ppm} onChange={(e) => { setPpm(Number(e.target.value)); setSized(true); }} aria-valuetext={`${Math.round(CARD_MM * ppm)} pixels wide`} />
            </li>
            <li>
              <label htmlFor="dist">Eye to screen: <b>{dist} cm</b></label>
              <input id="dist" type="range" min="15" max="80" step="1" value={dist} onChange={(e) => setDist(Number(e.target.value))} aria-valuetext={`${dist} centimetres`} />
              <p className="small">At this distance the sheet reaches about {Math.round(reach)} degrees to the side. {reach < 15 ? "Auras often grow past that. A larger screen, or a phone turned sideways, holds more." : "Lashley's last edge was near 15."}</p>
            </li>
            <li>
              <fieldset>
                <legend>Which side of where you look is the aura on?</legend>
                {[[-1, "Left"], [1, "Right"]].map(([v, name]) => (
                  <label key={v} className="pick"><input type="radio" name="side" checked={side === v} onChange={() => setSide(v)} /> {name}</label>
                ))}
              </fieldset>
            </li>
          </ol>
          <button type="button" className="play wide" onClick={() => { setRes(null); setOpen("real"); }}>Open the dark sheet</button>
          <p className="small">Keep your eyes on the cross and draw the outer edge. Three lines or more, over at least {MIN_MINUTES} minutes. The page then unfolds your drawing the way it unfolded Lashley's. Nothing is saved or sent: close the page and the drawing is gone.</p>
        </details>
      </div>
      <div ref={out} className="out">{res && <Result {...res} again={() => { setOpen(res.practice ? "practice" : "real"); setRes(null); }} />}</div>
      {open && <Felt practice={open === "practice"} side={side} pxPerMm={ppm} distMm={dist * 10} onDone={done} onClose={() => setOpen(null)} />}
    </section>
  );
}
