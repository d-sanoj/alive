// app/models/rates.js
//
// Every counter on the page is defined here, with the rate we use, the
// published range it comes from, and the source. No number on the page
// exists without an entry in this file. Rates are daily averages for a
// healthy adult: they already include sleep, meals, and quiet hours, so a
// counter can be computed from elapsed time alone (see engine.js).
//
// "about" is part of the product. Bodies differ. The UI says so.

const DAY = 86400; // seconds

export const SOURCES = {
  aha: {
    name: "American Heart Association — heart rate basics",
    url: "https://www.heart.org/en/healthy-living/fitness/fitness-basics/target-heart-rates",
    note: "Normal resting heart rate for adults: 60–100 beats per minute.",
  },
  senderMilo2021: {
    name: "Sender & Milo, Nature Medicine 2021 — cellular turnover",
    url: "https://doi.org/10.1038/s41591-020-01182-9",
    note: "About 330 billion cells replaced per day (about 4 million per second), roughly 1% of all cells, about 80 g of new tissue a day.",
  },
  niddk: {
    name: "NIDDK (NIH) — Your Kidneys & How They Work",
    url: "https://www.niddk.nih.gov/health-information/kidney-disease/kidneys-how-they-work",
    note: "Healthy kidneys filter about 150 quarts of blood a day; only 1–2 quarts become urine.",
  },
  clevelandBlink: {
    name: "Cleveland Clinic — blinking",
    url: "https://my.clevelandclinic.org/health/body/blinking",
    note: "Most adults blink about 14–17 times a minute while awake, about 13,440–16,320 times a day with 8 hours of sleep; far less at a screen.",
  },
  clevelandVitals: {
    name: "Cleveland Clinic — vital signs / breathing rate",
    url: "https://my.clevelandclinic.org/health/articles/10881-vital-signs",
    note: "Normal adult breathing rate at rest: 12 to 18 breaths a minute.",
  },
  quietBreath: {
    name: "OpenStax Anatomy & Physiology 2e: the process of breathing",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-3-the-process-of-breathing",
    note: "A quiet breath moves about 500 mL of air.",
  },
  hairBook: {
    name: "OpenStax Anatomy & Physiology 2e: accessory structures of the skin",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-2-accessory-structures-of-the-skin",
    note: "Hair grows about 0.3 mm a day. The total assumes roughly 100,000 scalp hairs (American Academy of Dermatology).",
  },
  mouthBook: {
    name: "OpenStax Anatomy & Physiology 2e: the mouth",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
    note: "An average of 1 to 1.5 litres of saliva is made each day, even while you sleep.",
  },
  tasteCells: {
    name: "Beidler & Smallman 1965, Journal of Cell Biology: renewal of cells within taste buds",
    url: "https://doi.org/10.1083/jcb.27.2.263",
    note: "The average taste cell lives about 250 hours, give or take 50. Measured in rats; we assume people are similar.",
  },
  brainFluidBook: {
    name: "OpenStax Anatomy & Physiology 2e: circulation and the central nervous system",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-3-circulation-and-the-central-nervous-system",
    note: "About 500 mL of cerebrospinal fluid is made each day.",
  },
  stanfordBlood: {
    name: "Stanford Blood Center — the life of a red blood cell",
    url: "https://stanfordbloodcenter.org/red_blood_cells-2/",
    note: "Red blood cells are born in bone marrow at a rate of about 2 million every second and live about 120 days.",
  },
  skinShed: {
    name: "Milstone 2004, Journal of Dermatological Science — epidermal desquamation (via UCSB Science Line)",
    url: "http://scienceline.ucsb.edu/getkey.php?key=7116",
    note: "An average adult loses roughly 500 million skin cells per day. Estimates vary widely; treat as an order of magnitude.",
  },
  hairNails: {
    name: "Yaemsiri et al. 2010: growth rate of human fingernails and toenails",
    url: "https://pubmed.ncbi.nlm.nih.gov/19744178/",
    note: "Fingernails grow about 3.47 mm a month, toenails 1.62 mm, in healthy young adults.",
  },
  bionumbersAtp: {
    name: "BioNumbers BNID 105606 — daily ATP turnover (Milo & Phillips, Cell Biology by the Numbers)",
    url: "https://bionumbers.hms.harvard.edu/bionumber.aspx?id=105606",
    note: "A person turns over roughly their own body weight in ATP each day, on the order of 50–75 kg depending on activity.",
  },
  msdBile: {
    name: "MSD Manual Professional Edition — overview of biliary function",
    url: "https://www.msdmanuals.com/professional/hepatic-and-biliary-disorders/gallbladder-and-bile-duct-disorders/overview-of-biliary-function",
    note: "The liver produces approximately 500 to 600 mL of bile each day; bile salts are recycled 10 to 12 times per day.",
  },
  cdcSleep: {
    name: "CDC — About Sleep",
    url: "https://www.cdc.gov/sleep/about/index.html",
    note: "Adults aged 18–60 should sleep 7 or more hours a night. This page assumes 8 unless you change it; it is an assumption, not a measurement.",
  },
  boneRemodel: {
    name: "Office of the Surgeon General (US) — Bone Health and Osteoporosis, 2004",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK45504/",
    note: "Bone remodeling continues throughout life; most of the adult skeleton is replaced about every 10 years.",
  },
  cardiacOutput: {
    name: "OpenStax Anatomy & Physiology 2e: heart anatomy",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
    note: "Each side of the heart pushes out about 70 mL a beat in a resting adult, about 5 litres a minute.",
  },
};

