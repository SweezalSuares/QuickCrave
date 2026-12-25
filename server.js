import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import express from 'express';
import http from 'http';
import path from 'path';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';
import { closeMongo, getDb, saveDb, toPublicUser } from './server/db.js';
import {
  answerAiAssistant,
  buildCampusHeatmap,
  computeOrderBatches,
  computePredictionAccuracy,
  computePrepSchedule,
  forecastDemand,
  forecastInventoryAndWastage,
  generateOperationalInsights,
  getSmartRecommendations,
  predictNoShowRisk,
  predictPrepTime,
  predictVendorCongestion,
  recordActualPrepAndAdapt,
} from './server/ml.js';

const PORT = process.env.PORT || 3000;
function resolveJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET !== 'MY_JWT_SECRET') {
    return process.env.JWT_SECRET;
  }
  const secretPath = path.resolve(process.cwd(), 'data', '.jwt-secret');
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.mkdirSync(path.dirname(secretPath), { recursive: true });
    fs.writeFileSync(secretPath, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}
const JWT_SECRET = resolveJwtSecret();

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

function appBaseUrl(req) {
  const configuredUrl = process.env.APP_URL && !process.env.APP_URL.includes('MY_APP_URL')
    ? process.env.APP_URL
    : `${req.protocol}://${req.get('host')}`;
  return configuredUrl.replace(/\/$/, '');
}

function createEmailTransport() {
  const smtpUser = String(process.env.SMTP_USER || '').trim();
  const smtpPass = String(process.env.SMTP_PASS || '').trim();
  const smtpService =
    String(process.env.SMTP_SERVICE || '').trim() ||
    (/@gmail\.com$/i.test(smtpUser) ? 'gmail' : '');

  if (smtpService) {
    if (!smtpUser || !smtpPass) {
      throw new Error('Gmail email delivery needs SMTP_USER and SMTP_PASS. Set SMTP_PASS to the Google App Password in .env, then restart the server.');
    }
    return nodemailer.createTransport({
      service: smtpService,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });
  }
  if (!process.env.SMTP_HOST || !smtpUser || !smtpPass) {
    throw new Error('Email SMTP is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in .env, then restart the server.');
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false') === 'true',
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });
}

