# Sources for every number

The machine-readable source of truth is `app/models/rates.js`: each counter
carries its rate, published range, and source key, and the page links the
source on every card. This file is the human-readable summary.

Rates are **daily averages for a healthy adult**. They already include
sleep and quiet hours, which is what lets a counter be computed from
elapsed time alone. Your body will differ; the page says *about*.

| Counter | Rate used | Published range / basis | Source |
|---|---|---|---|
| Heartbeats | 70/min (user-adjustable) | 60–100/min at rest | American Heart Association |
| Blood pumped | 70 mL/beat | ~5 L/min at rest, ~whole blood volume per minute | Ganong's Review of Medical Physiology |
| Breaths | 14/min | 12–20/min | Cleveland Clinic |
| Air moved | 0.5 L/breath | ~500 mL quiet breath (tidal volume) | Standard physiology |
| Blinks | 14,400/day | 14–17/min awake; stops in sleep; ~5/min at a screen | Cleveland Clinic |
| New cells | 330 billion/day | 330 ± 20 billion/day, ~80 g/day, ~1% of cells | Sender & Milo, *Nature Medicine* 2021 |
| Red blood cells made | 2.4 million/sec | ~2 million/sec, ~120-day lifespan | Stanford Blood Center |
| Skin cells shed | 500 million/day | Roughly 500M/day; estimates vary widely | Milstone 2004 via UCSB Science Line |
| Kidneys filtered | 142 L/day | ~150 quarts/day; 1–2 quarts become urine | NIDDK (NIH) |
| Saliva | 1.0 L/day | 0.5–1.5 L/day | StatPearls |
| Brain fluid (CSF) | 0.5 L/day | 430–530 mL/day; replaced 3–4× daily | Encyclopaedia Britannica |
| Hair grown (all strands) | 35 m/day | 0.35 mm/day/strand × ~100,000 follicles | StatPearls; American Academy of Dermatology |
| Fingernail grown | 3.47 mm/month | Measured in 22 healthy young adults | Yaemsiri et al. 2010 |
| ATP recycled | ~body weight/day | ~50–75 kg/day | BioNumbers BNID 105606 |
| Bile made | 0.55 L/day | 500–600 mL/day; salts recycled 10–12×/day | MSD Manual |
| Urine made | 1.5 L/day | 1–2 L/day | NIDDK (NIH) |
| Hours asleep | 8 h/day assumed (adjustable) | Adults need 7+ h/night | CDC |

## Renewal cycles

| Part | Cycle | Source |
|---|---|---|
| Gut lining | ~3–5 days | Sender & Milo 2021 (colon ~3.4 d, small intestine ~5.3 d) |
| Platelets | ~7–10 days lifespan | Standard hematology |
| Taste buds | ~10–14 days | New Scientist; standard physiology |
| Outer skin | ~4 weeks, slower with age | Dermatology references |
| Red blood cells | ~120 days | Stanford Blood Center |
| Body weight in new cells | ~1.5 years | Sender & Milo 2021 (~80 g/day) |
| Skeleton | most replaced ~every 10 years | US Surgeon General, *Bone Health and Osteoporosis* (2004) |

Parts that do not meaningfully renew — most brain neurons, heart muscle
cells (well under 1%/year), eye lens, inner-ear hair cells — are shown on
the page as the honest other half of aging.

## What we deliberately did not use

- "100,000 km of blood vessels": a famous figure traced to 1920s
  assumptions that physiologists now consider far too high. We show blood
  *pumped* instead, which is well measured.
- "25 million new cells per second": older popular figure; the 2021
  census puts it near 4 million per second. We use the census.
- Any "thoughts per day", "dreams per night", or similar unsourced counts.
