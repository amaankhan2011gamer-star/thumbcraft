import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';

const PORT = Number(process.env.PORT || 4000);
const DATA_FILE = path.resolve(process.env.DATA_FILE || './data/thumbcraft-db.json');
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const MAX_GENERATION_RECORDS = 10000;
const MAX_CONTACT_RECORDS = 1000;
const VALID_STYLES = new Set([
  'Gaming',
  'Football',
  'Technology',
  'Education',
  'Vlogs',
  'Entertainment',
]);
const VALID_RATIOS = new Set(['16:9', '1:1', '9:16']);
const VALID_SOURCES = new Set(['local', 'proxy', 'export']);
const VALID_ROLES = new Set(['user', 'admin']);
const VALID_STATUSES = new Set(['active', 'suspended']);

const ALLOWED_ORIGINS = (process.env.CORS_ORIGIN || 'http://localhost:3000,http://127.0.0.1:4173')
  .split(',')
  .map((item) => item.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const envSessionSecret = (process.env.SESSION_SECRET || '').trim();
const SESSION_SECRET = envSessionSecret || crypto.randomBytes(32).toString('hex');
if (!envSessionSecret) {
  console.warn(
    '[thumbcraft-backend] SESSION_SECRET not set; using ephemeral secret (sessions reset on restart).'
  );
}

const ADMIN_EMAIL_ENV = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const ADMIN_PASSWORD_HASH_ENV = (process.env.ADMIN_PASSWORD_HASH || '').trim();
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, saltHex, hashHex] = parts;
  if (!saltHex || !hashHex) return false;
  try {
    const expected = Buffer.from(hashHex, 'hex');
    const actual = crypto.scryptSync(password, saltHex, expected.length);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function signToken(userId) {
  const now = Date.now();
  const payload = {
    sub: userId,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || typeof payload.sub !== 'string' || typeof payload.jti !== 'string') {
      return null;
    }
    if (typeof payload.exp !== 'number' || Date.now() > payload.exp) {
      return null;
    }
    if (db.revokedTokens.some((entry) => entry.jti === payload.jti)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function createEmptyDb() {
  return {
    users: [],
    generations: [],
    contactMessages: [],
    revokedTokens: [],
  };
}

function loadDb() {
  try {
    if (!fs.existsSync(DATA_FILE)) return createEmptyDb();
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      generations: Array.isArray(parsed.generations) ? parsed.generations : [],
      contactMessages: Array.isArray(parsed.contactMessages) ? parsed.contactMessages : [],
      revokedTokens: Array.isArray(parsed.revokedTokens) ? parsed.revokedTokens : [],
    };
  } catch (err) {
    console.error('[thumbcraft-backend] Failed to read DATA_FILE, starting fresh in memory:', err.message);
    return createEmptyDb();
  }
}

function saveDb(nextDb) {
  const now = Date.now();
  nextDb.revokedTokens = nextDb.revokedTokens.filter((entry) => entry && entry.exp > now);
  if (nextDb.generations.length > MAX_GENERATION_RECORDS) {
    nextDb.generations = nextDb.generations.slice(-MAX_GENERATION_RECORDS);
  }
  if (nextDb.contactMessages.length > MAX_CONTACT_RECORDS) {
    nextDb.contactMessages = nextDb.contactMessages.slice(-MAX_CONTACT_RECORDS);
  }
  const dir = path.dirname(DATA_FILE);
  fs.mkdirSync(dir, { recursive: true });
  const tmpFile = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(nextDb, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, DATA_FILE);
}

const db = loadDb();

// Optional env-seeded administrator (never overwrites password unless hash is configured)
if (ADMIN_EMAIL_ENV && ADMIN_PASSWORD_HASH_ENV) {
  const existing = db.users.find((u) => u.email === ADMIN_EMAIL_ENV);
  if (existing) {
    existing.role = 'admin';
    existing.status = 'active';
    existing.passwordHash = ADMIN_PASSWORD_HASH_ENV;
  } else {
    db.users.push({
      id: `usr_${crypto.randomUUID()}`,
      name: 'Administrator',
      email: ADMIN_EMAIL_ENV,
      passwordHash: ADMIN_PASSWORD_HASH_ENV,
      role: 'admin',
      status: 'active',
      createdAt: new Date().toISOString(),
    });
  }
  saveDb(db);
}

function sanitizeUser(user, generationCount) {
  const base = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
  if (typeof generationCount === 'number') {
    return { ...base, generationCount };
  }
  return base;
}

function isSetupRequired() {
  if (ADMIN_PASSWORD_HASH_ENV) return false;
  return !db.users.some((u) => u.role === 'admin');
}

function isValidEmail(email) {
  return (
    typeof email === 'string' &&
    email.length >= 5 &&
    email.length <= 200 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

function cleanText(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

// Simple sliding-window in-memory rate limiter
const rateBuckets = new Map();
function rateLimit(keyPrefix, maxRequests, windowMs) {
  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const list = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please wait and try again.' });
    }
    list.push(now);
    rateBuckets.set(key, list);
    return next();
  };
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');

  const origin = req.headers.origin;
  if (origin) {
    const normalized = origin.replace(/\/+$/, '');
    if (ALLOWED_ORIGINS.includes(normalized)) {
      res.setHeader('Access-Control-Allow-Origin', normalized);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    } else if (req.method === 'OPTIONS') {
      return res.status(403).json({ error: 'Origin not allowed by CORS_ORIGIN.' });
    }
  }
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  return next();
});

app.use(express.json({ limit: '128kb' }));

function extractBearer(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function requireAuth(req, res, next) {
  const token = extractBearer(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user || user.status !== 'active') {
    return res.status(401).json({ error: 'Account is unavailable or suspended.' });
  }
  req.authUser = user;
  req.tokenPayload = payload;
  return next();
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.authUser.role !== 'admin') {
      return res.status(403).json({ error: 'Administrator privileges required.' });
    }
    return next();
  });
}

