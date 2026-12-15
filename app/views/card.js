// app/views/card.js
//
// Shareable card: a 1200x630 canvas image with the user's headline
// numbers, generated locally. No upload, no tracking, no account.

import { formatCompact } from "../models/engine.js";

export function makeShareCard({ ageText, heartbeats, breaths, newCells, daysAlive }) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");

  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, "#0b0e13");
  bg.addColorStop(1, "#1a1220");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  const glow = ctx.createRadialGradient(980, 120, 10, 980, 120, 520);
  glow.addColorStop(0, "rgba(255,107,107,0.35)");
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1200, 630);

  // Heart
  ctx.save();
  ctx.translate(930, 300);
  ctx.scale(2.6, 2.6);
  ctx.translate(-50, -50);
  const heartGrad = ctx.createRadialGradient(38, 32, 6, 50, 50, 62);
  heartGrad.addColorStop(0, "#ffb3ab");
  heartGrad.addColorStop(0.5, "#ff6b6b");
  heartGrad.addColorStop(1, "#c92a42");
  ctx.fillStyle = heartGrad;
  ctx.beginPath();
  ctx.moveTo(50, 88);
  ctx.bezierCurveTo(20, 62, 8, 44, 8, 30);
  ctx.bezierCurveTo(8, 16, 18, 7, 31, 7);
  ctx.bezierCurveTo(39, 7, 46, 11, 50, 18);
  ctx.bezierCurveTo(54, 11, 61, 7, 69, 7);
  ctx.bezierCurveTo(82, 7, 92, 16, 92, 30);
  ctx.bezierCurveTo(92, 44, 80, 62, 50, 88);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#ffffff";
  ctx.font = "650 92px 'Josefin Sans', sans-serif";
  ctx.fillText("Alive", 72, 138);

  ctx.fillStyle = "#f2c14e";
  ctx.font = "500 40px 'Josefin Sans', sans-serif";
  ctx.fillText(ageText, 74, 196);

  ctx.fillStyle = "#ebe8e1";
  ctx.font = "400 37px 'Josefin Sans', sans-serif";
  const lines = [
    `My heart has beaten about ${formatCompact(heartbeats)} times.`,
    `I have taken about ${formatCompact(breaths)} breaths.`,
    `My body has made about ${formatCompact(newCells)} new cells.`,
  ];
  if (daysAlive) lines.push(`That is ${daysAlive.toLocaleString("en-US")} days of being alive.`);
  lines.forEach((line, i) => ctx.fillText(line, 74, 286 + i * 58));

  ctx.fillStyle = "#9aa3ad";
  ctx.font = "400 27px 'Josefin Sans', sans-serif";
  ctx.fillText("What your body is doing right now · github.com/d-sanoj/alive", 74, 566);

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
