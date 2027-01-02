import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { pipeline } from 'node:stream';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import {
  openAuthDb,
  isTrustedProxyPeer,
  getClientIp,
  normalizeIpBucket,
  extractRequestHostname,
  isLoopbackHost,
  isTransportSecure,
  isSecureRequest,
  buildSessionCookie,
  buildClearSessionCookies,
  validateOrigin,
  timingSafeEqualStr,
  createRateLimiter,
  createDelayPool,
  createProgressiveThrottle,
  DEFAULT_TOKEN_EXPIRY_DAYS,
} from './auth.mjs';
import {
  createPrivacyCache,
  redactFamilyForPublic,
  normalizeRelMediaPath,
  sanitizePublicUrl,
  sanitizePublicRepository,
  stripGeniFromPublicText,
} from './privacy.mjs';
import { analyzeConnections } from './connection.mjs';
import {
  buildOpenApiSpec,
  buildLlmsTxt,
  buildApiDirectoryJson,
  buildApiDirectoryHtml,
  prefersHtmlAccept,
  DISCOVERY_LINK_HEADER,
  ROBOTS_TXT,
} from './openapi.mjs';

const execFileAsync = promisify(execFile);

const ROOT_DIR = path.dirname(new URL(import.meta.url).pathname);
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT_DIR, 'data');
const MEDIA_DIR = path.join(DATA_DIR, 'media');
const THUMBS_DIR = path.join(DATA_DIR, 'thumbs');
const CROP_CACHE_DIR = path.join(DATA_DIR, 'cache', 'crops');
const MAX_CROP_CACHE_MB = Math.max(1, Number(process.env.MAX_CROP_CACHE_MB || 128));
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'family.db');
const AUTH_DB_PATH = process.env.AUTH_DB_PATH || path.join(DATA_DIR, 'auth.db');
const SCHEMA_PATH = path.join(ROOT_DIR, 'schema.sql');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 8450);
const TRUST_PROXY = process.env.TRUST_PROXY === 'true';
const TRUST_CF_HEADERS = process.env.TRUST_CF_HEADERS === 'true';
const PROXY_OPTS = { trustProxy: TRUST_PROXY, trustCfHeaders: TRUST_CF_HEADERS };
const HSTS_INCLUDE_SUBDOMAINS = process.env.HSTS_INCLUDE_SUBDOMAINS === 'true';

const MAX_JSON_BODY_BYTES = 1 * 1024 * 1024;
const MAX_UPLOAD_BODY_BYTES = 20 * 1024 * 1024;
const ALLOWED_CROP_SIZES = new Set([96, 160, 256, 512]);
const MAX_CROP_QUEUE = 16;

const auth = openAuthDb(AUTH_DB_PATH);
const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: Math.max(5, Number(process.env.LOGIN_IP_MAX || 10)) });
const globalLoginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: Math.max(10, Number(process.env.LOGIN_GLOBAL_MAX || 100)) });

// Scraper- & LLM-agent-friendly progressive public read throttling with DoS-safe concurrency caps
const THROTTLE_MIN_DELAY_MS = Math.max(10, Number(process.env.PUBLIC_THROTTLE_MIN_DELAY_MS || 100));
const THROTTLE_MAX_DELAY_MS = Math.max(THROTTLE_MIN_DELAY_MS, Number(process.env.PUBLIC_THROTTLE_MAX_DELAY_MS || 2500));
const publicDelayPool = createDelayPool({
  globalMaxDelayed: Math.max(2, Number(process.env.PUBLIC_THROTTLE_GLOBAL_MAX_DELAYED || 64)),
  perIpMaxDelayed: Math.max(1, Number(process.env.PUBLIC_THROTTLE_PER_IP_MAX_DELAYED || 6)),
});

function makePublicThrottle(defaultBurst, defaultRamp, defaultHard, burstEnv, hardEnv, legacyEnv) {
  const hardMax = Math.max(1, Number(process.env[hardEnv] || process.env[legacyEnv] || defaultHard));
  const rawBurst = Math.max(1, Number(process.env[burstEnv] || defaultBurst));
  const burstAllowance = Math.min(rawBurst, hardMax);
  const rampSpan = Math.max(1, Math.min(defaultRamp, Math.max(1, hardMax - burstAllowance)));
  return createProgressiveThrottle({
    windowMs: 60 * 1000,
    burstAllowance,
    rampSpan,
    minDelayMs: THROTTLE_MIN_DELAY_MS,
    maxDelayMs: THROTTLE_MAX_DELAY_MS,
    hardMax,
    delayPool: publicDelayPool,
  });
}

const publicTreeThrottle = makePublicThrottle(12, 24, 120, 'PUBLIC_TREE_BURST', 'PUBLIC_TREE_HARD_MAX', 'PUBLIC_TREE_RATE_MAX');
const publicApiThrottle = makePublicThrottle(60, 60, 360, 'PUBLIC_API_BURST', 'PUBLIC_API_HARD_MAX', 'PUBLIC_API_RATE_MAX');
const publicCropThrottle = makePublicThrottle(120, 120, 600, 'PUBLIC_CROP_BURST', 'PUBLIC_CROP_HARD_MAX', 'PUBLIC_CROP_RATE_MAX');
const publicMediaThrottle = makePublicThrottle(150, 150, 720, 'PUBLIC_MEDIA_BURST', 'PUBLIC_MEDIA_HARD_MAX', 'PUBLIC_MEDIA_RATE_MAX');

async function applyPublicThrottle(throttle, clientIpBucket, req, res) {
  const th = await throttle.acquire(clientIpBucket, req, res);
  if (th.aborted) return false;
  if (!res.headersSent) {
    res.setHeader('RateLimit-Policy', th.policyHeader);
  }
  if (!th.allowed) {
    const msg = th.reason === 'concurrency_cap'
      ? 'Too many concurrent throttled requests — please reduce parallelism and retry'
      : 'Rate limit exceeded';
    sendError(res, 429, msg, {
      headers: {
        'Retry-After': String(th.retryAfterSec),
        'RateLimit-Policy': th.policyHeader,
      },
    });
    return false;
  }
  if (th.delayMs > 0 && !res.headersSent) {
    res.setHeader('X-Throttle-Delay-Ms', String(th.delayMs));
  }
  return true;
}

fs.mkdirSync(MEDIA_DIR, { recursive: true });
fs.mkdirSync(THUMBS_DIR, { recursive: true });
fs.mkdirSync(CROP_CACHE_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA busy_timeout = 15000;');
if (fs.existsSync(SCHEMA_PATH)) {
  db.exec(fs.readFileSync(SCHEMA_PATH, 'utf8'));
}
db.exec(`
  CREATE TABLE IF NOT EXISTS person_remarks (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      person_id    INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
      title        TEXT NOT NULL DEFAULT '',
      body         TEXT NOT NULL,
      category     TEXT NOT NULL DEFAULT 'story' CHECK (category IN ('story', 'remark', 'bio', 'source_note')),
      source_label TEXT NOT NULL DEFAULT '',
      source_url   TEXT NOT NULL DEFAULT '',
      evidence_id  INTEGER REFERENCES evidence(id) ON DELETE SET NULL,
      sort_order   INTEGER NOT NULL DEFAULT 0,
      created_at   TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_pr_person ON person_remarks(person_id);
  CREATE TRIGGER IF NOT EXISTS trg_person_remarks_updated AFTER UPDATE ON person_remarks
  BEGIN
      UPDATE person_remarks SET updated_at = datetime('now') WHERE id = NEW.id;
  END;
`);

// Idempotent additive migrations (safe for concurrent researchers)
{
  const pmCols = new Set(db.prepare('PRAGMA table_info(person_media)').all().map(c => c.name));
  const mediaCols = new Set(db.prepare('PRAGMA table_info(media)').all().map(c => c.name));
  const evCols = new Set(db.prepare('PRAGMA table_info(evidence)').all().map(c => c.name));
  const prCols = new Set(db.prepare('PRAGMA table_info(person_remarks)').all().map(c => c.name));

  const alters = [];
  for (const col of ['crop_x', 'crop_y', 'crop_w', 'crop_h']) {
    if (!pmCols.has(col)) alters.push(`ALTER TABLE person_media ADD COLUMN ${col} REAL;`);
  }
  if (!mediaCols.has('is_public')) {
    alters.push('ALTER TABLE media ADD COLUMN is_public INTEGER DEFAULT NULL CHECK (is_public IN (0, 1));');
  }
  if (!evCols.has('is_public')) {
    alters.push('ALTER TABLE evidence ADD COLUMN is_public INTEGER DEFAULT NULL CHECK (is_public IN (0, 1));');
  }
  if (!prCols.has('is_public')) {
    alters.push('ALTER TABLE person_remarks ADD COLUMN is_public INTEGER NOT NULL DEFAULT 1 CHECK (is_public IN (0, 1));');
  }

  const existingSettings = new Set(db.prepare('SELECT key FROM settings').all().map(r => r.key));
  const missingSettings = [];
  if (!existingSettings.has('public_featured_roots')) {
    missingSettings.push(['public_featured_roots', '[]']);
  }
  if (!existingSettings.has('privacy_contact_text')) {
    missingSettings.push(['privacy_contact_text', '']);
  }

  if (alters.length || missingSettings.length) {
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const sql of alters) db.exec(sql);
      const ins = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
      for (const [k, v] of missingSettings) ins.run(k, v);
      db.exec('COMMIT');
    } catch (err) {
      try { db.exec('ROLLBACK'); } catch {}
      throw err;
    }
  }
}

// H2: Idempotent monotonic privacy_revision triggers across all privacy-relevant tables
{
  const PRIV_REV_TABLES = [
    'persons', 'families', 'family_children', 'media', 'person_media',
    'evidence', 'person_evidence', 'person_remarks', 'settings', 'events',
  ];
  db.exec(`
    CREATE TABLE IF NOT EXISTS privacy_meta (
      id       INTEGER PRIMARY KEY CHECK (id = 1),
      revision INTEGER NOT NULL DEFAULT 0
    );
    INSERT OR IGNORE INTO privacy_meta (id, revision) VALUES (1, 0);
  `);
  for (const tbl of PRIV_REV_TABLES) {
    db.exec(`
      CREATE TRIGGER IF NOT EXISTS trg_priv_rev_${tbl}_ins AFTER INSERT ON ${tbl}
      BEGIN UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1; END;
      CREATE TRIGGER IF NOT EXISTS trg_priv_rev_${tbl}_upd AFTER UPDATE ON ${tbl}
      BEGIN UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1; END;
      CREATE TRIGGER IF NOT EXISTS trg_priv_rev_${tbl}_del AFTER DELETE ON ${tbl}
      BEGIN UPDATE privacy_meta SET revision = revision + 1 WHERE id = 1; END;
    `);
  }
}

const privacyCache = createPrivacyCache(db);
const publicTreeCache = new Map();
const MAX_TREE_CACHE_ENTRIES = 16;
let publicConnectionCache = { revKey: null, data: null };

function invalidateCaches() {
  privacyCache.invalidate();
  publicTreeCache.clear();
  publicConnectionCache = { revKey: null, data: null };
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ico': 'image/x-icon',
};

function mimeFor(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

const APP_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

function applySecurityHeaders(req, res, { isMedia = false } = {}) {
  res.setHeader('Content-Security-Policy', isMedia ? 'sandbox' : APP_CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  if (isSecureRequest(req, PROXY_OPTS)) {
    res.setHeader(
      'Strict-Transport-Security',
      HSTS_INCLUDE_SUBDOMAINS ? 'max-age=31536000; includeSubDomains' : 'max-age=31536000'
    );
  }
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'private, no-store',
    'Vary': 'Cookie, Authorization',
    ...extraHeaders,
  });
  res.end(body);
}

function sendError(res, status, message, extra = {}) {
  const payload = { error: message };
  if (extra.code) payload.code = extra.code;
  sendJson(res, status, payload, extra.headers || {});
}

function safeResolve(baseDir, relPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(String(relPath || '').replace(/^\/+/, ''));
  } catch {
    return null;
  }
  if (!decoded || decoded.includes('\0') || decoded.includes('\\')) return null;
  const normBase = path.resolve(baseDir);
  const resolved = path.resolve(normBase, decoded);
  if (!resolved.startsWith(normBase + path.sep) && resolved !== normBase) {
    return null;
  }
  // Ensure existing files do not escape via symlinks
  try {
    const realBase = fs.realpathSync(normBase);
    if (fs.existsSync(resolved)) {
      const realTarget = fs.realpathSync(resolved);
      if (!realTarget.startsWith(realBase + path.sep) && realTarget !== realBase) {
        return null;
      }
      return realTarget;
    }
  } catch {
    return null;
  }
  return resolved;
}

function canonicalRelFromUrl(rawRel) {
  let decoded;
  try {
    decoded = decodeURIComponent(String(rawRel || ''));
  } catch {
    return null;
  }
  return normalizeRelMediaPath(decoded);
}

function matchesIfNoneMatch(req, etag) {
  const header = req.headers['if-none-match'];
  if (!header || typeof header !== 'string') return false;
  const stripWeak = (t) => t.trim().replace(/^W\//, '');
  const target = stripWeak(etag);
  for (const part of header.split(',')) {
    const p = part.trim();
    if (p === '*' || stripWeak(p) === target) return true;
  }
  return false;
}

const COMPRESSIBLE_STATIC_EXTS = new Set(['.js', '.mjs', '.css', '.html', '.json', '.svg']);
const STATIC_GZIP_CACHE = new Map(); // filePath -> { size, mtimeMs, gzipBuf }
const STATIC_TRANSFORM_CACHE = new Map(); // filePath -> { size, mtimeMs, rawBuf, gzipBuf }
const STATIC_GZIP_CACHE_MAX = 32;
const STATIC_GZIP_MIN_BYTES = 512;
const STATIC_GZIP_MAX_BYTES = 4 * 1024 * 1024;

// Deterministic build fingerprint over all first-party public/ assets so HTML, CSS,
// ES modules, and locale catalogs stay atomically in sync behind Cloudflare & browser caches.
const STATIC_ASSET_HASH = (() => {
  const hash = crypto.createHash('sha256');
  const walk = (dir, prefix = '') => {
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (ent.name === 'vendor') continue; // vendor bundles carry explicit versioned filenames
      const full = path.join(dir, ent.name);
      const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
      if (ent.isDirectory()) walk(full, rel);
      else if (ent.isFile()) {
        hash.update(rel);
        hash.update('\0');
        hash.update(fs.readFileSync(full));
        hash.update('\0');
      }
    }
  };
  try { walk(PUBLIC_DIR); } catch {}
  return hash.digest('hex').slice(0, 10);
})();

const API_DIR_JSON_BUF = Buffer.from(JSON.stringify(buildApiDirectoryJson(), null, 2), 'utf8');
const API_DIR_HTML_BUF = Buffer.from(buildApiDirectoryHtml({ assetHash: STATIC_ASSET_HASH }), 'utf8');

function mergeVaryHeader(existing, token) {
  if (!existing) return token;
  const parts = String(existing).split(',').map((s) => s.trim()).filter(Boolean);
  if (!parts.some((p) => p.toLowerCase() === token.toLowerCase())) {
    parts.push(token);
  }
  return parts.join(', ');
}

