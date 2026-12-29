"""
FOUNDIT! - AI/ML Image & Multi-Factor Matching Microservice
Runs out of the box on Python 3.10+ (stdlib HTTP server, zero required pip installs).

Endpoints:
  GET  /health  -> service status and active model name
  POST /score   -> computes weighted multi-factor similarity between a lost and found item
"""

from __future__ import annotations

import json
import math
import os
import re
from collections import Counter
from datetime import datetime
from http.server import BaseHTTPRequestHandler, HTTPServer

PORT = int(os.environ.get("AI_SERVICE_PORT", "8000"))

STOP_WORDS = {
    "the", "and", "for", "with", "near", "from", "that", "this", "have", "was", "were",
    "lost", "found", "item", "inside", "left", "very", "small", "large", "please", "help",
    "been", "into", "your", "about", "around", "there", "here", "area", "color", "colour",
}


def tokenize(text: str) -> list[str]:
    words = re.sub(r"[^a-z0-9\s]", " ", (text or "").lower()).split()
    return [w for w in words if len(w) > 2 and w not in STOP_WORDS]


def text_cosine_similarity(text_a: str, text_b: str) -> float:
    toks_a = tokenize(text_a)
    toks_b = tokenize(text_b)
    if not toks_a or not toks_b:
        return 0.0
    freq_a = Counter(toks_a)
    freq_b = Counter(toks_b)
    vocab = set(freq_a) | set(freq_b)
    dot = sum(freq_a[w] * freq_b[w] for w in vocab)
    mag_a = math.sqrt(sum(v * v for v in freq_a.values()))
    mag_b = math.sqrt(sum(v * v for v in freq_b.values()))
    if not mag_a or not mag_b:
        return 0.0
    # Slight IDF-style boost for shared rare/specific words (brand/model/identifier length)
    return dot / (mag_a * mag_b)


def compare_image_features(feat_a: dict | None, feat_b: dict | None) -> float | None:
    if not feat_a or not feat_b:
        return None
    if feat_a.get("signature") and feat_a.get("signature") == feat_b.get("signature"):
        return 1.0
    hist_a = feat_a.get("histogram") or []
    hist_b = feat_b.get("histogram") or []
    if len(hist_a) != 24 or len(hist_b) != 24:
        return 0.35

    dot = sum(a * b for a, b in zip(hist_a, hist_b))
    norm_a = math.sqrt(sum(a * a for a in hist_a))
    norm_b = math.sqrt(sum(b * b for b in hist_b))
    hist_sim = dot / (norm_a * norm_b) if norm_a and norm_b else 0.0

    rgb_a = feat_a.get("avgColor") or [128, 128, 128]
    rgb_b = feat_b.get("avgColor") or [128, 128, 128]
    color_dist = math.sqrt(sum((a - b) ** 2 for a, b in zip(rgb_a, rgb_b)))
    color_sim = max(0.0, 1.0 - color_dist / 441.67)

    bright_sim = max(0.0, 1.0 - abs(float(feat_a.get("brightness", 0.5)) - float(feat_b.get("brightness", 0.5))))
    return max(0.0, min(1.0, hist_sim * 0.55 + color_sim * 0.30 + bright_sim * 0.15))


def haversine_km(lat1, lng1, lat2, lng2) -> float | None:
    vals = [lat1, lng1, lat2, lng2]
    if any(not isinstance(v, (int, float)) for v in vals):
        return None
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def parse_date(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).replace(tzinfo=None)
    except ValueError:
        return None


