// GPU-Resident Texture Atlases, Sprite Pool, and Offscreen Rasterization Helpers for PixiJS v8
import {
  CanvasSource,
  Texture,
  Rectangle,
  Sprite,
} from './vendor/pixi-v8.24.0.min.mjs';
import { t } from './i18n.js';

export const FONT_STACK = 'Inter, system-ui, -apple-system, sans-serif';
export const ACCENT_R = 10;
export const ACCENT_A_BOT = (2 * Math.PI) / 3;
export const ACCENT_A_TOP = (4 * Math.PI) / 3;

export function createOffscreenCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export function nextPow2(v) {
  let n = 1;
  while (n < v) n <<= 1;
  return n;
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function fillLeftAccentBar(ctx, x, y, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + 5, y);
  ctx.arc(x + ACCENT_R, y + h - ACCENT_R, ACCENT_R, ACCENT_A_BOT, Math.PI, false);
  ctx.arc(x + ACCENT_R, y + ACCENT_R, ACCENT_R, Math.PI, ACCENT_A_TOP, false);
  ctx.closePath();
  ctx.fill();
}

export function initialsOf(person) {
  const name = person.display_name || `${person.given_name || ''} ${person.surname || ''}`.trim();
  const parts = name.split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function lifespanText(p) {
  const b = p.birth_year ? String(p.birth_year) : (p.birth_date ? p.birth_date.slice(0, 10) : '');
  const d = p.death_year ? String(p.death_year) : (p.death_date ? p.death_date.slice(0, 10) : '');
  if (b && d) return `${b} – ${d}`;
  if (b) return t('canvas.born_abbr', { year: b });
  if (d) return t('canvas.died_abbr', { year: d });
  return p.is_living ? t('common.living') : '';
}

export function compactLifespan(p) {
  const b = p.birth_year ? String(p.birth_year) : '';
  const d = p.death_year ? String(p.death_year) : '';
  if (b && d) return `${b}–${d}`;
  if (b) return `*${b}`;
  if (d) return `†${d}`;
  return '';
}

/**
 * Bounded Canvas2D text measurement, truncation, and 2-line wrap cache.
 */
export class TextMetricsCache {
  constructor(maxEntries = 4500) {
    this.maxEntries = maxEntries;
    this.widths = new Map();
    this.truncated = new Map();
    this.wrapped = new Map();
  }

  clear() {
    this.widths.clear();
    this.truncated.clear();
    this.wrapped.clear();
  }

  _evictIfNeeded(map) {
    if (map.size < this.maxEntries) return;
    let toDrop = Math.floor(this.maxEntries * 0.25);
    for (const k of map.keys()) {
      map.delete(k);
      if (--toDrop <= 0) break;
    }
  }

  measureWidth(ctx, font, text) {
    if (!text) return 0;
    const key = `${font}\x01${text}`;
    let w = this.widths.get(key);
    if (w !== undefined) return w;
    if (ctx.font !== font) ctx.font = font;
    w = ctx.measureText(text).width;
    this._evictIfNeeded(this.widths);
    this.widths.set(key, w);
    return w;
  }

  truncate(ctx, font, text, maxWidth) {
    if (!text) return '';
    const mw = Math.round(maxWidth);
    const key = `${font}\x01${mw}\x01${text}`;
    let out = this.truncated.get(key);
    if (out !== undefined) return out;
    if (ctx.font !== font) ctx.font = font;
    if (ctx.measureText(text).width <= maxWidth) {
      out = text;
    } else {
      let lo = 0;
      let hi = text.length;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (ctx.measureText(text.slice(0, mid) + '…').width <= maxWidth) lo = mid;
        else hi = mid - 1;
      }
      out = text.slice(0, Math.max(1, lo)).trimEnd() + '…';
    }
    this._evictIfNeeded(this.truncated);
    this.truncated.set(key, out);
    return out;
  }

  wrapTwoLines(ctx, font, text, maxWidth) {
    if (!text) return [''];
    const mw = Math.round(maxWidth);
    const key = `${font}\x01${mw}\x01${text}`;
    let out = this.wrapped.get(key);
    if (out !== undefined) return out;
    if (ctx.font !== font) ctx.font = font;
    if (ctx.measureText(text).width <= maxWidth) {
      out = [text];
    } else {
      const words = text.split(/\s+/);
      if (words.length <= 1) {
        out = [this.truncate(ctx, font, text, maxWidth)];
      } else {
        let line1 = words[0];
        let idx = 1;
        while (idx < words.length && ctx.measureText(line1 + ' ' + words[idx]).width <= maxWidth) {
          line1 += ' ' + words[idx];
          idx++;
        }
        if (idx >= words.length) {
          out = [line1];
        } else {
          const rest = words.slice(idx).join(' ');
          out = [
            this.truncate(ctx, font, line1, maxWidth),
            this.truncate(ctx, font, rest, maxWidth),
          ];
        }
      }
    }
    this._evictIfNeeded(this.wrapped);
    this.wrapped.set(key, out);
    return out;
  }
}