async function serveFile(req, res, filePath, cacheControl = 'no-cache', extraHeaders = {}, options = {}) {
  let fh;
  let stat;
  try {
    fh = await fs.promises.open(filePath, 'r');
    stat = await fh.stat();
    if (!stat.isFile()) {
      await fh.close();
      res.writeHead(404, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'private, no-store',
        ...(extraHeaders.Vary ? { Vary: extraHeaders.Vary } : {}),
      });
      res.end('Not found');
      return;
    }
  } catch (err) {
    if (fh) {
      try { await fh.close(); } catch {}
    }
    const status = (err && (err.code === 'ENOENT' || err.code === 'ENOTDIR' || err.code === 'EISDIR')) ? 404 : 500;
    if (!res.headersSent) {
      res.writeHead(status, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'private, no-store',
        ...(extraHeaders.Vary ? { Vary: extraHeaders.Vary } : {}),
      });
      res.end(status === 404 ? 'Not found' : 'Internal server error');
    }
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const canGzip = Boolean(
    options && options.compress &&
    COMPRESSIBLE_STATIC_EXTS.has(ext) &&
    stat.size >= STATIC_GZIP_MIN_BYTES &&
    stat.size <= STATIC_GZIP_MAX_BYTES
  );
  const acceptsGzip = canGzip && /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
  const headersOut = { ...extraHeaders };
  if (canGzip) {
    headersOut.Vary = mergeVaryHeader(headersOut.Vary || headersOut.vary, 'Accept-Encoding');
    delete headersOut.vary;
  }

  const isHead = (req.method || 'GET').toUpperCase() === 'HEAD';

  if (typeof options.transform === 'function') {
    try {
      let cached = STATIC_TRANSFORM_CACHE.get(filePath);
      if (!cached || cached.size !== stat.size || cached.mtimeMs !== stat.mtimeMs) {
        const srcBuf = await fh.readFile();
        const rawBuf = options.transform(srcBuf);
        let gzipBuf = null;
        if (canGzip && rawBuf.length >= STATIC_GZIP_MIN_BYTES) {
          const level = rawBuf.length > 100_000 ? 9 : 6;
          gzipBuf = zlib.gzipSync(rawBuf, { level });
        }
        cached = { size: stat.size, mtimeMs: stat.mtimeMs, rawBuf, gzipBuf };
        STATIC_TRANSFORM_CACHE.set(filePath, cached);
      }
      try { await fh.close(); } catch {}
      const useGzip = Boolean(acceptsGzip && cached.gzipBuf);
      const etagBase = `${cached.rawBuf.length}-${Math.floor(stat.mtimeMs)}-${STATIC_ASSET_HASH}`;
      const etag = useGzip ? `W/"${etagBase}-gz"` : `W/"${etagBase}"`;
      if (matchesIfNoneMatch(req, etag)) {
        res.writeHead(304, {
          'Cache-Control': cacheControl,
          'ETag': etag,
          ...headersOut,
        });
        res.end();
        return;
      }
      const payload = useGzip ? cached.gzipBuf : cached.rawBuf;
      res.writeHead(200, {
        'Content-Type': mimeFor(filePath),
        ...(useGzip ? { 'Content-Encoding': 'gzip' } : {}),
        'Content-Length': payload.length,
        'Cache-Control': cacheControl,
        'ETag': etag,
        ...headersOut,
      });
      res.end(isHead ? undefined : payload);
      return;
    } catch (err) {
      try { await fh.close(); } catch {}
      if (!res.headersSent) {
        res.writeHead(500, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'private, no-store',
          ...(extraHeaders.Vary ? { Vary: extraHeaders.Vary } : {}),
        });
        res.end('Internal server error');
      }
      return;
    }
  }

  const etag = acceptsGzip
    ? `W/"${stat.size}-${Math.floor(stat.mtimeMs)}-gz"`
    : `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;

  if (matchesIfNoneMatch(req, etag)) {
    try { await fh.close(); } catch {}
    res.writeHead(304, {
      'Cache-Control': cacheControl,
      'ETag': etag,
      ...headersOut,
    });
    res.end();
    return;
  }

  if (acceptsGzip) {
    try {
      let cached = STATIC_GZIP_CACHE.get(filePath);
      if (!cached || cached.size !== stat.size || cached.mtimeMs !== stat.mtimeMs) {
        const rawBuf = await fh.readFile();
        const level = stat.size > 100_000 ? 9 : 6;
        const gzipBuf = zlib.gzipSync(rawBuf, { level });
        cached = { size: stat.size, mtimeMs: stat.mtimeMs, gzipBuf };
        if (STATIC_GZIP_CACHE.size >= STATIC_GZIP_CACHE_MAX) {
          const oldestKey = STATIC_GZIP_CACHE.keys().next().value;
          if (oldestKey !== undefined) STATIC_GZIP_CACHE.delete(oldestKey);
        }
        STATIC_GZIP_CACHE.set(filePath, cached);
      }
      try { await fh.close(); } catch {}
      res.writeHead(200, {
        'Content-Type': mimeFor(filePath),
        'Content-Encoding': 'gzip',
        'Content-Length': cached.gzipBuf.length,
        'Cache-Control': cacheControl,
        'ETag': etag,
        ...headersOut,
      });
      if (isHead) {
        res.end();
      } else {
        res.end(cached.gzipBuf);
      }
      return;
    } catch (err) {
      try { await fh.close(); } catch {}
      if (!res.headersSent) {
        res.writeHead(500, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'private, no-store',
          ...(extraHeaders.Vary ? { Vary: extraHeaders.Vary } : {}),
        });
        res.end('Internal server error');
      }
      return;
    }
  }

  res.writeHead(200, {
    'Content-Type': mimeFor(filePath),
    'Content-Length': stat.size,
    'Cache-Control': cacheControl,
    'ETag': etag,
    ...headersOut,
  });

  if (isHead) {
    try { await fh.close(); } catch {}
    res.end();
    return;
  }

  const stream = fh.createReadStream({ autoClose: true });
  pipeline(stream, res, (err) => {
    if (err) {
      try { stream.destroy(); } catch {}
      try { fh.close().catch(() => {}); } catch {}
      if (!res.headersSent) {
        res.writeHead(500, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'private, no-store',
          ...(extraHeaders.Vary ? { Vary: extraHeaders.Vary } : {}),
        });
        res.end('Internal server error');
      } else if (!res.destroyed) {
        res.destroy();
      }
    }
  });
}

async function readJsonBody(req, maxBytes = MAX_JSON_BODY_BYTES) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw Object.assign(new Error('Request body too large'), { status: 413 });
    }
    chunks.push(chunk);
  }
  if (total === 0) return {};
  let parsed;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Invalid JSON body'), { status: 400 });
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw Object.assign(new Error('JSON body must be an object'), { status: 400 });
  }
  return parsed;
}

function parseYear(dateStr) {
  if (!dateStr) return null;
  const m = String(dateStr).match(/\b(1\d{3}|20\d{2})\b/);
  return m ? Number(m[1]) : null;
}

function computeDisplayName(p) {
  if (p.display_name && p.display_name.trim()) return p.display_name.trim();
  const parts = [p.given_name, p.surname].map(s => (s || '').trim()).filter(Boolean);
  if (parts.length) return parts.join(' ');
  if (p.nickname && p.nickname.trim()) return p.nickname.trim();
  return 'Unknown';
}

function mediaUrls(filePath, thumbPath) {
  if (!filePath) return { photo_url: null, thumb_url: null };
  const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
  return {
    photo_url: '/media/' + enc(filePath),
    thumb_url: '/thumbs/' + enc(thumbPath || filePath),
  };
}

async function generateThumb(absMediaPath, relThumbPath) {
  const absThumb = path.join(THUMBS_DIR, relThumbPath);
  fs.mkdirSync(path.dirname(absThumb), { recursive: true });
  try {
    await execFileAsync('ffmpeg', [
      '-y', '-loglevel', 'error',
      '-threads', '1',
      '-filter_threads', '1',
      '-i', absMediaPath,
      '-vf', 'scale=160:160:force_original_aspect_ratio=increase,crop=160:160',
      '-map_metadata', '-1',
      '-frames:v', '1',
      '-q:v', '4',
      absThumb,
    ], { timeout: 15000 });
    return relThumbPath;
  } catch {
    return '';
  }
}

// ---------- Non-destructive Crop Helpers & Bounded LRU Disk Cache ----------

function hasValidCrop(obj) {
  if (!obj) return false;
  const x = Number(obj.crop_x);
  const y = Number(obj.crop_y);
  const w = Number(obj.crop_w);
  const h = Number(obj.crop_h);
  return obj.crop_x !== null && obj.crop_x !== undefined &&
    obj.crop_y !== null && obj.crop_y !== undefined &&
    obj.crop_w !== null && obj.crop_w !== undefined &&
    obj.crop_h !== null && obj.crop_h !== undefined &&
    Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(w) && Number.isFinite(h) &&
    x >= 0 && x < 1 && y >= 0 && y < 1 && w > 0.005 && h > 0.005;
}

function normalizeCropInput(raw) {
  if (!raw || raw.clear_crop) return { clear: true, crop_x: null, crop_y: null, crop_w: null, crop_h: null };
  const allEmpty = ['crop_x', 'crop_y', 'crop_w', 'crop_h'].every(
    k => raw[k] === null || raw[k] === undefined || raw[k] === ''
  );
  if (allEmpty) return { clear: true, crop_x: null, crop_y: null, crop_w: null, crop_h: null };
  let x = Number(raw.crop_x);
  let y = Number(raw.crop_y);
  let w = Number(raw.crop_w);
  let h = Number(raw.crop_h);
  if (![x, y, w, h].every(Number.isFinite)) {
    throw Object.assign(new Error('Invalid crop coordinates: must be finite numbers in 0..1'), { status: 400 });
  }
  x = Math.max(0, Math.min(0.99, x));
  y = Math.max(0, Math.min(0.99, y));
  w = Math.max(0.01, Math.min(1 - x, w));
  h = Math.max(0.01, Math.min(1 - y, h));
  const r6 = (v) => Math.round(v * 1e6) / 1e6;
  return { clear: false, crop_x: r6(x), crop_y: r6(y), crop_w: r6(w), crop_h: r6(h) };
}

function buildCropUrl(mediaId, row, size = 256) {
  if (!mediaId || !hasValidCrop(row)) return null;
  const x = Number(row.crop_x).toFixed(5);
  const y = Number(row.crop_y).toFixed(5);
  const w = Number(row.crop_w).toFixed(5);
  const h = Number(row.crop_h).toFixed(5);
  return `/api/media/${mediaId}/crop?x=${x}&y=${y}&w=${w}&h=${h}&size=${size}`;
}

const inflightCrops = new Map();
const MAX_CONCURRENT_CROPS = 2;
let activeCropJobs = 0;
const cropWaitQueue = [];
function acquireCropSlot() {
  if (activeCropJobs < MAX_CONCURRENT_CROPS) {
    activeCropJobs++;
    return Promise.resolve();
  }
  if (cropWaitQueue.length >= MAX_CROP_QUEUE) {
    return Promise.reject(Object.assign(new Error('Image renderer busy; please retry'), {
      status: 503,
      headers: { 'Retry-After': '2' },
    }));
  }
  return new Promise(resolve => cropWaitQueue.push(resolve));
}
function releaseCropSlot() {
  const next = cropWaitQueue.shift();
  if (next) next();
  else activeCropJobs = Math.max(0, activeCropJobs - 1);
}
let evictionRunning = false;
let evictionPending = false;

function scheduleCropCacheEviction() {
  if (evictionRunning) {
    evictionPending = true;
    return;
  }
  evictionRunning = true;
  setImmediate(async () => {
    try {
      const capBytes = MAX_CROP_CACHE_MB * 1024 * 1024;
      const entries = await fs.promises.readdir(CROP_CACHE_DIR);
      const files = [];
      let total = 0;
      for (const name of entries) {
        if (!name.endsWith('.jpg') || name.startsWith('.')) continue;
        const fp = path.join(CROP_CACHE_DIR, name);
        try {
          const st = await fs.promises.stat(fp);
          if (!st.isFile()) continue;
          total += st.size;
          files.push({ fp, size: st.size, lastUsed: Math.max(st.atimeMs || 0, st.mtimeMs || 0) });
        } catch {}
      }
      if (total > capBytes) {
        files.sort((a, b) => a.lastUsed - b.lastUsed);
        const targetBytes = Math.floor(capBytes * 0.9);
        for (const f of files) {
          if (total <= targetBytes) break;
          try {
            await fs.promises.unlink(f.fp);
            total -= f.size;
          } catch {}
        }
      }
    } catch (err) {
      console.error('Crop cache eviction error:', err);
    } finally {
      evictionRunning = false;
      if (evictionPending) {
        evictionPending = false;
        scheduleCropCacheEviction();
      }
    }
  });
}

async function renderCropCached(mediaRow, x, y, w, h, size) {
  const absMedia = safeResolve(MEDIA_DIR, mediaRow.file_path);
  if (!absMedia || !fs.existsSync(absMedia)) {
    throw Object.assign(new Error('Source media file missing'), { status: 404 });
  }
  const keyStr = `${mediaRow.sha256 || mediaRow.id}:${x.toFixed(5)}:${y.toFixed(5)}:${w.toFixed(5)}:${h.toFixed(5)}:${size}`;
  const hash = crypto.createHash('sha256').update(keyStr).digest('hex').slice(0, 32);
  const cachePath = path.join(CROP_CACHE_DIR, `${hash}.jpg`);

  if (fs.existsSync(cachePath)) {
    const now = new Date();
    fs.promises.utimes(cachePath, now, now).catch(() => {});
    return cachePath;
  }

  let promise = inflightCrops.get(hash);
  if (!promise) {
    promise = (async () => {
      fs.mkdirSync(CROP_CACHE_DIR, { recursive: true });
      const tmpPath = path.join(CROP_CACHE_DIR, `.${hash}.${process.pid}.${Date.now()}.tmp.jpg`);
      // FFmpeg 9 auto-orients EXIF JPEGs by default; strip all output metadata cleanly.
      const vf = [
        `crop=w='max(1,round(iw*${w}))':h='max(1,round(ih*${h}))':x='min(iw-1,max(0,round(iw*${x})))':y='min(ih-1,max(0,round(ih*${y})))'`,
        `scale=${size}:${size}:force_original_aspect_ratio=increase:flags=lanczos`,
        `crop=${size}:${size}`,
      ].join(',');
      await acquireCropSlot();
      try {
        await execFileAsync('ffmpeg', [
          '-y', '-loglevel', 'error',
          '-threads', '1',
          '-filter_threads', '1',
          '-i', absMedia,
          '-vf', vf,
          '-map_metadata', '-1',
          '-frames:v', '1',
          '-q:v', '3',
          tmpPath,
        ], { timeout: 20000 });
        fs.renameSync(tmpPath, cachePath);
        scheduleCropCacheEviction();
        return cachePath;
      } catch (err) {
        try { fs.unlinkSync(tmpPath); } catch {}
        throw Object.assign(new Error('Failed to render crop'), { status: 500, cause: err });
      } finally {
        releaseCropSlot();
      }
    })();
    inflightCrops.set(hash, promise);
    promise.then(() => inflightCrops.delete(hash), () => inflightCrops.delete(hash));
  }
  return promise;
}

function detectSafeUploadType(buf, filename = '') {
  const extLower = path.extname(String(filename || '')).toLowerCase();
  const headText = buf.subarray(0, 512).toString('utf8').trimStart().toLowerCase();
  if (extLower === '.svg' || extLower === '.svgz' || headText.startsWith('<svg') || (headText.startsWith('<?xml') && headText.includes('<svg'))) {
    throw Object.assign(new Error('SVG uploads are not allowed'), { status: 400 });
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg', autoType: 'photo' };
  }
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
      buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) {
    return { ext: '.png', mime: 'image/png', autoType: 'photo' };
  }
  if (buf.length >= 6) {
    const sig6 = buf.subarray(0, 6).toString('ascii');
    if (sig6 === 'GIF87a' || sig6 === 'GIF89a') {
      return { ext: '.gif', mime: 'image/gif', autoType: 'photo' };
    }
  }
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: '.webp', mime: 'image/webp', autoType: 'photo' };
  }
  if (buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { ext: '.pdf', mime: 'application/pdf', autoType: 'document' };
  }
  throw Object.assign(new Error('Unsupported file format (allowed: JPEG, PNG, WebP, GIF, PDF)'), { status: 400 });
}

async function saveBase64Media({ file_base64, filename, title = '', caption = '', media_type = '', date_taken = '', place = '', source_url = '', is_public = undefined }) {
  const cleanSourceUrl = validateHttpUrl(source_url, 'source_url');
  const rawBase64 = String(file_base64).includes(',')
    ? String(file_base64).split(',').pop()
    : String(file_base64);
  const buf = Buffer.from(rawBase64, 'base64');
  if (!buf.length) throw Object.assign(new Error('Empty file'), { status: 400 });
  if (buf.length > MAX_UPLOAD_BODY_BYTES) {
    throw Object.assign(new Error('Uploaded file exceeds maximum allowed size'), { status: 413 });
  }

  const detected = detectSafeUploadType(buf, filename);
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  const existing = db.prepare('SELECT * FROM media WHERE sha256 = ? LIMIT 1').get(sha256);
  if (existing) return existing;

  const baseStem = path.basename(filename || 'file', path.extname(filename || ''))
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .slice(0, 40) || 'file';
  const relPath = `uploads/${sha256.slice(0, 12)}_${baseStem}${detected.ext}`;
  const absPath = path.join(MEDIA_DIR, relPath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, buf);

  const validMediaTypes = ['photo', 'document', 'audio', 'video', 'other'];
  const inferredType = validMediaTypes.includes(media_type) ? media_type : detected.autoType;
  let thumbRel = '';
  if (detected.mime.startsWith('image/')) {
    thumbRel = await generateThumb(absPath, `uploads/${sha256.slice(0, 12)}_${baseStem}.jpg`);
  }

  const isDocOrPdf = inferredType === 'document' || detected.mime === 'application/pdf';
  const normPublic = (is_public === undefined)
    ? (isDocOrPdf ? 0 : null)
    : normalizeTriStatePublic(is_public);
  const info = db.prepare(`
    INSERT INTO media (file_path, thumb_path, media_type, mime_type, title, caption, date_taken, place, source_url, sha256, file_size, is_public)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(relPath, thumbRel, inferredType, detected.mime, title || filename || '', caption || '', date_taken || '', place || '', cleanSourceUrl, sha256, buf.length, normPublic);

  return db.prepare('SELECT * FROM media WHERE id = ?').get(info.lastInsertRowid);
}

function normalizeTriStatePublic(val) {
  if (val === undefined || val === null || val === '' || val === 'auto') return null;
  if (val === 1 || val === '1' || val === true) return 1;
  if (val === 0 || val === '0' || val === false) return 0;
  throw Object.assign(new Error('Invalid is_public value (expected null/auto, 0, or 1)'), { status: 400 });
}

// ---------- SQL Query Helpers ----------

