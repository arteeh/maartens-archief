import { t } from './i18n.js';
import { CARD_W, CARD_H } from './layout.js';

const THEMES = {
  light: {
    bg: '#f4f1ea',
    grid: 'rgba(60, 52, 40, 0.065)',
    genLine: 'rgba(60, 52, 40, 0.055)',
    genText: 'rgba(92, 82, 68, 0.62)',
    cardBg: '#ffffff',
    cardBgHover: '#fffdf9',
    cardBgSelected: '#fffbf0',
    cardBorder: '#dfd8cc',
    cardBorderHover: '#b8aa94',
    cardBorderSelected: '#c87d2c',
    cardBorderFocus: '#2f6f6d',
    cardShadow: 'rgba(35, 28, 18, 0.08)',
    fanHaloOuter: 'rgba(35, 28, 18, 0.028)',
    fanHaloInner: 'rgba(35, 28, 18, 0.05)',
    textPrimary: '#1f2328',
    textSecondary: '#5c636a',
    textMuted: '#888e96',
    male: '#4a7ba7',
    maleSoft: '#e8f0f7',
    female: '#b96578',
    femaleSoft: '#f8ebee',
    other: '#748280',
    otherSoft: '#ecefed',
    edge: '#b9b0a1',
    edgeMarriage: '#8f8372',
    edgeHighlightAnc: '#c87d2c',
    edgeHighlightDesc: '#2d7a73',
    edgeDim: 'rgba(185, 176, 161, 0.28)',
    badgeBg: '#f0ebe1',
    badgeText: '#5c5346',
    remarkBadgeBg: '#fdf2e3',
    remarkBadgeText: '#a6631a',
    expandBg: '#ffffff',
    expandBorder: '#c9beac',
    expandHoverBg: '#2f6f6d',
    expandHoverText: '#ffffff',
    pillYearBg: '#f4f1ea',
    pillYearBorder: '#d6cdc0',
    minimapBg: 'rgba(255, 253, 249, 0.90)',
    minimapBorder: '#d7cfc2',
    minimapViewport: 'rgba(47, 111, 109, 0.16)',
    minimapViewportStroke: '#2f6f6d',
    sectionPills: {
      paternal: { bg: '#e6eff6', border: '#c1d5e6', text: '#355f85' },
      maternal: { bg: '#f7e9ec', border: '#e1c2ca', text: '#8f4758' },
      desc:     { bg: '#e4f1ef', border: '#bedad6', text: '#245c59' },
      anc:      { bg: '#f7eedc', border: '#e0cea8', text: '#8e5d1b' },
      neutral:  { bg: '#ece7dd', border: '#d5cdc0', text: '#5c5346' },
    },
    fan: {
      centerBg: '#ffffff',
      centerRing: '#2f6f6d',
      emptyFill: 'rgba(220, 213, 200, 0.30)',
      emptyStroke: 'rgba(168, 158, 142, 0.40)',
      emptyText: 'rgba(130, 120, 106, 0.45)',
      hoverFill: '#fffdf7',
      hoverStroke: '#2f6f6d',
      selectedFill: '#fff3dc',
      selectedStroke: '#c87d2c',
      divider: 'rgba(145, 134, 118, 0.38)',
      gen1: ['#e5eef6', '#f6e9ed'],
      gen1Stroke: ['#bed1e2', '#dfc1c9'],
      quadrants: [
        { even: '#e1ebf4', odd: '#ebf2f8', stroke: '#c1d3e3', accent: '#4a7ba7' },
        { even: '#dfefeb', odd: '#eaf5f2', stroke: '#bbd6cf', accent: '#2f6f6d' },
        { even: '#f5ebd6', odd: '#faf3e4', stroke: '#deceb0', accent: '#b87a28' },
        { even: '#f5e4e8', odd: '#faeef1', stroke: '#dec0c8', accent: '#b96578' },
      ],
    },
    connect: {
      focusPalette: ['#2f6f6d', '#3a6ea5', '#7d4d96', '#b85d3b', '#4d7c4a', '#5b6c7d'],
      shortest: '#d47a14',
      shortestGlow: 'rgba(212, 122, 20, 0.24)',
      blood: '#bd2c4e',
      bloodGlow: 'rgba(189, 44, 78, 0.22)',
      bloodSecondary: 'rgba(189, 44, 78, 0.46)',
      lcaBg: '#fff4d6',
      lcaBorder: '#c9881d',
      lcaText: '#854f07',
      lcaSharedBorder: '#bd2c4e',
      stepBg: '#d47a14',
      stepText: '#ffffff',
    },
  },
  dark: {
    bg: '#14171c',
    grid: 'rgba(255, 255, 255, 0.045)',
    genLine: 'rgba(255, 255, 255, 0.04)',
    genText: 'rgba(180, 190, 205, 0.50)',
    cardBg: '#1d222a',
    cardBgHover: '#232933',
    cardBgSelected: '#28251e',
    cardBorder: '#313845',
    cardBorderHover: '#4f5a6d',
    cardBorderSelected: '#e59a45',
    cardBorderFocus: '#43a89f',
    cardShadow: 'rgba(0, 0, 0, 0.35)',
    fanHaloOuter: 'rgba(0, 0, 0, 0.14)',
    fanHaloInner: 'rgba(0, 0, 0, 0.24)',
    textPrimary: '#eef1f5',
    textSecondary: '#a3aebd',
    textMuted: '#6f7b8c',
    male: '#5d9bd1',
    maleSoft: '#1f3042',
    female: '#d47c90',
    femaleSoft: '#3a222b',
    other: '#8a9896',
    otherSoft: '#272e2d',
    edge: '#475060',
    edgeMarriage: '#677489',
    edgeHighlightAnc: '#e59a45',
    edgeHighlightDesc: '#43a89f',
    edgeDim: 'rgba(71, 80, 96, 0.28)',
    badgeBg: '#272e3a',
    badgeText: '#b4bfd0',
    remarkBadgeBg: '#362917',
    remarkBadgeText: '#eab062',
    expandBg: '#252b36',
    expandBorder: '#434d5f',
    expandHoverBg: '#43a89f',
    expandHoverText: '#0f1419',
    pillYearBg: '#1d222a',
    pillYearBorder: '#3c4556',
    minimapBg: 'rgba(22, 26, 33, 0.90)',
    minimapBorder: '#323a48',
    minimapViewport: 'rgba(67, 168, 159, 0.20)',
    minimapViewportStroke: '#43a89f',
    sectionPills: {
      paternal: { bg: '#1a2a3b', border: '#324d69', text: '#8fc0ea' },
      maternal: { bg: '#331e27', border: '#5c3645', text: '#e8a2b3' },
      desc:     { bg: '#19302e', border: '#2f5a56', text: '#7ed3cb' },
      anc:      { bg: '#332718', border: '#5e482b', text: '#ecc07e' },
      neutral:  { bg: '#242a34', border: '#3b4454', text: '#b4bfd0' },
    },
    fan: {
      centerBg: '#1d222a',
      centerRing: '#43a89f',
      emptyFill: 'rgba(42, 49, 62, 0.38)',
      emptyStroke: 'rgba(76, 86, 104, 0.45)',
      emptyText: 'rgba(130, 142, 160, 0.42)',
      hoverFill: '#27303d',
      hoverStroke: '#43a89f',
      selectedFill: '#35291a',
      selectedStroke: '#e59a45',
      divider: 'rgba(115, 128, 148, 0.38)',
      gen1: ['#1d2d3d', '#341f28'],
      gen1Stroke: ['#35516d', '#61394a'],
      quadrants: [
        { even: '#1a2938', odd: '#203142', stroke: '#324c66', accent: '#5d9bd1' },
        { even: '#182f2d', odd: '#1e3a37', stroke: '#2e5954', accent: '#43a89f' },
        { even: '#312618', odd: '#3b2e1d', stroke: '#5c472c', accent: '#e59a45' },
        { even: '#321e26', odd: '#3c242e', stroke: '#5d3747', accent: '#d47c90' },
      ],
    },
    connect: {
      focusPalette: ['#43a89f', '#60a5e8', '#b080d6', '#e08562', '#70b86c', '#8fa3b8'],
      shortest: '#f5a638',
      shortestGlow: 'rgba(245, 166, 56, 0.28)',
      blood: '#f46585',
      bloodGlow: 'rgba(244, 101, 133, 0.26)',
      bloodSecondary: 'rgba(244, 101, 133, 0.48)',
      lcaBg: '#3a2b12',
      lcaBorder: '#e5a63a',
      lcaText: '#ffd784',
      lcaSharedBorder: '#f46585',
      stepBg: '#f5a638',
      stepText: '#14171c',
    },
  },
};

const FONT_STACK = 'Inter, system-ui, -apple-system, sans-serif';
const ACCENT_R = 10;
const ACCENT_A_BOT = (2 * Math.PI) / 3; // cos = -0.5 -> x + 5
const ACCENT_A_TOP = (4 * Math.PI) / 3; // cos = -0.5 -> x + 5

// Unified LOD & interactive chrome scale thresholds (shared by render + hitTest)
const LOD0_MAX_SCALE = 0.16;          // < 0.16: LOD 0 skeleton mini-profile card
const LOD1_MAX_SCALE = 0.28;          // 0.16..0.28: LOD 1 avatar-placeholder + text; >= 0.28: LOD 2 full card
const PLUS_BTN_MIN_SCALE = 0.40;      // Admin quick-add '+' button (comfortable tap)
const EXPAND_PILL_MIN_SCALE = 0.45;   // Expand branch pills (<1 / >2) (comfortable tap)
const COMPASS_YEAR_MIN_SCALE = 0.48;  // Compass bridge marriage-year pills
const MARRIAGE_PILL_MIN_SCALE = 0.52; // Standard marriage-year pills

function createOffscreenCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// Fixed-slot GPU Texture Atlas: packs many sprites into 1-2 permanent offscreen canvases
// (eliminates hundreds of per-card/per-portrait VkImage surfaces & GPU allocation stalls!)
class SpriteAtlas {
  constructor(slotW, slotH, cols, rows, maxPages = 1) {
    this.slotW = slotW;
    this.slotH = slotH;
    this.cols = cols;
    this.rows = rows;
    this.perPage = cols * rows;
    this.maxPages = Math.max(1, maxPages);
    this.capacity = this.perPage * this.maxPages;
    this.pages = [];
    this.entries = new Map(); // key -> { pageIdx, slotIdx, canvas, ctx, sx, sy, sw, sh }
    this.freeSlots = [];
    this._addPage();
  }

  _addPage() {
    const pageIdx = this.pages.length;
    const c = createOffscreenCanvas(this.slotW * this.cols, this.slotH * this.rows);
    this.pages.push({ canvas: c, ctx: c.getContext('2d') });
    const base = pageIdx * this.perPage;
    for (let i = this.perPage - 1; i >= 0; i--) {
      this.freeSlots.push(base + i);
    }
  }

  peek(key) {
    return this.entries.get(key) || null;
  }

  get(key) {
    const e = this.entries.get(key);
    if (!e) return null;
    // Refresh LRU order
    this.entries.delete(key);
    this.entries.set(key, e);
    return e;
  }

  allocate(key) {
    let slotIdx;
    if (this.freeSlots.length > 0) {
      slotIdx = this.freeSlots.pop();
    } else if (this.pages.length < this.maxPages) {
      this._addPage();
      slotIdx = this.freeSlots.pop();
    } else {
      const oldestKey = this.entries.keys().next().value;
      const oldest = this.entries.get(oldestKey);
      this.entries.delete(oldestKey);
      slotIdx = oldest.slotIdx;
    }
    const pageIdx = Math.floor(slotIdx / this.perPage);
    const localIdx = slotIdx % this.perPage;
    const col = localIdx % this.cols;
    const row = Math.floor(localIdx / this.cols);
    const sx = col * this.slotW;
    const sy = row * this.slotH;
    const page = this.pages[pageIdx];
    page.ctx.setTransform(1, 0, 0, 1, 0, 0);
    page.ctx.clearRect(sx, sy, this.slotW, this.slotH);
    const entry = { pageIdx, slotIdx, canvas: page.canvas, ctx: page.ctx, sx, sy, sw: this.slotW, sh: this.slotH };
    this.entries.set(key, entry);
    return entry;
  }

  clear() {
    this.entries.clear();
    this.freeSlots.length = 0;
    const allocatedSlots = this.pages.length * this.perPage;
    for (let i = allocatedSlots - 1; i >= 0; i--) this.freeSlots.push(i);
  }
}

class ImageCache {
  constructor(onLoad) {
    this.cache = new Map();
    // Single 1280x1280 GPU Portrait Atlas: 100 pre-clipped 128x128 circular portraits in ONE texture!
    this.portraitAtlas = null;
    this.portraitSlotPx = 128;
    this.queue = [];
    this.inFlight = 0;
    this.maxConcurrent = 8;
    this.onLoad = onLoad;
  }

  get(url) {
    if (!url) return null;
    const entry = this.cache.get(url);
    if (entry) {
      return entry.status === 'loaded' ? entry.img : null;
    }
    this.cache.set(url, { status: 'queued', img: null });
    this.queue.push(url);
    this._pump();
    return null;
  }

  // Returns an atlas region for a pre-clipped circular portrait (1 shared GPU texture, ZERO per-frame clip!)
  getCircleSprite(url) {
    const img = this.get(url);
    if (!img) return null;
    if (!this.portraitAtlas) {
      // Compact 512x512 (1 MB) lazy pages: 16 portraits/page, up to 256 portraits, minimal texture-sync cost!
      this.portraitAtlas = new SpriteAtlas(this.portraitSlotPx, this.portraitSlotPx, 4, 4, 16);
    }
    let entry = this.portraitAtlas.get(url);
    if (entry) return entry;

    entry = this.portraitAtlas.allocate(url);
    const px = this.portraitSlotPx;
    const pad = 2; // 2px transparent bleed margin between atlas tiles
    const inner = px - pad * 2;
    const r = inner / 2;
    const sctx = entry.ctx;

    sctx.save();
    sctx.translate(entry.sx + pad, entry.sy + pad);
    sctx.beginPath();
    sctx.arc(r, r, r, 0, Math.PI * 2);
    sctx.closePath();
    sctx.clip();

    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const scale = Math.max(inner / iw, inner / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(img, (inner - dw) / 2, (inner - dh) / 2, dw, dh);
    sctx.restore();

    entry.ix = entry.sx + pad;
    entry.iy = entry.sy + pad;
    entry.isize = inner;
    return entry;
  }

  clearCircleSprites() {
    if (this.portraitAtlas) this.portraitAtlas.clear();
  }

  _pump() {
    while (this.inFlight < this.maxConcurrent && this.queue.length > 0) {
      const url = this.queue.shift();
      const entry = this.cache.get(url);
      if (!entry || entry.status !== 'queued') continue;
      entry.status = 'loading';
      this.inFlight++;
      const img = new Image();
      img.decoding = 'async';
      const finishLoaded = () => {
        entry.status = 'loaded';
        entry.img = img;
        this.inFlight--;
        this.onLoad();
        this._pump();
      };
      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(finishLoaded, finishLoaded);
        } else {
          finishLoaded();
        }
      };
      img.onerror = () => {
        entry.status = 'error';
        this.inFlight--;
        this._pump();
      };
      img.src = url;
    }
  }
}

class TextMetricsCache {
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
    if (map.size >= this.maxEntries) {
      // Drop oldest 25% in one sweep to keep amortized O(1)
      const drop = this.maxEntries >> 2;
      let i = 0;
      for (const k of map.keys()) {
        map.delete(k);
        if (++i >= drop) break;
      }
    }
  }

  measureWidth(ctx, font, text) {
    if (!text) return 0;
    const key = `${font}\0${text}`;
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
    const mw = Math.floor(maxWidth);
    if (mw <= 8) return '';
    const key = `${font}\0${mw}\0${text}`;
    let out = this.truncated.get(key);
    if (out !== undefined) return out;

    if (ctx.font !== font) ctx.font = font;
    if (ctx.measureText(text).width <= mw) {
      out = text;
    } else {
      let lo = 0;
      let hi = text.length;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (ctx.measureText(text.slice(0, mid) + '…').width <= mw) lo = mid;
        else hi = mid - 1;
      }
      out = lo > 0 ? text.slice(0, lo) + '…' : '…';
    }
    this._evictIfNeeded(this.truncated);
    this.truncated.set(key, out);
    return out;
  }

  wrapTwoLines(ctx, font, text, maxWidth) {
    if (!text) return [];
    const mw = Math.floor(maxWidth);
    if (mw <= 8) return [];
    const key = `${font}\0${mw}\0${text}`;
    let out = this.wrapped.get(key);
    if (out !== undefined) return out;

    if (ctx.font !== font) ctx.font = font;
    if (ctx.measureText(text).width <= mw) {
      out = [text];
    } else {
      const words = text.split(/\s+/).filter(Boolean);
      if (words.length <= 1) {
        out = [this.truncate(ctx, font, text, mw)];
      } else {
        let line1 = words[0];
        let idx = 1;
        while (idx < words.length && ctx.measureText(line1 + ' ' + words[idx]).width <= mw) {
          line1 += ' ' + words[idx];
          idx++;
        }
        if (idx >= words.length) {
          out = [this.truncate(ctx, font, line1, mw)];
        } else {
          const rest = words.slice(idx).join(' ');
          out = [this.truncate(ctx, font, line1, mw), this.truncate(ctx, font, rest, mw)];
        }
      }
    }
    this._evictIfNeeded(this.wrapped);
    this.wrapped.set(key, out);
    return out;
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

// Exact 5px left accent stripe inside a 10px rounded-rect card — ZERO ctx.clip(), ZERO save/restore!
function fillLeftAccentBar(ctx, x, y, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x + ACCENT_R, y + h - ACCENT_R, ACCENT_R, ACCENT_A_BOT, Math.PI);
  ctx.lineTo(x, y + ACCENT_R);
  ctx.arc(x + ACCENT_R, y + ACCENT_R, ACCENT_R, Math.PI, ACCENT_A_TOP);
  ctx.closePath();
  ctx.fill();
}

