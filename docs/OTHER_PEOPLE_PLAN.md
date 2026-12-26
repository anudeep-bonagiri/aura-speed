# Plan: does it hold in anyone else?

Written and committed on 26 December 2026, before anything below was measured. I had looked at the figures to see
whether they could be measured. I had not taken a position, a distance or a speed from any of them.

**Question.** Lashley's five drawings came out close to even on the cortex. That is one person. Does the same map and
the same line fit give the same answer on timed drawings by other people?

## Which drawings count

All of these must be true:

1. One person drew the edge of their own aura while it was happening.
2. At least four drawings of the same attack, each with its own printed time.
3. The point the eyes were fixed on is marked, and the paper gives a scale in degrees or enough to work it out.
4. The edge moves outward from the centre of sight. The page can only measure an edge that moves out.
5. I can open the source page myself.

Two people pass.

- **Person 2, "PVV".** A research engineer who trained himself to record his auras, one line a minute. Two attacks, one on
  each side: Figure 3 (b) and (d) of Dahlem and Hadjikhani 2009, PLoS ONE 4(4): e5007, CC BY. Scale: the printed 10 degree circle.
- **Person 3, "P5".** A woman in a McGill University study who drew on a paper map with a string holding her eyes at 40 cm, about every five
  minutes. Figure 1 (b) of Wilkinson 2021, Vision 5(4): 52, CC BY. Scale: the sheet is 28 cm tall, seen from 40 cm.

Looked at and left out:

| Drawing | Why it does not count |
|---|---|
| Airy 1870, plates XXV and XXVI | no time on any stage, no scale in degrees |
| Hadjikhani et al. 2001, PNAS, Figure 3A, patient P.R. | 20 minutes in all, but no time on each line and no scale |
| Wilkinson 2021, person P1 | circles round the edge of sight, does not move outward |
| Wilkinson 2021, person P6 | two drawings |
| Grüsser 1995, Vision Research | the publisher's site turned my reader away, so I have read the abstract only |
| Hansen et al. 2013, Brain | not open. PVV's published name is among its authors and the method is the same, so it is probably the same person |

## How edges and times are read

- **Times:** the minute printed beside each line. For P5, minutes since the first drawing, 10:05.
- **Which lines:** for PVV, the outward runs the paper itself describes: minutes 4 to 13 in (b), minutes 1 to 8 in (d). For P5, all five drawings.
- **Edges:** as for Lashley. A ray from the fixation point every 2 degrees of polar angle. The place where it last crosses a
  drawing's line is that drawing's edge. Printed axes, circles, labels and handwriting are masked out.
- **Which angles:** only angles that every drawing used crosses. If no 5 angles are shared by the whole run, I keep the longest
  unbroken run of drawings that does share 5 or more. Ties go to the run with more angles. Fewer than four drawings means no result.
- **Checking the lines:** I draw the points back on the figure and look at that picture before any speed is worked out. If a point
  sits on the wrong line I fix it then and say so. Once a speed has been printed, nothing about the points changes.

## Same map, same test

w = 17.3 log(z / 0.75 + 1), the distance out from the centre of sight along each angle, averaged over the angles, then one straight line through
distance and time. It is the code already used for Lashley (`analyse` in `src/lib/aura.js`), with nothing changed.

**Control:** the same as his. A made-up edge with the same first and last drawing that crosses the sight at a steady speed.

**Error range:** the same as his. Whole drawings off by 0.5 degrees, worst case. Also: one drawing left out, every point nudged by up to 0.5 degrees
in 2,000 runs, and the second map (Dougherty 2003). New, because these times are rounded: every time off by up to half a minute, 2,000 runs.

## What would support it, and what would go against it

An attack **supports** "steady on the cortex" if all three hold:

1. the straight line on the cortex has R² of 0.95 or more (the mark set for Lashley on 23 December);
2. late speed over early speed on the cortex, split at the middle drawing, is between 0.67 and 1.5;
3. that ratio is nearer to 1 (as a multiple) than the same ratio in the field of view, and nearer than the control's.

An attack **goes against** it if any one fails. A person supports it only if every attack measured does.

The speed is a separate question. It counts as matching if its range overlaps 2 to 5 mm per minute.

- Both new people support it: "it held in three people".
- One does: "it held in two of three", and the page shows who disagrees.
- Neither does: "so far it holds for one person", and the page says that.

Lashley's drawings helped set these marks, so he is not part of the test. Three people cannot show what happens in everyone.

## Notes from measuring, written before any speed was worked out

- The points are in `src/data/others.json`, made by `spike/digitise_others.py`, and drawn on the figures in `docs/media/others-overlay.png`.
- I looked at that picture and fixed three things in the script: my chains now run to the blunt end of each line, a printed number that cuts a line
  no longer pulls a point off it, and the fixation point is the printed cross itself, not the centre I fitted to the dotted circle.
- In PVV's left-side panel the cross is hidden behind a white patch. I used the straight edge of the half disc and the height of the circle's centre.
- By the rule above, the drawings used are minutes 4 to 13 (left side, 12 angles), minutes 3 to 8 (right side, 6 angles) and all five for P5 (9 angles).
  On the right side minutes 1 and 2 share no angle with minute 8.