/**
 * Fixed-slot LRU GPU Sprite Atlas backed by power-of-two CanvasSource pages.
 * - Zero per-frame texture uploads once warm.
 * - Batched dirty-page flushing (1 GPU upload + hardware mipmap pass per dirty page per frame).
 * - 4px transparent gutter between slots so hardware mipmaps never bleed adjacent cards.
 */
export class GpuSpriteAtlas {
  constructor(slotW, slotH, { gutter = 4, cols = 3, rows = 7, maxPages = 16, useMipmaps = true } = {}) {
    this.slotW = Math.ceil(slotW);
    this.slotH = Math.ceil(slotH);
    this.gutter = gutter;
    this.strideW = this.slotW + gutter;
    this.strideH = this.slotH + gutter;
    this.cols = Math.max(1, cols);
    this.rows = Math.max(1, rows);
    this.perPage = this.cols * this.rows;
    this.maxPages = Math.max(1, maxPages);
    this.capacity = this.perPage * this.maxPages;
    this.useMipmaps = !!useMipmaps;
    this.pageW = nextPow2(this.cols * this.strideW);
    this.pageH = nextPow2(this.rows * this.strideH);
    this.pages = [];
    this.entries = new Map();
    this.freeSlots = [];
    this.evictions = 0;
  }

  _addPage() {
    const pageIdx = this.pages.length;
    const canvas = createOffscreenCanvas(this.pageW, this.pageH);
    const ctx = canvas.getContext('2d');
    const source = new CanvasSource({
      resource: canvas,
      resolution: 1,
      scaleMode: 'linear',
      autoGenerateMipmaps: this.useMipmaps,
      mipmapFilter: this.useMipmaps ? 'linear' : 'nearest',
      alphaMode: 'premultiply-alpha-on-upload',
    });
    const page = { canvas, ctx, source, dirty: false, textures: [] };
    this.pages.push(page);
    // Push in reverse so pop() fills top-to-bottom, left-to-right on page 0 first
    for (let i = this.perPage - 1; i >= 0; i--) {
      const col = i % this.cols;
      const row = Math.floor(i / this.cols);
      const sx = col * this.strideW;
      const sy = row * this.strideH;
      const texture = new Texture({
        source,
        frame: new Rectangle(sx, sy, this.slotW, this.slotH),
      });
      page.textures.push(texture);
      this.freeSlots.push({ pageIdx, sx, sy, texture });
    }
  }

  peek(key) {
    return this.entries.get(key) || null;
  }

  get(key) {
    const e = this.entries.get(key);
    if (!e) return null;
    this.entries.delete(key);
    this.entries.set(key, e);
    return e;
  }

