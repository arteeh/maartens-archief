import { t } from './i18n.js';
import { CARD_W, CARD_H } from './layout.js';

const THEMES = {
  light: {
    bg: '#f4f1ea',
    grid: 'rgba(60, 52, 40, 0.065)',
    genLine: 'rgba(60, 52, 40, 0.05)',
    genText: 'rgba(92, 82, 68, 0.55)',
    cardBg: '#ffffff',
    cardBgHover: '#fffdf9',
    cardBgSelected: '#fffbf0',
    cardBorder: '#dfd8cc',
    cardBorderHover: '#b8aa94',
    cardBorderSelected: '#c87d2c',
    cardBorderFocus: '#2f6f6d',
    cardShadow: 'rgba(35, 28, 18, 0.08)',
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
  },
  dark: {
    bg: '#14171c',
    grid: 'rgba(255, 255, 255, 0.045)',
    genLine: 'rgba(255, 255, 255, 0.035)',
    genText: 'rgba(180, 190, 205, 0.4)',
    cardBg: '#1d222a',
    cardBgHover: '#232933',
    cardBgSelected: '#28251e',
    cardBorder: '#313845',
    cardBorderHover: '#4f5a6d',
    cardBorderSelected: '#e59a45',
    cardBorderFocus: '#43a89f',
    cardShadow: 'rgba(0, 0, 0, 0.35)',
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
    pillYearBg: '#1a1f26',
    pillYearBorder: '#3a4354',
    minimapBg: 'rgba(24, 28, 36, 0.90)',
    minimapBorder: '#313845',
    minimapViewport: 'rgba(67, 168, 159, 0.20)',
    minimapViewportStroke: '#43a89f',
  },
};

