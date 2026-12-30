import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
export const VALID_ROLES = ['reader', 'admin'];
export const MIN_PASSWORD_LEN = 12;
export const MAX_PASSWORD_LEN = 128;

const SCRYPT_N = 32768;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;

const SESSION_ABSOLUTE_DAYS = 30;
const SESSION_IDLE_DAYS = 7;
const SESSION_TOUCH_INTERVAL_MS = 5 * 60 * 1000;
const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_MINUTES = 15;

// Precomputed valid hash for dummy constant-time verification on missing/locked accounts.
const DUMMY_SALT = crypto.randomBytes(16);
const DUMMY_DERIVED = crypto.scryptSync('dummy-timing-equalization-value', DUMMY_SALT, SCRYPT_KEYLEN, {
  N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: SCRYPT_MAXMEM,
});
const DUMMY_PASSWORD_HASH = `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${DUMMY_SALT.toString('base64')}$${DUMMY_DERIVED.toString('base64')}`;

export function sha256Hex(str) {
  return crypto.createHash('sha256').update(String(str)).digest('hex');
}

export function timingSafeEqualStr(a, b) {
  const ha = crypto.createHash('sha256').update(String(a ?? '')).digest();
  const hb = crypto.createHash('sha256').update(String(b ?? '')).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function validateUsername(raw) {
  const norm = String(raw ?? '').trim().toLowerCase();
  if (!USERNAME_RE.test(norm)) {
    throw Object.assign(
      new Error('Username must be 3–32 characters using lowercase letters, digits, dots, underscores, or hyphens'),
      { status: 400 }
    );
  }
  return norm;
}

export function validatePassword(raw) {
  if (typeof raw !== 'string') {
    throw Object.assign(new Error('Password must be a string'), { status: 400 });
  }
  if (raw.length < MIN_PASSWORD_LEN || raw.length > MAX_PASSWORD_LEN) {
    throw Object.assign(
      new Error(`Password must be between ${MIN_PASSWORD_LEN} and ${MAX_PASSWORD_LEN} characters`),
      { status: 400 }
    );
  }
  return raw;
}

export function generateSecurePassword(length = 20) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^-_=+';
  const chars = [];
  while (chars.length < length) {
    const bytes = crypto.randomBytes(length * 2);
    for (const b of bytes) {
      // Rejection sampling to avoid modulo bias
      const limit = Math.floor(256 / alphabet.length) * alphabet.length;
      if (b < limit) {
        chars.push(alphabet[b % alphabet.length]);
        if (chars.length === length) break;
      }
    }
  }
  return chars.join('');
}