  allocate(key) {
    const existing = this.entries.get(key);
    if (existing) {
      this.entries.delete(key);
      this.entries.set(key, existing);
      const page = this.pages[existing.pageIdx];
      page.ctx.setTransform(1, 0, 0, 1, 0, 0);
      page.ctx.clearRect(existing.sx, existing.sy, this.strideW, this.strideH);
      page.dirty = true;
      return existing;
    }

    let slot;
    if (this.freeSlots.length > 0) {
      slot = this.freeSlots.pop();
    } else if (this.pages.length < this.maxPages) {
      this._addPage();
      slot = this.freeSlots.pop();
    } else {
      const oldestKey = this.entries.keys().next().value;
      const oldest = this.entries.get(oldestKey);
      this.entries.delete(oldestKey);
      this.evictions++;
      slot = {
        pageIdx: oldest.pageIdx,
        sx: oldest.sx,
        sy: oldest.sy,
        texture: oldest.texture,
      };
    }

    const page = this.pages[slot.pageIdx];
    page.ctx.setTransform(1, 0, 0, 1, 0, 0);
    page.ctx.clearRect(slot.sx, slot.sy, this.strideW, this.strideH);
    page.dirty = true;

    const entry = {
      pageIdx: slot.pageIdx,
      canvas: page.canvas,
      ctx: page.ctx,
      source: page.source,
      texture: slot.texture,
      sx: slot.sx,
      sy: slot.sy,
      sw: this.slotW,
      sh: this.slotH,
    };
    this.entries.set(key, entry);
    return entry;
  }

  flushDirtyPages() {
    let uploaded = 0;
    for (let i = 0; i < this.pages.length; i++) {
      const page = this.pages[i];
      if (page.dirty) {
        page.source.update();
        page.dirty = false;
        uploaded++;
      }
    }
    return uploaded;
  }

  forceReuploadAll() {
    for (let i = 0; i < this.pages.length; i++) {
      this.pages[i].dirty = false;
      this.pages[i].source.update();
    }
  }

  clear() {
    this.entries.clear();
    this.freeSlots.length = 0;
    this.evictions = 0;
    for (let p = 0; p < this.pages.length; p++) {
      const page = this.pages[p];
      page.ctx.setTransform(1, 0, 0, 1, 0, 0);
      page.ctx.clearRect(0, 0, this.pageW, this.pageH);
      page.dirty = false;
      for (let i = this.perPage - 1; i >= 0; i--) {
        const col = i % this.cols;
        const row = Math.floor(i / this.cols);
        const tex = page.textures[this.perPage - 1 - i];
        this.freeSlots.push({
          pageIdx: p,
          sx: col * this.strideW,
          sy: row * this.strideH,
          texture: tex,
        });
      }
    }
  }

  destroy() {
    this.entries.clear();
    this.freeSlots.length = 0;
    for (const page of this.pages) {
      for (const tex of page.textures) {
        try { tex.destroy(false); } catch { /* ignore */ }
      }
      try { page.source.destroy(); } catch { /* ignore */ }
      page.canvas.width = 1;
      page.canvas.height = 1;
    }
    this.pages.length = 0;
  }

  vramBytes() {
    const mipMul = this.useMipmaps ? 1.333 : 1.0;
    return Math.round(this.pages.length * this.pageW * this.pageH * 4 * mipMul);
  }

  stats() {
    return {
      entries: this.entries.size,
      capacity: this.capacity,
      pages: this.pages.length,
      maxPages: this.maxPages,
      evictions: this.evictions,
      pageSize: `${this.pageW}x${this.pageH}`,
      vramMB: +(this.vramBytes() / (1024 * 1024)).toFixed(2),
    };
  }
}

/**
 * Tight-fit per-card LRU GPU texture cache for extreme high-zoom (150%–260% on DPR 2–3).
 * - Only allocates textures for the handful (2–16) of cards actually viewed at high zoom.
 * - Reuses backing Canvas + CanvasSource + Texture on LRU eviction (zero GC/GPU allocation churn).
 * - Uploads only the single updated card (~2–4.8 MB) rather than a giant 16 MB multi-card page.
 */