async function sendVerificationEmail(req, user, token) {
  const transport = createEmailTransport();
  const verifyUrl = `${appBaseUrl(req)}/api/auth/verify-email?token=${encodeURIComponent(token)}&email=${encodeURIComponent(user.email)}`;
  await transport.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to: user.email,
    subject: 'Verify your QuickCrave account',
    text: `Welcome to QuickCrave, ${user.name}.\n\nVerify your email address: ${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `
      <div style="font-family:Arial,sans-serif;color:#1e293b">
        <h2>Verify your QuickCrave account</h2>
        <p>Welcome, ${user.name}. Confirm your email address to activate your account.</p>
        <p><a href="${verifyUrl}" style="display:inline-block;padding:12px 18px;background:#14532d;color:#fff;text-decoration:none;border-radius:8px">Verify email</a></p>
        <p>This link expires in 24 hours.</p>
      </div>
    `,
  });
}

async function sendVerificationLink(req, user, db) {
  const token = crypto.randomBytes(32).toString('hex');
  const previousTokenHash = user.emailVerificationTokenHash;
  const previousExpiry = user.emailVerificationExpiresAt;
  user.emailVerificationTokenHash = crypto.createHash('sha256').update(token).digest('hex');
  user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  await saveDb(db);

  try {
    await sendVerificationEmail(req, user, token);
    return { sent: true };
  } catch (error) {
    user.emailVerificationTokenHash = previousTokenHash;
    user.emailVerificationExpiresAt = previousExpiry;
    await saveDb(db);
    console.error('[QuickCrave email delivery failed]', {
      code: error?.code,
      responseCode: error?.responseCode,
      command: error?.command,
    });
    return {
      sent: false,
      error: error instanceof Error ? error.message : 'Email delivery failed. Check the SMTP configuration.',
    };
  }
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice(7);
  try {
    req.auth = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action' });
      return;
    }
    next();
  };
}

function applyMultiplierToPrice(basePrice, multiplier) {
  const safeBase = Math.max(1, Number(basePrice) || 1);
  const safeMult = Number(multiplier) > 0 ? Number(multiplier) : 1;
  return Math.max(1, Math.round(safeBase * safeMult));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: '*' },
  });

  // Connect MongoDB and ensure seed state on boot
  await getDb();

  io.on('connection', socket => {
    socket.on('subscribe', payload => {
      socket.join('campus');
      if (payload?.userId) socket.join(`student:${payload.userId}`);
      if (payload?.vendorId) socket.join(`vendor:${payload.vendorId}`);
      if (payload?.role === 'admin') socket.join('admin');
    });
  });

  async function pushNotification(notif) {
    const db = await getDb();
    const full = {
      ...notif,
      id: `ntf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      read: false,
      createdAt: new Date().toISOString(),
    };
    db.notifications.unshift(full);
    if (db.notifications.length > 150) db.notifications = db.notifications.slice(0, 150);
    await saveDb(db);

    if (full.userId) io.to(`student:${full.userId}`).emit('notification:new', full);
    if (full.vendorId) io.to(`vendor:${full.vendorId}`).emit('notification:new', full);
    if (full.role === 'admin') io.to('admin').emit('notification:new', full);
    return full;
  }

  function broadcastCampusSync() {
    io.to('campus').emit('campus:sync', { ts: Date.now() });
  }

  // ==================== AUTH ROUTES ====================
  app.get('/api/campus/canteens', async (_req, res) => {
    const db = await getDb();
    res.json({ canteens: db.canteens });
  });

  app.post('/api/auth/register', async (req, res) => {
    const {
      name,
      email,
      password,
      role = 'student',
      rollNumber,
      department,
      dietaryPreference,
    } = req.body || {};

    if (!name || !email || !password) {
      res.status(400).json({ error: 'Name, email, and password are required' });
      return;
    }

    if (role === 'vendor') {
      res.status(403).json({ error: 'Vendor shops must be registered through the Campus Admin portal.' });
      return;
    }
    if (role === 'admin') {
      res.status(403).json({ error: 'Admin accounts cannot be registered.' });
      return;
    }

    const db = await getDb();
    const normEmail = String(email).trim().toLowerCase();
    const existingUser = db.users.find(u => u.email.toLowerCase() === normEmail);
    if (existingUser) {
      if (existingUser.emailVerified !== false) {
        res.status(409).json({ error: 'An account with this email already exists' });
        return;
      }

      const delivery = await sendVerificationLink(req, existingUser, db);
      if (!delivery.sent) {
        res.status(503).json({
          emailVerificationRequired: true,
          error: delivery.error,
        });
        return;
      }
      res.json({
        emailVerificationRequired: true,
        message: 'This account is already registered but not verified. A new verification link has been sent to your email.',
      });
      return;
    }

    const passwordHash = bcrypt.hashSync(String(password), 10);

    const userRole = role === 'faculty' ? 'faculty' : 'student';
    const newUser = {
      id: `${userRole === 'faculty' ? 'fac' : 'stu'}-${Date.now()}`,
      name: String(name).trim(),
      email: normEmail,
      passwordHash,
      role: userRole,
      rollNumber: rollNumber ? String(rollNumber).trim() : userRole === 'faculty' ? 'FAC-001' : 'CS25B001',
      department: department ? String(department).trim() : 'Computer Science',
      dietaryPreference: dietaryPreference || 'all',
      upiId: `${normEmail.split('@')[0]}@okcampus`,
      breakWindowIds: ['brk-morning', 'brk-lunch'],
      favoriteItemIds: [],
      noShowCount: 0,
      totalOrders: 0,
      active: true,
      emailVerified: false,
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    await saveDb(db);
    broadcastCampusSync();
    const delivery = await sendVerificationLink(req, newUser, db);
    if (delivery.sent) {
      res.status(201).json({
        emailVerificationRequired: true,
        message: 'Verification email sent. Check your inbox and verify your email before signing in.',
      });
    } else {
      res.status(503).json({
        emailVerificationRequired: true,
        emailDeliveryPending: true,
        error: delivery.error,
        message: 'Account created but not verified. Configure email delivery, then request a new verification link.',
      });
    }
  });

  app.get('/api/auth/verify-email', async (req, res) => {
    const token = String(req.query.token || '');
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!token || !email) {
      res.status(400).json({ error: 'Invalid verification link' });
      return;
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const db = await getDb();
    const user = db.users.find(u => u.email.toLowerCase() === email);
    const invalid =
      !user ||
      user.emailVerificationTokenHash !== tokenHash ||
      !user.emailVerificationExpiresAt ||
      new Date(user.emailVerificationExpiresAt).getTime() < Date.now();
    if (invalid) {
      res.status(400).send(`<!doctype html><html><body style="font-family:Arial;text-align:center;padding:48px"><h1>Verification link invalid or expired</h1><p>Request a new verification link and try again.</p></body></html>`);
      return;
    }
    user.emailVerified = true;
    delete user.emailVerificationTokenHash;
    delete user.emailVerificationExpiresAt;
    await saveDb(db);
    res.send(`<!doctype html><html><body style="font-family:Arial;text-align:center;padding:48px"><h1 style="color:#14532d">Email verified</h1><p>Your QuickCrave account is active.</p><p><a href="/" style="display:inline-block;padding:12px 18px;background:#14532d;color:white;text-decoration:none;border-radius:8px">Sign in</a></p></body></html>`);
  });

  app.post('/api/auth/resend-verification', async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) {
      res.status(400).json({ error: 'Email is required' });
      return;
    }
    const db = await getDb();
    const user = db.users.find(u => u.email.toLowerCase() === email);
    if (!user || user.emailVerified) {
      res.status(404).json({ error: 'Unverified account not found' });
      return;
    }
    const delivery = await sendVerificationLink(req, user, db);
    if (delivery.sent) {
      res.json({ message: 'A new verification email has been sent.' });
    } else {
      res.status(503).json({
        error: delivery.error,
        emailVerificationRequired: true,
      });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }
    const db = await getDb();
    const user = db.users.find(u => u.email.toLowerCase() === String(email).trim().toLowerCase());
    if (!user || !bcrypt.compareSync(String(password), user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }
    if (user.role !== 'admin' && user.emailVerified === false) {
      res.status(403).json({
        error: 'Please verify your email address before signing in.',
        emailVerificationRequired: true,
      });
      return;
    }
    if (!user.active) {
      res.status(403).json({ error: 'Account is suspended. Contact campus admin.' });
      return;
    }
    const token = signToken({ userId: user.id, role: user.role, vendorId: user.vendorId });
    res.json({ token, user: toPublicUser(user) });
  });

  app.get('/api/auth/me', requireAuth, async (req, res) => {
    const db = await getDb();
    const user = db.users.find(u => u.id === req.auth?.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  app.patch('/api/auth/profile', requireAuth, async (req, res) => {
    const db = await getDb();
    const user = db.users.find(u => u.id === req.auth?.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const { name, rollNumber, department, dietaryPreference, upiId, breakWindowIds, favoriteItemIds } = req.body || {};
    if (name) user.name = String(name).trim();
    if (rollNumber !== undefined) user.rollNumber = String(rollNumber).trim();
    if (department !== undefined) user.department = String(department).trim();
    if (dietaryPreference) user.dietaryPreference = dietaryPreference;
    if (upiId !== undefined) user.upiId = String(upiId).trim();
    if (Array.isArray(breakWindowIds)) user.breakWindowIds = breakWindowIds;
    if (Array.isArray(favoriteItemIds)) user.favoriteItemIds = favoriteItemIds;

    await saveDb(db);
    res.json({ user: toPublicUser(user) });
  });

  // ==================== CAMPUS BOOTSTRAP ====================
  app.get('/api/campus/bootstrap', requireAuth, async (req, res) => {
    const db = await getDb();
    const student = db.users.find(u => u.id === req.auth?.userId);
    const congestion = predictVendorCongestion(db);
    const demandForecast = forecastDemand(db);
    const heatmap = buildCampusHeatmap(db);
    const recommendations = getSmartRecommendations(db, student ? toPublicUser(student) : undefined);

    res.json({
      canteens: db.canteens,
      vendors: db.vendors,
      breakWindows: db.breakWindows,
      pickupSlots: db.pickupSlots,
      menuItems: db.menuItems,
      reviews: db.reviews.slice(0, 30),
      congestion,
      demandForecast,
      heatmap,
      recommendations,
      economy: db.economy,
    });
  });

  // ==================== ORDERS (STUDENT / SHARED) ====================
  app.get('/api/orders', requireAuth, async (req, res) => {
    const db = await getDb();
    const { userId, role, vendorId } = req.auth;
    let list = db.orders;
    if (role === 'student' || role === 'faculty') {
      const user = db.users.find(u => u.id === userId);
      list = db.orders.filter(
        o => o.studentId === userId || (user && o.groupMembers?.includes(user.name))
      );
    } else if (role === 'vendor') {
      list = db.orders.filter(o => o.vendorId === vendorId);
    }
    res.json({
      orders: [...list].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    });
  });

  app.post('/api/orders', requireAuth, async (req, res) => {
    const db = await getDb();
    const student = db.users.find(u => u.id === req.auth?.userId);
    if (!student) {
      res.status(404).json({ error: 'Student profile not found' });
      return;
    }

    const { vendorId, slotId, items, paymentMethod = 'UPI', groupCode, groupAction } = req.body || {};
    if (!vendorId || !slotId || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Vendor, pickup slot, and at least one item are required' });
      return;
    }

    const vendor = db.vendors.find(v => v.id === vendorId);
    const slot = db.pickupSlots.find(s => s.id === slotId);
    if (!vendor || !slot) {
      res.status(404).json({ error: 'Selected vendor or pickup slot not found' });
      return;
    }
    if (vendor.status === 'paused') {
      res.status(400).json({ error: `${vendor.name} is temporarily paused. Please choose another counter.` });
      return;
    }

    if (groupAction === 'join' && groupCode) {
      const targetOrder = db.orders.find(
        o => o.groupCode === String(groupCode).trim().toUpperCase() && o.status !== 'cancelled' && o.status !== 'collected'
      );
      if (!targetOrder) {
        res.status(404).json({ error: 'Active group code not found' });
        return;
      }
      if (!targetOrder.groupMembers) targetOrder.groupMembers = [targetOrder.studentName];
      if (!targetOrder.groupMembers.includes(student.name)) {
        targetOrder.groupMembers.push(student.name);
      }
      for (const reqIt of items) {
        const menuItem = db.menuItems.find(m => m.id === reqIt.itemId);
        if (!menuItem || !menuItem.available || menuItem.stock < reqIt.qty) {
          res.status(400).json({ error: `${menuItem?.name || 'Item'} is out of stock` });
          return;
        }
        menuItem.stock -= reqIt.qty;
        const unitPrice = Number(reqIt.unitPrice || menuItem.price);
        targetOrder.items.push({
          itemId: menuItem.id,
          name: menuItem.name,
          qty: Number(reqIt.qty),
          unitPrice,
          customizations: Array.isArray(reqIt.customizations) ? reqIt.customizations : [],
          basePrepMinutes: menuItem.basePrepMinutes,
        });
        targetOrder.subtotal += unitPrice * Number(reqIt.qty);
        targetOrder.total = targetOrder.subtotal;
      }
      targetOrder.predictedPrepMinutes = predictPrepTime(db, targetOrder.vendorId, targetOrder.items);
      await saveDb(db);

      io.to(`vendor:${targetOrder.vendorId}`).emit('order:updated', targetOrder);
      io.to(`student:${targetOrder.studentId}`).emit('order:updated', targetOrder);
      broadcastCampusSync();
      res.status(200).json({ order: targetOrder, joinedGroup: true });
      return;
    }

    const orderItems = [];
    let subtotal = 0;

    for (const reqIt of items) {
      const menuItem = db.menuItems.find(m => m.id === reqIt.itemId);
      if (!menuItem || !menuItem.available) {
        res.status(400).json({ error: `${menuItem?.name || 'Item'} is currently unavailable` });
        return;
      }
      const qty = Math.max(1, Number(reqIt.qty || 1));
      if (menuItem.stock < qty) {
        res.status(400).json({ error: `Only ${menuItem.stock} left for ${menuItem.name}` });
        return;
      }
      menuItem.stock -= qty;
      const unitPrice = Number(reqIt.unitPrice || menuItem.price);
      orderItems.push({
        itemId: menuItem.id,
        name: menuItem.name,
        qty,
        unitPrice,
        customizations: Array.isArray(reqIt.customizations) ? reqIt.customizations : [],
        basePrepMinutes: menuItem.basePrepMinutes,
      });
      subtotal += unitPrice * qty;
    }

    const tokenNum = 405 + db.orders.length;
    const tokenCode = `QC-${tokenNum}`;
    const qrToken = `QRT-${tokenNum}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
    const orderId = `ord-${Date.now()}`;
    const predictedPrepMinutes = predictPrepTime(db, vendor.id, orderItems);
    const slotStartMs = new Date(slot.startIso).getTime();
    const recStartMs = slotStartMs - (predictedPrepMinutes + 2) * 60000;
    const immediate = recStartMs <= Date.now() + 2 * 60000;

    const initialStatus = immediate ? 'queued' : 'scheduled';
    const readyMs = Math.max(Date.now() + predictedPrepMinutes * 60000, slotStartMs - 60000);
    const noShowRiskScore = predictNoShowRisk(toPublicUser(student), slot.startIso, paymentMethod);
    const resolvedGroupCode =
      groupAction === 'create'
        ? `GRP-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
        : undefined;

    const qrDataUrl = await QRCode.toDataURL(
      JSON.stringify({ token: tokenCode, qrToken, orderId, vendorId: vendor.id }),
      { width: 240, margin: 1 }
    );

    const newOrder = {
      id: orderId,
      tokenCode,
      groupCode: resolvedGroupCode,
      groupMembers: resolvedGroupCode ? [student.name] : undefined,
      studentId: student.id,
      studentName: student.name,
      vendorId: vendor.id,
      vendorName: vendor.name,
      canteenId: vendor.canteenId,
      slotId: slot.id,
      slotLabel: slot.label,
      slotStartIso: slot.startIso,
      items: orderItems,
      subtotal,
      total: subtotal,
      paymentMethod,
      paymentId: `pay_${paymentMethod === 'UPI' ? 'upi' : 'rzp'}_${Date.now().toString().slice(-6)}`,
      paymentStatus: 'paid',
      status: initialStatus,
      qrToken,
      qrDataUrl,
      predictedPrepMinutes,
      aiRecommendedStartIso: new Date(recStartMs).toISOString(),
      predictedReadyIso: new Date(readyMs).toISOString(),
      predictedPickupEtaIso: new Date(Math.max(readyMs, slotStartMs)).toISOString(),
      delayMinutes: 0,
      noShowRiskScore,
      priorityScore: immediate ? 82 : 60,
      createdAt: new Date().toISOString(),
      reviewed: false,
    };

    const matchingPending = db.orders.find(
      o =>
        o.vendorId === vendor.id &&
        (o.status === 'scheduled' || o.status === 'queued') &&
        o.items.some(i => orderItems.some(ni => ni.itemId === i.itemId))
    );
    if (matchingPending) {
      const batchId = matchingPending.batchGroupId || `BATCH-${tokenNum}`;
      matchingPending.batchGroupId = batchId;
      newOrder.batchGroupId = batchId;
    }

    student.totalOrders += 1;
    db.orders.unshift(newOrder);
    await saveDb(db);

    await pushNotification({
      userId: student.id,
      type: 'order',
      title: `Pre-order ${tokenCode} Confirmed`,
      message: `${vendor.name} scheduled for ${slot.label}. AI Pickup ETA ~${predictedPrepMinutes}m prep.`,
    });
    await pushNotification({
      vendorId: vendor.id,
      type: 'order',
      title: `New ${initialStatus === 'queued' ? 'Live' : 'Scheduled'} Order ${tokenCode}`,
      message: `${orderItems.map(i => `${i.qty}x ${i.name}`).join(', ')} for ${slot.label}.`,
    });

    io.to(`vendor:${vendor.id}`).emit('order:created', newOrder);
    io.to(`student:${student.id}`).emit('order:created', newOrder);
    io.to('admin').emit('order:created', newOrder);
    broadcastCampusSync();

    res.status(201).json({ order: newOrder });
  });

  app.post('/api/orders/:id/cancel', requireAuth, async (req, res) => {
    const db = await getDb();
    const order = db.orders.find(o => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    if ((req.auth?.role === 'student' || req.auth?.role === 'faculty') && order.studentId !== req.auth.userId) {
      res.status(403).json({ error: 'Cannot cancel another user order' });
      return;
    }
    if (order.status !== 'scheduled' && order.status !== 'queued') {
      res.status(400).json({ error: 'Cannot cancel an order already in preparation or ready' });
      return;
    }

    order.status = 'cancelled';
    order.paymentStatus = 'refunded';
    for (const it of order.items) {
      const menuItem = db.menuItems.find(m => m.id === it.itemId);
      if (menuItem) menuItem.stock += it.qty;
    }
    await saveDb(db);

    await pushNotification({
      userId: order.studentId,
      type: 'refund',
      title: `Order ${order.tokenCode} Refunded`,
      message: `₹${order.total} refunded to your ${order.paymentMethod} account.`,
    });

    io.to(`vendor:${order.vendorId}`).emit('order:updated', order);
    io.to(`student:${order.studentId}`).emit('order:updated', order);
    broadcastCampusSync();
    res.json({ order });
  });

  app.post('/api/orders/:id/review', requireAuth, async (req, res) => {
    const db = await getDb();
    const order = db.orders.find(o => o.id === req.params.id);
    const student = db.users.find(u => u.id === req.auth?.userId);
    if (!order || !student) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const { rating, comment } = req.body || {};
    const numRating = Math.max(1, Math.min(5, Number(rating || 5)));

    for (const it of order.items) {
      const menuItem = db.menuItems.find(m => m.id === it.itemId);
      if (menuItem) {
        const totalScore = menuItem.rating * menuItem.ratingCount + numRating;
        menuItem.ratingCount += 1;
        menuItem.rating = Math.round((totalScore / menuItem.ratingCount) * 10) / 10;
      }
      db.reviews.unshift({
        id: `rev-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        orderId: order.id,
        itemId: it.itemId,
        vendorId: order.vendorId,
        studentId: student.id,
        studentName: student.name,
        rating: numRating,
        comment: String(comment || 'Great pickup experience!').trim(),
        createdAt: new Date().toISOString(),
      });
    }
    order.reviewed = true;
    await saveDb(db);
    broadcastCampusSync();
    res.json({ order });
  });

  // ==================== NOTIFICATIONS ====================
  app.get('/api/notifications', requireAuth, async (req, res) => {
    const db = await getDb();
    const { userId, role, vendorId } = req.auth;
    const filtered = db.notifications.filter(n => {
      if (role === 'student' || role === 'faculty') return n.userId === userId;
      if (role === 'vendor') return n.vendorId === vendorId;
      return n.role === 'admin' || !n.userId;
    });
    res.json({ notifications: filtered.slice(0, 30) });
  });

  app.post('/api/notifications/read-all', requireAuth, async (req, res) => {
    const db = await getDb();
    const { userId, role, vendorId } = req.auth;
    db.notifications.forEach(n => {
      if (
        ((role === 'student' || role === 'faculty') && n.userId === userId) ||
        (role === 'vendor' && n.vendorId === vendorId) ||
        role === 'admin'
      ) {
        n.read = true;
      }
    });
    await saveDb(db);
    res.json({ ok: true });
  });

  // ==================== VENDOR ROUTES ====================
  app.get('/api/vendor/dashboard', requireAuth, requireRole('vendor', 'admin'), async (req, res) => {
    const db = await getDb();
    const targetVendorId =
      req.auth?.role === 'admin' && req.query.vendorId
        ? String(req.query.vendorId)
        : req.auth?.vendorId || db.vendors[0]?.id || '';

    const vendor = targetVendorId ? db.vendors.find(v => v.id === targetVendorId) || null : null;
    if (!vendor) {
      res.json({
        vendor: null,
        orders: [],
        prepSchedule: [],
        batches: [],
        congestion: null,
        menuItems: [],
        inventory: [],
        wastage: [],
        economy: db.economy,
      });
      return;
    }
    const orders = db.orders.filter(o => o.vendorId === targetVendorId);
    const prepSchedule = computePrepSchedule(db, targetVendorId);
    const batches = computeOrderBatches(db, targetVendorId);
    const congestion = predictVendorCongestion(db).find(c => c.vendorId === targetVendorId) || null;
    const menuItems = db.menuItems.filter(m => m.vendorId === targetVendorId);
    const inventory = db.inventory.filter(inv => inv.vendorId === targetVendorId);
    const wastage = forecastInventoryAndWastage(db).filter(w => w.vendorId === targetVendorId);

    res.json({
      vendor,
      orders,
      prepSchedule,
      batches,
      congestion,
      menuItems,
      inventory,
      wastage,
      economy: db.economy,
    });
  });

  app.patch('/api/vendor/orders/:id/status', requireAuth, requireRole('vendor', 'admin'), async (req, res) => {
    const db = await getDb();
    const order = db.orders.find(o => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    if (req.auth?.role === 'vendor' && order.vendorId !== req.auth.vendorId) {
      res.status(403).json({ error: 'Cannot update orders from another shop' });
      return;
    }
    const { status } = req.body || {};
    const nowIso = new Date().toISOString();

    order.status = status;
    if (status === 'preparing') {
      order.startedAt = nowIso;
      order.predictedReadyIso = new Date(Date.now() + order.predictedPrepMinutes * 60000).toISOString();
      await pushNotification({
        userId: order.studentId,
        type: 'order',
        title: `Preparing ${order.tokenCode}`,
        message: `${order.vendorName} started cooking your order. Ready in ~${order.predictedPrepMinutes} mins.`,
      });
    } else if (status === 'ready') {
      order.readyAt = nowIso;
      if (order.startedAt) {
        const actualMins = Math.max(
          1,
          Math.round(((Date.now() - new Date(order.startedAt).getTime()) / 60000) * 10) / 10
        );
        order.actualPrepMinutes = actualMins;
        recordActualPrepAndAdapt(db, order.vendorId, order.predictedPrepMinutes, actualMins);
      }
      await pushNotification({
        userId: order.studentId,
        type: 'order',
        title: `Order ${order.tokenCode} Ready for Pickup!`,
        message: `Head to ${order.vendorName} and show QR token ${order.qrToken}.`,
      });
    } else if (status === 'collected') {
      order.collectedAt = nowIso;
    } else if (status === 'no_show') {
      const stu = db.users.find(u => u.id === order.studentId);
      if (stu) stu.noShowCount += 1;
      await pushNotification({
        userId: order.studentId,
        type: 'rush',
        title: `Missed Pickup (${order.tokenCode})`,
        message: `Order ${order.tokenCode} was marked as uncollected after its pickup window.`,
      });
    }

    await saveDb(db);
    io.to(`vendor:${order.vendorId}`).emit('order:updated', order);
    io.to(`student:${order.studentId}`).emit('order:updated', order);
    io.to('admin').emit('order:updated', order);
    broadcastCampusSync();
    res.json({ order });
  });

  app.post('/api/vendor/orders/batch-start', requireAuth, requireRole('vendor', 'admin'), async (req, res) => {
    const db = await getDb();
    const { orderIds, batchId } = req.body || {};
    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      res.status(400).json({ error: 'orderIds array required' });
      return;
    }
    const nowIso = new Date().toISOString();
    const updated = [];
    for (const id of orderIds) {
      const ord = db.orders.find(o => o.id === id);
      if (ord && (ord.status === 'scheduled' || ord.status === 'queued')) {
        ord.status = 'preparing';
        ord.startedAt = nowIso;
        ord.batchGroupId = batchId || ord.batchGroupId;
        updated.push(ord);
        io.to(`student:${ord.studentId}`).emit('order:updated', ord);
      }
    }
    await saveDb(db);
    broadcastCampusSync();
    res.json({ updatedCount: updated.length, orders: updated });
  });

  app.post('/api/vendor/orders/:id/delay', requireAuth, requireRole('vendor', 'admin'), async (req, res) => {
    const db = await getDb();
    const order = db.orders.find(o => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const mins = Math.max(1, Number(req.body?.minutes || 5));
    order.delayMinutes += mins;
    order.predictedReadyIso = new Date(new Date(order.predictedReadyIso).getTime() + mins * 60000).toISOString();
    order.predictedPickupEtaIso = new Date(new Date(order.predictedPickupEtaIso).getTime() + mins * 60000).toISOString();
    await saveDb(db);

    await pushNotification({
      userId: order.studentId,
      type: 'delay',
      title: `Pickup Delay Notice (${order.tokenCode})`,
      message: `${order.vendorName} added +${mins} min prep buffer due to kitchen rush. Updated ETA reflected.`,
    });

    io.to(`student:${order.studentId}`).emit('order:updated', order);
    io.to(`vendor:${order.vendorId}`).emit('order:updated', order);
    broadcastCampusSync();
    res.json({ order });
  });

  app.post('/api/vendor/verify-qr', requireAuth, requireRole('vendor', 'admin'), async (req, res) => {
    const db = await getDb();
    const rawCode = String(req.body?.code || '').trim();
    if (!rawCode) {
      res.status(400).json({ error: 'Enter or scan a QR token or pickup code' });
      return;
    }

    let lookup = rawCode;
    try {
      const parsed = JSON.parse(rawCode);
      if (parsed.qrToken) lookup = parsed.qrToken;
      else if (parsed.token) lookup = parsed.token;
    } catch {
      // Plain token string
    }

    const order = db.orders.find(
      o =>
        o.qrToken.toLowerCase() === lookup.toLowerCase() ||
        o.tokenCode.toLowerCase() === lookup.toLowerCase() ||
        (o.groupCode && o.groupCode.toLowerCase() === lookup.toLowerCase())
    );

    if (!order) {
      res.status(404).json({ error: 'No matching order token found' });
      return;
    }
    if (order.status === 'cancelled') {
      res.status(400).json({ error: `Order ${order.tokenCode} was cancelled & refunded` });
      return;
    }

    order.status = 'collected';
    order.collectedAt = new Date().toISOString();
    await saveDb(db);

    await pushNotification({
      userId: order.studentId,
      type: 'order',
      title: `Order ${order.tokenCode} Collected`,
      message: `Enjoy your meal from ${order.vendorName}! Leave a quick rating in History.`,
    });

    io.to(`student:${order.studentId}`).emit('order:updated', order);
    io.to(`vendor:${order.vendorId}`).emit('order:updated', order);
    broadcastCampusSync();
    res.json({ verified: true, order });
  });

  app.post('/api/vendor/menu', requireAuth, requireRole('vendor', 'admin'), async (req, res) => {
    const db = await getDb();
    const vendorId = req.auth?.role === 'admin' ? req.body.vendorId : req.auth?.vendorId;
    const { name, category, description, price, basePrepMinutes, stock, isVeg, imageUrl } = req.body || {};
    if (!vendorId || !name || !price) {
      res.status(400).json({ error: 'Vendor, item name, and price are required' });
      return;
    }
    const safeImage =
      typeof imageUrl === 'string' && imageUrl.trim()
        ? imageUrl.trim()
        : '/src/assets/images/dish_paneer_bowl_1794820704790.jpg';

    const basePrice = Math.max(1, Number(price));
    const multiplier = db.economy?.multiplier || 1;
    const activePrice = applyMultiplierToPrice(basePrice, multiplier);

    const newItem = {
      id: `item-${Date.now()}`,
      vendorId,
      name: String(name).trim(),
      category: String(category || 'Snacks'),
      description: String(description || 'Freshly prepared counter special.'),
      basePrice,
      price: activePrice,
      basePrepMinutes: Math.max(2, Number(basePrepMinutes || 5)),
      stock: Math.max(0, Number(stock || 30)),
      dailyTarget: Math.max(10, Number(stock || 30)),
      available: true,
      isVeg: isVeg !== false,
      tags: ['Fresh', 'Pre-Order'],
      imageUrl: safeImage,
      rating: 4.7,
      ratingCount: 1,
      customizations: [],
    };
    db.menuItems.push(newItem);
    await saveDb(db);
    broadcastCampusSync();
    res.status(201).json({ item: newItem });
  });

  app.patch('/api/vendor/menu/:id', requireAuth, requireRole('vendor', 'admin'), async (req, res) => {
    const db = await getDb();
    const item = db.menuItems.find(m => m.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Menu item not found' });
      return;
    }
    if (req.auth?.role === 'vendor' && item.vendorId !== req.auth.vendorId) {
      res.status(403).json({ error: 'Cannot modify items from another shop' });
      return;
    }
    const { price, stock, available, basePrepMinutes, name, category, description, isVeg, imageUrl } = req.body || {};
    if (price !== undefined) {
      const nextPrice = Math.max(1, Number(price));
      const multiplier = db.economy?.multiplier || 1;
      item.price = nextPrice;
      item.basePrice = Math.max(1, Math.round(nextPrice / multiplier));
    }
    if (stock !== undefined) item.stock = Math.max(0, Number(stock));
    if (available !== undefined) item.available = Boolean(available);
    if (basePrepMinutes !== undefined) item.basePrepMinutes = Math.max(1, Number(basePrepMinutes));
    if (name !== undefined) item.name = String(name).trim();
    if (category !== undefined) item.category = String(category).trim();
    if (description !== undefined) item.description = String(description).trim();
    if (isVeg !== undefined) item.isVeg = Boolean(isVeg);
    if (typeof imageUrl === 'string' && imageUrl.trim()) item.imageUrl = imageUrl.trim();
    await saveDb(db);
    broadcastCampusSync();
    res.json({ item });
  });

  app.delete('/api/vendor/menu/:id', requireAuth, requireRole('vendor', 'admin'), async (req, res) => {
    const db = await getDb();
    const idx = db.menuItems.findIndex(m => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Menu item not found' });
      return;
    }
    if (req.auth?.role === 'vendor' && db.menuItems[idx].vendorId !== req.auth.vendorId) {
      res.status(403).json({ error: 'Cannot delete items from another shop' });
      return;
    }
    db.menuItems.splice(idx, 1);
    await saveDb(db);
    broadcastCampusSync();
    res.json({ deleted: true });
  });

  app.patch('/api/vendor/inventory/:id', requireAuth, requireRole('vendor', 'admin'), async (req, res) => {
    const db = await getDb();
    const inv = db.inventory.find(i => i.id === req.params.id);
    if (!inv) {
      res.status(404).json({ error: 'Inventory item not found' });
      return;
    }
    if (req.body?.currentStock !== undefined) {
      inv.currentStock = Math.max(0, Number(req.body.currentStock));
    }
    await saveDb(db);
    res.json({ item: inv });
  });

  app.patch('/api/vendor/status', requireAuth, requireRole('vendor', 'admin'), async (req, res) => {
    const db = await getDb();
    const vendorId = req.auth?.role === 'admin' ? req.body.vendorId : req.auth?.vendorId;
    const vendor = db.vendors.find(v => v.id === vendorId);
    if (!vendor) {
      res.status(404).json({ error: 'Vendor not found' });
      return;
    }
    if (req.body?.status) vendor.status = req.body.status;
    if (req.body?.activeStaff !== undefined) vendor.activeStaff = Math.max(1, Number(req.body.activeStaff));
    if (req.body?.capacityPerSlot !== undefined) vendor.capacityPerSlot = Math.max(2, Number(req.body.capacityPerSlot));
    await saveDb(db);
    broadcastCampusSync();
    res.json({ vendor });
  });

  // ==================== ADMIN ROUTES ====================
  app.get('/api/admin/dashboard', requireAuth, requireRole('admin'), async (_req, res) => {
    const db = await getDb();
    const demandForecast = forecastDemand(db);
    const congestion = predictVendorCongestion(db);
    const heatmap = buildCampusHeatmap(db);
    const wastageForecast = forecastInventoryAndWastage(db);
    const accuracy = computePredictionAccuracy(db);

    const paidOrders = db.orders.filter(o => o.paymentStatus === 'paid');
    const totalRevenue = paidOrders.reduce((s, o) => s + o.total, 0);
    const registeredStudentsCount = db.users.filter(u => u.role === 'student').length;
    const registeredFacultyCount = db.users.filter(u => u.role === 'faculty').length;
    const registeredVendorsCount = db.vendors.length;

    const vendorComparison = db.vendors.map(v => {
      const owner = db.users.find(u => u.role === 'vendor' && u.vendorId === v.id);
      const canteen = db.canteens.find(c => c.id === v.canteenId);
      const vOrders = paidOrders.filter(o => o.vendorId === v.id);
      const collectedOrders = vOrders.filter(o => o.status === 'collected').length;
      const noShows = vOrders.filter(o => o.status === 'no_show').length;
      const revenue = vOrders.reduce((s, o) => s + o.total, 0);
      const cogsCost = Math.round(revenue * 0.58);
      const wastageCost = wastageForecast
        .filter(w => w.vendorId === v.id)
        .reduce((s, w) => s + w.estimatedWastageCost, 0);
      const netProfit = Math.round(revenue - cogsCost - wastageCost * 0.15);
      const profitMarginPct = revenue > 0 ? Math.round((netProfit / revenue) * 100) : 0;
      const itemsCount = db.menuItems.filter(m => m.vendorId === v.id).length;

      return {
        vendorId: v.id,
        name: v.name,
        ownerName: owner ? owner.name : 'Assigned Manager',
        ownerEmail: owner ? owner.email : '—',
        canteenName: canteen ? canteen.name : 'Campus Canteen',
        counterCode: v.counterCode,
        cuisine: v.cuisine,
        status: v.status,
        activeStaff: v.activeStaff,
        itemsCount,
        orders: vOrders.length,
        collectedOrders,
        revenue,
        cogsCost,
        wastageCost,
        netProfit,
        profitMarginPct,
        avgPrepMins: v.avgPrepMins,
        rating: v.rating,
        noShows,
        logoUrl: v.logoUrl,
      };
    });

    const totalNetProfit = vendorComparison.reduce((s, v) => s + v.netProfit, 0);

    res.json({
      users: db.users.map(toPublicUser),
      registeredStudentsCount,
      registeredFacultyCount,
      registeredVendorsCount,
      canteens: db.canteens,
      vendors: db.vendors,
      breakWindows: db.breakWindows,
      menuItems: db.menuItems,
      orders: [...db.orders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      demandForecast,
      congestion,
      heatmap,
      wastageForecast,
      accuracy,
      totalRevenue,
      totalNetProfit,
      vendorComparison,
      economy: db.economy,
    });
  });

  // ==================== ADMIN DAILY ECONOMY PRICING ====================
  app.get('/api/admin/economy', requireAuth, requireRole('admin'), async (_req, res) => {
    const db = await getDb();
    res.json({
      economy: db.economy,
      shopsCount: db.vendors.length,
      itemsCount: db.menuItems.length,
    });
  });

  app.post('/api/admin/economy', requireAuth, requireRole('admin'), async (req, res) => {
    const db = await getDb();
    const adminUser = db.users.find(u => u.id === req.auth?.userId);
    const rawPct = Number(req.body?.adjustmentPct);
    if (!Number.isFinite(rawPct)) {
      res.status(400).json({ error: 'Valid numeric adjustment percentage is required' });
      return;
    }

    const adjustmentPct = Math.max(-50, Math.min(100, Math.round(rawPct * 10) / 10));
    const multiplier = Math.round((1 + adjustmentPct / 100) * 10000) / 10000;
    const dateLabel = String(req.body?.dateLabel || new Date().toISOString().slice(0, 10)).trim();
    const regimeLabel = String(
      req.body?.regimeLabel ||
        (adjustmentPct > 0
          ? 'Daily Cost Surge'
          : adjustmentPct < 0
          ? 'Student Relief Discount'
          : 'Normal Economy')
    ).trim();
    const note = String(
      req.body?.note ||
        `Applied ${adjustmentPct >= 0 ? `+${adjustmentPct}` : adjustmentPct}% daily economy adjustment across all shops.`
    ).trim();
    const nowIso = new Date().toISOString();

    // Automatically update prices for all dishes across ALL vendor shops currently present
    let itemsUpdatedCount = 0;
    for (const item of db.menuItems) {
      if (typeof item.basePrice !== 'number' || item.basePrice <= 0) {
        item.basePrice = item.price;
      }
      item.price = applyMultiplierToPrice(item.basePrice, multiplier);
      itemsUpdatedCount += 1;
    }

    const historyEntry = {
      id: `econ-${Date.now()}`,
      dateLabel,
      regimeLabel,
      adjustmentPct,
      multiplier,
      note,
      updatedBy: adminUser?.name || 'Campus Admin',
      updatedAt: nowIso,
      shopsUpdatedCount: db.vendors.length,
      itemsUpdatedCount,
    };

    const prevHistory = Array.isArray(db.economy?.history) ? db.economy.history : [];
    db.economy = {
      id: 'current',
      dateLabel,
      regimeLabel,
      adjustmentPct,
      multiplier,
      note,
      updatedBy: adminUser?.name || 'Campus Admin',
      updatedAt: nowIso,
      history: [historyEntry, ...prevHistory].slice(0, 25),
    };

    await saveDb(db);

    for (const v of db.vendors) {
      await pushNotification({
        vendorId: v.id,
        type: 'rush',
        title: `Daily Economy Pricing Updated (${adjustmentPct >= 0 ? `+${adjustmentPct}%` : `${adjustmentPct}%`})`,
        message: `${regimeLabel}: All menu prices in ${v.name} updated automatically.`,
      });
    }

    io.to('campus').emit('economy:updated', db.economy);
    broadcastCampusSync();

    res.json({
      economy: db.economy,
      shopsUpdatedCount: db.vendors.length,
      itemsUpdatedCount,
      menuItems: db.menuItems,
    });
  });

  app.post('/api/admin/economy/reset', requireAuth, requireRole('admin'), async (req, res) => {
    const db = await getDb();
    const adminUser = db.users.find(u => u.id === req.auth?.userId);
    const nowIso = new Date().toISOString();
    const dateLabel = new Date().toISOString().slice(0, 10);

    let itemsUpdatedCount = 0;
    for (const item of db.menuItems) {
      if (typeof item.basePrice !== 'number' || item.basePrice <= 0) {
        item.basePrice = item.price;
      }
      item.price = item.basePrice;
      itemsUpdatedCount += 1;
    }

    const historyEntry = {
      id: `econ-${Date.now()}`,
      dateLabel,
      regimeLabel: 'Baseline Reset',
      adjustmentPct: 0,
      multiplier: 1.0,
      note: 'Restored original base food prices across all campus shops.',
      updatedBy: adminUser?.name || 'Campus Admin',
      updatedAt: nowIso,
      shopsUpdatedCount: db.vendors.length,
      itemsUpdatedCount,
    };

    const prevHistory = Array.isArray(db.economy?.history) ? db.economy.history : [];
    db.economy = {
      id: 'current',
      dateLabel,
      regimeLabel: 'Normal Economy',
      adjustmentPct: 0,
      multiplier: 1.0,
      note: 'Standard daily market baseline pricing across all shops.',
      updatedBy: adminUser?.name || 'Campus Admin',
      updatedAt: nowIso,
      history: [historyEntry, ...prevHistory].slice(0, 25),
    };

    await saveDb(db);
    io.to('campus').emit('economy:updated', db.economy);
    broadcastCampusSync();

    res.json({
      economy: db.economy,
      shopsUpdatedCount: db.vendors.length,
      itemsUpdatedCount,
      menuItems: db.menuItems,
    });
  });

  app.post('/api/admin/canteens', requireAuth, requireRole('admin'), async (req, res) => {
    const db = await getDb();
    const { name, building, countersCount } = req.body || {};
    if (!name || !building) {
      res.status(400).json({ error: 'Name and building required' });
      return;
    }
    const c = {
      id: `cnt-${Date.now()}`,
      name: String(name).trim(),
      building: String(building).trim(),
      countersCount: Number(countersCount || 1),
      status: 'open',
    };
    db.canteens.push(c);
    await saveDb(db);
    broadcastCampusSync();
    res.status(201).json({ canteen: c });
  });

  app.post('/api/admin/vendors', requireAuth, requireRole('admin'), async (req, res) => {
    const db = await getDb();
    const {
      name,
      cuisine,
      canteenId,
      counterCode,
      capacityPerSlot,
      ownerName,
      ownerEmail,
      ownerPassword,
      logoUrl,
    } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanCounter = String(counterCode || 'C-01').trim().toUpperCase();
    const targetCanteen = String(canteenId || db.canteens[0]?.id || 'cnt-1');
    const cleanLogoUrl = logoUrl && String(logoUrl).trim() ? String(logoUrl).trim() : undefined;

    if (!cleanName || !targetCanteen) {
      res.status(400).json({ error: 'Shop name and canteen are required' });
      return;
    }
    if (db.vendors.some(v => v.name.toLowerCase() === cleanName.toLowerCase())) {
      res.status(409).json({ error: 'A shop with this name is already registered. One shop per vendor counter.' });
      return;
    }
    if (db.vendors.some(v => v.canteenId === targetCanteen && v.counterCode.toLowerCase() === cleanCounter.toLowerCase())) {
      res.status(409).json({ error: `Counter ${cleanCounter} in this canteen is already assigned.` });
      return;
    }

    const normEmail = ownerEmail ? String(ownerEmail).trim().toLowerCase() : '';
    if (normEmail && db.users.some(u => u.email.toLowerCase() === normEmail)) {
      res.status(409).json({ error: 'A user account with this owner email already exists' });
      return;
    }
    if (normEmail && !ownerPassword) {
      res.status(400).json({ error: 'Password is required when creating a vendor login account' });
      return;
    }

    const vendorId = `vnd-${Date.now()}`;
    const v = {
      id: vendorId,
      canteenId: targetCanteen,
      name: cleanName,
      cuisine: String(cuisine || 'Campus Specials').trim(),
      counterCode: cleanCounter,
      capacityPerSlot: Math.max(4, Number(capacityPerSlot || 12)),
      activeStaff: 3,
      prepEfficiencyFactor: 1.0,
      rating: 4.8,
      status: 'open',
      avgPrepMins: 5.0,
      ...(cleanLogoUrl ? { logoUrl: cleanLogoUrl } : {}),
    };
    db.vendors.push(v);

    let createdOwner = null;
    if (normEmail && ownerPassword) {
      const vendorUser = {
        id: `vnd-u-${Date.now()}`,
        name: String(ownerName || cleanName).trim(),
        email: normEmail,
        passwordHash: bcrypt.hashSync(String(ownerPassword), 10),
        role: 'vendor',
        vendorId,
        noShowCount: 0,
        totalOrders: 0,
        active: true,
        createdAt: new Date().toISOString(),
      };
      db.users.push(vendorUser);
      createdOwner = toPublicUser(vendorUser);
    }

    await saveDb(db);
    broadcastCampusSync();
    res.status(201).json({ vendor: v, owner: createdOwner });
  });

  app.delete('/api/admin/vendors/:id', requireAuth, requireRole('admin'), async (req, res) => {
    const db = await getDb();
    const idx = db.vendors.findIndex(v => v.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Vendor shop not found' });
      return;
    }
    const vendorId = db.vendors[idx].id;
    db.vendors.splice(idx, 1);
    db.menuItems = db.menuItems.filter(m => m.vendorId !== vendorId);
    db.inventory = db.inventory.filter(inv => inv.vendorId !== vendorId);
    db.users.forEach(u => {
      if (u.vendorId === vendorId) {
        delete u.vendorId;
      }
    });
    await saveDb(db);
    broadcastCampusSync();
    res.json({ deleted: true, vendorId });
  });

  app.delete('/api/admin/orders/live', requireAuth, requireRole('admin'), async (req, res) => {
    const db = await getDb();
    const clearAll = req.query.scope === 'all';
    const before = db.orders.length;
    if (clearAll) {
      db.orders = [];
      db.reviews = [];
      db.users.forEach(u => {
        u.totalOrders = 0;
        u.noShowCount = 0;
      });
    } else {
      db.orders = db.orders.filter(
        o => o.status !== 'scheduled' && o.status !== 'queued' && o.status !== 'preparing' && o.status !== 'ready'
      );
    }
    const clearedCount = before - db.orders.length;
    await saveDb(db);
    broadcastCampusSync();
    res.json({ clearedCount, remainingOrders: db.orders.length });
  });

  app.post('/api/admin/breaks', requireAuth, requireRole('admin'), async (req, res) => {
    const db = await getDb();
    const { label, startTime, endTime, expectedStudents } = req.body || {};
    if (!label || !startTime || !endTime) {
      res.status(400).json({ error: 'Label, startTime, and endTime required' });
      return;
    }
    const brk = {
      id: `brk-${Date.now()}`,
      label: String(label).trim(),
      startTime: String(startTime),
      endTime: String(endTime),
      expectedStudents: Number(expectedStudents || 250),
      active: true,
    };
    db.breakWindows.push(brk);
    await saveDb(db);
    broadcastCampusSync();
    res.status(201).json({ breakWindow: brk });
  });

  app.patch('/api/admin/users/:id', requireAuth, requireRole('admin'), async (req, res) => {
    const db = await getDb();
    const user = db.users.find(u => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (req.body?.active !== undefined) user.active = Boolean(req.body.active);
    if (req.body?.role && ['student', 'faculty', 'vendor', 'admin'].includes(req.body.role)) {
      const nextRole = req.body.role;
      user.role = nextRole;
      if (nextRole === 'vendor') {
        if (req.body?.vendorId && db.vendors.some(v => v.id === req.body.vendorId)) {
          user.vendorId = String(req.body.vendorId);
        } else if (!user.vendorId) {
          user.vendorId = db.vendors[0]?.id;
        }
      }
    }
    await saveDb(db);
    broadcastCampusSync();
    res.json({ user: toPublicUser(user) });
  });

  app.delete('/api/admin/users/:id', requireAuth, requireRole('admin'), async (req, res) => {
    const db = await getDb();
    const userIndex = db.users.findIndex(u => u.id === req.params.id);
    if (userIndex === -1) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (db.users[userIndex].id === req.auth?.userId) {
      res.status(400).json({ error: 'Cannot remove the currently signed-in admin' });
      return;
    }
    const removed = db.users.splice(userIndex, 1)[0];
    db.orders = db.orders.filter(o => o.studentId !== removed.id);
    db.notifications = db.notifications.filter(n => n.userId !== removed.id);
    await saveDb(db);
    broadcastCampusSync();
    res.json({ removedUserId: removed.id });
  });

  app.get('/api/admin/export', requireAuth, requireRole('admin'), async (req, res) => {
    const db = await getDb();
    const format = String(req.query.format || 'csv');
    if (format === 'json') {
      res.setHeader('Content-Disposition', 'attachment; filename="quickcrave-report.json"');
      res.json({
        generatedAt: new Date().toISOString(),
        economy: db.economy,
        orders: db.orders.map(({ qrDataUrl: _q, ...o }) => o),
        wastageForecast: forecastInventoryAndWastage(db),
        accuracy: computePredictionAccuracy(db),
      });
      return;
    }

    const header = 'Token,Student,Vendor,Slot,Status,TotalINR,PredictedPrepMins,ActualPrepMins,NoShowRisk';
    const rows = db.orders.map(o =>
      [
        o.tokenCode,
        `"${o.studentName}"`,
        `"${o.vendorName}"`,
        `"${o.slotLabel}"`,
        o.status,
        o.total,
        o.predictedPrepMinutes,
        o.actualPrepMinutes ?? '',
        o.noShowRiskScore,
      ].join(',')
    );
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="quickcrave-orders.csv"');
    res.send([header, ...rows].join('\n'));
  });

  // ==================== AI INSIGHTS & ASSISTANT ====================
  app.get('/api/ai/insights', requireAuth, async (_req, res) => {
    const db = await getDb();
    const insights = await generateOperationalInsights(db);
    res.json(insights);
  });

  app.post('/api/ai/chat', async (req, res) => {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'Message is required' });
      return;
    }
    let authPayload;
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      try {
        authPayload = jwt.verify(header.slice(7), JWT_SECRET);
      } catch {
        // Fallback to guest context if token expired
      }
    }
    const db = await getDb();
    const history = Array.isArray(req.body?.history) ? req.body.history : [];
    const result = await answerAiAssistant(
      db,
      authPayload?.role || 'guest',
      authPayload?.userId || '',
      authPayload?.vendorId,
      message,
      history
    );
    res.json(result);
  });

  // ==================== BACKGROUND SCHEDULED ORDER ORCHESTRATOR ====================
  const schedulerInterval = setInterval(async () => {
    try {
      const db = await getDb();
      const now = Date.now();
      let changed = false;
      for (const ord of db.orders) {
        if (ord.status === 'scheduled' && new Date(ord.aiRecommendedStartIso).getTime() <= now) {
          ord.status = 'queued';
          ord.priorityScore = Math.min(100, ord.priorityScore + 22);
          changed = true;
          await pushNotification({
            vendorId: ord.vendorId,
            type: 'rush',
            title: `Start Scheduled Order ${ord.tokenCode}`,
            message: `AI scheduler moved ${ord.tokenCode} (${ord.slotLabel}) to active queue.`,
          });
          io.to(`vendor:${ord.vendorId}`).emit('order:updated', ord);
          io.to(`student:${ord.studentId}`).emit('order:updated', ord);
        }
      }
      if (changed) {
        await saveDb(db);
        broadcastCampusSync();
      }
    } catch {
      // Ignore transient scheduler tick errors
    }
  }, 15000);

  // ==================== VITE / STATIC SERVING ====================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`QuickCrave MERN server running on http://0.0.0.0:${PORT}`);
  });

  const handleShutdown = async () => {
    clearInterval(schedulerInterval);
    await closeMongo();
    process.exit(0);
  };
  process.on('SIGINT', handleShutdown);
  process.on('SIGTERM', handleShutdown);
}

startServer();
