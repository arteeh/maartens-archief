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
        { even: '#e1ebf4', odd: '#ebf2f8', stroke: '#c1d3e3', accent: '#4a7ba7' }, // Paternal-Paternal (slate-blue)
        { even: '#dfefeb', odd: '#eaf5f2', stroke: '#bbd6cf', accent: '#2f6f6d' }, // Paternal-Maternal (sage-teal)
        { even: '#f5ebd6', odd: '#faf3e4', stroke: '#deceb0', accent: '#b87a28' }, // Maternal-Paternal (warm-ochre)
        { even: '#f5e4e8', odd: '#faeef1', stroke: '#dec0c8', accent: '#b96578' }, // Maternal-Maternal (soft-rose)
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
    sectionPills: {
      paternal: { bg: '#1b2a3a', border: '#2e4964', text: '#87b8e6' },
      maternal: { bg: '#332028', border: '#543543', text: '#e396a8' },
      desc:     { bg: '#182e2d', border: '#2b5250', text: '#68ccc3' },
      anc:      { bg: '#312718', border: '#544328', text: '#e8b05c' },
      neutral:  { bg: '#232833', border: '#384050', text: '#b4bfd0' },
    },
    fan: {
      centerBg: '#1d222a',
      centerRing: '#43a89f',
      emptyFill: 'rgba(38, 44, 56, 0.36)',
      emptyStroke: 'rgba(74, 85, 104, 0.42)',
      emptyText: 'rgba(130, 142, 160, 0.38)',
      hoverFill: '#293240',
      hoverStroke: '#43a89f',
      selectedFill: '#3a2d1b',
      selectedStroke: '#e59a45',
      divider: 'rgba(105, 118, 140, 0.36)',
      gen1: ['#1c2b3c', '#33212a'],
      gen1Stroke: ['#314c69', '#563747'],
      quadrants: [
        { even: '#1b2939', odd: '#213145', stroke: '#324964', accent: '#6ea8dc' }, // Paternal-Paternal (slate-blue)
        { even: '#172c2b', odd: '#1d3635', stroke: '#2c5250', accent: '#4db8ae' }, // Paternal-Maternal (sage-teal)
        { even: '#2f2718', odd: '#392f1d', stroke: '#55462b', accent: '#e0a34d' }, // Maternal-Paternal (warm-ochre)
        { even: '#311e26', odd: '#3c252f', stroke: '#5a3847', accent: '#de8298' }, // Maternal-Maternal (soft-rose)
      ],
    },
    connect: {
      focusPalette: ['#43a89f', '#64a2e8', '#b886d8', '#e58e69', '#7ec178', '#8ea6be'],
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

class ImageCache {
  constructor(onLoad) {
    this.cache = new Map();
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

function compactLifespan(p) {
  const b = p.birth_year ? String(p.birth_year) : '';
  const d = p.death_year ? String(p.death_year) : '';
  if (b && d) return `${b}–${d}`;
  if (b) return `*${b}`;
  if (d) return `†${d}`;
  return '';
}

function truncateText(ctx, text, maxWidth) {
  if (!text) return '';
  if (maxWidth <= 8) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.measureText(text.slice(0, mid) + '…').width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? text.slice(0, lo) + '…' : '…';
}

function wrapTwoLines(ctx, text, maxWidth) {
  if (!text) return [];
  if (ctx.measureText(text).width <= maxWidth) return [text];
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [truncateText(ctx, text, maxWidth)];
  let line1 = words[0];
  let idx = 1;
  while (idx < words.length && ctx.measureText(line1 + ' ' + words[idx]).width <= maxWidth) {
    line1 += ' ' + words[idx];
    idx++;
  }
  if (idx >= words.length) return [truncateText(ctx, line1, maxWidth)];
  const rest = words.slice(idx).join(' ');
  return [truncateText(ctx, line1, maxWidth), truncateText(ctx, rest, maxWidth)];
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
    this.hoveredNode = null;
    this.hoveredBadge = null;
    this.hoveredPlus = null;
    this._buildSpatialIndex();
    this.requestRender();
  }

  setSelection(selectedId, lineage) {
    this.selectedId = selectedId;
    if (lineage) this.lineage = lineage;
    this.requestRender();
  }

  setConnectLayer(layer) {
    this.connectLayer = (layer === 'shortest' || layer === 'blood') ? layer : 'both';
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
    return { top, bottom, left, right, genTop };
  }

  _shouldShowPlus(n) {
    if (!this.allowEdit) return false;
    if (this.layout?.kind === 'fan') return false;
    if (this.cam.scale < 0.40) return false;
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
    if (n.hiddenDown > 0 && (!n.descDir || n.descDir === 'down')) {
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
    this.requestRender();
  }

  _buildSpatialIndex() {
    this.spatialGrid.clear();
    if (this.layout?.kind === 'fan') return; // Polar O(1) hit-testing!
    const cs = this.cellSize;
    for (const n of this.layout.nodes) {
      const x0 = Math.floor((n.x - CARD_W / 2 - 44) / cs);
      const x1 = Math.floor((n.x + CARD_W / 2 + 44) / cs);
      const y0 = Math.floor((n.y - CARD_H / 2 - 26) / cs);
      const y1 = Math.floor((n.y + CARD_H / 2 + 32) / cs);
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
    const { x: wx, y: wy } = this.screenToWorld(sx, sy);

    if (this.layout?.kind === 'fan') {
      return this._hitTestFan(wx, wy);
    }

    const gx = Math.floor(wx / this.cellSize);
    const gy = Math.floor(wy / this.cellSize);
    const candidates = this.spatialGrid.get(`${gx},${gy}`);
    if (!candidates) return { node: null, badge: null, plus: null };

    // Check '+' quick-add buttons first when zoomed in enough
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
    if (this.layout?.kind === 'fan' && personId === this.focusId && targetScale === null) {
      this.fitBounds(duration);
      return true;
    }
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

  _getFitTopInset(insets) {
    const hasTopColPills = Boolean(
      this.showGenGuides && this.layout?.genCols?.length && this.width >= 640
    );
    // Floating Gen -N column pills extend to insets.genTop + 16; keep clear breathing room below them
    return hasTopColPills ? Math.max(insets.top, insets.genTop + 28) : insets.top;
  }

  computeFitScale(padding = null) {
    const b = this.layout.bounds;
    const bw = Math.max(260, b.maxX - b.minX);
    const bh = Math.max(160, b.maxY - b.minY);
    const insets = this.getViewportInsets();
    const topInset = this._getFitTopInset(insets);
    const padX = padding ?? (this.width < 640 ? 20 : 56);
    const padY = padding ?? (this.width < 640 ? 20 : 40);
    const availW = Math.max(180, this.width - insets.left - insets.right - padX * 2);
    const availH = Math.max(160, this.height - topInset - insets.bottom - padY * 2);
    return Math.max(0.06, Math.min(1.15, Math.min(availW / bw, availH / bh)));
  }

  fitBounds(duration = 380, padding = null) {
    const b = this.layout.bounds;
    const insets = this.getViewportInsets();
    const topInset = this._getFitTopInset(insets);
    const scale = this.computeFitScale(padding);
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
        const tVal = Math.min(1, (now - this.anim.startTime) / this.anim.duration);
        const ease = 1 - Math.pow(1 - tVal, 3);
        this.cam.x = this.anim.from.x + (this.anim.to.x - this.anim.from.x) * ease;
        this.cam.y = this.anim.from.y + (this.anim.to.y - this.anim.from.y) * ease;
        this.cam.scale = this.anim.from.scale + (this.anim.to.scale - this.anim.from.scale) * ease;
        this.dirty = true;
        this.callbacks.onZoomChange?.(this.cam.scale);
        if (tVal >= 1) this.anim = null;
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

  _drawPortraitCircle(ctx, p, cx, cy, r, T, borderColor = null, borderW = 1.2) {
    const accent = p.sex === 'M' ? T.male : (p.sex === 'F' ? T.female : T.other);
    const soft = p.sex === 'M' ? T.maleSoft : (p.sex === 'F' ? T.femaleSoft : T.otherSoft);
    const size = r * 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = soft;
    ctx.fill();

    const img = p.thumb_url ? this.imageCache.get(p.thumb_url) : null;
    if (img) {
      ctx.clip();
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const scale = Math.max(size / iw, size / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    } else {
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.max(10, Math.round(r * 0.64))}px Inter, system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initialsOf(p), cx, cy + 0.5);
    }
    ctx.restore();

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

  _render() {
    const ctx = this.ctx;
    const T = THEMES[this.themeName];
    const { width, height, dpr, cam } = this;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Background fill
    ctx.fillStyle = T.bg;
    ctx.fillRect(0, 0, width, height);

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

    if (this.layout?.kind === 'fan') {
      this._renderFan(ctx, T);
      ctx.restore();
      this.callbacks.onRender?.();
      return;
    }

    // Visible world rectangle (with margin for frustum culling)
    const halfW = (width / 2) / cam.scale;
    const halfH = (height / 2) / cam.scale;
    const viewLeft = cam.x - halfW - CARD_W;
    const viewRight = cam.x + halfW + CARD_W;
    const viewTop = cam.y - halfH - CARD_H * 2;
    const viewBottom = cam.y + halfH + CARD_H * 2;

    // 3a. Subtle horizontal generation guide lines (vertical modes)
    if (this.showGenGuides && this.layout.genRows?.length) {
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

    // 3b. Subtle vertical generation guide columns (compass & horizontal modes)
    if (this.showGenGuides && this.layout.genCols?.length) {
      ctx.strokeStyle = T.genLine;
      ctx.lineWidth = 1 / cam.scale;
      for (const col of this.layout.genCols) {
        if (col.x < viewLeft || col.x > viewRight) continue;
        ctx.beginPath();
        ctx.moveTo(col.x, viewTop);
        ctx.lineTo(col.x, viewBottom);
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

    const isMergedMode = this.layout.mode === 'merged' && !!this.layout.connectionOverlay;

    // 4. Child / Parent-to-Child Connectors (vertical, horizontal rounded, and compass bridge)
    const lineWidth = Math.max(1.3, Math.min(2.2, 1.6 / Math.sqrt(Math.max(0.25, cam.scale))));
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
        this._drawHorizChildEdge(ctx, e, T, lineWidth, hasLineageHighlight, activeId, ancSet, descSet);
        continue;
      }

      // Vertical bus edge
      if (e.spanMax < viewLeft || e.spanMin > viewRight || e.bottomY < viewTop || e.topY > viewBottom) {
        continue;
      }

      const parentInAnc = e.parentIds.some(pid => ancSet.has(pid));
      const parentIsActiveOrDesc = e.parentIds.some(pid => pid === activeId || descSet.has(pid));
      const anyChildAnc = e.children.some(c => c.childId === activeId || ancSet.has(c.childId));
      const anyChildDesc = e.children.some(c => descSet.has(c.childId));

      let stroke = isMergedMode ? T.edgeDim : T.edge;
      let widthMul = 1;
      if (hasLineageHighlight && !isMergedMode) {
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

    // 5. Marriage / Partnership Bars (horizontal or vertical)
    for (const m of this.layout.marriageEdges) {
      if (m.vertical) {
        const minY = Math.min(m.y1, m.y2) - 10;
        const maxY = Math.max(m.y1, m.y2) + 10;
        if (m.x + 30 < viewLeft || m.x - 30 > viewRight || maxY < viewTop || minY > viewBottom) continue;

        const isHi = hasLineageHighlight && (isHighlightedPerson(m.p1Id) || isHighlightedPerson(m.p2Id));
        ctx.save();
        ctx.strokeStyle = isHi
          ? ((ancSet.has(m.p1Id) || ancSet.has(m.p2Id)) ? T.edgeHighlightAnc : T.edgeHighlightDesc)
          : (hasLineageHighlight ? T.edgeDim : T.edgeMarriage);
        ctx.lineWidth = isHi ? 2.6 : 2.0;
        if (m.relationType === 'divorced') ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(m.x, m.y1);
        ctx.lineTo(m.x, m.y2);
        ctx.stroke();
        ctx.restore();

        if (cam.scale >= 0.52 && (m.marriageYear || m.relationType === 'divorced')) {
          this._drawMarriageYearPill(ctx, m.x, (m.y1 + m.y2) / 2, m, T);
        }
        continue;
      }

      const minX = Math.min(m.x1, m.x2), maxX = Math.max(m.x1, m.x2);
      const minY = m.crossGen ? Math.min(m.y1, m.y2) : (m.arched ? Math.min(m.y1, m.archY) : m.y - 20);
      const maxY = m.crossGen ? Math.max(m.y1, m.y2) : (m.arched ? Math.max(m.y1, m.archY) + 10 : m.y + 20);
      if (maxX < viewLeft || minX > viewRight || maxY < viewTop || minY > viewBottom) continue;

      const isHi = !isMergedMode && hasLineageHighlight && (isHighlightedPerson(m.p1Id) || isHighlightedPerson(m.p2Id));
      ctx.save();
      ctx.strokeStyle = isHi
        ? ((ancSet.has(m.p1Id) || ancSet.has(m.p2Id)) ? T.edgeHighlightAnc : T.edgeHighlightDesc)
        : ((hasLineageHighlight || isMergedMode) ? T.edgeDim : T.edgeMarriage);
      ctx.lineWidth = (isHi ? 2.6 : 2.0);
      if (m.relationType === 'divorced') {
        ctx.setLineDash([5, 4]);
      }

      ctx.beginPath();
      if (m.arched) {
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
      ctx.restore();

      if (!m.crossGen && !m.isLong && !m.arched && cam.scale >= 0.58 && (m.marriageYear || m.relationType === 'divorced')) {
        this._drawMarriageYearPill(ctx, (m.x1 + m.x2) / 2, m.y - 12, m, T);
      }
    }

    // 5a. Merged-Mode Connection Path Overlays (Blood Ancestor Path + Shortest Path)
    if (isMergedMode) {
      this._drawConnectionOverlay(ctx, this.layout.connectionOverlay, T, lineWidth);
    }

    // 5b. Subtle directional section labels (world space, e.g. ← Paternal, Maternal →, ↑ Siblings, ↓ Descendants)
    if (this.layout.sectionLabels?.length && cam.scale >= 0.22) {
      ctx.save();
      ctx.font = '600 11.5px Inter, system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const lbl of this.layout.sectionLabels) {
        if (lbl.x + 120 < viewLeft || lbl.x - 120 > viewRight || lbl.y + 30 < viewTop || lbl.y - 30 > viewBottom) continue;
        const text = `${lbl.prefix || ''}${t(lbl.i18nKey)}${lbl.suffix || ''}`;
        const palette = T.sectionPills[lbl.tone] || T.sectionPills.neutral;
        const tw = ctx.measureText(text).width;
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
      ctx.restore();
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

    // 7a. Screen-space subtle horizontal generation labels along left edge (vertical modes)
    if (this.showGenGuides && this.layout.genRows?.length && cam.scale >= 0.25 && width >= 640) {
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

    // 7b. Screen-space subtle vertical generation column pills along top edge (compass & horizontal modes)
    if (this.showGenGuides && this.layout.genCols?.length && cam.scale >= 0.25 && width >= 640) {
      const insets = this.getViewportInsets();
      const pillY = insets.genTop + 6;
      const minX = insets.left + 10;
      const maxX = width - insets.right - 10;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = '600 10.5px Inter, system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let lastRight = -Infinity;
      for (const col of this.layout.genCols) {
        const sx = (col.x - cam.x) * cam.scale + width / 2;
        const label = col.gen === 0 ? t('canvas.gen_zero') : (col.gen < 0 ? t('canvas.gen_neg', { n: col.gen }) : t('canvas.gen_pos', { n: col.gen }));
        const tw = ctx.measureText(label).width;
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

  _drawHorizChildEdge(ctx, e, T, lineWidth, hasLineageHighlight, activeId, ancSet, descSet) {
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

    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth * widthMul;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);

    const busX = e.busX ?? ((e.gutterMinX + e.gutterMaxX) / 2);

    if (e.children.length === 1) {
      const c = e.children[0];
      if (c.relationship && c.relationship !== 'biological') ctx.setLineDash([6, 4]);
      ctx.beginPath();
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
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Multiple children: trunk to busX, vertical bus across [spanMinY, spanMaxY], smooth arms to each child
    ctx.beginPath();
    ctx.moveTo(e.trunkX, e.trunkY);
    ctx.lineTo(busX, e.trunkY);

    if (e.spanMaxY > e.spanMinY) {
      ctx.moveTo(busX, e.spanMinY);
      ctx.lineTo(busX, e.spanMaxY);
    }

    const nonBio = [];
    for (const c of e.children) {
      if (c.relationship && c.relationship !== 'biological') {
        nonBio.push(c);
      } else {
        ctx.moveTo(busX, c.y);
        ctx.lineTo(c.x, c.y);
      }
    }
    ctx.stroke();

    if (nonBio.length) {
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      for (const c of nonBio) {
        ctx.moveTo(busX, c.y);
        ctx.lineTo(c.x, c.y);
      }
      ctx.stroke();
    }
    ctx.restore();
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

    // 1. Parents horizontal bridge (Father West <-> Mother East at y = bridgeY)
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

    // 2. Drop DOWN from (focusX, bridgeY) into Focus card top edge
    const focusDropHi = hasLineageHighlight && (parentInAnc && focusIsAncOrSel);
    ctx.strokeStyle = focusDropHi ? T.edgeHighlightAnc : (hasLineageHighlight ? T.edgeDim : T.edge);
    ctx.lineWidth = lineWidth * (focusDropHi ? 1.65 : 1.05);
    ctx.setLineDash(e.focusRelationship && e.focusRelationship !== 'biological' ? [6, 4] : []);
    ctx.beginPath();
    ctx.moveTo(e.focusX, e.bridgeY);
    ctx.lineTo(e.focusX, e.focusTopY);
    ctx.stroke();

    // 3. Stem UP from (focusX, bridgeY) to sibling bus and up into each sibling's bottom edge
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

    // 4. Optional marriage year / divorced pill centered on the parents bridge
    if (e.westEdgeX !== null && e.eastEdgeX !== null && this.cam.scale >= 0.48 && (e.marriageYear || e.relationType === 'divorced')) {
      this._drawMarriageYearPill(ctx, e.focusX, e.bridgeY, e, T);
    }

    ctx.restore();
  }

  // =========================================================================
  // FAN CHART SUNBURST RENDERER (240° CONCENTRIC ANCESTOR CHART)
  // =========================================================================
  _renderFan(ctx, T) {
    const fan = this.layout?.fan;
    if (!fan || !this.graph) return;
    const FT = T.fan;
    const scale = this.cam.scale;
    const activeId = this.selectedId;
    const hasLineageHighlight = !!activeId;
    const ancSet = this.lineage.ancestors;
    const descSet = this.lineage.descendants;

    // 1. Draw subtle outer halo behind the fan arch
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, fan.maxR + 4, fan.startAngle, fan.endAngle);
    ctx.arc(0, 0, fan.centerRadius + 2, fan.endAngle, fan.startAngle, true);
    ctx.closePath();
    ctx.shadowColor = T.cardShadow;
    ctx.shadowBlur = 20;
    ctx.fillStyle = this.themeName === 'dark' ? 'rgba(20, 23, 28, 0.4)' : 'rgba(255, 253, 249, 0.45)';
    ctx.fill();
    ctx.restore();

    // 2. Draw all ring wedges (outer-to-inner or inner-to-outer; inner-to-outer looks crisp!)
    const highlightedOverlays = [];
    for (const ring of fan.rings) {
      const g = ring.gen;
      const isOdd = g % 2 === 1;

      for (const w of ring.wedges) {
        const p = w.personId ? this.graph.personById.get(w.personId) : null;
        const isSelected = p && p.id === activeId;
        const isHovered = this.hoveredNode && (this.hoveredNode.key === w.key || (p && this.hoveredNode.personId === p.id));
        const isInLineage = p && (isSelected || ancSet.has(p.id) || descSet.has(p.id));
        const isDimmed = hasLineageHighlight && p && !isInLineage && !isHovered;

        ctx.save();
        if (isDimmed) ctx.globalAlpha = 0.36;

        ctx.beginPath();
        ctx.arc(0, 0, w.rOut, w.a0, w.a1);
        ctx.arc(0, 0, w.rIn, w.a1, w.a0, true);
        ctx.closePath();

        if (!p) {
          ctx.fillStyle = FT.emptyFill;
          ctx.fill();
          ctx.strokeStyle = FT.emptyStroke;
          ctx.lineWidth = Math.max(0.75, 0.9 / Math.sqrt(Math.max(0.3, scale)));
          ctx.stroke();
          ctx.restore();
          continue;
        }

        const qStyle = FT.quadrants[w.quadrant] || FT.quadrants[0];
        let fill;
        let stroke;
        if (isSelected) {
          fill = FT.selectedFill;
          stroke = FT.selectedStroke;
        } else if (isHovered) {
          fill = FT.hoverFill;
          stroke = FT.hoverStroke;
        } else if (g === 1) {
          fill = FT.gen1[w.slot] || qStyle.even;
          stroke = FT.gen1Stroke[w.slot] || qStyle.stroke;
        } else {
          fill = isOdd ? qStyle.odd : qStyle.even;
          stroke = qStyle.stroke;
        }

        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = isSelected ? 2.4 : (isHovered ? 2.0 : 1.0);
        ctx.stroke();

        // Subtle outer accent rim on outermost ring or gen 2 quadrant boundaries
        if (g === 2) {
          ctx.beginPath();
          ctx.arc(0, 0, w.rIn + 2.5, w.a0 + 0.006, w.a1 - 0.006);
          ctx.strokeStyle = qStyle.accent;
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        if (isSelected || isHovered) {
          highlightedOverlays.push({ w, isSelected, isHovered });
        }

        // Draw wedge contents (portrait + crisp tangential/radial typography)
        this._drawFanWedgeContent(ctx, w, p, T, scale);
        ctx.restore();
      }
    }

    // 2b. Re-stroke hovered / selected wedges cleanly on top so their border is never obscured by neighbors
    for (const ov of highlightedOverlays) {
      const { w, isSelected } = ov;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, w.rOut, w.a0, w.a1);
      ctx.arc(0, 0, w.rIn, w.a1, w.a0, true);
      ctx.closePath();
      ctx.strokeStyle = isSelected ? FT.selectedStroke : FT.hoverStroke;
      ctx.lineWidth = isSelected ? 2.8 : 2.2;
      ctx.stroke();
      ctx.restore();
    }

    // 3. Draw subtle rim generation labels (Gen 1 .. Gen N) & Paternal/Maternal archival captions
    if (scale >= 0.24) {
      ctx.save();
      const labelAngleR = fan.endAngle + 0.032;
      const labelAngleL = fan.startAngle - 0.032;
      ctx.font = '600 10px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillStyle = T.genText;
      ctx.textBaseline = 'middle';

      for (const ring of fan.rings) {
        const lbl = t('canvas.fan_gen', { n: ring.gen });
        // Right rim
        ctx.save();
        ctx.translate(Math.cos(labelAngleR) * ring.midR, Math.sin(labelAngleR) * ring.midR);
        ctx.rotate(labelAngleR);
        ctx.textAlign = 'center';
        ctx.fillText(lbl, 0, 12);
        ctx.restore();
      }

      // Subtle side indicators tucked cleanly under bottom-left and bottom-right wings
      const sideR = Math.min(fan.maxR * 0.62, 340);
      const patAngle = fan.startAngle - 0.22;
      const matAngle = fan.endAngle + 0.22;
      const patPill = T.sectionPills.paternal;
      const matPill = T.sectionPills.maternal;

      const drawCaption = (text, angle, palette) => {
        const cx = Math.cos(angle) * sideR;
        const cy = Math.sin(angle) * sideR;
        ctx.font = '600 11.5px Inter, system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(text).width;
        const pw = tw + 18;
        roundRectPath(ctx, cx - pw / 2, cy - 11, pw, 22, 11);
        ctx.fillStyle = palette.bg;
        ctx.fill();
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = palette.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, cx, cy + 0.5);
      };

      drawCaption(`← ${t('canvas.paternal')}`, patAngle, patPill);
      drawCaption(`${t('canvas.maternal')} →`, matAngle, matPill);
      ctx.restore();
    }

    // 4. Center Focus Medallion (Gen 0)
    const fp = this.graph.personById.get(fan.centerNode.personId);
    if (fp) {
      const isSelected = fp.id === activeId;
      const isHovered = this.hoveredNode?.isFanCenter;
      const R = fan.centerRadius;

      ctx.save();
      ctx.shadowColor = T.cardShadow;
      ctx.shadowBlur = isSelected || isHovered ? 20 : 12;
      ctx.shadowOffsetY = 3;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? FT.selectedFill : FT.centerBg;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.strokeStyle = isSelected ? FT.selectedStroke : (isHovered ? FT.hoverStroke : FT.centerRing);
      ctx.lineWidth = isSelected ? 3.2 : 2.6;
      ctx.stroke();

      // Inner delicate ring
      ctx.beginPath();
      ctx.arc(0, 0, R - 4.5, 0, Math.PI * 2);
      ctx.strokeStyle = T.cardBorder;
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Upright Focus Portrait Circle
      const pR = 31;
      const pY = -17;
      this._drawPortraitCircle(ctx, fp, 0, pY, pR, T, isSelected ? FT.selectedStroke : FT.centerRing, 1.8);

      // Focus Name & Lifespan centered neatly inside lower medallion
      ctx.fillStyle = T.textPrimary;
      ctx.font = '700 12.5px Inter, system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const nameLines = wrapTwoLines(ctx, fp.display_name, R * 1.52);
      if (nameLines.length === 1) {
        ctx.fillText(nameLines[0], 0, 29);
        const life = compactLifespan(fp) || lifespanText(fp);
        if (life) {
          ctx.fillStyle = T.textSecondary;
          ctx.font = '500 10.5px Inter, system-ui, -apple-system, sans-serif';
          ctx.fillText(truncateText(ctx, life, R * 1.3), 0, 46);
        }
      } else {
        ctx.font = '700 11.5px Inter, system-ui, -apple-system, sans-serif';
        ctx.fillText(nameLines[0], 0, 25);
        ctx.fillText(nameLines[1], 0, 38);
        const life = compactLifespan(fp) || lifespanText(fp);
        if (life) {
          ctx.fillStyle = T.textSecondary;
          ctx.font = '500 9.8px Inter, system-ui, -apple-system, sans-serif';
          ctx.fillText(truncateText(ctx, life, R * 1.2), 0, 53);
        }
      }
      ctx.restore();
    }
  }

  _drawFanWedgeContent(ctx, w, p, T, scale) {
    const g = w.ring;
    if (w.textMode === 'tangential') {
      // Gen 1-3: upright portraits in Gen 1 & 2, right-side-up tangential text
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

      // Normalize tangential rotation so text is NEVER upside down (-π/2 < rot <= π/2)
      let rot = w.midA + Math.PI / 2;
      while (rot > Math.PI) rot -= Math.PI * 2;
      while (rot < -Math.PI) rot += Math.PI * 2;
      let flipped = false;
      if (rot > Math.PI / 2) { rot -= Math.PI; flipped = true; }
      else if (rot < -Math.PI / 2) { rot += Math.PI; flipped = true; }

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
      const life = compactLifespan(p) || lifespanText(p);

      ctx.font = `650 ${nameSize}px Inter, system-ui, -apple-system, sans-serif`;
      const lines = g <= 2 ? wrapTwoLines(ctx, p.display_name, maxW) : wrapTwoLines(ctx, p.display_name, maxW);

      if (lines.length === 1) {
        ctx.fillStyle = T.textPrimary;
        ctx.fillText(lines[0], 0, life ? -6 : 0);
        if (life) {
          ctx.fillStyle = T.textSecondary;
          ctx.font = `500 ${lifeSize}px Inter, system-ui, -apple-system, sans-serif`;
          ctx.fillText(truncateText(ctx, life, maxW), 0, 9);
        }
      } else {
        ctx.fillStyle = T.textPrimary;
        const lh = nameSize + 1.5;
        const topOff = life ? -lh * 0.72 : -lh * 0.45;
        ctx.fillText(lines[0], 0, topOff);
        ctx.fillText(lines[1], 0, topOff + lh);
        if (life) {
          ctx.fillStyle = T.textSecondary;
          ctx.font = `500 ${lifeSize}px Inter, system-ui, -apple-system, sans-serif`;
          ctx.fillText(truncateText(ctx, life, maxW), 0, topOff + lh * 2 + 1);
        }
      }
      ctx.restore();
      return;
    }

    // Gen 4-7: crisp RADIAL typography (always right-side-up on left and right halves!)
    if (g >= 6 && scale < 0.28) return;
    if (g >= 4 && scale < 0.20) return;

    const radialLen = (w.rOut - w.rIn) - 16;
    const isLeftHalf = w.midA <= -Math.PI / 2;

    ctx.save();
    ctx.rotate(isLeftHalf ? (w.midA + Math.PI) : w.midA);
    ctx.textAlign = isLeftHalf ? 'right' : 'left';
    ctx.textBaseline = 'middle';
    const anchorX = isLeftHalf ? -(w.rIn + 9) : (w.rIn + 9);

    const life = compactLifespan(p);
    if (g === 4 || g === 5) {
      const nameSize = g === 4 ? 11.2 : 10.4;
      const lifeSize = g === 4 ? 9.5 : 8.8;
      ctx.fillStyle = T.textPrimary;
      ctx.font = `600 ${nameSize}px Inter, system-ui, -apple-system, sans-serif`;
      ctx.fillText(truncateText(ctx, p.display_name, radialLen), anchorX, life ? -5.8 : 0);
      if (life) {
        ctx.fillStyle = T.textSecondary;
        ctx.font = `500 ${lifeSize}px Inter, system-ui, -apple-system, sans-serif`;
        ctx.fillText(truncateText(ctx, life, radialLen), anchorX, 6.2);
      }
    } else if (g === 6) {
      ctx.fillStyle = T.textPrimary;
      ctx.font = '600 9.6px Inter, system-ui, -apple-system, sans-serif';
      const showLife = life && scale >= 0.36;
      ctx.fillText(truncateText(ctx, p.display_name, radialLen), anchorX, showLife ? -4.8 : 0);
      if (showLife) {
        ctx.fillStyle = T.textSecondary;
        ctx.font = '500 8.2px Inter, system-ui, -apple-system, sans-serif';
        ctx.fillText(truncateText(ctx, life, radialLen), anchorX, 5.2);
      }
    } else {
      // Gen 7 (128 wedges): crisp single-line Name (+ birth year if room)
      const label = (life && scale >= 0.55) ? `${p.display_name} (${p.birth_year || p.death_year || ''})` : p.display_name;
      ctx.fillStyle = T.textPrimary;
      ctx.font = '600 8.8px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(truncateText(ctx, label, radialLen), anchorX, 0);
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
        const t = lens[i] > 0 ? target / lens[i] : 0;
        return [
          pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t,
          pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t,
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

    // 1. Direct Blood Ancestor path segments
    if (showBlood && ov.bloodSegments?.length) {
      for (const seg of ov.bloodSegments) {
        if (seg.isClosest) continue;
        ctx.save();
        ctx.strokeStyle = CT.bloodSecondary;
        ctx.lineWidth = baseLw * 0.72;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        traceRoundedPolyline(ctx, seg.pts, 10);
        ctx.stroke();
        ctx.restore();
      }
      for (const seg of ov.bloodSegments) {
        if (!seg.isClosest) continue;
        const isDual = seg.alsoShortest && showShortest;
        ctx.save();
        ctx.strokeStyle = CT.bloodGlow;
        ctx.lineWidth = isDual ? baseLw * 3.0 : baseLw * 2.5;
        ctx.beginPath();
        traceRoundedPolyline(ctx, seg.pts, 10);
        ctx.stroke();
        ctx.strokeStyle = CT.blood;
        ctx.lineWidth = isDual ? baseLw * 1.65 : baseLw * 1.05;
        ctx.beginPath();
        traceRoundedPolyline(ctx, seg.pts, 10);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Shortest Path segments (warm amber/gold; slim inner ribbon when dual-stroked on top of blood path!)
    if (showShortest && ov.shortestSegments?.length) {
      for (const seg of ov.shortestSegments) {
        const isDual = seg.alsoBlood && showBlood;
        ctx.save();
        if (!isDual) {
          ctx.strokeStyle = CT.shortestGlow;
          ctx.lineWidth = baseLw * 2.7;
          ctx.beginPath();
          traceRoundedPolyline(ctx, seg.pts, 10);
          ctx.stroke();
        }
        ctx.strokeStyle = CT.shortest;
        ctx.lineWidth = isDual ? Math.max(1.8, baseLw * 0.68) : (seg.isPrimaryPair ? baseLw * 1.15 : baseLw * 0.85);
        if (!seg.isPrimaryPair && !isDual) ctx.setLineDash([8, 4]);
        ctx.beginPath();
        traceRoundedPolyline(ctx, seg.pts, 10);
        ctx.stroke();
        ctx.restore();

        if (seg.isPrimaryPair && this.cam.scale >= 0.44) {
          const mid = this._polylineMidpoint(seg.pts);
          if (mid) {
            ctx.save();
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
              ctx.font = '700 9px Inter, system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('♥', mid[0], mid[1] + 0.5);
            }
            ctx.restore();
          }
        }
      }
    }

    ctx.restore();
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
    const isMergedMode = this.layout.mode === 'merged' && !!this.layout.connectionOverlay;
    const showShortest = this.connectLayer === 'both' || this.connectLayer === 'shortest';
    const showBlood = this.connectLayer === 'both' || this.connectLayer === 'blood';
    const hasFocusBadge = isMergedMode && typeof n.focusIndex === 'number' && n.focusIndex >= 0;
    const focusColor = hasFocusBadge ? T.connect.focusPalette[n.focusIndex % T.connect.focusPalette.length] : null;
    const isActiveShort = isMergedMode && showShortest && !!n.onShortestPath;
    const isActiveBlood = isMergedMode && showBlood && !!n.onBloodPath;
    const isActiveLca = isMergedMode && showBlood && !!n.isLca;
    const isKeyMergedNode = hasFocusBadge || isActiveShort || isActiveBlood || isActiveLca;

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

    const accent = p.sex === 'M' ? T.male : (p.sex === 'F' ? T.female : T.other);

    ctx.save();
    if (isDimmed) ctx.globalAlpha = dimAlpha;

    // LOD 0: Ultra-fast zoomed-out bird's-eye blocks
    if (lod === 0) {
      if (hasFocusBadge) ctx.fillStyle = focusColor;
      else if (isActiveLca) ctx.fillStyle = T.connect.lcaBorder;
      else if (isSelected) ctx.fillStyle = T.cardBorderSelected;
      else if (isFocus) ctx.fillStyle = T.cardBorderFocus;
      else ctx.fillStyle = accent;
      ctx.fillRect(x, y, CARD_W, CARD_H);
      ctx.restore();
      return;
    }

    // Subtle outer halo ring for Focused people and Shared Ancestor (LCA) cards in merged mode
    if (lod === 2 && (hasFocusBadge || isActiveLca)) {
      ctx.save();
      roundRectPath(ctx, x - 3.5, y - 3.5, CARD_W + 7, CARD_H + 7, 13);
      ctx.strokeStyle = hasFocusBadge ? focusColor : (n.isSharedAllLca ? T.connect.lcaSharedBorder : T.connect.lcaBorder);
      ctx.globalAlpha = (isDimmed ? dimAlpha : 1) * 0.28;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.restore();
    }

    // Card background & border
    if (lod === 2) {
      ctx.shadowColor = T.cardShadow;
      ctx.shadowBlur = isHovered || isSelected || hasFocusBadge || isActiveLca ? 16 : 8;
      ctx.shadowOffsetY = isHovered ? 4 : 2;
    }
    roundRectPath(ctx, x, y, CARD_W, CARD_H, 10);
    ctx.fillStyle = isSelected ? T.cardBgSelected : (isHovered ? T.cardBgHover : T.cardBg);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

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

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = borderW;
    ctx.stroke();

    // Left gender accent stripe
    ctx.save();
    roundRectPath(ctx, x, y, CARD_W, CARD_H, 10);
    ctx.clip();
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, 5, CARD_H);
    ctx.restore();

    // LOD 1: Compact mid-zoom card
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
      if (hasFocusBadge || isActiveLca) {
        this._drawMergedCardBadges(ctx, n, x, y, focusColor, isActiveLca, T, true);
      }
      ctx.restore();
      return;
    }

    // LOD 2: Full detailed archival card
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

    // Line 3: Birth/Death Place
    const placeRaw = p.birth_place || p.death_place || p.occupation || '';
    const placeShort = placeRaw.split(',')[0].trim();
    const badgesW = (p.media_count > 1 ? 26 : 0) + (p.evidence_count > 0 ? 26 : 0) + (p.remarks_count > 0 ? 26 : 0);
    if (placeShort) {
      ctx.fillStyle = T.textMuted;
      ctx.font = '450 10.5px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(truncateText(ctx, placeShort, Math.max(40, maxTextW - badgesW)), tx, y + 51);
    }

    // Bottom-right subtle count pills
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

    // Directional expand/navigate branch badges (▲ / ▼ / ◀ / ▶)
    const showPlus = this._shouldShowPlus(n);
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

    // Merged-mode Focus (#1, #2...) and Common Ancestor Crown badges
    if (hasFocusBadge || isActiveLca) {
      this._drawMergedCardBadges(ctx, n, x, y, focusColor, isActiveLca, T, false);
    }

    // Admin-only '+' quick-add relative button
    if (showPlus) {
      const pp = this._getPlusPos(n);
      const isPlusHov = this.hoveredPlus?.key === n.key;
      this._drawPlusButton(ctx, pp.x, pp.y, isPlusHov, isQuickAdd, T);
    }

    ctx.restore();
  }

  _drawMergedCardBadges(ctx, n, x, y, focusColor, isActiveLca, T, compact) {
    const CT = T.connect;
    ctx.save();
    ctx.globalAlpha = 1;
    if (focusColor) {
      const num = `#${n.focusIndex + 1}`;
      ctx.font = compact ? '700 11px Inter, system-ui, sans-serif' : '700 10px Inter, system-ui, sans-serif';
      const w = Math.max(24, ctx.measureText(num).width + 10);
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
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(num, bx + w / 2, by + h / 2 + 0.5);
    }
    if (isActiveLca) {
      const label = compact
        ? '♛'
        : `♛ ${n.isSharedAllLca ? t('connect.lca_all_short') : t('connect.lca_short')}`;
      ctx.font = compact ? '700 12px Inter, system-ui, sans-serif' : '700 9.5px Inter, system-ui, sans-serif';
      const w = Math.max(22, ctx.measureText(label).width + 12);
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
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + w / 2, by + h / 2 + 0.5);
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