export function hashPassword(password) {
  validatePassword(password);
  const salt = crypto.randomBytes(16);
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, {
      N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: SCRYPT_MAXMEM,
    }, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('base64')}$${derivedKey.toString('base64')}`);
    });
  });
}

export function verifyPassword(password, storedHash) {
  return new Promise((resolve) => {
    try {
      if (typeof password !== 'string' || typeof storedHash !== 'string') return resolve(false);
      const parts = storedHash.split('$');
      if (parts.length !== 6 || parts[0] !== 'scrypt') return resolve(false);
      const N = Number(parts[1]);
      const r = Number(parts[2]);
      const p = Number(parts[3]);
      if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p) || N < 1024 || N > 131072) {
        return resolve(false);
      }
      const salt = Buffer.from(parts[4], 'base64');
      const expected = Buffer.from(parts[5], 'base64');
      if (salt.length < 8 || expected.length < 16) return resolve(false);
      crypto.scrypt(password, salt, expected.length, { N, r, p, maxmem: SCRYPT_MAXMEM }, (err, derived) => {
        if (err || derived.length !== expected.length) return resolve(false);
        resolve(crypto.timingSafeEqual(derived, expected));
      });
    } catch {
      resolve(false);
    }
  });
}

function normalizeIp(raw) {
  if (!raw) return '';
  let ip = String(raw).trim();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  return net.isIP(ip) ? ip : '';
}

export function getClientIp(req, trustProxy = false) {
  if (trustProxy) {
    const cfIp = normalizeIp(req.headers['cf-connecting-ip']);
    if (cfIp) return cfIp;
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
      for (const part of xff.split(',')) {
        const candidate = normalizeIp(part);
        if (candidate) return candidate;
      }
    }
  }
  return normalizeIp(req.socket?.remoteAddress) || 'unknown';
}

export function isSecureRequest(req, trustProxy = false) {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (req.socket?.encrypted) return true;
  if (trustProxy) {
    const xfp = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    if (xfp === 'https') return true;
  }
  return false;
}

export function parseCookies(req) {
  const map = new Map();
  const header = req.headers.cookie;
  if (!header || typeof header !== 'string') return map;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k && !map.has(k)) {
      map.set(k, v);
    }
  }
  return map;
}

export function buildSessionCookie(rawToken, secure) {
  const maxAge = SESSION_ABSOLUTE_DAYS * 86400;
  if (secure) {
    return `__Host-ma_session=${rawToken}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
  }
  return `ma_session=${rawToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

export function buildClearSessionCookies(secure) {
  const cookies = ['ma_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'];
  if (secure) {
    cookies.push('__Host-ma_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0');
  }
  return cookies;
}

export function validateOrigin(req, trustProxy = false) {
  const origin = req.headers.origin;
  if (!origin) return true;
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
  const rawHost = (trustProxy && req.headers['x-forwarded-host'])
    ? String(req.headers['x-forwarded-host']).split(',')[0].trim()
    : String(req.headers.host || '').trim();
  if (!rawHost) return false;
  return parsed.host.toLowerCase() === rawHost.toLowerCase();
}

export function createRateLimiter({ windowMs, max, maxKeys = 10000 }) {
  const buckets = new Map();
  return {
    check(key) {
      const now = Date.now();
      const cutoff = now - windowMs;
      let arr = buckets.get(key);
      if (arr) {
        while (arr.length && arr[0] <= cutoff) arr.shift();
        if (!arr.length) buckets.delete(key);
      }
      if (!arr || !arr.length) {
        if (buckets.size >= maxKeys) {
          // Evict oldest keys to prevent unbounded memory growth
          const toDrop = Math.max(1, Math.floor(maxKeys * 0.1));
          let dropped = 0;
          for (const k of buckets.keys()) {
            buckets.delete(k);
            if (++dropped >= toDrop) break;
          }
        }
        arr = [];
        buckets.set(key, arr);
      }
      if (arr.length >= max) {
        const retryAfterSec = Math.max(1, Math.ceil((arr[0] + windowMs - now) / 1000));
        return { allowed: false, remaining: 0, retryAfterSec };
      }
      arr.push(now);
      return { allowed: true, remaining: Math.max(0, max - arr.length), retryAfterSec: 0 };
    },
    reset(key) {
      if (key === undefined) buckets.clear();
      else buckets.delete(key);
    },
  };
}

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    username: u.username,
    display_name: u.display_name || u.username,
    role: u.role,
    is_active: !!u.is_active,
    must_change_password: !!u.must_change_password,
    last_login_at: u.last_login_at || null,
    created_at: u.created_at || null,
    updated_at: u.updated_at || null,
  };
}

function ensurePrivatePerms(filePath) {
  for (const suffix of ['', '-wal', '-shm']) {
    const p = filePath + suffix;
    try {
      if (fs.existsSync(p)) fs.chmodSync(p, 0o600);
    } catch {}
  }
}

export function openAuthDb(authDbPath) {
  fs.mkdirSync(path.dirname(authDbPath), { recursive: true });
  const authDb = new DatabaseSync(authDbPath);
  authDb.exec('PRAGMA foreign_keys = ON;');
  authDb.exec('PRAGMA journal_mode = WAL;');
  authDb.exec('PRAGMA busy_timeout = 15000;');
  authDb.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id                   INTEGER PRIMARY KEY AUTOINCREMENT,
      username             TEXT NOT NULL UNIQUE COLLATE NOCASE,
      display_name         TEXT NOT NULL DEFAULT '',
      role                 TEXT NOT NULL CHECK (role IN ('reader', 'admin')),
      password_hash        TEXT NOT NULL,
      is_active            INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0, 1)),
      failed_login_count   INTEGER NOT NULL DEFAULT 0,
      locked_until         TEXT,
      created_at           TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at           TEXT NOT NULL DEFAULT (datetime('now')),
      last_login_at        TEXT
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id              TEXT PRIMARY KEY,
      user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      csrf_token      TEXT NOT NULL,
      ip_address      TEXT NOT NULL DEFAULT '',
      user_agent      TEXT NOT NULL DEFAULT '',
      created_at      TEXT NOT NULL DEFAULT (datetime('now')),
      last_seen_at    TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at      TEXT NOT NULL,
      idle_expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS api_tokens (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label        TEXT NOT NULL DEFAULT '',
      token_prefix TEXT NOT NULL,
      token_hash   TEXT NOT NULL UNIQUE,
      created_at   TEXT NOT NULL DEFAULT (datetime('now')),
      last_used_at TEXT,
      expires_at   TEXT,
      revoked_at   TEXT
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp      TEXT NOT NULL DEFAULT (datetime('now')),
      actor_user_id  INTEGER,
      actor_username TEXT NOT NULL DEFAULT '',
      action         TEXT NOT NULL,
      target         TEXT NOT NULL DEFAULT '',
      ip_address     TEXT NOT NULL DEFAULT '',
      details_json   TEXT NOT NULL DEFAULT '{}'
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_exp ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_tokens_user ON api_tokens(user_id);
    CREATE INDEX IF NOT EXISTS idx_tokens_hash ON api_tokens(token_hash);
    CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit_log(timestamp DESC);

    CREATE TRIGGER IF NOT EXISTS trg_users_updated AFTER UPDATE ON users
    BEGIN
      UPDATE users SET updated_at = datetime('now') WHERE id = NEW.id;
    END;
  `);
  ensurePrivatePerms(authDbPath);

  const lastSessionTouch = new Map();
  const lastTokenTouch = new Map();

  function audit({ actorUserId = null, actorUsername = '', action, target = '', ip = '', details = {} }) {
    try {
      authDb.prepare(`
        INSERT INTO audit_log (actor_user_id, actor_username, action, target, ip_address, details_json)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        actorUserId ?? null,
        String(actorUsername || '').slice(0, 64),
        String(action || '').slice(0, 64),
        String(target || '').slice(0, 128),
        String(ip || '').slice(0, 64),
        JSON.stringify(details || {}).slice(0, 2000)
      );
    } catch (err) {
      console.error('Audit log insert failed:', err.message);
    }
  }

  function cleanupExpiredSessions() {
    try {
      authDb.prepare(
        "DELETE FROM sessions WHERE expires_at <= datetime('now') OR idle_expires_at <= datetime('now')"
      ).run();
    } catch (err) {
      console.error('Session cleanup failed:', err.message);
    }
  }

  const cleanupTimer = setInterval(cleanupExpiredSessions, 15 * 60 * 1000);
  cleanupTimer.unref();

  function createSessionRow(userId, ip, userAgent) {
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const sessionId = sha256Hex(rawToken);
    const csrfToken = crypto.randomBytes(32).toString('base64url');
    const ua = String(userAgent || '').slice(0, 256);
    authDb.prepare(`
      INSERT INTO sessions (id, user_id, csrf_token, ip_address, user_agent, created_at, last_seen_at, expires_at, idle_expires_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'), datetime('now', '+' || ? || ' days'), datetime('now', '+' || ? || ' days'))
    `).run(sessionId, userId, csrfToken, String(ip || '').slice(0, 64), ua, SESSION_ABSOLUTE_DAYS, SESSION_IDLE_DAYS);
    return { rawToken, sessionId, csrfToken };
  }

  function resolveRequestAuth(req, trustProxy = false) {
    // 1. Authorization: Bearer <token>
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && /^Bearer\s+/i.test(authHeader)) {
      const rawToken = authHeader.replace(/^Bearer\s+/i, '').trim();
      if (!rawToken || rawToken.length < 16 || rawToken.length > 256) {
        return { role: 'public', authMethod: 'none', user: null, csrfToken: null, invalidBearer: true };
      }
      const hash = sha256Hex(rawToken);
      const row = authDb.prepare(`
        SELECT t.id AS token_id, t.user_id, u.username, u.display_name, u.role,
               u.is_active, u.must_change_password, u.last_login_at, u.created_at, u.updated_at
        FROM api_tokens t
        JOIN users u ON u.id = t.user_id
        WHERE t.token_hash = ?
          AND t.revoked_at IS NULL
          AND (t.expires_at IS NULL OR t.expires_at > datetime('now'))
          AND u.is_active = 1
        LIMIT 1
      `).get(hash);
      if (!row) {
        return { role: 'public', authMethod: 'none', user: null, csrfToken: null, invalidBearer: true };
      }
      const now = Date.now();
      const prevTouch = lastTokenTouch.get(row.token_id) || 0;
      if (now - prevTouch > 60_000) {
        lastTokenTouch.set(row.token_id, now);
        try {
          authDb.prepare("UPDATE api_tokens SET last_used_at = datetime('now') WHERE id = ?").run(row.token_id);
        } catch {}
      }
      return {
        role: row.role,
        authMethod: 'bearer',
        user: sanitizeUser({ ...row, id: row.user_id }),
        csrfToken: null,
        sessionId: null,
        tokenId: row.token_id,
        invalidBearer: false,
      };
    }

    // 2. Session Cookie (never trust IP!)
    const secure = isSecureRequest(req, trustProxy);
    const cookies = parseCookies(req);
    const rawSession = secure ? cookies.get('__Host-ma_session') : cookies.get('ma_session');
    if (rawSession && rawSession.length >= 32 && rawSession.length <= 128) {
      const sid = sha256Hex(rawSession);
      const row = authDb.prepare(`
        SELECT s.id AS session_id, s.csrf_token, s.user_id,
               u.username, u.display_name, u.role, u.is_active, u.must_change_password,
               u.last_login_at, u.created_at, u.updated_at
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.id = ?
          AND s.expires_at > datetime('now')
          AND s.idle_expires_at > datetime('now')
          AND u.is_active = 1
        LIMIT 1
      `).get(sid);
      if (row) {
        const now = Date.now();
        const prevTouch = lastSessionTouch.get(row.session_id) || 0;
        if (now - prevTouch > SESSION_TOUCH_INTERVAL_MS) {
          lastSessionTouch.set(row.session_id, now);
          try {
            authDb.prepare(`
              UPDATE sessions
              SET last_seen_at = datetime('now'),
                  idle_expires_at = datetime('now', '+' || ? || ' days')
              WHERE id = ?
            `).run(SESSION_IDLE_DAYS, row.session_id);
          } catch {}
        }
        return {
          role: row.role,
          authMethod: 'cookie',
          user: sanitizeUser({ ...row, id: row.user_id }),
          csrfToken: row.csrf_token,
          sessionId: row.session_id,
          invalidBearer: false,
        };
      }
      return { role: 'public', authMethod: 'none', user: null, csrfToken: null, staleCookie: true, invalidBearer: false };
    }

    return { role: 'public', authMethod: 'none', user: null, csrfToken: null, invalidBearer: false };
  }

  async function loginWithPassword({ username, password, ip, userAgent }) {
    const uname = String(username ?? '').trim();
    const pwd = typeof password === 'string' ? password : '';
    const user = uname
      ? authDb.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE LIMIT 1').get(uname)
      : null;

    const nowRow = authDb.prepare("SELECT datetime('now') AS now").get();
    const isLocked = Boolean(user && user.locked_until && user.locked_until > nowRow.now);

    if (!user || !user.is_active || isLocked || !pwd || pwd.length > MAX_PASSWORD_LEN) {
      // Constant-time scrypt equalization against username/lockout enumeration
      await verifyPassword(pwd || 'x', DUMMY_PASSWORD_HASH);
      audit({
        actorUserId: user ? user.id : null,
        actorUsername: uname.toLowerCase(),
        action: 'login_failed',
        target: uname.toLowerCase(),
        ip,
        details: { reason: !user ? 'unknown_user' : !user.is_active ? 'inactive' : isLocked ? 'locked' : 'invalid_input' },
      });
      return { ok: false };
    }

    const match = await verifyPassword(pwd, user.password_hash);
    if (!match) {
      let lockedNow = false;
      authDb.exec('BEGIN IMMEDIATE');
      try {
        const fresh = authDb.prepare('SELECT failed_login_count FROM users WHERE id = ?').get(user.id);
        const nextCount = (fresh ? fresh.failed_login_count : 0) + 1;
        if (nextCount >= LOCKOUT_THRESHOLD) {
          lockedNow = true;
          authDb.prepare(`
            UPDATE users
            SET failed_login_count = ?,
                locked_until = datetime('now', '+' || ? || ' minutes')
            WHERE id = ?
          `).run(nextCount, LOCKOUT_MINUTES, user.id);
        } else {
          authDb.prepare('UPDATE users SET failed_login_count = ? WHERE id = ?').run(nextCount, user.id);
        }
        authDb.exec('COMMIT');
      } catch (err) {
        try { authDb.exec('ROLLBACK'); } catch {}
        throw err;
      }
      audit({
        actorUserId: user.id,
        actorUsername: user.username,
        action: lockedNow ? 'account_locked' : 'login_failed',
        target: user.username,
        ip,
        details: { reason: 'bad_password', locked: lockedNow },
      });
      return { ok: false };
    }

    let session;
    authDb.exec('BEGIN IMMEDIATE');
    try {
      authDb.prepare(`
        UPDATE users
        SET failed_login_count = 0, locked_until = NULL, last_login_at = datetime('now')
        WHERE id = ?
      `).run(user.id);
      session = createSessionRow(user.id, ip, userAgent);
      authDb.exec('COMMIT');
    } catch (err) {
      try { authDb.exec('ROLLBACK'); } catch {}
      throw err;
    }

    const freshUser = authDb.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    audit({
      actorUserId: freshUser.id,
      actorUsername: freshUser.username,
      action: 'login_success',
      target: freshUser.username,
      ip,
    });
    return {
      ok: true,
      rawToken: session.rawToken,
      csrfToken: session.csrfToken,
      user: sanitizeUser(freshUser),
    };
  }

  function logoutSession(sessionId, actor, ip) {
    if (sessionId) {
      authDb.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
      lastSessionTouch.delete(sessionId);
    }
    if (actor) {
      audit({
        actorUserId: actor.id,
        actorUsername: actor.username,
        action: 'logout',
        target: actor.username,
        ip,
      });
    }
  }

  async function changePassword({ userId, currentPassword, newPassword, currentSessionId, ip, userAgent }) {
    validatePassword(newPassword);
    const user = authDb.prepare('SELECT * FROM users WHERE id = ? AND is_active = 1').get(userId);
    if (!user) throw Object.assign(new Error('User not found'), { status: 404 });

    const ok = await verifyPassword(String(currentPassword ?? ''), user.password_hash);
    if (!ok) {
      throw Object.assign(new Error('Current password is incorrect'), { status: 400 });
    }
    if (currentPassword === newPassword) {
      throw Object.assign(new Error('New password must differ from current password'), { status: 400 });
    }

    const nextHash = await hashPassword(newPassword);
    let newSession = null;
    authDb.exec('BEGIN IMMEDIATE');
    try {
      authDb.prepare(`
        UPDATE users
        SET password_hash = ?, must_change_password = 0, failed_login_count = 0, locked_until = NULL
        WHERE id = ?
      `).run(nextHash, userId);
      // Revoke ALL existing sessions (including old current session)
      authDb.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
      if (currentSessionId) {
        newSession = createSessionRow(userId, ip, userAgent);
      }
      authDb.exec('COMMIT');
    } catch (err) {
      try { authDb.exec('ROLLBACK'); } catch {}
      throw err;
    }

    const freshUser = authDb.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    audit({
      actorUserId: freshUser.id,
      actorUsername: freshUser.username,
      action: 'password_changed',
      target: freshUser.username,
      ip,
    });
    return {
      user: sanitizeUser(freshUser),
      rawToken: newSession ? newSession.rawToken : null,
      csrfToken: newSession ? newSession.csrfToken : null,
    };
  }

  function countActiveAdmins(excludeUserId = null) {
    if (excludeUserId != null) {
      return authDb.prepare(
        "SELECT COUNT(*) AS c FROM users WHERE role = 'admin' AND is_active = 1 AND id != ?"
      ).get(excludeUserId).c;
    }
    return authDb.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin' AND is_active = 1").get().c;
  }

  function listUsers() {
    cleanupExpiredSessions();
    const rows = authDb.prepare(`
      SELECT u.id, u.username, u.display_name, u.role, u.is_active, u.must_change_password,
             u.failed_login_count, u.locked_until, u.created_at, u.updated_at, u.last_login_at,
             (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id
              AND s.expires_at > datetime('now') AND s.idle_expires_at > datetime('now')) AS active_sessions
      FROM users u
      ORDER BY CASE u.role WHEN 'admin' THEN 0 ELSE 1 END, u.username ASC
    `).all();
    return rows.map(r => ({
      ...sanitizeUser(r),
      failed_login_count: r.failed_login_count,
      locked_until: r.locked_until,
      active_sessions: r.active_sessions,
    }));
  }

  async function createUser({ username, displayName = '', role = 'reader', password, mustChangePassword = false, actor = null, ip = '' }) {
    const uname = validateUsername(username);
    if (!VALID_ROLES.includes(role)) {
      throw Object.assign(new Error('Invalid role (expected reader or admin)'), { status: 400 });
    }
    validatePassword(password);
    const dname = String(displayName || '').trim().slice(0, 80) || uname;
    const hash = await hashPassword(password);

    let newId;
    authDb.exec('BEGIN IMMEDIATE');
    try {
      const exists = authDb.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE').get(uname);
      if (exists) {
        throw Object.assign(new Error('Username already exists'), { status: 409 });
      }
      const info = authDb.prepare(`
        INSERT INTO users (username, display_name, role, password_hash, is_active, must_change_password)
        VALUES (?, ?, ?, ?, 1, ?)
      `).run(uname, dname, role, hash, mustChangePassword ? 1 : 0);
      newId = Number(info.lastInsertRowid);
      authDb.exec('COMMIT');
    } catch (err) {
      try { authDb.exec('ROLLBACK'); } catch {}
      throw err;
    }

    const created = authDb.prepare('SELECT * FROM users WHERE id = ?').get(newId);
    audit({
      actorUserId: actor?.id ?? null,
      actorUsername: actor?.username ?? 'cli',
      action: 'user_created',
      target: uname,
      ip,
      details: { role, must_change_password: !!mustChangePassword },
    });
    return sanitizeUser(created);
  }

  async function updateUser({ id, displayName, role, isActive, resetPassword, mustChangePassword, unlock, actor = null, ip = '' }) {
    const existing = authDb.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!existing) throw Object.assign(new Error('User not found'), { status: 404 });

    const nextDisplay = displayName !== undefined ? (String(displayName).trim().slice(0, 80) || existing.username) : existing.display_name;
    const nextRole = role !== undefined ? role : existing.role;
    if (!VALID_ROLES.includes(nextRole)) {
      throw Object.assign(new Error('Invalid role (expected reader or admin)'), { status: 400 });
    }
    const nextActive = isActive !== undefined ? (isActive ? 1 : 0) : existing.is_active;
    const nextMustChange = mustChangePassword !== undefined ? (mustChangePassword ? 1 : 0) : existing.must_change_password;

    if (existing.role === 'admin' && existing.is_active === 1 && (nextRole !== 'admin' || nextActive === 0)) {
      if (countActiveAdmins(existing.id) < 1) {
        throw Object.assign(new Error('Cannot demote or disable the last active admin'), { status: 400 });
      }
    }

    let nextHash = null;
    if (resetPassword !== undefined && resetPassword !== null && resetPassword !== '') {
      validatePassword(resetPassword);
      nextHash = await hashPassword(resetPassword);
    }

    const shouldRevoke = nextActive === 0 || nextHash !== null;
    const changed = [];

    authDb.exec('BEGIN IMMEDIATE');
    try {
      const sets = ['display_name = ?', 'role = ?', 'is_active = ?', 'must_change_password = ?'];
      const vals = [nextDisplay, nextRole, nextActive, nextMustChange];
      if (nextDisplay !== existing.display_name) changed.push('display_name');
      if (nextRole !== existing.role) changed.push(`role:${nextRole}`);
      if (nextActive !== existing.is_active) changed.push(`is_active:${nextActive}`);
      if (nextMustChange !== existing.must_change_password) changed.push(`must_change:${nextMustChange}`);
      if (nextHash) {
        sets.push('password_hash = ?', 'failed_login_count = 0', 'locked_until = NULL');
        vals.push(nextHash);
        changed.push('password_reset');
      } else if (unlock) {
        sets.push('failed_login_count = 0', 'locked_until = NULL');
        changed.push('unlocked');
      }
      vals.push(id);
      authDb.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
      if (shouldRevoke) {
        authDb.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
      }
      authDb.exec('COMMIT');
    } catch (err) {
      try { authDb.exec('ROLLBACK'); } catch {}
      throw err;
    }

    const updated = authDb.prepare('SELECT * FROM users WHERE id = ?').get(id);
    audit({
      actorUserId: actor?.id ?? null,
      actorUsername: actor?.username ?? 'cli',
      action: 'user_updated',
      target: updated.username,
      ip,
      details: { changed, sessions_revoked: shouldRevoke },
    });
    return sanitizeUser(updated);
  }

  function deleteUser({ id, actor = null, ip = '' }) {
    const existing = authDb.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!existing) throw Object.assign(new Error('User not found'), { status: 404 });
    if (actor && actor.id === existing.id) {
      throw Object.assign(new Error('Cannot delete your own account'), { status: 400 });
    }
    if (existing.role === 'admin' && existing.is_active === 1 && countActiveAdmins(existing.id) < 1) {
      throw Object.assign(new Error('Cannot delete the last active admin'), { status: 400 });
    }
    authDb.exec('BEGIN IMMEDIATE');
    try {
      authDb.prepare('DELETE FROM users WHERE id = ?').run(id);
      authDb.exec('COMMIT');
    } catch (err) {
      try { authDb.exec('ROLLBACK'); } catch {}
      throw err;
    }
    audit({
      actorUserId: actor?.id ?? null,
      actorUsername: actor?.username ?? 'cli',
      action: 'user_deleted',
      target: existing.username,
      ip,
      details: { role: existing.role },
    });
    return { deleted_id: id, username: existing.username };
  }

  function revokeUserSessions({ id, actor = null, ip = '' }) {
    const existing = authDb.prepare('SELECT id, username FROM users WHERE id = ?').get(id);
    if (!existing) throw Object.assign(new Error('User not found'), { status: 404 });
    const info = authDb.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    audit({
      actorUserId: actor?.id ?? null,
      actorUsername: actor?.username ?? 'cli',
      action: 'sessions_revoked',
      target: existing.username,
      ip,
      details: { count: info.changes },
    });
    return { revoked: info.changes };
  }

  function listTokens() {
    return authDb.prepare(`
      SELECT t.id, t.user_id, u.username, u.display_name, u.role,
             t.label, t.token_prefix, t.created_at, t.last_used_at, t.expires_at, t.revoked_at
      FROM api_tokens t
      JOIN users u ON u.id = t.user_id
      ORDER BY t.revoked_at IS NOT NULL ASC, t.id DESC
    `).all();
  }

  function createToken({ userId, label = '', expiresInDays = null, actor = null, ip = '' }) {
    const targetUser = authDb.prepare('SELECT id, username, role, is_active FROM users WHERE id = ?').get(userId);
    if (!targetUser) throw Object.assign(new Error('User not found'), { status: 404 });
    const cleanLabel = String(label || '').trim().slice(0, 80) || 'API Token';
    let expiresClause = 'NULL';
    const params = [];
    const rawToken = 'ma_' + crypto.randomBytes(32).toString('base64url');
    const prefix = rawToken.slice(0, 12);
    const hash = sha256Hex(rawToken);
    params.push(targetUser.id, cleanLabel, prefix, hash);

    if (expiresInDays !== null && expiresInDays !== undefined && expiresInDays !== '') {
      const days = Number(expiresInDays);
      if (!Number.isInteger(days) || days < 1 || days > 3650) {
        throw Object.assign(new Error('expires_in_days must be an integer between 1 and 3650'), { status: 400 });
      }
      expiresClause = "datetime('now', '+' || ? || ' days')";
      params.push(days);
    }

    const info = authDb.prepare(`
      INSERT INTO api_tokens (user_id, label, token_prefix, token_hash, expires_at)
      VALUES (?, ?, ?, ?, ${expiresClause})
    `).run(...params);

    const created = authDb.prepare(`
      SELECT t.id, t.user_id, u.username, u.display_name, u.role,
             t.label, t.token_prefix, t.created_at, t.last_used_at, t.expires_at, t.revoked_at
      FROM api_tokens t
      JOIN users u ON u.id = t.user_id
      WHERE t.id = ?
    `).get(info.lastInsertRowid);

    audit({
      actorUserId: actor?.id ?? null,
      actorUsername: actor?.username ?? 'cli',
      action: 'token_created',
      target: `${targetUser.username}:${prefix}`,
      ip,
      details: { label: cleanLabel, expires_at: created.expires_at },
    });
    return { token: rawToken, record: created };
  }

  function revokeToken({ id, actor = null, ip = '' }) {
    const existing = authDb.prepare(`
      SELECT t.id, t.token_prefix, t.label, u.username
      FROM api_tokens t JOIN users u ON u.id = t.user_id
      WHERE t.id = ?
    `).get(id);
    if (!existing) throw Object.assign(new Error('Token not found'), { status: 404 });
    authDb.prepare("UPDATE api_tokens SET revoked_at = datetime('now') WHERE id = ? AND revoked_at IS NULL").run(id);
    audit({
      actorUserId: actor?.id ?? null,
      actorUsername: actor?.username ?? 'cli',
      action: 'token_revoked',
      target: `${existing.username}:${existing.token_prefix}`,
      ip,
      details: { label: existing.label },
    });
    return { revoked_id: id };
  }

  function listAuditLog(limit = 100) {
    const lim = Math.max(1, Math.min(500, Number(limit) || 100));
    return authDb.prepare(`
      SELECT id, timestamp, actor_user_id, actor_username, action, target, ip_address, details_json
      FROM audit_log
      ORDER BY id DESC
      LIMIT ?
    `).all(lim);
  }

  function findUserByUsername(username) {
    return authDb.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE LIMIT 1').get(String(username || '').trim()) || null;
  }

  return {
    db: authDb,
    audit,
    cleanupExpiredSessions,
    resolveRequestAuth,
    loginWithPassword,
    logoutSession,
    changePassword,
    listUsers,
    createUser,
    updateUser,
    deleteUser,
    revokeUserSessions,
    listTokens,
    createToken,
    revokeToken,
    listAuditLog,
    findUserByUsername,
    close() {
      clearInterval(cleanupTimer);
      try { authDb.close(); } catch {}
    },
  };
}
