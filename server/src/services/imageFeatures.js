import fs from 'fs';
import crypto from 'crypto';

function hexToRgb(hex) {
  let clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  if (clean.length !== 6) return null;
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return null;
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHistogram(rgbList) {
  const rBins = new Array(8).fill(0);
  const gBins = new Array(8).fill(0);
  const bBins = new Array(8).fill(0);
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let lumSum = 0;
  let count = 0;

  for (const [r, g, b] of rgbList) {
    rBins[Math.min(7, Math.floor(r / 32))] += 1;
    gBins[Math.min(7, Math.floor(g / 32))] += 1;
    bBins[Math.min(7, Math.floor(b / 32))] += 1;
    rSum += r;
    gSum += g;
    bSum += b;
    lumSum += 0.299 * r + 0.587 * g + 0.114 * b;
    count += 1;
  }

  if (count === 0) {
    return { histogram: new Array(24).fill(0), avgColor: [128, 128, 128], brightness: 0.5 };
  }

  const histogram = [...rBins, ...gBins, ...bBins].map((v) => Number((v / count).toFixed(4)));
  const avgColor = [Math.round(rSum / count), Math.round(gSum / count), Math.round(bSum / count)];
  const brightness = Number((lumSum / (count * 255)).toFixed(4));
  return { histogram, avgColor, brightness };
}

export async function extractImageFeatures(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    const buffer = fs.readFileSync(filePath);
    const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
    const isSvg = filePath.toLowerCase().endsWith('.svg');

    if (isSvg) {
      const text = buffer.toString('utf8');
      const hexMatches = text.match(/#[0-9a-fA-F]{3,6}\b/g) || [];
      const rgbList = hexMatches.map(hexToRgb).filter(Boolean);
      const { histogram, avgColor, brightness } = rgbToHistogram(rgbList);
      return {
        format: 'svg',
        fileSize: buffer.length,
        signature: hash,
        histogram,
        avgColor,
        brightness,
        dominantHex: `#${avgColor.map((v) => v.toString(16).padStart(2, '0')).join('')}`,
      };
    }

    // For raster uploads (PNG/JPG/WEBP), compute a deterministic sampled RGB-triplet histogram
    // and structural byte signature without native C++ dependencies.
    const sampleCount = Math.min(2000, Math.floor(buffer.length / 3));
    const step = Math.max(1, Math.floor((buffer.length - 3) / Math.max(1, sampleCount)));
    const rgbList = [];
    for (let i = 0; i < buffer.length - 3 && rgbList.length < sampleCount; i += step) {
      rgbList.push([buffer[i], buffer[i + 1], buffer[i + 2]]);
    }
    const { histogram, avgColor, brightness } = rgbToHistogram(rgbList);
    return {
      format: 'raster',
      fileSize: buffer.length,
      signature: hash,
      histogram,
      avgColor,
      brightness,
      dominantHex: `#${avgColor.map((v) => v.toString(16).padStart(2, '0')).join('')}`,
    };
  } catch (err) {
    console.warn('[ImageFeatures] Failed to extract features:', err.message);
    return null;
  }
}

export function compareImageFeatures(featA, featB) {
  if (!featA || !featB) return null;
  if (featA.signature && featB.signature && featA.signature === featB.signature) {
    return 1.0;
  }
  const histA = featA.histogram || [];
  const histB = featB.histogram || [];
  if (histA.length !== 24 || histB.length !== 24) return 0.35;

  // Cosine similarity on normalized 24-bin color histogram
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < 24; i += 1) {
    dot += histA[i] * histB[i];
    normA += histA[i] * histA[i];
    normB += histB[i] * histB[i];
  }
  const histSim = normA && normB ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;

  // Average RGB distance similarity
  const [r1, g1, b1] = featA.avgColor || [128, 128, 128];
  const [r2, g2, b2] = featB.avgColor || [128, 128, 128];
  const colorDist = Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
  const colorSim = Math.max(0, 1 - colorDist / 441.67);

  // Brightness similarity
  const brightSim = Math.max(0, 1 - Math.abs((featA.brightness ?? 0.5) - (featB.brightness ?? 0.5)));

  const combined = histSim * 0.55 + colorSim * 0.3 + brightSim * 0.15;
  return Number(Math.max(0, Math.min(1, combined)).toFixed(4));
}
