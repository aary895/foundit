// Pure-Node crisp PNG icon generator for FOUNDIT! (zero native deps)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const t = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function inRoundedRect(x, y, size, r) {
  const pad = 0;
  const cx = Math.max(pad + r, Math.min(size - pad - r, x));
  const cy = Math.max(pad + r, Math.min(size - pad - r, y));
  return Math.hypot(x - cx, y - cy) <= r;
}

function samplePixel(u, v, maskable) {
  // u, v in [0, 1]
  // Background: Deep Navy (#0F2537) with subtle teal radial glow at top-right
  if (!maskable && !inRoundedRect(u, v, 1, 0.22)) {
    return [0, 0, 0, 0];
  }
  const glow = Math.max(0, 1 - Math.hypot(u - 0.82, v - 0.18) * 1.45);
  let r = 15 + glow * 10;
  let g = 37 + glow * 52;
  let b = 55 + glow * 45;

  // Map coordinates into centered 32x32 design space
  const scale = maskable ? 0.68 : 0.78;
  const x = 16 + (u - 0.5) * (32 / scale);
  const y = 16 + (v - 0.5) * (32 / scale);

  // Pin outline: smooth rounded circle meeting tapered tail at tangent points
  const dHead = Math.hypot(x - 16, y - 12.6);
  const ringDist = Math.abs(dHead - 7.3);
  const tailLeft = distToSegment(x, y, 9.6, 16.2, 16, 26.2);
  const tailRight = distToSegment(x, y, 22.4, 16.2, 16, 26.2);
  const pinStroke = y <= 16.2 ? ringDist : Math.min(tailLeft, tailRight);

  if (pinStroke <= 1.65) {
    // Crisp white pin stroke
    r = 255; g = 255; b = 255;
  }

  // Inner teal radar dot (#2DD4BF)
  if (dHead <= 3.7) {
    r = 45; g = 212; b = 191;
  }

  // Coral spark (#FB923C) at top-right
  if (distToSegment(x, y, 22.2, 6.2, 25.4, 3.0) <= 1.25) {
    r = 251; g = 146; b = 60;
  }
  if (Math.hypot(x - 25.8, y - 7.5) <= 1.1) {
    r = 251; g = 146; b = 60;
  }

  return [Math.round(r), Math.round(g), Math.round(b), 255];
}

function generateIcon(size, outPath, maskable = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = 2; // 2x2 supersampling for crisp edges
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rr = 0, gg = 0, bb = 0, aa = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (x + (sx + 0.5) / ss) / size;
          const v = (y + (sy + 0.5) / ss) / size;
          const [r, g, b, a] = samplePixel(u, v, maskable);
          rr += r; gg += g; bb += b; aa += a;
        }
      }
      const n = ss * ss;
      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(rr / n);
      rgba[idx + 1] = Math.round(gg / n);
      rgba[idx + 2] = Math.round(bb / n);
      rgba[idx + 3] = Math.round(aa / n);
    }
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, encodePng(size, size, rgba));
  console.log(`Generated ${outPath} (${size}x${size})`);
}

const root = path.resolve(__dirname, '..');
generateIcon(192, path.join(root, 'client/public/icons/icon-192.png'), false);
generateIcon(512, path.join(root, 'client/public/icons/icon-512.png'), false);
generateIcon(512, path.join(root, 'client/public/icons/icon-maskable.png'), true);
generateIcon(180, path.join(root, 'client/public/icons/apple-touch-icon.png'), true);
generateIcon(512, path.join(root, 'desktop/icon.png'), false);