function countActiveAdmins() {
  return db.users.filter((u) => u.role === 'admin' && u.status === 'active').length;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function dayKey(date) {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function weekStartUtc(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  const diff = (day + 6) % 7; // Monday start
  d.setUTCDate(d.getUTCDate() - diff);
  return d;
}

function monthKey(date) {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}`;
}

function buildUsageBuckets(records) {
  const now = new Date();
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // Last 14 days
  const dailyMap = new Map();
  const daily = [];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const key = dayKey(d);
    const bucket = {
      key,
      label: `${monthNames[d.getUTCMonth()]} ${d.getUTCDate()}`,
      total: 0,
      success: 0,
      failed: 0,
    };
    daily.push(bucket);
    dailyMap.set(key, bucket);
  }

  // Last 8 weeks
  const weeklyMap = new Map();
  const weekly = [];
  const currentWeekStart = weekStartUtc(now);
  for (let i = 7; i >= 0; i -= 1) {
    const d = new Date(currentWeekStart);
    d.setUTCDate(d.getUTCDate() - i * 7);
    const key = dayKey(d);
    const bucket = {
      key,
      label: `${monthNames[d.getUTCMonth()]} ${d.getUTCDate()}`,
      total: 0,
      success: 0,
      failed: 0,
    };
    weekly.push(bucket);
    weeklyMap.set(key, bucket);
  }

  // Last 6 months
  const monthlyMap = new Map();
  const monthly = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = monthKey(d);
    const bucket = {
      key,
      label: `${monthNames[d.getUTCMonth()]}`,
      total: 0,
      success: 0,
      failed: 0,
    };
    monthly.push(bucket);
    monthlyMap.set(key, bucket);
  }

  for (const rec of records) {
    const d = new Date(rec.createdAt);
    if (Number.isNaN(d.getTime())) continue;
    const isSuccess = rec.status === 'success';
    const dBucket = dailyMap.get(dayKey(d));
    if (dBucket) {
      dBucket.total += 1;
      if (isSuccess) dBucket.success += 1;
      else dBucket.failed += 1;
    }
    const wBucket = weeklyMap.get(dayKey(weekStartUtc(d)));
    if (wBucket) {
      wBucket.total += 1;
      if (isSuccess) wBucket.success += 1;
      else wBucket.failed += 1;
    }
    const mBucket = monthlyMap.get(monthKey(d));
    if (mBucket) {
      mBucket.total += 1;
      if (isSuccess) mBucket.success += 1;
      else mBucket.failed += 1;
    }
  }

  return { daily, weekly, monthly };
}

// ---------- Public Health ----------
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    setupRequired: isSetupRequired(),
    authConfigured: true,
    aiConfigured: Boolean(GEMINI_API_KEY),
  });
});

// ---------- Auth ----------
app.post('/api/auth/setup-admin', rateLimit('setup', 10, 60 * 1000), (req, res) => {
  if (!isSetupRequired()) {
    return res.status(403).json({
      error: 'Initial admin setup is already locked.',
    });
  }
  const name = cleanText(req.body?.name, 80);
  const email = cleanText(req.body?.email, 200).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2) {
    return res.status(400).json({ error: 'Name must be at least 2 characters.' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
  }
  if (db.users.some((u) => u.email === email)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const nowIso = new Date().toISOString();
  const user = {
    id: `usr_${crypto.randomUUID()}`,
    name,
    email,
    passwordHash: hashPassword(password),
    role: 'admin',
    status: 'active',
    createdAt: nowIso,
    lastLoginAt: nowIso,
  };
  db.users.push(user);
  saveDb(db);

  const token = signToken(user.id);
  return res.status(201).json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/register', rateLimit('register', 15, 60 * 1000), (req, res) => {
  const name = cleanText(req.body?.name, 80);
  const email = cleanText(req.body?.email, 200).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2) {
    return res.status(400).json({ error: 'Name must be at least 2 characters.' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
  }
  if (db.users.some((u) => u.email === email)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const nowIso = new Date().toISOString();
  // Role and status are always server-assigned; client-supplied role fields are ignored.
  const user = {
    id: `usr_${crypto.randomUUID()}`,
    name,
    email,
    passwordHash: hashPassword(password),
    role: 'user',
    status: 'active',
    createdAt: nowIso,
    lastLoginAt: nowIso,
  };
  db.users.push(user);
  saveDb(db);

  const token = signToken(user.id);
  return res.status(201).json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/login', rateLimit('login', 20, 60 * 1000), (req, res) => {
  const email = cleanText(req.body?.email, 200).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!isValidEmail(email) || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const user = db.users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (user.status !== 'active') {
    return res.status(403).json({ error: 'This account has been suspended.' });
  }

  user.lastLoginAt = new Date().toISOString();
  saveDb(db);

  const token = signToken(user.id);
  return res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  db.revokedTokens.push({
    jti: req.tokenPayload.jti,
    exp: req.tokenPayload.exp,
  });
  saveDb(db);
  return res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  return res.json({ user: sanitizeUser(req.authUser) });
});

// ---------- Generation Logging & History ----------
app.post('/api/generations', requireAuth, rateLimit('genlog', 60, 60 * 1000), (req, res) => {
  const prompt = cleanText(req.body?.prompt, 240);
  const style = VALID_STYLES.has(req.body?.style) ? req.body.style : 'Gaming';
  const aspectRatio = VALID_RATIOS.has(req.body?.aspectRatio) ? req.body.aspectRatio : '16:9';
  const status = req.body?.status === 'failed' ? 'failed' : 'success';
  const source = VALID_SOURCES.has(req.body?.source) ? req.body.source : 'local';

  const record = {
    id: `gen_${crypto.randomUUID()}`,
    userId: req.authUser.id,
    prompt,
    style,
    aspectRatio,
    status,
    source,
    createdAt: Date.now(),
  };
  db.generations.push(record);
  saveDb(db);

  return res.status(201).json({
    entry: {
      id: record.id,
      prompt: record.prompt,
      style: record.style,
      aspectRatio: record.aspectRatio,
      status: record.status,
      source: record.source,
      createdAt: record.createdAt,
    },
  });
});

app.get('/api/generations/mine', requireAuth, (req, res) => {
  const history = db.generations
    .filter((g) => g.userId === req.authUser.id)
    .slice(-100)
    .reverse()
    .map((g) => ({
      id: g.id,
      prompt: g.prompt,
      style: g.style,
      aspectRatio: g.aspectRatio,
      status: g.status,
      source: g.source,
      createdAt: g.createdAt,
    }));
  return res.json({ history });
});

// ---------- Contact ----------
app.post('/api/contact', rateLimit('contact', 10, 60 * 1000), (req, res) => {
  const name = cleanText(req.body?.name, 100);
  const email = cleanText(req.body?.email, 200).toLowerCase();
  const subject = cleanText(req.body?.subject, 140);
  const message = cleanText(req.body?.message, 2500);

  if (name.length < 2) {
    return res.status(400).json({ error: 'Please enter your name.' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (subject.length < 3) {
    return res.status(400).json({ error: 'Please add a short subject.' });
  }
  if (message.length < 10) {
    return res.status(400).json({ error: 'Message must be at least 10 characters.' });
  }

  const record = {
    id: `msg_${crypto.randomUUID()}`,
    name,
    email,
    subject,
    message,
    createdAt: new Date().toISOString(),
  };
  db.contactMessages.push(record);
  saveDb(db);
  return res.status(201).json({ ok: true, id: record.id });
});

// ---------- Optional Server-Side AI Proxy ----------
app.post('/api/concepts', rateLimit('concepts', 20, 60 * 1000), async (req, res) => {
  if (!GEMINI_API_KEY) {
    return res.status(503).json({
      error: 'Server-side AI key is not configured. Set GEMINI_API_KEY in backend environment.',
    });
  }
  const title = cleanText(req.body?.title, 180);
  const style = VALID_STYLES.has(req.body?.style) ? req.body.style : 'Gaming';
  if (!title) {
    return res.status(400).json({ error: 'Video title is required.' });
  }

  try {
    const promptText = `Return ONLY valid JSON array with 3 YouTube thumbnail concepts for style "${style}" and video topic "${title}". Each object must have: id, title, headline (2-4 words), subline (short), badgeText (short uppercase), primaryColor (hex), secondaryColor (hex), textColor (hex), accentColor (hex), compositionNote, visualPrompt, layoutPreset ("split-left"|"center-impact"|"editorial-lower").`;
    const apiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );
    if (!apiRes.ok) {
      return res.status(502).json({ error: 'Upstream AI service returned an error.' });
    }
    const data = await apiRes.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
    const concepts = JSON.parse(rawText);
    if (!Array.isArray(concepts)) {
      return res.status(502).json({ error: 'Invalid AI response format.' });
    }
    return res.json({ concepts: concepts.slice(0, 4) });
  } catch {
    return res.status(502).json({ error: 'Unable to reach AI provider.' });
  }
});

// ---------- Admin Routes (Strictly Server-Verified) ----------
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const genCountsByUser = new Map();
  let successfulGenerations = 0;
  let failedGenerations = 0;
  const styleCounts = new Map();

  for (const g of db.generations) {
    if (g.userId) {
      genCountsByUser.set(g.userId, (genCountsByUser.get(g.userId) || 0) + 1);
    }
    if (g.status === 'success') {
      successfulGenerations += 1;
      styleCounts.set(g.style, (styleCounts.get(g.style) || 0) + 1);
    } else {
      failedGenerations += 1;
    }
  }

  const totalGenerations = successfulGenerations + failedGenerations;
  const successRate =
    totalGenerations > 0 ? Math.round((successfulGenerations / totalGenerations) * 1000) / 10 : 0;

  const { daily, weekly, monthly } = buildUsageBuckets(db.generations);

  const popularStyles = Array.from(styleCounts.entries())
    .map(([style, count]) => ({
      style,
      count,
      sharePct: successfulGenerations > 0 ? Math.round((count / successfulGenerations) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const recentRegistrations = [...db.users]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 10)
    .map((u) => sanitizeUser(u, genCountsByUser.get(u.id) || 0));

  const activeUsers = db.users.filter((u) => u.status === 'active').length;
  const suspendedUsers = db.users.length - activeUsers;
  const adminCount = db.users.filter((u) => u.role === 'admin').length;

  return res.json({
    totalUsers: db.users.length,
    activeUsers,
    suspendedUsers,
    adminCount,
    totalGenerations,
    successfulGenerations,
    failedGenerations,
    successRate,
    daily,
    weekly,
    monthly,
    popularStyles,
    recentRegistrations,
    contactCount: db.contactMessages.length,
  });
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  const q = cleanText(req.query.q, 120).toLowerCase();
  const roleFilter = VALID_ROLES.has(req.query.role) ? req.query.role : '';
  const statusFilter = VALID_STATUSES.has(req.query.status) ? req.query.status : '';

  const genCountsByUser = new Map();
  for (const g of db.generations) {
    if (g.userId) {
      genCountsByUser.set(g.userId, (genCountsByUser.get(g.userId) || 0) + 1);
    }
  }

  const users = db.users
    .filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (statusFilter && u.status !== statusFilter) return false;
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((u) => sanitizeUser(u, genCountsByUser.get(u.id) || 0));

  return res.json({ users });
});

app.patch('/api/admin/users/:id', requireAdmin, (req, res) => {
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const nextRole = req.body?.role !== undefined ? req.body.role : target.role;
  const nextStatus = req.body?.status !== undefined ? req.body.status : target.status;

  if (!VALID_ROLES.has(nextRole) || !VALID_STATUSES.has(nextStatus)) {
    return res.status(400).json({ error: 'Invalid role or status value.' });
  }

  if (target.id === req.authUser.id && (nextRole !== 'admin' || nextStatus !== 'active')) {
    return res.status(400).json({
      error: 'You cannot demote or suspend your own active administrator account.',
    });
  }

  const wasActiveAdmin = target.role === 'admin' && target.status === 'active';
  const willBeActiveAdmin = nextRole === 'admin' && nextStatus === 'active';
  if (wasActiveAdmin && !willBeActiveAdmin && countActiveAdmins() <= 1) {
    return res.status(400).json({
      error: 'Cannot remove or suspend the last active administrator.',
    });
  }

  target.role = nextRole;
  target.status = nextStatus;
  saveDb(db);

  const generationCount = db.generations.filter((g) => g.userId === target.id).length;
  return res.json({ user: sanitizeUser(target, generationCount) });
});

app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
  const idx = db.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'User not found.' });
  }
  const target = db.users[idx];
  if (target.id === req.authUser.id) {
    return res.status(400).json({ error: 'You cannot delete your own account.' });
  }
  if (target.role === 'admin' && target.status === 'active' && countActiveAdmins() <= 1) {
    return res.status(400).json({ error: 'Cannot delete the last active administrator.' });
  }

  db.users.splice(idx, 1);
  // Keep aggregate analytics accurate while clearing deleted user association
  for (const g of db.generations) {
    if (g.userId === target.id) {
      g.userId = null;
    }
  }
  saveDb(db);
  return res.json({ ok: true });
});

app.get('/api/admin/contact-messages', requireAdmin, (_req, res) => {
  const messages = [...db.contactMessages].reverse();
  return res.json({ messages });
});

app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint not found.' });
});

app.listen(PORT, () => {
  console.log(`[thumbcraft-backend] Listening on port ${PORT}`);
});
