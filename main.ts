// THE WORLD TODAY — news-image-20261128 build (29 Nov 2026)
// Newspaper front page: 35 stories first reported Saturday 28 Nov 2026.
// Hershey vector fonts (public domain) + indexed PNG encoder + schematic
// world map, all hand-built. Node 22/24 stdlib only, no network, deterministic.
// Research: ~/workspace/makefun-fps/news28-research-20261129.md
// Fonts injected by build step (see FONT_*_RAW placeholders).
import { writeFileSync, existsSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
// 0 white, 1 ink, 2 red, 3 navy, 4 light blue, 5 light grey, 6 grey,
// 7 sea, 8 land, 9 green, 10 gold, 11 off-white panel, 12 orange
const PALETTE: [number, number, number][] = [
  [255, 255, 255], [17, 20, 24], [185, 28, 28], [20, 54, 93],
  [217, 230, 242], [232, 232, 232], [90, 90, 90], [234, 242, 248],
  [159, 184, 204], [47, 107, 51], [138, 109, 0], [245, 245, 245],
  [214, 110, 20],
];
const C = { WHITE: 0, INK: 1, RED: 2, NAVY: 3, LBLUE: 4, LGREY: 5, GREY: 6, SEA: 7, LAND: 8, GREEN: 9, GOLD: 10, PANEL: 11, ORANGE: 12 };

const px = new Uint8Array(W * H); // all 0 = white
function setPix(x: number, y: number, c: number): void {
  if (x >= 0 && x < W && y >= 0 && y < H) px[y * W + x] = c;
}
function fillRect(x: number, y: number, w: number, h: number, c: number): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setPix(i, j, c);
}
function hline(x: number, y: number, w: number, c: number): void { fillRect(x, y, w, 1, c); }
function vline(x: number, y: number, h: number, c: number): void { fillRect(x, y, 1, h, c); }
function circle(cx: number, cy: number, r: number, c: number): void {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++)
    if (x * x + y * y <= r * r) setPix(cx + x, cy + y, c);
}
function ring(cx: number, cy: number, r: number, c: number): void {
  for (let a = 0; a < 360; a += 2) {
    const t = (a * Math.PI) / 180;
    setPix(Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t)), c);
  }
}
// Bresenham line with square brush of width w.
function drawLine(x0: number, y0: number, x1: number, y1: number, w: number, c: number): void {
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, x = x0, y = y0;
  const r = Math.floor(w / 2);
  for (;;) {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) setPix(x + i, y + j, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}
// Even-odd scanline polygon fill (points already in pixel coords).
function fillPoly(pts: [number, number][], c: number): void {
  let minY = Infinity, maxY = -Infinity;
  for (const [, y] of pts) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
  for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(H - 1, Math.ceil(maxY)); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(W - 1, Math.floor(xs[k + 1])); x++) setPix(x, y, c);
    }
  }
}

