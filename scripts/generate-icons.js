'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ASSETS_DIR = path.join(__dirname, '..', 'assets');
fs.mkdirSync(ASSETS_DIR, { recursive: true });

// --- Minimal PNG encoder (RGBA 8-bit, zero dependencies) ---
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * stride, y * stride + stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- Multi-size Windows ICO encoder ---
function encodeICO(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;
  for (const { size, png } of entries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.png)]);
}

// --- Anti-aliased SDF primitives ---
function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h);
}

// Distance to a half-ring arc on the right side of center (cx, cy) with radius r
function sdRightArc(px, py, cx, cy, r) {
  const dx = px - cx;
  const dy = py - cy;
  if (dx >= 0) {
    return Math.abs(Math.hypot(dx, dy) - r);
  }
  // Distance to top or bottom endpoint of right semicircle
  return Math.min(Math.hypot(dx, dy - r), Math.hypot(dx, dy + r));
}

function sdLetterM(u, v) {
  const topY = -0.34;
  const botY = 0.34;
  const leftX = -0.58;
  const midX = -0.32;
  const rightX = -0.06;
  const midY = 0.06;

  const s1 = sdSegment(u, v, leftX, botY, leftX, topY);
  const s2 = sdSegment(u, v, leftX, topY, midX, midY);
  const s3 = sdSegment(u, v, midX, midY, rightX, topY);
  const s4 = sdSegment(u, v, rightX, topY, rightX, botY);
  return Math.min(s1, s2, s3, s4);
}

function sdLetterD(u, v) {
  const topY = -0.34;
  const botY = 0.34;
  const stemX = 0.14;
  const arcCx = 0.27;
  const arcR = 0.34;

  const stem = sdSegment(u, v, stemX, topY, stemX, botY);
  const topBar = sdSegment(u, v, stemX, topY, arcCx, topY);
  const botBar = sdSegment(u, v, stemX, botY, arcCx, botY);
  const arc = sdRightArc(u, v, arcCx, 0, arcR);
  return Math.min(stem, topBar, botBar, arc);
}

function blendPixel(dst, srcR, srcG, srcB, srcA) {
  const a = clamp(srcA, 0, 1);
  const invA = 1 - a;
  const outA = a + dst[3] * invA;
  if (outA <= 0) return [0, 0, 0, 0];
  return [
    (srcR * a + dst[0] * dst[3] * invA) / outA,
    (srcG * a + dst[1] * dst[3] * invA) / outA,
    (srcB * a + dst[2] * dst[3] * invA) / outA,
    outA,
  ];
}

