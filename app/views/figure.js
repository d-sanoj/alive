// app/views/figure.js
//
// The drawn body: one anatomical figure, as SVG markup. Organs are separate
// groups so the body view can move them and the ledger can reuse them.
// Colours are presentation attributes, not CSS, so the same markup can be
// rasterised onto the share card.

// Mirror helper: the body is drawn as a right half and reflected at x=400.
const mirror = (d) => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => `${800 - x},${y}`);

const HEAD = "M400,24 C446,24 473,58 471,108 C470,150 462,176 440,198 C426,212 412,217 400,217 C388,217 374,212 360,198 C338,176 330,150 329,108 C327,58 354,24 400,24Z";
const HALF_BODY = "M399,180 L437,180 C436,222 440,244 466,258 C502,275 548,274 578,298 C604,320 610,356 609,396 C610,452 618,506 627,560 C638,620 645,676 647,726 C655,756 656,794 646,826 C641,846 626,848 620,830 C613,804 608,770 609,738 C598,682 584,622 571,566 C562,512 556,462 548,412 C544,452 528,486 525,524 C524,572 542,612 549,664 C556,736 550,806 544,900 L416,900 C416,820 410,752 399,716Z";
const HALF_CAVITY = "M399,286 C448,284 492,296 512,330 C530,374 520,448 507,508 C502,566 518,606 514,648 C504,692 452,712 399,712Z";

const LUNG_L = "M374,318 C344,310 314,348 303,402 C295,444 291,476 299,492 C326,480 356,476 380,488 C386,440 385,366 374,318Z";
const LUNG_R = "M426,318 C456,310 486,348 497,402 C505,444 509,476 501,492 C482,480 462,478 446,484 C440,460 426,450 420,424 C415,390 416,356 426,318Z";
const HEART = "M391,404 C386,382 406,370 426,380 C450,370 474,392 470,426 C466,460 448,486 430,496 C408,482 384,444 391,404Z";
const LIVER = "M299,512 C326,488 392,488 450,508 C442,530 412,538 388,556 C356,582 318,594 305,576 C295,556 292,530 299,512Z";
const STOMACH = "M438,498 C468,484 506,498 505,538 C503,574 466,590 424,580 C413,576 414,562 425,559 C446,558 450,530 438,498Z";
const KIDNEY = "M492,574 C510,574 517,596 513,618 C509,640 490,644 484,630 C480,618 490,612 488,602 C484,590 480,576 492,574Z";
const BRAIN = "M400,42 C388,32 366,38 360,50 C344,54 340,72 346,82 C340,96 352,108 366,106 C376,116 392,112 400,106 C408,112 424,116 434,106 C448,108 460,96 454,82 C460,72 456,54 440,50 C434,38 412,32 400,42Z";
const GUT = "M362,634 C362,618 384,618 386,632 C388,648 408,648 410,632 C412,618 434,618 436,634 C438,656 412,652 400,658 C384,664 362,656 362,672 C362,688 384,686 388,674 C392,662 408,664 412,676 C416,690 438,688 438,672";
const COLON = "M346,690 C340,670 342,640 344,622 C346,602 372,608 400,610 C428,608 454,602 456,622 C458,640 460,668 452,688";

