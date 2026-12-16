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
| Blood pumped | 70 mL/beat | ~5 L/min at rest | OpenStax 19.1 |
| Breaths | 14/min | 12–18/min | Cleveland Clinic |
| Air moved | 0.5 L/breath | ~500 mL quiet breath (tidal volume) | OpenStax 22.3 |
| Blinks | 14,400/day | 14–17/min awake (a visit uses 15/min, since you are awake); stops in sleep; ~5/min at a screen | Cleveland Clinic |
| New cells | 330 billion/day | 330 ± 20 billion/day, ~80 g/day, ~1% of cells | Sender & Milo, *Nature Medicine* 2021 |
| Red blood cells made | 2 million/sec | ~2 million/sec, ~120-day lifespan | Stanford Blood Center |
| Gut lining cells replaced | 40 billion/day | 12% of 330 billion/day (Fig. 1); another estimate says 100 billion | Sender & Milo 2021; Williams et al. 2015 |
| Taste cells replaced | once every 10 days | 250 ± 50 hours, measured in rats | Beidler & Smallman 1965 |
| Skin cells shed | 3.7 billion/day | 3.7 ± 0.9 billion made a day; we take cells lost to equal cells made | Sender & Milo 2021 |
| Kidneys filtered | 142 L/day | ~150 quarts/day; 1–2 quarts become urine | NIDDK (NIH) |
| Saliva | 1.0 L/day | 1–1.5 L/day | OpenStax 23.3 |
| Brain fluid (CSF) | 0.5 L/day | ~500 mL/day | OpenStax 13.3 |
| Hair grown (all strands) | 30 m/day | 0.3 mm/day/strand × 100,000 hairs (most people have 80,000–120,000) | OpenStax 5.2; [StatPearls](https://www.ncbi.nlm.nih.gov/books/NBK513312/) |
| Fingernail grown | 3.47 mm/month | Measured in 22 healthy young adults | Yaemsiri et al. 2010 |
| ATP recycled | ~body weight/day | about one body weight a day | BioNumbers BNID 105606 |
| Bile made | 0.55 L/day | 500–600 mL/day; salts recycled 10–12×/day | MSD Manual |
| Urine made | 1.5 L/day | 1–2 L/day | NIDDK (NIH) |
| Hours asleep | 8 h/day assumed (adjustable) | Adults need 7+ h/night | CDC |

## Renewal cycles

| Part | Cycle | Source |
|---|---|---|
| Gut lining | ~2–6 days in most adult mammals | Williams et al. 2015 |
| Platelets | ~7–10 days lifespan | [StatPearls](https://www.ncbi.nlm.nih.gov/books/NBK470328/) |
| Taste buds | ~10 days, measured in rats | Beidler & Smallman 1965 |
| Outer skin | ~4 weeks (25–38 days), slower with age | Sender & Milo 2021 |
| Red blood cells | ~120 days | Stanford Blood Center |
| Weight of all cells (46 kg of a 70 kg person) | ~1.5 years | Sender & Milo 2021 (~80 g/day) |
| Skeleton | most replaced ~every 10 years | US Surgeon General, *Bone Health and Osteoporosis* (2004) |

Parts that do not meaningfully renew — most brain neurons, heart muscle
cells (1%/year at 25, 0.45% at 75; [Bergmann et al. 2009](https://pubmed.ncbi.nlm.nih.gov/19342590/)), eye lens, inner-ear hair cells — are shown on
the page as the honest other half of aging.

## Facts in the scroll story

| Fact | Source |
|---|---|
| A red cell carries up to ~1.2 billion oxygen molecules (~300 million haemoglobin × 4) | [OpenStax, Erythrocytes](https://openstax.org/books/anatomy-and-physiology/pages/18-3-erythrocytes) |
| Blood moves ~1,000× slower in capillaries than in the aorta (~30 cm/s), red cells in single file | [Lumen Learning](https://courses.lumenlearning.com/suny-wmopen-biology2/chapter/blood-flow-and-blood-pressure-regulation/) |
| 374 or 135 taste pores per cm² of tongue tip, in the more and less sensitive halves of 16 people | [Miller & Reedy 1990](https://doi.org/10.1016/0031-9384(90)90374-D) |
| 50–100 cells in a taste bud | [Ohmoto et al. 2022](https://doi.org/10.1371/journal.pone.0267683) |
| Taste cells live about 10 days (in rats) | [Beidler & Smallman 1965](https://doi.org/10.1083/jcb.27.2.263) |
| Five basic tastes | [Chandrashekar et al. 2006](https://doi.org/10.1038/nature05401) |
| The tongue map is wrong: every taste is sensed all over, and on the soft palate and in the throat | [Higgins & Hayes 2019](https://doi.org/10.1093/chemse/bjz064); [Spence 2022](https://doi.org/10.1016/j.crfs.2022.02.004) |
| Digestive tract surface ~32 m², of which ~2 m² is large intestine; villi and microvilli multiply the small intestine 60–120× | [Helander & Fändriks 2014](https://pubmed.ncbi.nlm.nih.gov/24694282/) |
| Gut lining renewed in 2–6 days in most adult mammals, worn cells shed from the villus tips | [Williams et al. 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4441880/) |

## Facts about each part of the body

The last chapter covers 19 parts. Its facts live in `app/models/organs.js`,
where each one names its source, and the page links them under each part. A
test fails if a fact has no source. Most come from OpenStax *Anatomy and
Physiology 2e*; measured sizes, weights and cell ages come from the studies
themselves.

## What we could not confirm

We checked every number against its source in December 2026, reading the
chapter, paper or abstract itself. Four we could only confirm through search
extracts, because the pages would not open in our tools:

- the skeleton renewing about every 10 years
- platelet lifespan
- the 7 hours of sleep adults need
- 80,000 to 120,000 hairs on a scalp

Where sources disagree we say so. OpenStax puts bile at about a litre a day and
the large intestine at 7.6 cm wide; we use 550 mL (MSD Manual) and the 4.8 cm
measured in 2014. Textbooks give the small intestine about
200 m² of lining; the 2014 measurement we use gives about 32 m² for the whole
gut.

## The 3D anatomy

Bones, vessels, brain and most organs: BodyParts3D, © The Database Center
for Life Science licensed under CC Attribution 4.0 International, simplified
and adapted by `tools/build-models.mjs` (the outer body is reshaped to be
neutral, and nothing below the thighs is kept). The close-up heart was
generated with Meshy and softened.

Drawn by us, as illustration and not from scans: the lungs (the data has
airways but no lung surface), the spleen, the lower teeth, eyes and tongue, and the
three microscopic scenes. In those, shapes follow the textbook (the red cell
uses the Evans & Fung profile); colours, crowding and speed are chosen to be
readable.

## What we deliberately did not use

- "100,000 km of blood vessels": a famous figure traced to 1920s
  assumptions that physiologists now consider far too high. We show blood
  *pumped* instead, which is well measured.
- "25 million new cells per second": older popular figure; the 2021
  census puts it near 4 million per second. We use the census.
- Any "thoughts per day", "dreams per night", or similar unsourced counts.