function getDbVersion() {
  const dv = db.prepare('PRAGMA data_version').get();
  const stats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM persons) AS persons,
      (SELECT COUNT(*) FROM families) AS families,
      (SELECT COUNT(*) FROM media) AS media,
      (SELECT COUNT(*) FROM evidence) AS evidence,
      (SELECT COUNT(*) FROM person_remarks) AS remarks,
      COALESCE((SELECT MAX(updated_at) FROM persons), '') AS max_p,
      COALESCE((SELECT MAX(updated_at) FROM families), '') AS max_f,
      COALESCE((SELECT MAX(updated_at) FROM evidence), '') AS max_e,
      COALESCE((SELECT MAX(updated_at) FROM person_remarks), '') AS max_pr,
      COALESCE((SELECT MAX(id) FROM person_remarks), 0) AS max_pr_id,
      (SELECT COUNT(*) FROM person_media) AS max_pm,
      (SELECT COUNT(*) FROM person_media WHERE crop_x IS NOT NULL) AS crop_cnt,
      (SELECT ROUND(COALESCE(SUM(COALESCE(crop_x,0)*10000 + COALESCE(crop_y,0)*1000 + COALESCE(crop_w,0)*100 + COALESCE(crop_h,0)*10), 0), 4) FROM person_media) AS crop_sig,
      (SELECT COUNT(*) FROM media WHERE date_taken != '') AS media_dates,
      (SELECT COALESCE(SUM(
        id * 31 + COALESCE(partner1_id, 0) * 7 + COALESCE(partner2_id, 0) * 13 +
        COALESCE(marriage_year, 0) * 3 + COALESCE(divorce_year, 0) * 5 +
        LENGTH(marriage_date) * 11 + LENGTH(marriage_place) * 17 +
        LENGTH(divorce_date) * 19 + LENGTH(notes) * 23 +
        CASE relation_type WHEN 'married' THEN 1 WHEN 'partner' THEN 2 WHEN 'divorced' THEN 3 ELSE 4 END
      ), 0) FROM families) AS fam_sig,
      (SELECT COUNT(*) FROM family_children) AS max_fc,
      (SELECT COALESCE(SUM(
        family_id * 131 + child_id * 17 + sort_order * 7 +
        CASE relationship
          WHEN 'biological' THEN 1
          WHEN 'adopted' THEN 2
          WHEN 'foster' THEN 3
          WHEN 'step' THEN 4
          WHEN 'unknown' THEN 5
          ELSE 6
        END
      ), 0) FROM family_children) AS fc_sig,
      COALESCE((SELECT MAX(id) FROM person_evidence), 0) AS max_pe,
      COALESCE((SELECT MAX(id) FROM events), 0) AS max_ev,
      (SELECT COALESCE(SUM(id * (COALESCE(is_public, 2) + 1)), 0) FROM media) AS media_pub_sig,
      (SELECT COALESCE(SUM(id * (COALESCE(is_public, 2) + 1)), 0) FROM evidence) AS ev_pub_sig,
      (SELECT COALESCE(SUM(id * (is_public + 1)), 0) FROM person_remarks) AS pr_pub_sig,
      COALESCE((SELECT GROUP_CONCAT(key || '=' || value, '|') FROM (SELECT key, value FROM settings ORDER BY key ASC)), '') AS settings_sig,
      COALESCE((SELECT revision FROM privacy_meta WHERE id = 1), 0) AS priv_rev
  `).get();
  const sig = `r${stats.priv_rev}:${dv.data_version}:${stats.persons}:${stats.families}:${stats.media}:${stats.evidence}:${stats.remarks}:${stats.max_p}:${stats.max_f}:${stats.max_e}:${stats.max_pr}:${stats.max_pr_id}:${stats.max_pm}:${stats.crop_cnt}:${stats.crop_sig}:${stats.media_dates}:${stats.fam_sig}:${stats.max_fc}:${stats.fc_sig}:${stats.max_pe}:${stats.max_ev}:${stats.media_pub_sig}:${stats.ev_pub_sig}:${stats.pr_pub_sig}:${stats.settings_sig}`;
  return {
    version: sig,
    revision: stats.priv_rev,
    stats: {
      persons: stats.persons,
      families: stats.families,
      media: stats.media,
      evidence: stats.evidence,
      remarks: stats.remarks,
    },
  };
}

function getPrivacySnap() {
  const ver = getDbVersion();
  return { ver, snap: privacyCache.get(ver.version) };
}

function getPublicVersionToken(ver, snap) {
  const raw = [
    snap.publicContentSig,
    getSetting('public_root_person_id', ''),
    getSetting('public_featured_roots', '[]'),
    getSetting('privacy_contact_text', ''),
  ].join('|');
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
}

function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

function getPublicFeaturedRootIds() {
  const raw = getSetting('public_featured_roots', '[]');
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const out = [];
    const seen = new Set();
    for (const v of arr) {
      const id = Number(v);
      if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    return out;
  } catch {
    return [];
  }
}

function getPublicFeaturedRoots(snap) {
  const ids = getPublicFeaturedRootIds().filter(id => snap.publicPersonIds.has(id));
  if (!ids.length) return [];
  const stmt = db.prepare(`
    SELECT id, given_name, surname, nickname, display_name, birth_year, death_year
    FROM persons WHERE id = ?
  `);
  const list = [];
  for (const id of ids) {
    const p = stmt.get(id);
    if (!p) continue;
    list.push({
      id: p.id,
      display_name: computeDisplayName(p),
      birth_year: p.birth_year ?? null,
      death_year: p.death_year ?? null,
    });
  }
  return list;
}

function getRootPersonId() {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'root_person_id'").get();
  if (row) {
    const id = Number(row.value);
    if (db.prepare('SELECT id FROM persons WHERE id = ?').get(id)) return id;
  }
  const first = db.prepare('SELECT id FROM persons ORDER BY id ASC LIMIT 1').get();
  return first ? first.id : null;
}

function getPublicRootPersonId(snap) {
  const raw = getSetting('public_root_person_id', '');
  if (raw) {
    const id = Number(raw);
    if (Number.isInteger(id) && snap.publicPersonIds.has(id)) return id;
  }
  const featured = getPublicFeaturedRootIds().filter(id => snap.publicPersonIds.has(id));
  if (featured.length) return featured[0];
  // Dynamically pick a well-connected deceased/public person (no hardcoded IDs or names)
  const candidates = db.prepare(`
    SELECT p.id,
      (SELECT COUNT(*) FROM families f WHERE f.partner1_id = p.id OR f.partner2_id = p.id) +
      (SELECT COUNT(*) FROM family_children fc WHERE fc.child_id = p.id) AS deg
    FROM persons p
    ORDER BY deg DESC, p.id ASC
  `).all();
  for (const c of candidates) {
    if (snap.publicPersonIds.has(c.id)) return c.id;
  }
  return null;
}

function pickPublicPrimaryMediaForPerson(personId, profileMediaId, snap) {
  const rows = db.prepare(`
    SELECT m.id, m.file_path, m.thumb_path, m.media_type, pm.is_primary, pm.sort_order,
           pm.crop_x, pm.crop_y, pm.crop_w, pm.crop_h
    FROM person_media pm
    JOIN media m ON m.id = pm.media_id
    WHERE pm.person_id = ?
    ORDER BY (CASE WHEN m.id = ? THEN 0 ELSE 1 END), pm.is_primary DESC,
             CASE m.media_type WHEN 'photo' THEN 0 ELSE 1 END, pm.sort_order ASC, m.id ASC
  `).all(personId, profileMediaId || -1);
  const pubRows = rows.filter(r => snap.publicMediaIds.has(r.id));
  if (!pubRows.length) return null;
  return pubRows.find(r => r.id === profileMediaId)
    || pubRows.find(r => r.is_primary && r.media_type === 'photo')
    || pubRows.find(r => r.media_type === 'photo')
    || null;
}

function getVisibleConnectionData(role = 'admin', snap = null) {
  const isPublic = role === 'public';
  const psnap = snap || (isPublic ? getPrivacySnap().snap : null);

  const rawPersons = db.prepare(`
    SELECT id, given_name, surname, nickname, display_name, sex, is_living, birth_year, death_year
    FROM persons
    ORDER BY id ASC
  `).all();

  const persons = [];
  const visiblePersonIds = new Set();
  for (const p of rawPersons) {
    if (isPublic && !psnap.publicPersonIds.has(p.id)) continue;
    visiblePersonIds.add(p.id);
    persons.push({
      id: p.id,
      display_name: computeDisplayName(p),
      sex: p.sex,
      is_living: isPublic ? false : !!p.is_living,
      birth_year: p.birth_year ?? null,
      death_year: p.death_year ?? null,
    });
  }

  const rawFamilies = db.prepare(`
    SELECT id, partner1_id, partner2_id, relation_type, marriage_year
    FROM families
    ORDER BY id ASC
  `).all();

  const rawChildren = db.prepare(`
    SELECT family_id, child_id, relationship
    FROM family_children
    ORDER BY family_id ASC, sort_order ASC, child_id ASC
  `).all();

  let families = rawFamilies;
  let children = rawChildren;

  if (isPublic) {
    const childrenByFam = new Map();
    for (const c of rawChildren) {
      let arr = childrenByFam.get(c.family_id);
      if (!arr) { arr = []; childrenByFam.set(c.family_id, arr); }
      arr.push(c);
    }
    families = [];
    children = [];
    for (const f of rawFamilies) {
      const red = redactFamilyForPublic(f, childrenByFam.get(f.id) || [], psnap);
      if (!red) continue;
      families.push({
        id: red.id,
        partner1_id: red.partner1_id,
        partner2_id: red.partner2_id,
        relation_type: red.relation_type,
        marriage_year: red.marriage_year,
      });
      for (const c of red.children) children.push(c);
    }
  }

  return { persons, families, children, visiblePersonIds };
}

function getTreeData(role = 'admin', snap = null) {
  const isPublic = role === 'public';
  const verObj = getDbVersion();
  const psnap = snap || (isPublic ? privacyCache.get(verObj.version) : null);

  // Precompute public counts per person in O(N) when in public mode
  let pubMediaCountByPerson = null;
  let pubEvCountByPerson = null;
  let pubRemCountByPerson = null;
  if (isPublic) {
    pubMediaCountByPerson = new Map();
    for (const pm of db.prepare('SELECT person_id, media_id FROM person_media').all()) {
      if (psnap.publicMediaIds.has(pm.media_id)) {
        pubMediaCountByPerson.set(pm.person_id, (pubMediaCountByPerson.get(pm.person_id) || 0) + 1);
      }
    }
    pubEvCountByPerson = new Map();
    for (const pe of db.prepare('SELECT person_id, evidence_id FROM person_evidence').all()) {
      if (psnap.publicEvidenceIds.has(pe.evidence_id)) {
        pubEvCountByPerson.set(pe.person_id, (pubEvCountByPerson.get(pe.person_id) || 0) + 1);
      }
    }
    pubRemCountByPerson = new Map();
    for (const pr of db.prepare('SELECT person_id, id FROM person_remarks WHERE is_public = 1').all()) {
      if (psnap.publicRemarkIds.has(pr.id)) {
        pubRemCountByPerson.set(pr.person_id, (pubRemCountByPerson.get(pr.person_id) || 0) + 1);
      }
    }
  }

  const rawPersons = db.prepare(`
    SELECT
      p.id, p.geni_id, p.given_name, p.surname, p.married_name, p.nickname, p.suffix,
      p.display_name, p.sex, p.is_living,
      p.birth_date, p.birth_year, p.birth_place,
      p.death_date, p.death_year, p.death_place,
      p.occupation, p.profile_media_id,
      COALESCE(pm_direct.id, pm_fallback.id) AS primary_media_id,
      COALESCE(pm_direct.file_path, pm_fallback.file_path) AS primary_file_path,
      CASE WHEN pm_direct.id IS NOT NULL THEN pm_direct.thumb_path ELSE pm_fallback.thumb_path END AS primary_thumb_path,
      pm_crop.crop_x AS crop_x,
      pm_crop.crop_y AS crop_y,
      pm_crop.crop_w AS crop_w,
      pm_crop.crop_h AS crop_h,
      (SELECT COUNT(*) FROM person_media pm WHERE pm.person_id = p.id) AS media_count,
      (SELECT COUNT(*) FROM person_evidence pe WHERE pe.person_id = p.id) AS evidence_count,
      (SELECT COUNT(*) FROM person_remarks pr WHERE pr.person_id = p.id) AS remarks_count
    FROM persons p
    LEFT JOIN media pm_direct ON pm_direct.id = p.profile_media_id
    LEFT JOIN media pm_fallback ON pm_fallback.id = (
      SELECT pm2.media_id
      FROM person_media pm2
      JOIN media m2 ON m2.id = pm2.media_id
      WHERE pm2.person_id = p.id AND m2.media_type = 'photo'
      ORDER BY pm2.is_primary DESC, pm2.sort_order ASC, pm2.media_id ASC
      LIMIT 1
    )
    LEFT JOIN person_media pm_crop ON pm_crop.person_id = p.id AND pm_crop.media_id = COALESCE(pm_direct.id, pm_fallback.id)
    ORDER BY p.id ASC
  `).all();

  const persons = [];
  for (const p of rawPersons) {
    if (isPublic && !psnap.publicPersonIds.has(p.id)) continue;

    let primId = p.primary_media_id || null;
    let primFile = p.primary_file_path;
    let primThumb = p.primary_thumb_path;
    let cx = p.crop_x ?? null;
    let cy = p.crop_y ?? null;
    let cw = p.crop_w ?? null;
    let ch = p.crop_h ?? null;

    if (isPublic && (!primId || !psnap.publicMediaIds.has(primId))) {
      const alt = pickPublicPrimaryMediaForPerson(p.id, p.profile_media_id, psnap);
      if (alt) {
        primId = alt.id;
        primFile = alt.file_path;
        primThumb = alt.thumb_path;
        cx = alt.crop_x ?? null;
        cy = alt.crop_y ?? null;
        cw = alt.crop_w ?? null;
        ch = alt.crop_h ?? null;
      } else {
        primId = null;
        primFile = null;
        primThumb = null;
        cx = cy = cw = ch = null;
      }
    }

    const urls = mediaUrls(primFile, primThumb);
    const cropUrl = buildCropUrl(primId, { crop_x: cx, crop_y: cy, crop_w: cw, crop_h: ch }, 256);
    const item = {
      id: p.id,
      given_name: p.given_name,
      surname: p.surname,
      married_name: p.married_name,
      nickname: p.nickname,
      suffix: p.suffix,
      display_name: computeDisplayName(p),
      sex: p.sex,
      is_living: isPublic ? false : !!p.is_living,
      birth_date: p.birth_date,
      birth_year: p.birth_year,
      birth_place: p.birth_place,
      death_date: p.death_date,
      death_year: p.death_year,
      death_place: p.death_place,
      occupation: p.occupation,
      primary_media_id: primId,
      crop_x: cx,
      crop_y: cy,
      crop_w: cw,
      crop_h: ch,
      thumb_url: cropUrl || urls.thumb_url,
      photo_url: urls.photo_url,
      media_count: isPublic ? (pubMediaCountByPerson.get(p.id) || 0) : p.media_count,
      evidence_count: isPublic ? (pubEvCountByPerson.get(p.id) || 0) : p.evidence_count,
      remarks_count: isPublic ? (pubRemCountByPerson.get(p.id) || 0) : p.remarks_count,
    };
    if (!isPublic) item.geni_id = p.geni_id;
    persons.push(item);
  }

  const rawFamilies = db.prepare(`
    SELECT id, geni_id, partner1_id, partner2_id, relation_type,
           marriage_date, marriage_year, marriage_place,
           divorce_date, divorce_year
    FROM families
    ORDER BY id ASC
  `).all();

  const rawChildren = db.prepare(`
    SELECT fc.family_id, fc.child_id, fc.relationship, fc.sort_order
    FROM family_children fc
    LEFT JOIN persons p ON p.id = fc.child_id
    ORDER BY fc.family_id ASC,
             CASE WHEN p.birth_year IS NULL THEN 1 ELSE 0 END ASC,
             p.birth_year ASC,
             fc.sort_order ASC,
             fc.child_id ASC
  `).all();

  let families = rawFamilies;
  let children = rawChildren;

  if (isPublic) {
    const childrenByFam = new Map();
    for (const c of rawChildren) {
      let arr = childrenByFam.get(c.family_id);
      if (!arr) { arr = []; childrenByFam.set(c.family_id, arr); }
      arr.push(c);
    }
    families = [];
    children = [];
    for (const f of rawFamilies) {
      const red = redactFamilyForPublic(f, childrenByFam.get(f.id) || [], psnap);
      if (!red) continue;
      families.push({
        id: red.id,
        partner1_id: red.partner1_id,
        partner2_id: red.partner2_id,
        relation_type: red.relation_type,
        marriage_date: red.marriage_date,
        marriage_year: red.marriage_year,
        marriage_place: red.marriage_place,
        divorce_date: red.divorce_date,
        divorce_year: red.divorce_year,
      });
      for (const c of red.children) children.push(c);
    }
  }

  const altNames = db.prepare('SELECT person_id, full_name FROM person_names').all();
  const altByPerson = new Map();
  for (const row of altNames) {
    if (isPublic && !psnap.publicPersonIds.has(row.person_id)) continue;
    let arr = altByPerson.get(row.person_id);
    if (!arr) { arr = []; altByPerson.set(row.person_id, arr); }
    arr.push(row.full_name);
  }
  for (const p of persons) {
    const alts = altByPerson.get(p.id);
    if (alts) p.alt_names = alts;
  }

  if (isPublic) {
    return {
      version: getPublicVersionToken(verObj, psnap),
      stats: {
        persons: persons.length,
        families: families.length,
        media: psnap.publicMediaIds.size,
        evidence: psnap.publicEvidenceIds.size,
        remarks: psnap.publicRemarkIds.size,
      },
      root_person_id: getPublicRootPersonId(psnap),
      featured_roots: getPublicFeaturedRoots(psnap),
      persons,
      families,
      children,
    };
  }

  return {
    version: verObj.version,
    stats: verObj.stats,
    root_person_id: getRootPersonId(),
    featured_roots: getPublicFeaturedRoots(privacyCache.get(verObj.version)),
    persons,
    families,
    children,
  };
}

function miniPerson(id, role = 'admin', snap = null) {
  if (!id) return null;
  const isPublic = role === 'public';
  if (isPublic && snap && !snap.publicPersonIds.has(id)) return null;
  const p = db.prepare(`
    SELECT p.id, p.given_name, p.surname, p.married_name, p.nickname, p.display_name,
           p.sex, p.is_living, p.birth_year, p.death_year, p.profile_media_id,
           COALESCE(m1.id, m2.id) AS primary_media_id,
           COALESCE(m1.file_path, m2.file_path) AS fp,
           CASE WHEN m1.id IS NOT NULL THEN m1.thumb_path ELSE m2.thumb_path END AS tp,
           pmc.crop_x, pmc.crop_y, pmc.crop_w, pmc.crop_h
    FROM persons p
    LEFT JOIN media m1 ON m1.id = p.profile_media_id
    LEFT JOIN media m2 ON m2.id = (
      SELECT pm2.media_id FROM person_media pm2 JOIN media mm ON mm.id = pm2.media_id
      WHERE pm2.person_id = p.id AND mm.media_type = 'photo'
      ORDER BY pm2.is_primary DESC, pm2.sort_order ASC, pm2.media_id ASC LIMIT 1
    )
    LEFT JOIN person_media pmc ON pmc.person_id = p.id AND pmc.media_id = COALESCE(m1.id, m2.id)
    WHERE p.id = ?
  `).get(id);
  if (!p) return null;

  let primId = p.primary_media_id;
  let fp = p.fp;
  let tp = p.tp;
  let cropObj = p;
  if (isPublic && snap && (!primId || !snap.publicMediaIds.has(primId))) {
    const alt = pickPublicPrimaryMediaForPerson(p.id, p.profile_media_id, snap);
    if (alt) {
      primId = alt.id;
      fp = alt.file_path;
      tp = alt.thumb_path;
      cropObj = alt;
    } else {
      primId = null;
      fp = null;
      tp = null;
      cropObj = null;
    }
  }

  const urls = mediaUrls(fp, tp);
  const cropUrl = buildCropUrl(primId, cropObj, 160);
  return {
    id: p.id,
    display_name: computeDisplayName(p),
    given_name: p.given_name,
    surname: p.surname,
    nickname: p.nickname,
    sex: p.sex,
    is_living: isPublic ? false : !!p.is_living,
    birth_year: p.birth_year,
    death_year: p.death_year,
    thumb_url: cropUrl || urls.thumb_url,
  };
}

function getMediaDetail(mediaId, role = 'admin', snap = null) {
  const isPublic = role === 'public';
  if (isPublic && snap && !snap.publicMediaIds.has(mediaId)) return null;
  const m = db.prepare('SELECT * FROM media WHERE id = ?').get(mediaId);
  if (!m) return null;
  const urls = mediaUrls(m.file_path, m.thumb_path);
  let tagged = db.prepare(`
    SELECT p.id,
           COALESCE(NULLIF(p.display_name,''), TRIM(p.given_name || ' ' || p.surname)) AS name,
           pm.role,
           CASE WHEN p.profile_media_id = pm.media_id THEN 1 ELSE pm.is_primary END AS is_primary,
           pm.caption AS link_caption,
           pm.crop_x, pm.crop_y, pm.crop_w, pm.crop_h
    FROM person_media pm
    JOIN persons p ON p.id = pm.person_id
    WHERE pm.media_id = ?
    ORDER BY is_primary DESC, p.id ASC
  `).all(mediaId);
  if (isPublic && snap) {
    tagged = tagged.filter(t => snap.publicPersonIds.has(t.id));
  }
  tagged = tagged.map(t => ({
    ...t,
    is_primary: !!t.is_primary,
    crop_url: buildCropUrl(mediaId, t, 256),
  }));

  let evCount;
  if (isPublic && snap) {
    evCount = db.prepare('SELECT id FROM evidence WHERE media_id = ?').all(mediaId)
      .filter(e => snap.publicEvidenceIds.has(e.id)).length;
  } else {
    evCount = db.prepare('SELECT COUNT(*) AS c FROM evidence WHERE media_id = ?').get(mediaId).c;
  }

  const out = {
    ...m,
    url: urls.photo_url,
    thumb_url: urls.thumb_url,
    tagged_persons: tagged,
    evidence_count: evCount,
  };
  if (isPublic) {
    out.source_url = sanitizePublicUrl(out.source_url);
    delete out.geni_media_id;
  }
  return out;
}

function getFamilyDetail(familyId, role = 'admin', snap = null) {
  const isPublic = role === 'public';
  const f = db.prepare('SELECT * FROM families WHERE id = ?').get(familyId);
  if (!f) return null;
  const childRows = db.prepare(`
    SELECT fc.child_id, fc.relationship, fc.sort_order
    FROM family_children fc
    LEFT JOIN persons p ON p.id = fc.child_id
    WHERE fc.family_id = ?
    ORDER BY CASE WHEN p.birth_year IS NULL THEN 1 ELSE 0 END, p.birth_year ASC, fc.sort_order ASC, fc.child_id ASC
  `).all(f.id);

  if (isPublic && snap) {
    const red = redactFamilyForPublic(f, childRows, snap);
    if (!red) return null;
    return {
      id: red.id,
      family_id: red.id,
      partner1_id: red.partner1_id,
      partner2_id: red.partner2_id,
      partner1: miniPerson(red.partner1_id, 'public', snap),
      partner2: miniPerson(red.partner2_id, 'public', snap),
      relation_type: red.relation_type,
      marriage_date: red.marriage_date,
      marriage_year: red.marriage_year,
      marriage_place: red.marriage_place,
      divorce_date: red.divorce_date,
      divorce_year: red.divorce_year,
      notes: '',
      children: red.children.map(c => {
        const mp = miniPerson(c.child_id, 'public', snap);
        return mp ? { ...mp, family_id: f.id, relationship: c.relationship, sort_order: c.sort_order } : null;
      }).filter(Boolean),
    };
  }

  return {
    id: f.id,
    family_id: f.id,
    geni_id: f.geni_id,
    partner1_id: f.partner1_id,
    partner2_id: f.partner2_id,
    partner1: miniPerson(f.partner1_id),
    partner2: miniPerson(f.partner2_id),
    relation_type: f.relation_type,
    marriage_date: f.marriage_date,
    marriage_year: f.marriage_year,
    marriage_place: f.marriage_place,
    divorce_date: f.divorce_date,
    divorce_year: f.divorce_year,
    notes: f.notes,
    updated_at: f.updated_at,
    children: childRows.map(c => ({
      ...miniPerson(c.child_id),
      family_id: f.id,
      relationship: c.relationship,
      sort_order: c.sort_order,
    })).filter(c => c.id),
  };
}

function cleanupEmptyFamilyIfBare(familyId) {
  const res = db.prepare(`
    DELETE FROM families
    WHERE id = ?
      AND geni_id IS NULL
      AND (partner1_id IS NULL OR partner2_id IS NULL)
      AND marriage_date = '' AND marriage_place = '' AND divorce_date = '' AND notes = ''
      AND NOT EXISTS (SELECT 1 FROM family_children fc WHERE fc.family_id = families.id)
      AND NOT EXISTS (SELECT 1 FROM events ev WHERE ev.family_id = families.id)
  `).run(familyId);
  return Number(res.changes || 0) > 0;
}

function getPersonDetail(id, role = 'admin', snap = null) {
  const isPublic = role === 'public';
  if (isPublic && snap && !snap.publicPersonIds.has(id)) return null;

  const person = db.prepare('SELECT * FROM persons WHERE id = ?').get(id);
  if (!person) return null;

  const alt_names = db.prepare('SELECT * FROM person_names WHERE person_id = ? ORDER BY id ASC').all(id);
  const rawEvents = db.prepare(`
    SELECT * FROM events
    WHERE person_id = ?
    ORDER BY CASE WHEN event_year IS NULL THEN 1 ELSE 0 END, event_year ASC, id ASC
  `).all(id);
  const events = isPublic
    ? rawEvents.map(ev => ({ ...ev, notes: '' }))
    : rawEvents;

  // Parent families
  const parentLinks = db.prepare(`
    SELECT fc.family_id, fc.relationship, fc.sort_order,
           f.partner1_id, f.partner2_id, f.relation_type,
           f.marriage_date, f.marriage_year, f.marriage_place,
           f.divorce_date, f.divorce_year, f.notes
    FROM family_children fc
    JOIN families f ON f.id = fc.family_id
    WHERE fc.child_id = ?
    ORDER BY CASE fc.relationship WHEN 'biological' THEN 0 ELSE 1 END, fc.family_id ASC
  `).all(id);

  const parents = [];
  for (const pl of parentLinks) {
    if (isPublic && snap) {
      const red = redactFamilyForPublic(
        { ...pl, id: pl.family_id },
        [{ child_id: id }],
        snap
      );
      if (!red || (red.partner1_id === null && red.partner2_id === null)) continue;
      parents.push({
        family_id: pl.family_id,
        relationship: pl.relationship,
        sort_order: pl.sort_order,
        relation_type: red.relation_type,
        marriage_date: red.marriage_date,
        marriage_year: red.marriage_year,
        marriage_place: red.marriage_place,
        divorce_date: red.divorce_date,
        divorce_year: red.divorce_year,
        notes: '',
        partner1: miniPerson(red.partner1_id, 'public', snap),
        partner2: miniPerson(red.partner2_id, 'public', snap),
      });
    } else {
      parents.push({
        family_id: pl.family_id,
        relationship: pl.relationship,
        sort_order: pl.sort_order,
        relation_type: pl.relation_type,
        marriage_date: pl.marriage_date,
        marriage_year: pl.marriage_year,
        marriage_place: pl.marriage_place,
        divorce_date: pl.divorce_date,
        divorce_year: pl.divorce_year,
        notes: pl.notes,
        partner1: miniPerson(pl.partner1_id),
        partner2: miniPerson(pl.partner2_id),
      });
    }
  }

  // Siblings (sharing either parent or same parent family)
  const parentIds = new Set();
  const parentFamIds = new Set();
  for (const pl of parentLinks) {
    parentFamIds.add(pl.family_id);
    if (pl.partner1_id && (!isPublic || !snap || snap.publicPersonIds.has(pl.partner1_id))) {
      parentIds.add(pl.partner1_id);
    }
    if (pl.partner2_id && (!isPublic || !snap || snap.publicPersonIds.has(pl.partner2_id))) {
      parentIds.add(pl.partner2_id);
    }
  }
  const siblingMap = new Map();
  if (parentIds.size > 0 || parentFamIds.size > 0) {
    const famConds = [];
    const params = [];
    if (parentFamIds.size > 0) {
      famConds.push(`f.id IN (${[...parentFamIds].map(() => '?').join(',')})`);
      params.push(...parentFamIds);
    }
    if (parentIds.size > 0) {
      const ph = [...parentIds].map(() => '?').join(',');
      famConds.push(`f.partner1_id IN (${ph}) OR f.partner2_id IN (${ph})`);
      params.push(...parentIds, ...parentIds);
    }
    const sibRows = db.prepare(`
      SELECT fc.child_id, fc.family_id, fc.relationship
      FROM family_children fc
      JOIN families f ON f.id = fc.family_id
      LEFT JOIN persons p ON p.id = fc.child_id
      WHERE (${famConds.join(' OR ')}) AND fc.child_id != ?
      ORDER BY CASE WHEN p.birth_year IS NULL THEN 1 ELSE 0 END, p.birth_year ASC, fc.sort_order ASC
    `).all(...params, id);

    for (const r of sibRows) {
      if (isPublic && snap && !snap.publicPersonIds.has(r.child_id)) continue;
      if (!siblingMap.has(r.child_id)) {
        const mp = miniPerson(r.child_id, role, snap);
        if (mp) {
          siblingMap.set(r.child_id, {
            ...mp,
            is_half: !parentFamIds.has(r.family_id),
            relationship: r.relationship,
          });
        }
      }
    }
  }

  // Spouse families & children
  const famRows = db.prepare(`
    SELECT * FROM families
    WHERE partner1_id = ? OR partner2_id = ?
    ORDER BY CASE WHEN marriage_year IS NULL THEN 1 ELSE 0 END, marriage_year ASC, id ASC
  `).all(id, id);

  const spouses = [];
  for (const f of famRows) {
    const childRows = db.prepare(`
      SELECT fc.child_id, fc.relationship, fc.sort_order
      FROM family_children fc
      LEFT JOIN persons p ON p.id = fc.child_id
      WHERE fc.family_id = ?
      ORDER BY CASE WHEN p.birth_year IS NULL THEN 1 ELSE 0 END, p.birth_year ASC, fc.sort_order ASC, fc.child_id ASC
    `).all(f.id);

    if (isPublic && snap) {
      const red = redactFamilyForPublic(f, childRows, snap);
      if (!red) continue;
      const otherId = red.partner1_id === id ? red.partner2_id : red.partner1_id;
      spouses.push({
        family_id: f.id,
        partner1_id: red.partner1_id,
        partner2_id: red.partner2_id,
        partner1: miniPerson(red.partner1_id, 'public', snap),
        partner2: miniPerson(red.partner2_id, 'public', snap),
        relation_type: red.relation_type,
        marriage_date: red.marriage_date,
        marriage_year: red.marriage_year,
        marriage_place: red.marriage_place,
        divorce_date: red.divorce_date,
        divorce_year: red.divorce_year,
        notes: '',
        partner: miniPerson(otherId, 'public', snap),
        children: red.children.map(c => {
          const mp = miniPerson(c.child_id, 'public', snap);
          return mp ? { ...mp, family_id: f.id, relationship: c.relationship, sort_order: c.sort_order } : null;
        }).filter(Boolean),
      });
    } else {
      const otherId = f.partner1_id === id ? f.partner2_id : f.partner1_id;
      spouses.push({
        family_id: f.id,
        partner1_id: f.partner1_id,
        partner2_id: f.partner2_id,
        partner1: miniPerson(f.partner1_id),
        partner2: miniPerson(f.partner2_id),
        relation_type: f.relation_type,
        marriage_date: f.marriage_date,
        marriage_year: f.marriage_year,
        marriage_place: f.marriage_place,
        divorce_date: f.divorce_date,
        divorce_year: f.divorce_year,
        notes: f.notes,
        partner: miniPerson(otherId),
        children: childRows.map(c => ({
          ...miniPerson(c.child_id),
          family_id: f.id,
          relationship: c.relationship,
          sort_order: c.sort_order,
        })).filter(c => c.id),
      });
    }
  }

  // Media
  const mediaRows = db.prepare(`
    SELECT m.*, pm.is_primary, pm.role, pm.caption AS link_caption, pm.sort_order,
           pm.crop_x, pm.crop_y, pm.crop_w, pm.crop_h
    FROM person_media pm
    JOIN media m ON m.id = pm.media_id
    WHERE pm.person_id = ?
    ORDER BY (CASE WHEN m.id = ? THEN 0 ELSE 1 END), pm.is_primary DESC,
             CASE m.media_type WHEN 'photo' THEN 0 ELSE 1 END, pm.sort_order ASC, m.id ASC
  `).all(id, person.profile_media_id || -1);

  const media = [];
  for (const m of mediaRows) {
    if (isPublic && snap && !snap.publicMediaIds.has(m.id)) continue;
    const urls = mediaUrls(m.file_path, m.thumb_path);
    const cropUrl = buildCropUrl(m.id, m, 256);
    let tagged = db.prepare(`
      SELECT p.id, COALESCE(NULLIF(p.display_name,''), TRIM(p.given_name || ' ' || p.surname)) AS name,
             pm.role,
             CASE WHEN p.profile_media_id = pm.media_id THEN 1 ELSE pm.is_primary END AS is_primary,
             pm.crop_x, pm.crop_y, pm.crop_w, pm.crop_h
      FROM person_media pm JOIN persons p ON p.id = pm.person_id
      WHERE pm.media_id = ?
      ORDER BY is_primary DESC, p.id ASC
    `).all(m.id);
    if (isPublic && snap) {
      tagged = tagged.filter(t => snap.publicPersonIds.has(t.id));
    }
    tagged = tagged.map(t => ({
      ...t,
      is_primary: !!t.is_primary,
      crop_url: buildCropUrl(m.id, t, 256),
    }));
    const evCount = (isPublic && snap)
      ? db.prepare('SELECT id FROM evidence WHERE media_id = ?').all(m.id).filter(e => snap.publicEvidenceIds.has(e.id)).length
      : db.prepare('SELECT COUNT(*) AS c FROM evidence WHERE media_id = ?').get(m.id).c;
    const isPrim = person.profile_media_id ? (m.id === person.profile_media_id) : !!m.is_primary;
    const item = {
      ...m,
      is_primary: isPrim,
      url: urls.photo_url,
      thumb_url: urls.thumb_url,
      crop_url: cropUrl,
      tagged_persons: tagged,
      evidence_count: evCount,
    };
    if (isPublic) {
      item.source_url = sanitizePublicUrl(item.source_url);
      delete item.geni_media_id;
    }
    media.push(item);
  }

  // Evidence
  const evidenceRows = db.prepare(`
    SELECT pe.id AS link_id, pe.event_id, pe.claim, pe.notes AS link_notes,
           e.id, e.title, e.evidence_type, e.repository, e.citation, e.url,
           e.media_id, e.event_date, e.transcription, e.notes, e.confidence, e.is_public,
           m.file_path AS media_file_path, m.thumb_path AS media_thumb_path,
           m.mime_type AS media_mime_type, m.title AS media_title
    FROM person_evidence pe
    JOIN evidence e ON e.id = pe.evidence_id
    LEFT JOIN media m ON m.id = e.media_id
    WHERE pe.person_id = ?
    ORDER BY CASE e.confidence WHEN 'high' THEN 0 WHEN 'medium' THEN 1 WHEN 'low' THEN 2 ELSE 3 END, e.id ASC
  `).all(id);

  const evidence = [];
  for (const r of evidenceRows) {
    if (isPublic && snap && !snap.publicEvidenceIds.has(r.id)) continue;
    const mediaVisible = !r.media_id || !isPublic || !snap || snap.publicMediaIds.has(r.media_id);
    const urls = mediaVisible ? mediaUrls(r.media_file_path, r.media_thumb_path) : { photo_url: null, thumb_url: null };
    evidence.push({
      ...r,
      title: isPublic ? stripGeniFromPublicText(r.title) : r.title,
      repository: isPublic ? sanitizePublicRepository(r.repository) : r.repository,
      url: isPublic ? sanitizePublicUrl(r.url) : r.url,
      citation: isPublic ? stripGeniFromPublicText(r.citation) : r.citation,
      transcription: isPublic ? stripGeniFromPublicText(r.transcription) : r.transcription,
      notes: isPublic ? stripGeniFromPublicText(r.notes) : r.notes,
      link_notes: isPublic ? stripGeniFromPublicText(r.link_notes) : r.link_notes,
      media_id: mediaVisible ? r.media_id : null,
      media_file_path: mediaVisible ? r.media_file_path : null,
      media_thumb_path: mediaVisible ? r.media_thumb_path : null,
      media_mime_type: mediaVisible ? r.media_mime_type : null,
      media_title: mediaVisible ? r.media_title : null,
      media_url: urls.photo_url,
      media_thumb_url: urls.thumb_url,
    });
  }

  // Remarks & Stories
  const rawRemarks = db.prepare(`
    SELECT r.id, r.person_id, r.title, r.body, r.category,
           r.source_label, r.source_url, r.evidence_id, r.sort_order, r.is_public,
           r.created_at, r.updated_at,
           e.title AS evidence_title,
           e.url AS evidence_url,
           e.repository AS evidence_repository
    FROM person_remarks r
    LEFT JOIN evidence e ON e.id = r.evidence_id
    WHERE r.person_id = ?
    ORDER BY r.sort_order ASC, r.id ASC
  `).all(id);

  const remarks = [];
  for (const r of rawRemarks) {
    if (isPublic && !r.is_public) continue;
    const evVisible = !r.evidence_id || !isPublic || !snap || snap.publicEvidenceIds.has(r.evidence_id);
    remarks.push({
      ...r,
      source_url: isPublic ? sanitizePublicUrl(r.source_url) : r.source_url,
      is_public: !!r.is_public,
      evidence_id: evVisible ? r.evidence_id : null,
      evidence_title: evVisible ? (isPublic ? stripGeniFromPublicText(r.evidence_title) : r.evidence_title) : null,
      evidence_url: evVisible ? (isPublic ? sanitizePublicUrl(r.evidence_url) : r.evidence_url) : null,
      evidence_repository: evVisible ? (isPublic ? sanitizePublicRepository(r.evidence_repository) : r.evidence_repository) : null,
    });
  }

  const primaryMedia = media.find(m => m.id === person.profile_media_id)
    || media.find(m => m.is_primary && m.media_type === 'photo')
    || media.find(m => m.media_type === 'photo')
    || null;

  const personOut = {
    ...person,
    is_living: isPublic ? false : !!person.is_living,
    computed_display_name: computeDisplayName(person),
    profile_media_id: primaryMedia ? primaryMedia.id : null,
    primary_media_id: primaryMedia ? primaryMedia.id : null,
    crop_x: primaryMedia ? (primaryMedia.crop_x ?? null) : null,
    crop_y: primaryMedia ? (primaryMedia.crop_y ?? null) : null,
    crop_w: primaryMedia ? (primaryMedia.crop_w ?? null) : null,
    crop_h: primaryMedia ? (primaryMedia.crop_h ?? null) : null,
    photo_url: primaryMedia ? primaryMedia.url : null,
    thumb_url: primaryMedia ? (primaryMedia.crop_url || primaryMedia.thumb_url) : null,
  };

  if (isPublic) {
    personOut.email = '';
    personOut.notes = '';
    personOut.geni_url = '';
    personOut.geni_id = null;
    delete personOut.gedcom_id;
  }

  return {
    person: personOut,
    alt_names,
    events,
    parents,
    siblings: [...siblingMap.values()],
    spouses,
    media,
    evidence,
    remarks,
  };
}

const VALID_REMARK_CATEGORIES = ['story', 'remark', 'bio', 'source_note'];

function validateHttpUrl(raw, fieldName = 'source_url') {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  let parsed;
  try {
    parsed = new URL(str);
  } catch {
    throw Object.assign(new Error(`${fieldName} must be a valid http:// or https:// URL`), { status: 400 });
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw Object.assign(new Error(`${fieldName} must start with http:// or https://`), { status: 400 });
  }
  return str;
}