function initialsOf(person) {
  const name = person.display_name || `${person.given_name || ''} ${person.surname || ''}`.trim();
  const parts = name.split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function lifespanText(p) {
  const b = p.birth_year ? String(p.birth_year) : (p.birth_date ? p.birth_date.slice(0, 10) : '');
  const d = p.death_year ? String(p.death_year) : (p.death_date ? p.death_date.slice(0, 10) : '');
  if (b && d) return `${b} – ${d}`;
  if (b) return t('canvas.born_abbr', { year: b });
  if (d) return t('canvas.died_abbr', { year: d });
  return p.is_living ? t('common.living') : '';
}

function compactLifespan(p) {
  const b = p.birth_year ? String(p.birth_year) : '';
  const d = p.death_year ? String(p.death_year) : '';
  if (b && d) return `${b}–${d}`;
  if (b) return `*${b}`;
  if (d) return `†${d}`;
  return '';
}

// Draw an orthogonal polyline with smooth rounded corners
function traceRoundedPolyline(ctx, pts, radius = 8) {
  if (pts.length < 2) return;
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const v1x = p0[0] - p1[0], v1y = p0[1] - p1[1];
    const v2x = p2[0] - p1[0], v2y = p2[1] - p1[1];
    const d1 = Math.hypot(v1x, v1y);
    const d2 = Math.hypot(v2x, v2y);
    const r = Math.min(radius, d1 / 2, d2 / 2);
    if (r < 1) {
      ctx.lineTo(p1[0], p1[1]);
      continue;
    }
    const sx = p1[0] + (v1x / d1) * r;
    const sy = p1[1] + (v1y / d1) * r;
    const ex = p1[0] + (v2x / d2) * r;
    const ey = p1[1] + (v2y / d2) * r;
    ctx.lineTo(sx, sy);
    ctx.quadraticCurveTo(p1[0], p1[1], ex, ey);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
}

function spatialKey(gx, gy) {
  return ((gx + 32768) * 65536) + (gy + 32768);
}

// Precompute tight world-space bounding box of an annular fan wedge (exact across cardinal angles)
function computeWedgeBounds(w) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const check = (r, a) => {
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };
  check(w.rIn, w.a0);
  check(w.rIn, w.a1);
  check(w.rOut, w.a0);
  check(w.rOut, w.a1);
  const step = Math.PI / 2;
  let k = Math.ceil(w.a0 / step);
  while (k * step < w.a1) {
    const ca = k * step;
    check(w.rIn, ca);
    check(w.rOut, ca);
    k++;
  }
  w._minX = minX - 4;
  w._maxX = maxX + 4;
  w._minY = minY - 4;
  w._maxY = maxY + 4;
}

export class TreeCanvas {
  constructor(canvasEl, minimapEl, callbacks = {}) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d', { alpha: false });
    this.minimap = minimapEl;
    this.mctx = minimapEl ? minimapEl.getContext('2d') : null;
    this.callbacks = callbacks;

    this.themeName = 'light';
    this.graph = null;
    this.layout = {
      kind: 'cards',
      mode: 'hourglass',
      nodes: [],
      marriageEdges: [],
      childEdges: [],
      bounds: { minX: -500, maxX: 500, minY: -400, maxY: 400 },
      genRows: [],
      genCols: [],
      sectionLabels: [],
      fan: null,
    };
    this.spatialGrid = new Map();
    this.cellSize = 320;

    this.focusId = null;
    this.selectedId = null;
    this.hoveredNode = null;
    this.hoveredBadge = null; // { node, dir: 'up'|'down' }
    this.hoveredPlus = null;  // node whose '+' quick-add button is hovered
    this.quickAddNodeKey = null;
    this.allowEdit = false;
    this.lineage = { ancestors: new Set(), descendants: new Set(), immediate: new Set() };
    this.showMinimap = true;
    this.showGenGuides = true;
    this.connectLayer = 'both'; // 'both' | 'shortest' | 'blood'

    this.cam = { x: 0, y: 0, scale: 0.92 };
    this.anim = null;

    this.isDragging = false;
    this.dragMoved = false;
    this.dragStart = { x: 0, y: 0, camX: 0, camY: 0 };
    this.pointers = new Map();
    this.pinchDist = 0;
    this.pinchMid = null;
    this.dragPointerType = 'mouse';
    this.minimapDragging = false;

    this.width = 1;
    this.height = 1;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this._canvasRect = { left: 0, top: 0, width: 1, height: 1 };
    this._cachedInsets = null;
    this._lastZoomPct = -1;

    // Performance caches
    this.textCache = new TextMetricsCache(4500);
    this._personTextCache = new Map();
    this._gridTileCanvas = null;
    this._gridPattern = null;
    this._gridKey = '';
    this._sprites = null;
    this._spritesKey = '';
    this._lod1Atlas = null;
    this._lod1AtlasDpr = 0;
    this._cardAtlasMid = null;
    this._cardAtlasMidDpr = 0;
    this._cardAtlasHigh = null;
    this._cardAtlasHighDpr = 0;
    this._expandPillCache = new Map();
    this._fanCacheCanvas = null;
    this._fanCacheMeta = null;
    this._fanCacheKey = '';
    this._fanCacheDirty = true;
    this._minimapStaticCanvas = null;
    this._minimapMeta = null;
    this._minimapDirty = true;

    this.dirty = false;
    this.rafId = null;
    this._boundTick = (now) => this._tick(now);
    this.imageCache = new ImageCache(() => {
      if (this.layout?.kind === 'fan') this._fanCacheDirty = true;
      this.requestRender();
    });

