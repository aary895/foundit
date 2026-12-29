import mongoose from 'mongoose';
import { config } from '../config.js';
import { JsonStore } from './jsonStore.js';
import { MongoModels } from './mongoModels.js';

class MongoStore {
  constructor() {
    this.mode = 'mongodb';
  }

  _clean(doc) {
    if (!doc) return null;
    const obj = doc.toObject ? doc.toObject() : { ...doc };
    delete obj._id;
    return obj;
  }

  _buildQuery(filter = {}) {
    const q = {};
    for (const [k, v] of Object.entries(filter)) {
      if (v && typeof v === 'object' && '$contains' in v) {
        q[k] = v.$contains;
      } else {
        q[k] = v;
      }
    }
    return q;
  }

  async find(collection, filter = {}) {
    const docs = await MongoModels[collection].find(this._buildQuery(filter)).lean();
    return docs.map((d) => this._clean(d));
  }

  async findOne(collection, filter = {}) {
    const doc = await MongoModels[collection].findOne(this._buildQuery(filter)).lean();
    return this._clean(doc);
  }

  async insert(collection, doc) {
    const created = await MongoModels[collection].create(doc);
    return this._clean(created);
  }

  async insertMany(collection, docs) {
    const created = await MongoModels[collection].insertMany(docs);
    return created.map((d) => this._clean(d));
  }

  async updateOne(collection, filter, patch) {
    const updated = await MongoModels[collection]
      .findOneAndUpdate(this._buildQuery(filter), { $set: patch }, { new: true })
      .lean();
    return this._clean(updated);
  }

  async deleteOne(collection, filter) {
    const res = await MongoModels[collection].deleteOne(this._buildQuery(filter));
    return res.deletedCount > 0;
  }

  async count(collection, filter = {}) {
    return MongoModels[collection].countDocuments(this._buildQuery(filter));
  }
}

let dbInstance = null;

export async function initDatabase() {
  if (dbInstance) return dbInstance;
  if (config.mongodbUri) {
    try {
      await mongoose.connect(config.mongodbUri, { serverSelectionTimeoutMS: 5000 });
      console.log('[DB] Connected to MongoDB via MONGODB_URI');
      dbInstance = new MongoStore();
      return dbInstance;
    } catch (err) {
      console.warn('[DB] MongoDB connection failed, falling back to local JSON store:', err.message);
    }
  }
  console.log('[DB] Using persistent local JSON store (set MONGODB_URI in server/.env for MongoDB)');
  dbInstance = new JsonStore();
  return dbInstance;
}

export function getDb() {
  if (!dbInstance) throw new Error('Database has not been initialized yet.');
  return dbInstance;
}
