"""Does the wave stay near even on the cortex in anyone but Lashley? The marks were set first: docs/OTHER_PEOPLE_PLAN.md.

Run: python3 spike/others.py
Same map, same line fit and same control as spike/spike.py. Python standard library only.
"""
import itertools, json, math, os
import spike
from spike import Seeded, analyse, change, fit, steady

HERE = os.path.dirname(__file__)
load = lambda name: json.load(open(os.path.join(HERE, "..", "src", "data", name)))
off = lambda ratio: abs(math.log(ratio)) if ratio > 0 else math.inf   # how far a ratio is from 1, as a multiple

def whole_range(fronts, shift=0.5):
    """Lowest and highest slope with each whole drawing moved in, not at all, or out. Each drawing adds its own share to the slope, so
    the worst case is the worst choice drawing by drawing: the same answer as trying all 3^n combinations."""
    t = [f["minute"] for f in fronts]; mt = sum(t) / len(t); sxx = sum((x - mt) ** 2 for x in t)
    low = high = 0
    for f, x in zip(fronts, t):
        part = [sum(spike.cortex_mm(max(p["ecc_deg"] + s, 0.01), p["az_deg"]) for p in f["points"]) / len(f["points"]) * (x - mt) / sxx for s in (-shift, 0, shift)]
        low += min(part); high += max(part)
    return low, high

def report(name, fronts, test=True):
    r, ctl = analyse(fronts), analyse(steady(fronts))
    t = r["t"]
    print("\n== %s: %d drawings, minutes %s to %s, %d angles" % (name, len(t), t[0], t[-1], len(fronts[0]["points"])))
    print("minute / degrees out / mm on the cortex:", "  ".join("%d: %.2f, %.2f" % x for x in zip(t, r["deg"], r["mm"])))
    step = lambda y: " ".join("%.2f" % ((b - a) / (v - u)) for a, b, u, v in zip(y, y[1:], t, t[1:]))
    print("steps, degrees a minute:", step(r["deg"])); print("steps, mm a minute:     ", step(r["mm"]))
    print("speed %.2f mm/min, R2 %.3f (field of view: R2 %.3f)" % (r["slope"], r["r2"], r["r2_deg"]))
    print("late over early at minute %d: field of view %.2f, cortex %.2f, control %.2f" % (t[len(t) // 2], r["ratio_deg"], r["ratio_mm"], ctl["ratio_mm"]))
    low, high = whole_range(fronts)
    print("whole drawings off by 0.5 deg, worst case: %.2f to %.2f" % (low, high))
    out = [analyse(fronts[:i] + fronts[i + 1:])["slope"] for i in range(len(fronts))]
    print("one drawing left out: %.2f to %.2f" % (min(out), max(out)))
    rng = Seeded(1941); js = sorted(analyse(fronts, 0.5, rng)["slope"] for _ in range(2000))
    print("every point off by up to 0.5 deg, 95 of 100 runs: %.2f to %.2f" % (js[50], js[1949]))
    rng = Seeded(1941); ts = sorted(fit([m + rng.uniform(-0.5, 0.5) for m in t], r["mm"])[0] for _ in range(2000))
    print("every time off by up to half a minute, 95 of 100 runs: %.2f to %.2f" % (ts[50], ts[1949]))
    spike.A, spike.E2 = 29.2, 3.67
    two, ctl2 = analyse(fronts), analyse(steady(fronts))
    print("second map (Dougherty 2003): %.2f mm/min, R2 %.3f, late over early %.2f, control %.2f" % (two["slope"], two["r2"], two["ratio_mm"], ctl2["ratio_mm"]))
    spike.A, spike.E2 = 17.3, 0.75
    marks = [("straight line, R2 0.95 or more", r["r2"] >= 0.95), ("late over early between 0.67 and 1.5", 0.67 <= r["ratio_mm"] <= 1.5),
             ("nearer to even than the field of view and the control", off(r["ratio_mm"]) < off(r["ratio_deg"]) and off(r["ratio_mm"]) < off(ctl["ratio_mm"]))]
    for text, ok in marks: print("  %s: %s" % ("yes" if ok else "NO ", text))
    print("  speed range overlaps 2 to 5 mm/min: %s" % ("yes" if low <= 5 and high >= 2 else "NO"))
    ok = all(m[1] for m in marks)
    print("  " + ("supports steady on the cortex" if ok else "goes against steady on the cortex") + ("" if test else " (not part of the test: his drawings helped set the marks)"))
    return ok

def main():
    others = load("others.json")
    report("Lashley", load("lashley1941.json")["fronts"], test=False)
    left, right = report("Person 2, PVV, left side", others["pvv-left"]), report("Person 2, PVV, right side", others["pvv-right"])
    p5 = report("Person 3, P5", others["p5"])
    print("\nRESULT: person 2 %s, person 3 %s" % tuple("supports" if x else "goes against" for x in (left and right, p5)))

if __name__ == "__main__":
    main()