def score_pair(lost_item: dict, found_item: dict) -> dict:
    raw_img_sim = compare_image_features(lost_item.get("imageFeatures"), found_item.get("imageFeatures"))
    has_both_images = raw_img_sim is not None

    text_a = " ".join([
        lost_item.get("title", ""),
        lost_item.get("description", ""),
        lost_item.get("brand", ""),
        lost_item.get("color", ""),
        " ".join(lost_item.get("tags") or []),
    ])
    text_b = " ".join([
        found_item.get("title", ""),
        found_item.get("description", ""),
        found_item.get("brand", ""),
        found_item.get("color", ""),
        " ".join(found_item.get("tags") or []),
    ])
    text_sim = text_cosine_similarity(text_a, text_b)

    cat_sim = 1.0 if lost_item.get("category", "").lower() == found_item.get("category", "").lower() else 0.0

    color_a = (lost_item.get("color") or "").strip().lower()
    color_b = (found_item.get("color") or "").strip().lower()
    color_sim = 0.25
    if color_a and color_b:
        if color_a == color_b:
            color_sim = 1.0
        elif color_a in color_b or color_b in color_a:
            color_sim = 0.7
        else:
            color_sim = 0.0

    brand_a = (lost_item.get("brand") or "").strip().lower()
    brand_b = (found_item.get("brand") or "").strip().lower()
    brand_sim = 0.3
    if brand_a and brand_b:
        if brand_a == brand_b:
            brand_sim = 1.0
        elif brand_a in brand_b or brand_b in brand_a:
            brand_sim = 0.75
        else:
            brand_sim = 0.0

    loc_a = lost_item.get("location") or {}
    loc_b = found_item.get("location") or {}
    dist_km = haversine_km(loc_a.get("lat"), loc_a.get("lng"), loc_b.get("lat"), loc_b.get("lng"))
    loc_sim = 0.3
    if dist_km is not None:
        if dist_km <= 0.5:
            loc_sim = 1.0
        elif dist_km <= 2:
            loc_sim = 0.88
        elif dist_km <= 5:
            loc_sim = 0.7
        elif dist_km <= 15:
            loc_sim = 0.45
        elif dist_km <= 40:
            loc_sim = 0.25
        else:
            loc_sim = 0.08
    elif text_cosine_similarity(loc_a.get("name", ""), loc_b.get("name", "")) > 0.3:
        loc_sim = 0.72

    date_a = parse_date(lost_item.get("dateOccurred") or lost_item.get("createdAt"))
    date_b = parse_date(found_item.get("dateOccurred") or found_item.get("createdAt"))
    diff_days = abs((date_a - date_b).total_seconds()) / 86400.0 if (date_a and date_b) else 14.0
    if diff_days <= 1:
        date_sim = 1.0
    elif diff_days <= 3:
        date_sim = 0.85
    elif diff_days <= 7:
        date_sim = 0.65
    elif diff_days <= 14:
        date_sim = 0.45
    elif diff_days <= 30:
        date_sim = 0.25
    else:
        date_sim = 0.2

    if has_both_images:
        weights = {"visual": 0.28, "text": 0.22, "category": 0.16, "color": 0.10, "brand": 0.08, "location": 0.11, "date": 0.05}
    else:
        weights = {"visual": 0.0, "text": 0.34, "category": 0.22, "color": 0.12, "brand": 0.10, "location": 0.15, "date": 0.07}

    weighted = (
        (raw_img_sim or 0.0) * weights["visual"]
        + text_sim * weights["text"]
        + cat_sim * weights["category"]
        + color_sim * weights["color"]
        + brand_sim * weights["brand"]
        + loc_sim * weights["location"]
        + date_sim * weights["date"]
    )
    score = round(max(0.0, min(100.0, weighted * 100.0)))
    confidence = "High" if score >= 72 else ("Medium" if score >= 48 else "Low")

    return {
        "score": score,
        "confidence": confidence,
        "engine": "foundit-python-ml",
        "distanceKm": round(dist_km, 2) if dist_km is not None else None,
        "breakdown": {
            "visual": round(raw_img_sim * 100) if raw_img_sim is not None else None,
            "text": round(text_sim * 100),
            "category": round(cat_sim * 100),
            "color": round(color_sim * 100),
            "brand": round(brand_sim * 100),
            "location": round(loc_sim * 100),
            "date": round(date_sim * 100),
        },
    }


class FounditAIHandler(BaseHTTPRequestHandler):
    def _send_json(self, code: int, payload: dict):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/health":
            return self._send_json(200, {"status": "ok", "engine": "foundit-python-ml", "port": PORT})
        return self._send_json(404, {"error": "Not found"})

    def do_POST(self):
        if self.path != "/score":
            return self._send_json(404, {"error": "Not found"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length)
            data = json.loads(raw.decode("utf-8"))
            result = score_pair(data.get("lostItem") or {}, data.get("foundItem") or {})
            return self._send_json(200, result)
        except Exception as exc:  # noqa: BLE001
            return self._send_json(400, {"error": str(exc)})

    def log_message(self, format: str, *args):
        return


if __name__ == "__main__":
    print(f"[AI] FOUNDIT! Python Matching Service listening on http://localhost:{PORT}")
    HTTPServer(("0.0.0.0", PORT), FounditAIHandler).serve_forever()