class ImageCache {
  constructor(onLoad) {
    this.cache = new Map(); // url -> { status: 'loading'|'loaded'|'error', img }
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

  _pump() {
    while (this.inFlight < this.maxConcurrent && this.queue.length > 0) {
      const url = this.queue.shift();
      const entry = this.cache.get(url);
      if (!entry || entry.status !== 'queued') continue;
      entry.status = 'loading';
      this.inFlight++;
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        entry.status = 'loaded';
        entry.img = img;
        this.inFlight--;
        this.onLoad();
        this._pump();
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

function truncateText(ctx, text, maxWidth) {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.measureText(text.slice(0, mid) + '…').width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? text.slice(0, lo) + '…' : '…';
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
    this.layout = { nodes: [], marriageEdges: [], childEdges: [], bounds: { minX: -500, maxX: 500, minY: -400, maxY: 400 }, genRows: [] };
    this.spatialGrid = new Map();
    this.cellSize = 320;

    this.focusId = null;
    this.selectedId = null;
    this.hoveredNode = null;
    this.hoveredBadge = null; // { node, dir: 'up'|'down' }
    this.hoveredPlus = null;  // node whose '+' quick-add button is hovered
    this.quickAddNodeKey = null; // node key with open quick-add radial overlay
    this.allowEdit = false;
    this.lineage = { ancestors: new Set(), descendants: new Set(), immediate: new Set() };
    this.showMinimap = true;
    this.showGenGuides = true;

    // Camera (world coordinate at screen center + zoom scale)
    this.cam = { x: 0, y: 0, scale: 0.92 };
    this.anim = null;

    // Pointer interaction state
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

    this.dirty = true;
    this.rafId = null;
    this.imageCache = new ImageCache(() => this.requestRender());

    this._bindEvents();
    this.resize();
    this._startLoop();
  }

  setTheme(name) {
    this.themeName = name === 'dark' ? 'dark' : 'light';
    this.requestRender();
  }

  setData(graph, layout, { focusId, selectedId, lineage }) {
    this.graph = graph;
    this.layout = layout;
    this.focusId = focusId;
    this.selectedId = selectedId;
    this.lineage = lineage || { ancestors: new Set(), descendants: new Set(), immediate: new Set() };
    this._buildSpatialIndex();
    this.requestRender();
  }

  setSelection(selectedId, lineage) {
    this.selectedId = selectedId;
    if (lineage) this.lineage = lineage;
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

  getViewportInsets() {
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
    return { top, bottom, left, right, genTop };
  }

  _shouldShowPlus(n) {
    if (!this.allowEdit) return false;
    if (this.cam.scale < 0.40) return false;
    return n.personId === this.focusId ||
      n.personId === this.selectedId ||
      n.key === this.hoveredNode?.key ||
      n.key === this.hoveredPlus?.key ||
      n.key === this.quickAddNodeKey;
  }

  _getDownBadgeX(n) {
    return (n.hiddenDown > 0 && this._shouldShowPlus(n)) ? (n.x - 18) : n.x;
  }

  _getPlusPos(n) {
    if (n.hiddenDown > 0) {
      return { x: n.x + 22, y: n.y + CARD_H / 2 + 11 };
    }
    return { x: n.x, y: n.y + CARD_H / 2 + 7 };
  }

  setMinimapVisible(vis) {
    this.showMinimap = !!vis;
    if (this.minimap) this.minimap.style.display = vis ? 'block' : 'none';
    this.requestRender();
  }

  _buildSpatialIndex() {
    this.spatialGrid.clear();
    const cs = this.cellSize;
    for (const n of this.layout.nodes) {
      const x0 = Math.floor((n.x - CARD_W / 2 - 20) / cs);
      const x1 = Math.floor((n.x + CARD_W / 2 + 20) / cs);
      const y0 = Math.floor((n.y - CARD_H / 2 - 24) / cs);
      const y1 = Math.floor((n.y + CARD_H / 2 + 30) / cs);
      for (let gx = x0; gx <= x1; gx++) {
        for (let gy = y0; gy <= y1; gy++) {
          const key = `${gx},${gy}`;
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

  hitTest(sx, sy, isTouch = false) {
    const { x: wx, y: wy } = this.screenToWorld(sx, sy);
    const gx = Math.floor(wx / this.cellSize);
    const gy = Math.floor(wy / this.cellSize);
    const candidates = this.spatialGrid.get(`${gx},${gy}`);
    if (!candidates) return { node: null, badge: null, plus: null };

    // Check '+' quick-add buttons first when zoomed in enough (comfortable touch hit radius)
    if (this.cam.scale >= 0.40) {
      const plusR = Math.max(14, (isTouch ? 24 : 15) / this.cam.scale);
      for (let i = candidates.length - 1; i >= 0; i--) {
        const n = candidates[i];
        if (this._shouldShowPlus(n)) {
          const pp = this._getPlusPos(n);
          if (Math.hypot(wx - pp.x, wy - pp.y) <= plusR) {
            return { node: n, badge: null, plus: n };
          }
        }
      }
    }

    // Check expand badges when zoomed in enough
    if (this.cam.scale >= 0.38) {
      const bxHalf = Math.max(22, (isTouch ? 26 : 22) / this.cam.scale);
      const byHalf = Math.max(12, (isTouch ? 22 : 12) / this.cam.scale);
      for (let i = candidates.length - 1; i >= 0; i--) {
        const n = candidates[i];
        if (n.hiddenUp > 0) {
          const bx = n.x, by = n.y - CARD_H / 2 - 12;
          if (Math.abs(wx - bx) <= bxHalf && Math.abs(wy - by) <= byHalf) {
            return { node: n, badge: { node: n, dir: 'up' }, plus: null };
          }
        }
        if (n.hiddenDown > 0) {
          const bx = this._getDownBadgeX(n), by = n.y + CARD_H / 2 + 12;
          if (Math.abs(wx - bx) <= bxHalf && Math.abs(wy - by) <= byHalf) {
            return { node: n, badge: { node: n, dir: 'down' }, plus: null };
          }
        }
      }
    }

    for (let i = candidates.length - 1; i >= 0; i--) {
      const n = candidates[i];
      if (wx >= n.x - CARD_W / 2 && wx <= n.x + CARD_W / 2 &&
          wy >= n.y - CARD_H / 2 && wy <= n.y + CARD_H / 2) {
        return { node: n, badge: null, plus: null };
      }
    }
    return { node: null, badge: null, plus: null };
  }

  flyTo(worldX, worldY, targetScale = null, duration = 380) {
    const s = targetScale !== null ? Math.max(0.06, Math.min(2.5, targetScale)) : this.cam.scale;
    if (duration <= 0) {
      this.anim = null;
      this.cam.x = worldX;
      this.cam.y = worldY;
      this.cam.scale = s;
      this.requestRender();
      return;
    }
    this.anim = {
      startTime: performance.now(),
      duration,
      from: { ...this.cam },
      to: { x: worldX, y: worldY, scale: s },
    };
    this.requestRender();
  }

  centerOnPerson(personId, targetScale = null, duration = 380) {
    const node = this.layout.nodes.find(n => n.personId === personId);
    if (!node) return false;
    const defaultMin = this.width < 640 ? 0.78 : 0.85;
    const s = targetScale ?? Math.max(this.cam.scale, defaultMin);
    const insets = this.getViewportInsets();
    const usableCx = (insets.left + (this.width - insets.right)) / 2;
    const usableCy = (insets.top + (this.height - insets.bottom)) / 2;
    const camX = node.x - (usableCx - this.width / 2) / s;
    const camY = node.y - (usableCy - this.height / 2) / s;
    this.flyTo(camX, camY, s, duration);
    return true;
  }

  fitBounds(duration = 380, padding = null) {
    const b = this.layout.bounds;
    const bw = Math.max(260, b.maxX - b.minX);
    const bh = Math.max(160, b.maxY - b.minY);
    const insets = this.getViewportInsets();
    const padX = padding ?? (this.width < 640 ? 24 : 72);
    const padY = padding ?? (this.width < 640 ? 22 : 52);
    const availW = Math.max(180, this.width - insets.left - insets.right - padX * 2);
    const availH = Math.max(160, this.height - insets.top - insets.bottom - padY * 2);
    const scale = Math.max(0.06, Math.min(1.15, Math.min(availW / bw, availH / bh)));
    const usableCx = (insets.left + (this.width - insets.right)) / 2;
    const usableCy = (insets.top + (this.height - insets.bottom)) / 2;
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
    this.callbacks.onZoomChange?.(newScale);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    }
    this.requestRender();
  }

  requestRender() {
    this.dirty = true;
  }

  _startLoop() {
    const tick = (now) => {
      if (this.anim) {
        const t = Math.min(1, (now - this.anim.startTime) / this.anim.duration);
        // Smooth easeOutCubic
        const ease = 1 - Math.pow(1 - t, 3);
        this.cam.x = this.anim.from.x + (this.anim.to.x - this.anim.from.x) * ease;
        this.cam.y = this.anim.from.y + (this.anim.to.y - this.anim.from.y) * ease;
        this.cam.scale = this.anim.from.scale + (this.anim.to.scale - this.anim.from.scale) * ease;
        this.dirty = true;
        this.callbacks.onZoomChange?.(this.cam.scale);
        if (t >= 1) this.anim = null;
      }
      if (this.dirty) {
        this.dirty = false;
        this._render();
        if (this.showMinimap && this.mctx) this._renderMinimap();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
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
        this.canvas.style.cursor = 'grabbing';
      } else if (this.pointers.size === 2) {
        const pts = [...this.pointers.values()];
        this.isDragging = true;
        this.dragMoved = true;
        this.pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.pinchMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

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
          const cx = midX - rect.left;
          const cy = midY - rect.top;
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
        if (Math.hypot(dx, dy) > thresh) this.dragMoved = true;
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
        this.canvas.style.cursor = (hit.node || hit.plus) ? 'pointer' : 'grab';
        this.requestRender();
      }
    });

    const onUp = (e) => {
      const wasTouch = e.pointerType === 'touch';
      this.pointers.delete(e.pointerId);
      if (this.pointers.size === 1) {
        // Seamless transition from 2-finger pinch back to 1-finger pan without jumping!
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
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const hit = this.hitTest(sx, sy, wasTouch);
      this.canvas.style.cursor = (hit.node || hit.plus) ? 'pointer' : 'grab';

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
      const rect = this.canvas.getBoundingClientRect();
      const hit = this.hitTest(e.clientX - rect.left, e.clientY - rect.top);
      if (hit.node && !hit.plus && !hit.badge) {
        this.callbacks.onFocusPerson?.(hit.node.personId);
      }
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const delta = e.deltaY;
      const factor = Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0014));
      this.zoomBy(factor, sx, sy);
    }, { passive: false });

    // Interactive Minimap pan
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
        this.minimap.setPointerCapture(e.pointerId);
        jumpMinimap(e);
      });
      this.minimap.addEventListener('pointermove', (e) => {
        if (this.minimapDragging) jumpMinimap(e);
      });
      this.minimap.addEventListener('pointerup', () => { this.minimapDragging = false; });
      this.minimap.addEventListener('pointercancel', () => { this.minimapDragging = false; });
    }
  }

  _render() {
    const ctx = this.ctx;
    const T = THEMES[this.themeName];
    const { width, height, dpr, cam } = this;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Background fill
    ctx.fillStyle = T.bg;
    ctx.fillRect(0, 0, width, height);

    // Visible world rectangle (with margin for frustum culling)
    const halfW = (width / 2) / cam.scale;
    const halfH = (height / 2) / cam.scale;
    const viewLeft = cam.x - halfW - CARD_W;
    const viewRight = cam.x + halfW + CARD_W;
    const viewTop = cam.y - halfH - CARD_H * 2;
    const viewBottom = cam.y + halfH + CARD_H * 2;

    // 2. Subtle dot grid in screen space when zoomed in enough
    if (cam.scale >= 0.32) {
      const step = 40 * cam.scale;
      if (step >= 14) {
        const startX = ((-cam.x * cam.scale + width / 2) % step + step) % step;
        const startY = ((-cam.y * cam.scale + height / 2) % step + step) % step;
        ctx.fillStyle = T.grid;
        for (let x = startX; x < width; x += step) {
          for (let y = startY; y < height; y += step) {
            ctx.fillRect(x, y, 1.5, 1.5);
          }
        }
      }
    }

    // Transform into world space
    ctx.translate(width / 2, height / 2);
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-cam.x, -cam.y);

    // 3. Subtle horizontal generation guide bands
    if (this.showGenGuides && this.layout.genRows.length) {
      ctx.strokeStyle = T.genLine;
      ctx.lineWidth = 1 / cam.scale;
      for (const row of this.layout.genRows) {
        if (row.y < viewTop || row.y > viewBottom) continue;
        ctx.beginPath();
        ctx.moveTo(viewLeft, row.y);
        ctx.lineTo(viewRight, row.y);
        ctx.stroke();
      }
    }

    const activeId = this.selectedId;
    const hasLineageHighlight = !!activeId;
    const ancSet = this.lineage.ancestors;
    const descSet = this.lineage.descendants;

    const isHighlightedPerson = (pid) => {
      if (!hasLineageHighlight) return false;
      return pid === activeId || ancSet.has(pid) || descSet.has(pid);
    };

    // 4. Child / Parent-to-Child Orthogonal Bus Edges (culled!)
    const lineWidth = Math.max(1.3, Math.min(2.2, 1.6 / Math.sqrt(Math.max(0.25, cam.scale))));
    for (const e of this.layout.childEdges) {
      if (e.spanMax < viewLeft || e.spanMin > viewRight || e.bottomY < viewTop || e.topY > viewBottom) {
        continue;
      }

      const parentInAnc = e.parentIds.some(pid => ancSet.has(pid));
      const parentIsActiveOrDesc = e.parentIds.some(pid => pid === activeId || descSet.has(pid));
      const anyChildAnc = e.children.some(c => c.childId === activeId || ancSet.has(c.childId));
      const anyChildDesc = e.children.some(c => descSet.has(c.childId));

      let stroke = T.edge;
      let widthMul = 1;
      if (hasLineageHighlight) {
        if (parentInAnc && anyChildAnc) {
          stroke = T.edgeHighlightAnc;
          widthMul = 1.65;
        } else if (parentIsActiveOrDesc && anyChildDesc) {
          stroke = T.edgeHighlightDesc;
          widthMul = 1.65;
        } else {
          stroke = T.edgeDim;
        }
      }

      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth * widthMul;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash([]);

      const busY = e.busY ?? ((e.topY + e.bottomY) / 2);

      // Trunk from couple/parent down to busY
      ctx.beginPath();
      ctx.moveTo(e.trunkX, e.topY);
      ctx.lineTo(e.trunkX, busY);

      // Horizontal sibling bus
      if (e.spanMax > e.spanMin) {
        ctx.moveTo(e.spanMin, busY);
        ctx.lineTo(e.spanMax, busY);
      }

      // Drops to each biological child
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

      // Dashed drops for adopted/foster/step children
      if (adoptedDrops.length) {
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        for (const c of adoptedDrops) {
          ctx.moveTo(c.x, busY);
          ctx.lineTo(c.x, c.y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Marriage / Partnership Bars
    for (const m of this.layout.marriageEdges) {
      const minX = Math.min(m.x1, m.x2), maxX = Math.max(m.x1, m.x2);
      const minY = m.crossGen ? Math.min(m.y1, m.y2) : m.y - 20;
      const maxY = m.crossGen ? Math.max(m.y1, m.y2) : m.y + 20;
      if (maxX < viewLeft || minX > viewRight || maxY < viewTop || minY > viewBottom) continue;

      const isHi = hasLineageHighlight && (isHighlightedPerson(m.p1Id) || isHighlightedPerson(m.p2Id));
      ctx.save();
      ctx.strokeStyle = isHi
        ? ((ancSet.has(m.p1Id) || ancSet.has(m.p2Id)) ? T.edgeHighlightAnc : T.edgeHighlightDesc)
        : (hasLineageHighlight ? T.edgeDim : T.edgeMarriage);
      ctx.lineWidth = (isHi ? 2.6 : 2.0);
      if (m.relationType === 'divorced') {
        ctx.setLineDash([5, 4]);
      }

      ctx.beginPath();
      if (m.crossGen) {
        ctx.moveTo(m.x1, m.y1);
        const midY = (m.y1 + m.y2) / 2;
        ctx.bezierCurveTo(m.x1, midY, m.x2, midY, m.x2, m.y2);
      } else if (m.isLong) {
        // Long marriage arch smoothly under cards to avoid running through intermediate cards!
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
      ctx.restore();

      // Small marriage year / divorced marker pill when zoomed in
      if (!m.crossGen && !m.isLong && cam.scale >= 0.58 && (m.marriageYear || m.relationType === 'divorced')) {
        const mx = (m.x1 + m.x2) / 2;
        const my = m.y - 12;
        const label = m.relationType === 'divorced'
          ? (m.marriageYear ? `×${m.marriageYear}` : '×')
          : `${m.marriageYear}`;
        ctx.save();
        ctx.font = '600 9.5px Inter, system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(label).width;
        const pw = tw + 8;
        roundRectPath(ctx, mx - pw / 2, my - 7, pw, 14, 7);
        ctx.fillStyle = T.pillYearBg;
        ctx.fill();
        ctx.strokeStyle = T.pillYearBorder;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = T.textSecondary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, mx, my + 0.5);
        ctx.restore();
      }
    }

    // 6. Person Cards (culled + LOD!)
    const lod = cam.scale < 0.22 ? 0 : (cam.scale < 0.45 ? 1 : 2);
    for (const n of this.layout.nodes) {
      if (n.x + CARD_W / 2 < viewLeft || n.x - CARD_W / 2 > viewRight ||
          n.y + CARD_H / 2 < viewTop || n.y - CARD_H / 2 > viewBottom) {
        continue;
      }
      const p = this.graph?.personById.get(n.personId);
      if (!p) continue;
      this._drawNode(ctx, n, p, T, lod, hasLineageHighlight);
    }

    ctx.restore();

    // 7. Generation labels pinned cleanly along left edge (hidden on narrow mobile so they never overlap cards!)
    if (this.showGenGuides && this.width >= 640 && this.layout.genRows.length && cam.scale >= 0.25) {
      const insets = this.getViewportInsets();
      const minY = insets.genTop + 10;
      const maxY = height - insets.bottom - 14;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = '600 10.5px Inter, system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (const row of this.layout.genRows) {
        const sy = (row.y - cam.y) * cam.scale + height / 2;
        if (sy < minY || sy > maxY) continue;
        const label = row.gen === 0 ? t('canvas.gen_zero') : (row.gen < 0 ? t('canvas.gen_neg', { n: row.gen }) : t('canvas.gen_pos', { n: row.gen }));
        const tw = ctx.measureText(label).width;
        roundRectPath(ctx, 10, sy - 10, tw + 12, 20, 6);
        ctx.fillStyle = T.minimapBg;
        ctx.fill();
        ctx.fillStyle = T.genText;
        ctx.fillText(label, 16, sy);
      }
      ctx.restore();
    }

    this.callbacks.onRender?.();
  }

  _drawNode(ctx, n, p, T, lod, hasLineageHighlight) {
    const x = n.x - CARD_W / 2;
    const y = n.y - CARD_H / 2;
    const isSelected = p.id === this.selectedId;
    const isFocus = p.id === this.focusId;
    const isQuickAdd = this.quickAddNodeKey === n.key;
    const isHovered = this.hoveredNode?.key === n.key;
    const isAnc = this.lineage.ancestors.has(p.id);
    const isDesc = this.lineage.descendants.has(p.id);
    const isDimmed = !isQuickAdd && hasLineageHighlight && !isSelected && !isAnc && !isDesc && !this.lineage.immediate.has(p.id);

    const accent = p.sex === 'M' ? T.male : (p.sex === 'F' ? T.female : T.other);
    const soft = p.sex === 'M' ? T.maleSoft : (p.sex === 'F' ? T.femaleSoft : T.otherSoft);

    ctx.save();
    if (isDimmed) ctx.globalAlpha = 0.42;

    // LOD 0: Ultra-fast zoomed-out bird's-eye blocks
    if (lod === 0) {
      ctx.fillStyle = isSelected ? T.cardBorderSelected : (isFocus ? T.cardBorderFocus : accent);
      ctx.fillRect(x, y, CARD_W, CARD_H);
      ctx.restore();
      return;
    }

    // Card background & border
    if (lod === 2) {
      ctx.shadowColor = T.cardShadow;
      ctx.shadowBlur = isHovered || isSelected ? 16 : 8;
      ctx.shadowOffsetY = isHovered ? 4 : 2;
    }
    roundRectPath(ctx, x, y, CARD_W, CARD_H, 10);
    ctx.fillStyle = isSelected ? T.cardBgSelected : (isHovered ? T.cardBgHover : T.cardBg);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Border color
    let borderColor = T.cardBorder;
    let borderW = 1.25;
    if (isQuickAdd) { borderColor = T.cardBorderFocus; borderW = 2.8; }
    else if (isSelected) { borderColor = T.cardBorderSelected; borderW = 2.4; }
    else if (isFocus) { borderColor = T.cardBorderFocus; borderW = 2.2; }
    else if (isHovered) { borderColor = T.cardBorderHover; borderW = 1.8; }
    else if (hasLineageHighlight && isAnc) { borderColor = T.edgeHighlightAnc; borderW = 1.6; }
    else if (hasLineageHighlight && isDesc) { borderColor = T.edgeHighlightDesc; borderW = 1.6; }

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = borderW;
    ctx.stroke();

    // Left gender accent stripe (clipped to card rounded corner)
    ctx.save();
    roundRectPath(ctx, x, y, CARD_W, CARD_H, 10);
    ctx.clip();
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, 5, CARD_H);
    ctx.restore();

    // LOD 1: Compact mid-zoom card (name + years only, crisp and readable!)
    if (lod === 1) {
      ctx.fillStyle = T.textPrimary;
      ctx.font = '600 14px Inter, system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(truncateText(ctx, p.display_name, CARD_W - 22), x + 13, y + CARD_H * 0.36);

      const life = lifespanText(p);
      if (life) {
        ctx.fillStyle = T.textSecondary;
        ctx.font = '500 12px Inter, system-ui, -apple-system, sans-serif';
        ctx.fillText(life, x + 13, y + CARD_H * 0.68);
      }
      ctx.restore();
      return;
    }

    // LOD 2: Full detailed Geni-style archival card!
    const avatarSize = 52;
    const avatarX = x + 14;
    const avatarY = y + (CARD_H - avatarSize) / 2;
    const avatarR = avatarSize / 2;

    // Avatar circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarX + avatarR, avatarY + avatarR, avatarR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = soft;
    ctx.fill();

    const img = p.thumb_url ? this.imageCache.get(p.thumb_url) : null;
    if (img) {
      ctx.clip();
      // Center-crop cover draw
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const scale = Math.max(avatarSize / iw, avatarSize / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(img, avatarX + (avatarSize - dw) / 2, avatarY + (avatarSize - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = accent;
      ctx.font = '700 16px Inter, system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initialsOf(p), avatarX + avatarR, avatarY + avatarR + 1);
    }
    ctx.restore();

    // Subtle ring around avatar
    ctx.beginPath();
    ctx.arc(avatarX + avatarR, avatarY + avatarR, avatarR, 0, Math.PI * 2);
    ctx.strokeStyle = isFocus ? T.cardBorderFocus : T.cardBorder;
    ctx.lineWidth = isFocus ? 1.8 : 1;
    ctx.stroke();

    // Text column
    const tx = avatarX + avatarSize + 10;
    const maxTextW = CARD_W - (tx - x) - 10;

    // Line 1: Display Name
    ctx.fillStyle = T.textPrimary;
    ctx.font = '650 12.5px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(truncateText(ctx, p.display_name, maxTextW), tx, y + 12);

    // Line 2: Lifespan or maiden/nickname subtitle
    const life = lifespanText(p);
    let sub1 = life;
    if (p.nickname && !p.display_name.toLowerCase().includes(p.nickname.toLowerCase())) {
      sub1 = sub1 ? `"${p.nickname}" · ${sub1}` : `"${p.nickname}"`;
    } else if (p.surname && !p.display_name.toLowerCase().includes(p.surname.toLowerCase())) {
      const neeLbl = t('canvas.nee', { surname: p.surname });
      sub1 = sub1 ? `${neeLbl} · ${sub1}` : neeLbl;
    }

    ctx.fillStyle = T.textSecondary;
    ctx.font = '500 11px Inter, system-ui, -apple-system, sans-serif';
    if (sub1) {
      ctx.fillText(truncateText(ctx, sub1, maxTextW), tx, y + 31);
    }

    // Line 3: Birth/Death Place (shortened to city)
    const placeRaw = p.birth_place || p.death_place || p.occupation || '';
    const placeShort = placeRaw.split(',')[0].trim();
    const badgesW = (p.media_count > 1 ? 26 : 0) + (p.evidence_count > 0 ? 26 : 0) + (p.remarks_count > 0 ? 26 : 0);
    if (placeShort) {
      ctx.fillStyle = T.textMuted;
      ctx.font = '450 10.5px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(truncateText(ctx, placeShort, Math.max(40, maxTextW - badgesW)), tx, y + 51);
    }

    // Bottom-right subtle count pills (remarks, evidence, photos)
    let bx = x + CARD_W - 8;
    const by = y + CARD_H - 18;
    ctx.font = '600 9.5px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (p.remarks_count > 0) {
      const lbl = `✦${p.remarks_count}`;
      const w = Math.max(22, ctx.measureText(lbl).width + 8);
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
      const w = Math.max(22, ctx.measureText(lbl).width + 8);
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
      const w = Math.max(22, ctx.measureText(lbl).width + 8);
      bx -= w;
      roundRectPath(ctx, bx, by, w, 14, 4);
      ctx.fillStyle = T.badgeBg;
      ctx.fill();
      ctx.fillStyle = T.badgeText;
      ctx.fillText(lbl, bx + w / 2, by + 7.5);
    }

    // Pedigree-collapse duplicate indicator
    if (n.isDuplicate) {
      roundRectPath(ctx, x + CARD_W - 22, y + 6, 16, 14, 4);
      ctx.fillStyle = T.edgeHighlightAnc;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('↺', x + CARD_W - 14, y + 13.5);
    }

    // Geni-style expand/navigate branch badges (▲ / ▼) when relatives are hidden
    const showPlus = this._shouldShowPlus(n);
    if (n.hiddenUp > 0) {
      const isHov = this.hoveredBadge?.node?.key === n.key && this.hoveredBadge?.dir === 'up';
      this._drawExpandPill(ctx, n.x, y - 11, `▲ ${n.hiddenUp}`, isHov, T);
    }
    if (n.hiddenDown > 0) {
      const isHov = this.hoveredBadge?.node?.key === n.key && this.hoveredBadge?.dir === 'down';
      this._drawExpandPill(ctx, this._getDownBadgeX(n), y + CARD_H + 11, `▼ ${n.hiddenDown}`, isHov, T);
    }

    // Geni-style '+' quick-add relative button
    if (showPlus) {
      const pp = this._getPlusPos(n);
      const isPlusHov = this.hoveredPlus?.key === n.key;
      this._drawPlusButton(ctx, pp.x, pp.y, isPlusHov, isQuickAdd, T);
    }

    ctx.restore();
  }

  _drawPlusButton(ctx, cx, cy, isHover, isActive, T) {
    ctx.save();
    const r = 10.5;
    ctx.shadowColor = T.cardShadow;
    ctx.shadowBlur = isHover || isActive ? 10 : 5;
    ctx.shadowOffsetY = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = (isHover || isActive) ? T.expandHoverBg : T.expandBg;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = (isHover || isActive) ? T.expandHoverBg : T.cardBorderFocus;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Crisp '+' or '×' vector icon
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
    ctx.restore();
  }

  _drawExpandPill(ctx, cx, cy, label, isHover, T) {
    ctx.save();
    ctx.font = '600 9.5px Inter, system-ui, -apple-system, sans-serif';
    const w = Math.max(32, ctx.measureText(label).width + 12);
    const h = 18;
    roundRectPath(ctx, cx - w / 2, cy - h / 2, w, h, 9);
    ctx.fillStyle = isHover ? T.expandHoverBg : T.expandBg;
    ctx.fill();
    ctx.strokeStyle = isHover ? T.expandHoverBg : T.expandBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = isHover ? T.expandHoverText : T.textSecondary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + 0.5);
    ctx.restore();
  }

  _renderMinimap() {
    const ctx = this.mctx;
    const T = THEMES[this.themeName];
    const mw = this.minimap.width / this.dpr;
    const mh = this.minimap.height / this.dpr;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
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

    // Draw nodes as crisp dots/rectangles
    const dotW = Math.max(2, CARD_W * scale);
    const dotH = Math.max(1.8, CARD_H * scale);
    for (const n of this.layout.nodes) {
      const p = this.graph?.personById.get(n.personId);
      const mx = toMiniX(n.x) - dotW / 2;
      const my = toMiniY(n.y) - dotH / 2;
      if (n.personId === this.selectedId) ctx.fillStyle = T.cardBorderSelected;
      else if (n.personId === this.focusId) ctx.fillStyle = T.cardBorderFocus;
      else if (p?.sex === 'M') ctx.fillStyle = T.male;
      else if (p?.sex === 'F') ctx.fillStyle = T.female;
      else ctx.fillStyle = T.other;
      ctx.fillRect(mx, my, dotW, dotH);
    }

    // Draw viewport rectangle
    const halfW = (this.width / 2) / this.cam.scale;
    const halfH = (this.height / 2) / this.cam.scale;
    const vx = toMiniX(this.cam.x - halfW);
    const vy = toMiniY(this.cam.y - halfH);
    const vw = (halfW * 2) * scale;
    const vh = (halfH * 2) * scale;

    ctx.save();
    roundRectPath(ctx, 2, 2, mw - 4, mh - 4, 8);
    ctx.clip();
    ctx.fillStyle = T.minimapViewport;
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeStyle = T.minimapViewportStroke;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(vx, vy, vw, vh);
    ctx.restore();

    ctx.restore();
  }
}
