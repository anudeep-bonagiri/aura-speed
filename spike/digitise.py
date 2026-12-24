"""Digitise the leading edge of each timed aura outline in Figure 1(a) of
Dahlem and Hadjikhani 2009 (PLoS ONE 4(4): e5007, CC BY), which redraws
Lashley 1941.

Usage: .venv/bin/python spike/digitise.py path/to/journal.pone.0005007.g001.png

Method: cast a ray from the fixation point at each polar angle, find where it
crosses a thick drawn line, and follow each outline's outer edge from a
hand-picked starting crossing at -40 degrees. Neighbouring outlines overlap, so
a ray meets ten lines there, in this order: 5 inner, 7 inner, 5 outer, 9 inner,
7 outer, 11 inner, 9 outer, 15 inner, 11 outer, 15 outer. The order was read by
following each closed outline through its crossings, and checked by drawing the
mapped points on the authors' own cortex panel, Figure 1(b), where the five
outlines are easy to tell apart: public/overlay.png. Only the range of polar
angles where all five outer edges are cleanly separate is kept.
"""
import sys, math, json
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from spike import cortex_mm, fit

# Calibration measured from the figure's own dashed polar grid.
ORIGIN = (88.5, 472.0)        # fixation point, pixels
PX_PER_DEG = 29.8             # 1, 5, 10, 15 degree circles sit at 30, 149, 298, 447 px
SEED_AZ = -40
SEEDS_PX = {5: 92.2, 7: 129.2, 9: 196.7, 11: 265.6, 15: 431.1}  # outer edge radius at SEED_AZ
AZ_MIN, AZ_MAX, KEEP_EVERY = -58, -22, 2
MAX_JUMP_PX = 6.0

def crossings(thick, az, rmax=560):
    ca, sa = math.cos(math.radians(az)), math.sin(math.radians(az))
    rs = np.arange(4, rmax, 0.25)
    xs = np.round(ORIGIN[0] + rs * ca).astype(int)
    ys = np.round(ORIGIN[1] - rs * sa).astype(int)
    ok = (xs >= 0) & (xs < thick.shape[1]) & (ys >= 0) & (ys < thick.shape[0])
    hit = np.zeros(len(rs), bool)
    hit[ok] = thick[ys[ok], xs[ok]]
    out, start = [], None
    for i, h in enumerate(hit):
        if h and start is None:
            start = i
        if not h and start is not None:
            a, b = rs[start], rs[i - 1]
            if b - a > 6.5:   # two outlines touching: take a line centre just inside each side
                out += [a + 2.0, b - 2.0]
            else:
                out.append((a + b) / 2)
            start = None
    return out

# Figure 1(b) shows the same outlines on the cortex. Its origin and scale, in pixels, read from its 0 to 60 mm axis.
B_ORIGIN = (642.0, 502.0)
B_PX_PER_MM = 13.68

def to_panel_b(p):
    a = math.radians(p["az_deg"])
    w = 17.3 * np.log(p["ecc_deg"] * complex(math.cos(a), math.sin(a)) / 0.75 + 1)
    return B_ORIGIN[0] + w.real * B_PX_PER_MM, B_ORIGIN[1] - w.imag * B_PX_PER_MM

def check_panel_b(thick, fronts):
    """How far each mapped point lands from the nearest line drawn in Figure 1(b), in mm. Tests the map and the scale."""
    far = ndimage.distance_transform_edt(~thick)
    for m, pts in fronts.items():
        miss = [far[int(round(y)), int(round(x))] / B_PX_PER_MM for x, y in map(to_panel_b, pts)]
        print(m, "min, distance to the line in Figure 1(b): mean %.2f mm, worst %.2f mm" % (sum(miss) / len(miss), max(miss)))

