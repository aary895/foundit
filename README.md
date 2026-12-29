# FOUNDIT! — AI-Powered Smart Lost and Found Platform

FOUNDIT! is a full-stack, modular, privacy-first Lost and Found platform built with:

- **Frontend (`client/`)**: React.js + Vite + Tailwind CSS + Leaflet (with **Mappls / MapmyIndia** integration hook via `VITE_MAPPLS_API_KEY`) + Socket.IO client
- **Backend (`server/`)**: Node.js + Express.js + Socket.IO + JWT Auth + RBAC Admin System
- **Database**: **MongoDB (Mongoose)** ready via `MONGODB_URI`, with automatic fallback to a persistent local JSON file store (`server/data/foundit-db.json`) so it runs immediately with zero setup
- **AI/ML Matching Service (`ai-service/`)**: Standalone Python multi-factor similarity service (`ai-service/app.py`) scoring visual features, text descriptions, category, colour, brand, date, and Haversine distance (with automatic JS fallback if Python isn't running)

## Quick Start

```bash
# 1. Install dependencies (server + client)
npm run install:all

# 2. Start all three services (Python AI + Node API + React UI)
npm run start:all
```

Or run individually in separate terminals:
```bash
npm run start:ai      # http://localhost:8000 (Python AI matcher)
npm run start:server  # http://localhost:5000 (Express + Socket.IO API)
npm run dev:client    # http://localhost:5173 (React web app)
```

## Demo Accounts (Seeded Automatically)

| Role | Email | Password |
| :--- | :--- | :--- |
| Super Admin | `superadmin@foundit.app` | `SuperAdmin@2026` |
| Admin | `admin@foundit.app` | `Admin@2026` |
| Standard User | `riya@foundit.app` | `Foundit@123` |
| Standard User | `kabir@foundit.app` | `Foundit@123` |

## Key Features Implemented

- **Lost & Found Reporting**: Mobile camera capture (`capture="environment"`), gallery upload, text-only reporting, colour/brand tags, sensitive-item privacy masking, ownership verification questions, and real-time duplicate detection.
- **AI Multi-Factor Matching**: Visual color/brightness/hash signature + cosine text similarity + category + colour + brand + geospatial distance + date proximity with 7-factor breakdown and user feedback (`Looks Like a Match` / `Not a Match`).
- **Interactive Mapping (Mappls Ready)**: Interactive map pin selection, landmark search, GPS current location, manual entry fallback, and browse-mode map with colour-coded pins.
- **Private 1-to-1 Real-Time Chat**: Socket.IO instant messaging, ownership claim verification answers, opt-in private contact sharing (email/phone hidden by default), and one-click **"Returned to Owner"** archiving.
- **Restricted Admin Dashboard**: Strictly protected RBAC routes for up to **7 authorized administrators**, analytics overview, report moderation, user suspension/activation, super-admin seat & permission management, and immutable audit logs.

## Optional External Integrations (`.env.example`)

Copy `.env.example` into `server/.env` and/or `client/.env` to connect:
- `MONGODB_URI` — MongoDB Atlas or local MongoDB
- `VITE_MAPPLS_API_KEY` — Mappls (MapmyIndia) Maps SDK
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` — Cloud image storage
- `FCM_ENABLED=true` + Firebase service account — Push notifications

## Future Roadmap Notes

- Plug a React Native mobile client into the same `/api` and Socket.IO endpoints.
- Swap `ai-service/app.py`'s stdlib feature scorer for CLIP/ResNet image embeddings and Sentence-BERT text embeddings (`ai-service/requirements.txt`).
- Add multilingual UI, voice-based item reporting, and institutional lost-and-found desk SSO.