export class GpuCardTileLRU {
  constructor(slotW, slotH, { maxEntries = 18, useMipmaps = true } = {}) {
    this.slotW = Math.max(1, Math.ceil(slotW));
    this.slotH = Math.max(1, Math.ceil(slotH));
    this.capacity = Math.max(1, maxEntries);
    this.useMipmaps = !!useMipmaps;
    this.entries = new Map();
    this.freeTiles = [];
    this.allTiles = [];
    this.evictions = 0;
  }

  _createTile() {
    const canvas = createOffscreenCanvas(this.slotW, this.slotH);
    const ctx = canvas.getContext('2d');
    const source = new CanvasSource({
      resource: canvas,
      resolution: 1,
      scaleMode: 'linear',
      autoGenerateMipmaps: this.useMipmaps,
      mipmapFilter: this.useMipmaps ? 'linear' : 'nearest',
      alphaMode: 'premultiply-alpha-on-upload',
    });
    const texture = new Texture({ source });
    const tile = { canvas, ctx, source, texture, dirty: false };
    this.allTiles.push(tile);
    return tile;
  }

  peek(key) {
    return this.entries.get(key) || null;
  }

  get(key) {
    const e = this.entries.get(key);
    if (!e) return null;
    this.entries.delete(key);
    this.entries.set(key, e);
    return e;
  }

  allocate(key) {
    const existing = this.entries.get(key);
    if (existing) {
      this.entries.delete(key);
      this.entries.set(key, existing);
      existing.ctx.setTransform(1, 0, 0, 1, 0, 0);
      existing.ctx.clearRect(0, 0, this.slotW, this.slotH);
      existing.tile.dirty = true;
      return existing;
    }

    let tile;
    if (this.freeTiles.length > 0) {
      tile = this.freeTiles.pop();
    } else if (this.allTiles.length < this.capacity) {
      tile = this._createTile();
    } else {
      const oldestKey = this.entries.keys().next().value;
      const oldest = this.entries.get(oldestKey);
      this.entries.delete(oldestKey);
      this.evictions++;
      tile = oldest.tile;
    }

    tile.ctx.setTransform(1, 0, 0, 1, 0, 0);
    tile.ctx.clearRect(0, 0, this.slotW, this.slotH);
    tile.dirty = true;

    const entry = {
      tile,
      canvas: tile.canvas,
      ctx: tile.ctx,
      source: tile.source,
      texture: tile.texture,
      sx: 0,
      sy: 0,
      sw: this.slotW,
      sh: this.slotH,
    };
    this.entries.set(key, entry);
    return entry;
  }

  flushDirtyPages() {
    let uploaded = 0;
    for (let i = 0; i < this.allTiles.length; i++) {
      const tile = this.allTiles[i];
      if (tile.dirty) {
        tile.source.update();
        tile.dirty = false;
        uploaded++;
      }
    }
    return uploaded;
  }

  forceReuploadAll() {
    for (let i = 0; i < this.allTiles.length; i++) {
      this.allTiles[i].dirty = false;
      this.allTiles[i].source.update();
    }
  }

  clear() {
    this.entries.clear();
    this.freeTiles.length = 0;
    this.evictions = 0;
    for (let i = 0; i < this.allTiles.length; i++) {
      const tile = this.allTiles[i];
      tile.ctx.setTransform(1, 0, 0, 1, 0, 0);
      tile.ctx.clearRect(0, 0, this.slotW, this.slotH);
      tile.dirty = false;
      this.freeTiles.push(tile);
    }
  }

  destroy() {
    this.entries.clear();
    this.freeTiles.length = 0;
    for (const tile of this.allTiles) {
      try { tile.texture.destroy(false); } catch { /* ignore */ }
      try { tile.source.destroy(); } catch { /* ignore */ }
      tile.canvas.width = 1;
      tile.canvas.height = 1;
    }
    this.allTiles.length = 0;
  }