    this._bindEvents();
    this.resize();
    this.requestRender();
  }

  invalidateInsets() {
    this._cachedInsets = null;
  }

  _clearCardAtlases() {
    if (this._lod1Atlas) this._lod1Atlas.clear();
    if (this._cardAtlasMid) this._cardAtlasMid.clear();
    if (this._cardAtlasHigh) this._cardAtlasHigh.clear();
  }

  invalidateTextCache() {
    this.textCache.clear();
    this._personTextCache.clear();
    this._clearCardAtlases();
    this._expandPillCache.clear();
    this._fanCacheDirty = true;
    this.requestRender();
  }

  _getPersonStrings(p) {
    let s = this._personTextCache.get(p.id);
    if (s && s._ref === p) return s;

    const life = lifespanText(p);
    const compactLife = compactLifespan(p);
    let sub1 = life;
    const dnLower = (p.display_name || '').toLowerCase();
    if (p.nickname && !dnLower.includes(p.nickname.toLowerCase())) {
      sub1 = sub1 ? `"${p.nickname}" · ${sub1}` : `"${p.nickname}"`;
    } else if (p.surname && !dnLower.includes(p.surname.toLowerCase())) {
      const neeLbl = t('canvas.nee', { surname: p.surname });
      sub1 = sub1 ? `${neeLbl} · ${sub1}` : neeLbl;
    }
    const placeRaw = p.birth_place || p.death_place || p.occupation || '';
    const placeShort = placeRaw ? placeRaw.split(',')[0].trim() : '';
    const initials = initialsOf(p);
    const badgesW = (p.media_count > 1 ? 26 : 0) + (p.evidence_count > 0 ? 26 : 0) + (p.remarks_count > 0 ? 26 : 0);

    s = { _ref: p, life, compactLife, sub1, placeShort, initials, badgesW };
    this._personTextCache.set(p.id, s);
    return s;
  }

  _ensureSprites() {
    const fanR = this.layout?.fan?.centerRadius || 92;
    const key = `${this.themeName}|${this.dpr}|${fanR}`;
    if (this._sprites && this._spritesKey === key) return this._sprites;

    const T = THEMES[this.themeName];
    const dpr = this.dpr;

    const makeCardShadow = (blur, offsetY, padX = 24, padTop = 24, padBot = 24) => {
      const cw = CARD_W + padX * 2;
      const ch = CARD_H + padTop + padBot;
      const canvas = createOffscreenCanvas(cw * dpr, ch * dpr);
      const sctx = canvas.getContext('2d');
      sctx.scale(dpr, dpr);
      sctx.shadowColor = T.cardShadow;
      sctx.shadowBlur = blur;
      sctx.shadowOffsetX = 0;
      sctx.shadowOffsetY = offsetY;
      roundRectPath(sctx, padX, padTop, CARD_W, CARD_H, 10);
      sctx.fillStyle = T.cardBg;
      sctx.fill();
      // Punch out interior so semi-transparent/dimmed cards never darken
      sctx.shadowColor = 'transparent';
      sctx.shadowBlur = 0;
      sctx.shadowOffsetY = 0;
      sctx.globalCompositeOperation = 'destination-out';
      roundRectPath(sctx, padX, padTop, CARD_W, CARD_H, 10);
      sctx.fillStyle = '#000';
      sctx.fill();
      return { canvas, pad: padX, padX, padTop, padBot, w: cw, h: ch };
    };

    const makeCircleShadow = (radius, blur, offsetY) => {
      const pad = Math.ceil(blur + Math.abs(offsetY) + 6);
      const dim = (radius + pad) * 2;
      const canvas = createOffscreenCanvas(dim * dpr, dim * dpr);
      const sctx = canvas.getContext('2d');
      sctx.scale(dpr, dpr);
      const c = radius + pad;
      sctx.shadowColor = T.cardShadow;
      sctx.shadowBlur = blur;
      sctx.shadowOffsetX = 0;
      sctx.shadowOffsetY = offsetY;
      sctx.beginPath();
      sctx.arc(c, c, radius, 0, Math.PI * 2);
      sctx.fillStyle = T.cardBg;
      sctx.fill();
      sctx.shadowColor = 'transparent';
      sctx.shadowBlur = 0;
      sctx.shadowOffsetY = 0;
      sctx.globalCompositeOperation = 'destination-out';
      sctx.beginPath();
      sctx.arc(c, c, radius, 0, Math.PI * 2);
      sctx.fillStyle = '#000';
      sctx.fill();
      return { canvas, half: c, size: dim };
    };

    // Pre-rendered styled LOD 0 miniature profile cards packed into ONE tiny GPU atlas!
    // Shares exact silhouette geometry with LOD 1 & LOD 2: avatar on left + text column at tx=76.
    const buildLod0Atlas = () => {
      const isDark = this.themeName === 'dark';
      const pad = 4;
      const cw = CARD_W + pad * 2;
      const ch = CARD_H + pad * 2;
      const sc = 0.42 * dpr; // Crisp at 8-16% zoom on both DPR 1 & DPR 2 (<850px total!)
      const slotW = Math.ceil(cw * sc);
      const slotH = Math.ceil(ch * sc);
      const cols = 4;
      const rows = 5;
      const canvas = createOffscreenCanvas(slotW * cols, slotH * rows);
      const sctx = canvas.getContext('2d');

      const nameBarColor = isDark ? 'rgba(238, 241, 245, 0.66)' : 'rgba(31, 35, 40, 0.62)';
      const dateBarColor = isDark ? 'rgba(163, 174, 189, 0.40)' : 'rgba(92, 99, 106, 0.38)';
      const avatarRingColor = isDark ? 'rgba(255, 255, 255, 0.13)' : 'rgba(60, 52, 40, 0.14)';
      const baseBorder = isDark ? '#3e4756' : '#cfc6b6';

      const specs = [
        { k: 'M', bg: T.cardBg, border: baseBorder, bw: 4.0, accent: T.male, avBg: T.maleSoft },
        { k: 'F', bg: T.cardBg, border: baseBorder, bw: 4.0, accent: T.female, avBg: T.femaleSoft },
        { k: 'U', bg: T.cardBg, border: baseBorder, bw: 4.0, accent: T.other, avBg: T.otherSoft },
        { k: 'focus_M', bg: T.cardBg, border: T.cardBorderFocus, bw: 8.0, accent: T.male, avBg: T.maleSoft },
        { k: 'focus_F', bg: T.cardBg, border: T.cardBorderFocus, bw: 8.0, accent: T.female, avBg: T.femaleSoft },
        { k: 'focus_U', bg: T.cardBg, border: T.cardBorderFocus, bw: 8.0, accent: T.other, avBg: T.otherSoft },
        { k: 'sel_M', bg: T.cardBgSelected, border: T.cardBorderSelected, bw: 8.5, accent: T.male, avBg: T.maleSoft },
        { k: 'sel_F', bg: T.cardBgSelected, border: T.cardBorderSelected, bw: 8.5, accent: T.female, avBg: T.femaleSoft },
        { k: 'sel_U', bg: T.cardBgSelected, border: T.cardBorderSelected, bw: 8.5, accent: T.other, avBg: T.otherSoft },
        { k: 'lca', bg: T.connect.lcaBg, border: T.connect.lcaBorder, bw: 8.5, accent: T.connect.lcaBorder, avBg: isDark ? 'rgba(229, 154, 69, 0.25)' : 'rgba(201, 136, 29, 0.22)' },
        { k: 'lca_all', bg: T.connect.lcaBg, border: T.connect.lcaSharedBorder, bw: 9.0, accent: T.connect.lcaSharedBorder, avBg: isDark ? 'rgba(244, 101, 133, 0.25)' : 'rgba(189, 44, 78, 0.20)' },
        { k: 'path_short', bg: T.cardBg, border: T.connect.shortest, bw: 6.5, accent: T.connect.shortest, avBg: isDark ? 'rgba(245, 166, 56, 0.20)' : 'rgba(212, 122, 20, 0.16)' },
        { k: 'path_blood', bg: T.cardBg, border: T.connect.blood, bw: 6.5, accent: T.connect.blood, avBg: isDark ? 'rgba(244, 101, 133, 0.20)' : 'rgba(189, 44, 78, 0.16)' },
      ];
      for (let i = 0; i < T.connect.focusPalette.length; i++) {
        const fc = T.connect.focusPalette[i];
        specs.push({ k: `cmp_${i}`, bg: T.cardBg, border: fc, bw: 9.0, accent: fc, avBg: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.06)' });
      }

      const map = Object.create(null);
      const R = 11;
      const stripeW = 11;

      for (let i = 0; i < specs.length; i++) {
        const sp = specs[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const sx = col * slotW;
        const sy = row * slotH;

        sctx.save();
        sctx.setTransform(sc, 0, 0, sc, sx + pad * sc, sy + pad * sc);

        // 1. Card body
        roundRectPath(sctx, 0, 0, CARD_W, CARD_H, R);
        sctx.fillStyle = sp.bg;
        sctx.fill();

        // 2. Refined left colored accent stripe (exact rounded left corners, ZERO clip!)
        sctx.fillStyle = sp.accent;
        sctx.beginPath();
        sctx.moveTo(stripeW, 0);
        sctx.lineTo(R, 0);
        sctx.arcTo(0, 0, 0, R, R);
        sctx.lineTo(0, CARD_H - R);
        sctx.arcTo(0, CARD_H, R, CARD_H, R);
        sctx.lineTo(stripeW, CARD_H);
        sctx.closePath();
        sctx.fill();

        // 3. Matching circular avatar placeholder aligned with LOD 1 & LOD 2
        sctx.beginPath();
        sctx.arc(41, CARD_H / 2, 23, 0, Math.PI * 2);
        sctx.fillStyle = sp.avBg;
        sctx.fill();
        sctx.strokeStyle = avatarRingColor;
        sctx.lineWidth = 1.8;
        sctx.stroke();

        // 4. Slim skeleton text bars aligned to LOD 1 & LOD 2 text column (tx = 76)
        roundRectPath(sctx, 76, 16, 122, 7.5, 3.75);
        sctx.fillStyle = nameBarColor;
        sctx.fill();

        roundRectPath(sctx, 76, 35, 80, 6.0, 3.0);
        sctx.fillStyle = dateBarColor;
        sctx.fill();

        // 5. Crisp outer border (frames normal, focus, selected, connect & LCA cleanly)
        roundRectPath(sctx, 0, 0, CARD_W, CARD_H, R);
        sctx.strokeStyle = sp.border;
        sctx.lineWidth = sp.bw;
        sctx.stroke();

        sctx.restore();
        map[sp.k] = { sx, sy };
      }

      return { canvas, sw: slotW, sh: slotH, pad, w: cw, h: ch, map };
    };

    this._sprites = {
      cardNormal: makeCardShadow(8, 2, 12, 10, 14),
      cardElevated: makeCardShadow(16, 4, 24, 24, 24),
      plusNormal: makeCircleShadow(10.5, 5, 2),
      plusHover: makeCircleShadow(10.5, 10, 2),
      fanCenterNormal: makeCircleShadow(fanR, 12, 3),
      fanCenterHover: makeCircleShadow(fanR, 20, 3),
      lod0: buildLod0Atlas(),
    };
    this._spritesKey = key;
    return this._sprites;
  }

  // Permanent world-space 40x40 dot-grid pattern built ONCE per (theme, dpr) — ZERO GPU texture allocs during pan/zoom!
  _getWorldGridPattern(themeName, T) {
    const key = `${themeName}|${this.dpr}`;
    if (this._gridPattern && this._gridKey === key) {
      return this._gridPattern;
    }
    const worldStep = 40;
    const scale = 2; // Crisp 80x80 tile mapped to 40x40 world units
    if (!this._gridTileCanvas) {
      this._gridTileCanvas = createOffscreenCanvas(worldStep * scale, worldStep * scale);
    } else {
      this._gridTileCanvas.width = worldStep * scale;
      this._gridTileCanvas.height = worldStep * scale;
    }
    const gctx = this._gridTileCanvas.getContext('2d');
    gctx.clearRect(0, 0, worldStep * scale, worldStep * scale);
    gctx.fillStyle = T.grid;
    gctx.beginPath();
    gctx.arc(scale, scale, 1.35 * scale, 0, Math.PI * 2);
    gctx.fill();

    const pat = this.ctx.createPattern(this._gridTileCanvas, 'repeat');
    if (pat && typeof DOMMatrix !== 'undefined') {
      pat.setTransform(new DOMMatrix().scale(1 / scale, 1 / scale));
    }
    this._gridPattern = pat;
    this._gridKey = key;
    return pat;
  }

  setTheme(name) {
    const next = name === 'dark' ? 'dark' : 'light';
    if (this.themeName !== next) {
      this.themeName = next;
      this._sprites = null;
      this._gridKey = '';
      this._clearCardAtlases();
      this._expandPillCache.clear();
      this._fanCacheDirty = true;
      this._minimapDirty = true;
    }
    this.requestRender();
  }

  setData(graph, layout, { focusId, selectedId, lineage }) {
    this.graph = graph;
    this.layout = layout;
    this.focusId = focusId;
    this.selectedId = selectedId;
    this.lineage = lineage || { ancestors: new Set(), descendants: new Set(), immediate: new Set() };
    this.hoveredNode = null;
    this.hoveredBadge = null;
    this.hoveredPlus = null;
    this._personTextCache.clear();
    this._clearCardAtlases();
    this._fanCacheDirty = true;
    this._minimapDirty = true;
    this._cachedInsets = null;
    if (layout?.kind === 'fan' && layout.fan?.wedges) {
      for (const w of layout.fan.wedges) {
        if (w._minX === undefined) computeWedgeBounds(w);
      }
    }
    this._buildSpatialIndex();
    this.requestRender();
  }

  setSelection(selectedId, lineage) {
    const changed = this.selectedId !== selectedId;
    this.selectedId = selectedId;
    if (lineage) this.lineage = lineage;
    if (changed) {
      this._minimapDirty = true;
      this._fanCacheDirty = true;
    }
    this.requestRender();
  }

  setConnectLayer(layer) {
    const next = (layer === 'shortest' || layer === 'blood') ? layer : 'both';
    if (this.connectLayer !== next) {
      this.connectLayer = next;
      this._minimapDirty = true;
    }
    this.requestRender();
  }

  setAllowEdit(flag) {
    this.allowEdit = !!flag;
    if (!this.allowEdit) {
      this.quickAddNodeKey = null;
      this.hoveredPlus = null;
    }
    this.requestRender();
  }

  setQuickAddNode(nodeKey) {
    this.quickAddNodeKey = nodeKey || null;
    this.requestRender();
  }

  findNode(nodeKey, personId = null) {
    if (nodeKey) {
      const exact = this.layout.nodes.find(n => n.key === nodeKey);
      if (exact) return exact;
    }
    if (personId != null) {
      return this.layout.nodes.find(n => n.personId === personId) || null;
    }
    return null;
  }

  getNodeScreenRect(nodeKey, personId = null) {
    if (this.layout?.kind === 'fan') return null;
    const n = this.findNode(nodeKey, personId);
    if (!n) return null;
    const center = this.worldToScreen(n.x, n.y);
    const w = CARD_W * this.cam.scale;
    const h = CARD_H * this.cam.scale;
    return {
      node: n,
      cx: center.x,
      cy: center.y,
      x: center.x - w / 2,
      y: center.y - h / 2,
      width: w,
      height: h,
      scale: this.cam.scale,
    };
  }

  getViewportInsets(force = false) {
    if (!force && this._cachedInsets) {
      return this._cachedInsets;
    }
    const isNarrow = this.width < 768;
    let top = isNarrow ? 64 : 72;
    let genTop = top + 28;
    let bottom = isNarrow ? 68 : 62;
    let left = 12;
    let right = 12;

    const topbar = document.getElementById('topbar');
    if (topbar) {
      const r = topbar.getBoundingClientRect();
      if (r.height > 0) {
        top = Math.max(top, Math.ceil(r.bottom) + 10);
        genTop = top + 14;
      }
    }
    const focusBar = document.getElementById('focus-bar');
    if (focusBar && !focusBar.classList.contains('hidden')) {
      const r = focusBar.getBoundingClientRect();
      if (r.height > 0) {
        genTop = Math.max(genTop, Math.ceil(r.bottom) + 14);
        if (isNarrow) top = Math.max(top, Math.ceil(r.bottom) + 10);
      }
    }
    const compareBar = document.getElementById('compare-bar');
    if (compareBar && !compareBar.classList.contains('hidden')) {
      const r = compareBar.getBoundingClientRect();
      if (r.height > 0) {
        top = Math.max(top, Math.ceil(r.bottom) + 10);
        genTop = Math.max(genTop, Math.ceil(r.bottom) + 14);
      }
    }
    const connDrawer = document.getElementById('connection-drawer');
    if (connDrawer && !connDrawer.classList.contains('hidden')) {
      const r = connDrawer.getBoundingClientRect();
      if (isNarrow) {
        if (r.height > 0 && r.top > 0) {
          bottom = Math.max(bottom, Math.ceil(this.height - r.top) + 10);
        }
      } else if (!connDrawer.classList.contains('collapsed') && r.width > 0 && r.right > 0) {
        left = Math.max(left, Math.ceil(r.right) + 12);
      }
    }
    const ctrl = document.getElementById('canvas-controls');
    if (ctrl) {
      const r = ctrl.getBoundingClientRect();
      if (r.height > 0 && r.top > 0) {
        bottom = Math.max(bottom, Math.ceil(this.height - r.top) + 10);
      }
    }
    const insp = document.getElementById('inspector');
    if (insp && !insp.classList.contains('hidden') && !isNarrow) {
      const r = insp.getBoundingClientRect();
      if (r.width > 0 && r.left > 0) {
        right = Math.max(right, Math.ceil(this.width - r.left) + 12);
      }
    }
    this._cachedInsets = { top, bottom, left, right, genTop };
    return this._cachedInsets;
  }

  _shouldShowPlus(n) {
    if (!this.allowEdit) return false;
    if (this.layout?.kind === 'fan') return false;
    if (this.cam.scale < PLUS_BTN_MIN_SCALE) return false;
    return n.personId === this.focusId ||
      n.personId === this.selectedId ||
      n.key === this.hoveredNode?.key ||
      n.key === this.hoveredPlus?.key ||
      n.key === this.quickAddNodeKey;
  }

  _getDownBadgeX(n) {
    if (n.isSibling && (!n.descDir || n.descDir === 'down')) {
      return n.x + 28;
    }
    return (n.hiddenDown > 0 && (!n.descDir || n.descDir === 'down') && this._shouldShowPlus(n))
      ? (n.x - 18) : n.x;
  }

  _getPlusPos(n) {
    if (n.isSibling) {
      return { x: n.x - 26, y: n.y + CARD_H / 2 + 11 };
    }
    if (this.cam.scale >= EXPAND_PILL_MIN_SCALE && n.hiddenDown > 0 && (!n.descDir || n.descDir === 'down')) {
      return { x: n.x + 22, y: n.y + CARD_H / 2 + 11 };
    }
    return { x: n.x, y: n.y + CARD_H / 2 + 7 };
  }

  _getAncBadgePos(n) {
    const dir = n.ancDir || 'up';
    if (dir === 'left') return { x: n.x - CARD_W / 2 - 20, y: n.y, arrow: '◀' };
    if (dir === 'right') return { x: n.x + CARD_W / 2 + 20, y: n.y, arrow: '▶' };
    return { x: n.x, y: n.y - CARD_H / 2 - 11, arrow: '▲' };
  }

  _getDescBadgePos(n) {
    const dir = n.descDir || 'down';
    if (dir === 'left') return { x: n.x - CARD_W / 2 - 20, y: n.y, arrow: '◀' };
    if (dir === 'right') return { x: n.x + CARD_W / 2 + 20, y: n.y, arrow: '▶' };
    return { x: this._getDownBadgeX(n), y: n.y + CARD_H / 2 + 11, arrow: '▼' };
  }

  setMinimapVisible(vis) {
    this.showMinimap = !!vis;
    if (this.minimap) this.minimap.style.display = vis ? 'block' : 'none';
    if (this.showMinimap) this._minimapDirty = true;
    this.requestRender();
  }

  _buildSpatialIndex() {
    this.spatialGrid.clear();
    if (this.layout?.kind === 'fan') return;
    const cs = this.cellSize;
    for (const n of this.layout.nodes) {
      const x0 = Math.floor((n.x - CARD_W / 2 - 44) / cs);
      const x1 = Math.floor((n.x + CARD_W / 2 + 44) / cs);
      const y0 = Math.floor((n.y - CARD_H / 2 - 26) / cs);
      const y1 = Math.floor((n.y + CARD_H / 2 + 32) / cs);
      for (let gx = x0; gx <= x1; gx++) {
        for (let gy = y0; gy <= y1; gy++) {
          const key = spatialKey(gx, gy);
          let arr = this.spatialGrid.get(key);
          if (!arr) { arr = []; this.spatialGrid.set(key, arr); }
          arr.push(n);
        }
      }
    }
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.width / 2) / this.cam.scale + this.cam.x,
      y: (sy - this.height / 2) / this.cam.scale + this.cam.y,
    };
  }

  worldToScreen(wx, wy) {
    return {
      x: (wx - this.cam.x) * this.cam.scale + this.width / 2,
      y: (wy - this.cam.y) * this.cam.scale + this.height / 2,
    };
  }

  _hitTestFan(wx, wy) {
    const fan = this.layout?.fan;
    if (!fan) return { node: null, badge: null, plus: null };
    const r = Math.hypot(wx, wy);
    if (r <= fan.centerRadius) {
      return { node: fan.centerNode, badge: null, plus: null };
    }
    if (r > fan.maxR) return { node: null, badge: null, plus: null };
    let rel = Math.atan2(wy, wx) - fan.startAngle;
    const TWO_PI = Math.PI * 2;
    rel = ((rel % TWO_PI) + TWO_PI) % TWO_PI;
    if (rel > fan.sweep) return { node: null, badge: null, plus: null };

    for (const ring of fan.rings) {
      if (r >= ring.rIn && r <= ring.rOut) {
        const slot = Math.min(ring.slotCount - 1, Math.floor((rel / fan.sweep) * ring.slotCount));
        const w = ring.wedges[slot];
        if (w && w.personId) {
          return { node: w, badge: null, plus: null };
        }
        return { node: null, badge: null, plus: null };
      }
    }
    return { node: null, badge: null, plus: null };
  }

  hitTest(sx, sy, isTouch = false) {
    const wx = (sx - this.width / 2) / this.cam.scale + this.cam.x;
    const wy = (sy - this.height / 2) / this.cam.scale + this.cam.y;

    if (this.layout?.kind === 'fan') {
      return this._hitTestFan(wx, wy);
    }

    const gx = Math.floor(wx / this.cellSize);
    const gy = Math.floor(wy / this.cellSize);
    const candidates = this.spatialGrid.get(spatialKey(gx, gy));
    if (!candidates) return { node: null, badge: null, plus: null };

    // Check '+' quick-add buttons first when zoomed in enough
    if (this.allowEdit && this.cam.scale >= PLUS_BTN_MIN_SCALE) {
      const plusR = Math.max(14, (isTouch ? 24 : 15) / this.cam.scale);
      const plusR2 = plusR * plusR;
      for (let i = candidates.length - 1; i >= 0; i--) {
        const n = candidates[i];
        if (this._shouldShowPlus(n)) {
          const pp = this._getPlusPos(n);
          const dx = wx - pp.x;
          const dy = wy - pp.y;
          if (dx * dx + dy * dy <= plusR2) {
            return { node: n, badge: null, plus: n };
          }
        }
      }
    }

    // Check expand badges when zoomed in enough (matches expand-pill draw threshold)
    if (this.cam.scale >= EXPAND_PILL_MIN_SCALE) {
      const bxHalf = Math.max(22, (isTouch ? 26 : 22) / this.cam.scale);
      const byHalf = Math.max(12, (isTouch ? 22 : 12) / this.cam.scale);
      for (let i = candidates.length - 1; i >= 0; i--) {
        const n = candidates[i];
        if (n.hiddenUp > 0) {
          const bp = this._getAncBadgePos(n);
          if (Math.abs(wx - bp.x) <= bxHalf && Math.abs(wy - bp.y) <= byHalf) {
            return { node: n, badge: { node: n, dir: 'up' }, plus: null };
          }
        }
        if (n.hiddenDown > 0) {
          const bp = this._getDescBadgePos(n);
          if (Math.abs(wx - bp.x) <= bxHalf && Math.abs(wy - bp.y) <= byHalf) {
            return { node: n, badge: { node: n, dir: 'down' }, plus: null };
          }
        }
      }
    }

    const hw = CARD_W / 2;
    const hh = CARD_H / 2;
    for (let i = candidates.length - 1; i >= 0; i--) {
      const n = candidates[i];
      if (wx >= n.x - hw && wx <= n.x + hw && wy >= n.y - hh && wy <= n.y + hh) {
        return { node: n, badge: null, plus: null };
      }
    }
    return { node: null, badge: null, plus: null };
  }

  _notifyZoomChange(scale) {
    const pct = Math.round(scale * 100);
    if (pct !== this._lastZoomPct) {
      this._lastZoomPct = pct;
      this.callbacks.onZoomChange?.(scale);
    }
  }

  flyTo(worldX, worldY, targetScale = null, duration = 380) {
    const s = targetScale !== null ? Math.max(0.06, Math.min(2.5, targetScale)) : this.cam.scale;
    if (duration <= 0) {
      this.anim = null;
      this.cam.x = worldX;
      this.cam.y = worldY;
      this.cam.scale = s;
      this._notifyZoomChange(s);
      this.requestRender();
      return;
    }
    this.anim = {
      startTime: performance.now(),
      duration,
      from: { x: this.cam.x, y: this.cam.y, scale: this.cam.scale },
      to: { x: worldX, y: worldY, scale: s },
    };
    this.requestRender();
  }

  centerOnPerson(personId, targetScale = null, duration = 380) {
    if (this.layout?.kind === 'fan' && personId === this.focusId && targetScale === null) {
      this.fitBounds(duration);
      return true;
    }
    const node = this.layout.nodes.find(n => n.personId === personId);
    if (!node) return false;
    const defaultMin = this.width < 640 ? 0.78 : 0.85;
    const s = targetScale ?? Math.max(this.cam.scale, defaultMin);
    const insets = this.getViewportInsets(true);
    const usableCx = (insets.left + (this.width - insets.right)) / 2;
    const usableCy = (insets.top + (this.height - insets.bottom)) / 2;
    const camX = node.x - (usableCx - this.width / 2) / s;
    const camY = node.y - (usableCy - this.height / 2) / s;
    this.flyTo(camX, camY, s, duration);
    return true;
  }

  _getFitTopInset(insets) {
    const hasTopColPills = Boolean(
      this.showGenGuides && this.layout?.genCols?.length && this.width >= 640
    );
    return hasTopColPills ? Math.max(insets.top, insets.genTop + 28) : insets.top;
  }

  computeFitScale(padding = null, insetsOverride = null) {
    const b = this.layout.bounds;
    const bw = Math.max(260, b.maxX - b.minX);
    const bh = Math.max(160, b.maxY - b.minY);
    const insets = insetsOverride || this.getViewportInsets(true);
    const topInset = this._getFitTopInset(insets);
    const padX = padding ?? (this.width < 640 ? 20 : 56);
    const padY = padding ?? (this.width < 640 ? 20 : 40);
    const availW = Math.max(180, this.width - insets.left - insets.right - padX * 2);
    const availH = Math.max(160, this.height - topInset - insets.bottom - padY * 2);
    return Math.max(0.06, Math.min(1.15, Math.min(availW / bw, availH / bh)));
  }

  fitBounds(duration = 380, padding = null) {
    const b = this.layout.bounds;
    const insets = this.getViewportInsets(true);
    const topInset = this._getFitTopInset(insets);
    const scale = this.computeFitScale(padding, insets);
    const usableCx = (insets.left + (this.width - insets.right)) / 2;
    const usableCy = (topInset + (this.height - insets.bottom)) / 2;
    const centerWorldX = (b.minX + b.maxX) / 2;
    const centerWorldY = (b.minY + b.maxY) / 2;
    const camX = centerWorldX - (usableCx - this.width / 2) / scale;
    const camY = centerWorldY - (usableCy - this.height / 2) / scale;
    this.flyTo(camX, camY, scale, duration);
  }

  zoomBy(factor, screenX = this.width / 2, screenY = this.height / 2) {
    this.anim = null;
    const oldScale = this.cam.scale;
    const newScale = Math.max(0.05, Math.min(2.6, oldScale * factor));
    const wx = (screenX - this.width / 2) / oldScale + this.cam.x;
    const wy = (screenY - this.height / 2) / oldScale + this.cam.y;
    this.cam.scale = newScale;
    this.cam.x = wx - (screenX - this.width / 2) / newScale;
    this.cam.y = wy - (screenY - this.height / 2) / newScale;
    this.requestRender();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const newDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (newDpr !== this.dpr) {
      this.dpr = newDpr;
      this._sprites = null;
      this._gridKey = '';
      this._clearCardAtlases();
      this._expandPillCache.clear();
      this._fanCacheDirty = true;
      this.imageCache.clearCircleSprites();
    }
    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));
    this._canvasRect = { left: rect.left, top: rect.top, width: this.width, height: this.height };
    this._cachedInsets = null;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    if (this.minimap) {
      const isNarrow = this.width < 768;
      const mw = isNarrow ? Math.min(164, Math.max(132, Math.floor(this.width * 0.44))) : 210;
      const mh = isNarrow ? Math.round(mw * 0.62) : 132;
      this.minimap.width = Math.floor(mw * this.dpr);
      this.minimap.height = Math.floor(mh * this.dpr);
      this.minimap.style.width = `${mw}px`;
      this.minimap.style.height = `${mh}px`;
      this._minimapDirty = true;
    }
    this.requestRender();
  }

  // Demand-driven RAF scheduler: ZERO idle CPU wakeups when static!
  requestRender() {
    this.dirty = true;
    if (this.rafId === null) {
      this.rafId = requestAnimationFrame(this._boundTick);
    }
  }

  _tick(now) {
    this.rafId = null;
    if (this.anim) {
      const tVal = Math.min(1, (now - this.anim.startTime) / this.anim.duration);
      const ease = 1 - Math.pow(1 - tVal, 3);
      this.cam.x = this.anim.from.x + (this.anim.to.x - this.anim.from.x) * ease;
      this.cam.y = this.anim.from.y + (this.anim.to.y - this.anim.from.y) * ease;
      this.cam.scale = this.anim.from.scale + (this.anim.to.scale - this.anim.from.scale) * ease;
      this.dirty = true;
      this._notifyZoomChange(this.cam.scale);
      if (tVal >= 1) this.anim = null;
    }
    if (this.dirty) {
      this.dirty = false;
      this._render();
      if (this.showMinimap && this.mctx) this._renderMinimap();
    }
    if (this.anim || this.dirty) {
      this.rafId = requestAnimationFrame(this._boundTick);
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.resize());

    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
      try { this.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      this.anim = null;
      if (this.pointers.size === 1) {
        this.isDragging = true;
        this.dragMoved = false;
        this.dragPointerType = e.pointerType || 'mouse';
        this.dragStart = { x: e.clientX, y: e.clientY, camX: this.cam.x, camY: this.cam.y };
        if (e.pointerType !== 'touch' && this.canvas.style.cursor !== 'grabbing') {
          this.canvas.style.cursor = 'grabbing';
        }
      } else if (this.pointers.size === 2) {
        const pts = [...this.pointers.values()];
        this.isDragging = true;
        this.dragMoved = true;
        this.pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.pinchMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const sx = e.clientX - this._canvasRect.left;
      const sy = e.clientY - this._canvasRect.top;

      if (this.pointers.has(e.pointerId)) {
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      }

      if (this.pointers.size === 2) {
        const pts = [...this.pointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        if (this.pinchMid) {
          const mdx = midX - this.pinchMid.x;
          const mdy = midY - this.pinchMid.y;
          this.cam.x -= mdx / this.cam.scale;
          this.cam.y -= mdy / this.cam.scale;
        }
        if (this.pinchDist > 4 && dist > 4) {
          const cx = midX - this._canvasRect.left;
          const cy = midY - this._canvasRect.top;
          this.zoomBy(dist / this.pinchDist, cx, cy);
        } else {
          this.requestRender();
        }
        this.pinchDist = dist;
        this.pinchMid = { x: midX, y: midY };
        this.dragMoved = true;
        return;
      }

      if (this.isDragging && this.pointers.size === 1) {
        const dx = e.clientX - this.dragStart.x;
        const dy = e.clientY - this.dragStart.y;
        const thresh = this.dragPointerType === 'touch' ? 9 : 4;
        if (!this.dragMoved && (dx * dx + dy * dy > thresh * thresh)) this.dragMoved = true;
        if (this.dragMoved) {
          this.cam.x = this.dragStart.camX - dx / this.cam.scale;
          this.cam.y = this.dragStart.camY - dy / this.cam.scale;
          this.requestRender();
        }
        return;
      }

      if (e.pointerType === 'touch') return;

      const hit = this.hitTest(sx, sy, false);
      const changed = (hit.node?.key !== this.hoveredNode?.key) ||
        (hit.badge?.dir !== this.hoveredBadge?.dir) ||
        (hit.badge?.node?.key !== this.hoveredBadge?.node?.key) ||
        (hit.plus?.key !== this.hoveredPlus?.key);
      if (changed) {
        this.hoveredNode = hit.node;
        this.hoveredBadge = hit.badge;
        this.hoveredPlus = hit.plus;
        const nextCursor = (hit.node || hit.plus) ? 'pointer' : 'grab';
        if (this.canvas.style.cursor !== nextCursor) {
          this.canvas.style.cursor = nextCursor;
        }
        this.requestRender();
      }
    });

    const onUp = (e) => {
      const wasTouch = e.pointerType === 'touch';
      this.pointers.delete(e.pointerId);
      if (this.pointers.size === 1) {
        const rem = [...this.pointers.values()][0];
        this.pinchDist = 0;
        this.pinchMid = null;
        this.isDragging = true;
        this.dragMoved = true;
        this.dragPointerType = rem.type || 'touch';
        this.dragStart = { x: rem.x, y: rem.y, camX: this.cam.x, camY: this.cam.y };
        return;
      }
      if (this.pointers.size < 2) {
        this.pinchDist = 0;
        this.pinchMid = null;
      }
      if (!this.isDragging) return;
      this.isDragging = false;
      const sx = e.clientX - this._canvasRect.left;
      const sy = e.clientY - this._canvasRect.top;
      const hit = this.hitTest(sx, sy, wasTouch);
      if (!wasTouch) {
        const nextCursor = (hit.node || hit.plus) ? 'pointer' : 'grab';
        if (this.canvas.style.cursor !== nextCursor) this.canvas.style.cursor = nextCursor;
      }

      if (!this.dragMoved && e.type !== 'pointercancel') {
        if (hit.plus) {
          this.callbacks.onQuickAdd?.(hit.plus.personId, hit.plus.key);
        } else if (hit.badge) {
          this.callbacks.onExpandBadge?.(hit.badge.node.personId, hit.badge.dir);
        } else if (hit.node) {
          this.callbacks.onSelectPerson?.(hit.node.personId);
        } else {
          this.callbacks.onBackgroundClick?.();
        }
      }
    };

    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);

    this.canvas.addEventListener('dblclick', (e) => {
      const hit = this.hitTest(e.clientX - this._canvasRect.left, e.clientY - this._canvasRect.top);
      if (hit.node && !hit.plus && !hit.badge) {
        this.callbacks.onFocusPerson?.(hit.node.personId);
      }
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const sx = e.clientX - this._canvasRect.left;
      const sy = e.clientY - this._canvasRect.top;
      const delta = e.deltaY;
      const factor = Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0014));
      this.zoomBy(factor, sx, sy);
    }, { passive: false });

    if (this.minimap) {
      const jumpMinimap = (e) => {
        const rect = this.minimap.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const b = this.layout.bounds;
        const pad = 120;
        const bw = Math.max(400, (b.maxX - b.minX) + pad * 2);
        const bh = Math.max(300, (b.maxY - b.minY) + pad * 2);
        const scale = Math.min(rect.width / bw, rect.height / bh);
        const ox = (rect.width - bw * scale) / 2;
        const oy = (rect.height - bh * scale) / 2;
        const wx = (mx - ox) / scale + (b.minX - pad);
        const wy = (my - oy) / scale + (b.minY - pad);
        this.anim = null;
        this.cam.x = wx;
        this.cam.y = wy;
        this.requestRender();
      };
      this.minimap.addEventListener('pointerdown', (e) => {
        this.minimapDragging = true;
        try { this.minimap.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        jumpMinimap(e);
      });
      this.minimap.addEventListener('pointermove', (e) => {
        if (this.minimapDragging) jumpMinimap(e);
      });
      this.minimap.addEventListener('pointerup', () => { this.minimapDragging = false; });
      this.minimap.addEventListener('pointercancel', () => { this.minimapDragging = false; });
    }
  }

  _drawPortraitCircle(ctx, p, cx, cy, r, T, borderColor = null, borderW = 1.2) {
    const size = r * 2;
    const sprite = p.thumb_url ? this.imageCache.getCircleSprite(p.thumb_url) : null;

    if (sprite) {
      // Single pre-clipped circular atlas draw — ONE shared GPU texture, ZERO ctx.clip()!
      ctx.drawImage(sprite.canvas, sprite.ix, sprite.iy, sprite.isize, sprite.isize, cx - r, cy - r, size, size);
    } else {
      const accent = p.sex === 'M' ? T.male : (p.sex === 'F' ? T.female : T.other);
      const soft = p.sex === 'M' ? T.maleSoft : (p.sex === 'F' ? T.femaleSoft : T.otherSoft);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = soft;
      ctx.fill();

      const ps = this._getPersonStrings(p);
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.max(10, Math.round(r * 0.64))}px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ps.initials, cx, cy + 0.5);
    }

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = borderColor || T.cardBorder;
    ctx.lineWidth = borderW;
    ctx.stroke();
  }

  _drawMarriageYearPill(ctx, mx, my, m, T) {
    const label = m.relationType === 'divorced'
      ? (m.marriageYear ? `×${m.marriageYear}` : '×')
      : `${m.marriageYear}`;
    const font = `600 9.5px ${FONT_STACK}`;
    const tw = this.textCache.measureWidth(ctx, font, label);
    const pw = tw + 8;
    roundRectPath(ctx, mx - pw / 2, my - 7, pw, 14, 7);
    ctx.fillStyle = T.pillYearBg;
    ctx.fill();
    ctx.strokeStyle = T.pillYearBorder;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = T.textSecondary;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, mx, my + 0.5);
  }

  _render() {
    const ctx = this.ctx;
    const T = THEMES[this.themeName];
    const { width, height, dpr, cam } = this;
    this._notifyZoomChange(cam.scale);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Background fill
    ctx.fillStyle = T.bg;
    ctx.fillRect(0, 0, width, height);

    // Transform into world space
    ctx.translate(width / 2, height / 2);
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-cam.x, -cam.y);

    // Visible world rectangle (with margin for frustum culling)
    const halfW = (width / 2) / cam.scale;
    const halfH = (height / 2) / cam.scale;
    const viewLeft = cam.x - halfW - CARD_W;
    const viewRight = cam.x + halfW + CARD_W;
    const viewTop = cam.y - halfH - CARD_H * 2;
    const viewBottom = cam.y + halfH + CARD_H * 2;

    // 2. Subtle dot grid via permanent world-space CanvasPattern (1 fillRect, ZERO texture reallocation!)
    if (cam.scale >= 0.35) {
      const gridPat = this._getWorldGridPattern(this.themeName, T);
      if (gridPat) {
        ctx.fillStyle = gridPat;
        ctx.fillRect(cam.x - halfW, cam.y - halfH, halfW * 2, halfH * 2);
      }
    }

    if (this.layout?.kind === 'fan') {
      this._renderFan(ctx, T, viewLeft, viewRight, viewTop, viewBottom);
      ctx.restore();
      this.callbacks.onRender?.();
      return;
    }

    // 3a. Batched horizontal generation guide lines (1 stroke call!)
    if (this.showGenGuides && this.layout.genRows?.length) {
      ctx.strokeStyle = T.genLine;
      ctx.lineWidth = 1 / cam.scale;
      ctx.beginPath();
      let anyRow = false;
      for (const row of this.layout.genRows) {
        if (row.y < viewTop || row.y > viewBottom) continue;
        ctx.moveTo(viewLeft, row.y);
        ctx.lineTo(viewRight, row.y);
        anyRow = true;
      }
      if (anyRow) ctx.stroke();
    }

    // 3b. Batched vertical generation guide columns (1 stroke call!)
    if (this.showGenGuides && this.layout.genCols?.length) {
      ctx.strokeStyle = T.genLine;
      ctx.lineWidth = 1 / cam.scale;
      ctx.beginPath();
      let anyCol = false;
      for (const col of this.layout.genCols) {
        if (col.x < viewLeft || col.x > viewRight) continue;
        ctx.moveTo(col.x, viewTop);
        ctx.lineTo(col.x, viewBottom);
        anyCol = true;
      }
      if (anyCol) ctx.stroke();
    }

    const activeId = this.selectedId;
    const hasLineageHighlight = !!activeId;
    const ancSet = this.lineage.ancestors;
    const descSet = this.lineage.descendants;

    const isHighlightedPerson = (pid) => {
      if (!hasLineageHighlight) return false;
      return pid === activeId || ancSet.has(pid) || descSet.has(pid);
    };

    const isMergedMode = this.layout.mode === 'merged' && !!this.layout.connectionOverlay;

    // 4. Child / Parent-to-Child Connectors (batched base + highlighted passes for BOTH vertical & horizontal!)
    const lineWidth = Math.max(1.3, Math.min(2.2, 1.6 / Math.sqrt(Math.max(0.25, cam.scale))));
    const batchedVertBase = [];
    const batchedVertAdopted = [];
    const specialVertEdges = [];
    const batchedHorizBase = [];
    const batchedHorizHiAnc = [];
    const batchedHorizHiDesc = [];

    for (const e of this.layout.childEdges) {
      if (e.type === 'compass-bridge') {
        this._drawCompassBridge(ctx, e, T, lineWidth, hasLineageHighlight, activeId, ancSet, descSet);
        continue;
      }

      if (e.orientation === 'h') {
        const minX = Math.min(e.trunkX, e.gutterMinX) - 20;
        const maxX = Math.max(e.trunkX, e.gutterMaxX) + 20;
        if (maxX < viewLeft || minX > viewRight || e.spanMaxY < viewTop || e.spanMinY > viewBottom) {
          continue;
        }
        if (!hasLineageHighlight) {
          batchedHorizBase.push(e);
        } else {
          const parentInAnc = e.parentIds.some(pid => ancSet.has(pid));
          const parentIsActiveOrDesc = e.parentIds.some(pid => pid === activeId || descSet.has(pid));
          const anyChildAnc = e.children.some(c => c.childId === activeId || ancSet.has(c.childId));
          const anyChildDesc = e.children.some(c => descSet.has(c.childId));
          if (parentInAnc && anyChildAnc) batchedHorizHiAnc.push(e);
          else if (parentIsActiveOrDesc && anyChildDesc) batchedHorizHiDesc.push(e);
          else batchedHorizBase.push(e);
        }
        continue;
      }

      // Vertical bus edge
      if (e.spanMax < viewLeft || e.spanMin > viewRight || e.bottomY < viewTop || e.topY > viewBottom) {
        continue;
      }

      if (isMergedMode) {
        if (e.waypoints && e.waypoints.length >= 2) {
          specialVertEdges.push({ e, stroke: T.edgeDim, widthMul: 1 });
        } else {
          batchedVertBase.push(e);
        }
        continue;
      }

      if (!hasLineageHighlight) {
        if (e.waypoints && e.waypoints.length >= 2) {
          specialVertEdges.push({ e, stroke: T.edge, widthMul: 1 });
        } else {
          batchedVertBase.push(e);
        }
        continue;
      }

      const parentInAnc = e.parentIds.some(pid => ancSet.has(pid));
      const parentIsActiveOrDesc = e.parentIds.some(pid => pid === activeId || descSet.has(pid));
      const anyChildAnc = e.children.some(c => c.childId === activeId || ancSet.has(c.childId));
      const anyChildDesc = e.children.some(c => descSet.has(c.childId));

      if (parentInAnc && anyChildAnc) {
        specialVertEdges.push({ e, stroke: T.edgeHighlightAnc, widthMul: 1.65 });
      } else if (parentIsActiveOrDesc && anyChildDesc) {
        specialVertEdges.push({ e, stroke: T.edgeHighlightDesc, widthMul: 1.65 });
      } else if (e.waypoints && e.waypoints.length >= 2) {
        specialVertEdges.push({ e, stroke: T.edgeDim, widthMul: 1 });
      } else {
        batchedVertBase.push(e);
      }
    }

    // Draw all uniform-style vertical bus edges in ONE single stroke call!
    if (batchedVertBase.length) {
      ctx.strokeStyle = (hasLineageHighlight || isMergedMode) ? T.edgeDim : T.edge;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (const e of batchedVertBase) {
        const busY = e.busY ?? ((e.topY + e.bottomY) / 2);
        ctx.moveTo(e.trunkX, e.topY);
        ctx.lineTo(e.trunkX, busY);
        if (e.spanMax > e.spanMin) {
          ctx.moveTo(e.spanMin, busY);
          ctx.lineTo(e.spanMax, busY);
        }
        for (const c of e.children) {
          if (c.relationship && c.relationship !== 'biological') {
            batchedVertAdopted.push({ x: c.x, busY, y: c.y });
          } else {
            ctx.moveTo(c.x, busY);
            ctx.lineTo(c.x, c.y);
          }
        }
      }
      ctx.stroke();

      if (batchedVertAdopted.length) {
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        for (const c of batchedVertAdopted) {
          ctx.moveTo(c.x, c.busY);
          ctx.lineTo(c.x, c.y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // Draw highlighted / waypoint vertical edges on top
    if (specialVertEdges.length) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const { e, stroke, widthMul } of specialVertEdges) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth * widthMul;
        if (e.waypoints && e.waypoints.length >= 2) {
          const nonBio = e.children.length === 1 && e.children[0].relationship && e.children[0].relationship !== 'biological';
          if (nonBio) ctx.setLineDash([6, 4]);
          ctx.beginPath();
          traceRoundedPolyline(ctx, e.waypoints, 10);
          ctx.stroke();
          if (nonBio) ctx.setLineDash([]);
          continue;
        }
        const busY = e.busY ?? ((e.topY + e.bottomY) / 2);
        ctx.beginPath();
        ctx.moveTo(e.trunkX, e.topY);
        ctx.lineTo(e.trunkX, busY);
        if (e.spanMax > e.spanMin) {
          ctx.moveTo(e.spanMin, busY);
          ctx.lineTo(e.spanMax, busY);
        }
        const adoptedDrops = [];
        for (const c of e.children) {
          if (c.relationship && c.relationship !== 'biological') {
            adoptedDrops.push(c);
          } else {
            ctx.moveTo(c.x, busY);
            ctx.lineTo(c.x, c.y);
          }
        }
        ctx.stroke();
        if (adoptedDrops.length) {
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          for (const c of adoptedDrops) {
            ctx.moveTo(c.x, busY);
            ctx.lineTo(c.x, c.y);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }

    // Draw batched horizontal child edges (1 stroke per uniform style instead of 150-380+ calls!)
    if (batchedHorizBase.length) {
      this._drawBatchedHorizEdges(ctx, batchedHorizBase, (hasLineageHighlight || isMergedMode) ? T.edgeDim : T.edge, lineWidth);
    }
    if (batchedHorizHiAnc.length) {
      this._drawBatchedHorizEdges(ctx, batchedHorizHiAnc, T.edgeHighlightAnc, lineWidth * 1.65);
    }
    if (batchedHorizHiDesc.length) {
      this._drawBatchedHorizEdges(ctx, batchedHorizHiDesc, T.edgeHighlightDesc, lineWidth * 1.65);
    }

    // 5. Marriage / Partnership Bars (batched straight base bars + special/highlighted bars)
    const batchedMarriages = [];
    const specialMarriages = [];
    const marriagePills = [];

    for (const m of this.layout.marriageEdges) {
      if (m.vertical) {
        const minY = Math.min(m.y1, m.y2) - 10;
        const maxY = Math.max(m.y1, m.y2) + 10;
        if (m.x + 30 < viewLeft || m.x - 30 > viewRight || maxY < viewTop || minY > viewBottom) continue;

        const isHi = hasLineageHighlight && (isHighlightedPerson(m.p1Id) || isHighlightedPerson(m.p2Id));
        if (!isHi && m.relationType !== 'divorced') {
          batchedMarriages.push(m);
        } else {
          specialMarriages.push({ m, isHi });
        }
        if (cam.scale >= MARRIAGE_PILL_MIN_SCALE && (m.marriageYear || m.relationType === 'divorced')) {
          marriagePills.push({ x: m.x, y: (m.y1 + m.y2) / 2, m });
        }
        continue;
      }

      const minX = Math.min(m.x1, m.x2), maxX = Math.max(m.x1, m.x2);
      const minY = m.crossGen ? Math.min(m.y1, m.y2) : (m.arched ? Math.min(m.y1, m.archY) : m.y - 20);
      const maxY = m.crossGen ? Math.max(m.y1, m.y2) : (m.arched ? Math.max(m.y1, m.archY) + 10 : m.y + 20);
      if (maxX < viewLeft || minX > viewRight || maxY < viewTop || minY > viewBottom) continue;

      const isHi = !isMergedMode && hasLineageHighlight && (isHighlightedPerson(m.p1Id) || isHighlightedPerson(m.p2Id));
      if (!isHi && m.relationType !== 'divorced' && !m.arched && !m.crossGen && !m.isLong) {
        batchedMarriages.push(m);
      } else {
        specialMarriages.push({ m, isHi });
      }

      if (!m.crossGen && !m.isLong && !m.arched && cam.scale >= 0.58 && (m.marriageYear || m.relationType === 'divorced')) {
        marriagePills.push({ x: (m.x1 + m.x2) / 2, y: m.y - 12, m });
      }
    }

    if (batchedMarriages.length) {
      ctx.strokeStyle = (hasLineageHighlight || isMergedMode) ? T.edgeDim : T.edgeMarriage;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (const m of batchedMarriages) {
        if (m.vertical) {
          ctx.moveTo(m.x, m.y1);
          ctx.lineTo(m.x, m.y2);
        } else {
          ctx.moveTo(m.x1, m.y);
          ctx.lineTo(m.x2, m.y);
        }
      }
      ctx.stroke();
    }

    if (specialMarriages.length) {
      for (const { m, isHi } of specialMarriages) {
        ctx.strokeStyle = isHi
          ? ((ancSet.has(m.p1Id) || ancSet.has(m.p2Id)) ? T.edgeHighlightAnc : T.edgeHighlightDesc)
          : ((hasLineageHighlight || isMergedMode) ? T.edgeDim : T.edgeMarriage);
        ctx.lineWidth = isHi ? 2.6 : 2.0;
        const isDiv = m.relationType === 'divorced';
        if (isDiv) ctx.setLineDash(m.vertical ? [4, 3] : [5, 4]);
        ctx.beginPath();
        if (m.vertical) {
          ctx.moveTo(m.x, m.y1);
          ctx.lineTo(m.x, m.y2);
        } else if (m.arched) {
          traceRoundedPolyline(ctx, [[m.x1, m.y1], [m.x1, m.archY], [m.x2, m.archY], [m.x2, m.y2]], 9);
        } else if (m.crossGen) {
          ctx.moveTo(m.x1, m.y1);
          const midY = (m.y1 + m.y2) / 2;
          ctx.bezierCurveTo(m.x1, midY, m.x2, midY, m.x2, m.y2);
        } else if (m.isLong) {
          const archY = m.y + CARD_H / 2 + 12;
          ctx.moveTo(m.x1, m.y);
          ctx.lineTo(m.x1 + 8, m.y);
          ctx.lineTo(m.x1 + 8, archY);
          ctx.lineTo(m.x2 - 8, archY);
          ctx.lineTo(m.x2 - 8, m.y);
          ctx.lineTo(m.x2, m.y);
        } else {
          ctx.moveTo(m.x1, m.y);
          ctx.lineTo(m.x2, m.y);
        }
        ctx.stroke();
        if (isDiv) ctx.setLineDash([]);
      }
    }

    if (marriagePills.length) {
      for (const mp of marriagePills) {
        this._drawMarriageYearPill(ctx, mp.x, mp.y, mp.m, T);
      }
    }

    // 5a. Merged-Mode Connection Path Overlays
    if (isMergedMode) {
      this._drawConnectionOverlay(ctx, this.layout.connectionOverlay, T, lineWidth);
    }

    // 5b. Subtle directional section labels
    if (this.layout.sectionLabels?.length && cam.scale >= 0.22) {
      const font = `600 11.5px ${FONT_STACK}`;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const lbl of this.layout.sectionLabels) {
        if (lbl.x + 120 < viewLeft || lbl.x - 120 > viewRight || lbl.y + 30 < viewTop || lbl.y - 30 > viewBottom) continue;
        const text = `${lbl.prefix || ''}${t(lbl.i18nKey)}${lbl.suffix || ''}`;
        const palette = T.sectionPills[lbl.tone] || T.sectionPills.neutral;
        const tw = this.textCache.measureWidth(ctx, font, text);
        const pw = tw + 18;
        const ph = 22;
        roundRectPath(ctx, lbl.x - pw / 2, lbl.y - ph / 2, pw, ph, 11);
        ctx.fillStyle = palette.bg;
        ctx.fill();
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = palette.text;
        ctx.fillText(text, lbl.x, lbl.y + 0.5);
      }
    }

    // 6. Person Cards (culled + Styled LOD 0 + Unified LOD 1 + Expanded Baked-Shadow LOD 2 + Progressive Budget!)
    const lod = cam.scale < LOD0_MAX_SCALE ? 0 : (cam.scale < LOD1_MAX_SCALE ? 1 : 2);
    const sprites = this._ensureSprites();
    const hw = CARD_W / 2;
    const hh = CARD_H / 2;

    if (lod === 0) {
      // Ultra-fast Styled LOD 0: 1 atlas drawImage per visible mini-profile card, ZERO path/text work!
      const showShort = this.connectLayer === 'both' || this.connectLayer === 'shortest';
      const showBlood = this.connectLayer === 'both' || this.connectLayer === 'blood';
      let curAlpha = 1;
      for (const n of this.layout.nodes) {
        if (n.x + hw < viewLeft || n.x - hw > viewRight || n.y + hh < viewTop || n.y - hh > viewBottom) continue;
        const p = this.graph?.personById.get(n.personId);
        if (!p) continue;
        const isSelected = p.id === activeId;
        const isFocus = p.id === this.focusId;
        const hasFocusBadge = isMergedMode && typeof n.focusIndex === 'number' && n.focusIndex >= 0;
        const isActiveShort = isMergedMode && showShort && !!n.onShortestPath;
        const isActiveBlood = isMergedMode && showBlood && !!n.onBloodPath;
        const isActiveLca = isMergedMode && showBlood && !!n.isLca;
        let alpha = 1;
        if (isMergedMode) {
          const isKey = hasFocusBadge || isActiveLca || isActiveShort || isActiveBlood;
          if (!isSelected && !isKey) alpha = 0.66;
        } else if (hasLineageHighlight && !isSelected && !ancSet.has(p.id) && !descSet.has(p.id) && !this.lineage.immediate.has(p.id)) {
          alpha = 0.38;
        }
        if (alpha !== curAlpha) {
          ctx.globalAlpha = alpha;
          curAlpha = alpha;
        }
        this._drawLod0Sprite(ctx, n.x - hw, n.y - hh, n, p, T, isSelected, isFocus, hasFocusBadge, isActiveLca, isActiveShort, isActiveBlood, sprites);
      }
      if (curAlpha !== 1) ctx.globalAlpha = 1;
    } else {
      // Collect visible nodes first so we run TWO CLEAN PASSES:
      // Pass A: Pre-rasterize up to budget uncached sprites into compact ~512px atlas pages (ZERO interleaved blits!)
      // Pass B: Pure read-only blits onto main canvas (at most ONE 1 MB page sync per frame!)
      const visibleItems = [];
      const showShortest = this.connectLayer === 'both' || this.connectLayer === 'shortest';
      const showBlood = this.connectLayer === 'both' || this.connectLayer === 'blood';
      const useLod2Sprite = lod === 2 && cam.scale <= 1.25;

      for (const n of this.layout.nodes) {
        if (n.x + hw < viewLeft || n.x - hw > viewRight || n.y + hh < viewTop || n.y - hh > viewBottom) continue;
        const p = this.graph?.personById.get(n.personId);
        if (!p) continue;

        const isSelected = p.id === activeId;
        const isFocus = p.id === this.focusId;
        const isQuickAdd = this.quickAddNodeKey === n.key;
        const isHovered = this.hoveredNode?.key === n.key;
        const isAnc = hasLineageHighlight && ancSet.has(p.id);
        const isDesc = hasLineageHighlight && descSet.has(p.id);
        const hasFocusBadge = isMergedMode && typeof n.focusIndex === 'number' && n.focusIndex >= 0;
        const focusColor = hasFocusBadge ? T.connect.focusPalette[n.focusIndex % T.connect.focusPalette.length] : null;
        const isActiveShort = isMergedMode && showShortest && !!n.onShortestPath;
        const isActiveBlood = isMergedMode && showBlood && !!n.onBloodPath;
        const isActiveLca = isMergedMode && showBlood && !!n.isLca;
        const isKeyMergedNode = hasFocusBadge || isActiveShort || isActiveBlood || isActiveLca;
        const isElevated = isHovered || isSelected || hasFocusBadge || isActiveLca;
        const isPriority = isElevated || isFocus || isQuickAdd;

        let isDimmed = false;
        let dimAlpha = 0.42;
        if (isMergedMode) {
          if (!isQuickAdd && !isSelected && !isHovered && !isKeyMergedNode) {
            isDimmed = true;
            dimAlpha = hasLineageHighlight && (isAnc || isDesc || this.lineage.immediate.has(p.id)) ? 0.88 : 0.72;
          }
        } else {
          isDimmed = !isQuickAdd && hasLineageHighlight && !isSelected && !isAnc && !isDesc && !this.lineage.immediate.has(p.id);
        }

        const bgColor = isSelected ? T.cardBgSelected : (isHovered ? T.cardBgHover : T.cardBg);
        let borderColor = T.cardBorder;
        let borderW = 1.25;
        if (isQuickAdd) { borderColor = T.cardBorderFocus; borderW = 2.8; }
        else if (hasFocusBadge) { borderColor = focusColor; borderW = isSelected ? 3.0 : 2.6; }
        else if (isActiveLca) { borderColor = n.isSharedAllLca ? T.connect.lcaSharedBorder : T.connect.lcaBorder; borderW = isSelected ? 2.8 : 2.4; }
        else if (isSelected) { borderColor = T.cardBorderSelected; borderW = 2.4; }
        else if (isActiveShort && isActiveBlood) { borderColor = T.connect.shortest; borderW = 2.0; }
        else if (isActiveShort) { borderColor = T.connect.shortest; borderW = 1.9; }
        else if (isActiveBlood) { borderColor = T.connect.blood; borderW = 1.8; }
        else if (isFocus) { borderColor = T.cardBorderFocus; borderW = 2.2; }
        else if (isHovered) { borderColor = T.cardBorderHover; borderW = 1.8; }
        else if (hasLineageHighlight && isAnc) { borderColor = T.edgeHighlightAnc; borderW = 1.6; }
        else if (hasLineageHighlight && isDesc) { borderColor = T.edgeHighlightDesc; borderW = 1.6; }

        visibleItems.push({
          n, p, isSelected, isFocus, isQuickAdd, isHovered,
          hasFocusBadge, focusColor, isActiveShort, isActiveBlood, isActiveLca,
          isElevated, isPriority, isDimmed, dimAlpha, bgColor, borderColor, borderW,
          sprite: null,
        });
      }

      // Pass A: Warm sprites within tight per-frame time/count budget (ZERO main-canvas blits during writes!)
      const rasterBudget = {
        count: 0,
        t0: performance.now(),
        maxCount: lod === 1 ? 20 : 12,
        minCount: 1,
        maxMs: 3.2,
        needsMore: false,
      };
      if (lod === 1) {
        for (const it of visibleItems) {
          it.sprite = this._getLod1CardSprite(it.p, T, it.bgColor, it.borderColor, it.borderW, it.isFocus, sprites, rasterBudget, it.isPriority);
        }
      } else if (useLod2Sprite) {
        for (const it of visibleItems) {
          if (it.isQuickAdd) continue;
          it.sprite = this._getLod2CardSprite(it.n, it.p, T, it.bgColor, it.borderColor, it.borderW, it.isFocus, !it.isElevated, sprites, rasterBudget, it.isPriority);
        }
      }

      // Pass B: Pure read-only blits onto main canvas!
      let curAlpha = 1;
      for (const it of visibleItems) {
        const targetAlpha = it.isDimmed ? it.dimAlpha : 1;
        if (targetAlpha !== curAlpha) {
          ctx.globalAlpha = targetAlpha;
          curAlpha = targetAlpha;
        }
        this._drawPreparedNode(ctx, it, T, lod, useLod2Sprite, sprites);
      }
      if (curAlpha !== 1) ctx.globalAlpha = 1;

      if (rasterBudget.needsMore) {
        const cap = lod === 1
          ? (this._lod1Atlas?.capacity || 640)
          : (this._useMidLod2Atlas() ? (this._cardAtlasMid?.capacity || 640) : (this._cardAtlasHigh?.capacity || 180));
        if (visibleItems.length <= cap) {
          this.dirty = true;
        }
      }
    }

    ctx.restore();

    // 7a. Screen-space subtle horizontal generation labels (uses cached insets — ZERO DOM reflow!)
    if (this.showGenGuides && this.layout.genRows?.length && cam.scale >= 0.25 && width >= 640) {
      const insets = this.getViewportInsets(false);
      const minY = insets.genTop + 10;
      const maxY = height - insets.bottom - 14;
      const font = `600 10.5px ${FONT_STACK}`;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = font;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (const row of this.layout.genRows) {
        const sy = (row.y - cam.y) * cam.scale + height / 2;
        if (sy < minY || sy > maxY) continue;
        const label = row.gen === 0 ? t('canvas.gen_zero') : (row.gen < 0 ? t('canvas.gen_neg', { n: row.gen }) : t('canvas.gen_pos', { n: row.gen }));
        const tw = this.textCache.measureWidth(ctx, font, label);
        roundRectPath(ctx, 10, sy - 10, tw + 12, 20, 6);
        ctx.fillStyle = T.minimapBg;
        ctx.fill();
        ctx.fillStyle = T.genText;
        ctx.fillText(label, 16, sy);
      }
      ctx.restore();
    }

    // 7b. Screen-space subtle vertical generation column pills (uses cached insets — ZERO DOM reflow!)
    if (this.showGenGuides && this.layout.genCols?.length && cam.scale >= 0.25 && width >= 640) {
      const insets = this.getViewportInsets(false);
      const pillY = insets.genTop + 6;
      const minX = insets.left + 10;
      const maxX = width - insets.right - 10;
      const font = `600 10.5px ${FONT_STACK}`;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let lastRight = -Infinity;
      for (const col of this.layout.genCols) {
        const sx = (col.x - cam.x) * cam.scale + width / 2;
        const label = col.gen === 0 ? t('canvas.gen_zero') : (col.gen < 0 ? t('canvas.gen_neg', { n: col.gen }) : t('canvas.gen_pos', { n: col.gen }));
        const tw = this.textCache.measureWidth(ctx, font, label);
        const pw = tw + 14;
        if (sx - pw / 2 < minX || sx + pw / 2 > maxX) continue;
        if (sx - pw / 2 < lastRight + 8) continue;
        roundRectPath(ctx, sx - pw / 2, pillY - 10, pw, 20, 6);
        ctx.fillStyle = T.minimapBg;
        ctx.fill();
        ctx.strokeStyle = T.minimapBorder;
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.fillStyle = T.genText;
        ctx.fillText(label, sx, pillY + 0.5);
        lastRight = sx + pw / 2;
      }
      ctx.restore();
    }

    this.callbacks.onRender?.();
  }

  _drawBatchedHorizEdges(ctx, edges, strokeStyle, lw) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const dashedSingle = [];
    const dashedDrops = [];

    ctx.beginPath();
    for (const e of edges) {
      const busX = e.busX ?? ((e.gutterMinX + e.gutterMaxX) / 2);
      if (e.children.length === 1) {
        const c = e.children[0];
        if (c.relationship && c.relationship !== 'biological') {
          dashedSingle.push({ e, c, busX });
        } else if (Math.abs(e.trunkY - c.y) < 1) {
          ctx.moveTo(e.trunkX, e.trunkY);
          ctx.lineTo(c.x, c.y);
        } else {
          traceRoundedPolyline(ctx, [
            [e.trunkX, e.trunkY],
            [busX, e.trunkY],
            [busX, c.y],
            [c.x, c.y],
          ], 9);
        }
        continue;
      }

      ctx.moveTo(e.trunkX, e.trunkY);
      ctx.lineTo(busX, e.trunkY);
      if (e.spanMaxY > e.spanMinY) {
        ctx.moveTo(busX, e.spanMinY);
        ctx.lineTo(busX, e.spanMaxY);
      }
      for (const c of e.children) {
        if (c.relationship && c.relationship !== 'biological') {
          dashedDrops.push({ busX, x: c.x, y: c.y });
        } else {
          ctx.moveTo(busX, c.y);
          ctx.lineTo(c.x, c.y);
        }
      }
    }
    ctx.stroke();

    if (dashedSingle.length || dashedDrops.length) {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      for (const { e, c, busX } of dashedSingle) {
        if (Math.abs(e.trunkY - c.y) < 1) {
          ctx.moveTo(e.trunkX, e.trunkY);
          ctx.lineTo(c.x, c.y);
        } else {
          traceRoundedPolyline(ctx, [
            [e.trunkX, e.trunkY],
            [busX, e.trunkY],
            [busX, c.y],
            [c.x, c.y],
          ], 9);
        }
      }
      for (const d of dashedDrops) {
        ctx.moveTo(d.busX, d.y);
        ctx.lineTo(d.x, d.y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawCompassBridge(ctx, e, T, lineWidth, hasLineageHighlight, activeId, ancSet, descSet) {
    const parentInAnc = e.parentIds.some(pid => ancSet.has(pid));
    const focusIsAncOrSel = e.focusId === activeId || ancSet.has(e.focusId);
    const anySibSel = e.siblings.some(s => s.childId === activeId);
    const bridgeHi = hasLineageHighlight && (parentInAnc && (focusIsAncOrSel || anySibSel));

    const strokeMain = bridgeHi
      ? T.edgeHighlightAnc
      : (hasLineageHighlight ? T.edgeDim : T.edgeMarriage);
    const lwMain = lineWidth * (bridgeHi ? 1.65 : 1.15);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (e.westEdgeX !== null || e.eastEdgeX !== null) {
      ctx.strokeStyle = strokeMain;
      ctx.lineWidth = lwMain;
      if (e.westEdgeX !== null && e.eastEdgeX !== null && e.relationType === 'divorced') {
        ctx.setLineDash([5, 4]);
      } else {
        ctx.setLineDash([]);
      }
      ctx.beginPath();
      if (e.westEdgeX !== null && e.eastEdgeX !== null) {
        traceRoundedPolyline(ctx, [
          [e.westEdgeX, e.parentY],
          [e.westTurnX, e.parentY],
          [e.westTurnX, e.bridgeY],
          [e.eastTurnX, e.bridgeY],
          [e.eastTurnX, e.parentY],
          [e.eastEdgeX, e.parentY],
        ], 9);
      } else if (e.westEdgeX !== null) {
        traceRoundedPolyline(ctx, [
          [e.westEdgeX, e.parentY],
          [e.westTurnX, e.parentY],
          [e.westTurnX, e.bridgeY],
          [e.focusX, e.bridgeY],
        ], 9);
      } else if (e.eastEdgeX !== null) {
        traceRoundedPolyline(ctx, [
          [e.eastEdgeX, e.parentY],
          [e.eastTurnX, e.parentY],
          [e.eastTurnX, e.bridgeY],
          [e.focusX, e.bridgeY],
        ], 9);
      }
      ctx.stroke();
    }

    const focusDropHi = hasLineageHighlight && (parentInAnc && focusIsAncOrSel);
    ctx.strokeStyle = focusDropHi ? T.edgeHighlightAnc : (hasLineageHighlight ? T.edgeDim : T.edge);
    ctx.lineWidth = lineWidth * (focusDropHi ? 1.65 : 1.05);
    ctx.setLineDash(e.focusRelationship && e.focusRelationship !== 'biological' ? [6, 4] : []);
    ctx.beginPath();
    ctx.moveTo(e.focusX, e.bridgeY);
    ctx.lineTo(e.focusX, e.focusTopY);
    ctx.stroke();

    if (e.siblings.length) {
      const sibHi = hasLineageHighlight && (anySibSel || (parentInAnc && e.siblings.some(s => ancSet.has(s.childId))));
      ctx.strokeStyle = sibHi ? T.edgeHighlightAnc : (hasLineageHighlight ? T.edgeDim : T.edge);
      ctx.lineWidth = lineWidth * (sibHi ? 1.5 : 1.0);
      ctx.setLineDash([]);

      let minSX = e.focusX, maxSX = e.focusX;
      for (const s of e.siblings) {
        if (s.x < minSX) minSX = s.x;
        if (s.x > maxSX) maxSX = s.x;
      }

      ctx.beginPath();
      ctx.moveTo(e.focusX, e.bridgeY);
      ctx.lineTo(e.focusX, e.sibBusY);
      if (maxSX > minSX) {
        ctx.moveTo(minSX, e.sibBusY);
        ctx.lineTo(maxSX, e.sibBusY);
      }
      const nonBioSibs = [];
      for (const s of e.siblings) {
        if (s.relationship && s.relationship !== 'biological') {
          nonBioSibs.push(s);
        } else {
          ctx.moveTo(s.x, e.sibBusY);
          ctx.lineTo(s.x, s.bottomY);
        }
      }
      ctx.stroke();

      if (nonBioSibs.length) {
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        for (const s of nonBioSibs) {
          ctx.moveTo(s.x, e.sibBusY);
          ctx.lineTo(s.x, s.bottomY);
        }
        ctx.stroke();
      }
    }

    if (e.westEdgeX !== null && e.eastEdgeX !== null && this.cam.scale >= COMPASS_YEAR_MIN_SCALE && (e.marriageYear || e.relationType === 'divorced')) {
      this._drawMarriageYearPill(ctx, e.focusX, e.bridgeY, e, T);
    }

    ctx.restore();
  }

  // =========================================================================
  // FAN CHART SUNBURST RENDERER (Cached high-res static surface + crisp vector overlays!)
  // =========================================================================
  _ensureFanCache(T) {
    const fan = this.layout?.fan;
    if (!fan || !this.graph) return null;
    const b = this.layout.bounds;
    const pad = 48;
    const minX = Math.floor(b.minX - pad);
    const minY = Math.floor(b.minY - pad);
    const worldW = Math.ceil((b.maxX + pad) - minX);
    const worldH = Math.ceil((b.maxY + pad) - minY);
    // Keep texture crisp while minimizing GPU memory bandwidth
    const maxDim = 2048;
    const bakeScale = Math.min(1.5, Math.max(1.0, this.dpr * 0.85), maxDim / Math.max(worldW, worldH, 1));
    const key = `${this.themeName}|${this.selectedId || ''}|${this.focusId || ''}|${Math.round(bakeScale * 100)}|${worldW}x${worldH}`;

    if (!this._fanCacheDirty && this._fanCacheCanvas && this._fanCacheKey === key) {
      return this._fanCacheMeta;
    }

    const pixW = Math.max(1, Math.ceil(worldW * bakeScale));
    const pixH = Math.max(1, Math.ceil(worldH * bakeScale));
    if (!this._fanCacheCanvas) {
      this._fanCacheCanvas = createOffscreenCanvas(pixW, pixH);
    } else {
      this._fanCacheCanvas.width = pixW;
      this._fanCacheCanvas.height = pixH;
    }
    const fctx = this._fanCacheCanvas.getContext('2d');
    fctx.setTransform(bakeScale, 0, 0, bakeScale, -minX * bakeScale, -minY * bakeScale);
    this._renderFanVector(fctx, T, -Infinity, Infinity, -Infinity, Infinity, { forCache: true, renderScale: 1.0 });

    this._fanCacheKey = key;
    this._fanCacheDirty = false;
    this._fanCacheMeta = { canvas: this._fanCacheCanvas, minX, minY, worldW, worldH, bakeScale };
    return this._fanCacheMeta;
  }

  _renderFan(ctx, T, viewLeft, viewRight, viewTop, viewBottom) {
    const fan = this.layout?.fan;
    if (!fan || !this.graph) return;
    const scale = this.cam.scale;

    // When zoomed WAY in (scale > 1.35), only ~15-25 wedges are visible so live vector is both ultra-fast & infinite-res!
    if (scale > 1.35) {
      this._renderFanVector(ctx, T, viewLeft, viewRight, viewTop, viewBottom, { forCache: false, renderScale: scale });
      return;
    }

    // Standard zoom (fit..135%): 1 viewport-clipped GPU drawImage of the pre-baked Fan chart + live hover overlay!
    const meta = this._ensureFanCache(T);
    if (!meta) return;
    const ix0 = Math.max(meta.minX, viewLeft);
    const iy0 = Math.max(meta.minY, viewTop);
    const ix1 = Math.min(meta.minX + meta.worldW, viewRight);
    const iy1 = Math.min(meta.minY + meta.worldH, viewBottom);
    if (ix1 > ix0 && iy1 > iy0) {
      const sx = (ix0 - meta.minX) * meta.bakeScale;
      const sy = (iy0 - meta.minY) * meta.bakeScale;
      const sw = (ix1 - ix0) * meta.bakeScale;
      const sh = (iy1 - iy0) * meta.bakeScale;
      ctx.drawImage(meta.canvas, sx, sy, sw, sh, ix0, iy0, ix1 - ix0, iy1 - iy0);
    }

    // Draw crisp live hover outline on top of the cached Fan (0.02 ms!)
    const hov = this.hoveredNode;
    if (hov) {
      const FT = T.fan;
      if (hov.isFanCenter) {
        ctx.beginPath();
        ctx.arc(0, 0, fan.centerRadius, 0, Math.PI * 2);
        ctx.strokeStyle = FT.hoverStroke;
        ctx.lineWidth = 2.8;
        ctx.stroke();
      } else if (hov.rOut > 0 && hov.personId) {
        ctx.beginPath();
        ctx.arc(0, 0, hov.rOut, hov.a0, hov.a1);
        ctx.arc(0, 0, hov.rIn, hov.a1, hov.a0, true);
        ctx.closePath();
        ctx.fillStyle = this.themeName === 'dark' ? 'rgba(255, 255, 255, 0.06)' : 'rgba(47, 111, 109, 0.07)';
        ctx.fill();
        ctx.strokeStyle = FT.hoverStroke;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
    }
  }

  _renderFanVector(ctx, T, viewLeft, viewRight, viewTop, viewBottom, { forCache = false, renderScale = 1 } = {}) {
    const fan = this.layout?.fan;
    if (!fan || !this.graph) return;
    const FT = T.fan;
    const scale = renderScale;
    const activeId = this.selectedId;
    const hasLineageHighlight = !!activeId;
    const ancSet = this.lineage.ancestors;
    const descSet = this.lineage.descendants;
    const sprites = this._ensureSprites();

    // 1. Soft layered outer halo behind the fan arch (ZERO Gaussian shadowBlur!)
    const drawArchRing = (rOut, rIn, fill) => {
      ctx.beginPath();
      ctx.arc(0, 0, rOut, fan.startAngle, fan.endAngle);
      ctx.arc(0, 0, rIn, fan.endAngle, fan.startAngle, true);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    drawArchRing(fan.maxR + 12, fan.centerRadius + 2, T.fanHaloOuter);
    drawArchRing(fan.maxR + 7, fan.centerRadius + 2, T.fanHaloInner);
    drawArchRing(fan.maxR + 3, fan.centerRadius + 2, this.themeName === 'dark' ? 'rgba(20, 23, 28, 0.42)' : 'rgba(255, 253, 249, 0.48)');

    // 2. Draw all visible ring wedges (batch empty wedges into ONE fill+stroke!)
    const emptyWedges = [];
    const highlightedOverlays = [];
    const strokeLw = Math.max(0.8, 1.0 / Math.sqrt(Math.max(0.3, scale)));

    for (const ring of fan.rings) {
      const g = ring.gen;
      const isOdd = g % 2 === 1;

      for (const w of ring.wedges) {
        if (w._maxX < viewLeft || w._minX > viewRight || w._maxY < viewTop || w._minY > viewBottom) {
          continue;
        }
        const p = w.personId ? this.graph.personById.get(w.personId) : null;
        if (!p) {
          emptyWedges.push(w);
          continue;
        }

        const isSelected = p.id === activeId;
        const isHovered = !forCache && this.hoveredNode && (this.hoveredNode.key === w.key || this.hoveredNode.personId === p.id);
        const isInLineage = isSelected || ancSet.has(p.id) || descSet.has(p.id);
        const isDimmed = hasLineageHighlight && !isInLineage && !isHovered;

        if (isDimmed) ctx.globalAlpha = 0.36;

        ctx.beginPath();
        ctx.arc(0, 0, w.rOut, w.a0, w.a1);
        ctx.arc(0, 0, w.rIn, w.a1, w.a0, true);
        ctx.closePath();

        let fillColor, strokeColor;
        if (isSelected) {
          fillColor = FT.selectedFill;
          strokeColor = FT.selectedStroke;
        } else if (isHovered) {
          fillColor = FT.hoverFill;
          strokeColor = FT.hoverStroke;
        } else if (g === 1) {
          fillColor = FT.gen1[w.slot === 0 ? 0 : 1];
          strokeColor = FT.gen1Stroke[w.slot === 0 ? 0 : 1];
        } else {
          const q = FT.quadrants[w.quadrant] || FT.quadrants[0];
          fillColor = isOdd ? q.odd : q.even;
          strokeColor = q.stroke;
        }

        ctx.fillStyle = fillColor;
        ctx.fill();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeLw;
        ctx.stroke();

        this._drawFanWedgeContent(ctx, w, p, T, scale);

        if (isDimmed) ctx.globalAlpha = 1;

        if (isSelected || isHovered) {
          highlightedOverlays.push({ w, isSelected });
        }
      }
    }

    // Batched empty wedges (ONE fill + ONE stroke instead of 50+ separate path calls!)
    if (emptyWedges.length) {
      ctx.beginPath();
      for (const w of emptyWedges) {
        ctx.moveTo(Math.cos(w.a0) * w.rOut, Math.sin(w.a0) * w.rOut);
        ctx.arc(0, 0, w.rOut, w.a0, w.a1);
        ctx.arc(0, 0, w.rIn, w.a1, w.a0, true);
        ctx.closePath();
      }
      ctx.fillStyle = FT.emptyFill;
      ctx.fill();
      ctx.strokeStyle = FT.emptyStroke;
      ctx.lineWidth = Math.max(0.75, 0.9 / Math.sqrt(Math.max(0.3, scale)));
      ctx.stroke();
    }

    // 2b. Crisp radial quadrant divider lines
    ctx.strokeStyle = FT.divider;
    ctx.lineWidth = 1.6 / Math.sqrt(Math.max(0.35, scale));
    const midAngle = -Math.PI / 2;
    const q1Angle = fan.startAngle + fan.sweep * 0.25;
    const q3Angle = fan.startAngle + fan.sweep * 0.75;
    const r2Start = fan.rings.length >= 2 ? fan.rings[1].rIn : fan.centerRadius;
    ctx.beginPath();
    ctx.moveTo(Math.cos(midAngle) * fan.centerRadius, Math.sin(midAngle) * fan.centerRadius);
    ctx.lineTo(Math.cos(midAngle) * fan.maxR, Math.sin(midAngle) * fan.maxR);
    if (fan.rings.length >= 2) {
      for (const qa of [q1Angle, q3Angle]) {
        ctx.moveTo(Math.cos(qa) * r2Start, Math.sin(qa) * r2Start);
        ctx.lineTo(Math.cos(qa) * fan.maxR, Math.sin(qa) * fan.maxR);
      }
    }
    ctx.stroke();

    // 2c. Crisp highlight outlines on top of hovered/selected wedges
    for (const { w, isSelected } of highlightedOverlays) {
      ctx.beginPath();
      ctx.arc(0, 0, w.rOut, w.a0, w.a1);
      ctx.arc(0, 0, w.rIn, w.a1, w.a0, true);
      ctx.closePath();
      ctx.strokeStyle = isSelected ? FT.selectedStroke : FT.hoverStroke;
      ctx.lineWidth = isSelected ? 2.8 : 2.2;
      ctx.stroke();
    }

    // 3. Subtle generation labels along bottom radial wings + Paternal/Maternal side captions
    if (scale >= 0.22) {
      const genFont = `600 10px ${FONT_STACK}`;
      ctx.font = genFont;
      ctx.fillStyle = T.genText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const ring of fan.rings) {
        const lbl = t('canvas.gen_neg', { n: -ring.gen });
        const rMid = (ring.rIn + ring.rOut) / 2;
        ctx.save();
        ctx.translate(Math.cos(fan.startAngle) * rMid, Math.sin(fan.startAngle) * rMid);
        ctx.rotate(fan.startAngle + Math.PI);
        ctx.fillText(lbl, 0, -12);
        ctx.restore();

        ctx.save();
        ctx.translate(Math.cos(fan.endAngle) * rMid, Math.sin(fan.endAngle) * rMid);
        ctx.rotate(fan.endAngle);
        ctx.fillText(lbl, 0, 12);
        ctx.restore();
      }

      const sideR = Math.min(fan.maxR * 0.62, 340);
      const patAngle = fan.startAngle - 0.22;
      const matAngle = fan.endAngle + 0.22;
      const capFont = `600 11.5px ${FONT_STACK}`;

      const drawCaption = (text, angle, palette) => {
        const cx = Math.cos(angle) * sideR;
        const cy = Math.sin(angle) * sideR;
        const tw = this.textCache.measureWidth(ctx, capFont, text);
        const pw = tw + 18;
        roundRectPath(ctx, cx - pw / 2, cy - 11, pw, 22, 11);
        ctx.fillStyle = palette.bg;
        ctx.fill();
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = palette.text;
        ctx.font = capFont;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, cx, cy + 0.5);
      };

      drawCaption(`← ${t('canvas.paternal')}`, patAngle, T.sectionPills.paternal);
      drawCaption(`${t('canvas.maternal')} →`, matAngle, T.sectionPills.maternal);
    }

    // 4. Center Focus Medallion (Gen 0) with pre-rendered circular shadow sprite (ZERO shadowBlur!)
    const fp = this.graph.personById.get(fan.centerNode.personId);
    if (fp) {
      const isSelected = fp.id === activeId;
      const isHovered = !forCache && this.hoveredNode?.isFanCenter;
      const R = fan.centerRadius;

      const ms = (isSelected || isHovered) ? sprites.fanCenterHover : sprites.fanCenterNormal;
      ctx.drawImage(ms.canvas, -ms.half, -ms.half, ms.size, ms.size);

      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? FT.selectedFill : FT.centerBg;
      ctx.fill();
      ctx.strokeStyle = isSelected ? FT.selectedStroke : (isHovered ? FT.hoverStroke : FT.centerRing);
      ctx.lineWidth = isSelected ? 3.2 : 2.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, R - 4.5, 0, Math.PI * 2);
      ctx.strokeStyle = T.cardBorder;
      ctx.lineWidth = 0.8;
      ctx.stroke();

      this._drawPortraitCircle(ctx, fp, 0, -17, 31, T, isSelected ? FT.selectedStroke : FT.centerRing, 1.8);

      const ps = this._getPersonStrings(fp);
      const nameFont1 = `700 12.5px ${FONT_STACK}`;
      const nameLines = this.textCache.wrapTwoLines(ctx, nameFont1, fp.display_name, R * 1.52);
      const life = ps.compactLife || ps.life;

      ctx.fillStyle = T.textPrimary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (nameLines.length === 1) {
        ctx.font = nameFont1;
        ctx.fillText(nameLines[0], 0, 29);
        if (life) {
          const lifeFont = `500 10.5px ${FONT_STACK}`;
          ctx.fillStyle = T.textSecondary;
          ctx.font = lifeFont;
          ctx.fillText(this.textCache.truncate(ctx, lifeFont, life, R * 1.3), 0, 46);
        }
      } else {
        const nameFont2 = `700 11.5px ${FONT_STACK}`;
        ctx.font = nameFont2;
        ctx.fillText(nameLines[0], 0, 25);
        ctx.fillText(nameLines[1], 0, 38);
        if (life) {
          const lifeFont = `500 9.8px ${FONT_STACK}`;
          ctx.fillStyle = T.textSecondary;
          ctx.font = lifeFont;
          ctx.fillText(this.textCache.truncate(ctx, lifeFont, life, R * 1.2), 0, 53);
        }
      }
    }
  }

  _drawFanWedgeContent(ctx, w, p, T, scale) {
    const g = w.ring;
    const ps = this._getPersonStrings(p);

    if (w.textMode === 'tangential') {
      const hasPortrait = w.portraitR > 0 && scale >= 0.22;
      if (hasPortrait) {
        const pr = w.portraitR;
        const pRad = w.rIn + pr + 5;
        const px = Math.cos(w.midA) * pRad;
        const py = Math.sin(w.midA) * pRad;
        const accent = p.sex === 'M' ? T.male : (p.sex === 'F' ? T.female : T.other);
        this._drawPortraitCircle(ctx, p, px, py, pr, T, accent, 1.5);
      }

      if (scale < 0.18) return;

      let rot = w.midA + Math.PI / 2;
      while (rot > Math.PI) rot -= Math.PI * 2;
      while (rot < -Math.PI) rot += Math.PI * 2;
      if (rot > Math.PI / 2) rot -= Math.PI;
      else if (rot < -Math.PI / 2) rot += Math.PI;

      const textR = hasPortrait ? (w.rIn + w.portraitR * 2 + 31) : w.midR;
      const chordW = 2 * textR * Math.sin((w.a1 - w.a0) / 2);
      const maxW = Math.max(48, chordW - (g === 3 ? 16 : 26));

      ctx.save();
      ctx.translate(Math.cos(w.midA) * textR, Math.sin(w.midA) * textR);
      ctx.rotate(rot);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const nameSize = g === 1 ? 13 : (g === 2 ? 12 : 11);
      const lifeSize = g === 1 ? 10.5 : (g === 2 ? 10 : 9.5);
      const nameFont = `650 ${nameSize}px ${FONT_STACK}`;
      const lifeFont = `500 ${lifeSize}px ${FONT_STACK}`;
      const life = ps.compactLife || ps.life;

      const lines = this.textCache.wrapTwoLines(ctx, nameFont, p.display_name, maxW);
      ctx.font = nameFont;
      ctx.fillStyle = T.textPrimary;

      if (lines.length === 1) {
        ctx.fillText(lines[0], 0, life ? -6 : 0);
        if (life) {
          ctx.fillStyle = T.textSecondary;
          ctx.font = lifeFont;
          ctx.fillText(this.textCache.truncate(ctx, lifeFont, life, maxW), 0, 9);
        }
      } else {
        const lh = nameSize + 1.5;
        const topOff = life ? -lh * 0.72 : -lh * 0.45;
        ctx.fillText(lines[0], 0, topOff);
        ctx.fillText(lines[1], 0, topOff + lh);
        if (life) {
          ctx.fillStyle = T.textSecondary;
          ctx.font = lifeFont;
          ctx.fillText(this.textCache.truncate(ctx, lifeFont, life, maxW), 0, topOff + lh * 2 + 1);
        }
      }
      ctx.restore();
      return;
    }

    // Gen 4-7: crisp RADIAL typography
    if (g >= 6 && scale < 0.28) return;
    if (g >= 4 && scale < 0.20) return;

    const radialLen = (w.rOut - w.rIn) - 16;
    const isLeftHalf = w.midA <= -Math.PI / 2;

    ctx.save();
    ctx.rotate(isLeftHalf ? (w.midA + Math.PI) : w.midA);
    ctx.textAlign = isLeftHalf ? 'right' : 'left';
    ctx.textBaseline = 'middle';
    const anchorX = isLeftHalf ? -(w.rIn + 9) : (w.rIn + 9);

    const life = ps.compactLife;
    if (g === 4 || g === 5) {
      const nameFont = g === 4 ? `600 11.2px ${FONT_STACK}` : `600 10.4px ${FONT_STACK}`;
      const lifeFont = g === 4 ? `500 9.5px ${FONT_STACK}` : `500 8.8px ${FONT_STACK}`;
      ctx.fillStyle = T.textPrimary;
      ctx.font = nameFont;
      ctx.fillText(this.textCache.truncate(ctx, nameFont, p.display_name, radialLen), anchorX, life ? -5.8 : 0);
      if (life) {
        ctx.fillStyle = T.textSecondary;
        ctx.font = lifeFont;
        ctx.fillText(this.textCache.truncate(ctx, lifeFont, life, radialLen), anchorX, 6.2);
      }
    } else if (g === 6) {
      const nameFont = `600 9.6px ${FONT_STACK}`;
      ctx.fillStyle = T.textPrimary;
      ctx.font = nameFont;
      const showLife = life && scale >= 0.36;
      ctx.fillText(this.textCache.truncate(ctx, nameFont, p.display_name, radialLen), anchorX, showLife ? -4.8 : 0);
      if (showLife) {
        const lifeFont = `500 8.2px ${FONT_STACK}`;
        ctx.fillStyle = T.textSecondary;
        ctx.font = lifeFont;
        ctx.fillText(this.textCache.truncate(ctx, lifeFont, life, radialLen), anchorX, 5.2);
      }
    } else {
      const nameFont = `600 8.8px ${FONT_STACK}`;
      const label = (life && scale >= 0.55) ? `${p.display_name} (${p.birth_year || p.death_year || ''})` : p.display_name;
      ctx.fillStyle = T.textPrimary;
      ctx.font = nameFont;
      ctx.fillText(this.textCache.truncate(ctx, nameFont, label, radialLen), anchorX, 0);
    }
    ctx.restore();
  }

  _polylineMidpoint(pts) {
    if (!pts || pts.length < 2) return null;
    let total = 0;
    const lens = [];
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      lens.push(d);
      total += d;
    }
    if (total <= 0) return pts[0];
    let target = total * 0.5;
    for (let i = 0; i < lens.length; i++) {
      if (target <= lens[i] || i === lens.length - 1) {
        const ratio = lens[i] > 0 ? target / lens[i] : 0;
        return [
          pts[i][0] + (pts[i + 1][0] - pts[i][0]) * ratio,
          pts[i][1] + (pts[i + 1][1] - pts[i][1]) * ratio,
        ];
      }
      target -= lens[i];
    }
    return pts[0];
  }

  _drawConnectionOverlay(ctx, ov, T, lineWidth) {
    if (!ov) return;
    const CT = T.connect;
    const showShortest = this.connectLayer === 'both' || this.connectLayer === 'shortest';
    const showBlood = this.connectLayer === 'both' || this.connectLayer === 'blood';
    const baseLw = Math.max(2.6, Math.min(4.2, lineWidth * 2.0));

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (showBlood && ov.bloodSegments?.length) {
      let hasSec = false;
      ctx.beginPath();
      for (const seg of ov.bloodSegments) {
        if (seg.isClosest) continue;
        traceRoundedPolyline(ctx, seg.pts, 10);
        hasSec = true;
      }
      if (hasSec) {
        ctx.strokeStyle = CT.bloodSecondary;
        ctx.lineWidth = baseLw * 0.72;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Batch closest blood segments by dual vs single (2 path strokes instead of 2*N!)
      const bloodDual = [];
      const bloodSingle = [];
      for (const seg of ov.bloodSegments) {
        if (!seg.isClosest) continue;
        if (seg.alsoShortest && showShortest) bloodDual.push(seg);
        else bloodSingle.push(seg);
      }
      if (bloodSingle.length) {
        ctx.beginPath();
        for (const seg of bloodSingle) traceRoundedPolyline(ctx, seg.pts, 10);
        ctx.strokeStyle = CT.bloodGlow;
        ctx.lineWidth = baseLw * 2.5;
        ctx.stroke();
        ctx.strokeStyle = CT.blood;
        ctx.lineWidth = baseLw * 1.05;
        ctx.stroke();
      }
      if (bloodDual.length) {
        ctx.beginPath();
        for (const seg of bloodDual) traceRoundedPolyline(ctx, seg.pts, 10);
        ctx.strokeStyle = CT.bloodGlow;
        ctx.lineWidth = baseLw * 3.0;
        ctx.stroke();
        ctx.strokeStyle = CT.blood;
        ctx.lineWidth = baseLw * 1.65;
        ctx.stroke();
      }
    }

    if (showShortest && ov.shortestSegments?.length) {
      const shortNonDualPrimary = [];
      const shortNonDualSec = [];
      const shortDual = [];
      for (const seg of ov.shortestSegments) {
        const isDual = seg.alsoBlood && showBlood;
        if (isDual) shortDual.push(seg);
        else if (seg.isPrimaryPair) shortNonDualPrimary.push(seg);
        else shortNonDualSec.push(seg);
      }
      if (shortNonDualSec.length) {
        ctx.beginPath();
        for (const seg of shortNonDualSec) traceRoundedPolyline(ctx, seg.pts, 10);
        ctx.strokeStyle = CT.shortestGlow;
        ctx.lineWidth = baseLw * 2.7;
        ctx.stroke();
        ctx.strokeStyle = CT.shortest;
        ctx.lineWidth = baseLw * 0.85;
        ctx.setLineDash([8, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (shortNonDualPrimary.length) {
        ctx.beginPath();
        for (const seg of shortNonDualPrimary) traceRoundedPolyline(ctx, seg.pts, 10);
        ctx.strokeStyle = CT.shortestGlow;
        ctx.lineWidth = baseLw * 2.7;
        ctx.stroke();
        ctx.strokeStyle = CT.shortest;
        ctx.lineWidth = baseLw * 1.15;
        ctx.stroke();
      }
      if (shortDual.length) {
        ctx.beginPath();
        for (const seg of shortDual) traceRoundedPolyline(ctx, seg.pts, 10);
        ctx.strokeStyle = CT.shortest;
        ctx.lineWidth = Math.max(1.8, baseLw * 0.68);
        ctx.stroke();
      }
      for (const seg of ov.shortestSegments) {

        if (seg.isPrimaryPair && this.cam.scale >= 0.44) {
          const mid = this._polylineMidpoint(seg.pts);
          if (mid) {
            const r = seg.edgeType === 'partner' ? 7 : 4.2;
            ctx.beginPath();
            ctx.arc(mid[0], mid[1], r, 0, Math.PI * 2);
            ctx.fillStyle = CT.stepBg;
            ctx.fill();
            ctx.strokeStyle = T.cardBg;
            ctx.lineWidth = 1.6;
            ctx.stroke();
            if (seg.edgeType === 'partner') {
              ctx.fillStyle = CT.stepText;
              ctx.font = `700 9px ${FONT_STACK}`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('♥', mid[0], mid[1] + 0.5);
            }
          }
        }
      }
    }

    ctx.restore();
  }

  _drawLod0Sprite(ctx, x, y, n, p, T, isSelected, isFocus, hasFocusBadge, isActiveLca, isActiveShort, isActiveBlood, sprites) {
    const atlas = sprites.lod0;
    const sexKey = p.sex === 'M' ? 'M' : (p.sex === 'F' ? 'F' : 'U');
    let k;
    if (hasFocusBadge) k = `cmp_${n.focusIndex % T.connect.focusPalette.length}`;
    else if (isActiveLca) k = n.isSharedAllLca ? 'lca_all' : 'lca';
    else if (isSelected) k = `sel_${sexKey}`;
    else if (isActiveShort) k = 'path_short';
    else if (isActiveBlood) k = 'path_blood';
    else if (isFocus) k = `focus_${sexKey}`;
    else k = sexKey;
    const slot = atlas.map[k] || atlas.map.U;
    ctx.drawImage(atlas.canvas, slot.sx, slot.sy, atlas.sw, atlas.sh, x - atlas.pad, y - atlas.pad, atlas.w, atlas.h);
  }

  _canRasterize(rasterBudget, isPriority) {
    if (!rasterBudget || isPriority) return true;
    if (rasterBudget.count < rasterBudget.minCount) return true;
    if (rasterBudget.count < rasterBudget.maxCount && (performance.now() - rasterBudget.t0) < rasterBudget.maxMs) {
      return true;
    }
    rasterBudget.needsMore = true;
    return false;
  }

  _makeLod1Key(p, bgColor, borderColor, borderW, isFocus) {
    return `${p.id}|${this.themeName}|${bgColor}|${borderColor}|${borderW}|${isFocus ? 1 : 0}`;
  }

  _useMidLod2Atlas() {
    return this.dpr > 1 ? (this.cam.scale < 0.65) : (this.cam.scale < 0.58);
  }

  _getLod1CardSprite(p, T, bgColor, borderColor, borderW, isFocus, sprites, rasterBudget, isPriority) {
    const dpr = this.dpr;
    const padX = 12;
    const padTop = 10;
    const padBot = 14;
    const cw = CARD_W + padX * 2;
    const ch = CARD_H + padTop + padBot;
    // Matched to 0.16..0.28 zoom range: <=2.1x downscale on BOTH DPR 1 (0.42) & DPR 2 (0.65)
    const sc = dpr <= 1 ? 0.42 : 0.65;
    const slotW = Math.ceil(cw * sc);
    const slotH = Math.ceil(ch * sc);

    if (!this._lod1Atlas || this._lod1AtlasDpr !== dpr) {
      // Compact ~550x540 (~1.15 MB) lazy pages: fast dirty-page sync, up to 864+ slots!
      const cols = Math.max(1, Math.floor(560 / slotW));
      const rows = Math.max(1, Math.floor(560 / slotH));
      const maxPages = Math.ceil(864 / (cols * rows));
      this._lod1Atlas = new SpriteAtlas(slotW, slotH, cols, rows, maxPages);
      this._lod1AtlasDpr = dpr;
    }

    const key = this._makeLod1Key(p, bgColor, borderColor, borderW, isFocus);
    let entry = this._lod1Atlas.get(key);
    if (entry) return entry;

    if (!this._canRasterize(rasterBudget, isPriority)) return null;
    if (rasterBudget) rasterBudget.count++;

    entry = this._lod1Atlas.allocate(key);
    const cctx = entry.ctx;
    cctx.save();
    cctx.setTransform(sc, 0, 0, sc, entry.sx + padX * sc, entry.sy + padTop * sc);

    // Bake subtle cardNormal drop shadow so 0.27 -> 0.28 transition into LOD 2 has zero pop!
    if (sprites?.cardNormal) {
      const sh = sprites.cardNormal;
      cctx.drawImage(sh.canvas, -sh.padX, -sh.padTop, sh.w, sh.h);
    }

    const accent = p.sex === 'M' ? T.male : (p.sex === 'F' ? T.female : T.other);
    const soft = p.sex === 'M' ? T.maleSoft : (p.sex === 'F' ? T.femaleSoft : T.otherSoft);
    roundRectPath(cctx, 0, 0, CARD_W, CARD_H, 10);
    cctx.fillStyle = bgColor;
    cctx.fill();
    cctx.strokeStyle = borderColor;
    cctx.lineWidth = Math.max(1.75, borderW * 1.25);
    cctx.stroke();
    fillLeftAccentBar(cctx, 0, 0, CARD_H, accent);

    // Matching circular avatar placeholder in EXACT LOD 2 slot (cx=40, cy=41, r=26) — zero photo/initials work!
    const avatarSize = 52;
    const avatarX = 14;
    const avatarR = avatarSize / 2;
    cctx.beginPath();
    cctx.arc(avatarX + avatarR, CARD_H / 2, avatarR, 0, Math.PI * 2);
    cctx.fillStyle = soft;
    cctx.fill();
    cctx.strokeStyle = isFocus ? T.cardBorderFocus : T.cardBorder;
    cctx.lineWidth = isFocus ? 1.8 : 1.05;
    cctx.stroke();

    // Text column starts at exact tx = 76 (identical to LOD 2 & LOD 0 -> zero sideways jump!)
    const ps = this._getPersonStrings(p);
    const tx = avatarX + avatarSize + 10; // 76
    const maxTextW = CARD_W - tx - 10;    // 142

    const nameFont = `600 13px ${FONT_STACK}`;
    cctx.fillStyle = T.textPrimary;
    cctx.font = nameFont;
    cctx.textAlign = 'left';
    cctx.textBaseline = 'top';
    cctx.fillText(this.textCache.truncate(cctx, nameFont, p.display_name, maxTextW), tx, 12);

    if (ps.life) {
      const lifeFont = `500 11.5px ${FONT_STACK}`;
      cctx.fillStyle = T.textSecondary;
      cctx.font = lifeFont;
      cctx.fillText(this.textCache.truncate(cctx, lifeFont, ps.life, maxTextW), tx, 32);
    }

    cctx.restore();
    entry.padX = padX;
    entry.padTop = padTop;
    entry.w = cw;
    entry.h = ch;
    return entry;
  }

  _getLod2CardSprite(n, p, T, bgColor, borderColor, borderW, isFocus, bakeShadow, sprites, rasterBudget, isPriority) {
    const hasPortrait = !!(p.thumb_url && this.imageCache.get(p.thumb_url));
    const dpr = this.dpr;
    const padX = 12;
    const padTop = 10;
    const padBot = 14;
    const cw = CARD_W + padX * 2;
    const ch = CARD_H + padTop + padBot;

    // Two-tier sharpness-matched LOD 2 atlases (640+ mid slots, compact ~1.1 MB lazy pages, ZERO LRU thrash at 28-45%!):
    // - DPR 2: mid (0.28..0.65) @ 1.05x (10/page, 640 slots, <=1.9x downscale!) + high (0.65..1.25) @ 2.0x (6/page, 180 slots)
    // - DPR 1: mid (0.28..0.58) @ 0.65x (24/page, 648 slots, crisp at 28-35%!) + high (0.58..1.25) @ 1.0x (10/page, 640 slots)
    const useMid = this._useMidLod2Atlas();
    const sc = useMid ? (dpr > 1 ? 1.05 : 0.65) : dpr;
    const slotW = Math.ceil(cw * sc);
    const slotH = Math.ceil(ch * sc);

    let atlas;
    if (useMid) {
      if (!this._cardAtlasMid || this._cardAtlasMidDpr !== dpr) {
        const targetW = dpr > 1 ? 560 : 520;
        const targetH = dpr > 1 ? 580 : 560;
        const cols = Math.max(1, Math.floor(targetW / slotW));
        const rows = Math.max(1, Math.floor(targetH / slotH));
        this._cardAtlasMid = new SpriteAtlas(slotW, slotH, cols, rows, Math.ceil(640 / (cols * rows)));
        this._cardAtlasMidDpr = dpr;
      }
      atlas = this._cardAtlasMid;
    } else {
      if (!this._cardAtlasHigh || this._cardAtlasHighDpr !== dpr) {
        const targetW = dpr <= 1 ? 520 : 980;
        const targetH = dpr <= 1 ? 560 : 620;
        const cols = Math.max(1, Math.floor(targetW / slotW));
        const rows = Math.max(1, Math.floor(targetH / slotH));
        const cap = dpr <= 1 ? 640 : 180;
        this._cardAtlasHigh = new SpriteAtlas(slotW, slotH, cols, rows, Math.ceil(cap / (cols * rows)));
        this._cardAtlasHighDpr = dpr;
      }
      atlas = this._cardAtlasHigh;
    }

    const key = `${p.id}|${this.themeName}|${bgColor}|${borderColor}|${borderW}|${isFocus ? 1 : 0}|${n.isDuplicate ? 1 : 0}|${hasPortrait ? 1 : 0}|${bakeShadow ? 1 : 0}`;
    let entry = atlas.get(key);
    if (entry) return entry;

    if (!this._canRasterize(rasterBudget, isPriority)) return null;
    if (rasterBudget) rasterBudget.count++;

    entry = atlas.allocate(key);
    const cctx = entry.ctx;
    cctx.save();
    cctx.setTransform(sc, 0, 0, sc, entry.sx + padX * sc, entry.sy + padTop * sc);

    // Bake normal drop shadow directly into sprite (ZERO Gaussian blur — 1 blit of pre-rendered shadow!)
    if (bakeShadow && sprites?.cardNormal) {
      const sh = sprites.cardNormal;
      cctx.drawImage(sh.canvas, -sh.padX, -sh.padTop, sh.w, sh.h);
    }

    const accent = p.sex === 'M' ? T.male : (p.sex === 'F' ? T.female : T.other);

    roundRectPath(cctx, 0, 0, CARD_W, CARD_H, 10);
    cctx.fillStyle = bgColor;
    cctx.fill();
    cctx.strokeStyle = borderColor;
    cctx.lineWidth = borderW;
    cctx.stroke();

    fillLeftAccentBar(cctx, 0, 0, CARD_H, accent);

    const avatarSize = 52;
    const avatarX = 14;
    const avatarY = (CARD_H - avatarSize) / 2;
    const avatarR = avatarSize / 2;

    this._drawPortraitCircle(
      cctx,
      p,
      avatarX + avatarR,
      avatarY + avatarR,
      avatarR,
      T,
      isFocus ? T.cardBorderFocus : T.cardBorder,
      isFocus ? 1.8 : 1
    );

    const ps = this._getPersonStrings(p);
    const tx = avatarX + avatarSize + 10;
    const maxTextW = CARD_W - tx - 10;

    const fName = `650 12.5px ${FONT_STACK}`;
    cctx.fillStyle = T.textPrimary;
    cctx.font = fName;
    cctx.textAlign = 'left';
    cctx.textBaseline = 'top';
    cctx.fillText(this.textCache.truncate(cctx, fName, p.display_name, maxTextW), tx, 12);

    if (ps.sub1) {
      const fSub = `500 11px ${FONT_STACK}`;
      cctx.fillStyle = T.textSecondary;
      cctx.font = fSub;
      cctx.fillText(this.textCache.truncate(cctx, fSub, ps.sub1, maxTextW), tx, 31);
    }

    if (ps.placeShort) {
      const fPlace = `450 10.5px ${FONT_STACK}`;
      cctx.fillStyle = T.textMuted;
      cctx.font = fPlace;
      cctx.fillText(this.textCache.truncate(cctx, fPlace, ps.placeShort, Math.max(40, maxTextW - ps.badgesW)), tx, 51);
    }

    if (p.remarks_count > 0 || p.evidence_count > 0 || p.media_count > 1) {
      let bx = CARD_W - 8;
      const by = CARD_H - 18;
      const fBadge = `600 9.5px ${FONT_STACK}`;
      cctx.font = fBadge;
      cctx.textAlign = 'center';
      cctx.textBaseline = 'middle';

      if (p.remarks_count > 0) {
        const lbl = `✦${p.remarks_count}`;
        const w = Math.max(22, this.textCache.measureWidth(cctx, fBadge, lbl) + 8);
        bx -= w;
        roundRectPath(cctx, bx, by, w, 14, 4);
        cctx.fillStyle = T.remarkBadgeBg;
        cctx.fill();
        cctx.fillStyle = T.remarkBadgeText;
        cctx.fillText(lbl, bx + w / 2, by + 7.5);
        bx -= 4;
      }

      if (p.evidence_count > 0) {
        const lbl = `§${p.evidence_count}`;
        const w = Math.max(22, this.textCache.measureWidth(cctx, fBadge, lbl) + 8);
        bx -= w;
        roundRectPath(cctx, bx, by, w, 14, 4);
        cctx.fillStyle = T.badgeBg;
        cctx.fill();
        cctx.fillStyle = T.badgeText;
        cctx.fillText(lbl, bx + w / 2, by + 7.5);
        bx -= 4;
      }

      if (p.media_count > 1) {
        const lbl = `◫${p.media_count}`;
        const w = Math.max(22, this.textCache.measureWidth(cctx, fBadge, lbl) + 8);
        bx -= w;
        roundRectPath(cctx, bx, by, w, 14, 4);
        cctx.fillStyle = T.badgeBg;
        cctx.fill();
        cctx.fillStyle = T.badgeText;
        cctx.fillText(lbl, bx + w / 2, by + 7.5);
      }
    }

    if (n.isDuplicate) {
      cctx.beginPath();
      cctx.arc(CARD_W - 14, 13, 7, 0, Math.PI * 2);
      cctx.fillStyle = T.badgeBg;
      cctx.fill();
      cctx.fillStyle = T.badgeText;
      cctx.font = `700 9px ${FONT_STACK}`;
      cctx.textAlign = 'center';
      cctx.textBaseline = 'middle';
      cctx.fillText('↺', CARD_W - 14, 13.5);
    }

    cctx.restore();
    entry.padX = padX;
    entry.padTop = padTop;
    entry.w = cw;
    entry.h = ch;
    return entry;
  }

  _drawPreparedNode(ctx, it, T, lod, useLod2Sprite, sprites) {
    const {
      n, p, isSelected, isFocus, isQuickAdd,
      hasFocusBadge, focusColor, isActiveShort, isActiveBlood, isActiveLca,
      isElevated, bgColor, borderColor, borderW, sprite,
    } = it;
    const x = n.x - CARD_W / 2;
    const y = n.y - CARD_H / 2;

    // LOD 1: Compact mid-zoom card via pre-warmed SpriteAtlas (1 drawImage, ZERO path/text per frame!)
    if (lod === 1) {
      if (sprite) {
        ctx.drawImage(sprite.canvas, sprite.sx, sprite.sy, sprite.sw, sprite.sh, x - sprite.padX, y - sprite.padTop, sprite.w, sprite.h);
      } else {
        this._drawLod0Sprite(ctx, x, y, n, p, T, isSelected, isFocus, hasFocusBadge, isActiveLca, isActiveShort, isActiveBlood, sprites);
      }
      if (hasFocusBadge || isActiveLca) {
        this._drawMergedCardBadges(ctx, n, x, y, focusColor, isActiveLca, T, true);
      }
      return;
    }

    // Subtle outer halo ring for Focused people and Shared Ancestor (LCA) cards in merged mode
    if (hasFocusBadge || isActiveLca) {
      const prevAlpha = ctx.globalAlpha;
      roundRectPath(ctx, x - 3.5, y - 3.5, CARD_W + 7, CARD_H + 7, 13);
      ctx.strokeStyle = hasFocusBadge ? focusColor : (n.isSharedAllLca ? T.connect.lcaSharedBorder : T.connect.lcaBorder);
      ctx.globalAlpha = prevAlpha * 0.28;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.globalAlpha = prevAlpha;
    }

    // LOD 2: Fast cached card sprite with baked normal drop shadow (1 drawImage instead of 2!)
    if (useLod2Sprite && !isQuickAdd) {
      if (sprite) {
        if (isElevated && sprites) {
          const sh = sprites.cardElevated;
          ctx.drawImage(sh.canvas, x - sh.padX, y - sh.padTop, sh.w, sh.h);
        }
        ctx.drawImage(sprite.canvas, sprite.sx, sprite.sy, sprite.sw, sprite.sh, x - sprite.padX, y - sprite.padTop, sprite.w, sprite.h);
      } else {
        // Smooth progressive placeholder: reuse cached LOD 1 sprite if available, else styled LOD 0 mini-card!
        const lod1Key = this._makeLod1Key(p, bgColor, borderColor, borderW, isFocus);
        const fallbackLod1 = this._lod1Atlas?.peek(lod1Key);
        if (fallbackLod1) {
          ctx.drawImage(fallbackLod1.canvas, fallbackLod1.sx, fallbackLod1.sy, fallbackLod1.sw, fallbackLod1.sh, x - fallbackLod1.padX, y - fallbackLod1.padTop, fallbackLod1.w, fallbackLod1.h);
        } else {
          this._drawLod0Sprite(ctx, x, y, n, p, T, isSelected, isFocus, hasFocusBadge, isActiveLca, isActiveShort, isActiveBlood, sprites);
        }
      }
    } else {
      // Ultra-zoomed-in (>125%) crisp live vector card
      const accent = p.sex === 'M' ? T.male : (p.sex === 'F' ? T.female : T.other);
      if (sprites) {
        const sh = isElevated ? sprites.cardElevated : sprites.cardNormal;
        ctx.drawImage(sh.canvas, x - sh.padX, y - sh.padTop, sh.w, sh.h);
      }
      roundRectPath(ctx, x, y, CARD_W, CARD_H, 10);
      ctx.fillStyle = bgColor;
      ctx.fill();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = borderW;
      ctx.stroke();
      fillLeftAccentBar(ctx, x, y, CARD_H, accent);
      const ps = this._getPersonStrings(p);
    const avatarSize = 52;
    const avatarX = x + 14;
    const avatarY = y + (CARD_H - avatarSize) / 2;
    const avatarR = avatarSize / 2;

    this._drawPortraitCircle(
      ctx,
      p,
      avatarX + avatarR,
      avatarY + avatarR,
      avatarR,
      T,
      isFocus ? T.cardBorderFocus : T.cardBorder,
      isFocus ? 1.8 : 1
    );

    const tx = avatarX + avatarSize + 10;
    const maxTextW = CARD_W - (tx - x) - 10;

    // Line 1: Display Name
    const fName = `650 12.5px ${FONT_STACK}`;
    ctx.fillStyle = T.textPrimary;
    ctx.font = fName;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(this.textCache.truncate(ctx, fName, p.display_name, maxTextW), tx, y + 12);

    // Line 2: Lifespan or maiden/nickname subtitle
    if (ps.sub1) {
      const fSub = `500 11px ${FONT_STACK}`;
      ctx.fillStyle = T.textSecondary;
      ctx.font = fSub;
      ctx.fillText(this.textCache.truncate(ctx, fSub, ps.sub1, maxTextW), tx, y + 31);
    }

    // Line 3: Birth/Death Place
    if (ps.placeShort) {
      const fPlace = `450 10.5px ${FONT_STACK}`;
      ctx.fillStyle = T.textMuted;
      ctx.font = fPlace;
      ctx.fillText(this.textCache.truncate(ctx, fPlace, ps.placeShort, Math.max(40, maxTextW - ps.badgesW)), tx, y + 51);
    }

    // Bottom-right subtle count pills
    if (p.remarks_count > 0 || p.evidence_count > 0 || p.media_count > 1) {
      let bx = x + CARD_W - 8;
      const by = y + CARD_H - 18;
      const fBadge = `600 9.5px ${FONT_STACK}`;
      ctx.font = fBadge;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (p.remarks_count > 0) {
        const lbl = `✦${p.remarks_count}`;
        const w = Math.max(22, this.textCache.measureWidth(ctx, fBadge, lbl) + 8);
        bx -= w;
        roundRectPath(ctx, bx, by, w, 14, 4);
        ctx.fillStyle = T.remarkBadgeBg;
        ctx.fill();
        ctx.fillStyle = T.remarkBadgeText;
        ctx.fillText(lbl, bx + w / 2, by + 7.5);
        bx -= 4;
      }

      if (p.evidence_count > 0) {
        const lbl = `§${p.evidence_count}`;
        const w = Math.max(22, this.textCache.measureWidth(ctx, fBadge, lbl) + 8);
        bx -= w;
        roundRectPath(ctx, bx, by, w, 14, 4);
        ctx.fillStyle = T.badgeBg;
        ctx.fill();
        ctx.fillStyle = T.badgeText;
        ctx.fillText(lbl, bx + w / 2, by + 7.5);
        bx -= 4;
      }

      if (p.media_count > 1) {
        const lbl = `◫${p.media_count}`;
        const w = Math.max(22, this.textCache.measureWidth(ctx, fBadge, lbl) + 8);
        bx -= w;
        roundRectPath(ctx, bx, by, w, 14, 4);
        ctx.fillStyle = T.badgeBg;
        ctx.fill();
        ctx.fillStyle = T.badgeText;
        ctx.fillText(lbl, bx + w / 2, by + 7.5);
      }
    }

    // Pedigree-collapse duplicate indicator
    if (n.isDuplicate) {
      ctx.beginPath();
      ctx.arc(x + CARD_W - 14, y + 13, 7, 0, Math.PI * 2);
      ctx.fillStyle = T.badgeBg;
      ctx.fill();
      ctx.fillStyle = T.badgeText;
      ctx.font = `700 9px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('↺', x + CARD_W - 14, y + 13.5);
    }
    } // end live-vector LOD 2 fallback

    // Directional expand/navigate branch badges (drawn only at comfortable-tap zoom — matches hitTest!)
    const showPlus = this._shouldShowPlus(n);
    if (this.cam.scale >= EXPAND_PILL_MIN_SCALE) {
      if (n.hiddenUp > 0) {
        const isHov = this.hoveredBadge?.node?.key === n.key && this.hoveredBadge?.dir === 'up';
        const bp = this._getAncBadgePos(n);
        this._drawExpandPill(ctx, bp.x, bp.y, `${bp.arrow} ${n.hiddenUp}`, isHov, T);
      }
      if (n.hiddenDown > 0) {
        const isHov = this.hoveredBadge?.node?.key === n.key && this.hoveredBadge?.dir === 'down';
        const bp = this._getDescBadgePos(n);
        this._drawExpandPill(ctx, bp.x, bp.y, `${bp.arrow} ${n.hiddenDown}`, isHov, T);
      }
    }

    // Merged-mode Focus (#1, #2...) and Common Ancestor Crown badges
    if (hasFocusBadge || isActiveLca) {
      this._drawMergedCardBadges(ctx, n, x, y, focusColor, isActiveLca, T, this.cam.scale < 0.42);
    }

    // Admin-only '+' quick-add relative button (uses cached circular shadow sprite!)
    if (showPlus) {
      const pp = this._getPlusPos(n);
      const isPlusHov = this.hoveredPlus?.key === n.key;
      this._drawPlusButton(ctx, pp.x, pp.y, isPlusHov, isQuickAdd, T, sprites);
    }
  }

  _drawMergedCardBadges(ctx, n, x, y, focusColor, isActiveLca, T, compact) {
    const CT = T.connect;
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = 1;
    if (focusColor) {
      const num = `#${n.focusIndex + 1}`;
      const font = compact ? `700 11px ${FONT_STACK}` : `700 10px ${FONT_STACK}`;
      const w = Math.max(24, this.textCache.measureWidth(ctx, font, num) + 10);
      const h = compact ? 20 : 18;
      const bx = x + 6;
      const by = y - h / 2 - 1;
      roundRectPath(ctx, bx, by, w, h, h / 2);
      ctx.fillStyle = focusColor;
      ctx.fill();
      ctx.strokeStyle = T.cardBg;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(num, bx + w / 2, by + h / 2 + 0.5);
    }
    if (isActiveLca) {
      const label = compact
        ? '♛'
        : `♛ ${n.isSharedAllLca ? t('connect.lca_all_short') : t('connect.lca_short')}`;
      const font = compact ? `700 12px ${FONT_STACK}` : `700 9.5px ${FONT_STACK}`;
      const w = Math.max(22, this.textCache.measureWidth(ctx, font, label) + 12);
      const h = compact ? 20 : 18;
      const bx = x + CARD_W - w - 6;
      const by = y - h / 2 - 1;
      roundRectPath(ctx, bx, by, w, h, h / 2);
      ctx.fillStyle = CT.lcaBg;
      ctx.fill();
      ctx.strokeStyle = n.isSharedAllLca ? CT.lcaSharedBorder : CT.lcaBorder;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = CT.lcaText;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + w / 2, by + h / 2 + 0.5);
    }
    ctx.globalAlpha = prevAlpha;
  }

  _drawPlusButton(ctx, cx, cy, isHover, isActive, T, sprites) {
    const r = 10.5;
    if (sprites) {
      const sh = (isHover || isActive) ? sprites.plusHover : sprites.plusNormal;
      ctx.drawImage(sh.canvas, cx - sh.half, cy - sh.half, sh.size, sh.size);
    }
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = (isHover || isActive) ? T.expandHoverBg : T.expandBg;
    ctx.fill();
    ctx.strokeStyle = (isHover || isActive) ? T.expandHoverBg : T.cardBorderFocus;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.strokeStyle = (isHover || isActive) ? T.expandHoverText : T.cardBorderFocus;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isActive) {
      const d = 3.6;
      ctx.moveTo(cx - d, cy - d);
      ctx.lineTo(cx + d, cy + d);
      ctx.moveTo(cx + d, cy - d);
      ctx.lineTo(cx - d, cy + d);
    } else {
      const d = 4.6;
      ctx.moveTo(cx - d, cy);
      ctx.lineTo(cx + d, cy);
      ctx.moveTo(cx, cy - d);
      ctx.lineTo(cx, cy + d);
    }
    ctx.stroke();
  }

  _drawExpandPill(ctx, cx, cy, label, isHover, T) {
    const key = `${this.themeName}|${this.dpr}|${isHover ? 1 : 0}|${label}`;
    let sp = this._expandPillCache.get(key);
    if (!sp) {
      if (this._expandPillCache.size >= 64) this._expandPillCache.clear();
      const dpr = this.dpr;
      const font = `600 9.5px ${FONT_STACK}`;
      const w = Math.max(32, Math.ceil(this.textCache.measureWidth(ctx, font, label) + 12));
      const h = 18;
      const pad = 2;
      const cw = w + pad * 2;
      const ch = h + pad * 2;
      const canvas = createOffscreenCanvas(cw * dpr, ch * dpr);
      const sctx = canvas.getContext('2d');
      sctx.scale(dpr, dpr);
      roundRectPath(sctx, pad, pad, w, h, 9);
      sctx.fillStyle = isHover ? T.expandHoverBg : T.expandBg;
      sctx.fill();
      sctx.strokeStyle = isHover ? T.expandHoverBg : T.expandBorder;
      sctx.lineWidth = 1.2;
      sctx.stroke();
      sctx.fillStyle = isHover ? T.expandHoverText : T.textSecondary;
      sctx.font = font;
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.fillText(label, pad + w / 2, pad + h / 2 + 0.5);
      sp = { canvas, w: cw, h: ch };
      this._expandPillCache.set(key, sp);
    }
    ctx.drawImage(sp.canvas, cx - sp.w / 2, cy - sp.h / 2, sp.w, sp.h);
  }

  // Pre-render the static minimap once per layout/theme/selection/resize change!
  _rebuildMinimapStatic() {
    const T = THEMES[this.themeName];
    const dpr = this.dpr;
    const mw = this.minimap.width / dpr;
    const mh = this.minimap.height / dpr;

    if (!this._minimapStaticCanvas) {
      this._minimapStaticCanvas = document.createElement('canvas');
    }
    this._minimapStaticCanvas.width = this.minimap.width;
    this._minimapStaticCanvas.height = this.minimap.height;

    const ctx = this._minimapStaticCanvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, mw, mh);

    roundRectPath(ctx, 0.5, 0.5, mw - 1, mh - 1, 10);
    ctx.fillStyle = T.minimapBg;
    ctx.fill();
    ctx.strokeStyle = T.minimapBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    const b = this.layout.bounds;
    const pad = 120;
    const bw = Math.max(400, (b.maxX - b.minX) + pad * 2);
    const bh = Math.max(300, (b.maxY - b.minY) + pad * 2);
    const scale = Math.min(mw / bw, mh / bh);
    const ox = (mw - bw * scale) / 2;
    const oy = (mh - bh * scale) / 2;

    const toMiniX = (wx) => ox + (wx - (b.minX - pad)) * scale;
    const toMiniY = (wy) => oy + (wy - (b.minY - pad)) * scale;

    if (this.layout?.kind === 'fan' && this.layout.fan) {
      const fan = this.layout.fan;
      const cx = toMiniX(0);
      const cy = toMiniY(0);
      const FT = T.fan;
      for (const w of fan.wedges) {
        if (!w.personId) continue;
        ctx.beginPath();
        ctx.arc(cx, cy, w.rOut * scale, w.a0, w.a1);
        ctx.arc(cx, cy, w.rIn * scale, w.a1, w.a0, true);
        ctx.closePath();
        const q = FT.quadrants[w.quadrant] || FT.quadrants[0];
        ctx.fillStyle = w.personId === this.selectedId ? T.cardBorderSelected : q.accent;
        ctx.globalAlpha = w.personId === this.selectedId ? 0.95 : 0.65;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(3, fan.centerRadius * scale), 0, Math.PI * 2);
      ctx.fillStyle = T.cardBorderFocus;
      ctx.fill();
    } else {
      const dotW = Math.max(2, CARD_W * scale);
      const dotH = Math.max(1.8, CARD_H * scale);
      const isMerged = this.layout.mode === 'merged' && !!this.layout.connectionOverlay;
      for (const n of this.layout.nodes) {
        const p = this.graph?.personById.get(n.personId);
        const mx = toMiniX(n.x) - dotW / 2;
        const my = toMiniY(n.y) - dotH / 2;
        if (isMerged && typeof n.focusIndex === 'number' && n.focusIndex >= 0) {
          ctx.fillStyle = T.connect.focusPalette[n.focusIndex % T.connect.focusPalette.length];
        } else if (isMerged && n.isLca) {
          ctx.fillStyle = T.connect.lcaBorder;
        } else if (n.personId === this.selectedId) ctx.fillStyle = T.cardBorderSelected;
        else if (n.personId === this.focusId) ctx.fillStyle = T.cardBorderFocus;
        else if (p?.sex === 'M') ctx.fillStyle = T.male;
        else if (p?.sex === 'F') ctx.fillStyle = T.female;
        else ctx.fillStyle = T.other;
        ctx.fillRect(mx, my, dotW, dotH);
      }
    }

    this._minimapMeta = { mw, mh, ox, oy, scale, minX: b.minX - pad, minY: b.minY - pad };
    this._minimapDirty = false;
  }

  _renderMinimap() {
    if (this._minimapDirty || !this._minimapStaticCanvas || !this._minimapMeta) {
      this._rebuildMinimapStatic();
    }
    const ctx = this.mctx;
    const T = THEMES[this.themeName];
    const { mw, mh, ox, oy, scale, minX, minY } = this._minimapMeta;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, mw, mh);
    // 1 blit of cached static tree minimap!
    ctx.drawImage(this._minimapStaticCanvas, 0, 0, mw, mh);

    // Draw viewport rectangle clamped inside minimap inner bounds (ZERO clip!)
    const halfW = (this.width / 2) / this.cam.scale;
    const halfH = (this.height / 2) / this.cam.scale;
    const rawX0 = ox + (this.cam.x - halfW - minX) * scale;
    const rawY0 = oy + (this.cam.y - halfH - minY) * scale;
    const rawX1 = rawX0 + (halfW * 2) * scale;
    const rawY1 = rawY0 + (halfH * 2) * scale;

    const x0 = Math.max(3, Math.min(mw - 3, rawX0));
    const y0 = Math.max(3, Math.min(mh - 3, rawY0));
    const x1 = Math.max(3, Math.min(mw - 3, rawX1));
    const y1 = Math.max(3, Math.min(mh - 3, rawY1));
    const vw = x1 - x0;
    const vh = y1 - y0;

    if (vw > 0.5 && vh > 0.5) {
      ctx.fillStyle = T.minimapViewport;
      ctx.fillRect(x0, y0, vw, vh);
      ctx.strokeStyle = T.minimapViewportStroke;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x0, y0, vw, vh);
    }
  }
}