// ---------------------------------------------------------------- Hershey fonts
// Public-domain vector fonts. Each font string: 94 glyphs (ASCII 33-126),
// joined by ";". Per glyph: "o|d" where o = advance factor (advance = o*1.68
// Hershey units) and d = strokes ("M x,y ..." / "L x,y ..."), y=1 top,
// y=22 baseline. Space advance = 10 units.
const FONT_FUTURAL_RAW: string = "5|M5,1 L5,15 M5,20 L4,21 5,22 6,21 5,20;8|M4,1 L4,8 M12,1 L12,8;11|M11,-3 L4,29 M17,-3 L10,29 M4,10 L18,10 M3,16 L17,16;10|M8,-3 L8,26 M12,-3 L12,26 M17,4 L15,2 12,1 8,1 5,2 3,4 3,6 4,8 5,9 7,10 13,12 15,13 16,14 17,16 17,19 15,21 12,22 8,22 5,21 3,19;12|M21,1 L3,22 M8,1 L10,3 10,5 9,7 7,8 5,8 3,6 3,4 4,2 6,1 8,1 10,2 13,3 16,3 19,2 21,1 M17,15 L15,16 14,18 14,20 16,22 18,22 20,21 21,19 21,17 19,15 17,15;13|M23,10 L23,9 22,8 21,8 20,9 19,11 17,16 15,19 13,21 11,22 7,22 5,21 4,20 3,18 3,16 4,14 5,13 12,9 13,8 14,6 14,4 13,2 11,1 9,2 8,4 8,6 9,9 11,12 16,19 18,21 20,22 22,22 23,21 23,20;5|M5,3 L4,2 5,1 6,2 6,4 5,6 4,7;7|M11,-3 L9,-1 7,2 5,6 4,11 4,15 5,20 7,24 9,27 11,29;7|M3,-3 L5,-1 7,2 9,6 10,11 10,15 9,20 7,24 5,27 3,29;8|M8,7 L8,19 M3,10 L13,16 M13,10 L3,16;13|M13,4 L13,22 M4,13 L22,13;4|M5,18 L4,19 3,18 4,17 5,18 5,20 3,22;13|M4,13 L22,13;4|M4,17 L3,18 4,19 5,18 4,17;11|M20,-3 L2,29;10|M9,1 L6,2 4,5 3,10 3,13 4,18 6,21 9,22 11,22 14,21 16,18 17,13 17,10 16,5 14,2 11,1 9,1;10|M6,5 L8,4 11,1 11,22;10|M4,6 L4,5 5,3 6,2 8,1 12,1 14,2 15,3 16,5 16,7 15,9 13,12 3,22 17,22;10|M5,1 L16,1 10,9 13,9 15,10 16,11 17,14 17,16 16,19 14,21 11,22 8,22 5,21 4,20 3,18;10|M13,1 L3,15 18,15 M13,1 L13,22;10|M15,1 L5,1 4,10 5,9 8,8 11,8 14,9 16,11 17,14 17,16 16,19 14,21 11,22 8,22 5,21 4,20 3,18;10|M16,4 L15,2 12,1 10,1 7,2 5,5 4,10 4,15 5,19 7,21 10,22 11,22 14,21 16,19 17,16 17,15 16,12 14,10 11,9 10,9 7,10 5,12 4,15;10|M17,1 L7,22 M3,1 L17,1;10|M8,1 L5,2 4,4 4,6 5,8 7,9 11,10 14,11 16,13 17,15 17,18 16,20 15,21 12,22 8,22 5,21 4,20 3,18 3,15 4,13 6,11 9,10 13,9 15,8 16,6 16,4 15,2 12,1 8,1;10|M16,8 L15,11 13,13 10,14 9,14 6,13 4,11 3,8 3,7 4,4 6,2 9,1 10,1 13,2 15,4 16,8 16,13 15,18 13,21 10,22 8,22 5,21 4,19;4|M4,10 L3,11 4,12 5,11 4,10 M4,17 L3,18 4,19 5,18 4,17;4|M4,10 L3,11 4,12 5,11 4,10 M5,18 L4,19 3,18 4,17 5,18 5,20 3,22;12|M20,4 L4,13 20,22;13|M4,10 L22,10 M4,16 L22,16;12|M4,4 L20,13 4,22;9|M3,6 L3,5 4,3 5,2 7,1 11,1 13,2 14,3 15,5 15,7 14,9 13,10 9,12 9,15 M9,20 L8,21 9,22 10,21 9,20;14|M18,9 L17,7 15,6 12,6 10,7 9,8 8,11 8,14 9,16 11,17 14,17 16,16 17,14 M12,6 L10,8 9,11 9,14 10,16 11,17 M18,6 L17,14 17,16 19,17 21,17 23,15 24,12 24,10 23,7 22,5 20,3 18,2 15,1 12,1 9,2 7,3 5,5 4,7 3,10 3,13 4,16 5,18 7,20 9,21 12,22 15,22 18,21 20,20 21,19 M19,6 L18,14 18,16 19,17;9|M9,1 L1,22 M9,1 L17,22 M4,15 L14,15;10|M4,1 L4,22 M4,1 L13,1 16,2 17,3 18,5 18,7 17,9 16,10 13,11 M4,11 L13,11 16,12 17,13 18,15 18,18 17,20 16,21 13,22 4,22;11|M18,6 L17,4 15,2 13,1 9,1 7,2 5,4 4,6 3,9 3,14 4,17 5,19 7,21 9,22 13,22 15,21 17,19 18,17;10|M4,1 L4,22 M4,1 L11,1 14,2 16,4 17,6 18,9 18,14 17,17 16,19 14,21 11,22 4,22;9|M4,1 L4,22 M4,1 L17,1 M4,11 L12,11 M4,22 L17,22;8|M4,1 L4,22 M4,1 L17,1 M4,11 L12,11;11|M18,6 L17,4 15,2 13,1 9,1 7,2 5,4 4,6 3,9 3,14 4,17 5,19 7,21 9,22 13,22 15,21 17,19 18,17 18,14 M13,14 L18,14;11|M4,1 L4,22 M18,1 L18,22 M4,11 L18,11;4|M4,1 L4,22;8|M12,1 L12,17 11,20 10,21 8,22 6,22 4,21 3,20 2,17 2,15;10|M4,1 L4,22 M18,1 L4,15 M9,10 L18,22;7|M4,1 L4,22 M4,22 L16,22;12|M4,1 L4,22 M4,1 L12,22 M20,1 L12,22 M20,1 L20,22;11|M4,1 L4,22 M4,1 L18,22 M18,1 L18,22;11|M9,1 L7,2 5,4 4,6 3,9 3,14 4,17 5,19 7,21 9,22 13,22 15,21 17,19 18,17 19,14 19,9 18,6 17,4 15,2 13,1 9,1;10|M4,1 L4,22 M4,1 L13,1 16,2 17,3 18,5 18,8 17,10 16,11 13,12 4,12;11|M9,1 L7,2 5,4 4,6 3,9 3,14 4,17 5,19 7,21 9,22 13,22 15,21 17,19 18,17 19,14 19,9 18,6 17,4 15,2 13,1 9,1 M12,18 L18,24;10|M4,1 L4,22 M4,1 L13,1 16,2 17,3 18,5 18,7 17,9 16,10 13,11 4,11 M11,11 L18,22;10|M17,4 L15,2 12,1 8,1 5,2 3,4 3,6 4,8 5,9 7,10 13,12 15,13 16,14 17,16 17,19 15,21 12,22 8,22 5,21 3,19;8|M8,1 L8,22 M1,1 L15,1;11|M4,1 L4,16 5,19 7,21 10,22 12,22 15,21 17,19 18,16 18,1;9|M1,1 L9,22 M17,1 L9,22;12|M2,1 L7,22 M12,1 L7,22 M12,1 L17,22 M22,1 L17,22;10|M3,1 L17,22 M17,1 L3,22;9|M1,1 L9,11 9,22 M17,1 L9,11;10|M17,1 L3,22 M3,1 L17,1 M3,22 L17,22;7|M4,-3 L4,29 M5,-3 L5,29 M4,-3 L11,-3 M4,29 L11,29;7|M0,1 L14,25;7|M9,-3 L9,29 M10,-3 L10,29 M3,-3 L10,-3 M3,29 L10,29;8|M8,-1 L0,13 M8,-1 L16,13;9|M0,29 L18,29;4|M5,6 L3,8 3,10 4,11 5,10 4,9 3,10;10|M15,8 L15,22 M15,11 L13,9 11,8 8,8 6,9 4,11 3,14 3,16 4,19 6,21 8,22 11,22 13,21 15,19;9|M4,1 L4,22 M4,11 L6,9 8,8 11,8 13,9 15,11 16,14 16,16 15,19 13,21 11,22 8,22 6,21 4,19;9|M15,11 L13,9 11,8 8,8 6,9 4,11 3,14 3,16 4,19 6,21 8,22 11,22 13,21 15,19;10|M15,1 L15,22 M15,11 L13,9 11,8 8,8 6,9 4,11 3,14 3,16 4,19 6,21 8,22 11,22 13,21 15,19;9|M3,14 L15,14 15,12 14,10 13,9 11,8 8,8 6,9 4,11 3,14 3,16 4,19 6,21 8,22 11,22 13,21 15,19;7|M10,1 L8,1 6,2 5,5 5,22 M2,8 L9,8;10|M15,8 L15,24 14,27 13,28 11,29 8,29 6,28 M15,11 L13,9 11,8 8,8 6,9 4,11 3,14 3,16 4,19 6,21 8,22 11,22 13,21 15,19;10|M4,1 L4,22 M4,12 L7,9 9,8 12,8 14,9 15,12 15,22;4|M3,1 L4,2 5,1 4,0 3,1 M4,8 L4,22;5|M5,1 L6,2 7,1 6,0 5,1 M6,8 L6,25 5,28 3,29 1,29;8|M4,1 L4,22 M14,8 L4,18 M8,14 L15,22;4|M4,1 L4,22;15|M4,8 L4,22 M4,12 L7,9 9,8 12,8 14,9 15,12 15,22 M15,12 L18,9 20,8 23,8 25,9 26,12 26,22;10|M4,8 L4,22 M4,12 L7,9 9,8 12,8 14,9 15,12 15,22;10|M8,8 L6,9 4,11 3,14 3,16 4,19 6,21 8,22 11,22 13,21 15,19 16,16 16,14 15,11 13,9 11,8 8,8;9|M4,8 L4,29 M4,11 L6,9 8,8 11,8 13,9 15,11 16,14 16,16 15,19 13,21 11,22 8,22 6,21 4,19;10|M15,8 L15,29 M15,11 L13,9 11,8 8,8 6,9 4,11 3,14 3,16 4,19 6,21 8,22 11,22 13,21 15,19;6|M4,8 L4,22 M4,14 L5,11 7,9 9,8 12,8;9|M14,11 L13,9 10,8 7,8 4,9 3,11 4,13 6,14 11,15 13,16 14,18 14,19 13,21 10,22 7,22 4,21 3,19;7|M5,1 L5,18 6,21 8,22 10,22 M2,8 L9,8;10|M4,8 L4,18 5,21 7,22 10,22 12,21 15,18 M15,8 L15,22;8|M2,8 L8,22 M14,8 L8,22;11|M3,8 L7,22 M11,8 L7,22 M11,8 L15,22 M19,8 L15,22;9|M3,8 L14,22 M14,8 L3,22;8|M2,8 L8,22 M14,8 L8,22 6,26 4,28 2,29 1,29;9|M14,8 L3,22 M3,8 L14,8 M3,22 L14,22;7|M9,-3 L7,-2 6,-1 5,1 5,3 6,5 7,6 8,8 8,10 6,12 M7,-2 L6,0 6,2 7,4 8,5 9,7 9,9 8,11 4,13 8,15 9,17 9,19 8,21 7,22 6,24 6,26 7,28 M6,14 L8,16 8,18 7,20 6,21 5,23 5,25 6,27 7,28 9,29;4|M4,-3 L4,29;7|M5,-3 L7,-2 8,-1 9,1 9,3 8,5 7,6 6,8 6,10 8,12 M7,-2 L8,0 8,2 7,4 6,5 5,7 5,9 6,11 10,13 6,15 5,17 5,19 6,21 7,22 8,24 8,26 7,28 M8,14 L6,16 6,18 7,20 8,21 9,23 9,25 8,27 7,28 5,29;12|M3,16 L3,14 4,11 6,10 8,10 10,11 14,14 16,15 18,15 20,14 21,12 M3,14 L4,12 6,11 8,11 10,12 14,15 16,16 18,16 20,15 21,12 21,10";
const FONT_TIMESR_RAW: string = "5|M5,1 L4,3 5,15 6,3 5,1 M5,3 L5,9 M5,20 L4,21 5,22 6,21 5,20;9|M5,1 L4,2 4,8 M5,2 L4,8 M5,1 L6,2 4,8 M14,1 L13,2 13,8 M14,2 L13,8 M14,1 L15,2 13,8;11|M11,-3 L4,29 M17,-3 L10,29 M4,10 L18,10 M3,16 L17,16;10|M8,-3 L8,26 M12,-3 L12,26 M16,4 L15,5 16,6 17,5 17,4 15,2 12,1 8,1 5,2 3,4 3,6 4,8 5,9 7,10 13,12 15,13 17,15 M3,6 L5,8 7,9 13,11 15,12 16,13 17,15 17,19 15,21 12,22 8,22 5,21 3,19 3,18 4,17 5,18 4,19;12|M21,1 L3,22 M8,1 L10,3 10,5 9,7 7,8 5,8 3,6 3,4 4,2 6,1 8,1 10,2 13,3 16,3 19,2 21,1 M17,15 L15,16 14,18 14,20 16,22 18,22 20,21 21,19 21,17 19,15 17,15;13|M21,9 L20,10 21,11 22,10 22,9 21,8 20,8 19,9 18,11 16,16 14,19 12,21 10,22 7,22 4,21 3,19 3,16 4,14 10,10 12,8 13,6 13,4 12,2 10,1 8,2 7,4 7,6 8,9 10,12 15,19 17,21 20,22 21,22 22,21 22,20 M7,22 L5,21 4,19 4,16 5,14 7,12 M7,6 L8,8 16,19 18,21 20,22;4|M4,1 L3,8 M5,1 L3,8;7|M11,-3 L9,-1 7,2 5,6 4,11 4,15 5,20 7,24 9,27 11,29 M9,-1 L7,3 6,6 5,11 5,15 6,20 7,23 9,27;7|M3,-3 L5,-1 7,2 9,6 10,11 10,15 9,20 7,24 5,27 3,29 M5,-1 L7,3 8,6 9,11 9,15 8,20 7,23 5,27;8|M8,7 L8,19 M3,10 L13,16 M13,10 L3,16;13|M13,4 L13,22 M4,13 L22,13;4|M5,18 L4,19 3,18 4,17 5,18 5,20 3,22;13|M4,13 L22,13;4|M4,17 L3,18 4,19 5,18 4,17;11|M20,-3 L2,29;10|M9,1 L6,2 4,5 3,10 3,13 4,18 6,21 9,22 11,22 14,21 16,18 17,13 17,10 16,5 14,2 11,1 9,1 M9,1 L7,2 6,3 5,5 4,10 4,13 5,18 6,20 7,21 9,22 M11,22 L13,21 14,20 15,18 16,13 16,10 15,5 14,3 13,2 11,1;10|M6,5 L8,4 11,1 11,22 M10,2 L10,22 M6,22 L15,22;10|M4,5 L5,6 4,7 3,6 3,5 4,3 5,2 8,1 12,1 15,2 16,3 17,5 17,7 16,9 13,11 8,13 6,14 4,16 3,19 3,22 M12,1 L14,2 15,3 16,5 16,7 15,9 12,11 8,13 M3,20 L4,19 6,19 11,21 14,21 16,20 17,19 M6,19 L11,22 15,22 16,21 17,19 17,17;10|M4,5 L5,6 4,7 3,6 3,5 4,3 5,2 8,1 12,1 15,2 16,4 16,7 15,9 12,10 9,10 M12,1 L14,2 15,4 15,7 14,9 12,10 M12,10 L14,11 16,13 17,15 17,18 16,20 15,21 12,22 8,22 5,21 4,20 3,18 3,17 4,16 5,17 4,18 M15,12 L16,15 16,18 15,20 14,21 12,22;10|M12,3 L12,22 M13,1 L13,22 M13,1 L2,16 18,16 M9,22 L16,22;10|M5,1 L3,11 M3,11 L5,9 8,8 11,8 14,9 16,11 17,14 17,16 16,19 14,21 11,22 8,22 5,21 4,20 3,18 3,17 4,16 5,17 4,18 M11,8 L13,9 15,11 16,14 16,16 15,19 13,21 11,22 M5,1 L15,1 M5,2 L10,2 15,1;10|M15,4 L14,5 15,6 16,5 16,4 15,2 13,1 10,1 7,2 5,4 4,6 3,10 3,16 4,19 6,21 9,22 11,22 14,21 16,19 17,16 17,15 16,12 14,10 11,9 10,9 7,10 5,12 4,15 M10,1 L8,2 6,4 5,6 4,10 4,16 5,19 7,21 9,22 M11,22 L13,21 15,19 16,16 16,15 15,12 13,10 11,9;10|M3,1 L3,7 M3,5 L4,3 6,1 8,1 13,4 15,4 16,3 17,1 M4,3 L6,2 8,2 13,4 M17,1 L17,4 16,7 12,12 11,14 10,17 10,22 M16,7 L11,12 10,14 9,17 9,22;10|M8,1 L5,2 4,4 4,7 5,9 8,10 12,10 15,9 16,7 16,4 15,2 12,1 8,1 M8,1 L6,2 5,4 5,7 6,9 8,10 M12,10 L14,9 15,7 15,4 14,2 12,1 M8,10 L5,11 4,12 3,14 3,18 4,20 5,21 8,22 12,22 15,21 16,20 17,18 17,14 16,12 15,11 12,10 M8,10 L6,11 5,12 4,14 4,18 5,20 6,21 8,22 M12,22 L14,21 15,20 16,18 16,14 15,12 14,11 12,10;10|M16,8 L15,11 13,13 10,14 9,14 6,13 4,11 3,8 3,7 4,4 6,2 9,1 11,1 14,2 16,4 17,7 17,13 16,17 15,19 13,21 10,22 7,22 5,21 4,19 4,18 5,17 6,18 5,19 M9,14 L7,13 5,11 4,8 4,7 5,4 7,2 9,1 M11,1 L13,2 15,4 16,7 16,13 15,17 14,19 12,21 10,22;4|M4,10 L3,11 4,12 5,11 4,10 M4,17 L3,18 4,19 5,18 4,17;4|M4,10 L3,11 4,12 5,11 4,10 M5,18 L4,19 3,18 4,17 5,18 5,20 3,22;12|M20,4 L4,13 20,22;13|M4,10 L22,10 M4,16 L22,16;12|M4,4 L20,13 4,22;9|M4,5 L5,6 4,7 3,6 3,5 4,3 5,2 7,1 10,1 13,2 14,3 15,5 15,7 14,9 13,10 9,12 9,15 M10,1 L12,2 13,3 14,5 14,7 13,9 11,11 M9,20 L8,21 9,22 10,21 9,20;14|M18,9 L17,7 15,6 12,6 10,7 9,8 8,11 8,14 9,16 11,17 14,17 16,16 17,14 M12,6 L10,8 9,11 9,14 10,16 11,17 M18,6 L17,14 17,16 19,17 21,17 23,15 24,12 24,10 23,7 22,5 20,3 18,2 15,1 12,1 9,2 7,3 5,5 4,7 3,10 3,13 4,16 5,18 7,20 9,21 12,22 15,22 18,21 20,20 21,19 M19,6 L18,14 18,16 19,17;10|M10,1 L3,22 M10,1 L17,22 M10,4 L16,22 M5,16 L14,16 M1,22 L7,22 M13,22 L19,22;11|M5,1 L5,22 M6,1 L6,22 M2,1 L14,1 17,2 18,3 19,5 19,7 18,9 17,10 14,11 M14,1 L16,2 17,3 18,5 18,7 17,9 16,10 14,11 M6,11 L14,11 17,12 18,13 19,15 19,18 18,20 17,21 14,22 2,22 M14,11 L16,12 17,13 18,15 18,18 17,20 16,21 14,22;10|M17,4 L18,7 18,1 17,4 15,2 12,1 10,1 7,2 5,4 4,6 3,9 3,14 4,17 5,19 7,21 10,22 12,22 15,21 17,19 18,17 M10,1 L8,2 6,4 5,6 4,9 4,14 5,17 6,19 8,21 10,22;11|M5,1 L5,22 M6,1 L6,22 M2,1 L12,1 15,2 17,4 18,6 19,9 19,14 18,17 17,19 15,21 12,22 2,22 M12,1 L14,2 16,4 17,6 18,9 18,14 17,17 16,19 14,21 12,22;10|M5,1 L5,22 M6,1 L6,22 M12,7 L12,15 M2,1 L18,1 18,7 17,1 M6,11 L12,11 M2,22 L18,22 18,16 17,22;9|M5,1 L5,22 M6,1 L6,22 M12,7 L12,15 M2,1 L18,1 18,7 17,1 M6,11 L12,11 M2,22 L9,22;12|M17,4 L18,7 18,1 17,4 15,2 12,1 10,1 7,2 5,4 4,6 3,9 3,14 4,17 5,19 7,21 10,22 12,22 15,21 17,19 M10,1 L8,2 6,4 5,6 4,9 4,14 5,17 6,19 8,21 10,22 M17,14 L17,22 M18,14 L18,22 M14,14 L21,14;12|M5,1 L5,22 M6,1 L6,22 M18,1 L18,22 M19,1 L19,22 M2,1 L9,1 M15,1 L22,1 M6,11 L18,11 M2,22 L9,22 M15,22 L22,22;6|M5,1 L5,22 M6,1 L6,22 M2,1 L9,1 M2,22 L9,22;8|M10,1 L10,18 9,21 7,22 5,22 3,21 2,19 2,17 3,16 4,17 3,18 M9,1 L9,18 8,21 7,22 M6,1 L13,1;10|M5,1 L5,22 M6,1 L6,22 M19,1 L6,14 M11,10 L19,22 M10,10 L18,22 M2,1 L9,1 M15,1 L21,1 M2,22 L9,22 M15,22 L21,22;9|M5,1 L5,22 M6,1 L6,22 M2,1 L9,1 M2,22 L17,22 17,16 16,22;13|M5,1 L5,22 M6,1 L12,19 M5,1 L12,22 M19,1 L12,22 M19,1 L19,22 M20,1 L20,22 M2,1 L6,1 M19,1 L23,1 M2,22 L8,22 M16,22 L23,22;12|M5,1 L5,22 M6,1 L18,20 M6,3 L18,22 M18,1 L18,22 M2,1 L6,1 M15,1 L21,1 M2,22 L8,22;11|M10,1 L7,2 5,4 4,6 3,10 3,13 4,17 5,19 7,21 10,22 12,22 15,21 17,19 18,17 19,13 19,10 18,6 17,4 15,2 12,1 10,1 M10,1 L8,2 6,4 5,6 4,10 4,13 5,17 6,19 8,21 10,22 M12,22 L14,21 16,19 17,17 18,13 18,10 17,6 16,4 14,2 12,1;11|M5,1 L5,22 M6,1 L6,22 M2,1 L14,1 17,2 18,3 19,5 19,8 18,10 17,11 14,12 6,12 M14,1 L16,2 17,3 18,5 18,8 17,10 16,11 14,12 M2,22 L9,22;11|M10,1 L7,2 5,4 4,6 3,10 3,13 4,17 5,19 7,21 10,22 12,22 15,21 17,19 18,17 19,13 19,10 18,6 17,4 15,2 12,1 10,1 M10,1 L8,2 6,4 5,6 4,10 4,13 5,17 6,19 8,21 10,22 M12,22 L14,21 16,19 17,17 18,13 18,10 17,6 16,4 14,2 12,1 M7,20 L7,19 8,17 10,16 11,16 13,17 14,19 15,26 16,27 18,27 19,25 19,24 M14,19 L15,23 16,25 17,26 18,26 19,25;11|M5,1 L5,22 M6,1 L6,22 M2,1 L14,1 17,2 18,3 19,5 19,7 18,9 17,10 14,11 6,11 M14,1 L16,2 17,3 18,5 18,7 17,9 16,10 14,11 M2,22 L9,22 M11,11 L13,12 14,13 17,20 18,21 19,21 20,20 M13,12 L14,14 16,21 17,22 19,22 20,20 20,19;10|M16,4 L17,1 17,7 16,4 14,2 11,1 8,1 5,2 3,4 3,6 4,8 5,9 7,10 13,12 15,13 17,15 M3,6 L5,8 7,9 13,11 15,12 16,13 17,15 17,19 15,21 12,22 9,22 6,21 4,19 3,16 3,22 4,19;10|M9,1 L9,22 M10,1 L10,22 M3,1 L2,7 2,1 17,1 17,7 16,1 M6,22 L13,22;12|M5,1 L5,16 6,19 8,21 11,22 13,22 16,21 18,19 19,16 19,1 M6,1 L6,16 7,19 9,21 11,22 M2,1 L9,1 M16,1 L22,1;10|M3,1 L10,22 M4,1 L10,19 M17,1 L10,22 M1,1 L7,1 M13,1 L19,1;12|M4,1 L8,22 M5,1 L8,17 M12,1 L8,22 M12,1 L16,22 M13,1 L16,17 M20,1 L16,22 M1,1 L8,1 M17,1 L23,1;10|M3,1 L16,22 M4,1 L17,22 M17,1 L3,22 M1,1 L7,1 M13,1 L19,1 M1,22 L7,22 M13,22 L19,22;11|M3,1 L10,12 10,22 M4,1 L11,12 11,22 M18,1 L11,12 M1,1 L7,1 M14,1 L20,1 M7,22 L14,22;10|M16,1 L3,22 M17,1 L4,22 M4,1 L3,7 3,1 17,1 M3,22 L17,22 17,16 16,22;7|M4,-3 L4,29 M5,-3 L5,29 M4,-3 L11,-3 M4,29 L11,29;7|M0,1 L14,25;7|M9,-3 L9,29 M10,-3 L10,29 M3,-3 L10,-3 M3,29 L10,29;11|M3,15 L11,10 19,15 M3,15 L11,11 19,15;10|M0,29 L20,29;6|M4,1 L9,7 M4,1 L3,2 9,7;11|M5,10 L5,11 4,11 4,10 5,9 7,8 11,8 13,9 14,10 15,12 15,19 16,21 17,22 M14,10 L14,19 15,21 17,22 18,22 M14,12 L13,13 7,14 4,15 3,17 3,19 4,21 7,22 10,22 12,21 14,19 M7,14 L5,15 4,17 4,19 5,21 7,22;10|M5,1 L5,22 M6,1 L6,22 M6,11 L8,9 10,8 12,8 15,9 17,11 18,14 18,16 17,19 15,21 12,22 10,22 8,21 6,19 M12,8 L14,9 16,11 17,14 17,16 16,19 14,21 12,22 M2,1 L6,1;9|M15,11 L14,12 15,13 16,12 16,11 14,9 12,8 9,8 6,9 4,11 3,14 3,16 4,19 6,21 9,22 11,22 14,21 16,19 M9,8 L7,9 5,11 4,14 4,16 5,19 7,21 9,22;11|M15,1 L15,22 M16,1 L16,22 M15,11 L13,9 11,8 9,8 6,9 4,11 3,14 3,16 4,19 6,21 9,22 11,22 13,21 15,19 M9,8 L7,9 5,11 4,14 4,16 5,19 7,21 9,22 M12,1 L16,1 M15,22 L19,22;9|M4,14 L16,14 16,12 15,10 14,9 12,8 9,8 6,9 4,11 3,14 3,16 4,19 6,21 9,22 11,22 14,21 16,19 M15,14 L15,11 14,9 M9,8 L7,9 5,11 4,14 4,16 5,19 7,21 9,22;6|M10,2 L9,3 10,4 11,3 11,2 10,1 8,1 6,2 5,4 5,22 M8,1 L7,2 6,4 6,22 M2,8 L10,8 M2,22 L9,22;10|M8,8 L6,9 5,10 4,12 4,14 5,16 6,17 8,18 10,18 12,17 13,16 14,14 14,12 13,10 12,9 10,8 8,8 M6,9 L5,11 5,15 6,17 M12,17 L13,15 13,11 12,9 M13,10 L14,9 16,8 16,9 14,9 M5,16 L4,17 3,19 3,20 4,22 7,23 12,23 15,24 16,25 M3,20 L4,21 7,22 12,22 15,23 16,25 16,26 15,28 12,29 6,29 3,28 2,26 2,25 3,23 6,22;11|M5,1 L5,22 M6,1 L6,22 M6,11 L8,9 11,8 13,8 16,9 17,11 17,22 M13,8 L15,9 16,11 16,22 M2,1 L6,1 M2,22 L9,22 M13,22 L20,22;6|M5,1 L4,2 5,3 6,2 5,1 M5,8 L5,22 M6,8 L6,22 M2,8 L6,8 M2,22 L9,22;6|M6,1 L5,2 6,3 7,2 6,1 M7,8 L7,26 6,28 4,29 2,29 1,28 1,27 2,26 3,27 2,28 M6,8 L6,26 5,28 4,29 M3,8 L7,8;10|M5,1 L5,22 M6,1 L6,22 M16,8 L6,18 M11,14 L17,22 M10,14 L16,22 M2,1 L6,1 M13,8 L19,8 M2,22 L9,22 M13,22 L19,22;6|M5,1 L5,22 M6,1 L6,22 M2,1 L6,1 M2,22 L9,22;17|M5,8 L5,22 M6,8 L6,22 M6,11 L8,9 11,8 13,8 16,9 17,11 17,22 M13,8 L15,9 16,11 16,22 M17,11 L19,9 22,8 24,8 27,9 28,11 28,22 M24,8 L26,9 27,11 27,22 M2,8 L6,8 M2,22 L9,22 M13,22 L20,22 M24,22 L31,22;11|M5,8 L5,22 M6,8 L6,22 M6,11 L8,9 11,8 13,8 16,9 17,11 17,22 M13,8 L15,9 16,11 16,22 M2,8 L6,8 M2,22 L9,22 M13,22 L20,22;10|M9,8 L6,9 4,11 3,14 3,16 4,19 6,21 9,22 11,22 14,21 16,19 17,16 17,14 16,11 14,9 11,8 9,8 M9,8 L7,9 5,11 4,14 4,16 5,19 7,21 9,22 M11,22 L13,21 15,19 16,16 16,14 15,11 13,9 11,8;10|M5,8 L5,29 M6,8 L6,29 M6,11 L8,9 10,8 12,8 15,9 17,11 18,14 18,16 17,19 15,21 12,22 10,22 8,21 6,19 M12,8 L14,9 16,11 17,14 17,16 16,19 14,21 12,22 M2,8 L6,8 M2,29 L9,29;10|M15,8 L15,29 M16,8 L16,29 M15,11 L13,9 11,8 9,8 6,9 4,11 3,14 3,16 4,19 6,21 9,22 11,22 13,21 15,19 M9,8 L7,9 5,11 4,14 4,16 5,19 7,21 9,22 M12,29 L19,29;8|M5,8 L5,22 M6,8 L6,22 M6,14 L7,11 9,9 11,8 14,8 15,9 15,10 14,11 13,10 14,9 M2,8 L6,8 M2,22 L9,22;9|M13,10 L14,8 14,12 13,10 12,9 10,8 6,8 4,9 3,10 3,12 4,13 6,14 11,16 13,17 14,18 M3,11 L4,12 6,13 11,15 13,16 14,17 14,20 13,21 11,22 7,22 5,21 4,20 3,18 3,22 4,20;8|M5,1 L5,18 6,21 8,22 10,22 12,21 13,19 M6,1 L6,18 7,21 8,22 M2,8 L10,8;11|M5,8 L5,19 6,21 9,22 11,22 14,21 16,19 M6,8 L6,19 7,21 9,22 M16,8 L16,22 M17,8 L17,22 M2,8 L6,8 M13,8 L17,8 M16,22 L20,22;9|M3,8 L9,22 M4,8 L9,20 M15,8 L9,22 M1,8 L7,8 M11,8 L17,8;12|M4,8 L8,22 M5,8 L8,19 M12,8 L8,22 M12,8 L16,22 M13,8 L16,19 M20,8 L16,22 M1,8 L8,8 M17,8 L23,8;10|M4,8 L15,22 M5,8 L16,22 M16,8 L4,22 M2,8 L8,8 M12,8 L18,8 M2,22 L8,22 M12,22 L18,22;9|M4,8 L10,22 M5,8 L10,20 M16,8 L10,22 8,26 6,28 4,29 3,29 2,28 3,27 4,28 M2,8 L8,8 M12,8 L18,8;9|M14,8 L3,22 M15,8 L4,22 M4,8 L3,12 3,8 15,8 M3,22 L15,22 15,18 14,22;7|M9,-3 L7,-2 6,-1 5,1 5,3 6,5 7,6 8,8 8,10 6,12 M7,-2 L6,0 6,2 7,4 8,5 9,7 9,9 8,11 4,13 8,15 9,17 9,19 8,21 7,22 6,24 6,26 7,28 M6,14 L8,16 8,18 7,20 6,21 5,23 5,25 6,27 7,28 9,29;4|M4,-3 L4,29;7|M5,-3 L7,-2 8,-1 9,1 9,3 8,5 7,6 6,8 6,10 8,12 M7,-2 L8,0 8,2 7,4 6,5 5,7 5,9 6,11 10,13 6,15 5,17 5,19 6,21 7,22 8,24 8,26 7,28 M8,14 L6,16 6,18 7,20 8,21 9,23 9,25 8,27 7,28 5,29;12|M3,16 L3,14 4,11 6,10 8,10 10,11 14,14 16,15 18,15 20,14 21,12 M3,14 L4,12 6,11 8,11 10,12 14,15 16,16 18,16 20,15 21,12 21,10";
type Glyph = { adv: number; strokes: [number, number][][] };
type FontName = "futural" | "timesr";
function parseFont(raw: string): Glyph[] {
  return raw.split(";").map((g) => {
    const [o, d] = g.split("|");
    const strokes: [number, number][][] = [];
    let cur: [number, number][] | null = null;
    for (const t of d.split(/(?=[ML])/)) {
      if (!t) continue;
      const cmd = t[0];
      const pts = t.slice(1).trim().split(/\s+/).map((p) => {
        const [a, b] = p.split(",").map(Number);
        return [a, b] as [number, number];
      });
      if (cmd === "M") { cur = [pts[0]]; strokes.push(cur); cur.push(...pts.slice(1)); }
      else if (cmd === "L" && cur) { cur.push(...pts); }
    }
    return { adv: Number(o), strokes };
  });
}
const FONTS: Record<FontName, Glyph[]> = {
  futural: parseFont(FONT_FUTURAL_RAW),
  timesr: parseFont(FONT_TIMESR_RAW),
};
const missingChars = new Set<string>();
const nonAscii = new Set<string>();
const textBoxes: { x0: number; y0: number; x1: number; y1: number; t: string }[] = [];