  vramBytes() {
    const mipMul = this.useMipmaps ? 1.333 : 1.0;
    return Math.round(this.allTiles.length * this.slotW * this.slotH * 4 * mipMul);
  }

  stats() {
    return {
      entries: this.entries.size,
      capacity: this.capacity,
      pages: this.allTiles.length,
      maxPages: this.capacity,
      evictions: this.evictions,
      pageSize: `${this.slotW}x${this.slotH}`,
      vramMB: +(this.vramBytes() / (1024 * 1024)).toFixed(2),
    };
  }
}

/**
 * Dynamic shelf-packed single-texture GPU atlas for variable-width UI pills
 * (expand pills, marriage-year pills, section labels, sticky generation labels,
 * merged focus #1..#6 & common ancestor badges).
 * Renders all pills across the entire tree in 1 GPU draw call!
 */
export class GpuShelfAtlas {
  constructor(width = 1024, height = 512, { gutter = 4, useMipmaps = true } = {}) {
    this.width = nextPow2(width);
    this.height = nextPow2(height);
    this.gutter = gutter;
    this.useMipmaps = !!useMipmaps;
    this.canvas = createOffscreenCanvas(this.width, this.height);
    this.ctx = this.canvas.getContext('2d');
    this.source = new CanvasSource({
      resource: this.canvas,
      resolution: 1,
      scaleMode: 'linear',
      autoGenerateMipmaps: this.useMipmaps,
      mipmapFilter: this.useMipmaps ? 'linear' : 'nearest',
      alphaMode: 'premultiply-alpha-on-upload',
    });
    this.entries = new Map();
    this.curX = 0;
    this.curY = 0;
    this.rowH = 0;
    this.dirty = false;
    this.resets = 0;
  }

  get(key) {
    return this.entries.get(key) || null;
  }

  getOrCreate(key, logicalW, logicalH, renderScale, drawFn) {
    const existing = this.entries.get(key);
    if (existing) return existing;

    const pixW = Math.max(1, Math.ceil(logicalW * renderScale));
    const pixH = Math.max(1, Math.ceil(logicalH * renderScale));
    const needW = pixW + this.gutter;
    const needH = pixH + this.gutter;

    if (needW > this.width || needH > this.height) {
      return null;
    }

    if (this.curX + needW > this.width) {
      this.curX = 0;
      this.curY += this.rowH;
      this.rowH = 0;
    }
    if (this.curY + needH > this.height) {
      // Shelf full — cleanly reset so fresh pills pack from (0, 0)
      this.resets++;
      this.clear();
    }

    const sx = this.curX;
    const sy = this.curY;
    this.curX += needW;
    if (needH > this.rowH) this.rowH = needH;

    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(sx, sy, needW, needH);
    ctx.setTransform(renderScale, 0, 0, renderScale, sx, sy);
    drawFn(ctx, logicalW, logicalH);
    ctx.restore();

    const texture = new Texture({
      source: this.source,
      frame: new Rectangle(sx, sy, pixW, pixH),
    });
    const entry = { texture, w: logicalW, h: logicalH, pixW, pixH };
    this.entries.set(key, entry);
    this.dirty = true;
    return entry;
  }

  flush() {
    if (!this.dirty) return 0;
    this.source.update();
    this.dirty = false;
    return 1;
  }

  forceReupload() {
    this.dirty = false;
    this.source.update();
  }

  clear() {
    for (const e of this.entries.values()) {
      try { e.texture.destroy(false); } catch { /* ignore */ }
    }
    this.entries.clear();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.curX = 0;
    this.curY = 0;
    this.rowH = 0;
    this.dirty = true;
  }

