import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';
import {
  CATEGORY_POINTS,
  REWARD_TIERS,
  UPLOAD_ROOT,
  db,
  getRewardLevelForPoints,
} from './server/db.ts';
import {
  type AuthedRequest,
  attachUser,
  clearSessionCookie,
  createSession,
  csrfGuard,
  hashPassword,
  requireAdmin,
  requireAuth,
  setSessionCookie,
  validateEmail,
  validatePassword,
  validatePhone,
  validateUsername,
  verifyPassword,
} from './server/auth.ts';

const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png']);
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov']);

function makeStorage() {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, UPLOAD_ROOT);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
      cb(null, safeName);
    },
  });
}

const uploadComplaintImages = multer({
  storage: makeStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMAGE_EXTS.has(ext) && /^image\/(jpeg|jpg|png)$/i.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, JPEG, and PNG images up to 5MB are allowed.'));
    }
  },
});

const uploadSingleImage = multer({
  storage: makeStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMAGE_EXTS.has(ext) && /^image\/(jpeg|jpg|png)$/i.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, JPEG, and PNG images up to 5MB are allowed.'));
    }
  },
});

const uploadTutorialVideo = multer({
  storage: makeStorage(),
  limits: { fileSize: 100 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_VIDEO_EXTS.has(ext) && /^video\/(mp4|webm|quicktime)$/i.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only MP4, WebM, or MOV video files up to 100MB are allowed.'));
    }
  },
});

