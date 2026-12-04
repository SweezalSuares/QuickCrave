import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  BreakWindowModel,
  CanteenModel,
  EconomySettingModel,
  InventoryItemModel,
  MenuItemModel,
  NotificationModel,
  OrderModel,
  PickupSlotModel,
  ReviewModel,
  UserModel,
  VendorModel,
} from './models/index.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_SNAPSHOT_PATH = path.join(DATA_DIR, 'quickcrave-store.json');

function readSnapshot() {
  try {
    if (!fs.existsSync(STORE_SNAPSHOT_PATH)) return null;
    const raw = fs.readFileSync(STORE_SNAPSHOT_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.users) || parsed.users.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSnapshot(db) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_SNAPSHOT_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_SNAPSHOT_PATH);
  } catch (err) {
    console.error('[QuickCrave Snapshot Error]:', err);
  }
}

function getTodayDateLabel() {
  return new Date().toISOString().slice(0, 10);
}

function buildSlotsForToday() {
  const now = new Date();
  const roundedNow = new Date(Math.ceil(now.getTime() / (10 * 60 * 1000)) * (10 * 60 * 1000));

  const slotAtOffset = offsetMins => {
    const start = new Date(roundedNow.getTime() + offsetMins * 60 * 1000);
    const end = new Date(start.getTime() + 10 * 60 * 1000);
    const fmt = d =>
      d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    return {
      startIso: start.toISOString(),
      endIso: end.toISOString(),
      label: `${fmt(start)} – ${fmt(end)}`,
    };
  };

  const breakWindows = [
    {
      id: 'brk-morning',
      label: 'Morning Recess Break',
      startTime: '10:30',
      endTime: '10:50',
      expectedStudents: 340,
      active: true,
    },
    {
      id: 'brk-lunch',
      label: 'Midday Lunch Rush',
      startTime: '12:30',
      endTime: '13:30',
      expectedStudents: 780,
      active: true,
    },
    {
      id: 'brk-afternoon',
      label: 'Afternoon Tea Break',
      startTime: '15:30',
      endTime: '15:50',
      expectedStudents: 290,
      active: true,
    },
    {
      id: 'brk-evening',
      label: 'Evening Study Break',
      startTime: '17:15',
      endTime: '17:45',
      expectedStudents: 220,
      active: true,
    },
  ];

  const offsets = [
    { id: 'slot-1', brk: 'brk-morning', off: 10, max: 24 },
    { id: 'slot-2', brk: 'brk-morning', off: 20, max: 24 },
    { id: 'slot-3', brk: 'brk-lunch', off: 30, max: 32 },
    { id: 'slot-4', brk: 'brk-lunch', off: 40, max: 32 },
    { id: 'slot-5', brk: 'brk-lunch', off: 50, max: 32 },
    { id: 'slot-6', brk: 'brk-afternoon', off: 70, max: 22 },
    { id: 'slot-7', brk: 'brk-afternoon', off: 80, max: 22 },
    { id: 'slot-8', brk: 'brk-evening', off: 100, max: 20 },
  ];

  const pickupSlots = offsets.map(o => {
    const t = slotAtOffset(o.off);
    return {
      id: o.id,
      breakWindowId: o.brk,
      label: t.label,
      startIso: t.startIso,
      endIso: t.endIso,
      maxOrders: o.max,
    };
  });

  return { breakWindows, pickupSlots };
}

