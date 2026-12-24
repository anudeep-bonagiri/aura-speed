"""Spike: does Lashley's aura move at a steady speed on the cortex?

Run: python3 spike/spike.py
Reads src/data/lashley1941.json (made by spike/digitise.py from the open-access
PLoS ONE figure). Uses only the Python standard library. Exits non-zero if the
kill test in briefs/spike.md is met.
"""
import itertools, json, math, random, statistics, sys, os

A, E2 = 17.3, 0.75   # as used by Dahlem and Hadjikhani 2009, attributed to Horton and Hoyt 1991
V1_AREA_FACTOR = 2.5  # V1 area varies about 2.5 fold between people (Dougherty et al. 2003)
BLIND_SPOT_2009 = 10  # degrees: Dahlem and Hadjikhani 2009 set the scale of the drawings with this
BLIND_SPOT_2021 = 16  # degrees: where Ling et al. 2021 put it

def cortex_mm(ecc, az):
    """Distance in mm from the foveal end of V1 to the point (ecc, az), measured
    along the line of constant polar angle on the map w = A*log(z/E2 + 1)."""
    c, s = math.cos(math.radians(az)), abs(math.sin(math.radians(az)))
    if s < 1e-9:
        return A * math.log(ecc / E2 + 1)
    return A * (math.asinh((ecc + E2 * c) / (E2 * s)) - math.asinh(c / s))

def fit(xs, ys):
    n = len(xs); mx = sum(xs) / n; my = sum(ys) / n
    sxx = sum((x - mx) ** 2 for x in xs); sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    syy = sum((y - my) ** 2 for y in ys)
    slope = sxy / sxx
    return slope, my - slope * mx, (sxy * sxy) / (sxx * syy)

