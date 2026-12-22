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
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter None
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

// --- Multi-size Windows ICO encoder (embeds PNG entries) ---
function encodeICO(entries) {
  // entries: Array<{ size: number, png: Buffer }>
  const count = entries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;
  for (const { size, png } of entries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0; // palette
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.png)]);
}

// --- Anti-aliased SDF helper functions ---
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
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return outside + inside - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h);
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

// Render MailDesk icon at any size (with 2x supersampling for crisp edges)
function renderIconRGBA(size, options = {}) {
  const { unreadDot = false } = options;
  const buf = Buffer.alloc(size * size * 4);
  const ss = size <= 48 ? 4 : 2; // 4x supersampling for small icons, 2x for large
  const invSS = 1 / ss;
  const sampleWeight = 1 / (ss * ss);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let accR = 0;
      let accG = 0;
      let accB = 0;
      let accA = 0;

      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          // Normalized coordinates in [-1, 1]
          const u = ((x + (sx + 0.5) * invSS) / size) * 2 - 1;
          const v = ((y + (sy + 0.5) * invSS) / size) * 2 - 1;
          const aa = 2.0 / size;

          let col = [0, 0, 0, 0];

          // 1. Rounded squircle background with vibrant blue-indigo gradient
          const bgDist = sdRoundedBox(u, v, 0.90, 0.90, 0.28);
          if (bgDist < aa) {
            const alpha = 1 - smoothstep(-aa * 0.5, aa * 0.5, bgDist);
            const t = clamp((u * 0.35 + v * 0.65 + 1) * 0.5, 0, 1);
            // Rich modern cobalt -> royal blue
            const r = 37 + (29 - 37) * t;
            const g = 110 + (78 - 110) * t;
            const b = 245 + (216 - 245) * t;
            col = blendPixel(col, r, g, b, alpha);

            // Subtle top gloss highlight
            const gloss = clamp(1 - (v + 0.9) * 1.1, 0, 1) * 0.14;
            if (gloss > 0) {
              col = blendPixel(col, 255, 255, 255, gloss * alpha);
            }
          }

          // 2. Crisp white envelope body
          const envW = 0.56;
          const envH = 0.40;
          const envY = 0.04;
          const envDist = sdRoundedBox(u, v - envY, envW, envH, 0.10);

          // Soft drop shadow beneath envelope
          const shadowDist = sdRoundedBox(u, v - envY - 0.05, envW, envH, 0.10);
          if (shadowDist < 0.10 && bgDist < 0) {
            const shA = (1 - smoothstep(-0.02, 0.10, shadowDist)) * 0.22;
            col = blendPixel(col, 10, 24, 64, shA);
          }

          if (envDist < aa) {
            const envAlpha = 1 - smoothstep(-aa * 0.5, aa * 0.5, envDist);
            // Soft off-white vertical shading
            const shade = clamp((v - (envY - envH)) / (2 * envH), 0, 1);
            const r = 255 - shade * 12;
            const g = 255 - shade * 10;
            const b = 255 - shade * 4;
            col = blendPixel(col, r, g, b, envAlpha);

            // Subtle bottom fold lines inside envelope
            const leftBot = sdSegment(u, v, -envW + 0.04, envY + envH - 0.04, -0.08, envY + 0.02);
            const rightBot = sdSegment(u, v, envW - 0.04, envY + envH - 0.04, 0.08, envY + 0.02);
            const foldLine = Math.min(leftBot, rightBot);
            if (foldLine < 0.028) {
              const flA = (1 - smoothstep(0.012, 0.028, foldLine)) * 0.18 * envAlpha;
              col = blendPixel(col, 148, 163, 184, flA);
            }

            // 3. Vibrant coral-red V/M chevron flap across the top of the envelope
            const topY = envY - envH + 0.06;
            const leftX = -envW + 0.06;
            const rightX = envW - 0.06;
            const midY = envY + 0.12;

            const segL = sdSegment(u, v, leftX, topY, 0, midY);
            const segR = sdSegment(u, v, rightX, topY, 0, midY);
            const vStroke = Math.min(segL, segR);
            const strokeHalf = 0.075;
            if (vStroke < strokeHalf + aa) {
              const vAlpha = (1 - smoothstep(strokeHalf - aa * 0.6, strokeHalf + aa * 0.6, vStroke)) * envAlpha;
              const grad = clamp((u + 0.5) * 0.8, 0, 1);
              const cr = 239 + (244 - 239) * grad;
              const cg = 68 + (63 - 68) * grad;
              const cb = 68 + (94 - 68) * grad;
              col = blendPixel(col, cr, cg, cb, vAlpha);
            }
          }

          // 4. Optional unread dot (for tray-icon-unread.png)
          if (unreadDot) {
            const dotX = 0.56;
            const dotY = -0.56;
            const dDot = Math.hypot(u - dotX, v - dotY);
            // White outer ring
            const ringR = 0.36;
            if (dDot < ringR + aa) {
              const ringA = 1 - smoothstep(ringR - aa * 0.6, ringR + aa * 0.6, dDot);
              col = blendPixel(col, 255, 255, 255, ringA);
            }
            // Bright red inner circle
            const innerR = 0.26;
            if (dDot < innerR + aa) {
              const innerA = 1 - smoothstep(innerR - aa * 0.6, innerR + aa * 0.6, dDot);
              col = blendPixel(col, 239, 45, 45, innerA);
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
  console.log('Generating MailDesk icons...');

  // 512x512 master PNG
  const png512 = encodePNG(512, 512, renderIconRGBA(512));
  fs.writeFileSync(path.join(ASSETS_DIR, 'icon.png'), png512);

  // Multi-resolution Windows ICO (16, 24, 32, 48, 64, 128, 256)
  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const icoEntries = icoSizes.map((size) => ({
    size,
    png: encodePNG(size, size, renderIconRGBA(size)),
  }));
  const icoBuffer = encodeICO(icoEntries);
  fs.writeFileSync(path.join(ASSETS_DIR, 'icon.ico'), icoBuffer);

  // Tray icons (32x32 crisp for Windows DPI scaling)
  const trayNormal = encodePNG(32, 32, renderIconRGBA(32, { unreadDot: false }));
  fs.writeFileSync(path.join(ASSETS_DIR, 'tray-icon.png'), trayNormal);

  const trayUnread = encodePNG(32, 32, renderIconRGBA(32, { unreadDot: true }));
  fs.writeFileSync(path.join(ASSETS_DIR, 'tray-icon-unread.png'), trayUnread);

  console.log('Icons generated in:', ASSETS_DIR);
}

generate();
