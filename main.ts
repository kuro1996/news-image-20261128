// THE WORLD TODAY — Saturday 28 November 2026.
// A one-day news front page drawn from nothing but numbers: a small software
// rasteriser, a hand-built 5-by-7 bitmap face, and a tiny PNG writer, all in
// this one file. Node 22, standard library only, no network, no files read.
// The picture is deterministic: two runs write byte-identical PNGs.
// Run it with an output folder in MAKEFUN_OUTPUT_DIR; it writes entry.png there.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;

type RGB = [number, number, number];

const INK: RGB = [20, 24, 32];
const NAVY: RGB = [24, 58, 107];
const RED: RGB = [192, 39, 43];
const GREY: RGB = [105, 105, 105];
const PANEL: RGB = [243, 245, 247];
const SEA: RGB = [216, 229, 239];
const LAND: RGB = [156, 180, 198];
const GOLD: RGB = [178, 142, 26];

// A blank white sheet of RGB pixels with a few drawing helpers.
class Sheet {
  px: Uint8Array;
  constructor() {
    this.px = new Uint8Array(W * H * 3);
    this.px.fill(255);
  }
  dot(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    this.px[i] = c[0];
    this.px[i + 1] = c[1];
    this.px[i + 2] = c[2];
  }
  box(x: number, y: number, w: number, h: number, c: RGB): void {
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const x1 = Math.min(W, x + w);
    const y1 = Math.min(H, y + h);
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) {
        const i = (yy * W + xx) * 3;
        this.px[i] = c[0];
        this.px[i + 1] = c[1];
        this.px[i + 2] = c[2];
      }
    }
  }
  frame(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
    this.box(x, y, w, t, c);
    this.box(x, y + h - t, w, t, c);
    this.box(x, y, t, h, c);
    this.box(x + w - t, y, t, h, c);
  }
  // Bresenham line, t pixels thick.
  line(x0: number, y0: number, x1: number, y1: number, c: RGB, t = 1): void {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.box(x - Math.floor(t / 2), y - Math.floor(t / 2), t, t, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }
  disc(cx: number, cy: number, r: number, c: RGB): void {
    for (let y = -r; y <= r; y++) {
      const span = Math.floor(Math.sqrt(r * r - y * y));
      this.box(cx - span, cy + y, span * 2 + 1, 1, c);
    }
  }
  ring(cx: number, cy: number, r: number, c: RGB, t = 2): void {
    for (let a = 0; a < 360; a += 2) {
      const rad = (a * Math.PI) / 180;
      this.box(Math.round(cx + Math.cos(rad) * r), Math.round(cy + Math.sin(rad) * r), t, t, c);
    }
  }
  // Scanline fill for a simple polygon given as [x, y] pairs.
  poly(pts: Array<[number, number]>, c: RGB): void {
    let minY = H;
    let maxY = 0;
    for (const [, y] of pts) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    for (let y = Math.max(0, minY); y <= Math.min(H - 1, maxY); y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i]!;
        const [x1, y1] = pts[(i + 1) % pts.length]!;
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
          xs.push(Math.round(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0)));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        this.box(xs[k]!, y, xs[k + 1]! - xs[k]!, 1, c);
      }
    }
  }
}

// ---- PNG writing (plain chunks, CRC built here at runtime) ----

function buildCrcTable(): Uint32Array {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let v = n;
    for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
    t[n] = v >>> 0;
  }
  return t;
}
const CRC_TABLE = buildCrcTable();

function crc32(buf: Uint8Array): number {
  let v = 0xffffffff;
  for (let i = 0; i < buf.length; i++) v = CRC_TABLE[(v ^ buf[i]!) & 0xff]! ^ (v >>> 8);
  return (v ^ 0xffffffff) >>> 0;
}

function pngChunk(tag: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = tag.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function encodePng(sh: Sheet): Uint8Array {
  const raw = new Uint8Array(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(sh.px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W);
  dv.setUint32(4, H);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw, { level: 9 })),
    pngChunk("IEND", new Uint8Array(0)),
  ];
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