function requireHttpsForAuth(req, res) {
  const transportSecure = isTransportSecure(req, PROXY_OPTS);
  const reqHost = extractRequestHostname(req, TRUST_PROXY);
  if (!transportSecure && (process.env.COOKIE_SECURE === 'true' || !isLoopbackHost(reqHost))) {
    sendError(res, 403, 'HTTPS is required for authentication');
    return false;
  }
  return true;
}

function getRemarkById(id) {
  const row = db.prepare(`
    SELECT r.id, r.person_id, r.title, r.body, r.category,
           r.source_label, r.source_url, r.evidence_id, r.sort_order, r.is_public,
           r.created_at, r.updated_at,
           e.title AS evidence_title,
           e.url AS evidence_url,
           e.repository AS evidence_repository
    FROM person_remarks r
    LEFT JOIN evidence e ON e.id = r.evidence_id
    WHERE r.id = ?
  `).get(id);
  return row ? { ...row, is_public: !!row.is_public } : null;
}

// ---------- HTTP Router ----------

const server = http.createServer(async (req, res) => {
  try {
    // Always apply security headers FIRST so even malformed Host/URL errors carry them
    applySecurityHeaders(req, res, { isMedia: false });

    let urlObj;
    try {
      const rawHost = req.headers.host;
      if (rawHost !== undefined) {
        if (typeof rawHost !== 'string' || !rawHost.trim() || /[\s/\\@?#]/.test(rawHost)) {
          return sendError(res, 400, 'Malformed Host header');
        }
      }
      urlObj = new URL(req.url || '/', `http://${rawHost || 'localhost'}`);
    } catch {
      return sendError(res, 400, 'Malformed request URL or Host header');
    }

    const pathname = urlObj.pathname;
    const method = (req.method || 'GET').toUpperCase();
    const isMediaPath = pathname.startsWith('/media/') || pathname.startsWith('/thumbs/');

    if (isMediaPath) {
      applySecurityHeaders(req, res, { isMedia: true });
    }

    const clientIp = getClientIp(req, PROXY_OPTS);
    const clientIpBucket = normalizeIpBucket(clientIp);
    const secureReq = isSecureRequest(req, PROXY_OPTS);
    const reqAuth = auth.resolveRequestAuth(req, PROXY_OPTS);
    const role = reqAuth.role; // 'public' | 'reader' | 'admin'
    const mediaCacheControl = role === 'public' ? 'private, max-age=300' : 'private, no-store';

    // ---------- Public Auth-Independent API Discovery ----------
    if ((pathname === '/api' || pathname === '/api/') && (method === 'GET' || method === 'HEAD')) {
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicApiThrottle, clientIpBucket, req, res))) return;
      }
      const wantsHtml = prefersHtmlAccept(req.headers.accept);
      const buf = wantsHtml ? API_DIR_HTML_BUF : API_DIR_JSON_BUF;
      res.writeHead(200, {
        'Content-Type': wantsHtml ? 'text/html; charset=utf-8' : 'application/json; charset=utf-8',
        'Content-Length': buf.length,
        'Cache-Control': 'public, max-age=300',
        'Vary': 'Accept',
        'Link': DISCOVERY_LINK_HEADER,
      });
      res.end(method === 'HEAD' ? undefined : buf);
      return;
    }

    // Reject explicitly supplied invalid/revoked Bearer tokens on API/media routes
    if (reqAuth.invalidBearer && (pathname.startsWith('/api/') || isMediaPath)) {
      return sendError(res, 401, 'Invalid or expired API token');
    }

    // ---------- Public Health & Crawler/LLM Discovery ----------
    if (pathname === '/api/health' && (method === 'GET' || method === 'HEAD')) {
      const body = JSON.stringify({ ok: true });
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'no-store',
      });
      res.end(method === 'HEAD' ? undefined : body);
      return;
    }

    if (pathname === '/robots.txt' && (method === 'GET' || method === 'HEAD')) {
      const buf = Buffer.from(ROBOTS_TXT, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Length': buf.length,
        'Cache-Control': 'public, max-age=3600',
      });
      res.end(method === 'HEAD' ? undefined : buf);
      return;
    }

    if (pathname === '/llms.txt' && (method === 'GET' || method === 'HEAD')) {
      const privacyContact = getSetting('privacy_contact_text', '');
      const buf = Buffer.from(buildLlmsTxt({ privacyContact }), 'utf8');
      res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Length': buf.length,
        'Cache-Control': 'public, max-age=300',
      });
      res.end(method === 'HEAD' ? undefined : buf);
      return;
    }

    // ---------- Auth Endpoints (allowed even when must_change_password is active) ----------
    if (pathname === '/api/auth/me' && method === 'GET') {
      const headers = {};
      if (reqAuth.staleCookie) {
        headers['Set-Cookie'] = buildClearSessionCookies(secureReq);
      }
      return sendJson(res, 200, {
        role,
        user: reqAuth.user,
        csrfToken: reqAuth.authMethod === 'cookie' ? reqAuth.csrfToken : null,
        privacyContact: getSetting('privacy_contact_text', ''),
      }, headers);
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      if (!requireHttpsForAuth(req, res)) return;
      const ct = String(req.headers['content-type'] || '').toLowerCase();
      if (!ct.includes('application/json')) {
        return sendError(res, 415, 'Content-Type must be application/json');
      }
      if (!validateOrigin(req, TRUST_PROXY)) {
        return sendError(res, 403, 'Invalid request origin');
      }
      const grl = globalLoginLimiter.check('global');
      if (!grl.allowed) {
        return sendError(res, 429, 'Too many login attempts. Please try again later.', {
          headers: { 'Retry-After': String(grl.retryAfterSec) },
        });
      }
      const rl = loginLimiter.check(clientIpBucket);
      if (!rl.allowed) {
        return sendError(res, 429, 'Too many login attempts. Please try again later.', {
          headers: { 'Retry-After': String(rl.retryAfterSec) },
        });
      }
      const body = await readJsonBody(req, 64 * 1024);
      const result = await auth.loginWithPassword({
        username: body.username,
        password: body.password,
        ip: clientIp,
        ipBucket: clientIpBucket,
        userAgent: req.headers['user-agent'] || '',
      });
      if (!result.ok) {
        return sendError(res, 401, 'Invalid username or password');
      }
      return sendJson(res, 200, {
        user: result.user,
        csrfToken: result.csrfToken,
      }, {
        'Set-Cookie': buildSessionCookie(result.rawToken, secureReq),
      });
    }

    // ---------- Central CSRF & Role Enforcement for ALL Mutating & Admin Routes ----------
    const isMutating = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';

    if (isMutating && pathname.startsWith('/api/')) {
      if (role === 'public') {
        return sendError(res, 401, 'Authentication required');
      }
      if (reqAuth.authMethod === 'cookie') {
        if (!validateOrigin(req, TRUST_PROXY)) {
          return sendError(res, 403, 'Invalid request origin');
        }
        const sentCsrf = String(req.headers['x-csrf-token'] || '');
        if (!sentCsrf || !reqAuth.csrfToken || !timingSafeEqualStr(sentCsrf, reqAuth.csrfToken)) {
          return sendError(res, 403, 'Invalid or missing CSRF token');
        }
      }
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      auth.logoutSession(reqAuth.sessionId, reqAuth.user, clientIp);
      return sendJson(res, 200, { ok: true }, {
        'Set-Cookie': buildClearSessionCookies(secureReq),
      });
    }

    if (pathname === '/api/auth/change-password' && method === 'POST') {
      if (!requireHttpsForAuth(req, res)) return;
      const body = await readJsonBody(req, 64 * 1024);
      const changed = await auth.changePassword({
        userId: reqAuth.user.id,
        currentPassword: body.currentPassword,
        newPassword: body.newPassword,
        revokeTokens: Boolean(body.revoke_tokens),
        currentSessionId: reqAuth.sessionId,
        ip: clientIp,
        userAgent: req.headers['user-agent'] || '',
      });
      const headers = {};
      if (changed.rawToken) {
        headers['Set-Cookie'] = buildSessionCookie(changed.rawToken, secureReq);
      }
      return sendJson(res, 200, {
        ok: true,
        user: changed.user,
        csrfToken: changed.csrfToken,
        tokens_revoked: changed.tokens_revoked,
      }, headers);
    }

    // M7: Strictly block ALL other API, media, and thumb endpoints (reads AND writes) while must_change_password is active
    if (reqAuth.user?.must_change_password && (pathname.startsWith('/api/') || isMediaPath)) {
      return sendError(res, 403, 'password_change_required', { code: 'MUST_CHANGE_PASSWORD' });
    }

    // ---------- Media & Thumbs (STRICT server-side AVG authorization + M3 rate limit) ----------
    if ((method === 'GET' || method === 'HEAD') && pathname.startsWith('/media/')) {
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicMediaThrottle, clientIpBucket, req, res))) return;
      }
      const rawRel = pathname.slice('/media/'.length);
      const normRel = canonicalRelFromUrl(rawRel);
      const target = normRel ? safeResolve(MEDIA_DIR, normRel) : null;
      if (!normRel || !target) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store', 'Vary': 'Cookie, Authorization' });
        res.end('Not found');
        return;
      }
      if (role === 'public') {
        const { snap } = getPrivacySnap();
        if (!snap.publicFilePathSet.has(normRel)) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store', 'Vary': 'Cookie, Authorization' });
          res.end('Not found');
          return;
        }
      }
      return await serveFile(req, res, target, mediaCacheControl, { Vary: 'Cookie, Authorization' });
    }

    if ((method === 'GET' || method === 'HEAD') && pathname.startsWith('/thumbs/')) {
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicMediaThrottle, clientIpBucket, req, res))) return;
      }
      const rawRel = pathname.slice('/thumbs/'.length);
      const normRel = canonicalRelFromUrl(rawRel);
      if (!normRel) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store', 'Vary': 'Cookie, Authorization' });
        res.end('Not found');
        return;
      }
      if (role === 'public') {
        const { snap } = getPrivacySnap();
        if (!snap.publicThumbPathSet.has(normRel)) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store', 'Vary': 'Cookie, Authorization' });
          res.end('Not found');
          return;
        }
      }
      const target = safeResolve(THUMBS_DIR, normRel);
      if (target && fs.existsSync(target) && fs.statSync(target).isFile()) {
        return await serveFile(req, res, target, mediaCacheControl, { Vary: 'Cookie, Authorization' });
      }
      const fallback = safeResolve(MEDIA_DIR, normRel);
      if (!fallback) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store', 'Vary': 'Cookie, Authorization' });
        res.end('Not found');
        return;
      }
      return await serveFile(req, res, fallback, mediaCacheControl, { Vary: 'Cookie, Authorization' });
    }

    // Admin routes require role === 'admin' (401 for public, 403 for reader)
    if (pathname.startsWith('/api/admin/')) {
      if (role === 'public') return sendError(res, 401, 'Authentication required');
      if (role !== 'admin') return sendError(res, 403, 'Admin access required');

      if (pathname === '/api/admin/users' && method === 'GET') {
        return sendJson(res, 200, { users: auth.listUsers() });
      }
      if (pathname === '/api/admin/users' && method === 'POST') {
        const b = await readJsonBody(req);
        const created = await auth.createUser({
          username: b.username,
          displayName: b.display_name,
          role: b.role,
          password: b.password,
          mustChangePassword: Boolean(b.must_change_password),
          actor: reqAuth.user,
          ip: clientIp,
        });
        return sendJson(res, 201, { user: created });
      }
      let am = pathname.match(/^\/api\/admin\/users\/(\d+)$/);
      if (am && method === 'PATCH') {
        const targetId = Number(am[1]);
        const b = await readJsonBody(req);
        const updated = await auth.updateUser({
          id: targetId,
          displayName: 'display_name' in b ? b.display_name : undefined,
          role: 'role' in b ? b.role : undefined,
          isActive: 'is_active' in b ? Boolean(b.is_active) : undefined,
          resetPassword: 'reset_password' in b ? b.reset_password : undefined,
          mustChangePassword: 'must_change_password' in b ? Boolean(b.must_change_password) : undefined,
          unlock: Boolean(b.unlock),
          actor: reqAuth.user,
          ip: clientIp,
        });
        return sendJson(res, 200, { user: updated });
      }
      if (am && method === 'DELETE') {
        const targetId = Number(am[1]);
        const resDel = auth.deleteUser({ id: targetId, actor: reqAuth.user, ip: clientIp });
        return sendJson(res, 200, { ok: true, ...resDel });
      }
      am = pathname.match(/^\/api\/admin\/users\/(\d+)\/revoke-sessions$/);
      if (am && method === 'POST') {
        const targetId = Number(am[1]);
        const resRev = auth.revokeUserSessions({ id: targetId, actor: reqAuth.user, ip: clientIp });
        return sendJson(res, 200, { ok: true, ...resRev });
      }

      if (pathname === '/api/admin/tokens' && method === 'GET') {
        return sendJson(res, 200, { tokens: auth.listTokens() });
      }
      if (pathname === '/api/admin/tokens' && method === 'POST') {
        const b = await readJsonBody(req);
        const uid = b.user_id ? Number(b.user_id) : reqAuth.user.id;
        const expiresInDays = ('expires_in_days' in b) ? b.expires_in_days : DEFAULT_TOKEN_EXPIRY_DAYS;
        const created = auth.createToken({
          userId: uid,
          label: b.label,
          expiresInDays,
          actor: reqAuth.user,
          ip: clientIp,
        });
        return sendJson(res, 201, created);
      }
      am = pathname.match(/^\/api\/admin\/tokens\/(\d+)$/);
      if (am && method === 'DELETE') {
        const resRev = auth.revokeToken({ id: Number(am[1]), actor: reqAuth.user, ip: clientIp });
        return sendJson(res, 200, { ok: true, ...resRev });
      }

      if (pathname === '/api/admin/settings' && method === 'GET') {
        const { snap } = getPrivacySnap();
        return sendJson(res, 200, {
          root_person_id: getRootPersonId(),
          public_root_person_id: getPublicRootPersonId(snap),
          public_featured_roots: getPublicFeaturedRootIds(),
          public_featured_roots_resolved: getPublicFeaturedRoots(snap),
          privacy_contact_text: getSetting('privacy_contact_text', ''),
          privacy_summary: snap.summary,
        });
      }
      if (pathname === '/api/admin/settings' && method === 'PUT') {
        const b = await readJsonBody(req);
        const { snap } = getPrivacySnap();
        const updates = [];
        if ('public_root_person_id' in b) {
          if (b.public_root_person_id === null || b.public_root_person_id === '') {
            updates.push(['public_root_person_id', '']);
          } else {
            const pid = Number(b.public_root_person_id);
            if (!Number.isInteger(pid) || !snap.publicPersonIds.has(pid)) {
              return sendError(res, 400, 'public_root_person_id must be a public (deceased) person ID');
            }
            updates.push(['public_root_person_id', String(pid)]);
          }
        }
        if ('public_featured_roots' in b) {
          if (!Array.isArray(b.public_featured_roots)) {
            return sendError(res, 400, 'public_featured_roots must be an array of person IDs');
          }
          const cleanIds = [];
          const seen = new Set();
          for (const v of b.public_featured_roots) {
            const pid = Number(v);
            if (!Number.isInteger(pid) || pid <= 0) {
              return sendError(res, 400, 'public_featured_roots contains an invalid person ID');
            }
            if (!db.prepare('SELECT id FROM persons WHERE id = ?').get(pid)) {
              return sendError(res, 400, `Person #${pid} not found`);
            }
            if (!seen.has(pid)) {
              seen.add(pid);
              cleanIds.push(pid);
            }
          }
          if (cleanIds.length > 20) {
            return sendError(res, 400, 'Maximum 20 featured roots allowed');
          }
          updates.push(['public_featured_roots', JSON.stringify(cleanIds)]);
        }
        if ('privacy_contact_text' in b) {
          const text = String(b.privacy_contact_text ?? '').trim();
          if (text.length > 1000) {
            return sendError(res, 400, 'privacy_contact_text must be at most 1000 characters');
          }
          updates.push(['privacy_contact_text', text]);
        }

        if (updates.length) {
          db.exec('BEGIN IMMEDIATE');
          try {
            const upsert = db.prepare('INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
            for (const [k, v] of updates) upsert.run(k, v);
            db.exec('COMMIT');
          } catch (err) {
            try { db.exec('ROLLBACK'); } catch {}
            throw err;
          }
          invalidateCaches();
          auth.audit({
            actorUserId: reqAuth.user.id,
            actorUsername: reqAuth.user.username,
            action: 'settings_updated',
            target: updates.map(u => u[0]).join(','),
            ip: clientIp,
          });
        }
        const { snap: nextSnap } = getPrivacySnap();
        return sendJson(res, 200, {
          ok: true,
          root_person_id: getRootPersonId(),
          public_root_person_id: getPublicRootPersonId(nextSnap),
          public_featured_roots: getPublicFeaturedRootIds(),
          public_featured_roots_resolved: getPublicFeaturedRoots(nextSnap),
          privacy_contact_text: getSetting('privacy_contact_text', ''),
          privacy_summary: nextSnap.summary,
        });
      }

      if (pathname === '/api/admin/audit' && method === 'GET') {
        const lim = Number(urlObj.searchParams.get('limit') || 100);
        return sendJson(res, 200, { entries: auth.listAuditLog(lim) });
      }

      return sendError(res, 404, 'Not found');
    }

    // All non-auth genealogy write endpoints require role === 'admin'
    if (isMutating && pathname.startsWith('/api/')) {
      if (role !== 'admin') {
        return sendError(res, 403, 'Admin access required');
      }
    }

    // ---------- Read API Endpoints ----------
    if (pathname === '/api/openapi.json' && (method === 'GET' || method === 'HEAD')) {
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicApiThrottle, clientIpBucket, req, res))) return;
      }
      const proto = isTransportSecure(req, PROXY_OPTS) ? 'https' : 'http';
      const trustedPeer = TRUST_PROXY && isTrustedProxyPeer(req.socket?.remoteAddress);
      const rawHost = String((trustedPeer && req.headers['x-forwarded-host']) || req.headers.host || '').split(',')[0].trim();
      const safeHost = /^[a-zA-Z0-9._:\-\[\]]+$/.test(rawHost) ? rawHost : '';
      const baseUrl = safeHost ? `${proto}://${safeHost}` : '';
      const buf = Buffer.from(JSON.stringify(buildOpenApiSpec({ baseUrl }), null, 2), 'utf8');
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': buf.length,
        'Cache-Control': 'public, max-age=300',
      });
      res.end(method === 'HEAD' ? undefined : buf);
      return;
    }

    if (pathname === '/api/version' && method === 'GET') {
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicApiThrottle, clientIpBucket, req, res))) return;
        const { ver, snap } = getPrivacySnap();
        return sendJson(res, 200, { version: getPublicVersionToken(ver, snap) });
      }
      return sendJson(res, 200, getDbVersion());
    }

    if (pathname === '/api/tree' && method === 'GET') {
      const acceptsGzip = /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicTreeThrottle, clientIpBucket, req, res))) return;
        const { ver, snap } = getPrivacySnap();
        const revKey = `${snap.todayKey}:${ver.version}`;
        // Key strictly on revKey — getTreeData('public') ignores query params so random ?r=... can never bust the cache
        const cacheKey = revKey;
        let entry = publicTreeCache.get(cacheKey);
        if (!entry) {
          // Drop stale entries from older revisions
          for (const [k, v] of publicTreeCache.entries()) {
            if (v.revKey !== revKey) publicTreeCache.delete(k);
          }
          if (publicTreeCache.size >= MAX_TREE_CACHE_ENTRIES) {
            publicTreeCache.clear();
          }
          const payload = getTreeData('public', snap);
          const jsonBuf = Buffer.from(JSON.stringify(payload), 'utf8');
          const gzipBuf = zlib.gzipSync(jsonBuf, { level: 6 });
          const etag = `W/"tree-${payload.version}"`;
          entry = { revKey, jsonBuf, gzipBuf, etag };
          publicTreeCache.set(cacheKey, entry);
        }
        if (matchesIfNoneMatch(req, entry.etag)) {
          res.writeHead(304, {
            'ETag': entry.etag,
            'Cache-Control': 'private, no-cache',
            'Vary': 'Cookie, Authorization, Accept-Encoding',
          });
          res.end();
          return;
        }
        if (acceptsGzip) {
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Encoding': 'gzip',
            'Content-Length': entry.gzipBuf.length,
            'ETag': entry.etag,
            'Cache-Control': 'private, no-cache',
            'Vary': 'Cookie, Authorization, Accept-Encoding',
          });
          res.end(entry.gzipBuf);
          return;
        }
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': entry.jsonBuf.length,
          'ETag': entry.etag,
          'Cache-Control': 'private, no-cache',
          'Vary': 'Cookie, Authorization, Accept-Encoding',
        });
        res.end(entry.jsonBuf);
        return;
      }

      const payload = getTreeData(role, null);
      const jsonBuf = Buffer.from(JSON.stringify(payload), 'utf8');
      if (acceptsGzip) {
        const gzipBuf = zlib.gzipSync(jsonBuf, { level: 6 });
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Encoding': 'gzip',
          'Content-Length': gzipBuf.length,
          'Cache-Control': 'private, no-store',
          'Vary': 'Cookie, Authorization, Accept-Encoding',
        });
        res.end(gzipBuf);
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': jsonBuf.length,
        'Cache-Control': 'private, no-store',
        'Vary': 'Cookie, Authorization, Accept-Encoding',
      });
      res.end(jsonBuf);
      return;
    }

    if (pathname === '/api/connection' && method === 'GET') {
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicApiThrottle, clientIpBucket, req, res))) return;
      }
      const rawIds = (urlObj.searchParams.get('ids') || '').trim();
      if (!rawIds) {
        return sendError(res, 400, 'Query parameter "ids" is required (2 to 6 unique person IDs)');
      }
      const parts = rawIds.split(',').map(s => s.trim());
      if (parts.length < 2 || parts.length > 12) {
        return sendError(res, 400, 'Provide between 2 and 6 unique valid person IDs');
      }
      const ids = [];
      const seen = new Set();
      for (const tok of parts) {
        if (!/^[1-9]\d*$/.test(tok)) {
          return sendError(res, 400, 'Invalid person ID in "ids" parameter');
        }
        const n = Number(tok);
        if (!Number.isSafeInteger(n) || n <= 0) {
          return sendError(res, 400, 'Invalid person ID in "ids" parameter');
        }
        if (!seen.has(n)) {
          seen.add(n);
          ids.push(n);
        }
      }
      if (ids.length < 2 || ids.length > 6) {
        return sendError(res, 400, 'Provide between 2 and 6 unique valid person IDs');
      }

      const isPublic = role === 'public';
      let visibleData;
      if (isPublic) {
        const { ver, snap } = getPrivacySnap();
        const revKey = `${snap.todayKey}:${ver.version}`;
        if (publicConnectionCache.revKey !== revKey || !publicConnectionCache.data) {
          publicConnectionCache = { revKey, data: getVisibleConnectionData('public', snap) };
        }
        visibleData = publicConnectionCache.data;
      } else {
        visibleData = getVisibleConnectionData(role, null);
      }

      // Strict privacy: identical 404 whether missing or hidden/living
      for (const id of ids) {
        if (!visibleData.visiblePersonIds.has(id)) {
          return sendError(res, 404, 'Not found');
        }
      }

      const result = analyzeConnections(visibleData, ids);
      return sendJson(res, 200, result);
    }

    if (pathname === '/api/search' && method === 'GET') {
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicApiThrottle, clientIpBucket, req, res))) return;
      }
      const q = (urlObj.searchParams.get('q') || '').trim();
      if (!q) return sendJson(res, 200, { results: [] });
      if (q.length > 120) {
        return sendError(res, 400, 'Search query must be 120 characters or fewer');
      }
      const escapedQ = q.replace(/[\\%_]/g, '\\$&');
      const like = `%${escapedQ}%`;
      const isPublic = role === 'public';
      const snap = isPublic ? getPrivacySnap().snap : null;
      // L6: Filter protected persons BEFORE applying result LIMIT so broad queries never truncate public matches
      const rows = isPublic
        ? db.prepare(`
            SELECT DISTINCT p.id, p.given_name, p.surname, p.married_name, p.nickname, p.display_name,
                   p.sex, p.birth_year, p.death_year, p.birth_place, p.death_place
            FROM persons p
            LEFT JOIN person_names pn ON pn.person_id = p.id
            WHERE p.given_name LIKE ? ESCAPE '\\' OR p.surname LIKE ? ESCAPE '\\' OR p.married_name LIKE ? ESCAPE '\\'
               OR p.nickname LIKE ? ESCAPE '\\' OR p.display_name LIKE ? ESCAPE '\\' OR pn.full_name LIKE ? ESCAPE '\\'
               OR p.birth_place LIKE ? ESCAPE '\\' OR p.death_place LIKE ? ESCAPE '\\'
               OR (p.given_name || ' ' || p.surname) LIKE ? ESCAPE '\\'
            ORDER BY p.surname ASC, p.given_name ASC
          `).all(like, like, like, like, like, like, like, like, like)
            .filter(r => snap.publicPersonIds.has(r.id))
            .slice(0, 40)
        : db.prepare(`
            SELECT DISTINCT p.id, p.given_name, p.surname, p.married_name, p.nickname, p.display_name,
                   p.sex, p.birth_year, p.death_year, p.birth_place, p.death_place
            FROM persons p
            LEFT JOIN person_names pn ON pn.person_id = p.id
            WHERE p.given_name LIKE ? ESCAPE '\\' OR p.surname LIKE ? ESCAPE '\\' OR p.married_name LIKE ? ESCAPE '\\'
               OR p.nickname LIKE ? ESCAPE '\\' OR p.display_name LIKE ? ESCAPE '\\' OR pn.full_name LIKE ? ESCAPE '\\'
               OR p.birth_place LIKE ? ESCAPE '\\' OR p.death_place LIKE ? ESCAPE '\\' OR p.geni_id LIKE ? ESCAPE '\\'
               OR (p.given_name || ' ' || p.surname) LIKE ? ESCAPE '\\'
            ORDER BY p.surname ASC, p.given_name ASC
            LIMIT 40
          `).all(like, like, like, like, like, like, like, like, like, like);
      return sendJson(res, 200, {
        results: rows.map(r => ({ ...r, display_name: computeDisplayName(r) })),
      });
    }

    if (pathname === '/api/settings/root' && method === 'PUT') {
      const body = await readJsonBody(req);
      const id = Number(body.person_id);
      if (!id || !db.prepare('SELECT id FROM persons WHERE id = ?').get(id)) {
        return sendError(res, 400, 'Invalid person_id');
      }
      db.prepare("INSERT INTO settings(key, value) VALUES ('root_person_id', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(String(id));
      invalidateCaches();
      return sendJson(res, 200, { ok: true, root_person_id: id });
    }

    // Person detail (supports both /api/person/:id and /api/persons/:id)
    let m = pathname.match(/^\/api\/persons?\/(\d+)$/);
    if (m && method === 'GET') {
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicApiThrottle, clientIpBucket, req, res))) return;
      }
      const snap = role === 'public' ? getPrivacySnap().snap : null;
      const detail = getPersonDetail(Number(m[1]), role, snap);
      if (!detail) return sendError(res, 404, 'Person not found');
      return sendJson(res, 200, detail);
    }

    // Create person (M8: fail-closed is_living = 1 if omitted)
    if (pathname === '/api/persons' && method === 'POST') {
      const b = await readJsonBody(req);
      const cleanGeniUrl = validateHttpUrl(b.geni_url, 'geni_url');
      const by = b.birth_year ?? parseYear(b.birth_date);
      const dy = b.death_year ?? parseYear(b.death_date);
      const isLiving = (b.is_living === undefined || b.is_living === null) ? 1 : (b.is_living ? 1 : 0);
      const info = db.prepare(`
        INSERT INTO persons (given_name, surname, married_name, nickname, suffix, display_name, sex, is_living,
                             birth_date, birth_year, birth_place, death_date, death_year, death_place,
                             burial_date, burial_place, occupation, email, notes, geni_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        b.given_name || '', b.surname || '', b.married_name || '', b.nickname || '', b.suffix || '',
        b.display_name || '', ['M', 'F', 'X', 'U'].includes(b.sex) ? b.sex : 'U', isLiving,
        b.birth_date || '', by, b.birth_place || '',
        b.death_date || '', dy, b.death_place || '',
        b.burial_date || '', b.burial_place || '',
        b.occupation || '', b.email || '', b.notes || '', cleanGeniUrl
      );
      invalidateCaches();
      return sendJson(res, 201, getPersonDetail(Number(info.lastInsertRowid)));
    }

    // Update / Delete person
    m = pathname.match(/^\/api\/persons\/(\d+)$/);
    if (m && method === 'PATCH') {
      const id = Number(m[1]);
      if (!db.prepare('SELECT id FROM persons WHERE id = ?').get(id)) {
        return sendError(res, 404, 'Person not found');
      }
      const b = await readJsonBody(req);
      const allowed = [
        'given_name', 'surname', 'married_name', 'nickname', 'suffix', 'display_name',
        'sex', 'is_living', 'birth_date', 'birth_year', 'birth_place',
        'death_date', 'death_year', 'death_place', 'burial_date', 'burial_place',
        'occupation', 'email', 'notes', 'geni_url', 'profile_media_id',
      ];
      if ('birth_date' in b && !('birth_year' in b)) b.birth_year = parseYear(b.birth_date);
      if ('death_date' in b && !('death_year' in b)) b.death_year = parseYear(b.death_date);
      if ('is_living' in b) b.is_living = b.is_living ? 1 : 0;
      if ('geni_url' in b) b.geni_url = validateHttpUrl(b.geni_url, 'geni_url');
      if ('sex' in b && !['M', 'F', 'X', 'U'].includes(b.sex)) {
        return sendError(res, 400, 'Invalid sex value');
      }

      const sets = [];
      const vals = [];
      for (const k of allowed) {
        if (k in b) {
          sets.push(`${k} = ?`);
          vals.push(b[k] === undefined ? null : b[k]);
        }
      }
      if (sets.length) {
        vals.push(id);
        db.prepare(`UPDATE persons SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
        invalidateCaches();
      }
      return sendJson(res, 200, getPersonDetail(id));
    }

    if (m && method === 'DELETE') {
      const id = Number(m[1]);
      db.exec('BEGIN IMMEDIATE');
      try {
        const affectedFamIds = db.prepare(
          'SELECT id FROM families WHERE partner1_id = ? OR partner2_id = ?'
        ).all(id, id).map(r => r.id);
        db.prepare('DELETE FROM persons WHERE id = ?').run(id);
        db.prepare(`
          DELETE FROM families
          WHERE partner1_id IS NULL AND partner2_id IS NULL
            AND NOT EXISTS (SELECT 1 FROM family_children fc WHERE fc.family_id = families.id)
        `).run();
        for (const fid of affectedFamIds) {
          db.prepare(`
            DELETE FROM families
            WHERE id = ?
              AND geni_id IS NULL
              AND (partner1_id IS NULL OR partner2_id IS NULL)
              AND marriage_date = '' AND marriage_place = '' AND divorce_date = '' AND notes = ''
              AND NOT EXISTS (SELECT 1 FROM family_children fc WHERE fc.family_id = families.id)
              AND NOT EXISTS (SELECT 1 FROM events ev WHERE ev.family_id = families.id)
          `).run(fid);
        }
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }
      invalidateCaches();
      return sendJson(res, 200, { ok: true });
    }

    // Add or link a relative (Geni-style quick add: father, mother, brother, sister, partner, son, daughter)
    m = pathname.match(/^\/api\/persons\/(\d+)\/relatives$/);
    if (m && method === 'POST') {
      const anchorId = Number(m[1]);
      const anchor = db.prepare('SELECT * FROM persons WHERE id = ?').get(anchorId);
      if (!anchor) return sendError(res, 404, 'Anchor person not found');

      const b = await readJsonBody(req);
      const relation = String(b.relation || '').toLowerCase();
      const validRelations = ['father', 'mother', 'brother', 'sister', 'partner', 'son', 'daughter'];
      if (!validRelations.includes(relation)) {
        return sendError(res, 400, `Invalid relation: ${relation}`);
      }

      const validChildRels = ['biological', 'adopted', 'foster', 'step', 'unknown'];
      const childRel = validChildRels.includes(b.relationship) ? b.relationship : 'biological';
      const validFamTypes = ['married', 'partner', 'divorced', 'unknown'];
      const relType = validFamTypes.includes(b.relation_type) ? b.relation_type : 'partner';
      const requestedFamId = (b.family_id !== undefined && b.family_id !== null && b.family_id !== '' && b.family_id !== 'new')
        ? Number(b.family_id)
        : null;

      let relPersonId = null;
      let targetFamId = null;

      db.exec('BEGIN IMMEDIATE');
      try {
        if (b.existing_person_id) {
          const exId = Number(b.existing_person_id);
          if (!exId || exId === anchorId) {
            throw Object.assign(new Error('Cannot link a person to themselves'), { status: 400 });
          }
          if (!db.prepare('SELECT id FROM persons WHERE id = ?').get(exId)) {
            throw Object.assign(new Error('Selected existing person not found'), { status: 404 });
          }
          relPersonId = exId;
        } else {
          const p = b.person || b;
          const given = String(p.given_name || '').trim();
          const surname = String(p.surname || '').trim();
          const display = String(p.display_name || '').trim();
          const nick = String(p.nickname || '').trim();
          if (!given && !surname && !display && !nick) {
            throw Object.assign(new Error('Please enter at least a given name or surname'), { status: 400 });
          }
          const defaultSex = ['father', 'brother', 'son'].includes(relation) ? 'M'
            : ['mother', 'sister', 'daughter'].includes(relation) ? 'F'
            : 'U';
          const sex = ['M', 'F', 'X', 'U'].includes(p.sex) ? p.sex : defaultSex;
          const cleanGeniUrl = validateHttpUrl(p.geni_url, 'geni_url');
          const by = p.birth_year ?? parseYear(p.birth_date);
          const dy = p.death_year ?? parseYear(p.death_date);
          const isLiving = (p.is_living === undefined || p.is_living === null) ? 1 : (p.is_living ? 1 : 0);

          const info = db.prepare(`
            INSERT INTO persons (given_name, surname, married_name, nickname, suffix, display_name, sex, is_living,
                                 birth_date, birth_year, birth_place, death_date, death_year, death_place,
                                 burial_date, burial_place, occupation, email, notes, geni_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            given, surname, String(p.married_name || '').trim(), nick, String(p.suffix || '').trim(),
            display, sex, isLiving,
            String(p.birth_date || '').trim(), by, String(p.birth_place || '').trim(),
            String(p.death_date || '').trim(), dy, String(p.death_place || '').trim(),
            String(p.burial_date || '').trim(), String(p.burial_place || '').trim(),
            String(p.occupation || '').trim(), String(p.email || '').trim(),
            String(p.notes || '').trim(), cleanGeniUrl
          );
          relPersonId = Number(info.lastInsertRowid);
        }

        const relPerson = db.prepare('SELECT id, sex FROM persons WHERE id = ?').get(relPersonId);

        if (relation === 'son' || relation === 'daughter') {
          if (requestedFamId) {
            const fam = db.prepare('SELECT * FROM families WHERE id = ?').get(requestedFamId);
            if (!fam || (fam.partner1_id !== anchorId && fam.partner2_id !== anchorId)) {
              throw Object.assign(new Error('Invalid parent family selected'), { status: 400 });
            }
            targetFamId = fam.id;
          } else {
            const p1 = anchor.sex === 'F' ? null : anchorId;
            const p2 = anchor.sex === 'F' ? anchorId : null;
            const fInfo = db.prepare(`
              INSERT INTO families (partner1_id, partner2_id, relation_type) VALUES (?, ?, 'unknown')
            `).run(p1, p2);
            targetFamId = Number(fInfo.lastInsertRowid);
          }
          db.prepare(`
            INSERT OR IGNORE INTO family_children (family_id, child_id, relationship) VALUES (?, ?, ?)
          `).run(targetFamId, relPersonId, childRel);

        } else if (relation === 'partner') {
          const existingPair = db.prepare(`
            SELECT id FROM families
            WHERE (partner1_id = ? AND partner2_id = ?) OR (partner1_id = ? AND partner2_id = ?)
          `).get(anchorId, relPersonId, relPersonId, anchorId);
          if (existingPair) {
            throw Object.assign(new Error('These two people are already linked as partners'), { status: 409 });
          }
          const mDate = String(b.marriage_date || '').trim();
          const mYear = parseYear(mDate);
          const mPlace = String(b.marriage_place || '').trim();

          if (requestedFamId) {
            const fam = db.prepare('SELECT * FROM families WHERE id = ?').get(requestedFamId);
            const open1 = fam && fam.partner1_id === null && fam.partner2_id === anchorId;
            const open2 = fam && fam.partner2_id === null && fam.partner1_id === anchorId;
            if (!open1 && !open2) {
              throw Object.assign(new Error('Selected family already has both partners'), { status: 400 });
            }
            if (open1) {
              db.prepare(`
                UPDATE families SET partner1_id = ?, relation_type = ?, marriage_date = ?, marriage_year = ?, marriage_place = ?
                WHERE id = ?
              `).run(relPersonId, relType, mDate, mYear, mPlace, fam.id);
            } else {
              db.prepare(`
                UPDATE families SET partner2_id = ?, relation_type = ?, marriage_date = ?, marriage_year = ?, marriage_place = ?
                WHERE id = ?
              `).run(relPersonId, relType, mDate, mYear, mPlace, fam.id);
            }
            targetFamId = fam.id;
          } else {
            const p1 = (anchor.sex === 'F' && relPerson.sex === 'M') ? relPersonId : anchorId;
            const p2 = p1 === anchorId ? relPersonId : anchorId;
            const fInfo = db.prepare(`
              INSERT INTO families (partner1_id, partner2_id, relation_type, marriage_date, marriage_year, marriage_place)
              VALUES (?, ?, ?, ?, ?, ?)
            `).run(p1, p2, relType, mDate, mYear, mPlace);
            targetFamId = Number(fInfo.lastInsertRowid);
          }

        } else if (relation === 'father' || relation === 'mother') {
          if (requestedFamId) {
            const fam = db.prepare('SELECT * FROM families WHERE id = ?').get(requestedFamId);
            const isChild = fam && db.prepare('SELECT 1 FROM family_children WHERE family_id = ? AND child_id = ?').get(fam.id, anchorId);
            if (!isChild) {
              throw Object.assign(new Error('Invalid parent family selected'), { status: 400 });
            }
            if (fam.partner1_id === relPersonId || fam.partner2_id === relPersonId) {
              throw Object.assign(new Error('Already linked as a parent in this family'), { status: 409 });
            }
            if (fam.partner1_id !== null && fam.partner2_id !== null) {
              throw Object.assign(new Error('Selected parent family already has two parents'), { status: 400 });
            }
            const otherParentId = fam.partner1_id || fam.partner2_id;
            const existingCouple = otherParentId ? db.prepare(`
              SELECT id FROM families
              WHERE (partner1_id = ? AND partner2_id = ?) OR (partner1_id = ? AND partner2_id = ?)
            `).get(otherParentId, relPersonId, relPersonId, otherParentId) : null;

            if (existingCouple) {
              const linkRow = db.prepare('SELECT relationship FROM family_children WHERE family_id = ? AND child_id = ?').get(fam.id, anchorId);
              db.prepare('INSERT OR IGNORE INTO family_children (family_id, child_id, relationship) VALUES (?, ?, ?)').run(
                existingCouple.id, anchorId, linkRow?.relationship || childRel
              );
              db.prepare('DELETE FROM family_children WHERE family_id = ? AND child_id = ?').run(fam.id, anchorId);
              const rem = db.prepare('SELECT COUNT(*) AS c FROM family_children WHERE family_id = ?').get(fam.id).c;
              if (rem === 0 && !fam.marriage_date && !fam.marriage_place) {
                db.prepare('DELETE FROM families WHERE id = ?').run(fam.id);
              }
              targetFamId = existingCouple.id;
            } else if (relation === 'father' && fam.partner1_id === null) {
              db.prepare('UPDATE families SET partner1_id = ? WHERE id = ?').run(relPersonId, fam.id);
              targetFamId = fam.id;
            } else if (relation === 'mother' && fam.partner2_id === null) {
              db.prepare('UPDATE families SET partner2_id = ? WHERE id = ?').run(relPersonId, fam.id);
              targetFamId = fam.id;
            } else if (fam.partner1_id === null) {
              db.prepare('UPDATE families SET partner1_id = ? WHERE id = ?').run(relPersonId, fam.id);
              targetFamId = fam.id;
            } else {
              db.prepare('UPDATE families SET partner2_id = ? WHERE id = ?').run(relPersonId, fam.id);
              targetFamId = fam.id;
            }
          } else {
            const p1 = relation === 'father' ? relPersonId : null;
            const p2 = relation === 'mother' ? relPersonId : null;
            const fInfo = db.prepare(`
              INSERT INTO families (partner1_id, partner2_id, relation_type) VALUES (?, ?, 'unknown')
            `).run(p1, p2);
            targetFamId = Number(fInfo.lastInsertRowid);
            db.prepare(`
              INSERT OR IGNORE INTO family_children (family_id, child_id, relationship) VALUES (?, ?, ?)
            `).run(targetFamId, anchorId, childRel);
          }

        } else if (relation === 'brother' || relation === 'sister') {
          if (requestedFamId) {
            const isChild = db.prepare('SELECT 1 FROM family_children WHERE family_id = ? AND child_id = ?').get(requestedFamId, anchorId);
            if (!isChild) {
              throw Object.assign(new Error('Invalid parent family selected'), { status: 400 });
            }
            targetFamId = requestedFamId;
          } else {
            const pf = db.prepare(`
              SELECT family_id FROM family_children
              WHERE child_id = ?
              ORDER BY CASE relationship WHEN 'biological' THEN 0 ELSE 1 END, family_id ASC
              LIMIT 1
            `).get(anchorId);
            if (pf) {
              targetFamId = pf.family_id;
            } else {
              const fInfo = db.prepare(`
                INSERT INTO families (partner1_id, partner2_id, relation_type) VALUES (NULL, NULL, 'unknown')
              `).run();
              targetFamId = Number(fInfo.lastInsertRowid);
              db.prepare(`
                INSERT OR IGNORE INTO family_children (family_id, child_id, relationship) VALUES (?, ?, 'biological')
              `).run(targetFamId, anchorId);
            }
          }
          db.prepare(`
            INSERT OR IGNORE INTO family_children (family_id, child_id, relationship) VALUES (?, ?, ?)
          `).run(targetFamId, relPersonId, childRel);
        }

        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }

      invalidateCaches();
      return sendJson(res, 201, {
        person: getPersonDetail(relPersonId),
        family_id: targetFamId,
        anchor_id: anchorId,
        relation,
      });
    }

    // ---------- Family / Relationship CRUD ----------
    m = pathname.match(/^\/api\/families\/(\d+)$/);
    if (m && method === 'GET') {
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicApiThrottle, clientIpBucket, req, res))) return;
      }
      const snap = role === 'public' ? getPrivacySnap().snap : null;
      const fam = getFamilyDetail(Number(m[1]), role, snap);
      if (!fam) return sendError(res, 404, 'Family not found');
      return sendJson(res, 200, fam);
    }

    if (m && method === 'PATCH') {
      const famId = Number(m[1]);
      const fam = db.prepare('SELECT * FROM families WHERE id = ?').get(famId);
      if (!fam) return sendError(res, 404, 'Family not found');

      const b = await readJsonBody(req);
      const validFamTypes = ['married', 'partner', 'divorced', 'unknown'];
      const sets = [];
      const vals = [];

      if ('relation_type' in b) {
        const rt = String(b.relation_type || '').trim();
        if (!validFamTypes.includes(rt)) {
          return sendError(res, 400, `Invalid relation_type: ${rt}. Must be one of: ${validFamTypes.join(', ')}`);
        }
        sets.push('relation_type = ?');
        vals.push(rt);
      }

      if ('marriage_date' in b) {
        const md = String(b.marriage_date ?? '').trim();
        sets.push('marriage_date = ?');
        vals.push(md);
        const my = ('marriage_year' in b && b.marriage_year !== undefined)
          ? (b.marriage_year === null || b.marriage_year === '' ? null : Number(b.marriage_year))
          : parseYear(md);
        sets.push('marriage_year = ?');
        vals.push(Number.isFinite(my) ? my : null);
      } else if ('marriage_year' in b) {
        const my = (b.marriage_year === null || b.marriage_year === '') ? null : Number(b.marriage_year);
        sets.push('marriage_year = ?');
        vals.push(Number.isFinite(my) ? my : null);
      }

      if ('marriage_place' in b) {
        sets.push('marriage_place = ?');
        vals.push(String(b.marriage_place ?? '').trim());
      }

      if ('divorce_date' in b) {
        const dd = String(b.divorce_date ?? '').trim();
        sets.push('divorce_date = ?');
        vals.push(dd);
        const dy = ('divorce_year' in b && b.divorce_year !== undefined)
          ? (b.divorce_year === null || b.divorce_year === '' ? null : Number(b.divorce_year))
          : parseYear(dd);
        sets.push('divorce_year = ?');
        vals.push(Number.isFinite(dy) ? dy : null);
      } else if ('divorce_year' in b) {
        const dy = (b.divorce_year === null || b.divorce_year === '') ? null : Number(b.divorce_year);
        sets.push('divorce_year = ?');
        vals.push(Number.isFinite(dy) ? dy : null);
      }

      if ('notes' in b) {
        sets.push('notes = ?');
        vals.push(String(b.notes ?? '').trim());
      }

      // Optional partner slot update / safe partner unlinking (set to null)
      let nextP1 = fam.partner1_id;
      let nextP2 = fam.partner2_id;
      let partnersChanged = false;
      if ('partner1_id' in b) {
        const p1 = (b.partner1_id === null || b.partner1_id === '') ? null : Number(b.partner1_id);
        if (p1 !== null && (!Number.isInteger(p1) || !db.prepare('SELECT id FROM persons WHERE id = ?').get(p1))) {
          return sendError(res, 404, 'partner1_id person not found');
        }
        nextP1 = p1;
        partnersChanged = true;
      }
      if ('partner2_id' in b) {
        const p2 = (b.partner2_id === null || b.partner2_id === '') ? null : Number(b.partner2_id);
        if (p2 !== null && (!Number.isInteger(p2) || !db.prepare('SELECT id FROM persons WHERE id = ?').get(p2))) {
          return sendError(res, 404, 'partner2_id person not found');
        }
        nextP2 = p2;
        partnersChanged = true;
      }
      if (partnersChanged) {
        if (nextP1 !== null && nextP2 !== null && nextP1 === nextP2) {
          return sendError(res, 400, 'partner1_id and partner2_id cannot be the same person');
        }
        if (nextP1 !== null && nextP2 !== null) {
          const dup = db.prepare(`
            SELECT id FROM families
            WHERE id != ? AND ((partner1_id = ? AND partner2_id = ?) OR (partner1_id = ? AND partner2_id = ?))
          `).get(famId, nextP1, nextP2, nextP2, nextP1);
          if (dup) {
            return sendError(res, 409, 'Another family record already links these two partners');
          }
        }
        if ('partner1_id' in b) { sets.push('partner1_id = ?'); vals.push(nextP1); }
        if ('partner2_id' in b) { sets.push('partner2_id = ?'); vals.push(nextP2); }
      }

      if (sets.length) {
        db.exec('BEGIN IMMEDIATE');
        try {
          sets.push("updated_at = datetime('now')");
          vals.push(famId);
          db.prepare(`UPDATE families SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
          db.exec('COMMIT');
        } catch (err) {
          try { db.exec('ROLLBACK'); } catch {}
          throw err;
        }
      }
      invalidateCaches();
      return sendJson(res, 200, getFamilyDetail(famId));
    }

    if (m && method === 'DELETE') {
      const famId = Number(m[1]);
      const fam = db.prepare('SELECT * FROM families WHERE id = ?').get(famId);
      if (!fam) return sendError(res, 404, 'Family not found');

      const unlinkParam = urlObj.searchParams.get('unlink_partner');
      const force = urlObj.searchParams.get('force') === '1' || urlObj.searchParams.get('force') === 'true';
      const childCount = db.prepare('SELECT COUNT(*) AS c FROM family_children WHERE family_id = ?').get(famId).c;

      if (unlinkParam !== null && unlinkParam !== '') {
        const pid = Number(unlinkParam);
        if (!Number.isInteger(pid) || (fam.partner1_id !== pid && fam.partner2_id !== pid)) {
          return sendError(res, 400, 'unlink_partner is not a partner in this family');
        }
        let deleted = false;
        db.exec('BEGIN IMMEDIATE');
        try {
          if (childCount === 0) {
            // No children: removing the partnership cleanly deletes the family row
            db.prepare('DELETE FROM families WHERE id = ?').run(famId);
            deleted = true;
          } else {
            if (fam.partner1_id === pid) {
              db.prepare("UPDATE families SET partner1_id = NULL, updated_at = datetime('now') WHERE id = ?").run(famId);
            } else {
              db.prepare("UPDATE families SET partner2_id = NULL, updated_at = datetime('now') WHERE id = ?").run(famId);
            }
          }
          db.exec('COMMIT');
        } catch (err) {
          try { db.exec('ROLLBACK'); } catch {}
          throw err;
        }
        invalidateCaches();
        return sendJson(res, 200, {
          ok: true,
          deleted,
          family_id: famId,
          unlinked_partner_id: pid,
          children_count: childCount,
          family: deleted ? null : getFamilyDetail(famId),
        });
      }

      if (childCount > 0 && !force) {
        return sendJson(res, 409, {
          error: `This relationship has ${childCount} linked child(ren). Unlink one partner (?unlink_partner=<id>) to keep children intact, or confirm full deletion with ?force=1.`,
          code: 'FAMILY_HAS_CHILDREN',
          children_count: childCount,
        });
      }

      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('DELETE FROM families WHERE id = ?').run(famId);
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }
      invalidateCaches();
      return sendJson(res, 200, {
        ok: true,
        deleted: true,
        family_id: famId,
        unlinked_children: childCount,
      });
    }

    // Update or unlink a child in a family
    m = pathname.match(/^\/api\/families\/(\d+)\/children\/(\d+)$/);
    if (m && method === 'PATCH') {
      const famId = Number(m[1]);
      const childId = Number(m[2]);
      if (!db.prepare('SELECT id FROM families WHERE id = ?').get(famId)) {
        return sendError(res, 404, 'Family not found');
      }
      const existingLink = db.prepare(
        'SELECT * FROM family_children WHERE family_id = ? AND child_id = ?'
      ).get(famId, childId);
      if (!existingLink) {
        return sendError(res, 404, 'Child is not linked to this family');
      }

      const b = await readJsonBody(req);
      const validChildRels = ['biological', 'adopted', 'foster', 'step', 'unknown'];
      let nextRel = existingLink.relationship;
      let nextSort = existingLink.sort_order;

      if ('relationship' in b) {
        const rel = String(b.relationship || '').trim();
        if (!validChildRels.includes(rel)) {
          return sendError(res, 400, `Invalid relationship: ${rel}. Must be one of: ${validChildRels.join(', ')}`);
        }
        nextRel = rel;
      }
      if ('sort_order' in b && b.sort_order !== undefined && b.sort_order !== null && b.sort_order !== '') {
        const so = Number(b.sort_order);
        if (!Number.isInteger(so)) {
          return sendError(res, 400, 'sort_order must be an integer');
        }
        nextSort = so;
      }

      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare(
          'UPDATE family_children SET relationship = ?, sort_order = ? WHERE family_id = ? AND child_id = ?'
        ).run(nextRel, nextSort, famId, childId);
        db.prepare("UPDATE families SET updated_at = datetime('now') WHERE id = ?").run(famId);
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }
      invalidateCaches();
      return sendJson(res, 200, {
        ok: true,
        family_id: famId,
        child_id: childId,
        relationship: nextRel,
        sort_order: nextSort,
        family: getFamilyDetail(famId),
      });
    }

    if (m && method === 'DELETE') {
      const famId = Number(m[1]);
      const childId = Number(m[2]);
      if (!db.prepare('SELECT id FROM families WHERE id = ?').get(famId)) {
        return sendError(res, 404, 'Family not found');
      }
      const existingLink = db.prepare(
        'SELECT 1 FROM family_children WHERE family_id = ? AND child_id = ?'
      ).get(famId, childId);
      if (!existingLink) {
        return sendError(res, 404, 'Child is not linked to this family');
      }

      let familyDeleted = false;
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('DELETE FROM family_children WHERE family_id = ? AND child_id = ?').run(famId, childId);
        familyDeleted = cleanupEmptyFamilyIfBare(famId);
        if (!familyDeleted) {
          db.prepare("UPDATE families SET updated_at = datetime('now') WHERE id = ?").run(famId);
        }
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }
      invalidateCaches();
      return sendJson(res, 200, {
        ok: true,
        family_id: famId,
        child_id: childId,
        family_deleted: familyDeleted,
        family: familyDeleted ? null : getFamilyDetail(famId),
      });
    }

    // Set primary profile photo
    m = pathname.match(/^\/api\/persons\/(\d+)\/primary-media$/);
    if (m && method === 'PATCH') {
      const personId = Number(m[1]);
      if (!db.prepare('SELECT id FROM persons WHERE id = ?').get(personId)) {
        return sendError(res, 404, 'Person not found');
      }
      const b = await readJsonBody(req);
      const mediaId = b.media_id ? Number(b.media_id) : null;
      if (mediaId && !db.prepare('SELECT id FROM media WHERE id = ?').get(mediaId)) {
        return sendError(res, 404, 'Media not found');
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('UPDATE person_media SET is_primary = 0 WHERE person_id = ?').run(personId);
        if (mediaId) {
          const existsLink = db.prepare('SELECT 1 FROM person_media WHERE person_id = ? AND media_id = ?').get(personId, mediaId);
          if (existsLink) {
            db.prepare('UPDATE person_media SET is_primary = 1 WHERE person_id = ? AND media_id = ?').run(personId, mediaId);
          } else {
            db.prepare(`INSERT INTO person_media (person_id, media_id, is_primary, role) VALUES (?, ?, 1, 'portrait')`).run(personId, mediaId);
          }
        }
        db.prepare('UPDATE persons SET profile_media_id = ? WHERE id = ?').run(mediaId, personId);
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }
      invalidateCaches();
      return sendJson(res, 200, getPersonDetail(personId));
    }

    // Standalone media upload (admin-only; M8 defaults documents/PDFs to is_public = 0)
    if (pathname === '/api/media' && method === 'POST') {
      const b = await readJsonBody(req, MAX_UPLOAD_BODY_BYTES);
      if (!b.file_base64) return sendError(res, 400, 'Missing file_base64');
      const uploadRole = ['portrait', 'photo', 'document', 'headstone', 'other'].includes(b.role) ? b.role : 'photo';
      const mediaRow = await saveBase64Media({
        ...b,
        media_type: b.media_type || (uploadRole === 'document' ? 'document' : ''),
      });
      if (b.person_id) {
        const personId = Number(b.person_id);
        if (!db.prepare('SELECT id FROM persons WHERE id = ?').get(personId)) {
          return sendError(res, 404, 'Person not found');
        }
        const isPrimary = b.is_primary ? 1 : 0;
        db.exec('BEGIN IMMEDIATE');
        try {
          if (isPrimary) {
            db.prepare('UPDATE person_media SET is_primary = 0 WHERE person_id = ?').run(personId);
          }
          db.prepare(`
            INSERT INTO person_media (person_id, media_id, is_primary, role, caption)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(person_id, media_id) DO UPDATE SET
              is_primary = CASE WHEN excluded.is_primary = 1 THEN 1 ELSE person_media.is_primary END,
              role = excluded.role,
              caption = COALESCE(NULLIF(excluded.caption, ''), person_media.caption)
          `).run(personId, mediaRow.id, isPrimary, uploadRole, b.caption || '');
          if (isPrimary) {
            db.prepare('UPDATE persons SET profile_media_id = ? WHERE id = ?').run(mediaRow.id, personId);
          }
          db.exec('COMMIT');
        } catch (err) {
          try { db.exec('ROLLBACK'); } catch {}
          throw err;
        }
      }
      invalidateCaches();
      return sendJson(res, 201, getMediaDetail(mediaRow.id));
    }

    // Upload media & attach to person
    m = pathname.match(/^\/api\/persons\/(\d+)\/media$/);
    if (m && method === 'POST') {
      const personId = Number(m[1]);
      if (!db.prepare('SELECT id FROM persons WHERE id = ?').get(personId)) {
        return sendError(res, 404, 'Person not found');
      }
      const b = await readJsonBody(req, MAX_UPLOAD_BODY_BYTES);
      if (!b.file_base64) return sendError(res, 400, 'Missing file_base64');
      const uploadRole = ['portrait', 'photo', 'document', 'headstone', 'other'].includes(b.role) ? b.role : 'photo';
      const mediaRow = await saveBase64Media({
        ...b,
        media_type: b.media_type || (uploadRole === 'document' ? 'document' : ''),
      });
      const isPrimary = b.is_primary ? 1 : 0;
      db.exec('BEGIN IMMEDIATE');
      try {
        if (isPrimary) {
          db.prepare('UPDATE person_media SET is_primary = 0 WHERE person_id = ?').run(personId);
        }
        db.prepare(`
          INSERT INTO person_media (person_id, media_id, is_primary, role, caption)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(person_id, media_id) DO UPDATE SET
            is_primary = CASE WHEN excluded.is_primary = 1 THEN 1 ELSE person_media.is_primary END,
            role = excluded.role,
            caption = COALESCE(NULLIF(excluded.caption, ''), person_media.caption)
        `).run(personId, mediaRow.id, isPrimary, uploadRole, b.caption || '');
        if (isPrimary) {
          db.prepare('UPDATE persons SET profile_media_id = ? WHERE id = ?').run(mediaRow.id, personId);
        }
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }
      invalidateCaches();
      return sendJson(res, 201, { ...getPersonDetail(personId), uploaded_media_id: mediaRow.id });
    }

    // Render non-destructive cropped image (cached with bounded LRU eviction)
    m = pathname.match(/^\/api\/media\/(\d+)\/crop$/);
    if (m && (method === 'GET' || method === 'HEAD')) {
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicCropThrottle, clientIpBucket, req, res))) return;
      }
      const mediaId = Number(m[1]);
      const snap = role === 'public' ? getPrivacySnap().snap : null;
      if (role === 'public' && !snap.publicMediaIds.has(mediaId)) {
        return sendError(res, 404, 'Media not found');
      }
      const mediaRow = db.prepare('SELECT * FROM media WHERE id = ?').get(mediaId);
      if (!mediaRow) return sendError(res, 404, 'Media not found');
      if (mediaRow.media_type !== 'photo' && !(mediaRow.mime_type || '').startsWith('image/')) {
        return sendError(res, 400, 'Media is not an image');
      }
      const x = Number(urlObj.searchParams.get('x'));
      const y = Number(urlObj.searchParams.get('y'));
      const w = Number(urlObj.searchParams.get('w'));
      const h = Number(urlObj.searchParams.get('h'));
      const rawSize = urlObj.searchParams.get('size');
      const size = rawSize === null ? 256 : Number(rawSize);
      if (![x, y, w, h].every(Number.isFinite) || x < 0 || x >= 1 || y < 0 || y >= 1 || w <= 0.005 || h <= 0.005) {
        return sendError(res, 400, 'Invalid crop coordinates (expected normalized x,y,w,h in 0..1)');
      }
      if (!ALLOWED_CROP_SIZES.has(size)) {
        return sendError(res, 400, 'Invalid size (allowed: 96, 160, 256, 512)');
      }

      // Restrict arbitrary crop params to admin ONLY (non-admins must match a visible stored person_media crop!)
      let finalX = x, finalY = y, finalW = Math.min(w, 1 - x), finalH = Math.min(h, 1 - y);
      if (role !== 'admin') {
        const storedCrops = db.prepare(`
          SELECT person_id, crop_x, crop_y, crop_w, crop_h
          FROM person_media
          WHERE media_id = ? AND crop_x IS NOT NULL AND crop_y IS NOT NULL AND crop_w IS NOT NULL AND crop_h IS NOT NULL
        `).all(mediaId);
        const EPS = 1e-4;
        const matched = storedCrops.find(sc => {
          if (role === 'public' && !snap.publicPersonIds.has(sc.person_id)) return false;
          return Math.abs(Number(sc.crop_x) - x) <= EPS &&
            Math.abs(Number(sc.crop_y) - y) <= EPS &&
            Math.abs(Number(sc.crop_w) - w) <= EPS &&
            Math.abs(Number(sc.crop_h) - h) <= EPS;
        });
        if (!matched) {
          return sendError(res, 403, 'Custom crop coordinates require admin access');
        }
        finalX = Number(matched.crop_x);
        finalY = Number(matched.crop_y);
        finalW = Math.min(Number(matched.crop_w), 1 - finalX);
        finalH = Math.min(Number(matched.crop_h), 1 - finalY);
      }

      const cachePath = await renderCropCached(mediaRow, finalX, finalY, finalW, finalH, size);
      applySecurityHeaders(req, res, { isMedia: true });
      return await serveFile(req, res, cachePath, mediaCacheControl, { Vary: 'Cookie, Authorization' });
    }

    // Serve a person's avatar (cropped primary photo if crop exists, else thumbnail)
    m = pathname.match(/^\/api\/persons\/(\d+)\/avatar$/);
    if (m && (method === 'GET' || method === 'HEAD')) {
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicCropThrottle, clientIpBucket, req, res))) return;
      }
      const personId = Number(m[1]);
      const rawSize = urlObj.searchParams.get('size');
      const size = rawSize === null ? 256 : Number(rawSize);
      if (!ALLOWED_CROP_SIZES.has(size)) {
        return sendError(res, 400, 'Invalid size (allowed: 96, 160, 256, 512)');
      }

      let row = null;
      if (role === 'public') {
        const { snap } = getPrivacySnap();
        if (!snap.publicPersonIds.has(personId)) {
          return sendError(res, 404, 'Avatar not found');
        }
        const pRow = db.prepare('SELECT profile_media_id FROM persons WHERE id = ?').get(personId);
        if (!pRow) return sendError(res, 404, 'Avatar not found');
        const picked = pickPublicPrimaryMediaForPerson(personId, pRow.profile_media_id, snap);
        if (!picked) return sendError(res, 404, 'Avatar not found');
        const mRow = db.prepare('SELECT * FROM media WHERE id = ?').get(picked.id);
        if (!mRow) return sendError(res, 404, 'Avatar not found');
        row = { ...mRow, crop_x: picked.crop_x, crop_y: picked.crop_y, crop_w: picked.crop_w, crop_h: picked.crop_h };
      } else {
        row = db.prepare(`
          SELECT m.*, pmc.crop_x, pmc.crop_y, pmc.crop_w, pmc.crop_h
          FROM persons p
          LEFT JOIN media m ON m.id = COALESCE(
            p.profile_media_id,
            (SELECT pm2.media_id FROM person_media pm2 JOIN media m2 ON m2.id = pm2.media_id
             WHERE pm2.person_id = p.id AND m2.media_type = 'photo'
             ORDER BY pm2.is_primary DESC, pm2.sort_order ASC, pm2.media_id ASC LIMIT 1)
          )
          LEFT JOIN person_media pmc ON pmc.person_id = p.id AND pmc.media_id = m.id
          WHERE p.id = ?
        `).get(personId);
      }

      if (!row || !row.id) return sendError(res, 404, 'Avatar not found');
      applySecurityHeaders(req, res, { isMedia: true });
      if (hasValidCrop(row)) {
        const cw = Math.min(Number(row.crop_w), 1 - Number(row.crop_x));
        const ch = Math.min(Number(row.crop_h), 1 - Number(row.crop_y));
        const cachePath = await renderCropCached(row, Number(row.crop_x), Number(row.crop_y), cw, ch, size);
        return await serveFile(req, res, cachePath, mediaCacheControl, { Vary: 'Cookie, Authorization' });
      }
      const thumbAbs = safeResolve(THUMBS_DIR, row.thumb_path || row.file_path);
      if (thumbAbs && fs.existsSync(thumbAbs)) return await serveFile(req, res, thumbAbs, mediaCacheControl, { Vary: 'Cookie, Authorization' });
      const mediaAbs = safeResolve(MEDIA_DIR, row.file_path);
      if (mediaAbs && fs.existsSync(mediaAbs)) return await serveFile(req, res, mediaAbs, mediaCacheControl, { Vary: 'Cookie, Authorization' });
      return sendError(res, 404, 'Avatar not found');
    }

    // Update person_media link (non-destructive crop coords, role, caption, is_primary)
    m = pathname.match(/^\/api\/persons\/(\d+)\/media\/(\d+)$/);
    if (m && method === 'PATCH') {
      const personId = Number(m[1]);
      const mediaId = Number(m[2]);
      if (!db.prepare('SELECT id FROM persons WHERE id = ?').get(personId)) {
        return sendError(res, 404, 'Person not found');
      }
      if (!db.prepare('SELECT id FROM media WHERE id = ?').get(mediaId)) {
        return sendError(res, 404, 'Media not found');
      }
      const b = await readJsonBody(req);
      const validRoles = ['portrait', 'photo', 'document', 'headstone', 'other'];
      const hasCropField = 'clear_crop' in b || 'crop_x' in b || 'crop_y' in b || 'crop_w' in b || 'crop_h' in b;
      const crop = hasCropField ? normalizeCropInput(b) : null;
      const role = ('role' in b && validRoles.includes(b.role)) ? b.role : null;
      const linkCaption = 'caption' in b ? String(b.caption ?? '').trim() : null;

      db.exec('BEGIN IMMEDIATE');
      try {
        const exists = db.prepare('SELECT 1 FROM person_media WHERE person_id = ? AND media_id = ?').get(personId, mediaId);
        if (!exists) {
          db.prepare(`
            INSERT INTO person_media (person_id, media_id, is_primary, role, caption, crop_x, crop_y, crop_w, crop_h)
            VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?)
          `).run(
            personId, mediaId, role || 'photo', linkCaption || '',
            crop ? crop.crop_x : null, crop ? crop.crop_y : null,
            crop ? crop.crop_w : null, crop ? crop.crop_h : null
          );
        } else {
          const sets = [];
          const vals = [];
          if (crop) {
            sets.push('crop_x = ?', 'crop_y = ?', 'crop_w = ?', 'crop_h = ?');
            vals.push(crop.crop_x, crop.crop_y, crop.crop_w, crop.crop_h);
          }
          if (role !== null) { sets.push('role = ?'); vals.push(role); }
          if (linkCaption !== null) { sets.push('caption = ?'); vals.push(linkCaption); }
          if (sets.length) {
            vals.push(personId, mediaId);
            db.prepare(`UPDATE person_media SET ${sets.join(', ')} WHERE person_id = ? AND media_id = ?`).run(...vals);
          }
        }
        if ('is_primary' in b) {
          if (b.is_primary) {
            db.prepare('UPDATE person_media SET is_primary = 0 WHERE person_id = ?').run(personId);
            db.prepare('UPDATE person_media SET is_primary = 1 WHERE person_id = ? AND media_id = ?').run(personId, mediaId);
            db.prepare('UPDATE persons SET profile_media_id = ? WHERE id = ?').run(mediaId, personId);
          } else {
            db.prepare('UPDATE person_media SET is_primary = 0 WHERE person_id = ? AND media_id = ?').run(personId, mediaId);
            db.prepare('UPDATE persons SET profile_media_id = NULL WHERE id = ? AND profile_media_id = ?').run(personId, mediaId);
          }
        } else {
          db.prepare("UPDATE persons SET updated_at = datetime('now') WHERE id = ?").run(personId);
        }
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }
      invalidateCaches();
      return sendJson(res, 200, { person: getPersonDetail(personId), media: getMediaDetail(mediaId) });
    }

    // Unlink media from person
    m = pathname.match(/^\/api\/persons\/(\d+)\/media\/(\d+)$/);
    if (m && method === 'DELETE') {
      const personId = Number(m[1]);
      const mediaId = Number(m[2]);
      if (!db.prepare('SELECT id FROM persons WHERE id = ?').get(personId)) {
        return sendError(res, 404, 'Person not found');
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('DELETE FROM person_media WHERE person_id = ? AND media_id = ?').run(personId, mediaId);
        db.prepare('UPDATE persons SET profile_media_id = NULL WHERE id = ? AND profile_media_id = ?').run(personId, mediaId);
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }
      const remainingLinks = db.prepare('SELECT COUNT(*) AS c FROM person_media WHERE media_id = ?').get(mediaId).c;
      const evCount = db.prepare('SELECT COUNT(*) AS c FROM evidence WHERE media_id = ?').get(mediaId).c;
      invalidateCaches();
      return sendJson(res, 200, { ...getPersonDetail(personId), remaining_links: remainingLinks, evidence_count: evCount });
    }

    // Get / Update / Permanently Delete media item
    m = pathname.match(/^\/api\/media\/(\d+)$/);
    if (m && method === 'GET') {
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicApiThrottle, clientIpBucket, req, res))) return;
      }
      const snap = role === 'public' ? getPrivacySnap().snap : null;
      const detail = getMediaDetail(Number(m[1]), role, snap);
      if (!detail) return sendError(res, 404, 'Media not found');
      return sendJson(res, 200, detail);
    }

    if (m && method === 'PATCH') {
      const mediaId = Number(m[1]);
      if (!db.prepare('SELECT id FROM media WHERE id = ?').get(mediaId)) {
        return sendError(res, 404, 'Media not found');
      }
      const b = await readJsonBody(req);
      const validMediaTypes = ['photo', 'document', 'audio', 'video', 'other'];
      const validRoles = ['portrait', 'photo', 'document', 'headstone', 'other'];
      const personId = b.person_id ? Number(b.person_id) : null;

      db.exec('BEGIN IMMEDIATE');
      try {
        const sets = [];
        const vals = [];
        for (const k of ['title', 'caption', 'date_taken', 'place']) {
          if (k in b) {
            sets.push(`${k} = ?`);
            vals.push(String(b[k] ?? '').trim());
          }
        }
        if ('source_url' in b) {
          sets.push('source_url = ?');
          vals.push(validateHttpUrl(b.source_url, 'source_url'));
        }
        if ('media_type' in b && validMediaTypes.includes(b.media_type)) {
          sets.push('media_type = ?');
          vals.push(b.media_type);
        }
        if ('is_public' in b) {
          sets.push('is_public = ?');
          vals.push(normalizeTriStatePublic(b.is_public));
        }
        if (sets.length) {
          vals.push(mediaId);
          db.prepare(`UPDATE media SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
        }

        if (personId) {
          const personExists = db.prepare('SELECT id FROM persons WHERE id = ?').get(personId);
          if (!personExists) {
            throw Object.assign(new Error('Person not found'), { status: 404 });
          }
          const linkExists = db.prepare('SELECT 1 FROM person_media WHERE person_id = ? AND media_id = ?').get(personId, mediaId);
          const role = ('role' in b && validRoles.includes(b.role)) ? b.role : null;
          const linkCaption = ('link_caption' in b) ? String(b.link_caption ?? '').trim()
            : ('person_caption' in b ? String(b.person_caption ?? '').trim() : null);

          if (!linkExists && (role !== null || linkCaption !== null || 'is_primary' in b)) {
            db.prepare(`
              INSERT INTO person_media (person_id, media_id, is_primary, role, caption)
              VALUES (?, ?, 0, ?, ?)
            `).run(personId, mediaId, role || 'photo', linkCaption || '');
          } else if (linkExists) {
            const pmSets = [];
            const pmVals = [];
            if (role !== null) { pmSets.push('role = ?'); pmVals.push(role); }
            if (linkCaption !== null) { pmSets.push('caption = ?'); pmVals.push(linkCaption); }
            if (pmSets.length) {
              pmVals.push(personId, mediaId);
              db.prepare(`UPDATE person_media SET ${pmSets.join(', ')} WHERE person_id = ? AND media_id = ?`).run(...pmVals);
            }
          }

          if ('is_primary' in b) {
            if (b.is_primary) {
              db.prepare('UPDATE person_media SET is_primary = 0 WHERE person_id = ?').run(personId);
              db.prepare('UPDATE person_media SET is_primary = 1 WHERE person_id = ? AND media_id = ?').run(personId, mediaId);
              db.prepare('UPDATE persons SET profile_media_id = ? WHERE id = ?').run(mediaId, personId);
            } else {
              db.prepare('UPDATE person_media SET is_primary = 0 WHERE person_id = ? AND media_id = ?').run(personId, mediaId);
              db.prepare('UPDATE persons SET profile_media_id = NULL WHERE id = ? AND profile_media_id = ?').run(personId, mediaId);
            }
          } else {
            db.prepare("UPDATE persons SET updated_at = datetime('now') WHERE id = ?").run(personId);
          }
        }
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }

      invalidateCaches();
      return sendJson(res, 200, {
        media: getMediaDetail(mediaId),
        person: personId ? getPersonDetail(personId) : null,
      });
    }

    if (m && method === 'DELETE') {
      const mediaId = Number(m[1]);
      const row = db.prepare('SELECT id, file_path, thumb_path FROM media WHERE id = ?').get(mediaId);
      if (!row) return sendError(res, 404, 'Media not found');

      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('UPDATE persons SET profile_media_id = NULL WHERE profile_media_id = ?').run(mediaId);
        db.prepare('UPDATE evidence SET media_id = NULL WHERE media_id = ?').run(mediaId);
        db.prepare('DELETE FROM person_media WHERE media_id = ?').run(mediaId);
        db.prepare('DELETE FROM media WHERE id = ?').run(mediaId);
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }

      // Safely remove file + thumbnail from disk only if no other media row references them
      let deletedFile = false;
      let deletedThumb = false;
      if (row.file_path) {
        const stillUsed = db.prepare('SELECT 1 FROM media WHERE file_path = ? LIMIT 1').get(row.file_path);
        if (!stillUsed) {
          const absMedia = safeResolve(MEDIA_DIR, row.file_path);
          if (absMedia && absMedia !== MEDIA_DIR && fs.existsSync(absMedia)) {
            try { fs.unlinkSync(absMedia); deletedFile = true; } catch {}
          }
        }
      }
      if (row.thumb_path) {
        const stillUsedThumb = db.prepare('SELECT 1 FROM media WHERE thumb_path = ? LIMIT 1').get(row.thumb_path);
        if (!stillUsedThumb) {
          const absThumb = safeResolve(THUMBS_DIR, row.thumb_path);
          if (absThumb && absThumb !== THUMBS_DIR && fs.existsSync(absThumb)) {
            try { fs.unlinkSync(absThumb); deletedThumb = true; } catch {}
          }
        }
      }
      invalidateCaches();
      return sendJson(res, 200, { ok: true, deleted_id: mediaId, deleted_file: deletedFile, deleted_thumb: deletedThumb });
    }

    // Tag person on media
    m = pathname.match(/^\/api\/media\/(\d+)\/tags$/);
    if (m && method === 'GET') {
      if (role === 'public') {
        if (!(await applyPublicThrottle(publicApiThrottle, clientIpBucket, req, res))) return;
      }
      const mediaId = Number(m[1]);
      const snap = role === 'public' ? getPrivacySnap().snap : null;
      const detail = getMediaDetail(mediaId, role, snap);
      if (!detail) return sendError(res, 404, 'Media not found');
      return sendJson(res, 200, { media_id: mediaId, tagged_persons: detail.tagged_persons });
    }
    if (m && method === 'POST') {
      const mediaId = Number(m[1]);
      if (!db.prepare('SELECT id FROM media WHERE id = ?').get(mediaId)) {
        return sendError(res, 404, 'Media not found');
      }
      const b = await readJsonBody(req);
      const personId = Number(b.person_id);
      if (!personId || !db.prepare('SELECT id FROM persons WHERE id = ?').get(personId)) {
        return sendError(res, 404, 'Person not found');
      }
      const role = ['portrait', 'photo', 'document', 'headstone', 'other'].includes(b.role) ? b.role : 'photo';
      const isPrimary = b.is_primary ? 1 : 0;
      const linkCaption = String(b.caption || '').trim();

      db.exec('BEGIN IMMEDIATE');
      try {
        if (isPrimary) {
          db.prepare('UPDATE person_media SET is_primary = 0 WHERE person_id = ?').run(personId);
        }
        db.prepare(`
          INSERT INTO person_media (person_id, media_id, is_primary, role, caption)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(person_id, media_id) DO UPDATE SET
            is_primary = CASE WHEN excluded.is_primary = 1 THEN 1 ELSE person_media.is_primary END,
            role = excluded.role,
            caption = COALESCE(NULLIF(excluded.caption, ''), person_media.caption)
        `).run(personId, mediaId, isPrimary, role, linkCaption);
        if (isPrimary) {
          db.prepare('UPDATE persons SET profile_media_id = ? WHERE id = ?').run(mediaId, personId);
        }
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }
      invalidateCaches();
      return sendJson(res, 201, { media: getMediaDetail(mediaId), person: getPersonDetail(personId) });
    }

    // Untag person from media
    m = pathname.match(/^\/api\/media\/(\d+)\/tags\/(\d+)$/);
    if (m && method === 'DELETE') {
      const mediaId = Number(m[1]);
      const personId = Number(m[2]);
      if (!db.prepare('SELECT id FROM media WHERE id = ?').get(mediaId)) {
        return sendError(res, 404, 'Media not found');
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('DELETE FROM person_media WHERE media_id = ? AND person_id = ?').run(mediaId, personId);
        db.prepare('UPDATE persons SET profile_media_id = NULL WHERE id = ? AND profile_media_id = ?').run(personId, mediaId);
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }
      invalidateCaches();
      return sendJson(res, 200, { ok: true, media: getMediaDetail(mediaId) });
    }

    // Add evidence to person (with optional media upload)
    m = pathname.match(/^\/api\/persons\/(\d+)\/evidence$/);
    if (m && method === 'POST') {
      const personId = Number(m[1]);
      if (!db.prepare('SELECT id FROM persons WHERE id = ?').get(personId)) {
        return sendError(res, 404, 'Person not found');
      }
      const b = await readJsonBody(req, MAX_UPLOAD_BODY_BYTES);
      const cleanUrl = validateHttpUrl(b.url, 'url');
      let mediaId = b.media_id || null;
      if (b.file_base64) {
        const mediaRow = await saveBase64Media({
          file_base64: b.file_base64,
          filename: b.filename || 'evidence.bin',
          title: b.title || b.filename || 'Evidence document',
          media_type: 'document',
        });
        mediaId = mediaRow.id;
      }
      const title = (b.title || b.repository || cleanUrl || b.filename || 'Untitled evidence').trim();
      const validTypes = ['civil_record', 'church_record', 'census', 'newspaper', 'grave', 'photo', 'website', 'tree_reference', 'oral', 'document', 'record', 'other'];
      const evType = validTypes.includes(b.evidence_type) ? b.evidence_type : 'record';
      const conf = ['high', 'medium', 'low', 'unverified'].includes(b.confidence) ? b.confidence : 'medium';
      const evIsPublic = normalizeTriStatePublic(b.is_public);

      db.exec('BEGIN IMMEDIATE');
      try {
        const evInfo = db.prepare(`
          INSERT INTO evidence (title, evidence_type, repository, citation, url, media_id, event_date, transcription, notes, confidence, is_public)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          title, evType, b.repository || '', b.citation || '', cleanUrl,
          mediaId, b.event_date || '', b.transcription || '', b.notes || '', conf, evIsPublic
        );
        db.prepare(`
          INSERT OR IGNORE INTO person_evidence (person_id, evidence_id, event_id, claim, notes)
          VALUES (?, ?, ?, ?, ?)
        `).run(personId, evInfo.lastInsertRowid, b.event_id || null, b.claim || '', b.link_notes || '');
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }

      invalidateCaches();
      return sendJson(res, 201, getPersonDetail(personId));
    }

    // Update evidence item (including Admin is_public toggle)
    m = pathname.match(/^\/api\/evidence\/(\d+)$/);
    if (m && method === 'PATCH') {
      const evId = Number(m[1]);
      if (!db.prepare('SELECT id FROM evidence WHERE id = ?').get(evId)) {
        return sendError(res, 404, 'Evidence not found');
      }
      const b = await readJsonBody(req);
      const validTypes = ['civil_record', 'church_record', 'census', 'newspaper', 'grave', 'photo', 'website', 'tree_reference', 'oral', 'document', 'record', 'other'];
      const validConfs = ['high', 'medium', 'low', 'unverified'];
      const sets = [];
      const vals = [];
      for (const k of ['title', 'repository', 'citation', 'event_date', 'transcription', 'notes']) {
        if (k in b) {
          sets.push(`${k} = ?`);
          vals.push(String(b[k] ?? '').trim());
        }
      }
      if ('url' in b) {
        sets.push('url = ?');
        vals.push(validateHttpUrl(b.url, 'url'));
      }
      if ('evidence_type' in b && validTypes.includes(b.evidence_type)) {
        sets.push('evidence_type = ?');
        vals.push(b.evidence_type);
      }
      if ('confidence' in b && validConfs.includes(b.confidence)) {
        sets.push('confidence = ?');
        vals.push(b.confidence);
      }
      if ('is_public' in b) {
        sets.push('is_public = ?');
        vals.push(normalizeTriStatePublic(b.is_public));
      }
      if (sets.length) {
        db.exec('BEGIN IMMEDIATE');
        try {
          vals.push(evId);
          db.prepare(`UPDATE evidence SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
          db.exec('COMMIT');
        } catch (err) {
          try { db.exec('ROLLBACK'); } catch {}
          throw err;
        }
      }
      if (sets.length) invalidateCaches();
      const updated = db.prepare('SELECT * FROM evidence WHERE id = ?').get(evId);
      return sendJson(res, 200, { ok: true, evidence: updated });
    }

    // Delete evidence link
    m = pathname.match(/^\/api\/person-evidence\/(\d+)$/);
    if (m && method === 'DELETE') {
      db.prepare('DELETE FROM person_evidence WHERE id = ?').run(Number(m[1]));
      invalidateCaches();
      return sendJson(res, 200, { ok: true });
    }

    // Add event to person
    m = pathname.match(/^\/api\/persons\/(\d+)\/events$/);
    if (m && method === 'POST') {
      const personId = Number(m[1]);
      const b = await readJsonBody(req);
      const ey = b.event_year ?? parseYear(b.event_date);
      db.prepare(`
        INSERT INTO events (person_id, event_type, event_date, event_year, place, value, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(personId, (b.event_type || 'EVEN').toUpperCase(), b.event_date || '', ey, b.place || '', b.value || '', b.notes || '');
      invalidateCaches();
      return sendJson(res, 201, getPersonDetail(personId));
    }

    m = pathname.match(/^\/api\/events\/(\d+)$/);
    if (m && method === 'PATCH') {
      const eventId = Number(m[1]);
      const existing = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
      if (!existing) return sendError(res, 404, 'Event not found');
      const b = await readJsonBody(req);
      const evType = b.event_type ? String(b.event_type).trim().toUpperCase() : existing.event_type;
      const evDate = 'event_date' in b ? String(b.event_date ?? '').trim() : existing.event_date;
      const evYear = 'event_year' in b ? b.event_year : ('event_date' in b ? parseYear(evDate) : existing.event_year);
      const place = 'place' in b ? String(b.place ?? '').trim() : existing.place;
      const value = 'value' in b ? String(b.value ?? '').trim() : existing.value;
      const notes = 'notes' in b ? String(b.notes ?? '').trim() : existing.notes;
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare(`
          UPDATE events SET event_type = ?, event_date = ?, event_year = ?, place = ?, value = ?, notes = ?
          WHERE id = ?
        `).run(evType, evDate, evYear, place, value, notes, eventId);
        if (existing.person_id) {
          db.prepare("UPDATE persons SET updated_at = datetime('now') WHERE id = ?").run(existing.person_id);
        }
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }
      invalidateCaches();
      return sendJson(res, 200, existing.person_id ? getPersonDetail(existing.person_id) : { ok: true });
    }
    if (m && method === 'DELETE') {
      const eventId = Number(m[1]);
      const existing = db.prepare('SELECT person_id FROM events WHERE id = ?').get(eventId);
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('DELETE FROM events WHERE id = ?').run(eventId);
        if (existing && existing.person_id) {
          db.prepare("UPDATE persons SET updated_at = datetime('now') WHERE id = ?").run(existing.person_id);
        }
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }
      invalidateCaches();
      return sendJson(res, 200, { ok: true });
    }

    // Remarks & Stories CRUD
    m = pathname.match(/^\/api\/persons\/(\d+)\/remarks$/);
    if (m && method === 'POST') {
      const personId = Number(m[1]);
      const b = await readJsonBody(req);
      const body = String(b.body ?? '').trim();
      if (!body) return sendError(res, 400, 'Remark body is required');
      const title = String(b.title ?? '').trim();
      const category = (b.category === undefined || b.category === null || b.category === '')
        ? 'story'
        : String(b.category).trim();
      if (!VALID_REMARK_CATEGORIES.includes(category)) {
        return sendError(res, 400, `Invalid category; expected one of: ${VALID_REMARK_CATEGORIES.join(', ')}`);
      }
      const sourceLabel = String(b.source_label ?? '').trim();
      const sourceUrl = validateHttpUrl(b.source_url, 'source_url');

      let evidenceId = null;
      if (b.evidence_id !== undefined && b.evidence_id !== null && b.evidence_id !== '') {
        evidenceId = Number(b.evidence_id);
        if (!Number.isInteger(evidenceId) || evidenceId <= 0) {
          return sendError(res, 400, 'Invalid evidence_id');
        }
      }
      let sortOrder = 0;
      if (b.sort_order !== undefined && b.sort_order !== null && b.sort_order !== '') {
        sortOrder = Number(b.sort_order);
        if (!Number.isInteger(sortOrder)) {
          return sendError(res, 400, 'Invalid sort_order');
        }
      }

      const isPublicRemark = ('is_public' in b) ? (b.is_public ? 1 : 0) : 1;
      let insertedId;
      db.exec('BEGIN IMMEDIATE');
      try {
        if (!db.prepare('SELECT id FROM persons WHERE id = ?').get(personId)) {
          throw Object.assign(new Error('Person not found'), { status: 404 });
        }
        if (evidenceId !== null && !db.prepare('SELECT id FROM evidence WHERE id = ?').get(evidenceId)) {
          throw Object.assign(new Error('Evidence record not found'), { status: 400 });
        }
        const info = db.prepare(`
          INSERT INTO person_remarks (person_id, title, body, category, source_label, source_url, evidence_id, sort_order, is_public)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(personId, title, body, category, sourceLabel, sourceUrl, evidenceId, sortOrder, isPublicRemark);
        insertedId = Number(info.lastInsertRowid);
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }

      invalidateCaches();
      return sendJson(res, 201, {
        ok: true,
        remark: getRemarkById(insertedId),
        person: getPersonDetail(personId),
      });
    }

    m = pathname.match(/^\/api\/remarks\/(\d+)$/);
    if (m && method === 'PATCH') {
      const remarkId = Number(m[1]);
      const b = await readJsonBody(req);

      const sets = [];
      const vals = [];
      let checkEvidenceId = null;

      if ('title' in b) {
        sets.push('title = ?');
        vals.push(String(b.title ?? '').trim());
      }
      if ('body' in b) {
        const body = String(b.body ?? '').trim();
        if (!body) return sendError(res, 400, 'Remark body cannot be empty');
        sets.push('body = ?');
        vals.push(body);
      }
      if ('category' in b) {
        const category = String(b.category ?? '').trim();
        if (!VALID_REMARK_CATEGORIES.includes(category)) {
          return sendError(res, 400, `Invalid category; expected one of: ${VALID_REMARK_CATEGORIES.join(', ')}`);
        }
        sets.push('category = ?');
        vals.push(category);
      }
      if ('source_label' in b) {
        sets.push('source_label = ?');
        vals.push(String(b.source_label ?? '').trim());
      }
      if ('source_url' in b) {
        sets.push('source_url = ?');
        vals.push(validateHttpUrl(b.source_url, 'source_url'));
      }
      if ('evidence_id' in b) {
        if (b.evidence_id === null || b.evidence_id === undefined || b.evidence_id === '') {
          sets.push('evidence_id = NULL');
        } else {
          const evId = Number(b.evidence_id);
          if (!Number.isInteger(evId) || evId <= 0) {
            return sendError(res, 400, 'Invalid evidence_id');
          }
          checkEvidenceId = evId;
          sets.push('evidence_id = ?');
          vals.push(evId);
        }
      }
      if ('sort_order' in b) {
        const so = Number(b.sort_order);
        if (!Number.isInteger(so)) {
          return sendError(res, 400, 'Invalid sort_order');
        }
        sets.push('sort_order = ?');
        vals.push(so);
      }
      if ('is_public' in b) {
        sets.push('is_public = ?');
        vals.push(b.is_public ? 1 : 0);
      }

      let personId;
      db.exec('BEGIN IMMEDIATE');
      try {
        const existing = db.prepare('SELECT id, person_id FROM person_remarks WHERE id = ?').get(remarkId);
        if (!existing) {
          throw Object.assign(new Error('Remark not found'), { status: 404 });
        }
        personId = existing.person_id;
        if (checkEvidenceId !== null && !db.prepare('SELECT id FROM evidence WHERE id = ?').get(checkEvidenceId)) {
          throw Object.assign(new Error('Evidence record not found'), { status: 400 });
        }
        if (sets.length) {
          vals.push(remarkId);
          db.prepare(`UPDATE person_remarks SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
        }
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }

      invalidateCaches();
      return sendJson(res, 200, {
        ok: true,
        remark: getRemarkById(remarkId),
        person: getPersonDetail(personId),
      });
    }

    if (m && method === 'DELETE') {
      const remarkId = Number(m[1]);
      let personId;
      db.exec('BEGIN IMMEDIATE');
      try {
        const existing = db.prepare('SELECT id, person_id FROM person_remarks WHERE id = ?').get(remarkId);
        if (!existing) {
          throw Object.assign(new Error('Remark not found'), { status: 404 });
        }
        personId = existing.person_id;
        db.prepare('DELETE FROM person_remarks WHERE id = ?').run(remarkId);
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }

      invalidateCaches();
      return sendJson(res, 200, {
        ok: true,
        deleted_id: remarkId,
        person: getPersonDetail(personId),
      });
    }

    // Static files from public/
    if (method === 'GET' || method === 'HEAD') {
      const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
      const target = safeResolve(PUBLIC_DIR, rel);
      if (!target) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store' }); res.end('Forbidden'); return; }
      const isImmutableVendor = /^vendor\/pixi-[^/]+\.mjs$/.test(rel);
      const hasCurrentAssetHash = rel !== 'index.html' && urlObj.searchParams.get('v') === STATIC_ASSET_HASH;
      const cacheControl = (isImmutableVendor || hasCurrentAssetHash)
        ? 'public, max-age=31536000, immutable'
        : 'no-cache';
      let transform = null;
      if (rel === 'index.html') {
        transform = (buf) => Buffer.from(
          buf.toString('utf8')
            .replace('href="/styles.css"', `href="/styles.css?v=${STATIC_ASSET_HASH}"`)
            .replace('src="/app.js"', `src="/app.js?v=${STATIC_ASSET_HASH}"`),
          'utf8'
        );
      } else if (/^[^/]+\.js$/.test(rel)) {
        transform = (buf) => Buffer.from(
          buf.toString('utf8')
            .replace(/(from\s+['"]\.\/[A-Za-z0-9_-]+\.js)(['"])/g, `$1?v=${STATIC_ASSET_HASH}$2`),
          'utf8'
        );
      }
      const extraHeaders = rel === 'index.html' ? { Link: DISCOVERY_LINK_HEADER } : {};
      return await serveFile(req, res, target, cacheControl, extraHeaders, { compress: true, transform });
    }

    sendError(res, 404, 'Not found');
  } catch (err) {
    const status = Number(err.status) || 500;
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.url} -> ${status}:`, err.message);
    if (!res.headersSent) {
      applySecurityHeaders(req, res, { isMedia: false });
      const safeMessage = status >= 500 ? 'Internal server error' : (err.message || 'Request failed');
      sendError(res, status, safeMessage, { code: err.code, headers: err.headers || {} });
    } else if (!res.destroyed) {
      res.destroy();
    }
  }
});

// Hardened HTTP timeouts & socket cap against Slowloris / connection hoarding
server.headersTimeout = Math.max(2000, Number(process.env.HTTP_HEADERS_TIMEOUT_MS || 10_000));
server.requestTimeout = Math.max(5000, Number(process.env.HTTP_REQUEST_TIMEOUT_MS || 30_000));
server.keepAliveTimeout = Math.max(1000, Number(process.env.HTTP_KEEPALIVE_TIMEOUT_MS || 5_000));
server.maxHeadersCount = Math.max(32, Number(process.env.HTTP_MAX_HEADERS_COUNT || 64));
server.maxConnections = Math.max(32, Number(process.env.MAX_CONNECTIONS || 256));

server.listen(PORT, HOST, () => {
  console.log(`Maartens Archief server listening on http://${HOST}:${PORT}`);
});

function shutdown(sig) {
  console.log(`Received ${sig}, shutting down cleanly...`);
  server.close(() => {
    try { auth.close(); } catch {}
    try { db.close(); } catch {}
    process.exit(0);
  });
  setTimeout(() => {
    try { auth.close(); } catch {}
    try { db.close(); } catch {}
    process.exit(0);
  }, 5000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
