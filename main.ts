// Caught Red-Handed: The Guilty Cat — deterministic flat-shape PNG, zero deps.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const OUT = 1024, SS = 2, W = OUT * SS, H = OUT * SS;
const buf = new Uint8Array(W * H * 3);

function C(hex) { return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; }
const INK = C('#2B211C'), CREAM = C('#FFF4D6'), MINT = C('#A8DDD0'), FLOOR = C('#EDBE8A');
const GINGER = C('#F6B26B'), STRIPE = C('#D97E2B'), MUZZLE = C('#FFF3DC'), PINK = C('#F28BA8');
const WHITE = C('#FFFFFF'), CYAN = C('#37C6E8'), CORAL = C('#E65142'), BROWN = C('#3B1F14');
const STEAM = C('#5FA8A0'), COFFEE = C('#5A2A1A');

function px(x, y, c) { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; }
function rect(x, y, w, h, c) { x *= SS; y *= SS; w *= SS; h *= SS; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(i, j, c); }
function ellipse(cx, cy, rx, ry, c) {
  cx *= SS; cy *= SS; rx *= SS; ry *= SS;
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry; if (dx * dx + dy * dy <= 1) px(x, y, c);
  }
}
function ellipseO(cx, cy, rx, ry, fill, lw) { ellipse(cx, cy, rx + lw, ry + lw, INK); ellipse(cx, cy, rx, ry, fill); }
function poly(pts, c) {
  const p = pts.map(q => [q[0] * SS, q[1] * SS]);
  let minY = 1e9, maxY = -1e9; for (const q of p) { minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); }
  for (let y = Math.floor(minY); y <= maxY; y++) {
    const xs = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.floor(xs[k]); x <= xs[k + 1]; x++) px(x, y, c);
  }
}
function polyO(pts, fill, lw) {
  let cx = 0, cy = 0; for (const q of pts) { cx += q[0]; cy += q[1]; } cx /= pts.length; cy /= pts.length;
  const big = pts.map(q => [cx + (q[0] - cx) * 1.0 + Math.sign(q[0] - cx) * lw, cy + (q[1] - cy) * 1.0 + Math.sign(q[1] - cy) * lw]);
  poly(big, INK); poly(pts, fill);
}
function capsule(x1, y1, x2, y2, w, c) {
  x1 *= SS; y1 *= SS; x2 *= SS; y2 *= SS; w *= SS;
  const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy, r = w / 2;
  const minX = Math.floor(Math.min(x1, x2) - r), maxX = Math.ceil(Math.max(x1, x2) + r);
  const minY = Math.floor(Math.min(y1, y2) - r), maxY = Math.ceil(Math.max(y1, y2) + r);
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    let t = len2 ? ((x - x1) * dx + (y - y1) * dy) / len2 : 0; t = Math.max(0, Math.min(1, t));
    const ex = x1 + t * dx - x, ey = y1 + t * dy - y; if (ex * ex + ey * ey <= r * r) px(x, y, c);
  }
}
function capsuleO(x1, y1, x2, y2, w, fill, lw) { capsule(x1, y1, x2, y2, w + lw * 2, INK); capsule(x1, y1, x2, y2, w, fill); }
function line(x1, y1, x2, y2, w, c) { capsule(x1, y1, x2, y2, w, c); }
function arc(cx, cy, r, a0, a1, w, c) {
  let prev = null;
  for (let a = a0; a <= a1; a += 0.08) { const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); if (prev) capsule(prev[0], prev[1], x, y, w, c); prev = [x, y]; }
}
function pawprint(cx, cy, s, c) {
  ellipse(cx, cy + 10 * s, 20 * s, 15 * s, c);
  ellipse(cx - 24 * s, cy - 8 * s, 8 * s, 11 * s, c); ellipse(cx - 8 * s, cy - 16 * s, 8 * s, 11 * s, c);
  ellipse(cx + 9 * s, cy - 16 * s, 8 * s, 11 * s, c); ellipse(cx + 25 * s, cy - 8 * s, 8 * s, 11 * s, c);
}
function drop(cx, cy, s, c) { polyO([[cx, cy - 34 * s], [cx - 20 * s, cy + 8 * s], [cx + 20 * s, cy + 8 * s]], c, 4); ellipse(cx, cy + 12 * s, 20 * s, 18 * s, c); ellipse(cx, cy + 12 * s, 20 * s, 18 * s, c); }

