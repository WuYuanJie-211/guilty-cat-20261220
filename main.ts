// Caught Red-Handed: The Guilty Cat — deterministic flat-shape PNG, zero deps. v2 fix round.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const OUT = 1024, SS = 2, W = OUT * SS, H = OUT * SS;
const buf = new Uint8Array(W * H * 3);

function C(hex) { return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; }
const INK = C('#2B211C'), CREAM = C('#FFF4D6'), MINT = C('#A8DDD0'), FLOOR = C('#F6E5C8');
const GINGER = C('#F6B26B'), ORANGE = C('#F2A03D'), STRIPE = C('#D97E2B'), MUZZLE = C('#FFF3DC'), PINK = C('#F28BA8');
const WHITE = C('#FFFFFF'), CYAN = C('#58B7D6'), CORAL = C('#E5483F'), CORAL_L = C('#F26B5A');
const COFFEE = C('#5A3218'), DARKIN = C('#3A1F10'), PRINT = C('#F7E6C8'), BAND = C('#FFFDF6'), CAPINK = C('#2B2B2B'), HILITE = C('#FFF1DC');

function px(x, y, c) { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; }
function rect(x, y, w, h, c) { x *= SS; y *= SS; w *= SS; h *= SS; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(i, j, c); }
function ellipse(cx, cy, rx, ry, c) {
  cx *= SS; cy *= SS; rx *= SS; ry *= SS;
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry; if (dx * dx + dy * dy <= 1) px(x, y, c);
  }
}
function ellipseO(cx, cy, rx, ry, fill, lw) { ellipse(cx, cy, rx + lw, ry + lw, INK); ellipse(cx, cy, rx, ry, fill); }
// rotated ellipse: ra along angle a, rb perpendicular
function rellipse(cx, cy, ra, rb, a, c) {
  const ca = Math.cos(a), sa = Math.sin(a), R = Math.max(ra, rb);
  for (let y = Math.floor((cy - R) * SS); y <= (cy + R) * SS; y++) for (let x = Math.floor((cx - R) * SS); x <= (cx + R) * SS; x++) {
    const dx = x / SS - cx, dy = y / SS - cy;
    const u = (dx * ca + dy * sa) / ra, v = (-dx * sa + dy * ca) / rb;
    if (u * u + v * v <= 1) px(x, y, c);
  }
}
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
// smooth closed blob through anchors (Catmull-Rom), filled + 8px outline stroked on edge
function blob(anchors, fill) {
  const pts = [], n = anchors.length;
  for (let i = 0; i < n; i++) {
    const p0 = anchors[(i - 1 + n) % n], p1 = anchors[i], p2 = anchors[(i + 1) % n], p3 = anchors[(i + 2) % n];
    for (let t = 0; t < 1; t += 0.1) {
      const t2 = t * t, t3 = t2 * t;
      pts.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
    }
  }
  poly(pts, fill);
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; capsule(a[0], a[1], b[0], b[1], 8, INK); }
}
// fused paw: ONE silhouette (body oval + 3 toe bumps overlapping the front edge), toes right (+x)
// pixel union test: returns [shapeIndex (0=body,1..3=toes) or -1, localX, localY]
function pawTest(cx, cy, w, h, rot) {
  const ca = Math.cos(rot), sa = Math.sin(rot);
  const shapes = [[-0.06 * w, 0, 0.36 * w, 0.38 * h], [0.26 * w, -0.28 * h, 0.14 * w, 0.185 * h], [0.27 * w, 0, 0.145 * w, 0.195 * h], [0.26 * w, 0.28 * h, 0.14 * w, 0.185 * h]];
  return (x, y, exp) => {
    const dx = x - cx, dy = y - cy, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i], ex = (lx - s[0]) / (s[2] + exp), ey = (ly - s[1]) / (s[3] + exp);
      if (ex * ex + ey * ey <= 1) return [i, lx, ly];
    }
    return [-1, lx, ly];
  };
}
function drawFusedPaw(cx, cy, w, h, rot, fillFn, outlineW) {
  const test = pawTest(cx, cy, w, h, rot), R = Math.max(w, h) * 0.72 + outlineW + 4;
  for (let Y = Math.floor((cy - R) * SS); Y <= (cy + R) * SS; Y++) for (let X = Math.floor((cx - R) * SS); X <= (cx + R) * SS; X++) {
    const x = X / SS, y = Y / SS, r = test(x, y, outlineW ? -outlineW / 2 : 0);
    if (r[0] >= 0) px(X, Y, fillFn(r[1], r[2], r[0] >= 1));
    else if (outlineW && test(x, y, outlineW / 2)[0] >= 0) px(X, Y, INK);
  }
}
function paw(cx, cy, w, h, rot, fill, outline) {
  drawFusedPaw(cx, cy, w, h, rot, () => fill, outline ? 8 : 0);
}
// teardrop pointing down-left: round body, tip up-right
function tear(cx, cy, r, c) {
  ellipse(cx, cy, r, r, c);
  poly([[cx + r * 0.2, cy - r * 0.6], [cx + r * 1.5, cy - r * 1.6], [cx + r * 0.8, cy + r * 0.2]], c);
}

