import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';
import { getDb } from '../db/index.js';
import { compareImageFeatures } from './imageFeatures.js';
import { sendUserNotification } from './fcmAdapter.js';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'from', 'that', 'this', 'have', 'was', 'were',
  'lost', 'found', 'item', 'inside', 'left', 'very', 'small', 'large', 'please', 'help',
  'been', 'into', 'your', 'about', 'around', 'there', 'here', 'area', 'color', 'colour',
]);

function tokenize(text = '') {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

function textCosineSimilarity(textA, textB) {
  const tokensA = tokenize(textA);
  const tokensB = tokenize(textB);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const freqA = {};
  const freqB = {};
  for (const t of tokensA) freqA[t] = (freqA[t] || 0) + 1;
  for (const t of tokensB) freqB[t] = (freqB[t] || 0) + 1;

  const vocab = new Set([...Object.keys(freqA), ...Object.keys(freqB)]);
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (const w of vocab) {
    const a = freqA[w] || 0;
    const b = freqB[w] || 0;
    dot += a * b;
    magA += a * a;
    magB += b * b;
  }
  return magA && magB ? dot / (Math.sqrt(magA) * Math.sqrt(magB)) : 0;
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  if ([lat1, lng1, lat2, lng2].some((v) => typeof v !== 'number' || Number.isNaN(v))) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeLocalScore(lostItem, foundItem) {
  const hasBothImages = Boolean(lostItem.imageFeatures && foundItem.imageFeatures);
  const rawImageSim = hasBothImages ? compareImageFeatures(lostItem.imageFeatures, foundItem.imageFeatures) : null;

  const combinedTextA = `${lostItem.title} ${lostItem.description} ${lostItem.brand || ''} ${lostItem.color || ''} ${(lostItem.tags || []).join(' ')}`;
  const combinedTextB = `${foundItem.title} ${foundItem.description} ${foundItem.brand || ''} ${foundItem.color || ''} ${(foundItem.tags || []).join(' ')}`;
  const textSim = textCosineSimilarity(combinedTextA, combinedTextB);

  const categorySim = lostItem.category.toLowerCase() === foundItem.category.toLowerCase() ? 1 : 0;

  const colorA = (lostItem.color || '').trim().toLowerCase();
  const colorB = (foundItem.color || '').trim().toLowerCase();
  let colorSim = 0.25;
  if (colorA && colorB) {
    colorSim = colorA === colorB ? 1 : (colorA.includes(colorB) || colorB.includes(colorA) ? 0.7 : 0);
  }

  const brandA = (lostItem.brand || '').trim().toLowerCase();
  const brandB = (foundItem.brand || '').trim().toLowerCase();
  let brandSim = 0.3;
  if (brandA && brandB) {
    brandSim = brandA === brandB ? 1 : (brandA.includes(brandB) || brandB.includes(brandA) ? 0.75 : 0);
  }

  const distKm = haversineKm(
    lostItem.location?.lat,
    lostItem.location?.lng,
    foundItem.location?.lat,
    foundItem.location?.lng
  );
  let locationSim = 0.3;
  if (distKm !== null) {
    if (distKm <= 0.5) locationSim = 1.0;
    else if (distKm <= 2) locationSim = 0.88;
    else if (distKm <= 5) locationSim = 0.7;
    else if (distKm <= 15) locationSim = 0.45;
    else if (distKm <= 40) locationSim = 0.25;
    else locationSim = 0.08;
  } else if (
    lostItem.location?.name &&
    foundItem.location?.name &&
    textCosineSimilarity(lostItem.location.name, foundItem.location.name) > 0.3
  ) {
    locationSim = 0.72;
  }

  const dateA = new Date(lostItem.dateOccurred || lostItem.createdAt).getTime();
  const dateB = new Date(foundItem.dateOccurred || foundItem.createdAt).getTime();
  const diffDays = Number.isFinite(dateA) && Number.isFinite(dateB) ? Math.abs(dateA - dateB) / 86400000 : 14;
  let dateSim = 0.2;
  if (diffDays <= 1) dateSim = 1.0;
  else if (diffDays <= 3) dateSim = 0.85;
  else if (diffDays <= 7) dateSim = 0.65;
  else if (diffDays <= 14) dateSim = 0.45;
  else if (diffDays <= 30) dateSim = 0.25;

  // Dynamic weights if one or both reports lack an image
  const weights = hasBothImages
    ? { visual: 0.28, text: 0.22, category: 0.16, color: 0.1, brand: 0.08, location: 0.11, date: 0.05 }
    : { visual: 0.0, text: 0.34, category: 0.22, color: 0.12, brand: 0.1, location: 0.15, date: 0.07 };

  const weighted =
    (rawImageSim ?? 0) * weights.visual +
    textSim * weights.text +
    categorySim * weights.category +
    colorSim * weights.color +
    brandSim * weights.brand +
    locationSim * weights.location +
    dateSim * weights.date;

  const score = Math.round(Math.max(0, Math.min(100, weighted * 100)));
  const confidence = score >= 72 ? 'High' : score >= 48 ? 'Medium' : 'Low';

  return {
    score,
    confidence,
    engine: 'foundit-hybrid-js',
    distanceKm: distKm !== null ? Number(distKm.toFixed(2)) : null,
    breakdown: {
      visual: rawImageSim !== null ? Math.round(rawImageSim * 100) : null,
      text: Math.round(textSim * 100),
      category: Math.round(categorySim * 100),
      color: Math.round(colorSim * 100),
      brand: Math.round(brandSim * 100),
      location: Math.round(locationSim * 100),
      date: Math.round(dateSim * 100),
    },
  };
}

async function tryPythonAiService(lostItem, foundItem) {
  if (!config.aiServiceUrl) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 900);
  try {
    const res = await fetch(`${config.aiServiceUrl}/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lostItem, foundItem }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (typeof data.score !== 'number') return null;
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function scorePair(lostItem, foundItem) {
  const pyResult = await tryPythonAiService(lostItem, foundItem);
  if (pyResult) return pyResult;
  return computeLocalScore(lostItem, foundItem);
}

export async function recomputeAllMatchesForItem(item, { notify = true } = {}) {
  const db = getDb();
  if (!item || item.status !== 'active') return [];

  const oppositeType = item.type === 'lost' ? 'found' : 'lost';
  const candidates = await db.find('items', { type: oppositeType, status: 'active' });
  const createdOrUpdated = [];

  for (const candidate of candidates) {
    if (candidate.userId === item.userId) continue;

    const lostItem = item.type === 'lost' ? item : candidate;
    const foundItem = item.type === 'found' ? item : candidate;
    const result = await scorePair(lostItem, foundItem);

    if (result.score < 38) continue;

    const existing = await db.findOne('matches', {
      lostItemId: lostItem.id,
      foundItemId: foundItem.id,
    });

    if (existing) {
      const updated = await db.updateOne(
        'matches',
        { id: existing.id },
        {
          score: result.score,
          confidence: result.confidence,
          breakdown: result.breakdown,
          engine: result.engine,
          distanceKm: result.distanceKm ?? null,
        }
      );
      createdOrUpdated.push(updated);
    } else {
      const newMatch = {
        id: `match-${uuidv4().slice(0, 8)}`,
        lostItemId: lostItem.id,
        foundItemId: foundItem.id,
        score: result.score,
        confidence: result.confidence,
        breakdown: result.breakdown,
        distanceKm: result.distanceKm ?? null,
        engine: result.engine,
        status: 'suggested',
        feedbackBy: {},
        createdAt: new Date().toISOString(),
      };
      await db.insert('matches', newMatch);
      createdOrUpdated.push(newMatch);

      if (notify && result.score >= 52) {
        await sendUserNotification({
          userId: lostItem.userId,
          type: 'match',
          title: `${result.confidence}-Confidence AI Match (${result.score}%)`,
          body: `"${foundItem.title}" may match your lost "${lostItem.title}".`,
          link: '/matches',
        });
        await sendUserNotification({
          userId: foundItem.userId,
          type: 'match',
          title: `Potential Owner Match (${result.score}%)`,
          body: `Your found "${foundItem.title}" may belong to someone who lost "${lostItem.title}".`,
          link: '/matches',
        });
      }
    }
  }

  return createdOrUpdated;
}

export async function findPotentialDuplicates(draft) {
  const db = getDb();
  const sameTypeItems = await db.find('items', { type: draft.type, status: 'active' });
  const results = [];
  for (const item of sameTypeItems) {
    const score = computeLocalScore(draft, item);
    if (score.score >= 58) {
      results.push({
        id: item.id,
        title: item.title,
        locationName: item.location?.name || '',
        dateOccurred: item.dateOccurred,
        similarity: score.score,
        imageUrl: item.imageUrl,
      });
    }
  }
  return results.sort((a, b) => b.similarity - a.similarity).slice(0, 3);
}