  destroy() {
    for (const e of this.entries.values()) {
      try { e.texture.destroy(false); } catch { /* ignore */ }
    }
    this.entries.clear();
    try { this.source.destroy(); } catch { /* ignore */ }
    this.canvas.width = 1;
    this.canvas.height = 1;
  }

  vramBytes() {
    const mipMul = this.useMipmaps ? 1.333 : 1.0;
    return Math.round(this.width * this.height * 4 * mipMul);
  }

  stats() {
    return {
      entries: this.entries.size,
      resets: this.resets,
      pageSize: `${this.width}x${this.height}`,
      vramMB: +(this.vramBytes() / (1024 * 1024)).toFixed(2),
    };
  }
}

/**
 * GPU-Resident Circular Portrait Atlas + Async Image Queue (max 8 concurrent loads).
 * Decouples portraits from card body/text sprites so async photo arrival NEVER re-bakes card text!
 * - Hardware GPU: 252px cells (+4px gutter = 256px stride) -> 4x4 = 16 full-res portraits per 1024x1024 page (4 MB),
 *   lazily up to 16 pages (256 portraits — holds the entire DB with full 256px crop sharpness!).
 * - Software canvas fallback: 120px cells -> 4x4 = 16 portraits per 512x512 page (1 MB), max 16 pages.
 */
export class GpuPortraitAtlas {
  constructor(onLoad, { useMipmaps = true, cellSize = 252, compactPages = false } = {}) {
    this.onLoad = onLoad;
    this.useMipmaps = !!useMipmaps;
    this.cellSize = cellSize;
    this.compactPages = !!compactPages;
    this.cache = new Map(); // url -> { img, status: 'loading' | 'loaded' | 'error' }
    this.queue = [];
    this.inFlight = 0;
    this.maxConcurrent = 8;
    this._atlas = null;
  }

  _ensureAtlas() {
    if (this._atlas) return this._atlas;
    const cols = 4;
    const rows = 4;
    const maxPages = 16; // 256 portraits capacity; pages are lazily allocated as needed
    this._atlas = new GpuSpriteAtlas(this.cellSize, this.cellSize, {
      gutter: 4,
      cols,
      rows,
      maxPages,
      useMipmaps: this.useMipmaps,
    });
    return this._atlas;
  }

  reconfigure({ useMipmaps, compactPages, cellSize }) {
    const nextMip = !!useMipmaps;
    const nextCompact = !!compactPages;
    const nextCell = cellSize || (nextCompact ? 120 : 252);
    if (this.useMipmaps === nextMip && this.compactPages === nextCompact && this.cellSize === nextCell) return;
    this.useMipmaps = nextMip;
    this.compactPages = nextCompact;
    this.cellSize = nextCell;
    if (this._atlas) {
      this._atlas.destroy();
      this._atlas = null;
    }
  }

  getRawImage(url) {
    if (!url) return null;
    const entry = this.cache.get(url);
    if (entry) {
      return entry.status === 'loaded' ? entry.img : null;
    }
    const item = { img: null, status: 'loading', url };
    this.cache.set(url, item);
    this.queue.push(item);
    this._pump();
    return null;
  }

  /**
   * Returns a GPU Texture containing the pre-clipped circular cover-cropped portrait,
   * or null if not yet loaded (triggers async fetch).
   */
  getPortraitTexture(url) {
    if (!url) return null;
    const atlas = this._ensureAtlas();
    const cached = atlas.get(url);
    if (cached) return cached.texture;

    const img = this.getRawImage(url);
    if (!img) return null;

    const slot = atlas.allocate(url);
    const size = this.cellSize;
    const pad = 2;
    const inner = size - pad * 2;
    const r = inner / 2;
    const cctx = slot.ctx;

    cctx.save();
    cctx.setTransform(1, 0, 0, 1, slot.sx, slot.sy);
    cctx.imageSmoothingEnabled = true;
    cctx.imageSmoothingQuality = 'high';
    cctx.beginPath();
    cctx.arc(pad + r, pad + r, r, 0, Math.PI * 2);
    cctx.clip();

    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const imgRatio = iw / Math.max(1, ih);
    let drawW = inner;
    let drawH = inner;
    let dx = pad;
    let dy = pad;
    if (imgRatio > 1) {
      drawW = inner * imgRatio;
      dx = pad - (drawW - inner) / 2;
    } else {
      drawH = inner / Math.max(0.01, imgRatio);
      dy = pad - (drawH - inner) / 3; // slightly favor top/face
    }
    cctx.drawImage(img, dx, dy, drawW, drawH);
    cctx.restore();

    return slot.texture;
  }