function generateComplaintCode(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CC-${year}-${suffix}`;
}

function getSafeAdminStatus() {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  const adminRow = db
    .prepare("SELECT id, email, username FROM users WHERE role = 'ADMIN' LIMIT 1")
    .get() as { id: string; email: string; username: string } | undefined;
  return {
    envConfigured: envPasscode.length > 0,
    hasAdminAccount: Boolean(adminRow),
    needsBootstrap: envPasscode.length === 0 && !adminRow,
  };
}

function createNotification(
  userId: string,
  complaintId: string,
  messageEn: string,
  messageTe: string,
  type: string
) {
  db.prepare(
    `INSERT INTO notifications (id, userId, complaintId, messageEn, messageTe, type, isRead, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(crypto.randomUUID(), userId, complaintId, messageEn, messageTe, type, new Date().toISOString());
}

function logAdminActivity(
  adminId: string,
  adminName: string,
  action: string,
  targetType: string,
  targetId: string,
  details: string
) {
  db.prepare(
    `INSERT INTO admin_activity_logs (id, adminId, adminName, action, targetType, targetId, details, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), adminId, adminName, action, targetType, targetId, details, new Date().toISOString());
}

function csvEscape(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const VALID_CATEGORIES = new Set(['DRAINAGE', 'ROAD', 'WASTE', 'STREET_LIGHT', 'OTHER']);

function cleanupUploadedFiles(files?: Express.Multer.File[] | Express.Multer.File | null) {
  if (!files) return;
  const list = Array.isArray(files) ? files : [files];
  for (const file of list) {
    if (file?.path) {
      fs.unlink(file.path, () => {});
    }
  }
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  app.use(attachUser);
  app.use('/api', csrfGuard);

  // Serve uploaded files safely with path confinement
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const raw = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_.-]+$/.test(raw)) {
      res.status(400).json({ error: 'Invalid filename' });
      return;
    }
    const resolved = path.resolve(UPLOAD_ROOT, raw);
    if (!resolved.startsWith(UPLOAD_ROOT + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    res.sendFile(resolved);
  });

  // ---------------------------------------------------------------------------
  // AUTH ROUTES (CITIZEN + ADMIN)
  // ---------------------------------------------------------------------------
  app.get('/api/auth/me', (req: AuthedRequest, res: Response) => {
    if (!req.user) {
      res.json({ user: null });
      return;
    }
    const rewards = db
      .prepare('SELECT levelKey, badgeTitle, awardedAt FROM rewards WHERE userId = ? ORDER BY awardedAt DESC')
      .all(req.user.id);
    const tier = getRewardLevelForPoints(req.user.points);
    res.json({
      user: {
        ...req.user,
        rewardLevel: tier,
        rewards,
      },
    });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const body = req.body || {};
    const fullName = String(body.fullName || '').trim();
    const username = String(body.username || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    const city = String(body.city || '').trim();
    const area = String(body.area || '').trim();
    const password = String(body.password || '');
    const confirmPassword = String(body.confirmPassword || '');

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
      return;
    }
    if (!validateUsername(username)) {
      res.status(400).json({
        error: 'Username must be 6-12 characters, start with a lowercase letter, and contain only lowercase letters and numbers.',
      });
      return;
    }
    if (!validateEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!validatePhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone number (10-15 digits).' });
      return;
    }
    if (city.length < 2 || city.length > 80 || area.length < 2 || area.length > 80) {
      res.status(400).json({ error: 'Village/City and Area/Locality are required.' });
      return;
    }
    if (!validatePassword(password)) {
      res.status(400).json({
        error: 'Password must be 8-12 characters with at least one uppercase letter, lowercase letter, number, and special character.',
      });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const existing = db
      .prepare('SELECT id, email, username FROM users WHERE email = ? OR username = ?')
      .get(email, username) as { id: string; email: string; username: string } | undefined;

    if (existing) {
      res.status(409).json({
        error: existing.email === email ? 'An account with this email already exists.' : 'This username is already taken.',
      });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    db.prepare(
      `INSERT INTO users (id, fullName, username, email, phone, city, area, passwordHash, role, points, avatarUrl, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'USER', 0, '', ?, ?)`
    ).run(id, fullName, username, email, phone, city, area, passwordHash, now, now);

    const token = createSession(id);
    setSessionCookie(res, token);

    const user = db
      .prepare('SELECT id, fullName, username, email, phone, city, area, role, points, avatarUrl, createdAt, updatedAt FROM users WHERE id = ?')
      .get(id) as Record<string, unknown>;

    res.status(201).json({
      user: {
        ...user,
        rewardLevel: getRewardLevelForPoints(0),
        rewards: [],
      },
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const userRow = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email) as (Record<string, unknown> & { passwordHash: string; role: string; id: string; points: number }) | undefined;

    // Generic message so we never reveal whether email or password was wrong
    if (!userRow || userRow.role !== 'USER' || !verifyPassword(password, userRow.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials. Please check your email and password.' });
      return;
    }

    const token = createSession(userRow.id);
    setSessionCookie(res, token);

    const { passwordHash: _ph, ...safeUser } = userRow;
    const rewards = db
      .prepare('SELECT levelKey, badgeTitle, awardedAt FROM rewards WHERE userId = ? ORDER BY awardedAt DESC')
      .all(userRow.id);

    res.json({
      user: {
        ...safeUser,
        rewardLevel: getRewardLevelForPoints(userRow.points),
        rewards,
      },
    });
  });

  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const username = String(req.body?.username || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    const confirmPassword = String(req.body?.confirmPassword || '');

    if (!validateEmail(email) || !username || !phone || !newPassword) {
      res.status(400).json({ error: 'All verification fields and a new password are required.' });
      return;
    }
    if (!validatePassword(newPassword)) {
      res.status(400).json({
        error: 'New password must be 8-12 characters with uppercase, lowercase, number, and special character.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const row = db
      .prepare("SELECT id, phone FROM users WHERE email = ? AND username = ? AND role = 'USER'")
      .get(email, username) as { id: string; phone: string } | undefined;

    const cleanInputPhone = phone.replace(/\D/g, '');
    const cleanStoredPhone = (row?.phone || '').replace(/\D/g, '');

    if (!row || cleanInputPhone !== cleanStoredPhone) {
      res.status(400).json({ error: 'Verification details did not match an account.' });
      return;
    }

    db.prepare('UPDATE users SET passwordHash = ?, updatedAt = ? WHERE id = ?').run(
      hashPassword(newPassword),
      new Date().toISOString(),
      row.id
    );
    db.prepare('DELETE FROM sessions WHERE userId = ?').run(row.id);
    res.json({ message: 'Password updated successfully. You can now log in with your new password.' });
  });

  app.post('/api/auth/logout', (req: AuthedRequest, res: Response) => {
    if (req.sessionTokenHash) {
      db.prepare('DELETE FROM sessions WHERE tokenHash = ?').run(req.sessionTokenHash);
    }
    clearSessionCookie(res);
    res.json({ success: true });
  });

  // Admin auth status + one-time secure bootstrap (only when ADMIN_PASSCODE unset and no admin exists)
  app.get('/api/auth/admin/status', (_req: Request, res: Response) => {
    res.json(getSafeAdminStatus());
  });

  app.post('/api/auth/admin/bootstrap', (req: Request, res: Response) => {
    const status = getSafeAdminStatus();
    if (!status.needsBootstrap) {
      res.status(403).json({ error: 'Administrator account is already configured.' });
      return;
    }

    const fullName = String(req.body?.fullName || '').trim();
    const username = String(req.body?.username || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const confirmPassword = String(req.body?.confirmPassword || '');

    if (fullName.length < 2 || !validateUsername(username) || !validateEmail(email)) {
      res.status(400).json({ error: 'Valid full name, username (6-12 lowercase alphanumeric), and email are required.' });
      return;
    }
    if (!validatePassword(password) || password !== confirmPassword) {
      res.status(400).json({ error: 'Password must be 8-12 chars with upper, lower, number, special char, and match confirmation.' });
      return;
    }

    const dup = db.prepare('SELECT id FROM users WHERE email = ? OR username = ?').get(email, username);
    if (dup) {
      res.status(409).json({ error: 'Email or username already exists.' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    const claimTx = db.transaction(() => {
      const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1").get();
      if (existingAdmin) {
        throw new Error('ALREADY_CLAIMED');
      }
      db.prepare(
        `INSERT INTO users (id, fullName, username, email, phone, city, area, passwordHash, role, points, avatarUrl, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, '0000000000', 'Municipal HQ', 'Central Administration', ?, 'ADMIN', 0, '', ?, ?)`
      ).run(id, fullName, username, email, passwordHash, now, now);
    });

    try {
      claimTx();
    } catch {
      res.status(403).json({ error: 'Administrator account already claimed.' });
      return;
    }

    const token = createSession(id);
    setSessionCookie(res, token);
    logAdminActivity(id, fullName, 'ADMIN_CLAIM', 'USER', id, 'Initial administrator claimed');

    const user = db
      .prepare('SELECT id, fullName, username, email, phone, city, area, role, points, avatarUrl, createdAt, updatedAt FROM users WHERE id = ?')
      .get(id) as Record<string, unknown>;
    res.status(201).json({
      user: {
        ...user,
        rewardLevel: getRewardLevelForPoints(0),
        rewards: [],
      },
    });
  });

  app.post('/api/auth/admin/login', (req: Request, res: Response) => {
    const identifier = String(req.body?.identifier || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      res.status(400).json({ error: 'Administrator email/username and password are required.' });
      return;
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();

    // If server-configured env ADMIN_PASSCODE is present, check against env credentials first
    if (envPasscode.length > 0 && safeEqualStrings(password, envPasscode) && (!envEmail || identifier === envEmail || identifier === 'admin')) {
      let adminUser = db
        .prepare("SELECT * FROM users WHERE role = 'ADMIN' AND (email = ? OR username = ?) LIMIT 1")
        .get(envEmail || identifier, identifier) as (Record<string, unknown> & { id: string; points: number }) | undefined;

      if (!adminUser) {
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        const emailToUse = envEmail || (validateEmail(identifier) ? identifier : 'admin@civicconnect.local');
        db.prepare(
          `INSERT INTO users (id, fullName, username, email, phone, city, area, passwordHash, role, points, avatarUrl, createdAt, updatedAt)
           VALUES (?, 'System Administrator', 'civicadmin', ?, '0000000000', 'Municipal HQ', 'Central Administration', ?, 'ADMIN', 0, '', ?, ?)`
        ).run(id, emailToUse, hashPassword(password), now, now);
        adminUser = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown> & { id: string; points: number };
      }

      const token = createSession(adminUser.id);
      setSessionCookie(res, token);
      const { passwordHash: _ph, ...safeUser } = adminUser as Record<string, unknown>;
      res.json({
        user: {
          ...safeUser,
          rewardLevel: getRewardLevelForPoints(adminUser.points),
          rewards: [],
        },
      });
      return;
    }

    const adminRow = db
      .prepare("SELECT * FROM users WHERE role = 'ADMIN' AND (email = ? OR username = ?) LIMIT 1")
      .get(identifier, identifier) as (Record<string, unknown> & { passwordHash: string; id: string; points: number }) | undefined;

    if (!adminRow || !verifyPassword(password, adminRow.passwordHash)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const token = createSession(adminRow.id);
    setSessionCookie(res, token);
    const { passwordHash: _ph, ...safeUser } = adminRow;
    res.json({
      user: {
        ...safeUser,
        rewardLevel: getRewardLevelForPoints(adminRow.points),
        rewards: [],
      },
    });
  });

  // ---------------------------------------------------------------------------
  // PUBLIC DATA ROUTES (PRIVACY-PRESERVING)
  // ---------------------------------------------------------------------------
  app.get('/api/public/summary', (_req: Request, res: Response) => {
    const counts = db
      .prepare(
        `SELECT
          COUNT(*) as totalComplaints,
          SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) as pendingComplaints,
          SUM(CASE WHEN status = 'UNDER_CONSIDERATION' THEN 1 ELSE 0 END) as underConsiderationComplaints,
          SUM(CASE WHEN status = 'RESOLVED' THEN 1 ELSE 0 END) as resolvedComplaints
         FROM complaints`
      )
      .get() as Record<string, number | null>;

    const userCountRow = db
      .prepare("SELECT COUNT(*) as totalUsers FROM users WHERE role = 'USER'")
      .get() as { totalUsers: number };

    const recentReported = db
      .prepare(
        `SELECT complaintId, category, subcategory, title, city, area, landmark, status, imageUrls, createdAt
         FROM complaints
         ORDER BY createdAt DESC
         LIMIT 6`
      )
      .all()
      .map((r: any) => ({ ...r, imageUrls: JSON.parse(r.imageUrls || '[]') }));

    const recentResolved = db
      .prepare(
        `SELECT complaintId, category, subcategory, title, city, area, status, imageUrls, resolutionImageUrl, resolvedAt, pointsAwarded
         FROM complaints
         WHERE status = 'RESOLVED'
         ORDER BY resolvedAt DESC
         LIMIT 6`
      )
      .all()
      .map((r: any) => ({ ...r, imageUrls: JSON.parse(r.imageUrls || '[]') }));

    res.json({
      stats: {
        totalUsers: userCountRow.totalUsers || 0,
        totalComplaints: counts.totalComplaints || 0,
        pendingComplaints: counts.pendingComplaints || 0,
        underConsiderationComplaints: counts.underConsiderationComplaints || 0,
        resolvedComplaints: counts.resolvedComplaints || 0,
      },
      recentReported,
      recentResolved,
    });
  });

  app.get('/api/public/issues', (_req: Request, res: Response) => {
    // Public map view: returns civic location coordinates & category/status WITHOUT private citizen phone/email/username
    const rows = db
      .prepare(
        `SELECT complaintId, category, subcategory, title, city, area, landmark, latitude, longitude, status, createdAt
         FROM complaints
         WHERE latitude IS NOT NULL AND longitude IS NOT NULL
         ORDER BY createdAt DESC
         LIMIT 200`
      )
      .all();
    res.json({ issues: rows });
  });

  app.get('/api/leaderboard', (_req: Request, res: Response) => {
    // Strictly omits email, phone, passwordHash, and private complaint details
    const rows = db
      .prepare(
        `SELECT id, fullName, area, city, points
         FROM users
         WHERE role = 'USER'
         ORDER BY points DESC, createdAt ASC
         LIMIT 100`
      )
      .all() as Array<{ id: string; fullName: string; area: string; city: string; points: number }>;

    const leaderboard = rows.map((u, idx) => ({
      rank: idx + 1,
      id: u.id,
      displayName: u.fullName,
      area: u.area,
      city: u.city,
      points: u.points,
      badge: getRewardLevelForPoints(u.points),
    }));

    res.json({ leaderboard });
  });

  app.get('/api/tutorials', (_req: Request, res: Response) => {
    const videos = db
      .prepare('SELECT id, titleEn, titleTe, descriptionEn, descriptionTe, videoUrl, createdAt FROM tutorial_videos ORDER BY createdAt DESC')
      .all();
    res.json({ videos });
  });

  app.get('/api/settings', (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT key, value FROM app_settings').all() as Array<{ key: string; value: string }>;
    const settings: Record<string, string> = {};
    for (const r of rows) settings[r.key] = r.value;
    res.json({ settings });
  });

  app.post('/api/settings/language', (req: Request, res: Response) => {
    const lang = req.body?.language === 'te' ? 'te' : 'en';
    db.prepare(
      `INSERT INTO app_settings (key, value, updatedAt) VALUES ('language', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt`
    ).run(lang, new Date().toISOString());
    res.json({ language: lang });
  });

  app.post('/api/contact', (req: Request, res: Response) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim();
    const subject = String(req.body?.subject || '').trim();
    const message = String(req.body?.message || '').trim();

    if (name.length < 2 || !validateEmail(email) || subject.length < 2 || message.length < 10) {
      res.status(400).json({ error: 'Please complete all fields with a valid email and message (at least 10 characters).' });
      return;
    }

    db.prepare(
      'INSERT INTO contact_messages (id, name, email, subject, message, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(crypto.randomUUID(), name, email, subject, message, new Date().toISOString());

    res.status(201).json({ success: true });
  });

  // ---------------------------------------------------------------------------
  // CITIZEN PRIVATE ROUTES (REQUIRE AUTH)
  // ---------------------------------------------------------------------------
  app.get('/api/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const user = db
      .prepare('SELECT id, fullName, username, email, phone, city, area, role, points, avatarUrl, createdAt, updatedAt FROM users WHERE id = ?')
      .get(userId) as Record<string, unknown> & { points: number };

    const stats = db
      .prepare(
        `SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) as pending,
          SUM(CASE WHEN status = 'UNDER_CONSIDERATION' THEN 1 ELSE 0 END) as underConsideration,
          SUM(CASE WHEN status = 'RESOLVED' THEN 1 ELSE 0 END) as resolved,
          SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END) as rejected
         FROM complaints WHERE userId = ?`
      )
      .get(userId);

    const rewards = db
      .prepare('SELECT levelKey, badgeTitle, awardedAt FROM rewards WHERE userId = ? ORDER BY awardedAt DESC')
      .all(userId);

    const pointsHistory = db
      .prepare('SELECT id, complaintId, points, note, createdAt FROM points_transactions WHERE userId = ? ORDER BY createdAt DESC')
      .all(userId);

    res.json({
      profile: {
        ...user,
        rewardLevel: getRewardLevelForPoints(user.points),
        rewards,
        stats,
        pointsHistory,
      },
    });
  });

  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const fullName = String(req.body?.fullName || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const city = String(req.body?.city || '').trim();
    const area = String(req.body?.area || '').trim();

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
      return;
    }
    if (!validatePhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }
    if (city.length < 2 || area.length < 2) {
      res.status(400).json({ error: 'Village/City and Area are required.' });
      return;
    }

    // Role, points, username, email are immutable by user profile edits
    db.prepare(
      'UPDATE users SET fullName = ?, phone = ?, city = ?, area = ?, updatedAt = ? WHERE id = ?'
    ).run(fullName, phone, city, area, new Date().toISOString(), userId);

    const updated = db
      .prepare('SELECT id, fullName, username, email, phone, city, area, role, points, avatarUrl, createdAt, updatedAt FROM users WHERE id = ?')
      .get(userId);

    res.json({ user: updated });
  });

  app.post(
    '/api/profile/avatar',
    requireAuth,
    uploadSingleImage.single('avatar'),
    (req: AuthedRequest, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'Please upload a JPG or PNG image.' });
        return;
      }
      const avatarUrl = `/uploads/${req.file.filename}`;
      db.prepare('UPDATE users SET avatarUrl = ?, updatedAt = ? WHERE id = ?').run(
        avatarUrl,
        new Date().toISOString(),
        req.user!.id
      );
      res.json({ avatarUrl });
    }
  );

  // Submit complaint (multipart form with up to 6 photos)
  app.post(
    '/api/complaints',
    requireAuth,
    uploadComplaintImages.array('images', 6),
    (req: AuthedRequest, res: Response) => {
      const user = req.user!;
      const body = req.body || {};

      const title = String(body.title || '').trim();
      const category = String(body.category || '').trim().toUpperCase();
      const subcategory = String(body.subcategory || '').trim();
      const description = String(body.description || '').trim();
      const city = String(body.city || '').trim();
      const area = String(body.area || '').trim();
      const location = String(body.location || '').trim();
      const landmark = String(body.landmark || '').trim();
      const incidentDateTime = String(body.incidentDateTime || new Date().toISOString()).trim();
      const contactInfo = String(body.contactInfo || user.phone).trim();
      const latRaw = body.latitude;
      const lngRaw = body.longitude;

      const latitude = latRaw !== undefined && latRaw !== '' && !Number.isNaN(Number(latRaw)) ? Number(latRaw) : null;
      const longitude = lngRaw !== undefined && lngRaw !== '' && !Number.isNaN(Number(lngRaw)) ? Number(lngRaw) : null;

      const files = (req.files as Express.Multer.File[]) || [];

      if (!VALID_CATEGORIES.has(category)) {
        cleanupUploadedFiles(files);
        res.status(400).json({ error: 'Invalid issue category.' });
        return;
      }
      if (title.length < 4 || title.length > 140) {
        cleanupUploadedFiles(files);
        res.status(400).json({ error: 'Issue title must be between 4 and 140 characters.' });
        return;
      }
      if (subcategory.length < 2 || description.length < 10) {
        cleanupUploadedFiles(files);
        res.status(400).json({ error: 'Subcategory and a detailed description (10+ characters) are required.' });
        return;
      }
      if (city.length < 2 || area.length < 2 || location.length < 2) {
        cleanupUploadedFiles(files);
        res.status(400).json({ error: 'Village/City, Area, and Street location are required.' });
        return;
      }

      const imageUrls = files.map((f) => `/uploads/${f.filename}`);

      const id = crypto.randomUUID();
      const complaintId = generateComplaintCode();
      const now = new Date().toISOString();

      const insertTx = db.transaction(() => {
        // Initial status is ALWAYS PENDING, pointsAwarded is ALWAYS 0
        db.prepare(
          `INSERT INTO complaints (
            id, complaintId, userId, userName, category, subcategory, title, description,
            imageUrls, resolutionImageUrl, location, city, area, landmark, latitude, longitude,
            incidentDateTime, contactInfo, status, adminRemarks, pointsAwarded, resolvedBy, resolvedAt,
            createdAt, updatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', '', 0, '', '', ?, ?)`
        ).run(
          id,
          complaintId,
          user.id,
          user.fullName,
          category,
          subcategory,
          title,
          description,
          JSON.stringify(imageUrls),
          location,
          city,
          area,
          landmark,
          latitude,
          longitude,
          incidentDateTime,
          contactInfo,
          now,
          now
        );

        db.prepare(
          `INSERT INTO complaint_status_history (id, complaintId, previousStatus, newStatus, adminId, adminName, remarks, createdAt)
           VALUES (?, ?, 'NONE', 'PENDING', '', 'Citizen Submission', 'Complaint submitted successfully.', ?)`
        ).run(crypto.randomUUID(), complaintId, now);

        createNotification(
          user.id,
          complaintId,
          `Complaint ${complaintId} ("${title}") has been submitted and is pending review.`,
          `ఫిర్యాదు ${complaintId} ("${title}") విజయవంతంగా సమర్పించబడింది మరియు సమీక్ష కోసం పెండింగ్‌లో ఉంది.`,
          'SUBMITTED'
        );
      });

      insertTx();

      res.status(201).json({
        complaint: {
          id,
          complaintId,
          title,
          category,
          subcategory,
          status: 'PENDING',
          imageUrls,
          createdAt: now,
        },
      });
    }
  );

  app.get('/api/complaints/my', requireAuth, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const rows = db
      .prepare('SELECT * FROM complaints WHERE userId = ? ORDER BY createdAt DESC')
      .all(userId)
      .map((c: any) => ({
        ...c,
        imageUrls: JSON.parse(c.imageUrls || '[]'),
        history: db
          .prepare('SELECT * FROM complaint_status_history WHERE complaintId = ? ORDER BY createdAt ASC')
          .all(c.complaintId),
      }));
    res.json({ complaints: rows });
  });

  app.get('/api/complaints/:complaintId', requireAuth, (req: AuthedRequest, res: Response) => {
    const complaintId = String(req.params.complaintId || '').trim();
    const row = db.prepare('SELECT * FROM complaints WHERE complaintId = ?').get(complaintId) as any;
    if (!row) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (req.user!.role !== 'ADMIN' && row.userId !== req.user!.id) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    const history = db
      .prepare('SELECT * FROM complaint_status_history WHERE complaintId = ? ORDER BY createdAt ASC')
      .all(complaintId);

    res.json({
      complaint: {
        ...row,
        imageUrls: JSON.parse(row.imageUrls || '[]'),
        history,
      },
    });
  });

  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM notifications WHERE userId = ? ORDER BY createdAt DESC LIMIT 50')
      .all(req.user!.id);
    res.json({ notifications: rows });
  });

  app.post('/api/notifications/read', requireAuth, (req: AuthedRequest, res: Response) => {
    const id = req.body?.id ? String(req.body.id) : null;
    if (id) {
      db.prepare('UPDATE notifications SET isRead = 1 WHERE id = ? AND userId = ?').run(id, req.user!.id);
    } else {
      db.prepare('UPDATE notifications SET isRead = 1 WHERE userId = ?').run(req.user!.id);
    }
    res.json({ success: true });
  });

  // ---------------------------------------------------------------------------
  // ADMIN ROUTES (STRICTLY REQUIRE ADMIN ROLE)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/overview', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const usersCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'USER'").get() as { c: number }).c;
    const stats = db
      .prepare(
        `SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) as pending,
          SUM(CASE WHEN status = 'UNDER_CONSIDERATION' THEN 1 ELSE 0 END) as underConsideration,
          SUM(CASE WHEN status = 'RESOLVED' THEN 1 ELSE 0 END) as resolved,
          SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END) as rejected
         FROM complaints`
      )
      .get() as Record<string, number | null>;

    res.json({
      overview: {
        totalUsers: usersCount || 0,
        totalComplaints: stats.total || 0,
        pendingComplaints: stats.pending || 0,
        underConsiderationComplaints: stats.underConsideration || 0,
        resolvedComplaints: stats.resolved || 0,
        rejectedComplaints: stats.rejected || 0,
      },
    });
  });

  app.get('/api/admin/users', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const users = db
      .prepare(
        `SELECT id, fullName, username, email, phone, city, area, role, points, avatarUrl, createdAt, updatedAt
         FROM users
         ORDER BY createdAt DESC`
      )
      .all()
      .map((u: any) => ({
        ...u,
        rewardLevel: getRewardLevelForPoints(u.points),
      }));
    res.json({ users });
  });

  app.get('/api/admin/complaints', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const complaints = db
      .prepare('SELECT * FROM complaints ORDER BY createdAt DESC')
      .all()
      .map((c: any) => ({
        ...c,
        imageUrls: JSON.parse(c.imageUrls || '[]'),
        suggestedPoints: CATEGORY_POINTS[c.category] || CATEGORY_POINTS.OTHER,
        history: db
          .prepare('SELECT * FROM complaint_status_history WHERE complaintId = ? ORDER BY createdAt ASC')
          .all(c.complaintId),
      }));
    res.json({ complaints });
  });

  app.post('/api/admin/complaints/:complaintId/consider', requireAdmin, (req: AuthedRequest, res: Response) => {
    const complaintId = String(req.params.complaintId || '').trim();
    const remarks = String(req.body?.remarks || 'Your issue is now under consideration.').trim();
    const admin = req.user!;

    const complaint = db.prepare('SELECT * FROM complaints WHERE complaintId = ?').get(complaintId) as any;
    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (complaint.status === 'RESOLVED' || complaint.status === 'REJECTED') {
      res.status(400).json({ error: 'Resolved or rejected complaints cannot be moved back to under consideration.' });
      return;
    }

    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare('UPDATE complaints SET status = ?, adminRemarks = ?, updatedAt = ? WHERE complaintId = ?').run(
        'UNDER_CONSIDERATION',
        remarks,
        now,
        complaintId
      );
      db.prepare(
        `INSERT INTO complaint_status_history (id, complaintId, previousStatus, newStatus, adminId, adminName, remarks, createdAt)
         VALUES (?, ?, ?, 'UNDER_CONSIDERATION', ?, ?, ?, ?)`
      ).run(crypto.randomUUID(), complaintId, complaint.status, admin.id, admin.fullName, remarks, now);

      createNotification(
        complaint.userId,
        complaintId,
        `Your issue (${complaintId}) is now under consideration. Remarks: ${remarks}`,
        `మీ సమస్య (${complaintId}) ఇప్పుడు పరిశీలనలో ఉంది. వ్యాఖ్యలు: ${remarks}`,
        'UNDER_CONSIDERATION'
      );

      logAdminActivity(admin.id, admin.fullName, 'CONSIDER_ISSUE', 'COMPLAINT', complaintId, remarks);
    });

    tx();
    res.json({ success: true, status: 'UNDER_CONSIDERATION' });
  });

  app.post(
    '/api/admin/complaints/:complaintId/resolve',
    requireAdmin,
    uploadSingleImage.single('resolutionImage'),
    (req: AuthedRequest, res: Response) => {
      const complaintId = String(req.params.complaintId || '').trim();
      const remarks = String(req.body?.remarks || '').trim();
      const admin = req.user!;

      if (remarks.length < 3) {
        cleanupUploadedFiles(req.file);
        res.status(400).json({ error: 'Resolution remarks are required.' });
        return;
      }

      const complaint = db.prepare('SELECT * FROM complaints WHERE complaintId = ?').get(complaintId) as any;
      if (!complaint) {
        cleanupUploadedFiles(req.file);
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }
      if (complaint.status === 'RESOLVED') {
        cleanupUploadedFiles(req.file);
        res.status(400).json({ error: 'Complaint is already resolved. Duplicate points are not permitted.' });
        return;
      }
      if (complaint.status === 'REJECTED') {
        cleanupUploadedFiles(req.file);
        res.status(400).json({ error: 'Rejected complaints cannot be marked resolved.' });
        return;
      }

      const pointCfg = CATEGORY_POINTS[complaint.category] || CATEGORY_POINTS.OTHER;
      const requestedPoints =
        req.body?.points !== undefined && req.body?.points !== ''
          ? Math.round(Number(req.body.points))
          : pointCfg.suggested;

      if (Number.isNaN(requestedPoints) || requestedPoints < pointCfg.min || requestedPoints > pointCfg.max) {
        cleanupUploadedFiles(req.file);
        res.status(400).json({
          error: `Points for ${complaint.category} must be between ${pointCfg.min} and ${pointCfg.max}.`,
        });
        return;
      }

      const resolutionImageUrl = req.file ? `/uploads/${req.file.filename}` : '';
      const now = new Date().toISOString();

      const resolveTx = db.transaction(() => {
        // Double-check inside atomic SQLite transaction that no points transaction exists for this complaintId
        const existingTx = db
          .prepare('SELECT id FROM points_transactions WHERE complaintId = ?')
          .get(complaintId);
        if (existingTx) {
          throw new Error('DUPLICATE_POINTS');
        }

        const currentUser = db.prepare('SELECT id, points FROM users WHERE id = ?').get(complaint.userId) as
          | { id: string; points: number }
          | undefined;
        if (!currentUser) {
          throw new Error('USER_NOT_FOUND');
        }

        const prevLevel = getRewardLevelForPoints(currentUser.points);
        const newPoints = currentUser.points + requestedPoints;
        const newLevel = getRewardLevelForPoints(newPoints);

        db.prepare(
          `UPDATE complaints
           SET status = 'RESOLVED', adminRemarks = ?, pointsAwarded = ?, resolutionImageUrl = ?,
               resolvedBy = ?, resolvedAt = ?, updatedAt = ?
           WHERE complaintId = ?`
        ).run(remarks, requestedPoints, resolutionImageUrl, admin.id, now, now, complaintId);

        db.prepare(
          `INSERT INTO complaint_status_history (id, complaintId, previousStatus, newStatus, adminId, adminName, remarks, createdAt)
           VALUES (?, ?, ?, 'RESOLVED', ?, ?, ?, ?)`
        ).run(crypto.randomUUID(), complaintId, complaint.status, admin.id, admin.fullName, remarks, now);

        db.prepare(
          `INSERT INTO points_transactions (id, userId, complaintId, points, adminId, note, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(
          crypto.randomUUID(),
          complaint.userId,
          complaintId,
          requestedPoints,
          admin.id,
          `Resolved ${complaint.category} complaint`,
          now
        );

        db.prepare('UPDATE users SET points = ?, updatedAt = ? WHERE id = ?').run(newPoints, now, complaint.userId);

        createNotification(
          complaint.userId,
          complaintId,
          `Complaint ${complaintId} has been resolved! You earned ${requestedPoints} points. Remarks: ${remarks}`,
          `మీ ఫిర్యాదు ${complaintId} పరిష్కరించబడింది! మీకు ${requestedPoints} పాయింట్లు లభించాయి. వ్యాఖ్యలు: ${remarks}`,
          'RESOLVED'
        );

        // Award digital reward badges if thresholds crossed
        for (const tier of REWARD_TIERS) {
          if (newPoints >= tier.minPoints) {
            const insertReward = db.prepare(
              `INSERT OR IGNORE INTO rewards (id, userId, levelKey, badgeTitle, awardedAt)
               VALUES (?, ?, ?, ?, ?)`
            ).run(crypto.randomUUID(), complaint.userId, tier.levelKey, tier.badgeTitleEn, now);
            if (insertReward.changes > 0 && tier.levelKey !== 'COMMUNITY_BEGINNER') {
              createNotification(
                complaint.userId,
                complaintId,
                `New reward level unlocked: ${tier.badgeTitleEn}!`,
                `కొత్త రివార్డ్ స్థాయి అన్‌లాక్ చేయబడింది: ${tier.badgeTitleTe}!`,
                'REWARD'
              );
            }
          }
        }

        if (prevLevel.levelKey !== newLevel.levelKey) {
          logAdminActivity(
            admin.id,
            admin.fullName,
            'RESOLVE_AND_LEVEL_UP',
            'COMPLAINT',
            complaintId,
            `Awarded ${requestedPoints} pts; user reached ${newLevel.badgeTitleEn}`
          );
        } else {
          logAdminActivity(
            admin.id,
            admin.fullName,
            'RESOLVE_ISSUE',
            'COMPLAINT',
            complaintId,
            `Awarded ${requestedPoints} pts`
          );
        }
      });

      try {
        resolveTx();
      } catch (err: any) {
        if (err?.message === 'DUPLICATE_POINTS') {
          res.status(409).json({ error: 'Points have already been awarded for this complaint.' });
          return;
        }
        res.status(500).json({ error: 'Failed to resolve complaint.' });
        return;
      }

      res.json({ success: true, status: 'RESOLVED', pointsAwarded: requestedPoints });
    }
  );

  app.post('/api/admin/complaints/:complaintId/reject', requireAdmin, (req: AuthedRequest, res: Response) => {
    const complaintId = String(req.params.complaintId || '').trim();
    const reason = String(req.body?.reason || '').trim();
    const admin = req.user!;

    if (reason.length < 4) {
      res.status(400).json({ error: 'A rejection reason is required.' });
      return;
    }

    const complaint = db.prepare('SELECT * FROM complaints WHERE complaintId = ?').get(complaintId) as any;
    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (complaint.status === 'RESOLVED') {
      res.status(400).json({ error: 'Already resolved complaints cannot be rejected.' });
      return;
    }

    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare('UPDATE complaints SET status = ?, adminRemarks = ?, updatedAt = ? WHERE complaintId = ?').run(
        'REJECTED',
        reason,
        now,
        complaintId
      );
      db.prepare(
        `INSERT INTO complaint_status_history (id, complaintId, previousStatus, newStatus, adminId, adminName, remarks, createdAt)
         VALUES (?, ?, ?, 'REJECTED', ?, ?, ?, ?)`
      ).run(crypto.randomUUID(), complaintId, complaint.status, admin.id, admin.fullName, reason, now);

      createNotification(
        complaint.userId,
        complaintId,
        `Complaint ${complaintId} was rejected. Reason: ${reason}`,
        `ఫిర్యాదు ${complaintId} తిరస్కరించబడింది. కారణం: ${reason}`,
        'REJECTED'
      );

      logAdminActivity(admin.id, admin.fullName, 'REJECT_ISSUE', 'COMPLAINT', complaintId, reason);
    });

    tx();
    res.json({ success: true, status: 'REJECTED' });
  });

  app.get('/api/admin/analytics', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const byCategory = db
      .prepare('SELECT category, COUNT(*) as count FROM complaints GROUP BY category ORDER BY count DESC')
      .all();

    const byArea = db
      .prepare('SELECT area, COUNT(*) as count FROM complaints GROUP BY area ORDER BY count DESC LIMIT 12')
      .all();

    const byStatus = db
      .prepare('SELECT status, COUNT(*) as count FROM complaints GROUP BY status')
      .all();

    const byMonth = db
      .prepare(
        `SELECT substr(createdAt, 1, 7) as month,
                COUNT(*) as total,
                SUM(CASE WHEN status = 'RESOLVED' THEN 1 ELSE 0 END) as resolved
         FROM complaints
         GROUP BY month
         ORDER BY month ASC`
      )
      .all();

    const totalUsers = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'USER'").get() as { c: number }).c;
    const totalComplaints = (db.prepare('SELECT COUNT(*) as c FROM complaints').get() as { c: number }).c;
    const resolvedComplaints = (
      db.prepare("SELECT COUNT(*) as c FROM complaints WHERE status = 'RESOLVED'").get() as { c: number }
    ).c;

    const resolutionRate = totalComplaints > 0 ? Math.round((resolvedComplaints / totalComplaints) * 100) : 0;

    res.json({
      analytics: {
        byCategory,
        byArea,
        byStatus,
        byMonth,
        totalUsers,
        totalComplaints,
        resolvedComplaints,
        resolutionRate,
      },
    });
  });

  app.get('/api/admin/export-csv', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const rows = db.prepare('SELECT * FROM complaints ORDER BY createdAt DESC').all() as any[];
    const headers = [
      'Complaint ID',
      'User Name',
      'Category',
      'Subcategory',
      'Title',
      'Status',
      'City',
      'Area',
      'Street Location',
      'Landmark',
      'Latitude',
      'Longitude',
      'Points Awarded',
      'Admin Remarks',
      'Created At',
      'Resolved At',
    ];
    const lines = [headers.join(',')];
    for (const r of rows) {
      lines.push(
        [
          csvEscape(r.complaintId),
          csvEscape(r.userName),
          csvEscape(r.category),
          csvEscape(r.subcategory),
          csvEscape(r.title),
          csvEscape(r.status),
          csvEscape(r.city),
          csvEscape(r.area),
          csvEscape(r.location),
          csvEscape(r.landmark),
          csvEscape(r.latitude ?? ''),
          csvEscape(r.longitude ?? ''),
          csvEscape(r.pointsAwarded),
          csvEscape(r.adminRemarks),
          csvEscape(r.createdAt),
          csvEscape(r.resolvedAt),
        ].join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="civicconnect-complaints-report.csv"');
    res.send(lines.join('\n'));
  });

  app.post(
    '/api/admin/tutorials',
    requireAdmin,
    uploadTutorialVideo.single('video'),
    (req: AuthedRequest, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'Please upload a valid MP4, WebM, or MOV video file.' });
        return;
      }
      const titleEn = String(req.body?.titleEn || 'CivicConnect AI Guide').trim();
      const titleTe = String(req.body?.titleTe || 'సివిక్‌కనెక్ట్ AI మార్గదర్శి').trim();
      const descriptionEn = String(req.body?.descriptionEn || '').trim();
      const descriptionTe = String(req.body?.descriptionTe || '').trim();
      const videoUrl = `/uploads/${req.file.filename}`;
      const id = crypto.randomUUID();
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO tutorial_videos (id, titleEn, titleTe, descriptionEn, descriptionTe, videoUrl, uploadedBy, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, titleEn, titleTe, descriptionEn, descriptionTe, videoUrl, req.user!.id, now);

      logAdminActivity(req.user!.id, req.user!.fullName, 'UPLOAD_TUTORIAL', 'TUTORIAL', id, titleEn);
      res.status(201).json({
        video: { id, titleEn, titleTe, descriptionEn, descriptionTe, videoUrl, createdAt: now },
      });
    }
  );

  app.delete('/api/admin/tutorials/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '');
    db.prepare('DELETE FROM tutorial_videos WHERE id = ?').run(id);
    logAdminActivity(req.user!.id, req.user!.fullName, 'DELETE_TUTORIAL', 'TUTORIAL', id, 'Removed tutorial video');
    res.json({ success: true });
  });

  app.get('/api/admin/activity-logs', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const logs = db.prepare('SELECT * FROM admin_activity_logs ORDER BY createdAt DESC LIMIT 50').all();
    res.json({ logs });
  });

  // ---------------------------------------------------------------------------
  // GEMINI AI ASSISTANT ROUTE (SERVER-SIDE ONLY)
  // ---------------------------------------------------------------------------
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const message = String(req.body?.message || '').trim();
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];

    if (!message || message.length > 2000) {
      res.status(400).json({ error: 'Please enter a message (max 2000 characters).' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please configure GEMINI_API_KEY in Secrets.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstruction = `You are CivicConnect AI Assistant, the helpful civic sustainability guide for the CivicConnect AI web platform (based on UN Sustainable Development Goal 11: Sustainable Cities and Communities).

LANGUAGE RULE (CRITICAL):
- Automatically detect the language of the user's message.
- If the user writes in Telugu (తెలుగు script or transliterated Telugu), reply in clear, polite, natural Telugu (తెలుగు Unicode).
- If the user writes in English, reply in clear, concise, accessible English.

KNOWLEDGE & SCOPE:
- Help users understand UN SDG 11 (inclusive, safe, resilient, and sustainable cities and communities).
- Educate on waste segregation (wet organic waste vs dry recyclable waste, reducing single-use plastic, safe e-waste disposal), drainage & sanitation hygiene, road safety awareness, and water conservation (fixing leaks, rainwater harvesting, and emphasizing that drinking water safety requires proper testing and cannot be judged by appearance alone).
- Guide users on how to use CivicConnect AI: registering as a citizen, logging in, reporting issues across the 5 categories (Drainage Problems, Road Damage, Waste Management, Street Light Problems, Other Civic Issues), uploading photos, sharing GPS or manual location, tracking complaint statuses (Pending -> Under Consideration -> Resolved / Rejected), and earning points ONLY once an administrator marks a complaint as Resolved.
- Point allocations on CivicConnect AI: Drainage (20 pts), Road Damage (25 pts), Waste Management (15 pts), Street Light (15 pts), Other (10 pts). Levels: 0-49 Community Beginner, 50-149 Green Contributor, 150-299 City Champion, 300+ Smart City Hero.

STRICT HONESTY & SAFETY RULES:
- NEVER fabricate government rules, municipal helpline phone numbers, legal penalties, or live complaint statuses.
- NEVER claim that you have submitted a complaint, updated a status, or contacted a government official on the user's behalf. Always direct users to use the "Report an Issue" form or "My Dashboard" on CivicConnect AI.
- Keep responses concise, structured, and easy to read.`;

      const formattedHistory = history
        .filter((h: any) => h && (h.role === 'user' || h.role === 'model') && typeof h.text === 'string')
        .map((h: any) => ({
          role: h.role as 'user' | 'model',
          parts: [{ text: h.text.slice(0, 1500) }],
        }));

      let lastError: any = null;
      let reply = '';
      const maxAttempts = 3;

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        try {
          const chat = ai.chats.create({
            model: 'gemini-4-hydrogen',
            history: formattedHistory,
            config: {
              systemInstruction,
            },
          });
          const response = await chat.sendMessage({ message });
          reply = response.text || '';
          lastError = null;
          break;
        } catch (err: any) {
          lastError = err;
          const code = Number(err?.status || err?.code || 0);
          const isTransient = code === 429 || code === 503 || code === 500 || /UNAVAILABLE|high demand|overloaded/i.test(String(err?.message || ''));
          if (!isTransient || attempt === maxAttempts - 1) {
            break;
          }
          const delayMs = 800 * Math.pow(2, attempt);
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }

      if (lastError) {
        throw lastError;
      }

      res.json({ reply });
    } catch (err: any) {
      console.error('Gemini AI error:', err);
      const status = err?.status === 429 ? 429 : err?.status === 503 ? 503 : 502;
      res.status(status).json({
        error: 'Unable to reach CivicConnect AI Assistant right now due to temporary service demand. Please try again in a few seconds.',
      });
    }
  });

  // Multer & global JSON error handler
  app.use((err: any, _req: Request, res: Response, _next: any) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: err.message });
      return;
    }
    if (err) {
      res.status(400).json({ error: err.message || 'Bad request' });
      return;
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicConnect AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