// Vessels. `flow` is the direction cells travel: +1 along the path.
export const VESSELS = [
  { d: "M424,392 C422,350 452,322 492,312 C540,306 572,330 579,384 C586,460 600,540 614,610 C624,664 630,716 634,790", flow: 1, kind: "artery" },
  { d: mirror("M424,392 C422,350 452,322 492,312 C540,306 572,330 579,384 C586,460 600,540 614,610 C624,664 630,716 634,790").replace("M376,392", "M410,392"), flow: 1, kind: "artery" },
  { d: "M418,390 C414,330 424,280 424,236 C425,212 446,190 456,146", flow: 1, kind: "artery" },
  { d: "M420,396 C410,480 408,560 408,640 C412,690 456,704 470,760 C478,810 478,850 476,900", flow: 1, kind: "artery" },
  { d: mirror("M392,640 C396,692 452,704 466,760 C474,810 474,850 472,900").replace("M408,640", "M406,640"), flow: 1, kind: "artery" },
  { d: "M400,400 C398,346 440,334 488,326 C530,320 558,342 565,390 C572,466 587,546 601,616 C610,664 618,716 621,790", flow: -1, kind: "vein" },
  { d: mirror("M404,400 C406,346 440,334 488,326 C530,320 558,342 565,390 C572,466 587,546 601,616 C610,664 618,716 621,790"), flow: -1, kind: "vein" },
  { d: "M396,396 C390,330 382,280 380,236 C376,212 356,190 344,146", flow: -1, kind: "vein" },
  { d: "M396,410 C392,480 392,560 392,640 C388,692 346,706 348,760 C342,810 342,850 342,900", flow: -1, kind: "vein" },
  { d: "M394,640 C398,696 450,712 454,764 C460,810 460,850 458,900", flow: -1, kind: "vein" },
];

const INK = { artery: "#8a0f27", vein: "#3f57c9" };

let uid = 0;
// A flat form with one shadow plane clipped to it, light from the upper left.
function form(d, base, shade, dx = -12, dy = -9, extra = "") {
  const id = `clip${uid++}`;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${shade}"/>` +
    `<g clip-path="url(#${id})"><path d="${d}" fill="${base}" transform="translate(${dx} ${dy})"/>${extra}</g>`;
}
const line = (d, stroke, width, more = "") =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;

const brain = () => form(BRAIN, "#ffd3c8", "#f09a8e", -5, -5) +
  line("M400,44 C397,62 403,84 400,104 M372,52 C384,58 380,70 368,70 M356,80 C368,76 378,84 376,94 M388,62 C392,74 386,84 390,92 M428,52 C416,58 420,70 432,70 M444,80 C432,76 422,84 424,94 M412,62 C408,74 414,84 410,92", "#d9695f", 3.2);

const bronchi = line("M400,222 L400,338 M400,338 C398,356 372,362 350,392 M400,338 C402,356 432,360 454,392", "#ffe9d8", 11) +
  line("M393,236 h14 M393,250 h14 M393,264 h14 M393,278 h14 M393,292 h14 M393,306 h14 M393,320 h14", "#d99a8b", 3);
const lungs = () => form(LUNG_L, "#ffb7aa", "#e57c74", -8, -6) + form(LUNG_R, "#ffb7aa", "#e57c74", -9, -6) +
  line("M372,356 C352,376 340,398 332,430 M352,388 C350,412 354,432 350,458 M340,410 C328,422 320,440 316,462 M428,356 C448,376 460,398 468,430 M460,406 C472,422 480,440 484,462", "#d9695f", 3.4) +
  line("M305,430 C332,424 358,408 382,382", "#c9574f", 2.4);

const heart = () =>
  line("M404,398 L402,352", "#6680f2", 15) +
  line("M424,392 C420,350 446,338 456,364", "#ff6a5c", 17) +
  form(HEART, "#ff4038", "#b80f2d", -14, -9) +
  line("M428,386 C424,412 434,440 440,472 M430,420 C442,424 452,434 456,446 M426,404 C414,414 406,424 404,438", "#ffb3a0", 3) +
  `<path d="M402,396 C406,388 414,386 420,388" fill="none" stroke="#ffd9cc" stroke-width="5" stroke-linecap="round"/>`;

const liver = () => form(LIVER, "#b8394a", "#7d1a31", -8, -10) +
  `<path d="M368,556 C378,554 384,566 378,580 C374,590 362,588 361,576 C360,566 362,558 368,556Z" fill="#9db53e"/>` +
  line("M318,514 C340,502 370,502 392,506", "#e2747a", 4);