// --- background ---
rect(0, 0, 1024, 1024, CREAM);
ellipse(410, 330, 262, 262, MINT);
rect(0, 611, 1024, 413, FLOOR);
rect(0, 611, 1024, 8, INK);

// --- tail: short loop tucked left, tip stops well short of the spill ---
const tailPts = [[218, 662], [206, 738], [224, 812], [278, 850], [342, 846], [379, 824]];
for (let i = 0; i + 1 < tailPts.length; i++) capsule(tailPts[i][0], tailPts[i][1], tailPts[i + 1][0], tailPts[i + 1][1], 51, INK);
for (let i = 0; i + 1 < tailPts.length; i++) capsule(tailPts[i][0], tailPts[i][1], tailPts[i + 1][0], tailPts[i + 1][1], 43, GINGER);
line(222, 778, 240, 800, 11, STRIPE); line(262, 830, 282, 846, 11, STRIPE); line(316, 840, 332, 826, 11, STRIPE);

// --- body ---
ellipseO(385, 588, 172, 160, GINGER, 9);
ellipse(385, 608, 96, 112, MUZZLE);

// --- spill: wide flat puddle, right edge tucks under the mug rim ---
blob([[524, 650], [578, 652], [614, 664], [636, 690], [634, 720], [612, 750], [578, 770], [534, 778], [494, 770], [466, 746], [456, 714], [462, 682], [486, 660]], COFFEE);
// short rivulet + terminating drip
capsule(503, 768, 497, 790, 14, INK); capsule(503, 768, 497, 790, 7, COFFEE);
ellipseO(496, 799, 9, 10, COFFEE, 3);
// wet-liquid highlight crescents
arc(548, 716, 64, Math.PI * 0.80, Math.PI * 1.16, 6, HILITE);
arc(536, 726, 54, Math.PI * 1.58, Math.PI * 1.94, 5, HILITE);
// small cream pawprint inside the spill, toes right
paw(538, 717, 80, 64, 0, PRINT, false);
// floor prints trailing away, fused paw shapes with a single outline
paw(696, 824, 72, 58, 0.35, COFFEE, true);
paw(809, 852, 72, 58, 0.44, COFFEE, true);

// --- ears: drooped airplane, rounded tips ---
polyO([[251, 249], [192, 270], [154, 305], [192, 330], [246, 343]], GINGER, 5);
polyO([[568, 249], [630, 276], [669, 324], [630, 338], [573, 343]], GINGER, 5);
poly([[238, 268], [192, 288], [180, 306], [198, 322], [236, 328]], PINK);
poly([[582, 268], [626, 292], [640, 318], [622, 330], [584, 328]], PINK);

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
// sweat drop floating clear of the head
polyO([[640, 116], [622, 160], [658, 160]], CYAN, 4);
ellipseO(640, 172, 20, 20, CYAN, 4);
ellipse(632, 166, 5, 8, WHITE);

// --- pointing arm + finger paw aimed at the mug ---
capsule(456, 527, 592, 561, 55, INK);
capsule(456, 527, 524, 544, 47, ORANGE);
capsule(524, 544, 592, 561, 39, ORANGE);
ellipseO(604, 567, 26, 22, ORANGE, 4);
ellipseO(593, 548, 9, 7, ORANGE, 3); ellipseO(613, 546, 9, 7, ORANGE, 3);
capsuleO(616, 573, 671, 594, 23, ORANGE, 4);

// --- stained paw: ONE fused silhouette, orange top, coffee-dipped bottom + toe pads ---
capsuleO(430, 620, 388, 646, 30, ORANGE, 4);
drawFusedPaw(372, 671, 128, 98, 0, (lx, ly, inToe) => (inToe && lx > 34) ? COFFEE : (ly < -12 + lx * 0.05 ? ORANGE : COFFEE), 8);
// one drip hanging below the paw
capsule(368, 712, 368, 718, 6, COFFEE);
ellipseO(368, 725, 6, 9, COFFEE, 3);

