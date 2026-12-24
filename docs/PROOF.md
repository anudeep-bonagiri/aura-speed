# Proof it runs live

Newest last. Each entry is a real run of the sponsor's tech in this project.
- `hack prove -- <command>` runs the command with .env.local loaded and records what it printed.
- `hack prove --saw "what you saw"` records a run only a person can do: a camera on your face, a phone, a device.

## 2026-12-23 21:51 PASS command: `python3 spike/spike.py`
**Superseded.** This run used two edges read from the wrong outline: "minute 5" was the inner edge of the minute 7 outline and "minute 9" was the inner edge of minute 11. The later run has the right ones. How it was found is in the README under "A mistake I fixed".

Commit: no commit yet
Exit 0 in 0 s
```
Lashley 1941 outlines, leading edge, polar angles -58 to -22 degrees, 19 points per outline
minute   visual field (deg)   cortex (mm)
     5                 2.56         26.96
     7                 4.32         34.75
     9                 5.27         37.69
    11                 8.80         45.94
    15                14.45         54.12
step speeds, visual field (deg/min): 0.88 0.47 1.77 1.41
step speeds, cortex (mm/min):        3.89 1.47 4.13 2.04
straight-line fit on cortex: 2.69 mm/min, R^2 = 0.982
straight-line fit in visual field: R^2 = 0.968
late speed / early speed (minutes 9-15 over 5-9): visual field 2.26, cortex 1.02
slope per polar angle: min 2.61, median 2.68, max 2.87 mm/min
V1 size band (area varies 2.5 fold, so lengths vary by sqrt): 2.14 to 3.39 mm/min
tracing jitter of +/-0.5 deg on every point, 2000 runs: slope 2.64 to 2.76 mm/min (95%), R^2 never below 0.971
published: about 3 mm/min (Dahlem and Hadjikhani 2009), 2 to 3 mm/min (Hansen et al. 2013)
RESULT: PASS
```

## 2026-12-24 14:05 PASS command: `python3 spike/spike.py`
Commit: a5f7368
Exit 0 in 0 s
```
Lashley 1941 outlines, leading edge, polar angles -58 to -22 degrees, 19 points per outline
minute   visual field (deg)   cortex (mm)
     5                 3.01         29.37
     7                 4.32         34.75
     9                 6.44         40.92
    11                 8.80         45.94
    15                14.45         54.12
step speeds, visual field (deg/min): 0.65 1.06 1.18 1.41
step speeds, cortex (mm/min):        2.69 3.08 2.51 2.04
straight-line fit on cortex: 2.49 mm/min, R^2 = 0.992
straight-line fit in visual field: R^2 = 0.983
late speed / early speed (minutes 9-15 over 5-9): visual field 1.56, cortex 0.76
every split, visual field / cortex: minute 7: 1.94 / 0.90, minute 9: 1.56 / 0.76, minute 11: 1.46 / 0.74
control, an edge at a steady speed in the visual field: visual field 1.00, cortex 0.50
slope per polar angle: min 2.46, median 2.48, max 2.57 mm/min
V1 size band (area varies 2.5 fold, so lengths vary by sqrt): 1.98 to 3.13 mm/min
tracing jitter of +/-0.5 deg on every point, 2000 runs: slope 2.44 to 2.55 mm/min (95%), R^2 never below 0.986
each whole drawing moved in or out by 0.5 deg, all 243 combinations: slope 2.17 to 2.85 mm/min
  late / early over those: visual field never below 1.06, cortex up to 1.26, above 1 in 27 of 243
leaving out one drawing at a time: slope 2.39 to 2.79 mm/min
blind spot at 16 deg instead of the 10 deg the 2009 paper assumes: slope 2.53 mm/min
published: about 3 mm/min (Dahlem and Hadjikhani 2009), 2 to 3 mm/min (Hansen et al. 2013)
RESULT: PASS
```