const stomach = () => line("M410,482 C416,500 428,504 442,508", "#ffd2aa", 13) +
  form(STOMACH, "#ffd2aa", "#e39a72", -9, -7) +
  line("M470,512 C484,524 484,546 466,558 M456,516 C466,528 464,546 448,562", "#cf7f5c", 3);
const guts = () => line(COLON, "#b0424a", 22) + line(COLON, "#e98074", 17) +
  line(COLON, "#b0424a", 17, 'stroke-dasharray="2 13" opacity=".7" style="stroke-linecap:butt"') +
  line(GUT, "#c4544f", 17) + line(GUT, "#ffb09f", 12) +
  line(GUT, "#fff0e6", 5, 'data-part="peristalsis" stroke-dasharray="16 62"');
const kidneys = () => form(mirror(KIDNEY), "#d8525f", "#94203a", -4, -4) + form(KIDNEY, "#d8525f", "#94203a", -5, -4) +
  line("M484,616 C474,624 470,640 466,656", "#ffd98a", 4) + line("M316,616 C326,624 330,640 334,656", "#ffd98a", 4);

// The same pair moved together, so both fit a small round illustration.
const kidneyPair = () => `<g transform="translate(-468 0)">${form(KIDNEY, "#d8525f", "#94203a", -5, -4)}${line("M484,616 C474,624 470,640 474,662", "#ffd98a", 5)}</g>` +
  `<g transform="translate(-332 0)">${form(mirror(KIDNEY), "#d8525f", "#94203a", -4, -4)}${line("M316,616 C326,624 330,640 326,662", "#ffd98a", 5)}</g>`;

const spine = () => Array.from({ length: 17 }, (_, i) => {
  const y = 296 + i * 24;
  return `<rect x="386" y="${y}" width="28" height="17" rx="5" fill="#e9c3ae"/><rect x="386" y="${y}" width="17" height="17" rx="5" fill="#ffe9d8"/>`;
}).join("");

const eye = (x) => `<ellipse cx="${x}" cy="140" rx="12.5" ry="8" fill="#fff4ea"/><circle cx="${x}" cy="140" r="5.6" fill="#2f0913"/>` +
  `<path data-part="lid" transform="translate(0 128) scale(1 0) translate(0 -128)" d="M${x - 15},128 h30 v12 a15,10 0 0 1 -30,0Z" fill="#e4503f"/>`;

export function figureSvg() {
  uid = 0;
  const body = `${HALF_BODY} ${mirror(HALF_BODY)}`;
  const cavity = `${HALF_CAVITY} ${mirror(HALF_CAVITY)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-180 0 1160 860" width="1160" height="860" aria-hidden="true">
  <defs>
    <linearGradient id="skin" x1="0" y1="0" x2="0" y2="860" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f5644f"/><stop offset="1" stop-color="#c22f3c"/></linearGradient>
    <clipPath id="skinClip"><path d="${body}"/><path d="${HEAD}"/></clipPath>
  </defs>
  <circle data-part="halo" cx="400" cy="410" r="352" fill="#5c0f20"/>
  <circle data-part="halo-inner" cx="400" cy="410" r="272" fill="#7d1728"/>
  <path d="${body}" fill="url(#skin)"/>
  <path d="M363,190 C372,214 388,224 400,224 C412,224 428,214 437,190 L437,222 C424,240 376,240 363,222Z" fill="#b32a38"/>
  <path d="${HEAD}" fill="url(#skin)"/>
  <g clip-path="url(#skinClip)" fill="#a3203a" opacity=".38">
    <path d="M452,20 C456,90 450,170 424,220 L490,220 L490,20Z"/>
    <path d="M596,300 C592,440 618,620 630,860 L700,860 L700,300Z"/>
    <path d="M252,410 C246,470 222,600 204,760 L190,850 C214,740 238,610 262,500Z"/>
    <path d="M548,410 C520,500 520,560 536,660 C540,740 530,820 526,900 L580,900 L580,500Z"/>
    <path d="M400,716 C390,780 384,840 384,900 L416,900 C416,840 410,780 400,716Z"/>
  </g>
  <path d="${cavity}" fill="#350816"/>
  <path d="M400,34 C372,28 340,44 338,76 C336,104 354,116 400,116 C446,116 464,104 462,76 C460,44 428,28 400,34Z" fill="#350816"/>
  <g data-part="vessels">${VESSELS.map((v) => line(v.d, INK[v.kind], 6, `data-vessel="${v.kind}"`)).join("")}</g>
  <g data-part="cells"></g>
  <g data-organ="brain">${brain()}</g>
  <g data-part="face">${eye(372)}${eye(428)}${line("M400,146 C399,158 392,164 400,168", "#9c1f35", 3.5)}${line("M384,186 C394,192 406,192 416,186", "#9c1f35", 4)}</g>
  <g data-organ="spine">${spine()}</g>
  ${bronchi}
  <g data-organ="lungs">${lungs()}</g>
  <g data-organ="kidneys">${kidneys()}</g>
  <g data-organ="guts">${guts()}</g>
  <g data-organ="stomach">${stomach()}</g>
  <g data-organ="liver">${liver()}</g>
  <g data-organ="heart">${heart()}</g>
</svg>`;
}

