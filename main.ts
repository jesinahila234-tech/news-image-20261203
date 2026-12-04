// news-image-20261203
// Draws a one-page newspaper front page summing up the world news of
// Thursday 3 December 2026, entirely from scratch: a built-in 5x7 bitmap
// font, flat vector icons, and a hand-written PNG encoder.
// Standard library only (node:fs, node:path, node:zlib, node:buffer).
// No network, no assets, no copied image. Deterministic output.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const PAPER: RGBA = [246, 241, 229, 255];
const INK: RGBA = [22, 35, 63, 255]; // navy
const GOLD: RGBA = [201, 162, 39, 255];
const WHITE: RGBA = [255, 255, 255, 255];
const CARD: RGBA = [255, 255, 255, 255];
const CARD_LINE: RGBA = [216, 210, 192, 255];
const BODY: RGBA = [40, 40, 36, 255];
const MUTED: RGBA = [96, 92, 82, 255];
const RED: RGBA = [176, 58, 46, 255];

type RGBA = [number, number, number, number];

// ---------------------------------------------------------------- canvas
const px = new Uint8Array(W * H * 4);

function setPixel(x: number, y: number, c: RGBA): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
  px[i + 3] = c[3];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGBA): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      setPixel(xx, yy, c);
    }
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGBA): void {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) setPixel(x, y, c);
    }
  }
}

function drawLine(x0: number, y0: number, x1: number, y1: number, c: RGBA, w = 1): void {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  for (;;) {
    if (w <= 1) setPixel(x, y, c);
    else fillRect(x - Math.floor(w / 2), y - Math.floor(w / 2), w, w, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
}

// Filled triangle by scanline interpolation.
function fillTriangle(
  ax: number, ay: number, bx: number, by: number, cx: number, cy: number,
  c: RGBA,
): void {
  const pts = [
    [ax, ay],
    [bx, by],
    [cx, cy],
  ].sort((p, q) => p[1] - q[1]);
  const [x0, y0] = pts[0];
  const [x1, y1] = pts[1];
  const [x2, y2] = pts[2];
  const lerp = (xa: number, ya: number, xb: number, yb: number, y: number): number =>
    ya === yb ? xa : xa + ((xb - xa) * (y - ya)) / (yb - ya);
  for (let y = Math.ceil(y0); y <= Math.floor(y2); y++) {
    let xa: number;
    let xb: number;
    if (y < y1) {
      xa = lerp(x0, y0, x2, y2, y);
      xb = lerp(x0, y0, x1, y1, y);
    } else {
      xa = lerp(x0, y0, x2, y2, y);
      xb = lerp(x1, y1, x2, y2, y);
    }
    const lo = Math.min(xa, xb);
    const hi = Math.max(xa, xb);
    for (let x = Math.ceil(lo); x <= Math.floor(hi); x++) setPixel(x, y, c);
  }
}

// ---------------------------------------------------------------- 5x7 font
// Each glyph: 7 rows of 5 bits, "1" = ink. Uppercase + digits + punctuation.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "*": ["00000", "10101", "01110", "11111", "01110", "10101", "00000"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
};

function charWidth(scale: number): number {
  return 6 * scale;
}

function textWidth(s: string, scale: number): number {
  return s.length * charWidth(scale) - scale;
}

function drawChar(ch: string, x: number, y: number, scale: number, c: RGBA): void {
  const g = FONT[ch] ?? FONT["?"];
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if (g[r][col] === "1") {
        fillRect(x + col * scale, y + r * scale, scale, scale, c);
      }
    }
  }
}

function drawText(s: string, x: number, y: number, scale: number, c: RGBA): void {
  const up = s.toUpperCase();
  for (let i = 0; i < up.length; i++) {
    drawChar(up[i], x + i * charWidth(scale), y, scale, c);
  }
}

function drawTextCentered(s: string, cx: number, y: number, scale: number, c: RGBA): void {
  drawText(s, Math.round(cx - textWidth(s.toUpperCase(), scale) / 2), y, scale, c);
}

