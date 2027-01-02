import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const generatedDevSecret = crypto.randomBytes(32).toString('hex');

export const config = {
  port: Number(process.env.PORT || 5000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret:
    process.env.JWT_SECRET ||
    `foundit-dev-${process.env.NODE_ENV === 'production' ? generatedDevSecret : 'local-secret-change-in-prod-2026'}`,
  mongodbUri: process.env.MONGODB_URI || '',
  adminMongodbUri: process.env.ADMIN_MONGODB_URI || '',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://localhost:8000',
  uploadsDir: process.env.FOUNDIT_UPLOADS_DIR || path.resolve(__dirname, '../uploads'),
  dataDir: process.env.FOUNDIT_DATA_DIR || path.resolve(__dirname, '../data'),
  maxAdmins: 4, // 1 Super Admin (owner) + up to 3 additional admins added by Super Admin
  superAdmin: {
    name: process.env.SUPER_ADMIN_NAME || 'FOUNDIT! Owner (Super Admin)',
    email: (process.env.SUPER_ADMIN_EMAIL || 'superadmin@foundit.app').toLowerCase(),
    phone: process.env.SUPER_ADMIN_PHONE || '+919999999999',
    password: process.env.SUPER_ADMIN_PASSWORD || 'SuperAdmin@2026',
  },
  sms: {
    twilioSid: process.env.TWILIO_ACCOUNT_SID || '',
    twilioToken: process.env.TWILIO_AUTH_TOKEN || '',
    twilioFrom: process.env.TWILIO_PHONE_NUMBER || '',
    fast2smsKey: process.env.FAST2SMS_API_KEY || '',
    msg91Key: process.env.MSG91_AUTH_KEY || '',
    msg91TemplateId: process.env.MSG91_TEMPLATE_ID || '',
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  fcmEnabled: process.env.FCM_ENABLED === 'true',
};