// Ledger illustrations, one per system, redrawn from the same organs.
const cell = () => `<circle cx="50" cy="50" r="38" fill="#e57c74"/><circle cx="47" cy="47" r="35" fill="#ffb7aa"/>` +
  `<circle cx="47" cy="49" r="15" fill="#8a0f27"/><circle cx="43" cy="45" r="5" fill="#ff6a5c"/>` +
  line("M24,32 C30,28 34,34 30,40 M64,24 C72,28 72,36 66,38 M66,66 C72,60 78,66 72,72 M26,64 C32,62 36,70 30,74", "#d9695f", 4);
const finger = () => form("M30,110 L30,40 C30,14 70,14 70,40 L70,110Z", "#f5644f", "#b32a38", -8, 0) +
  form("M37,46 C37,24 63,24 63,46 L63,56 C58,64 42,64 37,56Z", "#ffe9d8", "#f0b7a4", -5, 4) +
  line("M40,80 C46,83 54,83 60,80 M42,88 C47,90 53,90 58,88", "#a3203a", 3);
const mitochondrion = () => `<g transform="rotate(-28 50 50)">` + form("M24,26 H76 C108,26 108,74 76,74 H24 C-8,74 -8,26 24,26Z", "#ffd2aa", "#e39a72", -4, -5) +
  line("M14,40 V56 C14,64 24,64 24,56 V42 C24,34 34,34 34,42 V58 C34,66 44,66 44,58 V42 C44,34 54,34 54,42 V58 C54,66 64,66 64,58 V42 C64,34 74,34 74,42 V58 C74,64 84,64 84,54", "#c4544f", 5) + `</g>`;

export const SYSTEM_ART = {
  "Heart & blood": ["368 326 124 178", heart],
  "Lungs": ["284 306 232 196", lungs],
  "Cells & renewal": ["4 4 92 92", cell],
  "Brain & senses": ["334 28 132 92", brain],
  "Digestion": ["288 474 226 128", () => stomach() + liver()],
  "Kidneys & fluids": ["-60 560 120 104", kidneyPair],
  "Skin, hair & nails": ["14 12 72 88", finger],
  "Energy & sleep": ["-4 0 108 100", mitochondrion],
};

export function systemArt(system) {
  const [viewBox, draw] = SYSTEM_ART[system];
  uid = 1000 + Object.keys(SYSTEM_ART).indexOf(system) * 20; // ids unique on the page
  return `<svg viewBox="${viewBox}" aria-hidden="true">${draw()}</svg>`;
}