// --- background ---
rect(0, 0, 1024, 1024, CREAM);
ellipse(410, 330, 262, 262, MINT);
rect(0, 614, 1024, 410, FLOOR);
line(0, 614, 1024, 614, 8, INK);

// --- tail wrapped around body ---
arc(390, 620, 210, 0.15, Math.PI - 0.15, 64, INK); arc(390, 620, 210, 0.15, Math.PI - 0.15, 46, GINGER);
line(255, 800, 278, 768, 12, STRIPE); line(318, 826, 336, 794, 12, STRIPE);

// --- body (slightly higher/smaller so the floor spill stays visible) ---
ellipseO(390, 588, 182, 160, GINGER, 9);
ellipse(390, 608, 96, 112, MUZZLE);

// --- spill: drawn in front of the body bottom, wedge from mug mouth to the stained paw ---
poly([[640, 656], [565, 678], [500, 690], [450, 698], [425, 722], [450, 758], [525, 776], [595, 770], [640, 742], [650, 696]], BROWN);
ellipse(600, 794, 17, 10, BROWN); ellipse(528, 798, 12, 8, BROWN); ellipse(668, 764, 10, 7, BROWN); ellipse(470, 784, 9, 6, BROWN);
ellipse(578, 706, 26, 7, WHITE); ellipse(622, 734, 15, 5, WHITE); ellipse(512, 762, 17, 6, WHITE);
pawprint(545, 728, 1.05, FLOOR); pawprint(502, 748, 0.7, FLOOR); pawprint(478, 720, 0.45, FLOOR);

// --- ears: airplane, pinned flat sideways ---
polyO([[268, 252], [138, 218], [146, 302], [272, 322]], GINGER, 9);
polyO([[552, 252], [682, 218], [674, 302], [548, 322]], GINGER, 9);
poly([[240, 262], [172, 244], [176, 288], [244, 300]], PINK);
poly([[580, 262], [648, 244], [644, 288], [576, 300]], PINK);

// --- head ---
ellipseO(410, 330, 165, 145, GINGER, 9);
line(372, 205, 378, 240, 13, STRIPE); line(410, 198, 410, 236, 13, STRIPE); line(448, 205, 442, 240, 13, STRIPE);

// --- muzzle, nose, mouth ---
ellipse(410, 412, 88, 56, MUZZLE);
poly([[392, 392], [428, 392], [410, 410]], PINK);
ellipseO(410, 440, 19, 23, INK, 3);
poly([[400, 422], [414, 422], [407, 440]], WHITE);

// --- eyes: huge, pupils jammed sideways ---
ellipseO(335, 332, 56, 66, WHITE, 8); ellipseO(485, 332, 56, 66, WHITE, 8);
ellipse(374, 326, 11, 14, INK); ellipse(524, 326, 11, 14, INK);
ellipse(378, 320, 4, 5, WHITE); ellipse(528, 320, 4, 5, WHITE);
// raised inverted-V brows
line(296, 252, 335, 228, 13, INK); line(335, 228, 374, 252, 13, INK);
line(446, 252, 485, 228, 13, INK); line(485, 228, 524, 252, 13, INK);
// whiskers, rigid, 3 per side
line(330, 402, 238, 388, 6, INK); line(328, 420, 234, 422, 6, INK); line(332, 438, 242, 456, 6, INK);
line(490, 402, 582, 388, 6, INK); line(492, 420, 586, 422, 6, INK); line(488, 438, 578, 456, 6, INK);
// sweat drop
drop(578, 208, 1.15, CYAN);

