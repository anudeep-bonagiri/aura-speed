"""Digitise the timed aura edges of two more people. The rules were written first: docs/OTHER_PEOPLE_PLAN.md.

Usage: .venv/bin/python spike/digitise_others.py path/to/journal.pone.0005007.g003.png path/to/vision-05-00052-g001.png

- PVV: Figure 3 (b) and (d) of Dahlem and Hadjikhani 2009 (PLoS ONE 4(4): e5007, CC BY), one white line a minute.
- P5: Figure 1 (b) of Wilkinson 2021 (Vision 5(4): 52, CC BY), pencil on a sheet seen from 40 cm.

Method: each drawing's line is followed by hand as a chain of points (GUIDES). A ray from the fixation point every 2 degrees of polar
angle is cut with that chain, and the last crossing is the drawing's edge. On PVV's thick white lines the crossing then moves to
the middle of the line. This script prints no speed on purpose: look at public/others.png first, then run spike/others.py.
"""
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage, optimize

STEP, MIN_ANGLES, MIN_DRAWINGS = 2, 5, 4
LEFT_EDGE_X, RIGHT_CROSS = 3381.5, (2436.0, 3060.5)

def scaled(points, k, x0, y0):
    return [(x0 + x / k, y0 + y / k) for x, y in points]

# Each guide was read off an enlarged piece of the figure. scaled() turns it back into figure pixels.
B1 = lambda p: scaled(p, 2, 2560, 780)   # Figure 3 (b), 2x
B2 = lambda p: scaled(p, 8, 3180, 900)   # its centre, 8x
D = lambda p: scaled(p, 3, 2400, 2980)   # Figure 3 (d), 3x
P = lambda p: scaled(p, 1, 240, 1700)    # Figure 1 (b) of Wilkinson 2021
GUIDES = {
    "pvv-left": {
        4: [B2([(1330,590),(1180,625),(1080,690),(1055,760),(1110,830),(1240,855)])],
        5: [B2([(1160,530),(1010,610),(880,700),(870,780),(960,890),(1080,960),(1200,985),(1320,1000)])],
        6: [B2([(905,590),(790,680),(680,790),(625,900),(625,990),(680,1060),(800,1100),(1000,1085),(1200,1080),(1350,1060)])],
        7: [B2([(660,690),(500,800),(330,950),(190,1080),(165,1180),(180,1290),(250,1350),(500,1350),(700,1345),(900,1280),(1080,1210),(1200,1160)])],
        8: [B1([(1420,350),(1330,410),(1240,490),(1190,560),(1190,610),(1250,640),(1350,625),(1450,590),(1540,565)])],
        9: [B1([(1410,305),(1250,400),(1100,480),(1000,565),(945,645),(960,680),(1080,730),(1200,765),(1280,765),(1380,740),(1455,700),(1480,660),(1550,630)])],
        10: [B1([(1350,275),(1250,330),(1170,395),(1000,500),(820,590),(797,620),(795,720),(820,775),(890,795),(1080,800),(1200,845),(1310,860),(1400,840),(1600,700)])],
        11: [B1([(1325,250),(1200,330),(1000,455),(800,560),(700,630),(620,700),(530,755),(505,785),(530,830),(700,850),(880,880),(960,905),(1200,900),(1340,935),(1400,920),(1620,805)])],
        12: [B1([(1255,240),(1150,310),(1080,375),(900,480),(740,570),(700,610),(690,700),(690,800),(705,880),(700,1050),(730,1085),(800,1070),(940,1025),(1060,1035),(1200,1130),(1270,1150),(1440,1020),(1600,910)])],
        13: [B1([(1140,225),(1000,310),(850,395),(760,470),(650,610),(620,720),(603,850),(605,1050),(650,1190),(740,1240),(840,1200),(910,1110),(970,1020),(1080,995),(1160,1040),(1200,1160),(1300,1250),(1370,1275),(1420,1250),(1540,1080),(1640,980)])],
    },
    "pvv-right": {
        1: [D([(350,300),(290,310),(235,330)])],
        2: [D([(460,350),(400,375),(330,385),(270,382),(215,365)])],
        3: [D([(145,415),(200,460),(280,495),(340,515),(390,515),(430,485),(470,450)])],
        4: [D([(150,580),(210,630),(280,670),(340,680),(400,665),(470,630),(525,605),(550,560),(585,530)])],
        5: [D([(180,715),(240,765),(310,800),(400,810),(500,800),(570,770),(640,730),(675,690),(695,630)])],
        6: [D([(195,850),(270,925),(340,985),(410,1005),(480,1000),(590,955),(690,895),(740,825)])],
        7: [D([(215,1030),(290,1130),(340,1155),(420,1160),(520,1150),(640,1120),(705,1040)])],
        8: [D([(195,1270),(240,1340),(310,1380),(380,1395),(440,1380),(510,1310)])],
    },
    # Minutes since the first drawing, at 10:05. Where her pen went over an edge more than once, every pass is here.
    "p5": {
        0: [P([(111,665),(130,663),(145,669),(154,677),(159,687),(156,699),(151,710),(144,721),(135,731),(125,739),(112,742)])],
        5: [P([(268,686),(280,670),(290,665),(294,668),(295,681)]),
            P([(308,669),(302,676),(306,680),(317,683),(340,692),(360,702),(372,709),(382,718),(390,728),(397,742),(401,755),(404,766),(412,776),(425,784),(440,790),(455,797),(470,804),(481,812)])],
        10: [P([(306,620),(304,638),(306,641),(318,630),(335,620),(343,619),(347,625),(347,637),(344,655),(346,673),(352,681),(363,681),(378,672),(395,655),(405,647),(409,655),(406,680),(407,696),(418,690),(432,680),(448,676),(458,677),(464,684),(467,695),(467,705),(460,720),(460,729),(468,731),(485,727),(500,718),(515,713),(530,707),(538,706),(542,715),(537,728),(530,745),(530,758),(537,767),(548,769),(565,760),(580,745),(594,731),(592,748),(588,770),(590,785),(600,794),(615,794),(632,789),(648,779),(657,772),(662,780),(661,800),(659,820),(662,832)])],
        15: [P([(660,577),(680,575),(700,570),(720,566),(735,567),(738,570),(734,576),(722,583),(717,588),(720,591),(735,590),(750,586),(775,585),(780,588),(778,593),(768,600),(770,603),(785,601),(800,599),(807,598),(800,602),(780,611),(765,620),(760,627),(763,630),(790,630),(815,628),(832,630),(838,634),(840,638),(836,644),(830,652),(832,655),(838,656),(870,655),(895,655),(899,658),(894,662),(870,671),(858,679),(856,684),(861,686),(890,687),(910,690),(920,695),(922,701),(915,707),(900,715),(898,720),(925,725),(955,725),(959,729),(959,735),(945,742),(930,752),(926,757),(928,761),(945,763),(960,764),(966,768),(962,774),(950,781),(943,790),(945,796),(955,798),(972,802),(981,808),(982,814),(975,822),(964,832),(963,838),(970,842),(985,845),(1000,849),(1008,855)])],
        20: [P([(1060,492),(1078,481),(1088,474),(1094,467)]), P([(1050,491),(1057,496),(1060,505),(1058,513),(1040,528)]),
             P([(1020,524),(1040,527),(1070,527),(1086,529),(1092,536),(1091,542),(1080,552),(1066,562),(1050,576),(1043,587),(1043,596),(1048,600),(1062,608),(1080,614),(1093,622)]),
             P([(1030,554),(1050,557),(1068,560),(1078,566),(1080,574),(1076,582),(1060,592),(1048,600)]),
             P([(1030,562),(1040,570),(1060,575),(1073,582),(1080,592),(1079,601),(1070,613),(1066,622),(1066,632),(1072,642),(1085,652),(1097,665),(1103,677),(1104,690),(1101,705),(1097,715),(1098,723),(1105,732),(1115,740),(1120,750),(1118,762),(1125,772),(1133,783),(1135,795),(1131,812),(1132,830),(1137,845),(1139,852)])],
    },
}

