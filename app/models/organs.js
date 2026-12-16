// app/models/organs.js
//
// What the page says about each part of the body, for the explorer at the end
// of the scroll story. Every fact names the source it was read in (`from`),
// and the page links them. If a source could not be opened and read, its
// claim is not here.
//
// parts: meshes in body.glb ("heart" and "eyes" are drawn separately).
// turn: the side it is seen from, 0 front, positive from its left.
// zoom: above 1 steps closer than the part's size alone would.
// count: the live counter shown with it, from rates.js.

const book = (page, name) => ({ name: `OpenStax, ${name}`, url: `https://openstax.org/books/anatomy-and-physiology-2e/pages/${page}` });

export const REFERENCES = {
  brainBook: book("13-2-the-central-nervous-system", "The Central Nervous System"),
  senses: book("14-1-sensory-perception", "Sensory Perception"),
  sight: book("14-2-central-processing", "Central Processing"),
  mouth: book("23-3-the-mouth-pharynx-and-esophagus", "Mouth, Pharynx and Esophagus"),
  stomach: book("23-4-the-stomach", "The Stomach"),
  bowel: book("23-5-the-small-and-large-intestines", "Small and Large Intestines"),
  liver: book("23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder", "Liver, Pancreas and Gallbladder"),
  airways: book("22-1-organs-and-structures-of-the-respiratory-system", "The Respiratory System"),
  lungs: book("22-2-the-lungs", "The Lungs"),
  breathing: book("22-3-the-process-of-breathing", "The Process of Breathing"),
  heart: book("19-1-heart-anatomy", "Heart Anatomy"),
  vessels: book("20-1-structure-and-function-of-blood-vessels", "Blood Vessels"),
  islets: book("17-9-the-endocrine-pancreas", "The Endocrine Pancreas"),
  adrenals: book("17-6-the-adrenal-glands", "The Adrenal Glands"),
  immune: book("21-1-anatomy-of-the-lymphatic-and-immune-systems", "Lymphatic and Immune Systems"),
  kidney: book("25-3-gross-anatomy-of-the-kidney", "Anatomy of the Kidney"),
  urine: book("25-5-physiology-of-urine-formation", "Urine Formation"),
  bladder: book("25-2-gross-anatomy-of-urine-transport", "Urine Transport"),
  skeleton: book("7-1-divisions-of-the-skeletal-system", "The Skeletal System"),
  bones: book("6-1-the-functions-of-the-skeletal-system", "What the Skeleton Does"),
  skin: book("5-1-layers-of-the-skin", "Layers of the Skin"),
  sweat: book("5-3-functions-of-the-integumentary-system", "What the Skin Does"),
  flow: { name: "Lumen Learning, Blood Flow", url: "https://courses.lumenlearning.com/suny-wmopen-biology2/chapter/blood-flow-and-blood-pressure-regulation/" },
  msd: { name: "MSD Manual, Biliary Function", url: "https://www.msdmanuals.com/professional/hepatic-and-biliary-disorders/gallbladder-and-bile-duct-disorders/overview-of-biliary-function" },
  niddk: { name: "NIDDK, Your Kidneys", url: "https://www.niddk.nih.gov/health-information/kidney-disease/kidneys-how-they-work" },
  neurons: { name: "Azevedo et al. 2009", url: "https://doi.org/10.1002/cne.21974" },
  weights: { name: "Molina & DiMaio 2012", url: "https://doi.org/10.1097/PAF.0b013e31823d29ad" },
  heartWeight: { name: "Molina & DiMaio 2012, the heart", url: "https://doi.org/10.1097/PAF.0b013e31823d298b" },
  heartCells: { name: "Bergmann et al. 2009", url: "https://doi.org/10.1126/science.1164680" },
  airSacs: { name: "Ochs et al. 2004", url: "https://doi.org/10.1164/rccm.200308-1107OC" },
  liverAge: { name: "Heinke et al. 2022", url: "https://doi.org/10.1016/j.cels.2022.05.001" },
  nephrons: { name: "Bertram et al. 2011", url: "https://doi.org/10.1007/s00467-011-1843-8" },
  gutArea: { name: "Helander & Fändriks 2014", url: "https://doi.org/10.3109/00365521.2014.898326" },
  gutRenewal: { name: "Williams et al. 2015", url: "https://doi.org/10.1177/0300985814559404" },
  transit: { name: "Transit times review 2023", url: "https://doi.org/10.3390/jcm12165272" },
  bacteria: { name: "Sender et al. 2016", url: "https://doi.org/10.1371/journal.pbio.1002533" },
};