function buildSeedPayload() {
  const passHash = bcrypt.hashSync('campus123', 10);
  const nowIso = new Date().toISOString();
  const { breakWindows, pickupSlots } = buildSlotsForToday();

  const users = [
    {
      id: 'stu-1',
      name: 'Aarav Sharma',
      email: 'aarav@campus.edu',
      passwordHash: passHash,
      role: 'student',
      rollNumber: 'CS24B1042',
      department: 'Computer Science',
      dietaryPreference: 'veg',
      upiId: 'aarav.sharma@okaxis',
      breakWindowIds: ['brk-morning', 'brk-lunch'],
      favoriteItemIds: [],
      noShowCount: 0,
      totalOrders: 0,
      active: true,
      createdAt: nowIso,
    },
    {
      id: 'stu-2',
      name: 'Diya Nair',
      email: 'diya@campus.edu',
      passwordHash: passHash,
      role: 'student',
      rollNumber: 'EC24B0819',
      department: 'Electronics',
      dietaryPreference: 'all',
      upiId: 'diya.nair@oksbi',
      breakWindowIds: ['brk-lunch', 'brk-afternoon'],
      favoriteItemIds: [],
      noShowCount: 0,
      totalOrders: 0,
      active: true,
      createdAt: nowIso,
    },
    {
      id: 'stu-3',
      name: 'Rohan Verma',
      email: 'rohan@campus.edu',
      passwordHash: passHash,
      role: 'student',
      rollNumber: 'ME23B0411',
      department: 'Mechanical',
      dietaryPreference: 'high-protein',
      upiId: 'rohan.v@okicici',
      breakWindowIds: ['brk-lunch'],
      favoriteItemIds: [],
      noShowCount: 0,
      totalOrders: 0,
      active: true,
      createdAt: nowIso,
    },
    {
      id: 'fac-1',
      name: 'Dr. Meera Krishnan',
      email: 'meera.faculty@campus.edu',
      passwordHash: passHash,
      role: 'faculty',
      rollNumber: 'FAC-CSE-08',
      department: 'Computer Science',
      dietaryPreference: 'veg',
      upiId: 'meera.k@okcampus',
      breakWindowIds: ['brk-morning', 'brk-lunch'],
      favoriteItemIds: [],
      noShowCount: 0,
      totalOrders: 0,
      active: true,
      createdAt: nowIso,
    },
    {
      id: 'adm-1',
      name: 'Campus Ops Admin',
      email: 'admin@campus.edu',
      passwordHash: passHash,
      role: 'admin',
      noShowCount: 0,
      totalOrders: 0,
      active: true,
      createdAt: nowIso,
    },
  ];

  const canteens = [
    { id: 'cnt-1', name: 'North Block Main Canteen', building: 'Academic Block A', countersCount: 2, status: 'open' },
    { id: 'cnt-2', name: 'Engineering Atrium Hub', building: 'Tech Center Ground', countersCount: 1, status: 'open' },
  ];

  const economy = {
    id: 'current',
    dateLabel: getTodayDateLabel(),
    regimeLabel: 'Normal Economy',
    adjustmentPct: 0,
    multiplier: 1.0,
    note: 'Standard daily market baseline pricing across all shops.',
    updatedBy: 'System',
    updatedAt: nowIso,
    history: [],
  };

  return {
    users,
    canteens,
    vendors: [],
    breakWindows,
    pickupSlots,
    menuItems: [],
    inventory: [],
    orders: [],
    reviews: [],
    notifications: [],
    economy,
  };
}

let mongoServer = null;
let connectPromise = null;
let dbCache = null;
let writeQueue = Promise.resolve();

async function ensureMongoConnected() {
  if (mongoose.connection.readyState === 1) return;
  if (connectPromise) return connectPromise;

  connectPromise = (async () => {
    const envUri =
      process.env.MONGODB_URI &&
      process.env.MONGODB_URI !== 'MY_MONGODB_URI' &&
      process.env.MONGODB_URI.trim()
        ? process.env.MONGODB_URI.trim()
        : null;

    if (envUri) {
      try {
        await mongoose.connect(envUri, { serverSelectionTimeoutMS: 5000 });
        console.log('[QuickCrave MongoDB] Connected via MONGODB_URI');
        return;
      } catch (err) {
        console.warn('[QuickCrave MongoDB] External MONGODB_URI unreachable, falling back:', err.message);
      }
    }

    // Try local standard mongod briefly
    try {
      await mongoose.connect('mongodb://127.0.0.1:27017/quickcrave', { serverSelectionTimeoutMS: 1200 });
      console.log('[QuickCrave MongoDB] Connected to local MongoDB (127.0.0.1:27017)');
      return;
    } catch {
      // Launch fast crash-safe embedded MongoMemoryServer synced with quickcrave-store.json
    }

    mongoServer = await MongoMemoryServer.create({
      instance: { dbName: 'quickcrave' },
    });

    const memUri = mongoServer.getUri('quickcrave');
    await mongoose.connect(memUri);
    console.log(`[QuickCrave MongoDB] Connected to embedded MongoDB server (${memUri})`);
  })();

  return connectPromise;
}