def panel_b_speed(thick):
    """Second measurement, without panel (a): read the outer edges straight off the authors' cortex panel, along the
    same polar angles, and fit the same line. Angles where the ten lines do not separate cleanly are skipped."""
    slopes = []
    for az in range(AZ_MIN, AZ_MAX + 1, KEEP_EVERY):
        lines, start, last = [], None, None
        for ecc in np.arange(0.8, 19, 0.004):
            x, y = to_panel_b({"az_deg": az, "ecc_deg": ecc})
            hit = thick[int(round(y)), int(round(x))]
            if hit and start is None:
                start = ecc
            if not hit and start is not None:
                mm = cortex_mm((start + last) / 2, az)
                if lines and mm - lines[-1] < 0.7:   # one drawn line met twice
                    lines[-1] = (lines[-1] + mm) / 2
                else:
                    lines.append(mm)
                start = None
            last = ecc
        if len(lines) == 10:
            slopes.append(fit(sorted(SEEDS_PX), [lines[i] for i in (2, 4, 6, 8, 9)])[0])
    print("speed read straight from Figure 1(b): %.2f mm/min, mean of %d polar angles, %.2f to %.2f" % (
        sum(slopes) / len(slopes), len(slopes), min(slopes), max(slopes)))

def overlay(g, fronts, out="public/overlay.png"):
    """The measured points on both panels of the published figure, in the page's colours."""
    k = (g / 255.0)[..., None]
    im = Image.fromarray((np.array([20, 20, 20]) * k + np.array([239, 234, 224]) * (1 - k)).astype("uint8"))
    d = ImageDraw.Draw(im)
    for pts in fronts.values():
        for p in pts:
            a, r = math.radians(p["az_deg"]), p["ecc_deg"] * PX_PER_DEG
            for x, y in ((ORIGIN[0] + r * math.cos(a), ORIGIN[1] - r * math.sin(a)), to_panel_b(p)):
                d.ellipse((x - 3, y - 3, x + 3, y + 3), fill=(53, 201, 214))
    im.crop((0, 270, im.width, 970)).save(out, optimize=True)

def main(path):
    g = np.asarray(Image.open(path).convert("L"))
    thick = ndimage.binary_erosion(g < 110, structure=np.ones((3, 3)))  # drops the thin dashed grid
    fronts = {}
    for minute, seed in SEEDS_PX.items():
        pts = {}
        for step in (-1, 1):
            r, az = seed, SEED_AZ
            while AZ_MIN <= az <= AZ_MAX:
                guess = r
                cs = crossings(thick, az)
                best = min(cs, key=lambda c: abs(c - guess))
                if abs(best - guess) > MAX_JUMP_PX:
                    sys.exit(f"lost the {minute} min outline at {az} degrees (nearest line {best:.1f} px, expected {guess:.1f})")
                r = best
                pts[az] = r
                az += step
        fronts[minute] = [
            {"az_deg": az, "ecc_deg": round(pts[az] / PX_PER_DEG, 3)}
            for az in range(AZ_MIN, AZ_MAX + 1, KEEP_EVERY)
        ]
    doc = {
        "name": "Lashley 1941, as redrawn in Dahlem and Hadjikhani 2009, Figure 1(a)",
        "source": "Dahlem MA, Hadjikhani N (2009) Migraine aura: retracting particle-like waves in weakly susceptible cortex. PLoS ONE 4(4): e5007. https://doi.org/10.1371/journal.pone.0005007",
        "original": "Lashley KS (1941) Patterns of cerebral integration indicated by the scotomas of migraine. Arch Neurol Psychiatry 46: 331-339.",
        "license": "CC BY (PLoS ONE open access). Points below were digitised from the figure by spike/digitise.py.",
        "what": "Leading (outer) edge of the scotoma at each time, right visual hemifield. az_deg is the polar angle from the horizontal meridian (negative is the lower field). ecc_deg is the distance from fixation in degrees.",
        "calibration": {"origin_px": ORIGIN, "px_per_deg": PX_PER_DEG, "tracing_error_deg": round(1.5 / PX_PER_DEG, 3)},
        "fronts": [{"minute": m, "points": fronts[m]} for m in sorted(fronts)],
    }
    with open("src/data/lashley1941.json", "w") as f:
        json.dump(doc, f, indent=1)
    for m in sorted(fronts):
        print(m, "min:", " ".join(f"{p['ecc_deg']:.2f}" for p in fronts[m]))
    check_panel_b(thick, fronts)
    panel_b_speed(thick)
    overlay(g, fronts)

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("give the path to the figure PNG (download: https://journals.plos.org/plosone/article/figure/image?size=large&id=10.1371/journal.pone.0005007.g001)")
    main(sys.argv[1])