// Original MailDesk Brand Monogram: Deep Ocean-Teal to Midnight-Indigo squircle
// with a bold geometric "MD" monogram (white M + luminous cyan D) and bottom accent bar.
function renderIconRGBA(size, options = {}) {
  const { unreadDot = false } = options;
  const buf = Buffer.alloc(size * size * 4);
  const ss = size <= 48 ? 4 : 2;
  const invSS = 1 / ss;
  const sampleWeight = 1 / (ss * ss);
  const stroke = 0.082;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let accR = 0;
      let accG = 0;
      let accB = 0;
      let accA = 0;

      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = ((x + (sx + 0.5) * invSS) / size) * 2 - 1;
          const v = ((y + (sy + 0.5) * invSS) / size) * 2 - 1;
          const aa = 2.0 / size;

          let col = [0, 0, 0, 0];

          // 1. Rounded squircle background: Deep Ocean Teal -> Midnight Indigo
          const bgDist = sdRoundedBox(u, v, 0.90, 0.90, 0.30);
          if (bgDist < aa) {
            const alpha = 1 - smoothstep(-aa * 0.5, aa * 0.5, bgDist);
            const t = clamp((u * 0.45 + v * 0.55 + 1) * 0.5, 0, 1);
            const r = 13 + (24 - 13) * t;
            const g = 148 + (52 - 148) * t;
            const b = 156 + (132 - 156) * t;
            col = blendPixel(col, r, g, b, alpha);

            // Soft top-left highlight glow
            const glowD = Math.hypot(u + 0.35, v + 0.45);
            const glow = Math.max(0, 1 - glowD * 0.85) * 0.22;
            if (glow > 0) {
              col = blendPixel(col, 94, 234, 212, glow * alpha);
            }

            // Crisp subtle inner border ring
            const ringDist = Math.abs(bgDist + 0.055);
            if (ringDist < 0.018 && bgDist < 0) {
              const ringA = (1 - smoothstep(0.006, 0.018, ringDist)) * 0.20 * alpha;
              col = blendPixel(col, 255, 255, 255, ringA);
            }
          }

          // Shift letters slightly upward to balance with the bottom accent pill
          const ly = v + 0.04;

          // 2. Subtle drop shadow beneath "MD"
          const shM = sdLetterM(u - 0.025, ly - 0.045) - stroke;
          const shD = sdLetterD(u - 0.025, ly - 0.045) - stroke;
          const shDist = Math.min(shM, shD);
          if (shDist < 0.10 && bgDist < 0) {
            const shA = (1 - smoothstep(-0.01, 0.10, shDist)) * 0.28;
            col = blendPixel(col, 4, 15, 36, shA);
          }

          // 3. Crisp bright white "M"
          const mDist = sdLetterM(u, ly) - stroke;
          if (mDist < aa) {
            const a = 1 - smoothstep(-aa * 0.6, aa * 0.6, mDist);
            col = blendPixel(col, 255, 255, 255, a);
          }

          // 4. Luminous ice-cyan "D"
          const dDist = sdLetterD(u, ly) - stroke;
          if (dDist < aa) {
            const a = 1 - smoothstep(-aa * 0.6, aa * 0.6, dDist);
            col = blendPixel(col, 103, 232, 249, a);
          }

          // 5. Sleek horizontal desk accent bar beneath "MD"
          const barDist = sdRoundedBox(u, v - 0.52, 0.44, 0.042, 0.042);
          if (barDist < aa) {
            const a = 1 - smoothstep(-aa * 0.6, aa * 0.6, barDist);
            const bt = clamp((u + 0.44) / 0.88, 0, 1);
            col = blendPixel(col, 56 + 140 * bt, 224 + 25 * bt, 248, a * 0.92);
          }

          // 6. Optional unread notification dot for tray-icon-unread.png
          if (unreadDot) {
            const dotX = 0.58;
            const dotY = -0.58;
            const dDot = Math.hypot(u - dotX, v - dotY);
            if (dDot < 0.34 + aa) {
              const ringA = 1 - smoothstep(0.34 - aa * 0.6, 0.34 + aa * 0.6, dDot);
              col = blendPixel(col, 255, 255, 255, ringA);
            }
            if (dDot < 0.25 + aa) {
              const innerA = 1 - smoothstep(0.25 - aa * 0.6, 0.25 + aa * 0.6, dDot);
              col = blendPixel(col, 239, 68, 68, innerA);
            }
          }

          accR += col[0] * col[3] * sampleWeight;
          accG += col[1] * col[3] * sampleWeight;
          accB += col[2] * col[3] * sampleWeight;
          accA += col[3] * sampleWeight;
        }
      }

      const idx = (y * size + x) * 4;
      if (accA > 0) {
        buf[idx] = Math.round(clamp(accR / accA, 0, 255));
        buf[idx + 1] = Math.round(clamp(accG / accA, 0, 255));
        buf[idx + 2] = Math.round(clamp(accB / accA, 0, 255));
        buf[idx + 3] = Math.round(clamp(accA * 255, 0, 255));
      } else {
        buf[idx] = 0;
        buf[idx + 1] = 0;
        buf[idx + 2] = 0;
        buf[idx + 3] = 0;
      }
    }
  }
  return buf;
}

function generate() {
  console.log('Generating MailDesk MD monogram icons...');

  const png512 = encodePNG(512, 512, renderIconRGBA(512));
  fs.writeFileSync(path.join(ASSETS_DIR, 'icon.png'), png512);

  // Also write a 120x120 PNG specifically sized for Google Auth Platform Branding upload
  const png120 = encodePNG(120, 120, renderIconRGBA(120));
  fs.writeFileSync(path.join(ASSETS_DIR, 'icon-120.png'), png120);

  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const icoEntries = icoSizes.map((size) => ({
    size,
    png: encodePNG(size, size, renderIconRGBA(size)),
  }));
  fs.writeFileSync(path.join(ASSETS_DIR, 'icon.ico'), encodeICO(icoEntries));

  fs.writeFileSync(path.join(ASSETS_DIR, 'tray-icon.png'), encodePNG(32, 32, renderIconRGBA(32, { unreadDot: false })));
  fs.writeFileSync(path.join(ASSETS_DIR, 'tray-icon-unread.png'), encodePNG(32, 32, renderIconRGBA(32, { unreadDot: true })));

  console.log('Icons generated in:', ASSETS_DIR);
}

generate();