async function seedIfEmpty() {
  const userCount = await UserModel.countDocuments();
  const seed = buildSeedPayload();
  const snapshot = readSnapshot();

  if (userCount === 0) {
    if (snapshot) {
      await Promise.all([
        snapshot.users?.length ? UserModel.insertMany(snapshot.users) : Promise.resolve(),
        snapshot.canteens?.length ? CanteenModel.insertMany(snapshot.canteens) : Promise.resolve(),
        snapshot.vendors?.length ? VendorModel.insertMany(snapshot.vendors) : Promise.resolve(),
        snapshot.breakWindows?.length ? BreakWindowModel.insertMany(snapshot.breakWindows) : Promise.resolve(),
        snapshot.pickupSlots?.length ? PickupSlotModel.insertMany(snapshot.pickupSlots) : Promise.resolve(),
        snapshot.menuItems?.length ? MenuItemModel.insertMany(snapshot.menuItems) : Promise.resolve(),
        snapshot.inventory?.length ? InventoryItemModel.insertMany(snapshot.inventory) : Promise.resolve(),
        snapshot.orders?.length ? OrderModel.insertMany(snapshot.orders) : Promise.resolve(),
        snapshot.reviews?.length ? ReviewModel.insertMany(snapshot.reviews) : Promise.resolve(),
        snapshot.notifications?.length ? NotificationModel.insertMany(snapshot.notifications) : Promise.resolve(),
        EconomySettingModel.create(snapshot.economy || seed.economy),
      ]);
      return;
    }

    await UserModel.insertMany(seed.users);
    await CanteenModel.insertMany(seed.canteens);
    await BreakWindowModel.insertMany(seed.breakWindows);
    await PickupSlotModel.insertMany(seed.pickupSlots);
    await EconomySettingModel.create(seed.economy);
    writeSnapshot(seed);
    return;
  }

  // If MongoDB started without vendors (e.g. partial container state) while snapshot holds registered shops, restore them
  const mongoVendorCount = await VendorModel.countDocuments();
  if (mongoVendorCount === 0 && snapshot?.vendors?.length > 0) {
    await syncCollection(UserModel, snapshot.users);
    await syncCollection(VendorModel, snapshot.vendors);
    await syncCollection(MenuItemModel, snapshot.menuItems);
    await syncCollection(InventoryItemModel, snapshot.inventory);
    await syncCollection(OrderModel, snapshot.orders);
    await syncCollection(ReviewModel, snapshot.reviews);
    await syncCollection(NotificationModel, snapshot.notifications);
    if (snapshot.economy) {
      await EconomySettingModel.replaceOne(
        { id: 'current' },
        { ...snapshot.economy, id: 'current' },
        { upsert: true }
      );
    }
    return;
  }

  if (snapshot?.menuItems?.length > 0) {
    const [vendors, existingItems] = await Promise.all([
      VendorModel.find({}, { id: 1, _id: 0 }).lean(),
      MenuItemModel.find(
        { id: { $in: snapshot.menuItems.map(item => item.id) } },
        { id: 1, _id: 0 }
      ).lean(),
    ]);
    const vendorIds = new Set(vendors.map(vendor => vendor.id));
    const existingIds = new Set(existingItems.map(item => item.id));
    const missingItems = snapshot.menuItems.filter(item => {
      if (!vendorIds.has(item.vendorId) || existingIds.has(item.id)) return false;
      existingIds.add(item.id);
      return true;
    });
    if (missingItems.length > 0) {
      await MenuItemModel.insertMany(missingItems);
    }
  }

  // Ensure faculty demo user and economy record exist on upgraded DBs
  const hasFaculty = await UserModel.exists({ role: 'faculty' });
  if (!hasFaculty) {
    const facUser = seed.users.find(u => u.role === 'faculty');
    if (facUser) await UserModel.create(facUser);
  }

  const hasEconomy = await EconomySettingModel.exists({ id: 'current' });
  if (!hasEconomy) {
    await EconomySettingModel.create(seed.economy);
  }
}