def analyse(fronts, jitter=0.0, rng=None):
    t = [f["minute"] for f in fronts]
    n = len(fronts[0]["points"])
    ecc = [[p["ecc_deg"] + (rng.uniform(-jitter, jitter) if rng else 0) for p in f["points"]] for f in fronts]
    az = [p["az_deg"] for p in fronts[0]["points"]]
    mm = [[cortex_mm(max(e, 0.01), a) for e, a in zip(row, az)] for row in ecc]
    deg_mean = [sum(r) / n for r in ecc]; mm_mean = [sum(r) / n for r in mm]
    slope, icpt, r2 = fit(t, mm_mean)
    per_az = [fit(t, [mm[i][j] for i in range(len(t))])[0] for j in range(n)]
    def late_over_early(y, mid=len(t) // 2):
        return ((y[-1] - y[mid]) / (t[-1] - t[mid])) / ((y[mid] - y[0]) / (t[mid] - t[0]))
    return {"t": t, "deg": deg_mean, "mm": mm_mean, "slope": slope, "intercept": icpt, "r2": r2,
            "r2_deg": fit(t, deg_mean)[2], "per_az": per_az,
            "ratio_deg": late_over_early(deg_mean), "ratio_mm": late_over_early(mm_mean),
            "splits": [(t[m], late_over_early(deg_mean, m), late_over_early(mm_mean, m)) for m in range(1, len(t) - 1)]}

def change(fronts, ecc):
    """The same drawings with every eccentricity replaced by ecc(value, drawing number, point number)."""
    return [{"minute": f["minute"], "points": [{"az_deg": p["az_deg"], "ecc_deg": ecc(p["ecc_deg"], i, j)}
            for j, p in enumerate(f["points"])]} for i, f in enumerate(fronts)]

def rescaled(fronts):
    """Put the blind spot at 16 degrees instead of 10, on the same flat sheet."""
    k = math.tan(math.radians(BLIND_SPOT_2021)) / math.tan(math.radians(BLIND_SPOT_2009))
    return change(fronts, lambda e, i, j: math.degrees(math.atan(k * math.tan(math.radians(e)))))

def steady(fronts):
    """Control: same start and end, but the edge crosses the visual field at a steady speed."""
    t = [f["minute"] for f in fronts]; a, b = fronts[0]["points"], fronts[-1]["points"]
    return change(fronts, lambda e, i, j: a[j]["ecc_deg"] + (b[j]["ecc_deg"] - a[j]["ecc_deg"]) * (t[i] - t[0]) / (t[-1] - t[0]))

def main():
    path = os.path.join(os.path.dirname(__file__), "..", "src", "data", "lashley1941.json")
    if not os.path.exists(path):
        print("Missing src/data/lashley1941.json. Run spike/digitise.py on the PLoS ONE figure first."); sys.exit(2)
    fronts = json.load(open(path))["fronts"]
    r = analyse(fronts)
    print("Lashley 1941 outlines, leading edge, polar angles %d to %d degrees, %d points per outline" % (
        fronts[0]["points"][0]["az_deg"], fronts[0]["points"][-1]["az_deg"], len(fronts[0]["points"])))
    print("minute   visual field (deg)   cortex (mm)")
    for t, d, m in zip(r["t"], r["deg"], r["mm"]):
        print("%6d   %18.2f   %11.2f" % (t, d, m))
    print("step speeds, visual field (deg/min):", " ".join("%.2f" % ((r["deg"][i+1]-r["deg"][i])/(r["t"][i+1]-r["t"][i])) for i in range(len(r["t"])-1)))
    print("step speeds, cortex (mm/min):       ", " ".join("%.2f" % ((r["mm"][i+1]-r["mm"][i])/(r["t"][i+1]-r["t"][i])) for i in range(len(r["t"])-1)))
    print("straight-line fit on cortex: %.2f mm/min, R^2 = %.3f" % (r["slope"], r["r2"]))
    print("straight-line fit in visual field: R^2 = %.3f" % r["r2_deg"])
    print("late speed / early speed (minutes %d-%d over %d-%d): visual field %.2f, cortex %.2f" % (
        r["t"][len(r["t"])//2], r["t"][-1], r["t"][0], r["t"][len(r["t"])//2], r["ratio_deg"], r["ratio_mm"]))
    print("every split, visual field / cortex:", ", ".join("minute %d: %.2f / %.2f" % x for x in r["splits"]))
    ctl = analyse(steady(fronts))
    print("control, an edge at a steady speed in the visual field: visual field %.2f, cortex %.2f" % (ctl["ratio_deg"], ctl["ratio_mm"]))
    pa = sorted(r["per_az"])
    print("slope per polar angle: min %.2f, median %.2f, max %.2f mm/min" % (pa[0], statistics.median(pa), pa[-1]))
    k = V1_AREA_FACTOR ** 0.25
    print("V1 size band (area varies %.1f fold, so lengths vary by sqrt): %.2f to %.2f mm/min" % (V1_AREA_FACTOR, r["slope"] / k, r["slope"] * k))
    rng = random.Random(1941)
    js = sorted(analyse(fronts, 0.5, rng)["slope"] for _ in range(2000))
    jr = sorted(analyse(fronts, 0.5, rng)["r2"] for _ in range(2000))
    print("tracing jitter of +/-0.5 deg on every point, 2000 runs: slope %.2f to %.2f mm/min (95%%), R^2 never below %.3f" % (js[50], js[1949], jr[0]))
    whole = [analyse(change(fronts, lambda e, i, j: e + c[i]))["slope"] for c in itertools.product((-0.5, 0, 0.5), repeat=len(fronts))]
    print("each whole drawing moved in or out by 0.5 deg, all %d combinations: slope %.2f to %.2f mm/min" % (len(whole), min(whole), max(whole)))
    out = [analyse(fronts[:i] + fronts[i+1:])["slope"] for i in range(len(fronts))]
    print("leaving out one drawing at a time: slope %.2f to %.2f mm/min" % (min(out), max(out)))
    print("blind spot at %d deg instead of the %d deg the 2009 paper assumes: slope %.2f mm/min" % (BLIND_SPOT_2021, BLIND_SPOT_2009, analyse(rescaled(fronts))["slope"]))
    print("published: about 3 mm/min (Dahlem and Hadjikhani 2009), 2 to 3 mm/min (Hansen et al. 2013)")
    jitter_width, band_width = js[1949] - js[50], r["slope"] * k - r["slope"] / k
    # The map squeezes late steps, so the cortex ratio is always the smaller one. The real test is where the two land:
    # above 1 in the visual field and not above 1 on the cortex at every split, while staying well clear of the control.
    ok = (r["r2"] >= 0.95 and 2.0 <= r["slope"] <= 5.0 and jitter_width < band_width
          and all(d > 1.3 and m < 1.05 for _, d, m in r["splits"]) and r["ratio_mm"] > 1.5 * ctl["ratio_mm"])
    print("RESULT:", "PASS" if ok else "KILL")
    sys.exit(0 if ok else 1)

if __name__ == "__main__":
    main()