def ten_degree_circle(rgb, guess, r_guess):
    """Centre and radius, in pixels, of the printed 10 degree circle, from its black dots."""
    dark = np.argwhere(rgb.max(2) < 70)[:, ::-1].astype(float)
    x0, y0, r = *guess, r_guess
    for tol in (18, 8, 5):
        near = dark[abs(np.hypot(dark[:, 0] - x0, dark[:, 1] - y0) - r) < tol]
        x0, y0, r = optimize.least_squares(lambda v: np.hypot(near[:, 0] - v[0], near[:, 1] - v[1]) - v[2], (x0, y0, r), loss="soft_l1").x
    return (x0, y0), r

def to_line_ends(chain, by=4):
    """My chains stop at the middle of a line's blunt end. Carry the first and last piece on by half a line width."""
    def on(a, b):
        k = by / math.hypot(b[0] - a[0], b[1] - a[1])
        return (b[0] + (b[0] - a[0]) * k, b[1] + (b[1] - a[1]) * k)
    return [on(chain[1], chain[0]), *chain, on(chain[-2], chain[-1])]

def last_crossing(chains, origin, side, az):
    ux, uy = side * math.cos(math.radians(az)), -math.sin(math.radians(az))
    best = None
    for chain in chains:
        for (x1, y1), (x2, y2) in zip(chain, chain[1:]):
            ax, ay, vx, vy = x1 - origin[0], y1 - origin[1], x2 - x1, y2 - y1
            den = vx * uy - vy * ux
            if abs(den) < 1e-9: continue
            s = (ay * ux - ax * uy) / den            # place along the piece of line
            r = (ay * vx - ax * vy) / den            # distance along the ray
            if 0 <= s <= 1 and r > 0 and (best is None or r > best): best = r
    return best

