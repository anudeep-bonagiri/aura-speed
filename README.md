# Aura Speed

For people who get migraine aura: see the slow wave that crosses the visual cortex during an aura.

![The page: Lashley's five outlines in the visual field and on the flat map of the visual cortex](docs/page.png)

## What runs today

Live at https://anudeepb.tech/hackathon/neuroquest

**The replay.** Five timed drawings that Karl Lashley made of his own migraine aura in 1941, as redrawn in Dahlem and Hadjikhani 2009 (open access, CC BY). Each edge is mapped from the visual field onto a flat model of the primary visual cortex with `w = 17.3 * log(z / 0.75 + 1)`. The page then fits a straight line of cortical distance against time.

Result of `npm run spike` on the digitised outlines:

- In the visual field the edge moves 2.26 times as fast late on (minutes 9 to 15) as early on (minutes 5 to 9).
- On the cortex that ratio is 1.02. A straight line fits with R² 0.982.
- The slope is 2.69 mm per minute on the reference map. Across the published spread of V1 size (area varies about 2.5 fold) that is 2.14 to 3.39 mm per minute.
- Nudging every traced point by up to half a degree, 2000 times, moves the slope between 2.64 and 2.76 mm per minute.
- Published values: about 3 mm per minute (Dahlem and Hadjikhani 2009), 2 to 3 mm per minute (Hansen et al. 2013).

The full recorded run is in docs/PROOF.md.

**The tracing sheet.** Size the screen with a bank card, set how far away your eyes are, then look at a cross and draw the edge each time it moves. Every line is timed. The page turns the lines into degrees at the eye, puts them through the same map and gives a speed with its range, or says why it cannot. The result prints as one page for a doctor. With no aura to draw, practice mode has you trace Lashley's five edges instead.

## Where to look in the code

- [src/lib/aura.js](src/lib/aura.js): the map from the visual field to the cortex, the line fit and the jitter test
- [src/Cloth.jsx](src/Cloth.jsx): the cloth that stretches from one to the other
- [src/data/lashley1941.json](src/data/lashley1941.json): the measured outlines
- [spike/digitise.py](spike/digitise.py): how the outlines were measured from the published figure
- [src/lib/trace.js](src/lib/trace.js): hand-drawn lines on glass to degrees at the eye
- [src/Trace.jsx](src/Trace.jsx): the tracing sheet and its result
- [src/lib/aura.test.js](src/lib/aura.test.js) and [src/lib/trace.test.js](src/lib/trace.test.js): the tests. One puts Lashley's edges on a screen in pixels and checks that his speed comes back

## Not built yet

- A second published aura series.

## Limits

- One person and five drawings. The steps between drawings are uneven (1.47 to 4.13 mm per minute between neighbours), so the line is a good fit, not a perfect one.
- Only the part of each edge where all five outlines are clearly separate was measured (polar angles -58 to -22 degrees).
- The map is a flat, average model of V1. The constants A = 17.3 and E2 = 0.75 are the ones used by Dahlem and Hadjikhani 2009, who attribute them to Horton and Hoyt 1991. We have not checked them against the 1991 paper.
- The jitter test moves each point on its own. An error shared by a whole outline is not tested.
- Nobody has used the tracing sheet during a real aura yet. The 1 degree allowance for an unsteady hand is a guess, and a phone held at 30 cm only reaches about 11 degrees to the side.
- This is a teaching and self-measurement tool. It is not a diagnosis and it stores nothing.

## Run it

```
npm install
npm run dev      # the page
npm test         # core maths tests
npm run spike    # the proof script (Python 3, standard library only)
```

To redo the digitising: download Figure 1 from the PLoS ONE paper, then

```
python3 -m venv .venv && .venv/bin/pip install numpy pillow scipy
.venv/bin/python spike/digitise.py path/to/figure.png
```

## Sources

- Lashley KS (1941). Patterns of cerebral integration indicated by the scotomas of migraine. Arch Neurol Psychiatry 46: 331-339.
- Dahlem MA, Hadjikhani N (2009). Migraine aura: retracting particle-like waves in weakly susceptible cortex. PLoS ONE 4(4): e5007. https://doi.org/10.1371/journal.pone.0005007
- Horton JC, Hoyt WF (1991). The representation of the visual field in human striate cortex. Arch Ophthalmol 109: 816-824. https://doi.org/10.1001/archopht.1991.01080060080030
- Dougherty RF et al. (2003). Visual field representations and locations of visual areas V1/2/3 in human visual cortex. J Vis 3(10): 586-598. https://doi.org/10.1167/3.10.1
- Hansen JM et al. (2013). Distinctive anatomical and physiological features of migraine aura revealed by 18 years of recording. Brain 136: 3589-3595. https://doi.org/10.1093/brain/awt309

## How it was built

Built by one student with Claude (Anthropic) as a coding and writing assistant. The tests, the proof script and the sources above are there so the numbers can be checked without trusting either.