// --- pointing paw (toward mug, tip ~0.55,0.55) ---
capsuleO(462, 540, 556, 550, 58, GINGER, 9);
ellipseO(568, 552, 30, 27, GINGER, 8);
line(560, 534, 576, 550, 6, INK); line(564, 554, 584, 556, 6, INK);

// --- stained paw flat at the spill edge, in front of the body bottom ---
capsuleO(352, 640, 382, 692, 54, GINGER, 8);
capsule(380, 682, 396, 712, 52, BROWN);
ellipseO(410, 724, 60, 28, BROWN, 8);
drop(425, 770, 0.5, BROWN);

// --- mug on its side, rim toward cat ---
arc(820, 655, 52, -1.2, 1.2, 26, INK); arc(820, 655, 52, -1.2, 1.2, 13, CORAL);
rect(632, 600, 190, 112, CORAL);
line(632, 600, 822, 600, 12, INK); line(632, 712, 822, 712, 12, INK); line(822, 600, 822, 712, 12, INK);
ellipseO(632, 656, 20, 56, COFFEE, 7);
ellipse(632, 656, 11, 38, BROWN);
ellipse(706, 630, 34, 9, WHITE);
// wobble arcs + steam ribbons
arc(727, 592, 52, Math.PI * 1.12, Math.PI * 1.88, 10, INK);
arc(727, 564, 74, Math.PI * 1.18, Math.PI * 1.82, 10, INK);
let prev = null;
for (let t = 0; t <= 1.001; t += 0.05) { const x = 688 + Math.sin(t * 9) * 22, y = 588 - t * 165; if (prev) capsule(prev[0], prev[1], x, y, 15, STEAM); prev = [x, y]; }
prev = null;
for (let t = 0; t <= 1.001; t += 0.05) { const x = 768 + Math.sin(t * 9 + 2) * 22, y = 588 - t * 165; if (prev) capsule(prev[0], prev[1], x, y, 15, STEAM); prev = [x, y]; }

// --- caption banner ---
rect(0, 900, 1024, 102, WHITE); line(0, 900, 1024, 900, 10, INK); line(0, 1002, 1024, 1002, 10, INK);
const FONT = {
  'I': ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  'W': ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  'M': ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  'U': ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  'G': ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};
const TEXT = 'IT WAS THE MUG. I SAW IT.';
const U = 6, tw = TEXT.length * 6 * U - U, sx = Math.floor((1024 - tw) / 2), sy = 930;
for (let i = 0; i < TEXT.length; i++) {
  const g = FONT[TEXT[i]]; if (!g) continue;
  for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r][c] === '1') rect(sx + i * 6 * U + c * U, sy + r * U, U, U, INK);
}

// --- downscale 2x (box) ---
const out = new Uint8Array(OUT * OUT * 3);
for (let y = 0; y < OUT; y++) for (let x = 0; x < OUT; x++) {
  for (let ch = 0; ch < 3; ch++) {
    let s = 0; for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) s += buf[((y * SS + dy) * W + x * SS + dx) * 3 + ch];
    out[(y * OUT + x) * 3 + ch] = Math.round(s / (SS * SS));
  }
}

// --- PNG encode ---
const CRC_TABLE = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(OUT * (1 + OUT * 3));
for (let y = 0; y < OUT; y++) { raw[y * (1 + OUT * 3)] = 0; Buffer.from(out.buffer, y * OUT * 3, OUT * 3).copy(raw, y * (1 + OUT * 3) + 1); }
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(OUT, 0); ihdr.writeUInt32BE(OUT, 4); ihdr[8] = 8; ihdr[9] = 2;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
if (png.length > 1024 * 1024) throw new Error('PNG exceeds 1 MiB: ' + png.length);
const dest = process.env.ENTRY_OUTPUT_PATH || '/output/entry.png';
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, png, { mode: 0o644 });
fs.chmodSync(dest, 0o644);
console.log(dest + ' ' + png.length + ' bytes');
