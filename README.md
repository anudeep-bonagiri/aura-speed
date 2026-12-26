# Aura Speed

In a migraine aura, a zigzag can grow across your sight for minutes and seem to speed up. This page shows the slower thing underneath it, and lets you measure your own.

![The first screen: a white zigzag arch, drawn as an illustration, rides on the last of Karl Lashley's five dotted edges, under the headline "The zigzag speeds up."](docs/page.png)

Live at https://anudeepb.tech/hackathon/neuroquest

**New: I measured two more people the same way. On the brain map their waves slowed down more than his did, so a near-steady wave is his result and not a rule.** [See all three](#two-more-people)

The replay is one person and five drawings. The page does not diagnose anything, and it stores nothing.

## What it does

**The zigzag.** The first screen shows what an aura can look like, for someone who has never had one. It is an illustration. Only its outer edge comes from data, and only where the dots are. The teeth, and the arch past the dots, are drawn after Hubert Airy's account of his own aura in 1870 [10]: a horseshoe, open on one side, with small fine teeth on the arm near the centre of sight and larger ones on the other. It goes away when the cord is pulled, so only measured edges reach the cortex map.

**The replay.** Karl Lashley was a psychologist who studied the brain. In 1941 he published timed drawings of his own aura. The page replays five of them, as redrawn in Dahlem and Hadjikhani 2009 [2]. Pull the cord and the visual field stretches onto a flat map of the primary visual cortex (V1), with `w = 17.3 * log(z / 0.75 + 1)`.

**The tracing sheet.** Size the screen with a bank card, set how far away your eyes are, then look at a cross and draw the edge each time it moves. Every line is timed, turned into degrees, and put through the same map. You get a speed with its range on one page you can print for a doctor, or a reason why there is no speed to give. With no aura to draw, practice mode has you trace Lashley's five edges, with his minutes, in under a minute.

**Three people, side by side.** Four auras from three people, each on the same map with the same line fit, its speed, its range, and whether it met the test I set beforehand.

**Ten second thumb game.** Drag a target out from the cross and the same code measures your thumb next to Lashley's aura. It is labelled "Your thumb, not an aura".

## Who it could help

Someone who gets auras and has to explain them, to a doctor or to family. The headache classification that doctors use says patients "often find it hard to describe their aura symptoms", and should be told to time and record them [11]. The tracing sheet does the timing and prints one page. It cannot tell anyone whether they have migraine, and nobody has used it for this yet.

## Safe to look at

People with migraine or light-sensitive epilepsy may open this, so nothing flashes.

- The drawn zigzag glimmers at 0.4 cycles a second (`GLIM_HZ` in `src/Cloth.jsx`), never to black, and stops by itself. Airy counted about five a second in the real thing.
- Bright lines go faint while the cloth moves fast. Headlines fade where they stand.
- With reduced motion switched on, the zigzag holds still and the cloth changes in one step.

## What I found

`npm run spike` prints all of this, and `npm test` checks the page gives the same numbers.

| | Visual field | Cortex |
|---|---|---|
| Speed at each step | 0.65, 1.06, 1.18, 1.41 degrees per minute | 2.69, 3.08, 2.51, 2.04 mm per minute |
| Late speed over early, split at minute 7 | 1.94 | 0.90 |
| Split at minute 9 (the pair on the page) | 1.56 | 0.76 |
| Split at minute 11 | 1.46 | 0.74 |

What he saw got faster at every step. On the cortex the speed does not build up. A straight line there gives **2.49 mm per minute** (R² 0.992).

The map squeezes late steps by itself, so I ran a control: a made-up edge that crosses the visual field at a steady speed. It comes out at 0.50 on the cortex, further from even than his 0.76.

**The speed depends on the map.** Dougherty et al. [5] fitted another one to brain scans of people looking at 2 to 12 degrees: A = 29.2, E2 = 3.67. They call that E2 "not robust". It gives 3.13 mm per minute. His late over early ratio there is 0.93 and the control's is 0.60. So two published maps give 2.5 and 3.1, and on neither does the speed build up.

For scale: the fastest racing snail on record covered [33 cm in 2 minutes](https://guinnessworldrecords.com/world-records/70393-fastest-snail-racing), 165 mm per minute. That is over 50 times faster than his wave on either map.

![Fastest snail on record: 165 mm a minute. The wave: 2.5 to 3.1](docs/media/slower-than-a-snail.png)

What moves the 2.49:

| If | mm per minute |
|---|---|
| every point is off by up to 0.5 degrees, 2000 runs | 2.44 to 2.55 (95 of every 100) |
| whole drawings are off by 0.5 degrees, all 243 combinations | 2.17 to 2.85 |
| one drawing is left out | 2.39 to 2.79 |
| the blind spot sat at 16 degrees [7], not the 10 the 2009 paper assumes | 2.53 |
| the map is the one from Dougherty et al. [5] | 3.13 |
| the speed is taken straight across the wave, not out from the centre of sight (`straightAcross` in aura.js) | 2.17 |
| his V1 was small or large (area varies about 2.5 fold [5]) | 1.98 to 3.13 |

Published: about 3 mm per minute (Lashley [1], restated in [2]), 2 to 3 (Hansen et al. [6]) and 3.5 ± 1.1 from brain scans (Hadjikhani et al. [13]). The first comes from the same drawings, so it checks my method and is not new evidence.

## Two more people

One person's drawings cannot say much about anyone else, so I looked for more. Most of the drawings I found have no times or no scale. Two people's had both, in open access papers:

- **Person 2**, a research engineer called PVV in the paper, drew a line every minute. Two auras, one on each side of his sight [2].
- **Person 3**, called P5, drew about every five minutes, with a string holding her eyes 40 cm from the paper [12].

I wrote down the rules, and what would count as steady, in [docs/OTHER_PEOPLE_PLAN.md](docs/OTHER_PEOPLE_PLAN.md) and pushed it before I measured anything. Then I measured each aura once, with the map and the line fit from above.

| | Lashley | Person 2, left | Person 2, right | Person 3 |
|---|---|---|---|---|
| Speed, mm per minute | 2.49 | 3.25 | 5.25 | 1.67 |
| With whole drawings off by 0.5 degrees, worst case | 2.17 to 2.85 | 2.56 to 4.07 | 3.81 to 6.98 | 1.55 to 1.80 |
| R² of the straight line | 0.992 | 0.971 | 0.959 | 0.945 |
| Late speed over early, in sight | 1.56 | 1.01 | 1.22 | 1.50 |
| Late speed over early, on the cortex | 0.76 | 0.49 | 0.59 | 0.60 |
| The same for the control | 0.50 | 0.47 | 0.48 | 0.40 |
| Marks met | 3 of 3 (he helped set them) | 1 of 3 | 1 of 3 | 0 of 3 |

**Neither new person passed.** Every wave ran slower on the cortex after its middle drawing than before it, and Lashley's slowed the least. The speeds differ about three times over, and person 2's two auras differ from each other.

I cannot tell why theirs slowed. The map squeezes late steps by itself, and it is an average brain, not theirs. The answer also leans on the map: on the second one [5], person 3 and one of person 2's auras would meet all three marks, and the other would still miss two. I set the marks on the first map, so the answer stays no.

![My points, as black dots, on the published drawings. Top: person 2, left and right side. Below: person 3](public/others.png)

`npm run others` prints every number in the table, and `npm test` checks the page gives the same ones.

## A mistake I fixed

The outlines overlap, and my first version followed the wrong line on two of them. "Minute 5" was the inner edge of the minute 7 outline, and "minute 9" was the inner edge of minute 11. I found it by drawing my points on the cortex panel the authors made themselves, where the outlines are easy to tell apart. The speed went from 2.69 to 2.49, and the jumpy steps I had put down to the drawings went away.

![My points, in blue, on both panels of Figure 1 of Dahlem and Hadjikhani 2009. They lie on the outer edge of each of the five outlines](public/overlay.png)

The points now land within 0.8 mm of the authors' lines. Reading the speed straight off their cortex panel gives 2.50.

## Limits

- The 2.49 is one person and five drawings, and three people are still too few to say what is normal. In one person's drawings of more than 1000 attacks, some began at the side and moved in [6].
- The ratio is more fragile than the speed. With whole drawings off by 0.5 degrees, the minute 9 ratio on the cortex goes above 1 in 27 of 243 combinations, up to 1.26.
- Only the part of each edge where all five outlines are clearly separate was measured (polar angles -58 to -22 degrees).
- The map is a flat, average model of V1. Its constants are the ones in [2]. That paper and Benson et al. [4] both credit them to Horton and Hoyt [3], which I have not read in full.
- Nobody has used the tracing sheet during a real aura, and no doctor has reviewed the page. The 1 degree allowance for an unsteady hand is a guess, and a phone held at 30 cm only reaches about 11 degrees to the side.

## Where to look in the code

- [src/lib/aura.js](src/lib/aura.js): the map, the line fit, the checks and the control
- [src/Cloth.jsx](src/Cloth.jsx): the cloth that stretches from what he saw to the cortex, and the drawn zigzag
- [src/People.jsx](src/People.jsx), [spike/digitise_others.py](spike/digitise_others.py) and [spike/others.py](spike/others.py): the two other people, how their edges were read, and the test
- [src/data/lashley1941.json](src/data/lashley1941.json): the measured outlines
- [spike/digitise.py](spike/digitise.py): how the outlines were measured from the published figure
- [src/lib/trace.js](src/lib/trace.js) and [src/Trace.jsx](src/Trace.jsx): the tracing sheet and its result
- [src/lib/aura.test.js](src/lib/aura.test.js) and [src/lib/trace.test.js](src/lib/trace.test.js): the tests. One puts Lashley's edges on a screen in pixels and checks that his speed comes back

The recorded runs are in [docs/PROOF.md](docs/PROOF.md).

## Run it

```
npm install
npm run dev      # the page
npm test         # core maths tests
npm run spike    # the proof script (Python 3, standard library only)
npm run others   # the two other people, against the marks set beforehand
```

To redo the measuring: download Figure 1 from the PLoS ONE paper, then

```
python3 -m venv .venv && .venv/bin/pip install numpy pillow scipy
.venv/bin/python spike/digitise.py path/to/figure.png
.venv/bin/python spike/digitise_others.py path/to/plos-figure-3.png path/to/vision-figure-1.png
```

## References

1. Lashley KS (1941). Patterns of cerebral integration indicated by the scotomas of migraine. Arch Neurol Psychiatry 46(2): 331-339. https://doi.org/10.1001/archneurpsyc.1941.02280200137007
2. Dahlem MA, Hadjikhani N (2009). Migraine aura: retracting particle-like waves in weakly susceptible cortex. PLoS ONE 4(4): e5007. https://doi.org/10.1371/journal.pone.0005007 (CC BY. Source of the outlines, the figure, the map and its constants, and of person 2's drawings)
3. Horton JC, Hoyt WF (1991). The representation of the visual field in human striate cortex. Arch Ophthalmol 109(6): 816-824. https://doi.org/10.1001/archopht.1991.01080060080030
4. Benson NC, Kupers ER, Barbot A, Carrasco M, Winawer J (2021). Cortical magnification in human visual cortex parallels task performance around the visual field. eLife 10: e67685. https://doi.org/10.7554/eLife.67685
5. Dougherty RF et al. (2003). Visual field representations and locations of visual areas V1/2/3 in human visual cortex. J Vis 3(10): 586-598. https://doi.org/10.1167/3.10.1
6. Hansen JM, Baca SM, VanValkenburgh P, Charles A (2013). Distinctive anatomical and physiological features of migraine aura revealed by 18 years of recording. Brain 136(12): 3589-3595. https://doi.org/10.1093/brain/awt309
7. Ling X, Silson EH, McIntosh RD (2021). Did you see it? A Python tool for psychophysical assessment of the human blind spot. PLoS ONE 16(11): e0254195. https://doi.org/10.1371/journal.pone.0254195
8. The Migraine Trust. Migraine with aura. https://migrainetrust.org/understand-migraine/types-of-migraine/migraine-with-aura/
9. Urgent signs: [NHS, migraine](https://www.nhs.uk/conditions/migraine/), [NHS, stroke](https://www.nhs.uk/conditions/stroke/symptoms/), [National Eye Institute, retinal detachment](https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/retinal-detachment), [The Migraine Trust, migraine and stroke](https://migrainetrust.org/understand-migraine/migraine-and-stroke/)
10. Airy H (1870). On a distinct form of transient hemiopsia. Phil Trans R Soc 160: 247-264. https://doi.org/10.1098/rstl.1870.0013 ([free scan](https://archive.org/details/philtrans08855334). The look of the drawn zigzag, pages 256 and 257)
11. International Classification of Headache Disorders, 3rd edition. 1.2 Migraine with aura. https://ichd-3.org/1-migraine/1-2-migraine-with-aura/
12. Wilkinson F (2021). Aura mapping: where vision and somatosensation meet. Vision 5(4): 52. https://doi.org/10.3390/vision5040052 (CC BY. Person 3's drawing)
13. Hadjikhani N et al. (2001). Mechanisms of migraine aura revealed by functional MRI in human visual cortex. PNAS 98(8): 4687-4692. https://doi.org/10.1073/pnas.071582498

Fonts: Jost and Atkinson Hyperlegible Next, from Fontsource (SIL Open Font License).

## How it was built

By one student, with Claude Code as an AI coding and writing assistant. The tests, the proof script and the references are there so the numbers can be checked without trusting either.
