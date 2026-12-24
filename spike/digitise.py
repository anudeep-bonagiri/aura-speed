"""Digitise the leading edge of each timed aura outline in Figure 1(a) of
Dahlem and Hadjikhani 2009 (PLoS ONE 4(4): e5007, CC BY), which redraws
Lashley 1941.

Usage: .venv/bin/python spike/digitise.py path/to/journal.pone.0005007.g001.png

Method: cast a ray from the fixation point at each polar angle, find where it
crosses a thick drawn line, and follow each outline's outer edge from a
hand-picked starting crossing at -40 degrees. The starting crossings were
assigned by eye from a zoomed overlay. Only the range of polar angles where
all five outer edges are cleanly separate is kept.
"""
import sys, math, json
import numpy as np
from PIL import Image
from scipy import ndimage

# Calibration measured from the figure's own dashed polar grid.
ORIGIN = (88.5, 472.0)        # fixation point, pixels
PX_PER_DEG = 29.8             # 1, 5, 10, 15 degree circles sit at 30, 149, 298, 447 px
SEED_AZ = -40
SEEDS_PX = {5: 79.6, 7: 129.2, 9: 154.0, 11: 265.6, 15: 430.1}  # outer edge radius at SEED_AZ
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

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("give the path to the figure PNG (download: https://journals.plos.org/plosone/article/figure/image?size=large&id=10.1371/journal.pone.0005007.g001)")
    main(sys.argv[1])