// ---- A small 5-by-7 bitmap face, drawn by hand here ----
// Each letter is seven rows of five dots; "1" paints, "0" stays blank.

const GLYPHS: Record<string, string[]> = {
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
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00000", "01100"],
  ",": ["00000", "00000", "00000", "00000", "00000", "01100", "01000"],
  ":": ["00000", "01100", "00000", "00000", "00000", "01100", "00000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
};

// Width of a string at a given scale, in pixels.
function textWidth(t: string, s: number): number {
  if (t.length === 0) return 0;
  return t.length * 6 * s - s;
}

// Paint a string; align "l" starts at x, "c" centres on x, "r" ends at x.
function drawText(sh: Sheet, t: string, x: number, y: number, s: number, c: RGB, align: "l" | "c" | "r" = "l"): void {
  const w = textWidth(t, s);
  let cx = align === "c" ? x - Math.floor(w / 2) : align === "r" ? x - w : x;
  for (const ch of t) {
    const g = GLYPHS[ch];
    if (g) {
      for (let r = 0; r < 7; r++) {
        const row = g[r]!;
        for (let col = 0; col < 5; col++) {
          if (row[col] === "1") sh.box(cx + col * s, y + r * s, s, s, c);
        }
      }
    }
    cx += 6 * s;
  }
}

// Break a string into lines that fit maxW pixels at scale s.
function wrap(t: string, maxW: number, s: number): string[] {
  const words = t.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const wd of words) {
    const next = cur ? cur + " " + wd : wd;
    if (textWidth(next, s) <= maxW || cur === "") cur = next;
    else {
      lines.push(cur);
      cur = wd;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---- The day's stories: all first reported Saturday 28 November 2026 ----

type Story = { n: number; head: string; sub: string };

// The three lead panels carry 1, 4 and 27; the rest run in the story columns.
const PANELS: Array<{ n: number; tag: string; head: string; sub: string; art: string }> = [
  { n: 1, tag: "OFFICIAL", head: "BLACK FRIDAY SALES HIT $13.1BN", sub: "REUTERS - 14:08 UTC - +11.1% YOY", art: "bars" },
  { n: 4, tag: "OFFICIAL", head: "LOS ANGELES SHAKEN BY M5.0 QUAKE, 40+ AFTERSHOCKS", sub: "USGS - 17:30 UTC", art: "quake" },
  { n: 27, tag: "CONFIRMED", head: "CHIANG RE-ELECTED TAIPEI MAYOR WITH 53.7%", sub: "AP - 781,312 VOTES", art: "ballot" },
];

const STATS: Array<{ label: string; big: string; sub: string }> = [
  { label: "BLACK FRIDAY", big: "$13.1B", sub: "+11.1% YOY" },
  { label: "LA QUAKE", big: "M5.0", sub: "40+ AFTERSHOCKS" },
  { label: "OHIO STATE", big: "45-0", sub: "FIRST SINCE 1962" },
  { label: "TAIPEI MAYOR", big: "53.7%", sub: "781,312 VOTES" },
  { label: "FRANCE MARCH", big: "44,500", sub: "12,500 IN PARIS" },
  { label: "WLFI TOKEN", big: "-50%", sub: "RECORD LOW $0.016" },
];

const MORE: Story[] = [
  { n: 2, head: "MACY'S 100TH PARADE REDO", sub: "AP - SAT MORNING - 100 BALLOONS" },
  { n: 3, head: "SCOTUS TO HEAR AR-15 BAN", sub: "REUTERS - 11:06 UTC - HEARING WED" },
  { n: 5, head: "WISCONSIN BEAT MINN 28-5", sub: "AP - SAT" },
  { n: 6, head: "OHIO ST SHUTS MICHIGAN", sub: "AP - 45-0, FIRST SINCE 1962" },
  { n: 7, head: "USC 45, UCLA 10; 3 HELD", sub: "CNN - ARRESTS BEFORE KICKOFF" },
  { n: 8, head: "TWO US JETS CLIP WINGS", sub: "BBC - ON GROUND AT REAGAN NATL" },
  { n: 9, head: "BRENTFORD STUN UTD 4-0", sub: "REUTERS - FIRST WIN SINCE 1937" },
  { n: 10, head: "LEEDS BEAT COVENTRY 3-0", sub: "BBC - LEEDS 6TH - CALVERT-LEWIN 40" },
  { n: 11, head: "IPSWICH HOLD VILLA 2-2", sub: "BBC - SAT" },
  { n: 12, head: "ALAVES STUN REAL MADRID", sub: "REUTERS - REAL'S 10-GAME RUN ENDS" },
  { n: 13, head: "ALBANIA PROTEST: 30 HURT", sub: "REUTERS/AP - PM RAMA TOLD TO RESIGN" },
  { n: 14, head: "FRANCE PROTESTS: 44,500", sub: "REUTERS - 17:00 UTC - 12,500 PARIS" },
  { n: 15, head: "OPENAI COUNTERSUES APPLE", sub: "BBC - 11:35 UTC" },
  { n: 16, head: "LAW SAYS SORRY IN COURT", sub: "BBC - POISON SELLER APOLOGISES" },
  { n: 17, head: "SWEDEN REVISITS ADHD", sub: "BBC - 16:18 UTC" },
  { n: 18, head: "KAMCHATKA HIT BY M6.7", sub: "USGS - 13:15 UTC - 188 KM DEEP" },
  { n: 19, head: "TURKEY DESTROYED OPP TV", sub: "BBC - SAT" },
  { n: 20, head: "MSF: GAZA STRIKE KILLS 2", sub: "BBC - 05:34 UTC - STRIKE FRI NIGHT" },
  { n: 21, head: "ARMED GROUP TAKES SHIP", sub: "UKMTO - 06:30 GMT - CREW SAFE" },
  { n: 22, head: "IRAN TO IRAQ: REJECT US", sub: "REUTERS - US INTERFERENCE IN TRADE" },
  { n: 23, head: "8 NATIONS URGE VOTE", sub: "REUTERS - ABBAS POSTPONED NOV 28 VOTE" },
  { n: 24, head: "RUSSELL TAKES QATAR POLE", sub: "REUTERS - 19:06 UTC - 1:21.695" },
  { n: 25, head: "NETANYAHU: EISENKOT 1ST", sub: "CNN/REUTERS - SAT EVENING" },
  { n: 26, head: "AFGHAN BLAST KILLS 10", sub: "BBC - 14:10 UTC - KUNAR DEPOT BLAST" },
  { n: 28, head: "MYANMAR STRIKE KILLS 21", sub: "REUTERS - SAT AFTERNOON, MOE BYE" },
  { n: 29, head: "DUTERTE CASE REOPENS WAR", sub: "BBC - SAT" },
  { n: 30, head: "PERU HELI CRASH KILLS 8", sub: "BBC - SAT" },
  { n: 31, head: "FALKLANDS BID FAILS", sub: "BBC - 18:01 UTC" },
  { n: 32, head: "VICTORIA ELECTS WILSON", sub: "ABC - COALITION 48/88 SEATS" },
  { n: 33, head: "BRONSON REED DIES AT 38", sub: "BBC/WWE - SAT" },
  { n: 34, head: "RAMAPHOSA EULOGY", sub: "TIMESLIVE - MLAMBO-NGCUKA FUNERAL" },
  { n: 35, head: "WLFI TOKEN CRASHES 50%", sub: "REUTERS - TRUMP-BACKED, LOW $0.016" },
];

const TIMELINE: Array<{ t: string; label: string }> = [
  { t: "05:34", label: "MSF GAZA STRIKE KILLS 2" },
  { t: "06:30", label: "YEMEN SHIP BOARDED 06:30" },
  { t: "11:06", label: "SCOTUS AR-15 CASE" },
  { t: "13:15", label: "KAMCHATKA QUAKE M6.7" },
  { t: "14:08", label: "BLACK FRIDAY $13.1BN" },
  { t: "17:00", label: "FRANCE 44,500 MARCH" },
  { t: "17:30", label: "LA QUAKE M5.0" },
  { t: "19:06", label: "RUSSELL POLE 1:21.695" },
];

// Items first reported 27 Nov or earlier, kept out of the 35 on purpose.
const DATE_CHECK: string[] = [
  "UNITED FIDELITY 27 NOV",
  "USAF CLOUD ONE 27 NOV",
  "UK DWP ATTACK 27 NOV",
  "ZELENSKY 27 NOV",
  "SENEGAL AFCON 24 NOV",
  "BURUNDI RWASA 27 NOV",
  "NIGERIA BOAT 21 NOV",
  "CHELSEA 27 NOV",
  "FRANCE RECESSION 27 NOV",
  "NY SENATE LEADER 27 NOV",
];

// Twelve pins on the map: story number plus a rough lon/lat placement.
const PINS: Array<{ n: number; x: number; y: number }> = [
  { n: 4, x: 103, y: 35 },
  { n: 1, x: 177, y: 30 },
  { n: 30, x: 172, y: 62 },
  { n: 14, x: 303, y: 27 },
  { n: 20, x: 350, y: 35 },
  { n: 24, x: 392, y: 30 },
  { n: 21, x: 378, y: 52 },
  { n: 26, x: 418, y: 34 },
  { n: 28, x: 460, y: 43 },
  { n: 27, x: 502, y: 40 },
  { n: 18, x: 563, y: 23 },
  { n: 32, x: 542, y: 80 },
];

// ---- Layout ----

function drawMasthead(sh: Sheet): void {
  drawText(sh, "THE WORLD TODAY", 512, 14, 8, NAVY, "c");
  drawText(sh, "SATURDAY 28 NOVEMBER 2026", 512, 80, 3, INK, "c");
  drawText(sh, "35 STORIES - 9 REGIONS - 15 FIELDS - 2 MARKETS - EVERY ONE DATED", 512, 108, 2, GREY, "c");
  sh.box(16, 130, 992, 3, RED);
}

function drawStats(sh: Sheet): void {
  const y = 140;
  const h = 88;
  const bw = 160;
  for (let i = 0; i < STATS.length; i++) {
    const s = STATS[i]!;
    const x = 16 + i * (bw + 6);
    sh.frame(x, y, bw, h, NAVY, 1);
    drawText(sh, s.label, x + 8, y + 8, 2, NAVY);
    drawText(sh, s.big, x + 8, y + 28, 3, s.big.startsWith("-") ? RED : NAVY);
    const subLines = wrap(s.sub, bw - 16, 2);
    for (let k = 0; k < subLines.length; k++) {
      drawText(sh, subLines[k]!, x + 8, y + 54 + k * 15, 2, GREY);
    }
  }
}

function drawPanelArt(sh: Sheet, art: string, x: number, y: number, w: number): void {
  const top = y + 32;
  const bottom = y + 76;
  if (art === "bars") {
    const heights = [18, 26, 14, 30, 22, 38, 12, 44];
    const cols: RGB[] = [NAVY, GOLD, NAVY, RED, NAVY, GOLD, NAVY, RED];
    for (let i = 0; i < heights.length; i++) {
      const bx = x + 14 + i * 36;
      sh.box(bx, bottom - heights[i]!, 22, heights[i]!, cols[i]!);
    }
    sh.box(x + 10, bottom, w - 20, 2, INK);
  } else if (art === "quake") {
    const amps = [0, -14, 8, -20, 4, -8, 16, -6, 10, -18, 2, -10, 14, -4, 6, 0];
    const mid = top + 22;
    let px = x + 12;
    let py = mid;
    for (let i = 0; i < amps.length; i++) {
      const nx = x + 12 + ((i + 1) * (w - 24)) / amps.length;
      const ny = mid + amps[i]!;
      sh.line(Math.round(px), Math.round(py), Math.round(nx), Math.round(ny), RED, 2);
      px = nx;
      py = ny;
    }
    sh.box(x + 10, mid, w - 20, 1, GREY);
  } else {
    // Ballot box with a tick.
    const bx = x + Math.floor(w / 2) - 45;
    sh.frame(bx, top + 8, 90, 36, NAVY, 3);
    sh.box(bx + 8, top + 8, 74, 4, NAVY);
    sh.line(bx + 18, top + 28, bx + 36, top + 40, RED, 4);
    sh.line(bx + 36, top + 40, bx + 74, top + 14, RED, 4);
    drawText(sh, "VOTE", x + Math.floor(w / 2), top + 12, 2, NAVY, "c");
  }
}

function drawPanels(sh: Sheet): void {
  const y = 236;
  const h = 126;
  const pw = 325;
  for (let i = 0; i < PANELS.length; i++) {
    const p = PANELS[i]!;
    const x = 16 + i * (pw + 8);
    sh.frame(x, y, pw, h, NAVY, 1);
    sh.box(x, y, pw, 24, NAVY);
    drawText(sh, String(p.n), x + 10, y + 2, 3, [255, 255, 255]);
    drawText(sh, p.tag, x + pw - 10, y + 5, 2, [255, 255, 255], "r");
    drawPanelArt(sh, p.art, x, y, pw);
    const headLines = wrap(p.head, pw - 24, 2);
    for (let k = 0; k < headLines.length; k++) {
      drawText(sh, headLines[k]!, x + 12, y + 82 + k * 16, 2, INK);
    }
    drawText(sh, p.sub, x + 12, y + 82 + headLines.length * 16 + 4, 1, GREY);
  }
}

function drawMore(sh: Sheet): void {
  drawText(sh, "MORE STORIES", 16, 370, 2, NAVY);
  drawText(sh, "NUMBERS MATCH THE MAP PINS", 1008, 370, 1, GREY, "r");
  sh.box(16, 388, 992, 2, NAVY);
  const cols = [MORE.slice(0, 11), MORE.slice(11, 22), MORE.slice(22)];
  for (let c = 0; c < 3; c++) {
    const x = 16 + c * 333;
    const items = cols[c]!;
    for (let i = 0; i < items.length; i++) {
      const s = items[i]!;
      const y = 398 + i * 28;
      const numCol = s.n >= 25 ? RED : NAVY;
      drawText(sh, String(s.n), x, y, 2, numCol);
      drawText(sh, s.head, x + 30, y, 2, INK);
      drawText(sh, s.sub, x + 30, y + 16, 1, GREY);
    }
  }
}

function drawMap(sh: Sheet): void {
  const x = 16;
  const y = 712;
  const w = 600;
  const h = 150;
  sh.frame(x, y, w, h, NAVY, 1);
  drawText(sh, "WORLD MAP - 12 PINS", x + 10, y + 8, 2, NAVY);
  const ox = x + 8;
  const oy = y + 30;
  sh.box(ox, oy, 584, 112, SEA);
  const land: Array<Array<[number, number]>> = [
    [[32, 8], [142, 3], [182, 18], [162, 43], [112, 58], [62, 48], [37, 28]],
    [[142, 63], [175, 68], [188, 90], [165, 110], [147, 90]],
    [[272, 3], [322, 0], [332, 23], [302, 33], [277, 23]],
    [[282, 43], [332, 43], [347, 73], [322, 103], [292, 83]],
    [[342, 3], [552, 0], [572, 33], [512, 58], [442, 53], [392, 33], [352, 23]],
    [[492, 73], [552, 73], [557, 93], [512, 98], [487, 88]],
  ];
  for (const shape of land) {
    const shifted = shape.map(([px, py]): [number, number] => [ox + px, oy + py]);
    sh.poly(shifted, LAND);
  }
  for (const p of PINS) {
    const cx = ox + p.x;
    const cy = oy + p.y;
    sh.disc(cx, cy, 9, RED);
    sh.ring(cx, cy, 9, [255, 255, 255], 2);
    drawText(sh, String(p.n), cx, cy - 3, 1, [255, 255, 255], "c");
  }
}

function drawDateCheck(sh: Sheet): void {
  const x = 632;
  const y = 712;
  const w = 376;
  const h = 150;
  sh.frame(x, y, w, h, NAVY, 1);
  drawText(sh, "DATE CHECK", x + 12, y + 10, 3, NAVY);
  drawText(sh, "ALL 35 FIRST REPORTED 28 NOV", x + 12, y + 36, 1, GREY);
  for (let i = 0; i < DATE_CHECK.length; i++) {
    drawText(sh, DATE_CHECK[i]!, x + 12, y + 50 + i * 10, 1, INK);
  }
}

function drawTimeline(sh: Sheet): void {
  const y = 874;
  const h = 76;
  sh.frame(16, y, 992, h, NAVY, 1);
  drawText(sh, "UTC TIMELINE - SATURDAY 28 NOVEMBER 2026", 28, y + 6, 2, NAVY);
  for (let i = 0; i < TIMELINE.length; i++) {
    const slot = TIMELINE[i]!;
    const x = 16 + i * 124;
    if (i > 0) sh.box(x, y + 26, 1, h - 30, PANEL);
    drawText(sh, slot.t, x + 6, y + 28, 2, RED);
    const lines = wrap(slot.label, 112, 1);
    for (let k = 0; k < lines.length; k++) {
      drawText(sh, lines[k]!, x + 6, y + 46 + k * 9, 1, INK);
    }
  }
}

function drawFooter(sh: Sheet): void {
  drawText(sh, "N AMERICA 9 - EUROPE 11 - M EAST 6 - AFRICA 1 - S ASIA 1 - E ASIA 1", 512, 956, 2, NAVY, "c");
  drawText(sh, "SE ASIA 2 - S AMERICA 2 - OCEANIA 2 = 35", 512, 972, 2, NAVY, "c");
  drawText(sh, "35 STORIES - 9 REGIONS - 15 FIELDS - 2 MARKETS", 512, 988, 2, INK, "c");
  drawText(sh, "ALL FIRST REPORTED SATURDAY 28 NOVEMBER 2026 UTC", 512, 1004, 1, GREY, "c");
  drawText(sh, "SOURCES: REUTERS, AP, BBC, USGS, ABC, CNN, NY POST, UKMTO, TIMESLIVE, RACER", 512, 1015, 1, GREY, "c");
}

// ---- Checks that fail the run instead of shipping a broken page ----

function verifyLayout(): void {
  const problems: string[] = [];
  const total = MORE.length + PANELS.length;
  if (total !== 35) problems.push(`story count ${total}, want 35`);
  if (PINS.length !== 12) problems.push(`pin count ${PINS.length}, want 12`);
  if (TIMELINE.length !== 8) problems.push(`timeline slots ${TIMELINE.length}, want 8`);
  if (STATS.length !== 6) problems.push(`stat boxes ${STATS.length}, want 6`);
  for (const s of MORE) {
    if (textWidth(s.head, 2) > 295) problems.push(`headline too wide: ${s.head}`);
    if (textWidth(s.sub, 1) > 295) problems.push(`sub line too wide: ${s.sub}`);
  }
  for (let i = 0; i < PINS.length; i++) {
    for (let j = i + 1; j < PINS.length; j++) {
      const a = PINS[i]!;
      const b = PINS[j]!;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 18) problems.push(`pins ${a.n} and ${b.n} only ${d.toFixed(1)}px apart`);
    }
    const p = PINS[i]!;
    if (p.x < 10 || p.x > 574 || p.y < 10 || p.y > 102) problems.push(`pin ${p.n} outside the map`);
  }
  if (problems.length > 0) throw new Error(`layout check failed: ${problems.join("; ")}`);
}

function main(): void {
  verifyLayout();
  const sh = new Sheet();
  drawMasthead(sh);
  drawStats(sh);
  drawPanels(sh);
  drawMore(sh);
  drawMap(sh);
  drawDateCheck(sh);
  drawTimeline(sh);
  drawFooter(sh);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const bytes = encodePng(sh);
  writeFileSync(join(outDir, "entry.png"), bytes);
  console.log(`wrote entry.png (${bytes.length} bytes, ${W}x${H}, 35 stories, 12 pins)`);
}

main();