async function hydrateFromMongo() {
  const [
    users,
    canteens,
    vendors,
    breakWindows,
    pickupSlots,
    menuItems,
    inventory,
    orders,
    reviews,
    notifications,
    economyDoc,
  ] = await Promise.all([
    UserModel.find({}, { _id: 0 }).lean(),
    CanteenModel.find({}, { _id: 0 }).lean(),
    VendorModel.find({}, { _id: 0 }).lean(),
    BreakWindowModel.find({}, { _id: 0 }).lean(),
    PickupSlotModel.find({}, { _id: 0 }).lean(),
    MenuItemModel.find({}, { _id: 0 }).lean(),
    InventoryItemModel.find({}, { _id: 0 }).lean(),
    OrderModel.find({}, { _id: 0 }).lean(),
    ReviewModel.find({}, { _id: 0 }).lean(),
    NotificationModel.find({}, { _id: 0 }).lean(),
    EconomySettingModel.findOne({ id: 'current' }, { _id: 0 }).lean(),
  ]);

  // Backfill basePrice on any pre-existing menu item
  const normalizedMenuItems = menuItems.map(item => ({
    ...item,
    basePrice: typeof item.basePrice === 'number' && item.basePrice > 0 ? item.basePrice : item.price,
  }));

  const defaultEcon = {
    id: 'current',
    dateLabel: getTodayDateLabel(),
    regimeLabel: 'Normal Economy',
    adjustmentPct: 0,
    multiplier: 1.0,
    note: 'Standard daily market baseline pricing across all shops.',
    updatedBy: 'System',
    updatedAt: new Date().toISOString(),
    history: [],
  };

  return {
    users,
    canteens,
    vendors,
    breakWindows,
    pickupSlots,
    menuItems: normalizedMenuItems,
    inventory,
    orders,
    reviews,
    notifications,
    economy: economyDoc || defaultEcon,
  };
}

async function syncCollection(Model, docs) {
  const list = Array.isArray(docs) ? docs : [];
  const ids = list.map(d => d.id).filter(Boolean);
  await Model.deleteMany(ids.length > 0 ? { id: { $nin: ids } } : {});
  if (list.length > 0) {
    await Model.bulkWrite(
      list.map(doc => ({
        replaceOne: {
          filter: { id: doc.id },
          replacement: doc,
          upsert: true,
        },
      }))
    );
  }
}

export async function getDb() {
  await ensureMongoConnected();
  if (dbCache) return dbCache;
  await seedIfEmpty();
  dbCache = await hydrateFromMongo();
  writeSnapshot(dbCache);
  return dbCache;
}

export function saveDb(db) {
  dbCache = db;
  writeSnapshot(db);
  writeQueue = writeQueue
    .then(async () => {
      await ensureMongoConnected();
      await Promise.all([
        syncCollection(UserModel, db.users),
        syncCollection(CanteenModel, db.canteens),
        syncCollection(VendorModel, db.vendors),
        syncCollection(BreakWindowModel, db.breakWindows),
        syncCollection(PickupSlotModel, db.pickupSlots),
        syncCollection(MenuItemModel, db.menuItems),
        syncCollection(InventoryItemModel, db.inventory),
        syncCollection(OrderModel, db.orders),
        syncCollection(ReviewModel, db.reviews),
        syncCollection(NotificationModel, db.notifications),
        db.economy
          ? EconomySettingModel.replaceOne(
              { id: 'current' },
              { ...db.economy, id: 'current' },
              { upsert: true }
            )
          : Promise.resolve(),
      ]);
    })
    .catch(err => {
      console.error('[QuickCrave MongoDB Save Error]:', err);
    });
  return writeQueue;
}

export function toPublicUser(u) {
  const { passwordHash: _ignored, ...rest } = u;
  return rest;
}

export async function closeMongo() {
  await writeQueue;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}
