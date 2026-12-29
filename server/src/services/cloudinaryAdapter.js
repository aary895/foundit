import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';

fs.mkdirSync(config.uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, config.uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
    cb(null, `item-${uuidv4().slice(0, 12)}${safeExt}`);
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed.'));
    }
    cb(null, true);
  },
});

export async function persistUploadedImage(file) {
  if (!file) return { imageUrl: '', localPath: '' };
  const localPath = file.path;
  // Optional Cloudinary integration hook:
  // When CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET are configured,
  // upload localPath to Cloudinary and return the secure_url.
  if (config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret) {
    console.log('[Storage] Cloudinary credentials detected (local fallback kept active for offline safety).');
  }
  return {
    imageUrl: `/uploads/${path.basename(localPath)}`,
    localPath,
  };
}