// --- mug tipped ~7 degrees, mouth toward the cat, handle up at the base ---
const mx = 637, my = 681, bx = 835, by = 657;
const ang = Math.atan2(by - my, bx - mx), ux = Math.cos(ang), uy = Math.sin(ang), vx = -uy, vy = ux;
const HH = 56;
const cMT = [mx + vx * HH, my + vy * HH], cMB = [mx - vx * HH, my - vy * HH];
const cBT = [bx + vx * HH, by + vy * HH], cBB = [bx - vx * HH, by - vy * HH];
// handle loop beyond the base
let hp = null;
for (let a = -1.35; a <= 1.35; a += 0.12) {
  const hx = bx + ux * (16 + Math.cos(a) * 30) + vx * Math.sin(a) * 47;
  const hy = by + uy * (16 + Math.cos(a) * 30) + vy * Math.sin(a) * 47;
  if (hp) capsule(hp[0], hp[1], hx, hy, 23, INK);
  hp = [hx, hy];
}
hp = null;
for (let a = -1.35; a <= 1.35; a += 0.12) {
  const hx = bx + ux * (16 + Math.cos(a) * 30) + vx * Math.sin(a) * 47;
  const hy = by + uy * (16 + Math.cos(a) * 30) + vy * Math.sin(a) * 47;
  if (hp) capsule(hp[0], hp[1], hx, hy, 13, CORAL);
  hp = [hx, hy];
}
poly([cMT, cBT, cBB, cMB], CORAL);
line(cMT[0], cMT[1], cBT[0], cBT[1], 8, INK);
line(cMB[0], cMB[1], cBB[0], cBB[1], 8, INK);
line(cBT[0], cBT[1], cBB[0], cBB[1], 8, INK);
rellipse(mx + ux * 95 - vx * 28, my + uy * 95 - vy * 28, 34, 9, ang, WHITE);
// rim ring with dark interior
rellipse(mx, my, 31, 60, ang, INK);
rellipse(mx, my, 27, 56, ang, CORAL_L);
rellipse(mx, my, 15, 44, ang, DARKIN);
// wobble arcs outside the base + airborne droplets
arc(925, 569, 26, Math.PI * 0.85, Math.PI * 1.35, 6, INK);
arc(925, 645, 26, Math.PI * 0.65, Math.PI * 1.15, 6, INK);
tear(717, 575, 12, COFFEE); tear(774, 563, 10, COFFEE); tear(827, 559, 8, COFFEE);

// --- caption band flush to the bottom, heavy rounded stroke letters ---
rect(0, 891, 1024, 133, BAND);
rect(0, 891, 1024, 8, INK);
const SEG = {
  'I': [[.5, 0, .5, 1], [.15, 0, .85, 0], [.15, 1, .85, 1]],
  'T': [[.08, 0, .92, 0], [.5, 0, .5, 1]],
  'W': [[0, 0, .25, 1], [.25, 1, .5, .32], [.5, .32, .75, 1], [.75, 1, 1, 0]],
  'A': [[0, 1, .5, 0], [.5, 0, 1, 1], [.23, .66, .77, .66]],
  'S': [[.85, .16, .5, 0], [.5, 0, .16, .17], [.16, .17, .2, .44], [.2, .44, .8, .56], [.8, .56, .84, .82], [.84, .82, .5, 1], [.5, 1, .16, .85]],
  'H': [[.1, 0, .1, 1], [.9, 0, .9, 1], [.1, .5, .9, .5]],
  'E': [[.86, 0, .1, 0], [.1, 0, .1, 1], [.1, 1, .86, 1], [.1, .5, .7, .5]],
  'M': [[0, 1, 0, 0], [0, 0, .5, .46], [.5, .46, 1, 0], [1, 0, 1, 1]],
  'U': [[.1, 0, .1, .72], [.1, .72, .3, 1], [.3, 1, .7, 1], [.7, 1, .9, .72], [.9, .72, .9, 0]],
  'G': [[.86, .2, .55, 0], [.55, 0, .2, .14], [.2, .14, .06, .5], [.06, .5, .2, .86], [.2, .86, .55, 1], [.55, 1, .86, .9], [.86, .9, .86, .55], [.86, .55, .56, .55]],
};
const TEXT = 'IT WAS THE MUG. I SAW IT.';
const CAPH = 51, BASE = 975, ADV = 778 / TEXT.length, GW = ADV * 0.74, X0 = 512 - 778 / 2;
for (let i = 0; i < TEXT.length; i++) {
  const ch = TEXT[i], gx = X0 + i * ADV + (ADV - GW) / 2, gy = BASE - CAPH;
  if (ch === '.') { ellipse(gx + GW / 2, BASE - 6, 7, 7, CAPINK); continue; }
  const g = SEG[ch]; if (!g) continue;
  for (const s of g) capsule(gx + s[0] * GW, gy + s[1] * CAPH, gx + s[2] * GW, gy + s[3] * CAPH, 10, CAPINK);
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