export const ORGANS = [
  {
    id: "brain", name: "Brain", parts: ["brain"], turn: 0.9, zoom: 1,
    lead: "A folded sheet of nerve cells that runs your thoughts, your senses and every movement you decide to make.",
    how: [
      "The outer layer, the cortex, is thin and wrinkled. Its folds are similar enough from person to person to be mapped.",
      "The back of it handles sight. The sides, near your ears, handle hearing and help lay down long-term memories.",
      "The cerebellum, low at the back, compares the movement you meant to make with the one you made, and corrects it.",
    ],
    facts: [
      { value: "86 billion", text: "nerve cells, give or take 8 billion, and about as many other cells. The old figure of 100 billion was never a count", from: "neurons" },
      { value: "19%", text: "of those nerve cells sit in the cortex, though it makes up 82% of the brain's mass", from: "neurons" },
      { value: "1.4 kg", text: "on average in young men. Healthy ones ranged from 1.1 to 1.8 kg", from: "weights" },
    ],
    also: ["brainBook"],
    count: { id: "brainFluid", label: "litres of brain fluid made" },
  },
  {
    id: "eyes", name: "Eyes", parts: ["eyes"], turn: 0.35, zoom: 1,
    lead: "Two fluid-filled spheres that focus light onto a thin layer of cells at the back, which turn it into nerve signals.",
    how: [
      "Light enters through the clear cornea. The cornea and the lens behind it bring it to a focus.",
      "It lands on the retina, where rods and cones change their electrical charge when light hits them.",
      "Everything to your left is processed on the right side of your brain, and the other way round.",
    ],
    facts: [
      { value: "Three layers", text: "make the wall of each eye: the tough white, a layer rich in blood vessels, and the retina", from: "senses" },
      { value: "Five sixths", text: "of the eye's surface is the white part. Most of it is hidden, yet people show more of it than many other species do", from: "senses" },
    ],
    also: ["sight"],
    count: { id: "blinks", label: "blinks" },
  },
  {
    id: "esophagus", name: "Food pipe", parts: ["esophagus"], turn: 0.5, zoom: 1,
    lead: "A muscular tube from your throat to your stomach. It lies flat and closed until you swallow.",
    how: [
      "A ring of muscle at the top relaxes to let the mouthful in.",
      "The wall pinches just behind the food and pushes it along, squeeze after squeeze. This wave is called peristalsis.",
      "As the food gets close, a ring at the bottom opens into the stomach, then shuts to keep acid out.",
    ],
    facts: [
      { value: "25 cm", text: "long, running down behind the windpipe", from: "mouth" },
      { value: "4 to 8 seconds", text: "for solid food to get from mouth to stomach. Drinks take about one", from: "mouth" },
    ],
    count: { id: "saliva", label: "litres of saliva made to help food down" },
  },
  {
    id: "lungs", name: "Lungs", parts: ["lung-left", "lung-right", "trachea"], turn: -0.3, zoom: 1,
    lead: "Two elastic sponges that bring air and blood close enough for oxygen to cross between them.",
    how: [
      "Air runs down the windpipe into tubes that branch again and again, until they are about a millimetre wide and then smaller still.",
      "At the ends are clusters of tiny stretchy sacs, the alveoli, each about a fifth of a millimetre across.",
      "Their walls are so thin that oxygen passes through into the blood, and carbon dioxide passes out.",
    ],
    facts: [
      { value: "480 million", text: "air sacs on average, counted in six adults. They ranged from 274 to 790 million", from: "airSacs" },
      { value: "70 m²", text: "of surface for swapping gases", from: "lungs" },
      { value: "Three and two", text: "The right lung has three lobes. The left has two, and a notch that makes room for the heart", from: "lungs" },
    ],
    also: ["airways"],
    count: { id: "airMoved", label: "litres of air moved" },
  },
  {
    id: "diaphragm", name: "Diaphragm", parts: ["diaphragm"], turn: 0.5, zoom: 1,
    lead: "A dome of muscle under your lungs. The lungs cannot move themselves, so this does most of the pulling.",
    how: [
      "It tightens and drops towards your belly, while muscles between the ribs lift the chest.",
      "The space around the lungs grows, they stretch to fill it, and air flows in.",
      "Then it lets go. The lungs spring back on their own, so a quiet breath out takes no effort.",
    ],
    facts: [
      { value: "Deep or shallow", text: "A deep breath comes from the diaphragm. A shallow one comes mostly from the muscles between your ribs", from: "breathing" },
      { value: "No thought", text: "is needed for quiet breathing, though you can take over whenever you like", from: "breathing" },
    ],
    count: { id: "breaths", label: "breaths" },
  },
  {
    id: "heart", name: "Heart", parts: ["heart"], turn: -0.2, zoom: 1,
    lead: "Two pumps in one muscle. The right side sends blood to the lungs, the left side to everywhere else.",
    how: [
      "Blood fills the two upper chambers, then passes through valves into the two larger ones below.",
      "The lower chambers squeeze. The valves behind them snap shut, so blood can only go forward.",
      "The right and left sides push out the same amount with every beat.",
    ],
    facts: [
      { value: "70 mL", text: "leaves each side with every beat, which adds up to about 5 litres a minute at rest", from: "heart" },
      { value: "331 g", text: "on average in healthy young men. Women's hearts are usually 250 to 300 g", from: "heartWeight", and: "heart" },
      { value: "1% or less", text: "of an adult's heart muscle cells are replaced each year, slowing with age. More than half of them stay with you for life", from: "heartCells" },
    ],
    count: { id: "heartbeats", label: "heartbeats" },
  },
  {
    id: "liver", name: "Liver", parts: ["liver"], turn: -0.35, zoom: 1,
    lead: "Your largest gland, and the first stop for everything you absorb. It sorts, stores, cleans and builds.",
    how: [
      "Almost all the blood leaving your gut goes through the liver before it reaches the rest of you, carrying what you just ate.",
      "Liver cells take up nutrients and toxins from it, and send proteins, fats and sugars back out.",
      "Resident cleaner cells pick off worn-out blood cells and bacteria as they drift by.",
      "Waste from old red cells goes into the bile. Gut bacteria later turn it brown, which is why stool is that colour.",
    ],
    facts: [
      { value: "1.5 litres", text: "of blood flow through it every minute at rest", from: "liver" },
      { value: "Under 3 years", text: "is the average age of a liver cell, however old you are. They are replaced all your life", from: "liverAge" },
      { value: "1.6 kg", text: "on average in young men, with healthy livers from 0.8 to 2.6 kg", from: "weights" },
      { value: "Two supplies", text: "One vessel brings fresh blood from the heart. A larger one brings blood from the gut, and actually delivers more of the oxygen", from: "liver" },
    ],
    count: { id: "bileMade", label: "litres of bile made" },
  },
  {
    id: "gallbladder", name: "Gallbladder", parts: ["gallbladder"], turn: -0.3, zoom: 0.8,
    lead: "A small muscular bag under the liver that saves up bile between meals. The branching tubes are the bile ducts.",
    how: [
      "The liver makes bile all the time. Between meals it backs up into the gallbladder.",
      "The gallbladder takes water out of it, so the bile gets stronger.",
      "When fat reaches your gut, a hormone called CCK signals for bile, and it flows out to break the fat into droplets.",
    ],
    facts: [
      { value: "8 to 10 cm", text: "long, tucked into a hollow on the underside of the liver", from: "liver" },
      { value: "Up to 90%", text: "of the water in bile can be taken out while it waits here", from: "msd" },
      { value: "10 to 12 times", text: "a day, bile salts go from liver to gut and back to be used again", from: "msd" },
    ],
    count: { id: "bileMade", label: "litres of bile made by your liver" },
  },
  {
    id: "stomach", name: "Stomach", parts: ["stomach"], turn: 0.3, zoom: 1,
    lead: "A stretchy bag of muscle and acid that turns a meal into soup and lets it out a little at a time.",
    how: [
      "The sight or smell of food is enough to start the acid flowing.",
      "Waves of muscle churn the food while acid unravels its proteins and kills many of the germs in it.",
      "A coat of mucus keeps the stomach from digesting itself.",
      "Each wave pushes only about 3 mL through the exit, so the gut is not overwhelmed.",
    ],
    facts: [
      { value: "pH 1.5 to 3.5", text: "is how acidic the contents are", from: "stomach" },
      { value: "Up to 4 litres", text: "when stretched. Empty, it is about the size of your fist", from: "stomach" },
      { value: "2 to 4 hours", text: "to empty after a meal. A fatty one can take 6 or more", from: "stomach" },
      { value: "3 to 6 days", text: "and its surface has been completely replaced", from: "stomach" },
    ],
  },
  {
    id: "pancreas", name: "Pancreas", parts: ["pancreas"], turn: 0.25, zoom: 0.9,
    lead: "A soft gland behind the stomach with two jobs: it makes the juice that digests your food, and it controls your blood sugar.",
    how: [
      "Most of it is tiny clusters of cells that make digestive enzymes and pipe them into the gut.",
      "Scattered among them are small islands of cells that release hormones straight into the blood.",
      "After you eat, they release insulin and blood sugar comes down. When it runs low, they release glucagon and the liver lets sugar out.",
    ],
    facts: [
      { value: "15 cm", text: "long, with its head held in the first curve of the small intestine", from: "liver" },
      { value: "75%", text: "of the cells in each island make insulin. About 20% make glucagon", from: "islets" },
    ],
  },
  {
    id: "spleen", name: "Spleen", parts: ["spleen"], turn: 1.5, zoom: 0.8,
    lead: "A soft, dark red organ on your left, behind the stomach. It filters blood the way lymph nodes filter lymph.",
    how: [
      "Blood runs in through an artery that splits into smaller and smaller branches.",
      "In the red pulp, cleaner cells remove microbes and dying red blood cells.",
      "In the white pulp, immune cells watch for germs in the blood and start a response when they find one.",
    ],
    facts: [
      { value: "12 cm", text: "long, and fragile, because it has no strong outer coat", from: "immune" },
      { value: "139 g", text: "on average in young men, and one of the most variable organs: 43 to 344 g", from: "weights" },
    ],
    count: { id: "redCells", label: "red cells made to replace the old ones" },
  },
  {
    id: "kidneys", name: "Kidneys", parts: ["kidneys"], turn: 2.75, zoom: 0.95,
    lead: "Two filters at the back, partly covered by your lowest ribs. They clean your blood many times a day.",
    how: [
      "Blood is pushed through tiny knots of vessels. Water, salts, sugar and waste leak out; cells and proteins stay in.",
      "That liquid runs along fine tubes, which take back what you need.",
      "What is left is urine. It drains to the bladder down two thin tubes.",
    ],
    facts: [
      { value: "About a million", text: "filters in each kidney, but people differ widely: from 200,000 to over 2.5 million. You never grow new ones", from: "nephrons" },
      { value: "1 in 5", text: "of the litres your heart pumps at rest goes to your kidneys", from: "urine" },
      { value: "99%", text: "of what they filter goes back into your blood. Only 1 to 2 litres a day leave", from: "urine" },
      { value: "129 and 137 g", text: "right and left, on average in young men", from: "weights" },
    ],
    also: ["niddk", "kidney"],
    count: { id: "kidneyFiltered", label: "litres filtered" },
  },
  {
    id: "adrenals", name: "Adrenal glands", parts: ["adrenals"], turn: 2.75, zoom: 0.7,
    lead: "Two small glands, one above each kidney. They get your body ready for trouble.",
    how: [
      "The core answers to your nerves. In a fright it releases adrenaline, also called epinephrine.",
      "Your heart speeds up, your airways widen and your liver and muscles release sugar for fuel.",
      "If stress goes on, the outer layer takes over with cortisol. It also makes aldosterone, which balances salt and blood pressure.",
    ],
    facts: [
      { value: "Two glands in one", text: "The core is nerve tissue. The layer around it is an ordinary hormone gland", from: "adrenals" },
    ],
  },
  {
    id: "small-intestine", name: "Small intestine", parts: ["small-intestine"], turn: 0.2, zoom: 1,
    lead: "The longest part of your gut, and where nearly all of your food is absorbed.",
    how: [
      "The first 25 cm, the duodenum, mixes food with bile and the juice from the pancreas.",
      "The middle and last parts, the jejunum and ileum, do most of the absorbing.",
      "The wall squeezes back and forth, up to 12 times a minute, to press food against its lining.",
      "That lining is covered in villi up to a millimetre tall, 20 to 40 on every square millimetre.",
    ],
    facts: [
      { value: "3 metres", text: "long in a living person. It is about twice that after death, when the muscle goes slack", from: "bowel" },
      { value: "32 m²", text: "of lining in the whole gut. Textbooks long said a tennis court. Measured again, it is about half a badminton court", from: "gutArea" },
      { value: "3.3 to 7 hours", text: "for food to pass through, timed with swallowed capsules", from: "transit" },
      { value: "90%", text: "of the water you swallow is absorbed here", from: "bowel" },
      { value: "2 to 6 days", text: "to renew the lining in most adult mammals, faster than any other fixed cells in the body", from: "gutRenewal" },
    ],
    count: { id: "gutCells", label: "gut lining cells replaced" },
  },
  {
    id: "large-intestine", name: "Large intestine", parts: ["large-intestine"], turn: -0.2, zoom: 1,
    lead: "Shorter but wider, it frames the small intestine. It dries out what is left and houses most of your bacteria.",
    how: [
      "Leftovers arrive at the lower right, next to the appendix, and travel up, across and down.",
      "The wall bunches into pouches. About every half hour one tightens and pushes its contents into the next.",
      "Bacteria feed on what you could not digest, such as fibre, and give off gas.",
      "Water soaks back into the blood, and what remains becomes solid.",
    ],
    facts: [
      { value: "16 to 29 hours", text: "is the usual stay here, by far the longest stop on the trip", from: "transit" },
      { value: "38 trillion", text: "bacteria live in an average 70 kg man, the vast majority here. That is about as many as he has cells, not ten times more", from: "bacteria" },
      { value: "200 g", text: "is what all of those bacteria weigh together", from: "bacteria" },
      { value: "4.8 cm", text: "wide inside on average, against 2.5 cm for the small intestine. That is the reason for the names", from: "gutArea", and: "bowel" },
    ],
  },
  {
    id: "bladder", name: "Bladder", parts: ["bladder", "ureters"], turn: 0.45, zoom: 1,
    lead: "A stretchy bag of muscle that lets you choose when. The two long tubes bring urine down from the kidneys.",
    how: [
      "Urine trickles from the kidneys down two tubes, squeezed along by muscle.",
      "As the bladder fills, its wall stretches and sensors in it send signals to your spinal cord.",
      "One ring of muscle at the exit works on its own. The other is yours to hold shut or let go.",
    ],
    facts: [
      { value: "150 mL", text: "is about when you first feel the urge, and it is easy to ignore", from: "bladder" },
      { value: "300 to 400 mL", text: "is about where holding on gets hard", from: "bladder" },
      { value: "30 cm", text: "is the length of each tube, called a ureter", from: "bladder" },
    ],
    count: { id: "urineMade", label: "litres of urine made" },
  },
  {
    id: "vessels", name: "Blood vessels", parts: ["arteries", "veins"], turn: 0.3, zoom: 1.2,
    lead: "Arteries, in red, carry blood away from the heart. Veins, in blue by custom, bring it back. Only the larger ones are shown.",
    how: [
      "The biggest arteries stretch with each beat and spring back, which keeps blood moving between beats.",
      "They branch down to capillaries so narrow that red cells go through in single file. This is where oxygen and food are handed over.",
      "Veins carry the blood home at low pressure. In your limbs, valves stop it slipping back.",
    ],
    facts: [
      { value: "64%", text: "of your blood is in the veins of your body at any moment. They work as a reserve", from: "vessels" },
      { value: "30 cm a second", text: "in the aorta, slowing about a thousand times by the time it reaches the capillaries", from: "flow" },
      { value: "Wider than 1 cm", text: "and an artery is mostly elastic. Narrower ones are mostly muscle, and can tighten to steer blood where it is needed", from: "vessels" },
    ],
    count: { id: "bloodPumped", label: "litres of blood pumped" },
  },
  {
    id: "bones", name: "Bones", parts: ["ribs", "skull", "jaw", "spine", "limbs"], turn: 0.4, zoom: 1.15,
    lead: "A living frame. It holds you up, guards your organs, stores minerals and makes your blood.",
    how: [
      "Muscles pull on bones across a joint, and the bones act as levers.",
      "Red marrow inside some of them makes your red cells, white cells and platelets. Yellow marrow stores fat.",
      "Bone is also a store of calcium, which your body draws on to keep the level in your blood steady.",
    ],
    facts: [
      { value: "206", text: "bones in an adult. Children have more, because some join together as they grow", from: "skeleton" },
      { value: "80 and 126", text: "The first is the skull, spine and chest. The second is the limbs and what joins them on", from: "skeleton" },
      { value: "22", text: "bones make up the skull alone", from: "skeleton" },
    ],
    also: ["bones"],
    count: { id: "redCells", label: "red blood cells made in your marrow" },
  },
  {
    id: "skin", name: "Skin", parts: ["skin"], whole: true, turn: -0.3, zoom: 1.15,
    lead: "The clear outline around everything here. It keeps water in, germs out and your temperature steady.",
    how: [
      "New cells form at the bottom of the outer layer and are pushed up by the ones behind them.",
      "On the way they fill with a tough protein and die. The surface you touch is dead, and it flakes off all the time.",
      "Below lies a stretchy layer with vessels, nerves and sweat glands. Sweat cools you as it dries.",
    ],
    facts: [
      { value: "15 to 30", text: "layers of dead cells form the surface", from: "skin" },
      { value: "4 weeks", text: "or so to replace that whole surface layer", from: "skin" },
      { value: "Half a litre", text: "of sweat leaves you each day without you noticing. Hard exercise can take up to 1.5 litres an hour", from: "sweat" },
    ],
    count: { id: "skinShed", label: "skin cells shed" },
  },
];

// The sources behind one part, in the order they are used, each once.
export function sourcesOf(organ) {
  const keys = organ.facts.flatMap((f) => [f.from, f.and]).concat(organ.also ?? []);
  return [...new Set(keys.filter(Boolean))].map((key) => REFERENCES[key]);
}
