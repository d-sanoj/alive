// app/models/renewal.js
//
// Body renewal cycles: how often parts of you are replaced, and which
// "generation" of each part you are currently on. Generation counting is
// simple division of age by cycle length — an average, not a scan. Some
// parts barely renew at all, and the page says that too: aging is partly
// the story of cycles slowing down and a few parts never being replaced.

export const RENEWAL_CYCLES = [
  { id: "gut", part: "Gut lining", cycleDays: 4, range: "about every 2–6 days",
    plain: "The lining facing your food, acid, and bacteria is rebuilt constantly.",
    source: "Williams et al. 2015 (small intestine, most adult mammals)" },
  { id: "platelets", part: "Platelets", cycleDays: 8, range: "live about 7–10 days",
    plain: "The tiny clotting fragments in your blood are short-lived and constantly remade.",
    source: "StatPearls, Platelet Physiology (NBK470328)" },
  { id: "taste", part: "Taste buds", cycleDays: 10, range: "about every 10 days, as measured in rats",
    plain: "Why taste recovers after a burn or illness: the sensors themselves are new.",
    source: "Beidler & Smallman 1965" },
  { id: "skin", part: "Outer skin", cycleDays: 28, range: "about every 4 weeks in young adults, slower with age",
    plain: "New skin cells rise from below and shed from the surface. This cycle slows as you age — one visible part of aging.",
    source: "Sender & Milo 2021 (25–38 days)" },
  { id: "redcells", part: "Red blood cells", cycleDays: 120, range: "live about 120 days",
    plain: "Each red cell works about four months, then is recycled for parts, iron included.",
    source: "Stanford Blood Center" },
  { id: "cellmass", part: "The weight of all your cells", cycleDays: 548, range: "about every 1.5 years by mass",
    plain: "You make about 80 grams of new cells a day. In a year and a half that adds up to the weight of every cell you have, about 46 kg in a 70 kg person. The rest of you is fluid and solids between the cells.",
    source: "Sender & Milo 2021, Nature Medicine" },
  { id: "skeleton", part: "Skeleton", cycleDays: 3652, range: "most of it replaced about every 10 years",
    plain: "Bone is living tissue, removed and relaid patch by patch. Even your skeleton is younger than you are.",
    source: "Office of the Surgeon General (US), Bone Health and Osteoporosis (2004)" },
];

// Parts that do not meaningfully renew — the honest other half of aging.
export const NON_RENEWING = [
  { part: "Most brain neurons",
    plain: "You keep most of the neurons you were born with for life. Learning rewires connections more than it replaces cells." },
  { part: "Heart muscle cells",
    plain: "Heart cells renew very slowly, about 1% a year at 25 and less than half that at 75. The beat you feel is mostly the original muscle." },
  { part: "Eye lens",
    plain: "The lens of your eye keeps its oldest cells in the centre for life, which is why it stiffens and clouds with age." },
  { part: "Inner-ear hair cells",
    plain: "The sound sensors in your inner ear do not regrow in humans. Loud sound damage is permanent." },
];

// Which generation of a part are you on, and how far through the current
// cycle? Pure function of age in days.
export function generation(ageDays, cycleDays) {
  if (!(ageDays >= 0) || !(cycleDays > 0)) return { generation: 0, fraction: 0 };
  const exact = ageDays / cycleDays;
  return { generation: Math.floor(exact) + 1, fraction: exact - Math.floor(exact) };
}

// 1st, 2nd, 3rd, 11th, 2,786th.
export function ordinal(n) {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th";
  return n.toLocaleString("en-US") + suffix;
}

// A span of days in the unit a person would use.
export function plainSpan(days) {
  const say = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  if (days < 1) return "less than a day";
  if (days < 60) return say(Math.round(days), "day");
  if (days < 548) return say(Math.round(days / 30.44), "month");
  const years = Math.round((days / 365.2425) * 10) / 10;
  return say(years >= 10 ? Math.round(years) : years, "year");
}
