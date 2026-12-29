import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    phone: { type: String, default: '' },
    organization: { type: String, default: '' },
    avatarColor: { type: String, default: '#0D9488' },
    role: { type: String, enum: ['user', 'admin', 'super_admin'], default: 'user' },
    adminPermissions: {
      manageReports: { type: Boolean, default: false },
      manageUsers: { type: Boolean, default: false },
      viewLogs: { type: Boolean, default: false },
      viewAnalytics: { type: Boolean, default: false },
      manageAdmins: { type: Boolean, default: false },
    },
    privacy: {
      shareEmail: { type: Boolean, default: false },
      sharePhone: { type: Boolean, default: false },
      showApproximateLocation: { type: Boolean, default: true },
      emailNotifications: { type: Boolean, default: true },
      matchNotifications: { type: Boolean, default: true },
      pushNotifications: { type: Boolean, default: true },
    },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false }
);

const itemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    reporterName: { type: String, required: true },
    type: { type: String, enum: ['lost', 'found'], required: true, index: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, required: true, index: true },
    color: { type: String, default: '' },
    brand: { type: String, default: '' },
    description: { type: String, required: true },
    dateOccurred: { type: String, required: true },
    location: {
      name: { type: String, required: true },
      address: { type: String, default: '' },
      areaType: { type: String, default: 'Public Place' },
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      source: { type: String, default: 'map' },
    },
    imageUrl: { type: String, default: '' },
    imageFeatures: { type: mongoose.Schema.Types.Mixed, default: null },
    sensitive: { type: Boolean, default: false },
    verificationQuestion: { type: String, default: '' },
    verificationHint: { type: String, default: '' },
    status: { type: String, enum: ['active', 'returned', 'removed', 'flagged'], default: 'active', index: true },
    returnedAt: { type: String, default: null },
    returnedToUserId: { type: String, default: null },
    flagReason: { type: String, default: '' },
    tags: [{ type: String }],
    views: { type: Number, default: 0 },
    createdAt: { type: String, default: () => new Date().toISOString() },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false }
);

const matchSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    lostItemId: { type: String, required: true, index: true },
    foundItemId: { type: String, required: true, index: true },
    score: { type: Number, required: true },
    confidence: { type: String, enum: ['High', 'Medium', 'Low'], required: true },
    breakdown: { type: mongoose.Schema.Types.Mixed, default: {} },
    engine: { type: String, default: 'foundit-hybrid-js' },
    status: { type: String, enum: ['suggested', 'confirmed', 'dismissed'], default: 'suggested' },
    feedbackBy: { type: mongoose.Schema.Types.Mixed, default: {} },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false }
);

const conversationSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    participants: [{ type: String, index: true }],
    itemId: { type: String, default: null },
    matchId: { type: String, default: null },
    contactSharedBy: [{ type: String }],
    claimStatus: { type: String, enum: ['none', 'pending', 'verified', 'rejected'], default: 'none' },
    claimAnswer: { type: String, default: '' },
    lastMessageAt: { type: String, default: () => new Date().toISOString() },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false }
);

const messageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    conversationId: { type: String, required: true, index: true },
    senderId: { type: String, required: true },
    text: { type: String, required: true },
    kind: { type: String, enum: ['text', 'system', 'claim', 'contact'], default: 'text' },
    readBy: [{ type: String }],
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false }
);

const notificationSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    type: { type: String, enum: ['match', 'message', 'claim', 'return', 'admin', 'report'], default: 'match' },
    title: { type: String, required: true },
    body: { type: String, required: true },
    link: { type: String, default: '' },
    read: { type: Boolean, default: false },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false }
);

const adminLogSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    actorId: { type: String, required: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    targetType: { type: String, default: '' },
    targetId: { type: String, default: '' },
    details: { type: String, default: '' },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false }
);

export const MongoModels = {
  users: mongoose.models.User || mongoose.model('User', userSchema),
  items: mongoose.models.Item || mongoose.model('Item', itemSchema),
  matches: mongoose.models.Match || mongoose.model('Match', matchSchema),
  conversations: mongoose.models.Conversation || mongoose.model('Conversation', conversationSchema),
  messages: mongoose.models.Message || mongoose.model('Message', messageSchema),
  notifications: mongoose.models.Notification || mongoose.model('Notification', notificationSchema),
  adminLogs: mongoose.models.AdminLog || mongoose.model('AdminLog', adminLogSchema),
};