// Each counter: id, label, unit, plain-words explanation, rate function.
// ratePerSecond(settings) returns the daily-average rate. Settings may
// override heart rate and weight; everything else is a published average.
export const COUNTERS = [
  {
    id: "heartbeats",
    system: "Heart & blood",
    label: "heartbeats",
    unit: "",
    decimals: 0,
    plain: "Your heart squeezing to push blood around your body.",
    range: "60–100 beats a minute at rest",
    source: "aha",
    ratePerSecond: (s) => s.heartRate / 60,
  },
  {
    id: "bloodPumped",
    system: "Heart & blood",
    label: "litres of blood pumped",
    unit: " L",
    decimals: 1,
    plain: "Blood your heart has pushed out, about a small cupful with every beat. The same blood goes round and round.",
    range: "5 litres a minute at rest",
    source: "cardiacOutput",
    // 70 mL per beat (stroke volume), scaled by the user's heart rate.
    ratePerSecond: (s) => (s.heartRate / 60) * 0.07,
  },
  {
    id: "breaths",
    system: "Lungs",
    label: "breaths",
    unit: "",
    decimals: 0,
    plain: "Air in, air out. Mostly without you noticing.",
    range: "12–18 breaths a minute",
    source: "clevelandVitals",
    ratePerSecond: () => 14 / 60,
  },
  {
    id: "airMoved",
    system: "Lungs",
    label: "litres of air moved",
    unit: " L",
    decimals: 0,
    plain: "Air your lungs have pulled in and pushed out, about half a litre a breath.",
    range: "500 mL a quiet breath",
    source: "quietBreath",
    ratePerSecond: () => (14 / 60) * 0.5,
  },
  {
    id: "blinks",
    system: "Brain & senses",
    label: "blinks",
    unit: "",
    decimals: 0,
    plain: "Your eyelids washing your eyes. Blinking stops while you sleep, and slows right down at a screen.",
    range: "14–17 a minute while awake",
    source: "clevelandBlink",
    // 15/min over ~16 waking hours = 14,400/day, spread as a daily average.
    ratePerSecond: () => 14400 / DAY,
  },
  {
    id: "newCells",
    system: "Cells & renewal",
    label: "new cells made",
    unit: "",
    decimals: 0,
    plain: "Fresh cells replacing old ones, mostly blood and gut lining. About 1% of you, rebuilt daily.",
    range: "330 billion a day",
    source: "senderMilo2021",
    ratePerSecond: () => 330e9 / DAY,
  },
  {
    id: "redCells",
    system: "Heart & blood",
    label: "red blood cells made",
    unit: "",
    decimals: 0,
    plain: "New red cells from your bone marrow, each one a tiny oxygen delivery van that lives about 120 days.",
    range: "2 million a second",
    source: "stanfordBlood",
    ratePerSecond: () => 2e6,
  },
  {
    id: "gutCells",
    system: "Digestion",
    label: "gut lining cells replaced",
    unit: "",
    decimals: 0,
    plain: "The wall of your gut, rebuilt within days. Old cells drift off the tips of the villi as new ones climb up.",
    range: "33 billion a day, the tenth of new cells that is not blood. Another estimate says 100 billion",
    source: "senderMilo2021",
    ratePerSecond: () => 33e9 / DAY,
  },
  {
    id: "tasteRenewals",
    system: "Digestion",
    label: "times your taste cells were replaced",
    unit: "",
    decimals: 0,
    plain: "Taste cells wear out fast. By the time you are grown, yours have been swapped for new ones hundreds of times.",
    range: "every 10 days, as measured in rats",
    source: "tasteCells",
    ratePerSecond: () => 1 / (10 * DAY),
  },
  {
    id: "skinShed",
    system: "Skin, hair & nails",
    label: "skin cells shed",
    unit: "",
    decimals: 0,
    plain: "Dead skin flakes leaving you, replaced from underneath. Much of household dust starts here.",
    range: "500 million a day, a rough figure: estimates vary widely",
    source: "skinShed",
    ratePerSecond: () => 500e6 / DAY,
  },
  {
    id: "kidneyFiltered",
    system: "Kidneys & fluids",
    label: "litres filtered by your kidneys",
    unit: " L",
    decimals: 1,
    plain: "Blood your kidneys have cleaned. Almost everything useful is taken back; only a litre or two leaves as urine.",
    range: "150 quarts (142 litres) a day",
    source: "niddk",
    ratePerSecond: () => 142 / DAY,
  },
  {
    id: "saliva",
    system: "Digestion",
    label: "litres of saliva made",
    unit: " L",
    decimals: 2,
    plain: "Spit your glands make to keep your mouth wet, help you taste, chew, and swallow.",
    range: "1–1.5 litres a day",
    source: "mouthBook",
    ratePerSecond: () => 1.0 / DAY,
  },
  {
    id: "brainFluid",
    system: "Brain & senses",
    label: "litres of brain fluid made",
    unit: " L",
    decimals: 2,
    plain: "Clear fluid your brain makes to cushion itself and carry waste away. The whole supply is replaced several times a day.",
    range: "500 mL a day",
    source: "brainFluidBook",
    ratePerSecond: () => 0.5 / DAY,
  },
  {
    id: "hairGrown",
    system: "Skin, hair & nails",
    label: "metres of hair grown, all strands together",
    unit: " m",
    decimals: 2,
    plain: "Each strand grows about 0.3 mm a day. Add roughly 100,000 strands together and it becomes metres.",
    range: "0.3 mm a day per strand",
    source: "hairBook",
    ratePerSecond: () => (100000 * 0.0003) / DAY, // metres per second
  },
  {
    id: "nailGrown",
    system: "Skin, hair & nails",
    label: "millimetres of fingernail grown",
    unit: " mm",
    decimals: 3,
    plain: "Your fingernails creeping forward, faster than your toenails.",
    range: "3.47 mm a month",
    source: "hairNails",
    ratePerSecond: () => 3.47 / (30.44 * DAY),
  },
  {
    id: "atpRecycled",
    system: "Energy & sleep",
    label: "kilograms of ATP recycled",
    unit: " kg",
    decimals: 2,
    plain: "ATP is the body's energy coin. You spend it and remake it constantly — about your own body weight of it every day, from a pool of only a few grams.",
    range: "50–75 kg a day",
    source: "bionumbersAtp",
    ratePerSecond: (s) => (s.weightKg || 60) / DAY,
  },
  {
    id: "bileMade",
    system: "Digestion",
    label: "litres of bile made by your liver",
    unit: " L",
    decimals: 2,
    plain: "Bile is the liver's detergent for digesting fat. Most of its salts are recycled and reused many times a day.",
    range: "500–600 mL a day",
    source: "msdBile",
    ratePerSecond: () => 0.55 / DAY,
  },
  {
    id: "urineMade",
    system: "Kidneys & fluids",
    label: "litres of urine made",
    unit: " L",
    decimals: 2,
    plain: "What your kidneys finally let go, after filtering well over a hundred litres and taking almost everything back.",
    range: "1–2 litres a day",
    source: "niddk",
    ratePerSecond: () => 1.5 / DAY,
  },
  {
    id: "sleepHours",
    system: "Energy & sleep",
    label: "hours asleep (assumed)",
    unit: " h",
    decimals: 2,
    plain: "Time asleep, assuming 8 hours a night. An assumption you can change, not a measurement — the page cannot see you sleep.",
    range: "8 hours a night unless you change it; adults need 7 or more (CDC)",
    source: "cdcSleep",
    ratePerSecond: (s) => (s.sleepHoursPerDay || 8) / DAY,
  },
];

export const DEFAULT_SETTINGS = {
  birthdate: null, // ISO date string, set by the user
  heartRate: 70, // beats per minute, daily average
  weightKg: 60,
  sleepHoursPerDay: 8,
};
