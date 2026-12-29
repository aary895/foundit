import fs from 'fs';
import path from 'path';
import { config } from '../config.js';

const COLLECTIONS = ['users', 'items', 'matches', 'conversations', 'messages', 'notifications', 'adminLogs'];

export class JsonStore {
  constructor() {
    this.mode = 'json';
    this.filePath = path.join(config.dataDir, 'foundit-db.json');
    this.data = Object.fromEntries(COLLECTIONS.map((c) => [c, []]));
    this._ensureLoaded();
  }

  _ensureLoaded() {
    fs.mkdirSync(config.dataDir, { recursive: true });
    if (fs.existsSync(this.filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        for (const col of COLLECTIONS) {
          this.data[col] = Array.isArray(parsed[col]) ? parsed[col] : [];
        }
      } catch (err) {
        console.error('[DB] Failed to read JSON store, starting fresh:', err.message);
      }
    } else {
      this._persist();
    }
  }

  _persist() {
    fs.mkdirSync(config.dataDir, { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  _matchesFilter(doc, filter = {}) {
    return Object.entries(filter).every(([key, value]) => {
      if (value === undefined) return true;
      const docVal = key.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), doc);
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        if ('$in' in value) return value.$in.includes(docVal);
        if ('$ne' in value) return docVal !== value.$ne;
        if ('$contains' in value) return Array.isArray(docVal) && docVal.includes(value.$contains);
      }
      if (Array.isArray(docVal) && !Array.isArray(value)) {
        return docVal.includes(value);
      }
      return docVal === value;
    });
  }

  async find(collection, filter = {}) {
    return (this.data[collection] || [])
      .filter((doc) => this._matchesFilter(doc, filter))
      .map((doc) => structuredClone(doc));
  }

  async findOne(collection, filter = {}) {
    const found = (this.data[collection] || []).find((doc) => this._matchesFilter(doc, filter));
    return found ? structuredClone(found) : null;
  }

  async insert(collection, doc) {
    if (!this.data[collection]) this.data[collection] = [];
    const copy = structuredClone(doc);
    this.data[collection].push(copy);
    this._persist();
    return structuredClone(copy);
  }

  async insertMany(collection, docs) {
    if (!this.data[collection]) this.data[collection] = [];
    const copies = docs.map((d) => structuredClone(d));
    this.data[collection].push(...copies);
    this._persist();
    return copies.map((d) => structuredClone(d));
  }

  async updateOne(collection, filter, patch) {
    const arr = this.data[collection] || [];
    const idx = arr.findIndex((doc) => this._matchesFilter(doc, filter));
    if (idx === -1) return null;
    arr[idx] = { ...arr[idx], ...structuredClone(patch) };
    this._persist();
    return structuredClone(arr[idx]);
  }

  async deleteOne(collection, filter) {
    const arr = this.data[collection] || [];
    const idx = arr.findIndex((doc) => this._matchesFilter(doc, filter));
    if (idx === -1) return false;
    arr.splice(idx, 1);
    this._persist();
    return true;
  }

  async count(collection, filter = {}) {
    return (this.data[collection] || []).filter((doc) => this._matchesFilter(doc, filter)).length;
  }
}
