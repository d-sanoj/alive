// app/views/card.js
//
// Shareable card: a 1200x630 canvas image with the drawn figure and the
// headline numbers, generated locally. No upload, no tracking, no account.

import { formatCompact } from "../models/engine.js";
import { figureSvg } from "./figure.js";

async function figureImage() {
  const url = URL.createObjectURL(new Blob([figureSvg()], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// daysAlive is null without a birthdate; the card then shows daily numbers.
export async function makeShareCard({ heartbeats, breaths, newCells, daysAlive }) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  const font = (weight, size) => `${weight} ${size}px 'Josefin Sans', 'Avenir Next', sans-serif`;
  const [image] = await Promise.all([figureImage(), document.fonts.load(font(600, 60))]);

  ctx.fillStyle = "#2f0913";
  ctx.fillRect(0, 0, 1200, 630);
  ctx.drawImage(image, 330, 24, 1160, 860);

  const text = (string, y, color, fontSpec) => {
    ctx.fillStyle = color;
    ctx.font = fontSpec;
    ctx.fillText(string, 64, y);
  };
  const lived = daysAlive != null;
  text(lived ? `${daysAlive.toLocaleString("en-US")} days alive` : "One day of being alive", 112, "#ffe9d8", font(600, 60));
  text(lived ? "In that time, my body has made about" : "In one day, a body makes about", 160, "#ffb7aa", font(400, 28));
  [[heartbeats, "heartbeats"], [breaths, "breaths"], [newCells, "new cells"]].forEach(([value, label], i) => {
    text(formatCompact(value), 250 + i * 112, "#ffffff", font(600, 58));
    text(label, 284 + i * 112, "#ffb7aa", font(400, 28));
  });
  text("Alive: github.com/d-sanoj/alive", 586, "#ffe9d8", font(400, 24));
  return canvas;
}

export function downloadCard(canvas) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "alive-card.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, "image/png");
}