def to_line_centre(white, origin, side, az, r, reach=5, widest=16):
    """Move a crossing to the middle of the white line it is on. Left alone where two lines touch, or where a printed number cuts the line."""
    ux, uy = side * math.cos(math.radians(az)), -math.sin(math.radians(az))
    rs = np.arange(r - 30, r + 30, 0.25)
    hit = white[np.round(origin[1] + rs * uy).astype(int), np.round(origin[0] + rs * ux).astype(int)]
    lab, n = ndimage.label(hit)
    runs = [(rs[lab == i + 1][0], rs[lab == i + 1][-1]) for i in range(n)]
    runs = [(a, b) for a, b in runs if a - reach <= r <= b + reach]
    if not runs: return r
    a, b = min(runs, key=lambda q: abs((q[0] + q[1]) / 2 - r))
    centre = (a + b) / 2
    return centre if 6 <= b - a <= widest and abs(centre - r) <= reach else r

def longest_shared_run(edges):
    """The longest unbroken run of drawings that shares at least MIN_ANGLES polar angles. Ties go to the run with more angles."""
    t = sorted(edges); best = None
    for i in range(len(t)):
        for j in range(i + MIN_DRAWINGS, len(t) + 1):
            shared = sorted(set.intersection(*[set(edges[m]) for m in t[i:j]]))
            if len(shared) >= MIN_ANGLES and (best is None or (j - i, len(shared)) > (len(best[0]), len(best[1]))): best = (t[i:j], shared)
    return best