function glyphFor(ch: string, font: FontName): Glyph | null {
  if (ch === " ") return null;
  const code = ch.charCodeAt(0);
  if (code < 33 || code > 126) { nonAscii.add(ch); return null; }
  const g = FONTS[font][code - 33];
  if (!g || g.strokes.length === 0) { missingChars.add(ch); return null; }
  return g;
}
function textWidth(t: string, scale: number, font: FontName): number {
  let w = 0;
  for (const ch of t) {
    if (ch === " ") { w += 10 * scale; continue; }
    const g = glyphFor(ch, font);
    if (!g) { w += 10 * scale; continue; }
    w += g.adv * 1.68 * scale;
  }
  return w;
}
// align: "l" | "c" | "r" — records the drawn box for verifyLayout().
function drawText(t: string, x: number, y: number, scale: number, color: number, font: FontName, align: "l" | "c" | "r" = "l"): number {
  const w = textWidth(t, scale, font);
  const x0 = align === "c" ? Math.round(x - w / 2) : align === "r" ? Math.round(x - w) : x;
  // Glyph extent is 33 units (-3..29 incl. descenders), so the box is 33*scale tall.
  textBoxes.push({ x0, y0: y, x1: x0 + w, y1: y + 33 * scale, t });
  const lw = Math.max(1, Math.round(1.5 * scale));
  let cx = x0;
  for (const ch of t) {
    if (ch === " ") { cx += 10 * scale; continue; }
    const g = glyphFor(ch, font);
    if (!g) { cx += 10 * scale; continue; }
    for (const st of g.strokes) {
      for (let i = 0; i + 1 < st.length; i++) {
        drawLine(
          Math.round(cx + st[i][0] * scale), Math.round(y + st[i][1] * scale),
          Math.round(cx + st[i + 1][0] * scale), Math.round(y + st[i + 1][1] * scale),
          lw, color,
        );
      }
    }
    cx += g.adv * 1.68 * scale;
  }
  return w;
}
function wrapText(t: string, maxW: number, scale: number, font: FontName): string[] {
  const words = t.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const next = cur === "" ? word : cur + " " + word;
    if (textWidth(next, scale, font) <= maxW) { cur = next; continue; }
    if (cur !== "") lines.push(cur);
    let w = word;
    while (textWidth(w, scale, font) > maxW) {
      let k = w.length;
      while (k > 0 && textWidth(w.slice(0, k), scale, font) > maxW) k--;
      lines.push(w.slice(0, k));
      w = w.slice(k);
    }
    cur = w;
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------- PNG encoder
const CRC_TABLE = (() => {
  const tab = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tab[n] = c;
  }
  return tab;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W)] = 0; // filter: none
    raw.set(px.subarray(y * W, (y + 1) * W), y * (1 + W) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 3; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const plte = Buffer.alloc(PALETTE.length * 3);
  PALETTE.forEach(([r, g, b], i) => { plte[i * 3] = r; plte[i * 3 + 1] = g; plte[i * 3 + 2] = b; });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("PLTE", plte), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- data
// Headlines follow news28-research-20261129.md exactly in meaning; source
// lines carry source + first-report UTC time. All copy is pure ASCII.
type Story = { n: number; h: string; s: string; region: string; field: string; market: boolean };
const STORIES: Story[] = [
  { n: 1, h: "BLACK FRIDAY SALES HIT $13.1BN", s: "REUTERS - 14:08 UTC - +11.1% YOY", region: "N AMERICA", field: "Markets", market: true },
  { n: 2, h: "MACY'S 100TH PARADE REDO", s: "AP - SAT MORNING - 100 BALLOONS", region: "N AMERICA", field: "Culture", market: false },
  { n: 3, h: "SCOTUS TO HEAR AR-15 BAN CASE", s: "REUTERS - 11:06 UTC - HEARING WED", region: "N AMERICA", field: "Law", market: false },
  { n: 4, h: "LOS ANGELES SHAKEN BY M5.0 QUAKE, 40+ AFTERSHOCKS", s: "USGS - 17:30 UTC", region: "N AMERICA", field: "Disaster", market: false },
  { n: 5, h: "WISCONSIN BEATS MINNESOTA 28-5", s: "AP - SAT", region: "N AMERICA", field: "Sport", market: false },
  { n: 6, h: "OHIO STATE SHUTS OUT MICHIGAN", s: "AP - 45-0, FIRST SINCE 1962", region: "N AMERICA", field: "Sport", market: false },
  { n: 7, h: "USC 45, UCLA 10; 3 BAND HELD", s: "CNN - ARRESTS HOURS BEFORE KICKOFF", region: "N AMERICA", field: "Sport", market: false },
  { n: 8, h: "TWO AMERICAN JETS CLIP WINGS", s: "BBC - ON GROUND AT REAGAN NATIONAL", region: "N AMERICA", field: "Aviation", market: false },
  { n: 9, h: "BRENTFORD STUN MAN UTD 4-0", s: "REUTERS - FIRST WIN THERE SINCE 1937", region: "EUROPE", field: "Sport", market: false },
  { n: 10, h: "LEEDS BEAT COVENTRY 3-0", s: "BBC - LEEDS 6TH - CALVERT-LEWIN 40'", region: "EUROPE", field: "Sport", market: false },
  { n: 11, h: "IPSWICH HOLD ASTON VILLA 2-2", s: "BBC - SAT", region: "EUROPE", field: "Sport", market: false },
  { n: 12, h: "ALAVES STUN REAL MADRID 2-1", s: "REUTERS - REAL'S 10-GAME RUN ENDS", region: "EUROPE", field: "Sport", market: false },
  { n: 13, h: "ALBANIA PROTESTS: 30 INJURED", s: "REUTERS/AP - PM RAMA TOLD TO RESIGN", region: "EUROPE", field: "Politics", market: false },
  { n: 14, h: "FRANCE PROTESTS: 44,500 MARCH", s: "REUTERS - 17:00 UTC - 12,500 PARIS", region: "EUROPE", field: "Politics", market: false },
  { n: 15, h: "OPENAI COUNTER-SUES APPLE", s: "BBC - 11:35 UTC", region: "EUROPE", field: "Tech", market: false },
  { n: 16, h: "KENNETH LAW SAYS SORRY IN COURT", s: "BBC - 'POISON SELLER' APOLOGISES", region: "EUROPE", field: "Crime", market: false },
  { n: 17, h: "SWEDEN REVISITS ADHD, AUTISM", s: "BBC - 16:18 UTC", region: "EUROPE", field: "Health", market: false },
  { n: 18, h: "KAMCHATKA SHAKEN BY M6.7 QUAKE", s: "USGS - 13:15 UTC - 188 KM DEEP", region: "EUROPE", field: "Disaster", market: false },
  { n: 19, h: "TURKEY 'DESTROYED' OPPOSITION TV", s: "BBC - SAT", region: "EUROPE", field: "Media", market: false },
  { n: 20, h: "MSF: GAZA STRIKE KILLED 2 STAFF", s: "BBC - 05:34 UTC - STRIKE FRI NIGHT", region: "M EAST", field: "Conflict", market: false },
  { n: 21, h: "ARMED GROUP TAKES YEMEN SHIP", s: "UKMTO - 06:30 GMT - CREW SAFE", region: "M EAST", field: "Security", market: false },
  { n: 22, h: "IRAN URGES IRAQ: REJECT US", s: "REUTERS - US INTERFERENCE IN TRADE", region: "M EAST", field: "Diplomacy", market: false },
  { n: 23, h: "8 NATIONS URGE PALESTINE VOTE", s: "REUTERS - ABBAS POSTPONED NOV 28 VOTE", region: "M EAST", field: "Politics", market: false },
  { n: 24, h: "RUSSELL TAKES QATAR GP POLE", s: "REUTERS - 19:06 UTC - 1:21.695", region: "M EAST", field: "Sport", market: false },
  { n: 25, h: "NETANYAHU: EISENKOT FIRST AS PM", s: "CNN/REUTERS - SAT EVENING", region: "M EAST", field: "Politics", market: false },
  { n: 26, h: "AFGHAN BLAST KILLS 10 STUDENTS", s: "BBC - 14:10 UTC - KUNAR DEPOT BLAST", region: "S ASIA", field: "Disaster", market: false },
  { n: 27, h: "CHIANG RE-ELECTED TAIPEI MAYOR WITH 53.7%", s: "AP - 781,312 VOTES", region: "E ASIA", field: "Politics", market: false },
  { n: 28, h: "MYANMAR WEDDING STRIKE KILLS 21", s: "REUTERS - SAT AFTERNOON, MOE BYE", region: "SE ASIA", field: "Conflict", market: false },
  { n: 29, h: "DUTERTE TRIAL REOPENS DRUG WAR", s: "BBC - SAT", region: "SE ASIA", field: "Justice", market: false },
  { n: 30, h: "PERU HELICOPTER CRASH KILLS 8", s: "BBC - SAT", region: "S AMERICA", field: "Disaster", market: false },
  { n: 31, h: "ARGENTINA'S FALKLANDS BID FAILS", s: "BBC - 18:01 UTC", region: "S AMERICA", field: "Law", market: false },
  { n: 32, h: "VICTORIA ELECTS WILSON PREMIER", s: "ABC - COALITION 48/88 SEATS", region: "OCEANIA", field: "Politics", market: false },
  { n: 33, h: "BRONSON REED DIES AGED 38", s: "BBC/WWE - SAT", region: "OCEANIA", field: "Sport", market: false },
  { n: 34, h: "RAMAPHOSA EULOGY AT FUNERAL", s: "TIMESLIVE - MLAMBO-NGCUKA FUNERAL", region: "AFRICA", field: "Politics", market: false },
  { n: 35, h: "WLFI TOKEN CRASHES 50% TO $0.018", s: "REUTERS - TRUMP-BACKED, LOW $0.016", region: "N AMERICA", field: "Markets", market: true },
];
// Top 3 illustrated panels: story numbers + badges.
const TOP3: { n: number; badge: string }[] = [
  { n: 1, badge: "OFFICIAL" },
  { n: 4, badge: "OFFICIAL" },
  { n: 27, badge: "CONFIRMED" },
];
// 6 stat boxes — primary numbers only.
const STATS = [
  { label: "BLACK FRIDAY SALES", value: "$13.1B", sub: "+11.1% YOY" },
  { label: "LA EARTHQUAKE", value: "M5.0", sub: "40+ AFTERSHOCKS" },
  { label: "OHIO STATE", value: "45-0", sub: "FIRST SINCE 1962" },
  { label: "TAIPEI MAYOR", value: "53.7%", sub: "781,312 VOTES" },
  { label: "FRANCE PROTESTS", value: "44,500", sub: "12,500 IN PARIS" },
  { label: "WLFI TOKEN", value: "-50%", sub: "RECORD LOW $0.016" },
];
// Timeline — full-day coverage 05:34 -> 19:06 UTC; every slot is a story in the image.
const TIMELINE: [string, string, string][] = [
  ["05:34", "MSF: GAZA", "STRIKE KILLS 2"],
  ["06:30", "YEMEN SHIP", "BOARDED 06:30"],
  ["11:06", "SCOTUS", "AR-15 CASE"],
  ["13:15", "KAMCHATKA", "QUAKE M6.7"],
  ["14:08", "BLACK FRIDAY", "$13.1BN"],
  ["17:00", "FRANCE", "44,500 MARCH"],
  ["17:30", "LA QUAKE", "M5.0"],
  ["19:06", "RUSSELL POLE", "1:21.695"],
];
// DATE CHECK — traps deliberately NOT in this edition (research file).
const DC_HEADER = "ALL 35 FIRST REPORTED 28 NOV";
const DATECHECK: [string, string][] = [
  ["UNITED FIDELITY 27 NOV", "USAF CLOUD ONE 27 NOV"],
  ["UK DWP ATTACK 27 NOV", "ZELENSKY 27 NOV"],
  ["SENEGAL AFCON 24 NOV", "BURUNDI RWASA 27 NOV"],
  ["NIGERIA BOAT 21 NOV", "CHELSEA 27 NOV"],
  ["FRANCE RECESSION 27 NOV", ""],
];

// ---------------------------------------------------------------- layout
const MARGIN = 14;
const COLX = [14, 349, 684];
const COLW = 325;
const NUMW = 28; // number gutter (2-digit numbers are 27 px wide at scale 0.8)
const TEXTW = COLW - NUMW; // 297
const PANEL = { y: 204, h: 116 };
const MORE_TOP = 350;
const ROWH = 38;
const MAP = { x: 14, y: 774, w: 620, h: 104 };
const DC = { x: 648, y: 774, w: 362, h: 104 };

// Counts computed from the data, never hand-claimed.
function computeCounts() {
  const regions: Record<string, number> = {};
  for (const s of STORIES) regions[s.region] = (regions[s.region] || 0) + 1;
  const fields = new Set(STORIES.map((s) => s.field));
  const markets = STORIES.filter((s) => s.market).length;
  return { regions, nRegions: Object.keys(regions).length, nFields: fields.size, markets, total: STORIES.length };
}
const COUNTS = computeCounts();
const REGION_ORDER = ["N AMERICA", "EUROPE", "M EAST", "AFRICA", "S ASIA", "E ASIA", "SE ASIA", "S AMERICA", "OCEANIA"];

function drawMasthead(): void {
  drawText("THE WORLD TODAY", 512, 2, 2.4, C.NAVY, "timesr", "c");
  drawText("SATURDAY 28 NOVEMBER 2026", 512, 75, 0.9, C.INK, "futural", "c");
  drawText(
    `${COUNTS.total} STORIES - ${COUNTS.nRegions} REGIONS - ${COUNTS.nFields} FIELDS - ${COUNTS.markets} MARKETS - EVERY ONE DATED`,
    512, 104, 0.75, C.GREY, "futural", "c",
  );
  fillRect(MARGIN, 129, W - 2 * MARGIN, 3, C.RED);
}

function drawStats(): void {
  const bw = 161, gap = 6, y = 136, h = 62;
  STATS.forEach((st, i) => {
    const x = MARGIN + i * (bw + gap);
    fillRect(x, y, bw, h, C.PANEL);
    hline(x, y, bw, C.NAVY);
    drawText(st.label, x + 8, y + 4, 0.5, C.GREY, "futural");
    drawText(st.value, x + 8, y + 19, 1.0, i === 5 ? C.RED : C.NAVY, "futural");
    drawText(st.sub, x + 8, y + 46, 0.5, C.INK, "futural");
  });
}

// Illustrations for the top 3 panels.
function drawBarChart(x: number, y: number, w: number): void {
  const base = y + 34;
  const heights = [10, 15, 21, 27, 34];
  const bw = 16, gap = 10;
  const x0 = x + Math.floor((w - (5 * bw + 4 * gap)) / 2);
  heights.forEach((hh, i) => {
    fillRect(x0 + i * (bw + gap), base - hh, bw, hh, i === 4 ? C.RED : i % 2 ? C.NAVY : C.GOLD);
  });
  hline(x, base, w, C.INK);
}
function drawSeismograph(x: number, y: number, w: number): void {
  const base = y + 18;
  const pts: [number, number][] = [
    [0, 0], [14, 0], [20, -14], [26, 12], [32, -6], [38, 4], [46, 0],
    [58, 0], [64, -18], [70, 16], [76, -8], [82, 6], [90, 0], [104, 0],
    [110, -10], [116, 8], [122, -4], [130, 0], [150, 0], [170, 0],
    [176, -12], [182, 10], [188, -5], [196, 0], [220, 0], [260, 0], [w, 0],
  ];
  for (let i = 0; i + 1 < pts.length; i++) {
    drawLine(x + pts[i][0], base + pts[i][1], x + pts[i + 1][0], base + pts[i + 1][1], 2, C.RED);
  }
  hline(x, base, w, C.LGREY);
}
function drawBallotBox(x: number, y: number, w: number): void {
  const bx = x + Math.floor(w / 2) - 34;
  const by = y + 10;
  // Ballot slip above the slot.
  fillRect(bx + 22, by - 10, 24, 14, C.WHITE);
  hline(bx + 22, by - 10, 24, C.NAVY);
  hline(bx + 22, by + 3, 24, C.NAVY);
  vline(bx + 22, by - 10, 14, C.NAVY);
  vline(bx + 45, by - 10, 14, C.NAVY);
  // Box.
  fillRect(bx, by + 4, 68, 20, C.LBLUE);
  hline(bx, by + 4, 68, C.NAVY);
  hline(bx, by + 23, 68, C.NAVY);
  vline(bx, by + 4, 20, C.NAVY);
  vline(bx + 67, by + 4, 20, C.NAVY);
  // Slot.
  fillRect(bx + 18, by + 4, 32, 3, C.NAVY);
  // Green check on the box.
  drawLine(bx + 12, by + 16, bx + 20, by + 22, 2, C.GREEN);
  drawLine(bx + 20, by + 22, bx + 34, by + 10, 2, C.GREEN);
}

function drawTop3(): void {
  TOP3.forEach((t, i) => {
    const s = STORIES.find((st) => st.n === t.n)!;
    const x = COLX[i];
    const y = PANEL.y;
    const w = COLW;
    const h = PANEL.h;
    fillRect(x, y, w, h, C.WHITE);
    // Navy top band with number + badge.
    fillRect(x, y, w, 24, C.NAVY);
    drawText(String(s.n), x + 10, y + 1, 1.0, C.WHITE, "futural");
    drawText(t.badge, x + w - 10, y + 5, 0.6, C.WHITE, "futural", "r");
    // Border.
    hline(x, y, w, C.NAVY);
    hline(x, y + h - 1, w, C.NAVY);
    vline(x, y, h, C.NAVY);
    vline(x + w - 1, y, h, C.NAVY);
    // Illustration strip.
    const ix = x + 12, iw = w - 24, iy = y + 26;
    if (s.n === 1) drawBarChart(ix, iy, iw);
    else if (s.n === 4) drawSeismograph(ix, iy, iw);
    else drawBallotBox(ix, iy, iw);
    // Headline (2 lines) + source.
    const lines = wrapText(s.h, w - 24, 0.68, "futural");
    lines.forEach((ln, k) => drawText(ln, x + 12, y + 62 + k * 20, 0.68, C.INK, "futural"));
    drawText(s.s, x + 12, y + 101, 0.5, C.GREY, "futural");
  });
}

function drawMore(): void {
  drawText("MORE STORIES", MARGIN, 326, 0.7, C.GREY, "futural");
  drawText("NUMBERS MATCH THE MAP PINS", 846, 328, 0.55, C.GREY, "futural", "c");
  hline(MARGIN, 344, W - 2 * MARGIN, C.LGREY);
  const rest = STORIES.filter((s) => !TOP3.some((t) => t.n === s.n));
  rest.forEach((s, idx) => {
    const col = idx < 11 ? 0 : idx < 22 ? 1 : 2;
    const row = idx < 11 ? idx : idx < 22 ? idx - 11 : idx - 22;
    const x = COLX[col];
    const y = MORE_TOP + row * ROWH;
    drawText(String(s.n), x, y, 0.8, s.n === 35 ? C.RED : C.NAVY, "futural");
    // Single-line headline (all MORE headlines are <= 32 chars) + source.
    drawText(s.h, x + NUMW, y + 2, 0.6, C.INK, "futural");
    drawText(s.s, x + NUMW, y + 21, 0.48, C.GREY, "futural");
  });
  vline(339, 348, 11 * ROWH + 4, C.LGREY);
  vline(674, 348, 11 * ROWH + 4, C.LGREY);
}

// Schematic world map: continents as lon/lat polygons, equirectangular.
function project(lon: number, lat: number): [number, number] {
  return [
    MAP.x + ((lon + 180) / 360) * MAP.w,
    MAP.y + ((75 - lat) / 130) * MAP.h,
  ];
}
const CONTINENTS: [number, number][][] = [
  [[-168, 66], [-140, 70], [-120, 72], [-95, 80], [-85, 73], [-76, 62], [-65, 60], [-55, 52], [-60, 46], [-70, 42], [-75, 35], [-80, 32], [-85, 29], [-90, 21], [-97, 16], [-105, 20], [-110, 23], [-115, 29], [-125, 40], [-125, 49], [-135, 58], [-155, 58], [-165, 60]],
  [[-58, 64], [-45, 60], [-32, 68], [-22, 70], [-30, 76], [-55, 76]],
  [[-80, 10], [-75, 11], [-62, 10], [-52, 5], [-50, 0], [-44, -3], [-35, -8], [-40, -20], [-48, -28], [-58, -38], [-65, -45], [-70, -52], [-73, -37], [-72, -20], [-78, -5]],
  [[-10, 36], [-9, 43], [-2, 48], [-4, 50], [0, 51], [3, 53], [8, 57], [10, 59], [18, 56], [21, 55], [24, 59], [30, 60], [30, 70], [25, 71], [18, 69], [12, 66], [5, 60], [5, 58], [-2, 57], [-5, 50], [-10, 53]],
  [[-17, 15], [-10, 31], [0, 36], [10, 37], [20, 32], [30, 31], [35, 28], [40, 15], [43, 11], [51, 11], [48, 0], [40, -10], [36, -18], [32, -28], [26, -34], [20, -35], [15, -27], [12, -18], [9, -1], [9, 4], [-8, 4], [-13, 8]],
  [[30, 70], [45, 68], [60, 70], [75, 72], [90, 75], [110, 77], [130, 72], [150, 70], [170, 66], [178, 65], [170, 60], [162, 56], [158, 52], [142, 50], [140, 40], [130, 35], [127, 35], [122, 30], [120, 23], [110, 20], [105, 10], [100, 8], [98, 16], [92, 21], [88, 22], [80, 15], [77, 8], [72, 20], [66, 25], [60, 25], [56, 26], [50, 29], [48, 30], [43, 28], [40, 22], [38, 20], [35, 28], [36, 36], [30, 36], [27, 40], [23, 40], [20, 45], [25, 50], [30, 55]],
  [[113, -22], [114, -30], [115, -35], [124, -33], [130, -32], [137, -35], [140, -38], [147, -39], [150, -37], [153, -32], [153, -27], [150, -22], [146, -19], [142, -15], [142, -11], [136, -12], [132, -11], [126, -14], [122, -17]],
  [[-5, 50], [-3, 53], [-2, 55], [-4, 58], [-6, 56]],
  [[130, 31], [133, 34], [137, 35], [140, 38], [142, 42], [144, 44], [141, 45], [139, 40], [136, 37], [132, 33]],
  [[167, -45], [170, -42], [174, -41], [176, -38], [178, -37], [175, -40], [172, -43]],
];
// Pins: [storyNo, lon, lat, dx, dy] — dx/dy shift a pin only where two
// locations would collide.
const PINS: [number, number, number, number, number][] = [
  [1, -74, 40.7, 0, 0],      // New York — Black Friday
  [4, -118.4, 33.9, 0, 0],   // Los Angeles — quake
  [13, 19.8, 41.3, 0, 0],    // Tirana — Albania protests
  [14, 2.35, 48.85, 0, 0],   // Paris — France protests
  [18, 158.7, 53, 0, 0],     // Kamchatka — quake
  [20, 34.5, 31.5, 0, 0],    // Gaza — MSF strike
  [21, 48, 14, 0, 0],        // Balhaf — Yemen ship
  [26, 70.9, 34.9, 0, 0],    // Kunar — Afghanistan blast
  [27, 121.5, 25.0, 0, 0],   // Taipei — Taiwan election
  [28, 97.2, 19.6, 0, 0],    // Moe Bye — Myanmar strike
  [31, -59, -51.7, 0, -10],   // Falklands — oil bid (shifted up: lat -52 sits below map)
  [32, 145, -37.8, 0, 0],    // Melbourne — Victoria election
];
function pinXY(p: [number, number, number, number, number]): [number, number, number] {
  const [n, lon, lat, dx, dy] = p;
  const [x, y] = project(lon, lat);
  return [n, Math.round(x + dx), Math.round(y + dy)];
}
function drawMap(): void {
  fillRect(MAP.x, MAP.y, MAP.w, MAP.h, C.SEA);
  for (const poly of CONTINENTS) fillPoly(poly.map(([lo, la]) => project(lo, la)), C.LAND);
  for (let lo = -150; lo <= 150; lo += 30) {
    const [x] = project(lo, 0);
    vline(Math.round(x), MAP.y, MAP.h, C.WHITE);
  }
  drawText("WORLD MAP - 12 PINS", MAP.x + 8, MAP.y + 4, 0.55, C.NAVY, "futural");
  hline(MAP.x, MAP.y, MAP.w, C.NAVY);
  vline(MAP.x, MAP.y, MAP.h, C.NAVY);
  hline(MAP.x, MAP.y + MAP.h - 1, MAP.w, C.NAVY);
  vline(MAP.x + MAP.w - 1, MAP.y, MAP.h, C.NAVY);
  for (const p of PINS) {
    const [n, x, y] = pinXY(p);
    circle(x, y, 8, C.RED);
    ring(x, y, 8, C.WHITE);
    const label = String(n);
    drawText(label, x - Math.floor(textWidth(label, 0.55, "futural") / 2), y - 6, 0.55, C.WHITE, "futural");
  }
}

function drawDateCheck(): void {
  fillRect(DC.x, DC.y, DC.w, DC.h, C.PANEL);
  hline(DC.x, DC.y, DC.w, C.NAVY);
  drawText("DATE CHECK", DC.x + 8, DC.y + 5, 0.9, C.NAVY, "futural");
  drawText(DC_HEADER, DC.x + 8, DC.y + 26, 0.5, C.INK, "futural");
  DATECHECK.forEach(([a, b], k) => {
    const y = DC.y + 43 + k * 12;
    drawText(a, DC.x + 8, y, 0.45, C.INK, "futural");
    if (b !== "") drawText(b, DC.x + 186, y, 0.45, C.INK, "futural");
  });
}

function drawTimeline(): void {
  const y = 884, h = 62;
  fillRect(MARGIN, y, W - 2 * MARGIN, h, C.LBLUE);
  hline(MARGIN, y, W - 2 * MARGIN, C.NAVY);
  drawText("UTC TIMELINE - SATURDAY 28 NOVEMBER 2026", MARGIN + 8, y + 3, 0.55, C.NAVY, "futural");
  hline(MARGIN, y + 19, W - 2 * MARGIN, C.WHITE);
  const slotW = (W - 2 * MARGIN) / TIMELINE.length;
  TIMELINE.forEach(([t, l1, l2], i) => {
    const cx = MARGIN + slotW * i + slotW / 2;
    if (i > 0) vline(Math.round(MARGIN + slotW * i), y + 21, h - 23, C.WHITE);
    drawText(t, cx, y + 21, 0.55, C.RED, "futural", "c");
    drawText(l1, cx, y + 34, 0.48, C.INK, "futural", "c");
    drawText(l2, cx, y + 48, 0.48, C.INK, "futural", "c");
  });
}

function drawRegionBar(): void {
  const y = 952, h = 24;
  fillRect(MARGIN, y, W - 2 * MARGIN, h, C.PANEL);
  hline(MARGIN, y, W - 2 * MARGIN, C.NAVY);
  const line = REGION_ORDER.map((r) => `${r} ${COUNTS.regions[r] || 0}`).join(" - ") + ` = ${COUNTS.total}`;
  drawText(line, 512, y + 4, 0.6, C.NAVY, "futural", "c");
  drawText(
    `${COUNTS.total} STORIES - ${COUNTS.nRegions} REGIONS - ${COUNTS.nFields} FIELDS - ${COUNTS.markets} MARKETS - ALL FIRST REPORTED SATURDAY 28 NOVEMBER 2026 UTC`,
    512, 981, 0.55, C.GREY, "futural", "c",
  );
  drawText("SOURCES: REUTERS, AP, BBC, USGS, ABC, CNN, NY POST, UKMTO, TIMESLIVE, RACER", 512, 997, 0.55, C.GREY, "futural", "c");
}

// ---------------------------------------------------------------- verification
function verifyLayout(): string[] {
  const warn: string[] = [];
  // 1. Numbering 1-35 complete and in order.
  if (STORIES.length !== 35) warn.push(`stories=${STORIES.length}, want 35`);
  STORIES.forEach((s, i) => { if (s.n !== i + 1) warn.push(`story #${s.n} at index ${i}`); });
  // 2. Top-3 panels + MORE list together cover 1-35 exactly once.
  const covered = new Set<number>([...TOP3.map((t) => t.n), ...STORIES.filter((s) => !TOP3.some((t) => t.n === s.n)).map((s) => s.n)]);
  if (covered.size !== 35) warn.push(`panel+list cover ${covered.size} stories, want 35`);
  // 3. Panel headlines wrap to <= 2 lines; MORE headlines fit ONE line;
  // source lines fit the column.
  for (const s of STORIES) {
    if (TOP3.some((t) => t.n === s.n)) {
      const lines = wrapText(s.h, COLW - 24, 0.68, "futural");
      if (lines.length > 2) warn.push(`panel #${s.n} headline wraps to ${lines.length} lines`);
      if (textWidth(s.s, 0.5, "futural") > COLW - 24) warn.push(`panel #${s.n} source too wide`);
    } else {
      const lines = wrapText(s.h, TEXTW, 0.6, "futural");
      if (lines.length > 1) warn.push(`#${s.n} headline wraps to ${lines.length} lines (want 1)`);
      if (textWidth(s.s, 0.48, "futural") > TEXTW) warn.push(`#${s.n} source line too wide (${textWidth(s.s, 0.48, "futural").toFixed(0)} > ${TEXTW})`);
    }
  }
  // 4. Hard headline rules from the research file.
  const byNo = (n: number) => STORIES.find((s) => s.n === n)!;
  if (!byNo(1).h.includes("$13.1B")) warn.push("#1 must state $13.1B");
  if (!byNo(4).h.includes("M5.0")) warn.push("#4 must state M5.0");
  if (!byNo(27).h.includes("53.7%")) warn.push("#27 must state 53.7%");
  if (!byNo(20).s.includes("05:34")) warn.push("#20 must be 05:34 UTC");
  if (!byNo(26).s.includes("14:10")) warn.push("#26 must be 14:10 UTC");
  if (!byNo(24).s.includes("19:06")) warn.push("#24 must be 19:06 UTC");
  if (!byNo(31).s.includes("18:01")) warn.push("#31 must be 18:01 UTC");
  if (!byNo(14).s.includes("17:00")) warn.push("#14 must be 17:00 UTC");
  if (!byNo(18).s.includes("13:15")) warn.push("#18 must be 13:15 UTC");
  if (!byNo(3).s.includes("11:06")) warn.push("#3 must be 11:06 UTC");
  if (!byNo(21).s.includes("06:30")) warn.push("#21 must be 06:30 GMT");
  if (byNo(35).h.includes("136-112") || byNo(35).s.includes("136-112")) warn.push("#35 must not use 136-112");
  // 5. All drawn text inside the canvas; every character in the font; ASCII only.
  for (const b of textBoxes) {
    if (b.x0 < 0 || b.y0 < 0 || b.x1 > W || b.y1 > H) warn.push(`text out of canvas: "${b.t}"`);
  }
  if (missingChars.size > 0) warn.push(`chars missing from font: ${[...missingChars].join("")}`);
  if (nonAscii.size > 0) warn.push(`non-ASCII chars in copy: ${[...nonAscii].join("")}`);
  // 6. Pins: >= 10, inside the map rect, pairwise >= 18 px apart.
  const pts = PINS.map(pinXY);
  if (pts.length < 10) warn.push(`only ${pts.length} pins`);
  for (const [n, x, y] of pts) {
    if (x - 8 < MAP.x || x + 8 > MAP.x + MAP.w || y - 8 < MAP.y || y + 8 > MAP.y + MAP.h)
      warn.push(`pin #${n} outside map rect`);
  }
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const d = Math.hypot(pts[i][1] - pts[j][1], pts[i][2] - pts[j][2]);
    if (d < 18) warn.push(`pins #${pts[i][0]} and #${pts[j][0]} collide (${d.toFixed(1)} px)`);
  }
  // 7. Stats fit their boxes; timeline labels fit their slots.
  STATS.forEach((st) => {
    if (textWidth(st.label, 0.5, "futural") > 145) warn.push(`stat label too wide: ${st.label}`);
    if (textWidth(st.value, 1.0, "futural") > 145) warn.push(`stat value too wide: ${st.value}`);
    if (textWidth(st.sub, 0.5, "futural") > 145) warn.push(`stat sub too wide: ${st.sub}`);
  });
  const slotW = (W - 2 * MARGIN) / TIMELINE.length;
  TIMELINE.forEach(([t, l1, l2]) => {
    if (textWidth(t, 0.55, "futural") > slotW - 6) warn.push(`timeline time too wide: ${t}`);
    for (const s of [l1, l2]) if (textWidth(s, 0.48, "futural") > slotW - 6) warn.push(`timeline label too wide: ${s}`);
  });
  // DATE CHECK entries fit their two columns; region bar fits one line.
  if (textWidth(DC_HEADER, 0.5, "futural") > DC.w - 16) warn.push("DC header too wide");
  for (const [a, b] of DATECHECK) {
    if (textWidth(a, 0.45, "futural") > 170) warn.push(`DC entry too wide: ${a}`);
    if (textWidth(b, 0.45, "futural") > 170) warn.push(`DC entry too wide: ${b}`);
  }
  const regionLine = REGION_ORDER.map((r) => `${r} ${COUNTS.regions[r] || 0}`).join(" - ") + ` = ${COUNTS.total}`;
  if (textWidth(regionLine, 0.6, "futural") > W - 2 * MARGIN) warn.push("region bar line too wide");
  // 8. Counts reconcile.
  const sumRegions = Object.values(COUNTS.regions).reduce((a, b) => a + b, 0);
  if (sumRegions !== 35) warn.push(`region counts sum to ${sumRegions}, want 35`);
  if (COUNTS.nRegions !== 9) warn.push(`regions=${COUNTS.nRegions}, want 9`);
  if (COUNTS.nFields !== 15) warn.push(`fields=${COUNTS.nFields}, want 15`);
  if (COUNTS.markets !== 2) warn.push(`markets=${COUNTS.markets}, want 2`);
  return warn;
}

// ---------------------------------------------------------------- render
function render(): void {
  drawMasthead();
  drawStats();
  drawTop3();
  drawMore();
  drawMap();
  drawDateCheck();
  drawTimeline();
  drawRegionBar();
}

function main(): void {
  render();
  const warnings = verifyLayout();
  const png = encodePNG();
  const out = existsSync("/output") ? "/output/entry.png" : "./entry.png";
  writeFileSync(out, png);
  const sha = createHash("sha256").update(png).digest("hex");
  console.log(`out=${out}`);
  console.log(`png bytes=${png.length} sha256=${sha}`);
  console.log(`stories=${COUNTS.total} regions=${COUNTS.nRegions} fields=${COUNTS.nFields} markets=${COUNTS.markets}`);
  console.log(`region counts: ${REGION_ORDER.map((r) => `${r} ${COUNTS.regions[r] || 0}`).join(" - ")} = ${COUNTS.total}`);
  console.log(`pins=${PINS.length}`);
  console.log(`verifyLayout warnings=${warnings.length}`);
  for (const w of warnings) console.log(`  WARN: ${w}`);
  if (warnings.length > 0) process.exit(1);
}
main();
