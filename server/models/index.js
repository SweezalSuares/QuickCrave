import mongoose from 'mongoose';

const { Schema } = mongoose;

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'faculty', 'vendor', 'admin'], required: true },
    rollNumber: String,
    department: String,
    dietaryPreference: { type: String, enum: ['all', 'veg', 'high-protein'], default: 'all' },
    upiId: String,
    breakWindowIds: { type: [String], default: [] },
    favoriteItemIds: { type: [String], default: [] },
    vendorId: String,
    noShowCount: { type: Number, default: 0 },
    totalOrders: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    emailVerified: { type: Boolean, default: true },
    emailVerificationTokenHash: String,
    emailVerificationExpiresAt: String,
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const CanteenSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    building: { type: String, required: true },
    countersCount: { type: Number, default: 1 },
    status: { type: String, enum: ['open', 'maintenance'], default: 'open' },
  },
  { versionKey: false }
);

const VendorSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    canteenId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    cuisine: { type: String, default: 'Campus Specials' },
    counterCode: { type: String, required: true },
    capacityPerSlot: { type: Number, default: 12 },
    activeStaff: { type: Number, default: 3 },
    prepEfficiencyFactor: { type: Number, default: 1.0 },
    rating: { type: Number, default: 4.8 },
    status: { type: String, enum: ['open', 'paused'], default: 'open' },
    avgPrepMins: { type: Number, default: 5.0 },
    logoUrl: String,
  },
  { versionKey: false }
);

const BreakWindowSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    label: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    expectedStudents: { type: Number, default: 250 },
    active: { type: Boolean, default: true },
  },
  { versionKey: false }
);

const PickupSlotSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    breakWindowId: { type: String, required: true },
    label: { type: String, required: true },
    startIso: { type: String, required: true },
    endIso: { type: String, required: true },
    maxOrders: { type: Number, default: 24 },
  },
  { versionKey: false }
);

const MenuItemSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    vendorId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    category: { type: String, default: 'Snacks' },
    description: { type: String, default: '' },
    basePrice: { type: Number, required: true },
    price: { type: Number, required: true },
    basePrepMinutes: { type: Number, default: 5 },
    stock: { type: Number, default: 30 },
    dailyTarget: { type: Number, default: 30 },
    available: { type: Boolean, default: true },
    isVeg: { type: Boolean, default: true },
    tags: { type: [String], default: [] },
    imageUrl: { type: String, default: '' },
    rating: { type: Number, default: 4.7 },
    ratingCount: { type: Number, default: 1 },
    customizations: { type: Schema.Types.Mixed, default: [] },
  },
  { versionKey: false }
);

const InventoryItemSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    vendorId: { type: String, required: true, index: true },
    ingredient: { type: String, required: true },
    unit: { type: String, required: true },
    currentStock: { type: Number, default: 0 },
    reorderThreshold: { type: Number, default: 10 },
    perishable: { type: Boolean, default: false },
  },
  { versionKey: false }
);

const OrderSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    tokenCode: { type: String, required: true, index: true },
    groupCode: String,
    groupMembers: { type: [String], default: undefined },
    studentId: { type: String, required: true, index: true },
    studentName: { type: String, required: true },
    vendorId: { type: String, required: true, index: true },
    vendorName: { type: String, required: true },
    canteenId: { type: String, required: true },
    slotId: { type: String, required: true },
    slotLabel: { type: String, required: true },
    slotStartIso: { type: String, required: true },
    items: { type: Schema.Types.Mixed, default: [] },
    subtotal: { type: Number, required: true },
    total: { type: Number, required: true },
    paymentMethod: { type: String, default: 'UPI' },
    paymentId: { type: String, default: '' },
    paymentStatus: { type: String, enum: ['paid', 'refunded'], default: 'paid' },
    status: {
      type: String,
      enum: ['scheduled', 'queued', 'preparing', 'ready', 'collected', 'cancelled', 'no_show'],
      default: 'queued',
    },
    qrToken: { type: String, required: true },
    qrDataUrl: { type: String, default: '' },
    predictedPrepMinutes: { type: Number, default: 5 },
    actualPrepMinutes: Number,
    aiRecommendedStartIso: { type: String, required: true },
    predictedReadyIso: { type: String, required: true },
    predictedPickupEtaIso: { type: String, required: true },
    delayMinutes: { type: Number, default: 0 },
    noShowRiskScore: { type: Number, default: 0.05 },
    priorityScore: { type: Number, default: 60 },
    batchGroupId: String,
    createdAt: { type: String, required: true },
    startedAt: String,
    readyAt: String,
    collectedAt: String,
    reviewed: { type: Boolean, default: false },
  },
  { versionKey: false }
);

const ReviewSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    orderId: { type: String, required: true },
    itemId: { type: String, required: true },
    vendorId: { type: String, required: true },
    studentId: { type: String, required: true },
    studentName: { type: String, required: true },
    rating: { type: Number, required: true },
    comment: { type: String, default: '' },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const NotificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: String,
    role: String,
    vendorId: String,
    type: { type: String, enum: ['order', 'delay', 'rush', 'reminder', 'refund'], default: 'order' },
    title: { type: String, required: true },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const EconomyHistoryEntrySchema = new Schema(
  {
    id: { type: String, required: true },
    dateLabel: { type: String, required: true },
    regimeLabel: { type: String, required: true },
    adjustmentPct: { type: Number, required: true },
    multiplier: { type: Number, required: true },
    note: { type: String, default: '' },
    updatedBy: { type: String, required: true },
    updatedAt: { type: String, required: true },
    shopsUpdatedCount: { type: Number, default: 0 },
    itemsUpdatedCount: { type: Number, default: 0 },
  },
  { _id: false }
);

const EconomySettingSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, default: 'current' },
    dateLabel: { type: String, required: true },
    regimeLabel: { type: String, default: 'Normal Economy' },
    adjustmentPct: { type: Number, default: 0 },
    multiplier: { type: Number, default: 1.0 },
    note: { type: String, default: 'Standard daily market baseline pricing across all shops.' },
    updatedBy: { type: String, default: 'System' },
    updatedAt: { type: String, required: true },
    history: { type: [EconomyHistoryEntrySchema], default: [] },
  },
  { versionKey: false }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const CanteenModel = mongoose.models.Canteen || mongoose.model('Canteen', CanteenSchema);
export const VendorModel = mongoose.models.Vendor || mongoose.model('Vendor', VendorSchema);
export const BreakWindowModel = mongoose.models.BreakWindow || mongoose.model('BreakWindow', BreakWindowSchema);
export const PickupSlotModel = mongoose.models.PickupSlot || mongoose.model('PickupSlot', PickupSlotSchema);
export const MenuItemModel = mongoose.models.MenuItem || mongoose.model('MenuItem', MenuItemSchema);
export const InventoryItemModel = mongoose.models.InventoryItem || mongoose.model('InventoryItem', InventoryItemSchema);
export const OrderModel = mongoose.models.Order || mongoose.model('Order', OrderSchema);
export const ReviewModel = mongoose.models.Review || mongoose.model('Review', ReviewSchema);
export const NotificationModel = mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);
export const EconomySettingModel = mongoose.models.EconomySetting || mongoose.model('EconomySetting', EconomySettingSchema);