def main(plos, vision):
    fig3 = np.array(Image.open(plos).convert("RGB")).astype(int)
    fig1 = np.array(Image.open(vision).convert("RGB")).astype(int)
    left, left_r = ten_degree_circle(fig3, (3382, 986), 581)
    right, right_r = ten_degree_circle(fig3, (2437, 3061), 581)
    # Fixation point. On the right it is the printed cross. On the left the cross is hidden behind a white patch, so I take the
    # straight edge of the half disc, where the cross sits on the right, and the height of the circle's centre.
    print("circle centres: left (%.1f, %.1f), right (%.1f, %.1f)" % (*left, *right))
    left, right = (LEFT_EDGE_X, left[1]), RIGHT_CROSS
    # Wilkinson: the frame round Figure 1 (b) is the edge of a sheet 28 cm tall. Seen from 40 cm.
    top, bottom = 1700 + 20, 1700 + 1478
    px_per_cm = (bottom - top) / 28
    on_sheet = lambda r: math.degrees(math.atan(r / px_per_cm / 40))
    print("fixation: left (%.1f, %.1f), 10 degrees = %.1f px; right (%.1f, %.1f), 10 degrees = %.1f px" % (*left, left_r, *right, right_r))
    print("Wilkinson sheet: %.1f px per cm" % px_per_cm)
    white = fig3.min(2) > 200
    ink = {"pvv-left": white, "pvv-right": white, "p5": fig1.max(2) < 215}
    setup = {"pvv-left": (left, -1, lambda r: 10 * r / left_r), "pvv-right": (right, 1, lambda r: 10 * r / right_r), "p5": ((274, 2419), 1, on_sheet)}
    out, marks = {}, {}
    for key, guides in GUIDES.items():
        origin, side, degrees = setup[key]
        far = ndimage.distance_transform_edt(~ink[key])
        edges = {}
        for minute, chains in guides.items():
            if key != "p5": chains = [to_line_ends(c) for c in chains]
            edges[minute] = {}
            for az in range(-88, 89, STEP):
                r = last_crossing(chains, origin, side, az)
                if r is None: continue
                if key != "p5": r = to_line_centre(white, origin, side, az, r)
                edges[minute][az] = r
        run, shared = longest_shared_run(edges)
        xy = {m: [(origin[0] + side * edges[m][a] * math.cos(math.radians(a)), origin[1] - edges[m][a] * math.sin(math.radians(a))) for a in shared] for m in run}
        miss = max(far[int(round(y)), int(round(x))] for m in run for x, y in xy[m])
        print("%s: drawings %s of %s, %d shared angles %d to %d, worst distance to the drawn line %.1f px" % (key, run, sorted(guides), len(shared), shared[0], shared[-1], miss))
        out[key] = [{"minute": m, "points": [{"az_deg": a, "ecc_deg": round(degrees(edges[m][a]), 3)} for a in shared]} for m in run]
        marks[key] = xy
    with open("src/data/others.json", "w") as f: json.dump(out, f, indent=1)
    overlay(fig3, fig1, marks)

def overlay(fig3, fig1, marks, path="public/others.png", width=1500):
    """The measured points on the published drawings, cropped to where they are: PVV left and right on top, P5 below."""
    def tile(img, box, key, r):
        im = Image.fromarray(img.astype("uint8")); d = ImageDraw.Draw(im)
        for x, y in sum(marks[key].values(), []): d.ellipse((x - r, y - r, x + r, y + r), fill=(20, 20, 20), outline=(255, 255, 255))
        return im.crop(box)
    fit = lambda im, w: im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    a, b = tile(fig3, (2740, 860, 3440, 1500), "pvv-left", 5), tile(fig3, (2400, 2990, 2980, 3520), "pvv-right", 5)
    wide = round((width - 20) * 0.5)
    a, b, c = fit(a, wide), fit(b, wide), fit(tile(fig1, (240, 2120, 1400, 2620), "p5", 7), width)
    top = min(a.height, b.height)
    sheet = Image.new("RGB", (width, top + 20 + c.height), (20, 20, 20))
    sheet.paste(a.crop((0, 0, wide, top)), (0, 0)); sheet.paste(b.crop((0, 0, wide, top)), (width - wide, 0)); sheet.paste(c, (0, top + 20))
    sheet.quantize(256).save(path, optimize=True)

if __name__ == "__main__":
    if len(sys.argv) != 3: sys.exit("give the paths to the two figures: " + __doc__.split("\n\n")[1])
    main(*sys.argv[1:])