  /**
   * Returns a pre-clipped circular Canvas2D sub-region (for baking into Fan Chart canvas).
   */
  getCircleSpriteCanvas(url) {
    if (!url) return null;
    const tex = this.getPortraitTexture(url);
    if (!tex || !this._atlas) return null;
    const entry = this._atlas.peek(url);
    if (!entry) return null;
    const pad = 2;
    return {
      canvas: entry.canvas,
      ix: entry.sx + pad,
      iy: entry.sy + pad,
      isize: this.cellSize - pad * 2,
    };
  }

  flushDirtyPages() {
    return this._atlas ? this._atlas.flushDirtyPages() : 0;
  }

  forceReuploadAll() {
    if (this._atlas) this._atlas.forceReuploadAll();
  }

  clearAtlas() {
    if (this._atlas) this._atlas.clear();
  }

  destroy() {
    if (this._atlas) {
      this._atlas.destroy();
      this._atlas = null;
    }
  }

  vramBytes() {
    return this._atlas ? this._atlas.vramBytes() : 0;
  }

  stats() {
    return this._atlas ? this._atlas.stats() : { entries: 0, capacity: 0, pages: 0, vramMB: 0 };
  }

  _pump() {
    while (this.inFlight < this.maxConcurrent && this.queue.length > 0) {
      const item = this.queue.shift();
      this.inFlight++;
      const img = new Image();
      img.decoding = 'async';
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        item.img = img;
        item.status = 'loaded';
        this.inFlight--;
        this._pump();
        this.onLoad?.(item.url);
      };
      img.onerror = () => {
        item.status = 'error';
        this.inFlight--;
        this._pump();
      };
      img.src = item.url;
    }
  }
}

/**
 * Zero-GC pooled PixiJS Sprite layer manager.
 * Keeps Sprites attached to their Container and toggles visibility instead of
 * allocating/removing scene graph nodes every frame.
 */
export class SpritePool {
  constructor(container) {
    this.container = container;
    this.items = [];
    this.used = 0;
  }

  beginFrame() {
    this.used = 0;
  }

  acquire(texture, x, y, w, h, alpha = 1, anchorX = 0, anchorY = 0) {
    let sp;
    if (this.used < this.items.length) {
      sp = this.items[this.used];
      if (sp.texture !== texture) sp.texture = texture;
    } else {
      sp = new Sprite(texture);
      this.items.push(sp);
      this.container.addChild(sp);
    }
    this.used++;
    sp.visible = true;
    if (sp.alpha !== alpha) sp.alpha = alpha;
    if (sp.anchor.x !== anchorX || sp.anchor.y !== anchorY) {
      sp.anchor.set(anchorX, anchorY);
    }
    sp.position.set(x, y);
    const fw = texture.frame.width || 1;
    const fh = texture.frame.height || 1;
    sp.scale.set(w / fw, h / fh);
    return sp;
  }

  endFrame() {
    for (let i = this.used; i < this.items.length; i++) {
      const sp = this.items[i];
      if (sp.visible) sp.visible = false;
    }
  }

  clear() {
    this.used = 0;
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].visible = false;
    }
  }

  destroy() {
    for (const sp of this.items) {
      try { sp.destroy(); } catch { /* ignore */ }
    }
    this.items.length = 0;
    this.used = 0;
  }
}
