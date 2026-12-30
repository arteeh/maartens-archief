import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite';

const execFileAsync = promisify(execFile);

const ROOT_DIR = path.dirname(new URL(import.meta.url).pathname);
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT_DIR, 'data');
const MEDIA_DIR = path.join(DATA_DIR, 'media');
const THUMBS_DIR = path.join(DATA_DIR, 'thumbs');
const CROP_CACHE_DIR = path.join(DATA_DIR, 'cache', 'crops');
const MAX_CROP_CACHE_MB = Math.max(1, Number(process.env.MAX_CROP_CACHE_MB || 128));
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'family.db');
const SCHEMA_PATH = path.join(ROOT_DIR, 'schema.sql');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 8450);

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

// Idempotent migration: non-destructive normalized crop columns on person_media
{
  const pmCols = new Set(db.prepare('PRAGMA table_info(person_media)').all().map(c => c.name));
  for (const col of ['crop_x', 'crop_y', 'crop_w', 'crop_h']) {
    if (!pmCols.has(col)) {
      db.exec(`ALTER TABLE person_media ADD COLUMN ${col} REAL;`);
    }
  }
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

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

function safeResolve(baseDir, relPath) {
  const decoded = decodeURIComponent(relPath.replace(/^\/+/, ''));
  const resolved = path.resolve(baseDir, decoded);
  if (!resolved.startsWith(baseDir + path.sep) && resolved !== baseDir) {
    return null;
  }
  return resolved;
}

function serveFile(res, filePath, cacheControl = 'no-cache') {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
    res.writeHead(200, {
      'Content-Type': mimeFor(filePath),
      'Content-Length': stat.size,
      'Cache-Control': cacheControl,
      'ETag': etag,
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

async function readJsonBody(req, maxBytes = 50 * 1024 * 1024) {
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
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Invalid JSON body'), { status: 400 });
  }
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

async function saveBase64Media({ file_base64, filename, title = '', caption = '', media_type = '', date_taken = '', place = '', source_url = '' }) {
  const rawBase64 = String(file_base64).includes(',')
    ? String(file_base64).split(',').pop()
    : String(file_base64);
  const buf = Buffer.from(rawBase64, 'base64');
  if (!buf.length) throw Object.assign(new Error('Empty file'), { status: 400 });

  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  const existing = db.prepare('SELECT * FROM media WHERE sha256 = ? LIMIT 1').get(sha256);
  if (existing) return existing;

  const cleanExt = (path.extname(filename || '') || '.bin').toLowerCase().replace(/[^.a-z0-9]/g, '') || '.bin';
  const baseStem = path.basename(filename || 'file', path.extname(filename || ''))
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .slice(0, 40) || 'file';
  const relPath = `uploads/${sha256.slice(0, 12)}_${baseStem}${cleanExt}`;
  const absPath = path.join(MEDIA_DIR, relPath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, buf);

  const mime = mimeFor(relPath);
  const validMediaTypes = ['photo', 'document', 'audio', 'video', 'other'];
  const autoType = mime.startsWith('image/') ? 'photo'
    : mime === 'application/pdf' ? 'document'
    : mime.startsWith('audio/') ? 'audio'
    : mime.startsWith('video/') ? 'video'
    : 'other';
  const inferredType = validMediaTypes.includes(media_type) ? media_type : autoType;
  let thumbRel = '';
  if (mime.startsWith('image/') && !mime.includes('svg')) {
    thumbRel = await generateThumb(absPath, `uploads/${sha256.slice(0, 12)}_${baseStem}.jpg`);
  }

  const info = db.prepare(`
    INSERT INTO media (file_path, thumb_path, media_type, mime_type, title, caption, date_taken, place, source_url, sha256, file_size)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(relPath, thumbRel, inferredType, mime, title || filename || '', caption || '', date_taken || '', place || '', source_url || '', sha256, buf.length);

  return db.prepare('SELECT * FROM media WHERE id = ?').get(info.lastInsertRowid);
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
      COALESCE((SELECT MAX(id) FROM events), 0) AS max_ev
  `).get();
  const sig = `${dv.data_version}:${stats.persons}:${stats.families}:${stats.media}:${stats.evidence}:${stats.remarks}:${stats.max_p}:${stats.max_f}:${stats.max_e}:${stats.max_pr}:${stats.max_pr_id}:${stats.max_pm}:${stats.crop_cnt}:${stats.crop_sig}:${stats.media_dates}:${stats.fam_sig}:${stats.max_fc}:${stats.fc_sig}:${stats.max_pe}:${stats.max_ev}`;
  return {
    version: sig,
    stats: {
      persons: stats.persons,
      families: stats.families,
      media: stats.media,
      evidence: stats.evidence,
      remarks: stats.remarks,
    },
  };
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

function getTreeData() {
  const persons = db.prepare(`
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
  `).all().map(p => {
    const urls = mediaUrls(p.primary_file_path, p.primary_thumb_path);
    const cropUrl = buildCropUrl(p.primary_media_id, p, 256);
    return {
      id: p.id,
      geni_id: p.geni_id,
      given_name: p.given_name,
      surname: p.surname,
      married_name: p.married_name,
      nickname: p.nickname,
      suffix: p.suffix,
      display_name: computeDisplayName(p),
      sex: p.sex,
      is_living: !!p.is_living,
      birth_date: p.birth_date,
      birth_year: p.birth_year,
      birth_place: p.birth_place,
      death_date: p.death_date,
      death_year: p.death_year,
      death_place: p.death_place,
      occupation: p.occupation,
      primary_media_id: p.primary_media_id || null,
      crop_x: p.crop_x ?? null,
      crop_y: p.crop_y ?? null,
      crop_w: p.crop_w ?? null,
      crop_h: p.crop_h ?? null,
      thumb_url: cropUrl || urls.thumb_url,
      photo_url: urls.photo_url,
      media_count: p.media_count,
      evidence_count: p.evidence_count,
      remarks_count: p.remarks_count,
    };
  });

  const families = db.prepare(`
    SELECT id, geni_id, partner1_id, partner2_id, relation_type,
           marriage_date, marriage_year, marriage_place,
           divorce_date, divorce_year
    FROM families
    ORDER BY id ASC
  `).all();

  const children = db.prepare(`
    SELECT fc.family_id, fc.child_id, fc.relationship, fc.sort_order
    FROM family_children fc
    LEFT JOIN persons p ON p.id = fc.child_id
    ORDER BY fc.family_id ASC,
             CASE WHEN p.birth_year IS NULL THEN 1 ELSE 0 END ASC,
             p.birth_year ASC,
             fc.sort_order ASC,
             fc.child_id ASC
  `).all();

  const altNames = db.prepare('SELECT person_id, full_name FROM person_names').all();
  const altByPerson = new Map();
  for (const row of altNames) {
    let arr = altByPerson.get(row.person_id);
    if (!arr) { arr = []; altByPerson.set(row.person_id, arr); }
    arr.push(row.full_name);
  }
  for (const p of persons) {
    const alts = altByPerson.get(p.id);
    if (alts) p.alt_names = alts;
  }

  const ver = getDbVersion();
  return {
    version: ver.version,
    stats: ver.stats,
    root_person_id: getRootPersonId(),
    persons,
    families,
    children,
  };
}

function miniPerson(id) {
  if (!id) return null;
  const p = db.prepare(`
    SELECT p.id, p.given_name, p.surname, p.married_name, p.nickname, p.display_name,
           p.sex, p.is_living, p.birth_year, p.death_year,
           COALESCE(m1.id, m2.id) AS primary_media_id,
           COALESCE(m1.file_path, m2.file_path) AS fp,
           CASE WHEN m1.id IS NOT NULL THEN m1.thumb_path ELSE m2.thumb_path END AS tp,
           pmc.crop_x, pmc.crop_y, pmc.crop_w, pmc.crop_h
    FROM persons p
    LEFT JOIN media m1 ON m1.id = p.profile_media_id
    LEFT JOIN media m2 ON m2.id = (
      SELECT pm.media_id FROM person_media pm JOIN media mm ON mm.id = pm.media_id
      WHERE pm.person_id = p.id AND mm.media_type = 'photo'
      ORDER BY pm.is_primary DESC, pm.sort_order ASC LIMIT 1
    )
    LEFT JOIN person_media pmc ON pmc.person_id = p.id AND pmc.media_id = COALESCE(m1.id, m2.id)
    WHERE p.id = ?
  `).get(id);
  if (!p) return null;
  const urls = mediaUrls(p.fp, p.tp);
  const cropUrl = buildCropUrl(p.primary_media_id, p, 160);
  return {
    id: p.id,
    display_name: computeDisplayName(p),
    given_name: p.given_name,
    surname: p.surname,
    nickname: p.nickname,
    sex: p.sex,
    is_living: !!p.is_living,
    birth_year: p.birth_year,
    death_year: p.death_year,
    thumb_url: cropUrl || urls.thumb_url,
  };
}

function getMediaDetail(mediaId) {
  const m = db.prepare('SELECT * FROM media WHERE id = ?').get(mediaId);
  if (!m) return null;
  const urls = mediaUrls(m.file_path, m.thumb_path);
  const tagged = db.prepare(`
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
  `).all(mediaId).map(t => ({
    ...t,
    is_primary: !!t.is_primary,
    crop_url: buildCropUrl(mediaId, t, 256),
  }));
  const evCount = db.prepare('SELECT COUNT(*) AS c FROM evidence WHERE media_id = ?').get(mediaId).c;
  return {
    ...m,
    url: urls.photo_url,
    thumb_url: urls.thumb_url,
    tagged_persons: tagged,
    evidence_count: evCount,
  };
}

function getFamilyDetail(familyId) {
  const f = db.prepare('SELECT * FROM families WHERE id = ?').get(familyId);
  if (!f) return null;
  const childRows = db.prepare(`
    SELECT fc.child_id, fc.relationship, fc.sort_order
    FROM family_children fc
    LEFT JOIN persons p ON p.id = fc.child_id
    WHERE fc.family_id = ?
    ORDER BY CASE WHEN p.birth_year IS NULL THEN 1 ELSE 0 END, p.birth_year ASC, fc.sort_order ASC, fc.child_id ASC
  `).all(f.id);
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

function getPersonDetail(id) {
  const person = db.prepare('SELECT * FROM persons WHERE id = ?').get(id);
  if (!person) return null;

  const alt_names = db.prepare('SELECT * FROM person_names WHERE person_id = ? ORDER BY id ASC').all(id);
  const events = db.prepare(`
    SELECT * FROM events
    WHERE person_id = ?
    ORDER BY CASE WHEN event_year IS NULL THEN 1 ELSE 0 END, event_year ASC, id ASC
  `).all(id);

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

  const parents = parentLinks.map(pl => ({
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
  }));

  // Siblings (sharing either parent or same parent family)
  const parentIds = new Set();
  const parentFamIds = new Set();
  for (const pl of parentLinks) {
    parentFamIds.add(pl.family_id);
    if (pl.partner1_id) parentIds.add(pl.partner1_id);
    if (pl.partner2_id) parentIds.add(pl.partner2_id);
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
      if (!siblingMap.has(r.child_id)) {
        const mp = miniPerson(r.child_id);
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

  const spouses = famRows.map(f => {
    const otherId = f.partner1_id === id ? f.partner2_id : f.partner1_id;
    const childRows = db.prepare(`
      SELECT fc.child_id, fc.relationship, fc.sort_order
      FROM family_children fc
      LEFT JOIN persons p ON p.id = fc.child_id
      WHERE fc.family_id = ?
      ORDER BY CASE WHEN p.birth_year IS NULL THEN 1 ELSE 0 END, p.birth_year ASC, fc.sort_order ASC, fc.child_id ASC
    `).all(f.id);
    return {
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
    };
  });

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

  const media = mediaRows.map(m => {
    const urls = mediaUrls(m.file_path, m.thumb_path);
    const cropUrl = buildCropUrl(m.id, m, 256);
    // Also fetch tagged people (with their face crop boxes!) and evidence refs for this media item
    const tagged = db.prepare(`
      SELECT p.id, COALESCE(NULLIF(p.display_name,''), TRIM(p.given_name || ' ' || p.surname)) AS name,
             pm.role,
             CASE WHEN p.profile_media_id = pm.media_id THEN 1 ELSE pm.is_primary END AS is_primary,
             pm.crop_x, pm.crop_y, pm.crop_w, pm.crop_h
      FROM person_media pm JOIN persons p ON p.id = pm.person_id
      WHERE pm.media_id = ?
      ORDER BY is_primary DESC, p.id ASC
    `).all(m.id).map(t => ({
      ...t,
      is_primary: !!t.is_primary,
      crop_url: buildCropUrl(m.id, t, 256),
    }));
    const evCount = db.prepare('SELECT COUNT(*) AS c FROM evidence WHERE media_id = ?').get(m.id).c;
    const isPrim = person.profile_media_id ? (m.id === person.profile_media_id) : !!m.is_primary;
    return {
      ...m,
      is_primary: isPrim,
      url: urls.photo_url,
      thumb_url: urls.thumb_url,
      crop_url: cropUrl,
      tagged_persons: tagged,
      evidence_count: evCount,
    };
  });

  // Evidence
  const evidenceRows = db.prepare(`
    SELECT pe.id AS link_id, pe.event_id, pe.claim, pe.notes AS link_notes,
           e.id, e.title, e.evidence_type, e.repository, e.citation, e.url,
           e.media_id, e.event_date, e.transcription, e.notes, e.confidence,
           m.file_path AS media_file_path, m.thumb_path AS media_thumb_path,
           m.mime_type AS media_mime_type, m.title AS media_title
    FROM person_evidence pe
    JOIN evidence e ON e.id = pe.evidence_id
    LEFT JOIN media m ON m.id = e.media_id
    WHERE pe.person_id = ?
    ORDER BY CASE e.confidence WHEN 'high' THEN 0 WHEN 'medium' THEN 1 WHEN 'low' THEN 2 ELSE 3 END, e.id ASC
  `).all(id);

  const evidence = evidenceRows.map(r => {
    const urls = mediaUrls(r.media_file_path, r.media_thumb_path);
    return {
      ...r,
      media_url: urls.photo_url,
      media_thumb_url: urls.thumb_url,
    };
  });

  // Remarks & Stories
  const remarks = db.prepare(`
    SELECT r.id, r.person_id, r.title, r.body, r.category,
           r.source_label, r.source_url, r.evidence_id, r.sort_order,
           r.created_at, r.updated_at,
           e.title AS evidence_title,
           e.url AS evidence_url,
           e.repository AS evidence_repository
    FROM person_remarks r
    LEFT JOIN evidence e ON e.id = r.evidence_id
    WHERE r.person_id = ?
    ORDER BY r.sort_order ASC, r.id ASC
  `).all(id);

  const primaryMedia = media.find(m => m.id === person.profile_media_id)
    || media.find(m => m.is_primary && m.media_type === 'photo')
    || media.find(m => m.media_type === 'photo')
    || null;

  return {
    person: {
      ...person,
      is_living: !!person.is_living,
      computed_display_name: computeDisplayName(person),
      primary_media_id: primaryMedia ? primaryMedia.id : null,
      crop_x: primaryMedia ? (primaryMedia.crop_x ?? null) : null,
      crop_y: primaryMedia ? (primaryMedia.crop_y ?? null) : null,
      crop_w: primaryMedia ? (primaryMedia.crop_w ?? null) : null,
      crop_h: primaryMedia ? (primaryMedia.crop_h ?? null) : null,
      photo_url: primaryMedia ? primaryMedia.url : null,
      thumb_url: primaryMedia ? (primaryMedia.crop_url || primaryMedia.thumb_url) : null,
    },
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
  if (!/^https?:\/\/\S+$/i.test(str)) {
    throw Object.assign(new Error(`${fieldName} must start with http:// or https://`), { status: 400 });
  }
  return str;
}

function getRemarkById(id) {
  return db.prepare(`
    SELECT r.id, r.person_id, r.title, r.body, r.category,
           r.source_label, r.source_url, r.evidence_id, r.sort_order,
           r.created_at, r.updated_at,
           e.title AS evidence_title,
           e.url AS evidence_url,
           e.repository AS evidence_repository
    FROM person_remarks r
    LEFT JOIN evidence e ON e.id = r.evidence_id
    WHERE r.id = ?
  `).get(id) || null;
}

// ---------- HTTP Router ----------

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;
    const method = req.method || 'GET';

    // Media & Thumbs
    if (method === 'GET' && pathname.startsWith('/media/')) {
      const target = safeResolve(MEDIA_DIR, pathname.slice('/media/'.length));
      if (!target) { res.writeHead(403); res.end('Forbidden'); return; }
      return serveFile(res, target, 'public, max-age=86400');
    }
    if (method === 'GET' && pathname.startsWith('/thumbs/')) {
      const rel = pathname.slice('/thumbs/'.length);
      const target = safeResolve(THUMBS_DIR, rel);
      if (target && fs.existsSync(target) && fs.statSync(target).isFile()) {
        return serveFile(res, target, 'public, max-age=86400');
      }
      const fallback = safeResolve(MEDIA_DIR, rel);
      if (!fallback) { res.writeHead(403); res.end('Forbidden'); return; }
      return serveFile(res, fallback, 'public, max-age=86400');
    }

    // API endpoints
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, db: DB_PATH });
    }

    if (pathname === '/api/version' && method === 'GET') {
      return sendJson(res, 200, getDbVersion());
    }

    if (pathname === '/api/tree' && method === 'GET') {
      return sendJson(res, 200, getTreeData());
    }

    if (pathname === '/api/search' && method === 'GET') {
      const q = (urlObj.searchParams.get('q') || '').trim();
      if (!q) return sendJson(res, 200, { results: [] });
      const like = `%${q}%`;
      const rows = db.prepare(`
        SELECT DISTINCT p.id, p.given_name, p.surname, p.married_name, p.nickname, p.display_name,
               p.sex, p.birth_year, p.death_year, p.birth_place, p.death_place
        FROM persons p
        LEFT JOIN person_names pn ON pn.person_id = p.id
        WHERE p.given_name LIKE ? OR p.surname LIKE ? OR p.married_name LIKE ?
           OR p.nickname LIKE ? OR p.display_name LIKE ? OR pn.full_name LIKE ?
           OR p.birth_place LIKE ? OR p.death_place LIKE ? OR p.geni_id LIKE ?
           OR (p.given_name || ' ' || p.surname) LIKE ?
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
      return sendJson(res, 200, { ok: true, root_person_id: id });
    }

    // Person detail (supports both /api/person/:id and /api/persons/:id)
    let m = pathname.match(/^\/api\/persons?\/(\d+)$/);
    if (m && method === 'GET') {
      const detail = getPersonDetail(Number(m[1]));
      if (!detail) return sendError(res, 404, 'Person not found');
      return sendJson(res, 200, detail);
    }

    // Create person
    if (pathname === '/api/persons' && method === 'POST') {
      const b = await readJsonBody(req);
      const by = b.birth_year ?? parseYear(b.birth_date);
      const dy = b.death_year ?? parseYear(b.death_date);
      const info = db.prepare(`
        INSERT INTO persons (given_name, surname, married_name, nickname, suffix, display_name, sex, is_living,
                             birth_date, birth_year, birth_place, death_date, death_year, death_place,
                             burial_date, burial_place, occupation, email, notes, geni_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        b.given_name || '', b.surname || '', b.married_name || '', b.nickname || '', b.suffix || '',
        b.display_name || '', ['M', 'F', 'X', 'U'].includes(b.sex) ? b.sex : 'U', b.is_living ? 1 : 0,
        b.birth_date || '', by, b.birth_place || '',
        b.death_date || '', dy, b.death_place || '',
        b.burial_date || '', b.burial_place || '',
        b.occupation || '', b.email || '', b.notes || '', b.geni_url || ''
      );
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
          const by = p.birth_year ?? parseYear(p.birth_date);
          const dy = p.death_year ?? parseYear(p.death_date);
          const isLiving = p.is_living !== undefined ? (p.is_living ? 1 : 0) : (dy ? 0 : 1);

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
            String(p.notes || '').trim(), String(p.geni_url || '').trim()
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
      const fam = getFamilyDetail(Number(m[1]));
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
      return sendJson(res, 200, getPersonDetail(personId));
    }

    // Upload media & attach to person
    m = pathname.match(/^\/api\/persons\/(\d+)\/media$/);
    if (m && method === 'POST') {
      const personId = Number(m[1]);
      if (!db.prepare('SELECT id FROM persons WHERE id = ?').get(personId)) {
        return sendError(res, 404, 'Person not found');
      }
      const b = await readJsonBody(req);
      if (!b.file_base64) return sendError(res, 400, 'Missing file_base64');
      const mediaRow = await saveBase64Media(b);
      const isPrimary = b.is_primary ? 1 : 0;
      const role = ['portrait', 'photo', 'document', 'headstone', 'other'].includes(b.role) ? b.role : 'photo';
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
        `).run(personId, mediaRow.id, isPrimary, role, b.caption || '');
        if (isPrimary) {
          db.prepare('UPDATE persons SET profile_media_id = ? WHERE id = ?').run(mediaRow.id, personId);
        }
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }
      return sendJson(res, 201, { ...getPersonDetail(personId), uploaded_media_id: mediaRow.id });
    }

    // Render non-destructive cropped image (cached with bounded LRU eviction)
    m = pathname.match(/^\/api\/media\/(\d+)\/crop$/);
    if (m && method === 'GET') {
      const mediaId = Number(m[1]);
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
      const size = rawSize === null ? 256 : Math.round(Number(rawSize));
      if (![x, y, w, h].every(Number.isFinite) || x < 0 || x >= 1 || y < 0 || y >= 1 || w <= 0.005 || h <= 0.005) {
        return sendError(res, 400, 'Invalid crop coordinates (expected normalized x,y,w,h in 0..1)');
      }
      if (!Number.isFinite(size) || size < 32 || size > 1024) {
        return sendError(res, 400, 'Invalid size (expected 32..1024)');
      }
      const cw = Math.min(w, 1 - x);
      const ch = Math.min(h, 1 - y);
      const cachePath = await renderCropCached(mediaRow, x, y, cw, ch, size);
      return serveFile(res, cachePath, 'public, max-age=31536000, immutable');
    }

    // Serve a person's avatar (cropped primary photo if crop exists, else thumbnail)
    m = pathname.match(/^\/api\/persons\/(\d+)\/avatar$/);
    if (m && method === 'GET') {
      const personId = Number(m[1]);
      const rawSize = urlObj.searchParams.get('size');
      const size = rawSize === null ? 256 : Math.round(Number(rawSize));
      if (!Number.isFinite(size) || size < 32 || size > 1024) {
        return sendError(res, 400, 'Invalid size (expected 32..1024)');
      }
      const row = db.prepare(`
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
      if (!row || !row.id) return sendError(res, 404, 'Avatar not found');
      if (hasValidCrop(row)) {
        const cw = Math.min(Number(row.crop_w), 1 - Number(row.crop_x));
        const ch = Math.min(Number(row.crop_h), 1 - Number(row.crop_y));
        const cachePath = await renderCropCached(row, Number(row.crop_x), Number(row.crop_y), cw, ch, size);
        return serveFile(res, cachePath, 'no-cache');
      }
      const thumbAbs = safeResolve(THUMBS_DIR, row.thumb_path || row.file_path);
      if (thumbAbs && fs.existsSync(thumbAbs)) return serveFile(res, thumbAbs, 'no-cache');
      const mediaAbs = safeResolve(MEDIA_DIR, row.file_path);
      if (mediaAbs && fs.existsSync(mediaAbs)) return serveFile(res, mediaAbs, 'no-cache');
      return sendError(res, 404, 'Avatar file missing');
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
      return sendJson(res, 200, { ...getPersonDetail(personId), remaining_links: remainingLinks, evidence_count: evCount });
    }

    // Get / Update / Permanently Delete media item
    m = pathname.match(/^\/api\/media\/(\d+)$/);
    if (m && method === 'GET') {
      const detail = getMediaDetail(Number(m[1]));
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
        for (const k of ['title', 'caption', 'date_taken', 'place', 'source_url']) {
          if (k in b) {
            sets.push(`${k} = ?`);
            vals.push(String(b[k] ?? '').trim());
          }
        }
        if ('media_type' in b && validMediaTypes.includes(b.media_type)) {
          sets.push('media_type = ?');
          vals.push(b.media_type);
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
      return sendJson(res, 200, { ok: true, deleted_id: mediaId, deleted_file: deletedFile, deleted_thumb: deletedThumb });
    }

    // Tag person on media
    m = pathname.match(/^\/api\/media\/(\d+)\/tags$/);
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
      return sendJson(res, 200, { ok: true, media: getMediaDetail(mediaId) });
    }

    // Add evidence (URL and/or local file copy) to person
    m = pathname.match(/^\/api\/persons\/(\d+)\/evidence$/);
    if (m && method === 'POST') {
      const personId = Number(m[1]);
      if (!db.prepare('SELECT id FROM persons WHERE id = ?').get(personId)) {
        return sendError(res, 404, 'Person not found');
      }
      const b = await readJsonBody(req);
      let mediaId = b.media_id ? Number(b.media_id) : null;
      if (!mediaId && b.file_base64) {
        const mediaRow = await saveBase64Media({
          file_base64: b.file_base64,
          filename: b.filename || 'evidence',
          title: b.title || b.filename || 'Evidence copy',
          media_type: 'document',
          source_url: b.url || '',
        });
        mediaId = mediaRow.id;
      }
      const title = (b.title || b.repository || b.url || b.filename || 'Untitled evidence').trim();
      const validTypes = ['civil_record', 'church_record', 'census', 'newspaper', 'grave', 'photo', 'website', 'tree_reference', 'oral', 'document', 'record', 'other'];
      const evType = validTypes.includes(b.evidence_type) ? b.evidence_type : 'record';
      const conf = ['high', 'medium', 'low', 'unverified'].includes(b.confidence) ? b.confidence : 'medium';

      const evInfo = db.prepare(`
        INSERT INTO evidence (title, evidence_type, repository, citation, url, media_id, event_date, transcription, notes, confidence)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        title, evType, b.repository || '', b.citation || '', b.url || '',
        mediaId, b.event_date || '', b.transcription || '', b.notes || '', conf
      );
      db.prepare(`
        INSERT OR IGNORE INTO person_evidence (person_id, evidence_id, event_id, claim, notes)
        VALUES (?, ?, ?, ?, ?)
      `).run(personId, evInfo.lastInsertRowid, b.event_id || null, b.claim || '', b.link_notes || '');

      return sendJson(res, 201, getPersonDetail(personId));
    }

    // Delete evidence link
    m = pathname.match(/^\/api\/person-evidence\/(\d+)$/);
    if (m && method === 'DELETE') {
      db.prepare('DELETE FROM person_evidence WHERE id = ?').run(Number(m[1]));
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
          INSERT INTO person_remarks (person_id, title, body, category, source_label, source_url, evidence_id, sort_order)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(personId, title, body, category, sourceLabel, sourceUrl, evidenceId, sortOrder);
        insertedId = Number(info.lastInsertRowid);
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch {}
        throw err;
      }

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

      return sendJson(res, 200, {
        ok: true,
        deleted_id: remarkId,
        person: getPersonDetail(personId),
      });
    }

    // Static files from public/
    if (method === 'GET') {
      const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
      const target = safeResolve(PUBLIC_DIR, rel);
      if (!target) { res.writeHead(403); res.end('Forbidden'); return; }
      return serveFile(res, target, 'no-cache');
    }

    sendError(res, 404, 'Not found');
  } catch (err) {
    const status = err.status || 500;
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.url} -> ${status}:`, err.message);
    sendError(res, status, err.message || 'Internal server error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Family Tree server listening on http://${HOST}:${PORT} (DB: ${DB_PATH})`);
});

function shutdown(sig) {
  console.log(`Received ${sig}, shutting down cleanly...`);
  server.close(() => {
    try { db.close(); } catch {}
    process.exit(0);
  });
  setTimeout(() => {
    try { db.close(); } catch {}
    process.exit(0);
  }, 5000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