// Greedy word wrap; returns lines that fit maxWidth px.
function wrapText(s: string, maxWidth: number, scale: number): string[] {
  const words = s.toUpperCase().split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur === "" ? w : cur + " " + w;
    if (textWidth(trial, scale) <= maxWidth || cur === "") {
      cur = trial;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------- icons
// Each icon draws inside a square of side `s` at (x, y) on a coloured tile.
type IconKind =
  | "missile" | "capitol" | "chip" | "flags"
  | "cyber" | "boat" | "candle" | "music" | "planet";

function drawIcon(kind: IconKind, x: number, y: number, s: number, bg: RGBA): void {
  fillRect(x, y, s, s, bg);
  const u = s / 96; // unit scale, icons designed on a 96x96 grid
  const X = (v: number): number => Math.round(x + v * u);
  const Y = (v: number): number => Math.round(y + v * u);
  const white: RGBA = [255, 255, 255, 255];
  const light: RGBA = [240, 230, 200, 255];
  const flame: RGBA = [245, 176, 65, 255];
  const flame2: RGBA = [231, 76, 60, 255];

  if (kind === "missile") {
    // Vertical rocket with flame.
    fillTriangle(X(48), Y(8), X(34), Y(34), X(62), Y(34), white);
    fillRect(X(34), Y(34), 28, 26, white);
    fillTriangle(X(34), Y(40), X(20), Y(62), X(34), Y(58), light);
    fillTriangle(X(62), Y(40), X(76), Y(62), X(62), Y(58), light);
    fillRect(X(42), Y(44), 12, 8, bg);
    fillTriangle(X(48), Y(88), X(38), Y(60), X(58), Y(60), flame);
    fillTriangle(X(48), Y(80), X(42), Y(60), X(54), Y(60), flame2);
  } else if (kind === "capitol") {
    // Dome, columns, steps.
    fillCircle(X(48), Y(34), 16, white);
    fillRect(X(32), Y(34), 32, 6, white);
    fillRect(X(46), Y(12), 4, 10, white);
    fillCircle(X(48), Y(11), 3, GOLD);
    fillRect(X(26), Y(40), 44, 22, white);
    fillRect(X(30), Y(46), 4, 16, bg);
    fillRect(X(40), Y(46), 4, 16, bg);
    fillRect(X(52), Y(46), 4, 16, bg);
    fillRect(X(62), Y(46), 4, 16, bg);
    fillRect(X(20), Y(62), 56, 5, white);
    fillRect(X(14), Y(67), 68, 5, light);
    fillRect(X(8), Y(72), 80, 5, white);
  } else if (kind === "chip") {
    fillRect(X(26), Y(26), 44, 44, white);
    fillRect(X(38), Y(38), 20, 20, bg);
    for (let i = 0; i < 3; i++) {
      const p = 32 + i * 14;
      fillRect(X(p), Y(16), 6, 10, white);
      fillRect(X(p), Y(70), 6, 10, white);
      fillRect(X(16), Y(p), 10, 6, white);
      fillRect(X(70), Y(p), 10, 6, white);
    }
  } else if (kind === "flags") {
    // Two meeting flags on poles.
    drawLine(X(30), Y(14), X(30), Y(84), white, 3);
    drawLine(X(66), Y(14), X(66), Y(84), white, 3);
    fillTriangle(X(30), Y(14), X(62), Y(24), X(30), Y(34), [214, 48, 49, 255]);
    fillTriangle(X(66), Y(14), X(34), Y(24), X(66), Y(34), [46, 134, 193, 255]);
    fillCircle(X(30), Y(12), 3, GOLD);
    fillCircle(X(66), Y(12), 3, GOLD);
  } else if (kind === "cyber") {
    // Monitor with a lightning bolt.
    fillRect(X(16), Y(18), 64, 46, white);
    fillRect(X(21), Y(23), 54, 36, bg);
    fillRect(X(40), Y(64), 16, 8, white);
    fillRect(X(30), Y(72), 36, 5, white);
    fillTriangle(X(52), Y(26), X(38), Y(48), X(48), Y(48), flame);
    fillTriangle(X(44), Y(56), X(58), Y(34), X(48), Y(34), flame);
  } else if (kind === "boat") {
    // Boat hull, sail, waves.
    fillTriangle(X(48), Y(12), X(48), Y(56), X(72), Y(56), white);
    fillTriangle(X(46), Y(14), X(46), Y(56), X(22), Y(56), light);
    drawLine(X(48), Y(10), X(48), Y(58), white, 3);
    fillTriangle(X(18), Y(58), X(78), Y(58), X(68), Y(74), white);
    drawLine(X(14), Y(80), X(82), Y(80), [133, 193, 233, 255], 3);
    drawLine(X(24), Y(88), X(72), Y(88), [133, 193, 233, 255], 3);
  } else if (kind === "candle") {
    // Memorial candle with flame.
    fillCircle(X(48), Y(26), 14, [250, 215, 160, 255]);
    fillTriangle(X(48), Y(12), X(40), Y(28), X(56), Y(28), flame);
    fillTriangle(X(48), Y(18), X(44), Y(28), X(52), Y(28), flame2);
    fillRect(X(36), Y(38), 24, 38, white);
    fillRect(X(36), Y(48), 24, 4, light);
    fillRect(X(30), Y(76), 36, 6, light);
  } else if (kind === "music") {
    // Quaver note.
    fillCircle(X(34), Y(66), 11, white);
    fillCircle(X(34), Y(66), 5, bg);
    fillRect(X(43), Y(20), 5, 50, white);
    fillTriangle(X(48), Y(20), X(74), Y(32), X(48), Y(36), white);
    fillCircle(X(70), Y(30), 4, GOLD);
  } else if (kind === "planet") {
    // Ringed planet with stars.
    fillCircle(X(18), Y(18), 3, white);
    fillCircle(X(78), Y(16), 3, GOLD);
    fillCircle(X(84), Y(66), 2, white);
    // Back half of the ring (upper arc).
    let px0 = X(48 + 38 * Math.cos(Math.PI));
    let py0 = Y(48 + 13 * Math.sin(Math.PI));
    for (let t = Math.PI + 0.2; t <= Math.PI * 2; t += 0.2) {
      const px1 = X(48 + 38 * Math.cos(t));
      const py1 = Y(48 + 13 * Math.sin(t));
      drawLine(px0, py0, px1, py1, light, 3);
      px0 = px1;
      py0 = py1;
    }
    // Planet body.
    fillCircle(X(48), Y(48), 23, white);
    fillRect(X(30), Y(40), 36, 5, light);
    fillRect(X(30), Y(52), 36, 5, light);
    // Front half of the ring (lower arc).
    px0 = X(48 + 38 * Math.cos(0));
    py0 = Y(48 + 13 * Math.sin(0));
    for (let t = 0.2; t <= Math.PI; t += 0.2) {
      const px1 = X(48 + 38 * Math.cos(t));
      const py1 = Y(48 + 13 * Math.sin(t));
      drawLine(px0, py0, px1, py1, GOLD, 3);
      px0 = px1;
      py0 = py1;
    }
  }
}

// ---------------------------------------------------------------- stories
interface Story {
  tag: string;
  title: string;
  body: string;
  icon: IconKind;
  tile: RGBA;
}

const STORIES: Story[] = [
  {
    tag: "UKRAINE",
    title: "RUSSIA STRIKES KYIV",
    body: "Russian missiles and drones kill at least 24 in Ukraine. The German embassy in Kyiv is damaged and a Kharkiv bus station is hit.",
    icon: "missile",
    tile: [122, 31, 31, 255],
  },
  {
    tag: "SPACE",
    title: "EUROPA CLIPPER FLIES BY EARTH",
    body: "NASA's Europa Clipper swoops past Earth today, borrowing our planet's gravity to speed toward Jupiter's moon Europa, arriving in 2030.",
    icon: "planet",
    tile: [64, 48, 110, 255],
  },
  {
    tag: "TECHNOLOGY",
    title: "NVIDIA CHIEF FACES SENATE",
    body: "Nvidia chief Jensen Huang testifies before the Senate banking committee about how advanced AI chips reached China.",
    icon: "chip",
    tile: [46, 64, 83, 255],
  },
  {
    tag: "CHINA",
    title: "XI MEETS KIM IN BEIJING",
    body: "Xi Jinping meets Kim Jong Un in Beijing. China and North Korea agree to deepen cooperation; Xi says Beijing firmly backs Pyongyang.",
    icon: "flags",
    tile: [140, 47, 57, 255],
  },
  {
    tag: "MIGRATION",
    title: "BOAT SINKS OFF MAURITANIA",
    body: "More than 100 people are feared dead after a migrant boat sinks off the coast of Mauritania.",
    icon: "boat",
    tile: [26, 82, 118, 255],
  },
  {
    tag: "OBITUARIES",
    title: "BUFFETT AND CAINE DIE",
    body: "Investor Warren Buffett dies aged 96, and actor Michael Caine dies aged 93.",
    icon: "candle",
    tile: [62, 62, 62, 255],
  },
];

// ---------------------------------------------------------------- layout
function drawPage(): void {
  // Paper background.
  fillRect(0, 0, W, H, PAPER);

  // Masthead.
  fillRect(0, 0, W, 148, INK);
  fillRect(0, 148, W, 4, GOLD);
  drawTextCentered("THE WORLD IN ONE PICTURE", W / 2, 30, 4, WHITE);
  drawTextCentered("THURSDAY 3 DECEMBER 2026", W / 2, 92, 3, GOLD);
  drawTextCentered("SIX STORIES FROM AROUND THE WORLD", W / 2, 166, 1, MUTED);

  // Story grid: 2 columns x 3 rows.
  const margin = 16;
  const gap = 14;
  const cardW = (W - margin * 2 - gap) / 2;
  const cardH = 248;
  const top = 192;
  for (let i = 0; i < STORIES.length; i++) {
    const st = STORIES[i];
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = margin + col * (cardW + gap);
    const cy = top + row * (cardH + gap);

    fillRect(cx, cy, cardW, cardH, CARD);
    // Card border.
    fillRect(cx, cy, cardW, 2, CARD_LINE);
    fillRect(cx, cy + cardH - 2, cardW, 2, CARD_LINE);
    fillRect(cx, cy, 2, cardH, CARD_LINE);
    fillRect(cx + cardW - 2, cy, 2, cardH, CARD_LINE);
    // Red rule at the top of each card.
    fillRect(cx, cy, cardW, 4, RED);

    // Icon tile.
    const iconSize = 96;
    drawIcon(st.icon, cx + 16, cy + 18, iconSize, st.tile);

    // Tag + title to the right of the icon.
    const tx = cx + 16 + iconSize + 16;
    const tw = cardW - (16 + iconSize + 16) - 16;
    drawText(st.tag, tx, cy + 24, 1, RED);
    const titleLines = wrapText(st.title, tw, 3);
    let ty = cy + 44;
    for (const line of titleLines.slice(0, 2)) {
      drawText(line, tx, ty, 3, INK);
      ty += 24;
    }

    // Body text across the full card width, below the icon.
    const bx = cx + 16;
    const bw = cardW - 32;
    const bodyLines = wrapText(st.body, bw, 2);
    let by = cy + 18 + iconSize + 14;
    for (const line of bodyLines.slice(0, 4)) {
      drawText(line, bx, by, 2, BODY);
      by += 19;
    }
  }

  // Footer.
  const fy = top + 3 * cardH + 2 * gap + 12;
  fillRect(margin, fy, W - margin * 2, 2, CARD_LINE);
  drawTextCentered(
    "SOURCES: NEWS REPORTS OF 3 DECEMBER 2026  -  ONE DAY, ONE PICTURE",
    W / 2,
    fy + 10,
    1,
    MUTED,
  );
}

// ---------------------------------------------------------------- PNG writer
function crc32(buf: Uint8Array): number {
  let table = CRC_TABLE;
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    CRC_TABLE = table;
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}
let CRC_TABLE: Uint32Array | null = null;

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcData = new Uint8Array(4 + data.length);
  crcData.set(out.subarray(4, 8 + data.length));
  dv.setUint32(8 + data.length, crc32(crcData));
  return out;
}

function encodePNG(): Uint8Array {
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W);
  dv.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = new Uint8Array(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0; // filter: none
    raw.set(px.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const iend = new Uint8Array(0);

  const parts = [sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", iend)];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

// ---------------------------------------------------------------- main
function main(): void {
  drawPage();
  const png = encodePNG();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "entry.png"), png);
}

main();
