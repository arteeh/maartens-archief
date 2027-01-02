// High-Performance PixiJS v8 Tree Renderer (WebGPU -> WebGL2 -> Canvas2D)
// Demand-driven 0 Hz idle loop, GPU-resident paged texture atlases, batched static edges,
// layered circular portrait atlas, O(1) spatial-grid hit testing, and 100% API parity.
import {
  WebGPURenderer,
  WebGLRenderer,
  CanvasRenderer,
  isWebGPUSupported,
  isWebGLSupported,
  Container,
  Sprite,
  TilingSprite,
  Graphics,
  Texture,
  CanvasSource,
  Rectangle,
  Color,
  Ticker,
} from './vendor/pixi-v8.24.0.min.mjs';
import { t } from './i18n.js';
import { CARD_W, CARD_H } from './layout.js';
import {
  FONT_STACK,
  createOffscreenCanvas,
  roundRectPath,
  fillLeftAccentBar,
  initialsOf,
  lifespanText,
  compactLifespan,
  TextMetricsCache,
  GpuSpriteAtlas,
  GpuCardTileLRU,
  GpuShelfAtlas,
  GpuPortraitAtlas,
  SpritePool,
} from './pixi-atlas.js';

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
      emptyText: 'rgba(130, 142, 162, 0.40)',
      hoverFill: '#28313e',
      hoverStroke: '#43a89f',
      selectedFill: '#332818',
      selectedStroke: '#e59a45',
      divider: 'rgba(128, 142, 165, 0.32)',
      gen1: ['#1c2c3d', '#341f29'],
      gen1Stroke: ['#314c68', '#5b3646'],
      quadrants: [
        { even: '#1a2838', odd: '#1f3042', stroke: '#2f4965', accent: '#5d9bd1' },
        { even: '#192e2c', odd: '#1e3735', stroke: '#2d5551', accent: '#43a89f' },
        { even: '#2f2518', odd: '#382c1c', stroke: '#584429', accent: '#e59a45' },
        { even: '#311e27', odd: '#3a242e', stroke: '#5b3646', accent: '#d47c90' },
      ],
    },
    connect: {
      focusPalette: ['#43a89f', '#5d9bd1', '#b482d6', '#e0845c', '#74b86e', '#92a5b8'],
      shortest: '#f5a638',
      shortestGlow: 'rgba(245, 166, 56, 0.28)',
      blood: '#f46585',
      bloodGlow: 'rgba(244, 101, 133, 0.26)',
      bloodSecondary: 'rgba(244, 101, 133, 0.48)',
      lcaBg: '#362a16',
      lcaBorder: '#e5a43b',
      lcaText: '#f7cf7d',
      lcaSharedBorder: '#f46585',
      stepBg: '#f5a638',
      stepText: '#14171c',
    },
  },
};

// Empirically validated 2-LOD architecture (Full Card >= 0.16, Minimal Skeleton < 0.16; no middle LOD).
// Below 0.16, cards are <36x13 CSS px (sub-2px text) and 752-node views can show 490–575 cards at once;
// at >=0.16, max visible cards stay <=119 mobile / <=218 desktop so Full Cards + portraits hold 60 FPS
// with 0 LRU thrashing inside a 480-slot lazy mid atlas.
const LOD0_MAX_SCALE = 0.16;
const MID_ATLAS_CAP = 480;
const PLUS_BTN_MIN_SCALE = 0.40;
const EXPAND_PILL_MIN_SCALE = 0.45;
const COMPASS_YEAR_MIN_SCALE = 0.48;
const MARRIAGE_PILL_MIN_SCALE = 0.52;

const ALLOWED_RENDERERS = new Set(['webgpu', 'webgl', 'canvas']);
const _colorCache = new Map();
const _tmpColor = new Color();

function parseCssColor(css) {
  let c = _colorCache.get(css);
  if (c) return c;
  _tmpColor.setValue(css);
  c = { color: _tmpColor.toNumber(), alpha: _tmpColor.alpha };
  _colorCache.set(css, c);
  return c;
}

function strokeStyleOf(css, width, cap = 'round', join = 'round') {
  const c = parseCssColor(css);
  return { color: c.color, alpha: c.alpha, width, cap, join };
}

function fillStyleOf(css, alphaMul = 1) {
  const c = parseCssColor(css);
  return { color: c.color, alpha: c.alpha * alphaMul };
}

function spatialKey(gx, gy) {
  return `${gx},${gy}`;
}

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
  const startQ = Math.ceil(w.a0 / (Math.PI / 2));
  const endQ = Math.floor(w.a1 / (Math.PI / 2));
  for (let q = startQ; q <= endQ; q++) {
    const a = q * (Math.PI / 2);
    check(w.rIn, a);
    check(w.rOut, a);
  }
  w._minX = minX;
  w._maxX = maxX;
  w._minY = minY;
  w._maxY = maxY;
}

function traceGraphicsRoundedPolyline(g, pts, radius = 8) {
  if (!pts || pts.length < 2) return;
  g.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 2) {
    g.lineTo(pts[1][0], pts[1][1]);
    return;
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const dx1 = x0 - x1, dy1 = y0 - y1;
    const dx2 = x2 - x1, dy2 = y2 - y1;
    const len1 = Math.hypot(dx1, dy1);
    const len2 = Math.hypot(dx2, dy2);
    const r = Math.min(radius, len1 * 0.48, len2 * 0.48);
    if (r < 0.8 || len1 < 0.01 || len2 < 0.01) {
      g.lineTo(x1, y1);
      continue;
    }
    const sx = x1 + (dx1 / len1) * r;
    const sy = y1 + (dy1 / len1) * r;
    const ex = x1 + (dx2 / len2) * r;
    const ey = y1 + (dy2 / len2) * r;
    g.lineTo(sx, sy);
    g.quadraticCurveTo(x1, y1, ex, ey);
  }
  const last = pts[pts.length - 1];
  g.lineTo(last[0], last[1]);
}

function addDashedSegment(g, x0, y0, x1, y1, dash = 6, gap = 4) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return;
  const ux = dx / len;
  const uy = dy / len;
  const step = dash + gap;
  for (let d = 0; d < len; d += step) {
    const end = Math.min(len, d + dash);
    g.moveTo(x0 + ux * d, y0 + uy * d);
    g.lineTo(x0 + ux * end, y0 + uy * end);
  }
}

function addDashedPolyline(g, pts, dash = 6, gap = 4) {
  if (!pts || pts.length < 2) return;
  const step = dash + gap;
  let offset = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 0.5) continue;
    const ux = dx / segLen;
    const uy = dy / segLen;
    let pos = 0;
    while (pos < segLen) {
      const phase = offset % step;
      if (phase < dash) {
        const take = Math.min(segLen - pos, dash - phase);
        g.moveTo(x0 + ux * pos, y0 + uy * pos);
        g.lineTo(x0 + ux * (pos + take), y0 + uy * (pos + take));
        pos += take;
        offset += take;
      } else {
        const skip = Math.min(segLen - pos, step - phase);
        pos += skip;
        offset += skip;
      }
    }
  }
}

function addDashedCubicBezier(g, x0, y0, cx1, cy1, cx2, cy2, x1, y1, dash = 5, gap = 4) {
  const steps = 16;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const mu = 1 - u;
    const x = mu * mu * mu * x0 + 3 * mu * mu * u * cx1 + 3 * mu * u * u * cx2 + u * u * u * x1;
    const y = mu * mu * mu * y0 + 3 * mu * mu * u * cy1 + 3 * mu * u * u * cy2 + u * u * u * y1;
    pts.push([x, y]);
  }
  addDashedPolyline(g, pts, dash, gap);
}

function isHardwareWebGL() {
  if (!isWebGLSupported(true)) return false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: true })
      || c.getContext('webgl', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = String(
      (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '') || gl.getParameter(gl.RENDERER) || ''
    );
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    if (/swiftshader|llvmpipe|softpipe|software|microsoft basic render/i.test(rendererStr)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function isHardwareWebGPU() {
  if (!(await isWebGPUSupported())) return false;
  try {
    const adapter = await navigator.gpu?.requestAdapter?.({ powerPreference: 'high-performance' });
    if (!adapter || adapter.isFallbackAdapter) return false;
    return true;
  } catch {
    return false;
  }
}

function getRequestedRenderer() {
  try {
    const sp = new URLSearchParams(window.location.search);
    const val = (sp.get('renderer') || '').trim().toLowerCase();
    if (ALLOWED_RENDERERS.has(val)) return val;
  } catch { /* ignore */ }
  return null;
}

function stopPixiTickers() {
  try {
    Ticker.system.autoStart = false;
    Ticker.system.stop();
  } catch { /* ignore */ }
  try {
    Ticker.shared.autoStart = false;
    Ticker.shared.stop();
  } catch { /* ignore */ }
}

function disableEvents(obj) {
  obj.eventMode = 'none';
  obj.interactiveChildren = false;
  return obj;
}

export class TreeCanvas {
  constructor(canvasEl, minimapEl, callbacks = {}) {
    this.canvas = canvasEl;
    this.minimap = minimapEl;
    this.mctx = minimapEl ? minimapEl.getContext('2d') : null;
    this.callbacks = callbacks;

    this.themeName = 'light';
    this.graph = null;
    this.layout = { nodes: [], marriageEdges: [], childEdges: [], genRows: [], genCols: [], bounds: { minX: -400, maxX: 400, minY: -300, maxY: 300 } };
    this.focusId = null;
    this.selectedId = null;
    this.hoveredNode = null;
    this.hoveredBadge = null;
    this.hoveredPlus = null;
    this.quickAddNodeKey = null;
    this.allowEdit = false;
    this.lineage = { ancestors: new Set(), descendants: new Set(), immediate: new Set() };
    this.connectLayer = 'both';

    this.cam = { x: 0, y: 0, scale: 0.92 };
    this.anim = null;
    this.inertia = null;
    this.dpr = this._computeDpr('initializing');
    this.width = 1;
    this.height = 1;
    this._canvasRect = { left: 0, top: 0, width: 1, height: 1 };
    this._cachedInsets = null;
    this._lastZoomPct = -1;

    this.showMinimap = true;
    this.showGenGuides = true;

    this.spatialGrid = new Map();
    this.cellSize = 260;

    this.isDragging = false;
    this.dragMoved = false;
    this.dragPointerType = 'mouse';
    this.dragStart = { x: 0, y: 0, camX: 0, camY: 0 };
    this.pointers = new Map();
    this.pinchDist = 0;
    this.pinchMid = null;
    this.minimapDragging = false;
    this._touchVel = { vx: 0, vy: 0, lastX: 0, lastY: 0, lastTime: 0 };

    this._measureCanvas = createOffscreenCanvas(8, 8);
    this._measureCtx = this._measureCanvas.getContext('2d');
    this.textCache = new TextMetricsCache(4500);
    this._personStringsCache = new WeakMap();

    this.renderer = null;
    this.rendererType = 'initializing';
    this._useMipmaps = true;
    this._contextLost = false;
    this._destroyed = false;
    this._boundCanvasListeners = null;

    this.stage = null;
    this.gridSprite = null;
    this._gridSource = null;
    this._gridTexture = null;
    this._gridKey = '';
    this.worldContainer = null;
    this.genGuidesGraphics = null;
    this.staticEdgesGraphics = null;
    this.connectionOverlayGraphics = null;
    this.sectionPillsContainer = null;
    this.sectionPillsPool = null;
    this.fanContainer = null;
    this.fanStaticSprite = null;
    this.fanDetailSprite = null;
    this.fanHoverGraphics = null;
    this.cardEffectsContainer = null;
    this.cardEffectsPool = null;
    this.cardHaloGraphics = null;
    this.cardBodiesContainer = null;
    this.cardBodiesPool = null;
    this.portraitsContainer = null;
    this.portraitsPool = null;
    this.cardHoverGraphics = null;
    this.badgesContainer = null;
    this.badgesPool = null;
    this.screenOverlayContainer = null;
    this.genLabelsContainer = null;
    this.genLabelsPool = null;

    this.portraitAtlas = new GpuPortraitAtlas(() => {
      if (this.layout?.kind === 'fan') {
        this._fanCacheDirty = true;
        this._fanDetailKey = '';
      }
      this.requestRender();
    }, { useMipmaps: true, cellSize: 252, compactPages: false });

    this._uiSheet = null;
    this._uiSheetKey = '';
    this._cardAtlasMid = null;
    this._cardAtlasMidCfg = '';
    this._cardAtlasHigh = null;
    this._cardAtlasHighCfg = '';
    this._cardAtlasSuper = null;
    this._cardAtlasSuperCfg = '';
    this._cardAtlasUltra = null;
    this._cardAtlasUltraCfg = '';
    this._pillAtlas = null;
    this._pillAtlasCfg = '';
    this._pillAtlasHi = null;
    this._pillAtlasHiCfg = '';

    this._staticGraphDirty = true;
    this._staticGraphZoomBand = -1;
    this._staticGraphCullBox = null;
    this._fanCacheCanvas = null;
    this._fanCacheSource = null;
    this._fanCacheTexture = null;
    this._fanCacheKey = '';
    this._fanCacheMeta = null;
    this._fanCacheDirty = true; this._fanDetailKey = '';
    this._fanDetailCanvas = null;
    this._fanDetailSource = null;
    this._fanDetailTexture = null;
    this._fanDetailKey = '';
    this._fanDetailMeta = null;
    this._fanDetailLastBakeMs = 0;
    this._fanDetailTimer = null;
    this._lastFanHoverKey = '';
    this._lastHaloKey = '';
    this._lastHoverKey = '';
    this._minimapStaticCanvas = null;
    this._minimapMeta = null;
    this._minimapDirty = true;
    this._marriagePillsData = [];
    this._connStepMarkers = [];

    this.dirty = true;
    this.rafId = null;
    this._boundTick = this._tick.bind(this);
    this._boundResize = () => this.resize();
    this._boundContextLost = (e) => {
      e.preventDefault();
      this._contextLost = true;
    };
    this._boundContextRestored = () => {
      this._contextLost = false;
      this._handleContextRestored();
    };

    this._perf = {
      renderer: 'initializing',
      dpr: this.dpr,
      width: 1,
      height: 1,
      lod: 2,
      cardTier: 'mid',
      lod0Cutoff: LOD0_MAX_SCALE,
      visibleCards: 0,
      totalNodes: 0,
      totalRenders: 0,
      lastRenderMs: 0,
      pageUploadsLastFrame: 0,
      staticRebuilds: 0,
      contextRestores: 0,
      getAtlasStats: () => this.getAtlasStats(),
    };
    if (typeof window !== 'undefined') {
      window.__treePerf = this._perf;
    }

    this._measureViewport();
    this._bindEvents();
    this.ready = this._initRenderer();
  }

  _computeDpr(rendererType = this.rendererType) {
    const raw = window.devicePixelRatio || 1;
    const maxDpr = rendererType === 'canvas' ? 2 : 3;
    return Math.min(raw, maxDpr);
  }

  _measureViewport() {
    const parent = this.canvas?.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    this.dpr = this._computeDpr(this.rendererType);
    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));
    this._canvasRect = { left: rect.left, top: rect.top, width: this.width, height: this.height };
    this._perf.dpr = this.dpr;
    this._perf.width = this.width;
    this._perf.height = this.height;
    this._resizeMinimapEl();
  }

  _resizeMinimapEl() {
    if (!this.minimap) return;
    const isNarrow = this.width < 768;
    const mw = isNarrow ? Math.min(164, Math.max(132, Math.floor(this.width * 0.44))) : 210;
    const mh = isNarrow ? Math.round(mw * 0.62) : 132;
    this.minimap.width = Math.floor(mw * this.dpr);
    this.minimap.height = Math.floor(mh * this.dpr);
    this.minimap.style.width = `${mw}px`;
    this.minimap.style.height = `${mh}px`;
    this._minimapDirty = true;
  }

  _replaceCanvasElement() {
    const oldEl = this.canvas;
    if (!oldEl || !oldEl.parentElement) return;
    this._unbindCanvasEvents();
    const fresh = document.createElement('canvas');
    fresh.id = oldEl.id;
    fresh.className = oldEl.className;
    fresh.style.cssText = oldEl.style.cssText;
    oldEl.parentElement.replaceChild(fresh, oldEl);
    this.canvas = fresh;
    this._bindCanvasEvents();
  }

  async _initRenderer() {
    const requested = getRequestedRenderer();
    let order;
    if (requested === 'canvas') order = ['canvas'];
    else if (requested === 'webgl') order = ['webgl', 'canvas'];
    else order = ['webgpu', 'webgl', 'canvas'];

    const T = THEMES[this.themeName] || THEMES.light;
    let renderer = null;
    let chosenType = null;
    let attemptedCanvasUse = false;

    for (const candidate of order) {
      if (this._destroyed) return;
      try {
        if (candidate === 'webgpu') {
          const supported = requested === 'webgpu' ? await isWebGPUSupported() : await isHardwareWebGPU();
          if (!supported) continue;
        } else if (candidate === 'webgl') {
          const supported = requested === 'webgl' ? isWebGLSupported(false) : isHardwareWebGL();
          if (!supported) continue;
        }

        if (attemptedCanvasUse) {
          this._replaceCanvasElement();
        }
        attemptedCanvasUse = true;

        const candDpr = this._computeDpr(candidate);
        const baseOpts = {
          canvas: this.canvas,
          width: this.width,
          height: this.height,
          resolution: candDpr,
          autoDensity: true,
          antialias: candDpr < 2,
          backgroundColor: T.bg,
          backgroundAlpha: 1,
          manageImports: false,
          gcActive: false,
          hello: false,
        };

        let instance;
        if (candidate === 'webgpu') {
          instance = new WebGPURenderer();
          await instance.init({ ...baseOpts, powerPreference: 'high-performance' });
        } else if (candidate === 'webgl') {
          instance = new WebGLRenderer();
          await instance.init({ ...baseOpts, powerPreference: 'high-performance', preferWebGLVersion: 2 });
        } else {
          instance = new CanvasRenderer();
          await instance.init(baseOpts);
        }

        renderer = instance;
        chosenType = candidate;
        break;
      } catch (err) {
        try { renderer?.destroy?.(); } catch { /* ignore */ }
        renderer = null;
        if (candidate === order[order.length - 1]) {
          console.error('[TreeCanvas] All PixiJS renderers failed:', err);
        }
      }
    }

    stopPixiTickers();

    if (this._destroyed) {
      try { renderer?.destroy?.(); } catch { /* ignore */ }
      return;
    }

    if (!renderer) return;

    this.renderer = renderer;
    this.rendererType = chosenType;
    this._useMipmaps = chosenType !== 'canvas';
    this.dpr = this._computeDpr(chosenType);
    this.canvas.dataset.renderer = chosenType;
    this._perf.renderer = chosenType;
    this._perf.dpr = this.dpr;
    this._resizeMinimapEl();

    this.portraitAtlas.reconfigure({
      useMipmaps: this._useMipmaps,
      compactPages: chosenType === 'canvas',
      cellSize: chosenType === 'canvas' ? 120 : 252,
    });

    this.canvas.addEventListener('webglcontextlost', this._boundContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this._boundContextRestored, false);
    if (renderer.runners?.contextChange) {
      renderer.runners.contextChange.add({
        contextChange: () => {
          this._contextLost = false;
          this._handleContextRestored();
        },
      });
    }
    this._watchWebGpuDeviceLoss();

    this._initSceneGraph();
    this._applyThemeToRenderer();

    this.renderer.resize(this.width, this.height, this.dpr);
    this._staticGraphDirty = true;
    this._fanCacheDirty = true; this._fanDetailKey = '';
    this._minimapDirty = true;
    this.requestRender();
  }

  _watchWebGpuDeviceLoss() {
    const dev = this.renderer?.gpu?.device;
    if (!dev || !dev.lost) return;
    dev.lost.then(() => {
      if (this._destroyed) return;
      this._contextLost = true;
    }).catch(() => { /* ignore */ });
  }

  _handleContextRestored() {
    if (this._destroyed || !this.renderer) return;
    this._perf.contextRestores++;
    this._watchWebGpuDeviceLoss();

    if (this._gridSource) this._gridSource.update();
    if (this._uiSheet?.source) this._uiSheet.source.update();
    if (this._cardAtlasMid) this._cardAtlasMid.forceReuploadAll();
    if (this._cardAtlasHigh) this._cardAtlasHigh.forceReuploadAll();
    if (this._cardAtlasSuper) this._cardAtlasSuper.forceReuploadAll();
    if (this._cardAtlasUltra) this._cardAtlasUltra.forceReuploadAll();
    if (this._pillAtlas) this._pillAtlas.forceReupload();
    if (this._pillAtlasHi) this._pillAtlasHi.forceReupload();
    this.portraitAtlas.forceReuploadAll();
    if (this._fanCacheSource) this._fanCacheSource.update();
    if (this._fanDetailSource) this._fanDetailSource.update();

    this._staticGraphDirty = true;
    this._clearDynamicOverlays();
    this._applyThemeToRenderer();
    this.requestRender();
  }

  _initSceneGraph() {
    this.stage = disableEvents(new Container());

    this._rebuildDotGrid();
    this.gridSprite = disableEvents(new TilingSprite({
      texture: this._gridTexture,
      width: this.width,
      height: this.height,
    }));
    this.stage.addChild(this.gridSprite);

    this.worldContainer = disableEvents(new Container());
    this.stage.addChild(this.worldContainer);

    this.genGuidesGraphics = disableEvents(new Graphics());
    this.staticEdgesGraphics = disableEvents(new Graphics());
    this.connectionOverlayGraphics = disableEvents(new Graphics());
    this.sectionPillsContainer = disableEvents(new Container());
    this.sectionPillsPool = new SpritePool(this.sectionPillsContainer);

    this.fanContainer = disableEvents(new Container());
    this.fanContainer.visible = false;
    this.fanStaticSprite = disableEvents(new Sprite(Texture.EMPTY));
    this.fanDetailSprite = disableEvents(new Sprite(Texture.EMPTY));
    this.fanDetailSprite.visible = false;
    this.fanHoverGraphics = disableEvents(new Graphics());
    this.fanContainer.addChild(this.fanStaticSprite, this.fanDetailSprite, this.fanHoverGraphics);

    this.cardEffectsContainer = disableEvents(new Container());
    this.cardEffectsPool = new SpritePool(this.cardEffectsContainer);
    this.cardHaloGraphics = disableEvents(new Graphics());
    this.cardBodiesContainer = disableEvents(new Container());
    this.cardBodiesPool = new SpritePool(this.cardBodiesContainer);
    this.portraitsContainer = disableEvents(new Container());
    this.portraitsPool = new SpritePool(this.portraitsContainer);
    this.cardHoverGraphics = disableEvents(new Graphics());
    this.badgesContainer = disableEvents(new Container());
    this.badgesPool = new SpritePool(this.badgesContainer);

    this.worldContainer.addChild(
      this.genGuidesGraphics,
      this.staticEdgesGraphics,
      this.connectionOverlayGraphics,
      this.sectionPillsContainer,
      this.fanContainer,
      this.cardEffectsContainer,
      this.cardHaloGraphics,
      this.cardBodiesContainer,
      this.portraitsContainer,
      this.cardHoverGraphics,
      this.badgesContainer,
    );

    this.screenOverlayContainer = disableEvents(new Container());
    this.genLabelsContainer = disableEvents(new Container());
    this.genLabelsPool = new SpritePool(this.genLabelsContainer);
    this.screenOverlayContainer.addChild(this.genLabelsContainer);
    this.stage.addChild(this.screenOverlayContainer);
  }

  _applyThemeToRenderer() {
    if (!this.renderer) return;
    const T = THEMES[this.themeName] || THEMES.light;
    this.renderer.background.color = T.bg;
    this._rebuildDotGrid();
    if (this.gridSprite && this._gridTexture) {
      this.gridSprite.texture = this._gridTexture;
    }
  }

  _rebuildDotGrid() {
    const key = `${this.themeName}|${this._useMipmaps ? 1 : 0}`;
    if (this._gridTexture && this._gridKey === key) return;
    const T = THEMES[this.themeName] || THEMES.light;
    const tilePx = this._useMipmaps ? 128 : 64;
    const canvas = createOffscreenCanvas(tilePx, tilePx);
    const gctx = canvas.getContext('2d');
    gctx.clearRect(0, 0, tilePx, tilePx);
    gctx.fillStyle = T.grid;
    const r = 1.35 * (tilePx / 40);
    gctx.beginPath();
    gctx.arc(tilePx * 0.5, tilePx * 0.5, r, 0, Math.PI * 2);
    gctx.fill();

    if (this._gridTexture) {
      try { this._gridTexture.destroy(false); } catch { /* ignore */ }
    }
    if (this._gridSource) {
      try { this._gridSource.destroy(); } catch { /* ignore */ }
    }

    this._gridSource = new CanvasSource({
      resource: canvas,
      resolution: 1,
      scaleMode: 'linear',
      wrapMode: 'repeat',
      autoGenerateMipmaps: this._useMipmaps,
      mipmapFilter: this._useMipmaps ? 'linear' : 'nearest',
      alphaMode: 'premultiply-alpha-on-upload',
    });
    this._gridTexture = new Texture({ source: this._gridSource });
    this._gridKey = key;
  }

  invalidateInsets() {
    this._cachedInsets = null;
  }

  _destroyCardAtlases() {
    if (this._cardAtlasMid) { this._cardAtlasMid.destroy(); this._cardAtlasMid = null; this._cardAtlasMidCfg = ''; }
    if (this._cardAtlasHigh) { this._cardAtlasHigh.destroy(); this._cardAtlasHigh = null; this._cardAtlasHighCfg = ''; }
    if (this._cardAtlasSuper) { this._cardAtlasSuper.destroy(); this._cardAtlasSuper = null; this._cardAtlasSuperCfg = ''; }
    if (this._cardAtlasUltra) { this._cardAtlasUltra.destroy(); this._cardAtlasUltra = null; this._cardAtlasUltraCfg = ''; }
  }

  _clearCardAtlases() {
    if (this._cardAtlasMid) this._cardAtlasMid.clear();
    if (this._cardAtlasHigh) this._cardAtlasHigh.clear();
    if (this._cardAtlasSuper) this._cardAtlasSuper.clear();
    if (this._cardAtlasUltra) this._cardAtlasUltra.clear();
  }

  _destroyPillAtlases() {
    if (this._pillAtlas) { this._pillAtlas.destroy(); this._pillAtlas = null; this._pillAtlasCfg = ''; }
    if (this._pillAtlasHi) { this._pillAtlasHi.destroy(); this._pillAtlasHi = null; this._pillAtlasHiCfg = ''; }
  }

  _clearPillAtlases() {
    if (this._pillAtlas) this._pillAtlas.clear();
    if (this._pillAtlasHi) this._pillAtlasHi.clear();
  }

  _destroyUiSheet() {
    if (!this._uiSheet) return;
    for (const tex of Object.values(this._uiSheet.lod0.textures)) {
      try { tex.destroy(false); } catch { /* ignore */ }
    }
    for (const tex of Object.values(this._uiSheet.plus.textures)) {
      try { tex.destroy(false); } catch { /* ignore */ }
    }
    try { this._uiSheet.cardElevated.texture.destroy(false); } catch { /* ignore */ }
    try { this._uiSheet.cardNormal.texture.destroy(false); } catch { /* ignore */ }
    try { this._uiSheet.source.destroy(); } catch { /* ignore */ }
    this._uiSheet = null;
    this._uiSheetKey = '';
  }

  getAtlasStats() {
    const mid = this._cardAtlasMid ? this._cardAtlasMid.stats() : null;
    const high = this._cardAtlasHigh ? this._cardAtlasHigh.stats() : null;
    const sup = this._cardAtlasSuper ? this._cardAtlasSuper.stats() : null;
    const ultra = this._cardAtlasUltra ? this._cardAtlasUltra.stats() : null;
    const portrait = this.portraitAtlas.stats();
    const pill = this._pillAtlas ? this._pillAtlas.stats() : null;
    const pillHi = this._pillAtlasHi ? this._pillAtlasHi.stats() : null;
    const uiMB = this._uiSheet ? +((1024 * 1024 * 4 * (this._useMipmaps ? 1.333 : 1)) / (1024 * 1024)).toFixed(2) : 0;
    const fanMB = this._fanCacheMeta ? +((this._fanCacheMeta.pixW * this._fanCacheMeta.pixH * 4 * (this._useMipmaps ? 1.333 : 1)) / (1024 * 1024)).toFixed(2) : 0;
    const fanDetailMB = this._fanDetailMeta ? +((this._fanDetailMeta.pixW * this._fanDetailMeta.pixH * 4) / (1024 * 1024)).toFixed(2) : 0;
    const totalVramMB = +(
      (mid?.vramMB || 0) + (high?.vramMB || 0) + (sup?.vramMB || 0) + (ultra?.vramMB || 0) +
      (portrait?.vramMB || 0) + (pill?.vramMB || 0) + (pillHi?.vramMB || 0) + uiMB + fanMB + fanDetailMB
    ).toFixed(2);
    return { mid, high, super: sup, ultra, portrait, pill, pillHi, uiMB, fanMB, fanDetailMB, totalVramMB };
  }

  _clearDynamicOverlays() {
    this._lastHaloKey = '';
    this._lastHoverKey = '';
    this._lastFanHoverKey = '';
    if (this.cardHaloGraphics) this.cardHaloGraphics.clear();
    if (this.cardHoverGraphics) this.cardHoverGraphics.clear();
    if (this.fanHoverGraphics) this.fanHoverGraphics.clear();
  }

  _destroyFanDetailCache() {
    if (this._fanDetailTimer) {
      clearTimeout(this._fanDetailTimer);
      this._fanDetailTimer = null;
    }
    if (this.fanDetailSprite) {
      this.fanDetailSprite.texture = Texture.EMPTY;
      this.fanDetailSprite.visible = false;
    }
    if (this._fanDetailTexture) {
      try { this._fanDetailTexture.destroy(false); } catch { /* ignore */ }
      this._fanDetailTexture = null;
    }
    if (this._fanDetailSource) {
      try { this._fanDetailSource.destroy(); } catch { /* ignore */ }
      this._fanDetailSource = null;
    }
    if (this._fanDetailCanvas) {
      this._fanDetailCanvas.width = 1;
      this._fanDetailCanvas.height = 1;
      this._fanDetailCanvas = null;
    }
    this._fanDetailMeta = null;
    this._fanDetailKey = '';
  }

  _destroyFanCache() {
    if (this.fanStaticSprite) this.fanStaticSprite.texture = Texture.EMPTY;
    if (this._fanCacheTexture) {
      try { this._fanCacheTexture.destroy(false); } catch { /* ignore */ }
      this._fanCacheTexture = null;
    }
    if (this._fanCacheSource) {
      try { this._fanCacheSource.destroy(); } catch { /* ignore */ }
      this._fanCacheSource = null;
    }
    if (this._fanCacheCanvas) {
      this._fanCacheCanvas.width = 1;
      this._fanCacheCanvas.height = 1;
      this._fanCacheCanvas = null;
    }
    this._fanCacheMeta = null;
    this._fanCacheKey = '';
    this._fanCacheDirty = true; this._fanDetailKey = '';
    this._destroyFanDetailCache();
  }

  invalidateTextCache() {
    this.textCache.clear();
    this._personStringsCache = new WeakMap();
    this._clearCardAtlases();
    this._clearPillAtlases();
    this._fanCacheDirty = true;
    this._fanDetailKey = '';
    this.requestRender();
  }

  _getPersonStrings(p) {
    let ps = this._personStringsCache.get(p);
    if (ps) return ps;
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
    const badgesW = (p.remarks_count > 0 ? 30 : 0) + (p.evidence_count > 0 ? 30 : 0) + (p.media_count > 1 ? 26 : 0);
    ps = {
      initials: initialsOf(p),
      life,
      compactLife,
      sub1,
      placeShort,
      badgesW,
    };
    this._personStringsCache.set(p, ps);
    return ps;
  }

  _ensureUiSheet() {
    const fanR = this.layout?.fan?.centerRadius || 86;
    const key = `${this.themeName}|${this.dpr}|${fanR}|${this._useMipmaps ? 1 : 0}`;
    if (this._uiSheet && this._uiSheetKey === key) return this._uiSheet;

    this._destroyUiSheet();

    const T = THEMES[this.themeName] || THEMES.light;
    const dpr = this.dpr;
    const isDark = this.themeName === 'dark';

    const makeCardShadowCanvas = (blur, offsetY, padX, padTop, padBot) => {
      const w = CARD_W + padX * 2;
      const h = CARD_H + padTop + padBot;
      const c = createOffscreenCanvas(w * dpr, h * dpr);
      const sctx = c.getContext('2d');
      sctx.scale(dpr, dpr);
      sctx.shadowColor = T.cardShadow;
      sctx.shadowBlur = blur;
      sctx.shadowOffsetX = 0;
      sctx.shadowOffsetY = offsetY;
      roundRectPath(sctx, padX, padTop, CARD_W, CARD_H, 10);
      sctx.fillStyle = T.cardBg;
      sctx.fill();
      return { canvas: c, w, h, padX, padTop };
    };

    const makeCircleShadowCanvas = (radius, blur, offsetY) => {
      const pad = Math.ceil(blur + Math.abs(offsetY) + 4);
      const size = (radius + pad) * 2;
      const c = createOffscreenCanvas(size * dpr, size * dpr);
      const sctx = c.getContext('2d');
      sctx.scale(dpr, dpr);
      sctx.shadowColor = T.cardShadow;
      sctx.shadowBlur = blur;
      sctx.shadowOffsetX = 0;
      sctx.shadowOffsetY = offsetY;
      sctx.beginPath();
      sctx.arc(size / 2, size / 2, radius, 0, Math.PI * 2);
      sctx.fillStyle = T.cardBg;
      sctx.fill();
      return { canvas: c, size, half: size / 2 };
    };

    const sheetW = 1024;
    const sheetH = 1024;
    const canvas = createOffscreenCanvas(sheetW, sheetH);
    const sctx = canvas.getContext('2d');
    const source = new CanvasSource({
      resource: canvas,
      resolution: 1,
      scaleMode: 'linear',
      autoGenerateMipmaps: this._useMipmaps,
      mipmapFilter: this._useMipmaps ? 'linear' : 'nearest',
      alphaMode: 'premultiply-alpha-on-upload',
    });

    const lod0Pad = 7;
    const lod0W = CARD_W + lod0Pad * 2;
    const lod0H = CARD_H + lod0Pad * 2;
    const lod0Sc = Math.min(0.90, 0.45 * dpr);
    const lod0SlotW = Math.ceil(lod0W * lod0Sc);
    const lod0SlotH = Math.ceil(lod0H * lod0Sc);
    const gutter = 4;
    const lod0StrideW = lod0SlotW + gutter;
    const lod0StrideH = lod0SlotH + gutter;
    const lod0Cols = Math.max(1, Math.floor(sheetW / lod0StrideW));

    const nameBarColor = isDark ? 'rgba(238, 241, 245, 0.52)' : 'rgba(31, 35, 40, 0.42)';
    const dateBarColor = isDark ? 'rgba(163, 174, 189, 0.30)' : 'rgba(92, 99, 106, 0.24)';
    const avatarRingColor = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(31, 35, 40, 0.10)';

    const specs = [
      { k: 'M', bg: T.cardBg, border: T.cardBorder, bw: 5.5, accent: T.male, avBg: T.maleSoft },
      { k: 'F', bg: T.cardBg, border: T.cardBorder, bw: 5.5, accent: T.female, avBg: T.femaleSoft },
      { k: 'U', bg: T.cardBg, border: T.cardBorder, bw: 5.5, accent: T.other, avBg: T.otherSoft },
      { k: 'focus_M', bg: T.cardBg, border: T.cardBorderFocus, bw: 8.5, accent: T.male, avBg: T.maleSoft },
      { k: 'focus_F', bg: T.cardBg, border: T.cardBorderFocus, bw: 8.5, accent: T.female, avBg: T.femaleSoft },
      { k: 'focus_U', bg: T.cardBg, border: T.cardBorderFocus, bw: 8.5, accent: T.other, avBg: T.otherSoft },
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

    const lod0Textures = Object.create(null);
    const R = 11;
    const stripeW = 11;
    let maxLod0Y = 0;

    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const col = i % lod0Cols;
      const row = Math.floor(i / lod0Cols);
      const sx = col * lod0StrideW;
      const sy = row * lod0StrideH;
      maxLod0Y = Math.max(maxLod0Y, sy + lod0StrideH);

      sctx.save();
      sctx.setTransform(lod0Sc, 0, 0, lod0Sc, sx + lod0Pad * lod0Sc, sy + lod0Pad * lod0Sc);

      roundRectPath(sctx, 0, 0, CARD_W, CARD_H, R);
      sctx.fillStyle = sp.bg;
      sctx.fill();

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

      sctx.beginPath();
      sctx.arc(41, CARD_H / 2, 23, 0, Math.PI * 2);
      sctx.fillStyle = sp.avBg;
      sctx.fill();
      sctx.strokeStyle = avatarRingColor;
      sctx.lineWidth = 1.8;
      sctx.stroke();

      roundRectPath(sctx, 76, 16, 122, 7.5, 3.75);
      sctx.fillStyle = nameBarColor;
      sctx.fill();

      roundRectPath(sctx, 76, 35, 80, 6.0, 3.0);
      sctx.fillStyle = dateBarColor;
      sctx.fill();

      roundRectPath(sctx, 0, 0, CARD_W, CARD_H, R);
      sctx.strokeStyle = sp.border;
      sctx.lineWidth = sp.bw;
      sctx.stroke();

      sctx.restore();
      lod0Textures[sp.k] = new Texture({
        source,
        frame: new Rectangle(sx, sy, lod0SlotW, lod0SlotH),
      });
    }

    const drawShadowRingOnSheet = (destX, destY, padX, padTop, padBot, blur, offY) => {
      const w = CARD_W + padX * 2;
      const h = CARD_H + padTop + padBot;
      const tmp = createOffscreenCanvas(w, h);
      const tctx = tmp.getContext('2d');
      tctx.shadowColor = T.cardShadow;
      tctx.shadowBlur = blur;
      tctx.shadowOffsetX = 0;
      tctx.shadowOffsetY = offY;
      roundRectPath(tctx, padX, padTop, CARD_W, CARD_H, 10);
      tctx.fillStyle = T.cardBg;
      tctx.fill();
      // Punch out interior (inset 1px) so shadow sprites never double-blend under dimmed cards
      tctx.shadowColor = 'transparent';
      tctx.shadowBlur = 0;
      tctx.globalCompositeOperation = 'destination-out';
      roundRectPath(tctx, padX + 1, padTop + 1, CARD_W - 2, CARD_H - 2, 9);
      tctx.fillStyle = '#000';
      tctx.fill();
      sctx.save();
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.drawImage(tmp, destX, destY);
      sctx.restore();
      return {
        texture: new Texture({ source, frame: new Rectangle(destX, destY, w, h) }),
        w, h, padX, padTop,
      };
    };

    const elevPad = 24;
    const elevX = 0;
    const elevY = maxLod0Y + 4;
    const cardElevated = drawShadowRingOnSheet(elevX, elevY, elevPad, elevPad, elevPad, 16, 4);
    const cardNormal = drawShadowRingOnSheet(elevX + cardElevated.w + 8, elevY, 12, 10, 14, 8, 2);

    const plusR = 10.5;
    const plusPad = 10;
    const plusLogical = (plusR + plusPad) * 2;
    const plusSc = this._useMipmaps ? Math.min(6, Math.max(3, Math.ceil(dpr * 2.2))) : 2;
    const plusPx = Math.ceil(plusLogical * plusSc);
    const plusTextures = Object.create(null);
    const plusStates = [
      { k: 'normal', isHover: false, isActive: false },
      { k: 'hover', isHover: true, isActive: false },
      { k: 'active', isHover: false, isActive: true },
      { k: 'activeHover', isHover: true, isActive: true },
    ];
    let pxCursor = 0;
    const pyStart = elevY + cardElevated.h + 6;
    for (const ps of plusStates) {
      const cx = plusLogical / 2;
      const cy = plusLogical / 2;
      sctx.save();
      sctx.setTransform(plusSc, 0, 0, plusSc, pxCursor, pyStart);
      sctx.shadowColor = T.cardShadow;
      sctx.shadowBlur = (ps.isHover || ps.isActive) ? 10 : 5;
      sctx.shadowOffsetX = 0;
      sctx.shadowOffsetY = 2;
      sctx.beginPath();
      sctx.arc(cx, cy, plusR, 0, Math.PI * 2);
      sctx.fillStyle = (ps.isHover || ps.isActive) ? T.expandHoverBg : T.expandBg;
      sctx.fill();
      sctx.shadowColor = 'transparent';
      sctx.shadowBlur = 0;
      sctx.strokeStyle = (ps.isHover || ps.isActive) ? T.expandHoverBg : T.cardBorderFocus;
      sctx.lineWidth = 1.6;
      sctx.stroke();

      sctx.strokeStyle = (ps.isHover || ps.isActive) ? T.expandHoverText : T.cardBorderFocus;
      sctx.lineWidth = 1.9;
      sctx.lineCap = 'round';
      sctx.beginPath();
      if (ps.isActive) {
        const d = 3.6;
        sctx.moveTo(cx - d, cy - d);
        sctx.lineTo(cx + d, cy + d);
        sctx.moveTo(cx + d, cy - d);
        sctx.lineTo(cx - d, cy + d);
      } else {
        const d = 4.6;
        sctx.moveTo(cx - d, cy);
        sctx.lineTo(cx + d, cy);
        sctx.moveTo(cx, cy - d);
        sctx.lineTo(cx, cy + d);
      }
      sctx.stroke();
      sctx.restore();

      plusTextures[ps.k] = new Texture({
        source,
        frame: new Rectangle(pxCursor, pyStart, plusPx, plusPx),
      });
      pxCursor += plusPx + gutter;
    }

    source.update();

    this._uiSheet = {
      source,
      canvas,
      lod0: { textures: lod0Textures, pad: lod0Pad, w: lod0W, h: lod0H },
      cardElevated: { texture: cardElevated.texture, pad: elevPad, w: cardElevated.w, h: cardElevated.h },
      cardNormal: { texture: cardNormal.texture, padX: cardNormal.padX, padTop: cardNormal.padTop, w: cardNormal.w, h: cardNormal.h },
      plus: { textures: plusTextures, size: plusLogical },
      cardNormalStamp: makeCardShadowCanvas(8, 2, 12, 10, 14),
      fanCenterNormal: makeCircleShadowCanvas(fanR, 12, 3),
      fanCenterHover: makeCircleShadowCanvas(fanR, 20, 3),
    };
    this._uiSheetKey = key;
    return this._uiSheet;
  }

  _ensurePillAtlas(hiRes = false) {
    const cfg = `${this.themeName}|${this.dpr}|${this._useMipmaps ? 1 : 0}`;
    if (hiRes) {
      if (this._pillAtlasHi && this._pillAtlasHiCfg === cfg) return this._pillAtlasHi;
      if (this._pillAtlasHi) this._pillAtlasHi.destroy();
      this._pillAtlasHi = new GpuShelfAtlas(1024, 1024, { gutter: 4, useMipmaps: false });
      this._pillAtlasHiCfg = cfg;
      return this._pillAtlasHi;
    }
    if (this._pillAtlas && this._pillAtlasCfg === cfg) return this._pillAtlas;
    if (this._pillAtlas) this._pillAtlas.destroy();
    this._pillAtlas = new GpuShelfAtlas(1024, this._useMipmaps ? 1024 : 512, { gutter: 4, useMipmaps: this._useMipmaps });
    this._pillAtlasCfg = cfg;
    return this._pillAtlas;
  }

  _worldPillScale(hiRes) {
    if (hiRes) return Math.min(7.8, Math.max(4.5, Math.ceil(this.dpr * 2.6 * 2) / 2));
    return this._useMipmaps
      ? Math.min(3.2, Math.max(2.2, Math.ceil(this.dpr * 1.25 * 2) / 2))
      : Math.min(2.4, Math.max(1.5, this.dpr * 1.25));
  }

  // =========================================================================
  // PUBLIC API (100% parity with app.js)
  // =========================================================================

  setTheme(name) {
    const next = name === 'dark' ? 'dark' : 'light';
    if (next === this.themeName) return;
    this.themeName = next;
    this._destroyUiSheet();
    this._clearCardAtlases();
    this._clearPillAtlases();
    this._staticGraphDirty = true;
    this._fanCacheDirty = true;
    this._fanDetailKey = '';
    this._clearDynamicOverlays();
    this._minimapDirty = true;
    this._applyThemeToRenderer();
    this.requestRender();
  }

  setData(graph, layout, { focusId, selectedId, lineage }) {
    const wasFan = this.layout?.kind === 'fan';
    this.graph = graph;
    this.layout = layout;
    this.focusId = focusId;
    this.selectedId = selectedId;
    this.lineage = lineage || { ancestors: new Set(), descendants: new Set(), immediate: new Set() };
    this.hoveredNode = null;
    this.hoveredBadge = null;
    this.hoveredPlus = null;
    this.inertia = null;

    if (layout?.kind === 'fan' && layout.fan?.wedges) {
      for (const w of layout.fan.wedges) {
        if (w._minX === undefined) computeWedgeBounds(w);
      }
      this._fanCacheDirty = true; this._fanDetailKey = '';
    } else if (wasFan) {
      this._destroyFanCache();
    }

    this._buildSpatialIndex();
    this._staticGraphDirty = true;
    this._clearDynamicOverlays();
    this._minimapDirty = true;
    this._perf.totalNodes = layout?.nodes?.length || 0;
    this.requestRender();
  }

  setSelection(selectedId, lineage) {
    this.selectedId = selectedId;
    this.lineage = lineage || { ancestors: new Set(), descendants: new Set(), immediate: new Set() };
    this._staticGraphDirty = true;
    this._fanCacheDirty = true; this._fanDetailKey = '';
    this._clearDynamicOverlays();
    this._minimapDirty = true;
    this.requestRender();
  }

  setConnectLayer(layer) {
    const next = (layer === 'shortest' || layer === 'blood') ? layer : 'both';
    if (next === this.connectLayer) return;
    this.connectLayer = next;
    this._staticGraphDirty = true;
    this._clearDynamicOverlays();
    this.requestRender();
  }

  setAllowEdit(flag) {
    const next = !!flag;
    if (next === this.allowEdit) return;
    this.allowEdit = next;
    if (!next) {
      this.hoveredPlus = null;
      this.quickAddNodeKey = null;
    }
    this.requestRender();
  }

  setQuickAddNode(nodeKey) {
    this.quickAddNodeKey = nodeKey || null;
    this._clearDynamicOverlays();
    this.requestRender();
  }

  findNode(nodeKey, personId = null) {
    const nodes = this.layout?.nodes || [];
    if (nodeKey) {
      const exact = nodes.find((n) => n.key === nodeKey);
      if (exact) return exact;
    }
    if (personId != null) {
      return nodes.find((n) => n.personId === personId && !n.isDuplicate) || nodes.find((n) => n.personId === personId) || null;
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
      left: center.x - w / 2,
      top: center.y - h / 2,
      right: center.x + w / 2,
      bottom: center.y + h / 2,
      width: w,
      height: h,
    };
  }

  getViewportInsets(force = false) {
    if (!force && this._cachedInsets) return this._cachedInsets;
    const isNarrow = this.width <= 768;
    let top = isNarrow ? 64 : 74;
    let genTop = top;
    let bottom = isNarrow ? 64 : 68;
    let left = isNarrow ? 10 : 18;
    let right = isNarrow ? 10 : 18;

    const topbar = document.getElementById('topbar');
    if (topbar) {
      const r = topbar.getBoundingClientRect();
      if (r.height > 0) top = Math.max(top, Math.ceil(r.bottom + 8));
    }
    genTop = top;

    const compareBar = document.getElementById('compare-bar');
    if (compareBar && !compareBar.classList.contains('hidden')) {
      const r = compareBar.getBoundingClientRect();
      if (r.height > 0) {
        top = Math.max(top, Math.ceil(r.bottom + 10));
        genTop = Math.max(genTop, Math.ceil(r.bottom + 10));
      }
    }

    const focusBar = document.getElementById('focus-bar');
    if (focusBar && !focusBar.classList.contains('hidden')) {
      const r = focusBar.getBoundingClientRect();
      if (r.height > 0) {
        if (isNarrow || r.width > this.width * 0.65) {
          top = Math.max(top, Math.ceil(r.bottom + 10));
          genTop = Math.max(genTop, Math.ceil(r.bottom + 10));
        } else {
          top = Math.max(top, Math.ceil(r.bottom + 6));
          genTop = Math.max(genTop, Math.ceil(r.bottom + 8));
        }
      }
    }

    const controls = document.getElementById('canvas-controls');
    if (controls) {
      const r = controls.getBoundingClientRect();
      if (r.height > 0) bottom = Math.max(bottom, Math.ceil((this.height - r.top) + 10));
    }

    const connDrawer = document.getElementById('connection-drawer');
    if (connDrawer && !connDrawer.classList.contains('hidden')) {
      const r = connDrawer.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        if (isNarrow) {
          const needBottom = Math.ceil((this.height - r.top) + 10);
          const capBottom = Math.floor(this.height * 0.45);
          bottom = Math.max(bottom, connDrawer.classList.contains('collapsed') ? needBottom : Math.min(needBottom, capBottom));
        } else if (!connDrawer.classList.contains('collapsed')) {
          left = Math.max(left, Math.ceil(r.right + 14));
        }
      }
    }

    if (!isNarrow && document.body.classList.contains('drawer-open')) {
      const insp = document.getElementById('inspector');
      if (insp && !insp.classList.contains('hidden')) {
        const r = insp.getBoundingClientRect();
        if (r.width > 0) right = Math.max(right, Math.ceil(this.width - r.left) + 12);
      } else {
        right = Math.max(right, 456);
      }
    }

    this._cachedInsets = { top, genTop, bottom, left, right };
    return this._cachedInsets;
  }

  _shouldShowPlus(n) {
    if (!this.allowEdit) return false;
    if (this.layout?.kind === 'fan') return false;
    if (this.cam.scale < PLUS_BTN_MIN_SCALE) return false;
    const isQuick = this.quickAddNodeKey === n.key;
    const isSelected = n.personId === this.selectedId;
    const isFocus = n.personId === this.focusId;
    const isHovered = this.hoveredNode?.key === n.key || this.hoveredPlus?.key === n.key;
    return isQuick || isSelected || isFocus || isHovered;
  }

  _getDownBadgeX(n) {
    if (this._shouldShowPlus(n)) return n.x - 16;
    return n.x;
  }

  _getPlusPos(n) {
    const orient = this.layout?.orientation || 'vertical';
    if (orient === 'horizontal' || n.side === 'paternal' || n.side === 'maternal') {
      return { x: n.x + CARD_W / 2 - 14, y: n.y + CARD_H / 2 + 12 };
    }
    return { x: n.x + CARD_W / 2 - 12, y: n.y + CARD_H / 2 + 10 };
  }

  _getAncBadgePos(n) {
    const side = n.side || (this.layout?.orientation === 'horizontal' ? 'anc' : 'v');
    if (side === 'paternal') return { x: n.x - CARD_W / 2 - 20, y: n.y, arrow: '◀' };
    if (side === 'maternal' || side === 'anc') return { x: n.x + CARD_W / 2 + 20, y: n.y, arrow: '▶' };
    return { x: n.x, y: n.y - CARD_H / 2 - 11, arrow: '▲' };
  }

  _getDescBadgePos(n) {
    const side = n.side || (this.layout?.orientation === 'horizontal' ? 'desc' : 'v');
    if (side === 'desc') return { x: n.x - CARD_W / 2 - 20, y: n.y, arrow: '◀' };
    if (side === 'paternal') return { x: n.x - CARD_W / 2 - 20, y: n.y, arrow: '◀' };
    if (side === 'maternal') return { x: n.x + CARD_W / 2 + 20, y: n.y, arrow: '▶' };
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
    this.inertia = null;
    const sc = targetScale != null ? Math.max(0.06, Math.min(2.5, targetScale)) : this.cam.scale;
    if (duration <= 0) {
      this.anim = null;
      this.cam.x = worldX;
      this.cam.y = worldY;
      this.cam.scale = sc;
      this._notifyZoomChange(this.cam.scale);
      this.requestRender();
      return;
    }
    this.anim = {
      startTime: performance.now(),
      duration,
      from: { ...this.cam },
      to: { x: worldX, y: worldY, scale: sc },
    };
    this.requestRender();
  }

  centerOnPerson(personId, targetScale = null, duration = 380) {
    const node = this.layout.nodes.find((n) => n.personId === personId && !n.isDuplicate)
      || this.layout.nodes.find((n) => n.personId === personId);
    if (!node) return false;
    const sc = targetScale != null ? Math.max(0.06, Math.min(2.5, targetScale)) : this.cam.scale;
    const insets = this.getViewportInsets(true);
    const offsetX = (insets.right - insets.left) / 2;
    const offsetY = (insets.bottom - insets.top) / 2;
    this.flyTo(node.x + offsetX / sc, node.y + offsetY / sc, sc, duration);
    return true;
  }

  _getFitTopInset(insets) {
    return (this.layout?.genCols?.length && this.width >= 640)
      ? Math.max(insets.top, insets.genTop + 22)
      : insets.top;
  }

  computeFitScale(padding = null, insetsOverride = null) {
    const b = this.layout.bounds;
    const bw = Math.max(260, b.maxX - b.minX);
    const bh = Math.max(180, b.maxY - b.minY);
    const insets = insetsOverride || this.getViewportInsets(true);
    const topInset = this._getFitTopInset(insets);
    const pad = padding != null ? padding : (this.width < 768 ? 16 : 28);
    const availW = Math.max(180, this.width - insets.left - insets.right - pad * 2);
    const availH = Math.max(160, this.height - topInset - insets.bottom - pad * 2);
    return Math.min(1.15, Math.max(0.06, Math.min(availW / bw, availH / bh)));
  }

  fitBounds(duration = 380, padding = null) {
    const b = this.layout.bounds;
    const insets = this.getViewportInsets(true);
    const topInset = this._getFitTopInset(insets);
    const scale = this.computeFitScale(padding, insets);
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    const offsetX = (insets.right - insets.left) / 2;
    const offsetY = (insets.bottom - topInset) / 2;
    this.flyTo(cx + offsetX / scale, cy + offsetY / scale, scale, duration);
  }

  zoomBy(factor, screenX = this.width / 2, screenY = this.height / 2) {
    this.anim = null;
    this.inertia = null;
    const prev = this.cam.scale;
    const next = Math.max(0.05, Math.min(2.6, prev * factor));
    if (next === prev) return;
    const wx = (screenX - this.width / 2) / prev + this.cam.x;
    const wy = (screenY - this.height / 2) / prev + this.cam.y;
    this.cam.scale = next;
    this.cam.x = wx - (screenX - this.width / 2) / next;
    this.cam.y = wy - (screenY - this.height / 2) / next;
    this.requestRender();
  }

  resize() {
    const parent = this.canvas?.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const newDpr = this._computeDpr(this.rendererType);
    if (newDpr !== this.dpr) {
      this.dpr = newDpr;
      this._destroyUiSheet();
      this._destroyCardAtlases();
      this._destroyPillAtlases();
      this._fanCacheDirty = true;
      this._fanDetailKey = '';
    }
    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));
    this._canvasRect = { left: rect.left, top: rect.top, width: this.width, height: this.height };
    this._cachedInsets = null;
    this._perf.dpr = this.dpr;
    this._perf.width = this.width;
    this._perf.height = this.height;

    if (this.renderer) {
      this.renderer.resize(this.width, this.height, this.dpr);
      if (this.gridSprite) {
        this.gridSprite.width = this.width;
        this.gridSprite.height = this.height;
      }
    } else {
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
    }

    this._resizeMinimapEl();
    this.requestRender();
  }

  requestRender() {
    this.dirty = true;
    if (this.rafId === null && !this._destroyed) {
      this.rafId = requestAnimationFrame(this._boundTick);
    }
  }

  _tick(now) {
    this.rafId = null;
    if (this._destroyed) return;

    if (this.anim) {
      const tVal = Math.min(1, (now - this.anim.startTime) / this.anim.duration);
      const ease = 1 - Math.pow(1 - tVal, 3);
      this.cam.x = this.anim.from.x + (this.anim.to.x - this.anim.from.x) * ease;
      this.cam.y = this.anim.from.y + (this.anim.to.y - this.anim.from.y) * ease;
      this.cam.scale = this.anim.from.scale + (this.anim.to.scale - this.anim.from.scale) * ease;
      this.dirty = true;
      this._notifyZoomChange(this.cam.scale);
      if (tVal >= 1) this.anim = null;
    } else if (this.inertia) {
      const dt = Math.min(40, Math.max(0, now - this.inertia.lastTime));
      this.inertia.lastTime = now;
      if (dt > 0) {
        this.cam.x -= (this.inertia.vx * dt) / this.cam.scale;
        this.cam.y -= (this.inertia.vy * dt) / this.cam.scale;
        const decay = Math.exp(-dt * 0.0082);
        this.inertia.vx *= decay;
        this.inertia.vy *= decay;
        this.dirty = true;
        if (Math.hypot(this.inertia.vx, this.inertia.vy) < 0.045) {
          this.inertia = null;
        }
      }
    }

    if (this.dirty) {
      this.dirty = false;
      this._render();
      if (this.showMinimap && this.mctx) this._renderMinimap();
    }

    if ((this.anim || this.inertia || this.dirty) && !this._destroyed) {
      this.rafId = requestAnimationFrame(this._boundTick);
    }
  }

  _bindEvents() {
    window.addEventListener('resize', this._boundResize);
    this._bindCanvasEvents();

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
        this.inertia = null;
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

  _unbindCanvasEvents() {
    if (!this._boundCanvasListeners || !this.canvas) return;
    const L = this._boundCanvasListeners;
    this.canvas.removeEventListener('pointerdown', L.pointerdown);
    this.canvas.removeEventListener('pointermove', L.pointermove);
    this.canvas.removeEventListener('pointerup', L.pointerup);
    this.canvas.removeEventListener('pointercancel', L.pointercancel);
    this.canvas.removeEventListener('dblclick', L.dblclick);
    this.canvas.removeEventListener('wheel', L.wheel);
    this._boundCanvasListeners = null;
  }

  _bindCanvasEvents() {
    const onPointerDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
      try { this.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      this.anim = null;
      this.inertia = null;
      if (this.pointers.size === 1) {
        this.isDragging = true;
        this.dragMoved = false;
        this.dragPointerType = e.pointerType || 'mouse';
        this.dragStart = { x: e.clientX, y: e.clientY, camX: this.cam.x, camY: this.cam.y };
        this._touchVel = { vx: 0, vy: 0, lastX: e.clientX, lastY: e.clientY, lastTime: performance.now() };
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
    };

    const onPointerMove = (e) => {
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
        if (!this.dragMoved && Math.hypot(dx, dy) > thresh) {
          this.dragMoved = true;
        }
        if (this.dragMoved) {
          this.cam.x = this.dragStart.camX - dx / this.cam.scale;
          this.cam.y = this.dragStart.camY - dy / this.cam.scale;
          if (this.dragPointerType === 'touch') {
            const now = performance.now();
            const dt = now - this._touchVel.lastTime;
            if (dt > 2) {
              const instVx = (e.clientX - this._touchVel.lastX) / dt;
              const instVy = (e.clientY - this._touchVel.lastY) / dt;
              this._touchVel.vx = this._touchVel.vx * 0.45 + instVx * 0.55;
              this._touchVel.vy = this._touchVel.vy * 0.45 + instVy * 0.55;
              this._touchVel.lastX = e.clientX;
              this._touchVel.lastY = e.clientY;
              this._touchVel.lastTime = now;
            }
          }
          this.requestRender();
        }
        return;
      }

      if (e.pointerType === 'touch') return;

      const hit = this.hitTest(sx, sy, false);
      const prevKey = this.hoveredNode?.key || null;
      const prevBadge = this.hoveredBadge ? `${this.hoveredBadge.node.key}:${this.hoveredBadge.dir}` : null;
      const prevPlus = this.hoveredPlus?.key || null;
      const nextKey = hit.node?.key || null;
      const nextBadge = hit.badge ? `${hit.badge.node.key}:${hit.badge.dir}` : null;
      const nextPlus = hit.plus?.key || null;
      if (prevKey !== nextKey || prevBadge !== nextBadge || prevPlus !== nextPlus) {
        this.hoveredNode = hit.node;
        this.hoveredBadge = hit.badge;
        this.hoveredPlus = hit.plus;
        const nextCursor = (hit.node || hit.plus) ? 'pointer' : 'grab';
        if (this.canvas.style.cursor !== nextCursor) {
          this.canvas.style.cursor = nextCursor;
        }
        this.requestRender();
      }
    };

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
        this._touchVel = { vx: 0, vy: 0, lastX: rem.x, lastY: rem.y, lastTime: performance.now() };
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
        this.inertia = null;
        if (hit.plus) {
          this.callbacks.onQuickAdd?.(hit.plus.personId, hit.plus.key);
        } else if (hit.badge) {
          this.callbacks.onExpandBadge?.(hit.badge.node.personId, hit.badge.dir);
        } else if (hit.node) {
          this.callbacks.onSelectPerson?.(hit.node.personId);
        } else {
          this.callbacks.onBackgroundClick?.();
        }
      } else if (wasTouch && this.dragMoved && e.type === 'pointerup') {
        const now = performance.now();
        const age = now - this._touchVel.lastTime;
        const speed = Math.hypot(this._touchVel.vx, this._touchVel.vy);
        if (age < 75 && speed > 0.30) {
          const maxV = 2.6;
          const clamp = speed > maxV ? maxV / speed : 1;
          this.inertia = {
            vx: this._touchVel.vx * clamp,
            vy: this._touchVel.vy * clamp,
            lastTime: now,
          };
          this.requestRender();
        }
      }
    };

    const onDblClick = (e) => {
      const hit = this.hitTest(e.clientX - this._canvasRect.left, e.clientY - this._canvasRect.top);
      if (hit.node && !hit.plus && !hit.badge) {
        this.callbacks.onFocusPerson?.(hit.node.personId);
      }
    };

    const onWheel = (e) => {
      e.preventDefault();
      const sx = e.clientX - this._canvasRect.left;
      const sy = e.clientY - this._canvasRect.top;
      const delta = e.deltaY;
      const factor = Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0014));
      this.zoomBy(factor, sx, sy);
    };

    this.canvas.addEventListener('pointerdown', onPointerDown);
    this.canvas.addEventListener('pointermove', onPointerMove);
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);
    this.canvas.addEventListener('dblclick', onDblClick);
    this.canvas.addEventListener('wheel', onWheel, { passive: false });

    this._boundCanvasListeners = {
      pointerdown: onPointerDown,
      pointermove: onPointerMove,
      pointerup: onUp,
      pointercancel: onUp,
      dblclick: onDblClick,
      wheel: onWheel,
    };
  }

  // =========================================================================
  // STATIC GPU GRAPH GEOMETRY (Built ONCE per layout/selection/theme/band!)
  // =========================================================================

  _zoomBandFor(_scale) {
    return 1;
  }

  _lineWidthForBand(_band) {
    return 1.75;
  }

  _rebuildStaticGraph(T, band, cullBox = null) {
    this._perf.staticRebuilds++;
    this._staticGraphDirty = false;
    this._staticGraphZoomBand = band;
    this._staticGraphCullBox = cullBox;

    const gg = this.genGuidesGraphics;
    const eg = this.staticEdgesGraphics;
    const cg = this.connectionOverlayGraphics;
    gg.clear();
    eg.clear();
    cg.clear();
    this._marriagePillsData = [];
    this._connStepMarkers = [];

    if (!this.layout || this.layout.kind === 'fan') return;

    const b = this.layout.bounds || { minX: -2000, maxX: 2000, minY: -2000, maxY: 2000 };
    const padX = Math.max(4000, (b.maxX - b.minX) * 1.5);
    const padY = Math.max(4000, (b.maxY - b.minY) * 1.5);

    if (this.showGenGuides && (this.layout.genRows?.length || this.layout.genCols?.length)) {
      const guideW = band === 0 ? 3.5 : (band === 1 ? 2.0 : 1.0);
      let anyGuide = false;
      if (this.layout.genRows?.length) {
        for (const row of this.layout.genRows) {
          gg.moveTo(b.minX - padX, row.y).lineTo(b.maxX + padX, row.y);
          anyGuide = true;
        }
      }
      if (this.layout.genCols?.length) {
        for (const col of this.layout.genCols) {
          gg.moveTo(col.x, b.minY - padY).lineTo(col.x, b.maxY + padY);
          anyGuide = true;
        }
      }
      if (anyGuide) gg.stroke(strokeStyleOf(T.genLine, guideW, 'butt', 'miter'));
    }

    const activeId = this.selectedId;
    const hasLineageHighlight = !!activeId;
    const ancSet = this.lineage.ancestors;
    const descSet = this.lineage.descendants;
    const isHighlightedPerson = (pid) => hasLineageHighlight && (pid === activeId || ancSet.has(pid) || descSet.has(pid));
    const isMergedMode = this.layout.mode === 'merged' && !!this.layout.connectionOverlay;
    const lineWidth = this._lineWidthForBand(band);

    const vertBase = [];
    const vertAdoptedBase = [];
    const specialVert = [];
    const horizBase = [];
    const horizHiAnc = [];
    const horizHiDesc = [];
    const compassBridges = [];

    for (const e of this.layout.childEdges) {
      if (e.type === 'compass-bridge') {
        compassBridges.push(e);
        continue;
      }

      if (e.orientation === 'h') {
        if (cullBox) {
          const minX = Math.min(e.trunkX, e.gutterMinX) - 20;
          const maxX = Math.max(e.trunkX, e.gutterMaxX) + 20;
          if (maxX < cullBox.minX || minX > cullBox.maxX || e.spanMaxY < cullBox.minY || e.spanMinY > cullBox.maxY) continue;
        }
        if (!hasLineageHighlight) {
          horizBase.push(e);
        } else {
          const parentInAnc = e.parentIds.some((pid) => ancSet.has(pid));
          const parentIsActiveOrDesc = e.parentIds.some((pid) => pid === activeId || descSet.has(pid));
          const anyChildAnc = e.children.some((c) => c.childId === activeId || ancSet.has(c.childId));
          const anyChildDesc = e.children.some((c) => descSet.has(c.childId));
          if (parentInAnc && anyChildAnc) horizHiAnc.push(e);
          else if (parentIsActiveOrDesc && anyChildDesc) horizHiDesc.push(e);
          else horizBase.push(e);
        }
        continue;
      }

      if (cullBox) {
        if (e.spanMax < cullBox.minX || e.spanMin > cullBox.maxX || e.bottomY < cullBox.minY || e.topY > cullBox.maxY) continue;
      }

      if (isMergedMode) {
        if (e.waypoints && e.waypoints.length >= 2) {
          specialVert.push({ e, stroke: T.edgeDim, widthMul: 1 });
        } else {
          vertBase.push(e);
        }
        continue;
      }

      if (!hasLineageHighlight) {
        if (e.waypoints && e.waypoints.length >= 2) {
          specialVert.push({ e, stroke: T.edge, widthMul: 1 });
        } else {
          vertBase.push(e);
        }
        continue;
      }

      const parentInAnc = e.parentIds.some((pid) => ancSet.has(pid));
      const parentIsActiveOrDesc = e.parentIds.some((pid) => pid === activeId || descSet.has(pid));
      const anyChildAnc = e.children.some((c) => c.childId === activeId || ancSet.has(c.childId));
      const anyChildDesc = e.children.some((c) => descSet.has(c.childId));

      if (parentInAnc && anyChildAnc) {
        specialVert.push({ e, stroke: T.edgeHighlightAnc, widthMul: 1.65 });
      } else if (parentIsActiveOrDesc && anyChildDesc) {
        specialVert.push({ e, stroke: T.edgeHighlightDesc, widthMul: 1.65 });
      } else if (e.waypoints && e.waypoints.length >= 2) {
        specialVert.push({ e, stroke: T.edgeDim, widthMul: 1 });
      } else {
        vertBase.push(e);
      }
    }

    const baseEdgeColor = (hasLineageHighlight || isMergedMode) ? T.edgeDim : T.edge;
    if (vertBase.length) {
      let hasSolid = false;
      for (const e of vertBase) {
        const busY = e.busY ?? ((e.topY + e.bottomY) / 2);
        eg.moveTo(e.trunkX, e.topY).lineTo(e.trunkX, busY);
        hasSolid = true;
        if (e.spanMax > e.spanMin) {
          eg.moveTo(e.spanMin, busY).lineTo(e.spanMax, busY);
        }
        for (const c of e.children) {
          if (c.relationship && c.relationship !== 'biological') {
            vertAdoptedBase.push({ x: c.x, busY, y: c.y });
          } else {
            eg.moveTo(c.x, busY).lineTo(c.x, c.y);
          }
        }
      }
      if (hasSolid) eg.stroke(strokeStyleOf(baseEdgeColor, lineWidth));
      if (vertAdoptedBase.length) {
        for (const c of vertAdoptedBase) {
          addDashedSegment(eg, c.x, c.busY, c.x, c.y, 6, 4);
        }
        eg.stroke(strokeStyleOf(baseEdgeColor, lineWidth));
      }
    }

    for (const { e, stroke, widthMul } of specialVert) {
      const lw = lineWidth * widthMul;
      if (e.waypoints && e.waypoints.length >= 2) {
        const nonBio = e.children.length === 1 && e.children[0].relationship && e.children[0].relationship !== 'biological';
        if (nonBio) addDashedPolyline(eg, e.waypoints, 6, 4);
        else traceGraphicsRoundedPolyline(eg, e.waypoints, 10);
        eg.stroke(strokeStyleOf(stroke, lw));
        continue;
      }
      const busY = e.busY ?? ((e.topY + e.bottomY) / 2);
      eg.moveTo(e.trunkX, e.topY).lineTo(e.trunkX, busY);
      if (e.spanMax > e.spanMin) {
        eg.moveTo(e.spanMin, busY).lineTo(e.spanMax, busY);
      }
      const adoptedDrops = [];
      for (const c of e.children) {
        if (c.relationship && c.relationship !== 'biological') adoptedDrops.push(c);
        else eg.moveTo(c.x, busY).lineTo(c.x, c.y);
      }
      eg.stroke(strokeStyleOf(stroke, lw));
      if (adoptedDrops.length) {
        for (const c of adoptedDrops) addDashedSegment(eg, c.x, busY, c.x, c.y, 6, 4);
        eg.stroke(strokeStyleOf(stroke, lw));
      }
    }

    const drawHorizBatch = (edges, colorCss, lw) => {
      if (!edges.length) return;
      const dashedSingle = [];
      const dashedDrops = [];
      let hasSolid = false;
      for (const e of edges) {
        const busX = e.busX ?? ((e.gutterMinX + e.gutterMaxX) / 2);
        if (e.children.length === 1) {
          const c = e.children[0];
          if (c.relationship && c.relationship !== 'biological') {
            dashedSingle.push({ e, c, busX });
          } else if (Math.abs(e.trunkY - c.y) < 1) {
            eg.moveTo(e.trunkX, e.trunkY).lineTo(c.x, c.y);
            hasSolid = true;
          } else {
            traceGraphicsRoundedPolyline(eg, [[e.trunkX, e.trunkY], [busX, e.trunkY], [busX, c.y], [c.x, c.y]], 9);
            hasSolid = true;
          }
          continue;
        }
        eg.moveTo(e.trunkX, e.trunkY).lineTo(busX, e.trunkY);
        hasSolid = true;
        if (e.spanMaxY > e.spanMinY) {
          eg.moveTo(busX, e.spanMinY).lineTo(busX, e.spanMaxY);
        }
        for (const c of e.children) {
          if (c.relationship && c.relationship !== 'biological') {
            dashedDrops.push({ busX, x: c.x, y: c.y });
          } else {
            eg.moveTo(busX, c.y).lineTo(c.x, c.y);
          }
        }
      }
      if (hasSolid) eg.stroke(strokeStyleOf(colorCss, lw));
      if (dashedSingle.length || dashedDrops.length) {
        for (const { e, c, busX } of dashedSingle) {
          if (Math.abs(e.trunkY - c.y) < 1) {
            addDashedSegment(eg, e.trunkX, e.trunkY, c.x, c.y, 6, 4);
          } else {
            addDashedPolyline(eg, [[e.trunkX, e.trunkY], [busX, e.trunkY], [busX, c.y], [c.x, c.y]], 6, 4);
          }
        }
        for (const d of dashedDrops) {
          addDashedSegment(eg, d.busX, d.y, d.x, d.y, 6, 4);
        }
        eg.stroke(strokeStyleOf(colorCss, lw));
      }
    };

    drawHorizBatch(horizBase, baseEdgeColor, lineWidth);
    drawHorizBatch(horizHiAnc, T.edgeHighlightAnc, lineWidth * 1.65);
    drawHorizBatch(horizHiDesc, T.edgeHighlightDesc, lineWidth * 1.65);

    for (const e of compassBridges) {
      this._buildCompassBridgeGraphics(eg, e, T, lineWidth, hasLineageHighlight, activeId, ancSet);
    }

    const batchedMarriages = [];
    const specialMarriages = [];
    for (const m of this.layout.marriageEdges) {
      if (m.vertical) {
        if (cullBox && (m.x + 30 < cullBox.minX || m.x - 30 > cullBox.maxX || Math.max(m.y1, m.y2) + 10 < cullBox.minY || Math.min(m.y1, m.y2) - 10 > cullBox.maxY)) continue;
        const isHi = hasLineageHighlight && (isHighlightedPerson(m.p1Id) || isHighlightedPerson(m.p2Id));
        if (!isHi && m.relationType !== 'divorced') batchedMarriages.push(m);
        else specialMarriages.push({ m, isHi });
        if (m.marriageYear || m.relationType === 'divorced') {
          this._marriagePillsData.push({ x: m.x, y: (m.y1 + m.y2) / 2, m, minScale: MARRIAGE_PILL_MIN_SCALE });
        }
        continue;
      }
      if (cullBox) {
        const minX = Math.min(m.x1, m.x2), maxX = Math.max(m.x1, m.x2);
        const minY = m.crossGen ? Math.min(m.y1, m.y2) : (m.arched ? Math.min(m.y1, m.archY) : m.y - 20);
        const maxY = m.crossGen ? Math.max(m.y1, m.y2) : (m.arched ? Math.max(m.y1, m.archY) + 10 : m.y + 20);
        if (maxX < cullBox.minX || minX > cullBox.maxX || maxY < cullBox.minY || minY > cullBox.maxY) continue;
      }
      const isHi = !isMergedMode && hasLineageHighlight && (isHighlightedPerson(m.p1Id) || isHighlightedPerson(m.p2Id));
      if (!isHi && m.relationType !== 'divorced' && !m.arched && !m.crossGen && !m.isLong) {
        batchedMarriages.push(m);
      } else {
        specialMarriages.push({ m, isHi });
      }
      if (!m.crossGen && !m.isLong && !m.arched && (m.marriageYear || m.relationType === 'divorced')) {
        this._marriagePillsData.push({ x: (m.x1 + m.x2) / 2, y: m.y - 12, m, minScale: 0.58 });
      }
    }

    if (batchedMarriages.length) {
      const mColor = (hasLineageHighlight || isMergedMode) ? T.edgeDim : T.edgeMarriage;
      for (const m of batchedMarriages) {
        if (m.vertical) eg.moveTo(m.x, m.y1).lineTo(m.x, m.y2);
        else eg.moveTo(m.x1, m.y).lineTo(m.x2, m.y);
      }
      eg.stroke(strokeStyleOf(mColor, 2.0));
    }

    for (const { m, isHi } of specialMarriages) {
      const mColor = isHi
        ? ((ancSet.has(m.p1Id) || ancSet.has(m.p2Id)) ? T.edgeHighlightAnc : T.edgeHighlightDesc)
        : ((hasLineageHighlight || isMergedMode) ? T.edgeDim : T.edgeMarriage);
      const lw = isHi ? 2.6 : 2.0;
      const isDiv = m.relationType === 'divorced';
      const dash = m.vertical ? 4 : 5;
      const gap = m.vertical ? 3 : 4;

      if (m.vertical) {
        if (isDiv) addDashedSegment(eg, m.x, m.y1, m.x, m.y2, dash, gap);
        else eg.moveTo(m.x, m.y1).lineTo(m.x, m.y2);
      } else if (m.arched) {
        const pts = [[m.x1, m.y1], [m.x1, m.archY], [m.x2, m.archY], [m.x2, m.y2]];
        if (isDiv) addDashedPolyline(eg, pts, dash, gap);
        else traceGraphicsRoundedPolyline(eg, pts, 9);
      } else if (m.crossGen) {
        const midY = (m.y1 + m.y2) / 2;
        if (isDiv) addDashedCubicBezier(eg, m.x1, m.y1, m.x1, midY, m.x2, midY, m.x2, m.y2, dash, gap);
        else eg.moveTo(m.x1, m.y1).bezierCurveTo(m.x1, midY, m.x2, midY, m.x2, m.y2);
      } else if (m.isLong) {
        const archY = m.y + CARD_H / 2 + 12;
        const pts = [[m.x1, m.y], [m.x1 + 8, m.y], [m.x1 + 8, archY], [m.x2 - 8, archY], [m.x2 - 8, m.y], [m.x2, m.y]];
        if (isDiv) addDashedPolyline(eg, pts, dash, gap);
        else {
          eg.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) eg.lineTo(pts[i][0], pts[i][1]);
        }
      } else {
        if (isDiv) addDashedSegment(eg, m.x1, m.y, m.x2, m.y, dash, gap);
        else eg.moveTo(m.x1, m.y).lineTo(m.x2, m.y);
      }
      eg.stroke(strokeStyleOf(mColor, lw));
    }

    if (isMergedMode) {
      this._buildConnectionOverlayGraphics(cg, this.layout.connectionOverlay, T, lineWidth);
    }
  }

  _buildCompassBridgeGraphics(g, e, T, lineWidth, hasLineageHighlight, activeId, ancSet) {
    const parentInAnc = e.parentIds.some((pid) => ancSet.has(pid));
    const focusIsAncOrSel = e.focusId === activeId || ancSet.has(e.focusId);
    const anySibSel = e.siblings.some((s) => s.childId === activeId);
    const bridgeHi = hasLineageHighlight && (parentInAnc && (focusIsAncOrSel || anySibSel));

    const strokeMain = bridgeHi
      ? T.edgeHighlightAnc
      : (hasLineageHighlight ? T.edgeDim : T.edgeMarriage);
    const lwMain = lineWidth * (bridgeHi ? 1.65 : 1.15);

    if (e.westEdgeX !== null || e.eastEdgeX !== null) {
      const isDiv = e.westEdgeX !== null && e.eastEdgeX !== null && e.relationType === 'divorced';
      let pts;
      if (e.westEdgeX !== null && e.eastEdgeX !== null) {
        pts = [
          [e.westEdgeX, e.parentY],
          [e.westTurnX, e.parentY],
          [e.westTurnX, e.bridgeY],
          [e.eastTurnX, e.bridgeY],
          [e.eastTurnX, e.parentY],
          [e.eastEdgeX, e.parentY],
        ];
      } else if (e.westEdgeX !== null) {
        pts = [[e.westEdgeX, e.parentY], [e.westTurnX, e.parentY], [e.westTurnX, e.bridgeY], [e.focusX, e.bridgeY]];
      } else {
        pts = [[e.eastEdgeX, e.parentY], [e.eastTurnX, e.parentY], [e.eastTurnX, e.bridgeY], [e.focusX, e.bridgeY]];
      }
      if (isDiv) addDashedPolyline(g, pts, 5, 4);
      else traceGraphicsRoundedPolyline(g, pts, 9);
      g.stroke(strokeStyleOf(strokeMain, lwMain));
    }

    const focusDropHi = hasLineageHighlight && (parentInAnc && focusIsAncOrSel);
    const focusColor = focusDropHi ? T.edgeHighlightAnc : (hasLineageHighlight ? T.edgeDim : T.edge);
    const focusLw = lineWidth * (focusDropHi ? 1.65 : 1.05);
    if (e.focusRelationship && e.focusRelationship !== 'biological') {
      addDashedSegment(g, e.focusX, e.bridgeY, e.focusX, e.focusTopY, 6, 4);
    } else {
      g.moveTo(e.focusX, e.bridgeY).lineTo(e.focusX, e.focusTopY);
    }
    g.stroke(strokeStyleOf(focusColor, focusLw));

    if (e.siblings.length) {
      const sibHi = hasLineageHighlight && (anySibSel || (parentInAnc && e.siblings.some((s) => ancSet.has(s.childId))));
      const sibColor = sibHi ? T.edgeHighlightAnc : (hasLineageHighlight ? T.edgeDim : T.edge);
      const sibLw = lineWidth * (sibHi ? 1.5 : 1.0);
      let minSX = e.focusX, maxSX = e.focusX;
      for (const s of e.siblings) {
        if (s.x < minSX) minSX = s.x;
        if (s.x > maxSX) maxSX = s.x;
      }
      g.moveTo(e.focusX, e.bridgeY).lineTo(e.focusX, e.sibBusY);
      if (maxSX > minSX) g.moveTo(minSX, e.sibBusY).lineTo(maxSX, e.sibBusY);
      const nonBioSibs = [];
      for (const s of e.siblings) {
        if (s.relationship && s.relationship !== 'biological') nonBioSibs.push(s);
        else g.moveTo(s.x, e.sibBusY).lineTo(s.x, s.bottomY);
      }
      g.stroke(strokeStyleOf(sibColor, sibLw));
      if (nonBioSibs.length) {
        for (const s of nonBioSibs) addDashedSegment(g, s.x, e.sibBusY, s.x, s.bottomY, 6, 4);
        g.stroke(strokeStyleOf(sibColor, sibLw));
      }
    }

    if (e.westEdgeX !== null && e.eastEdgeX !== null && (e.marriageYear || e.relationType === 'divorced')) {
      this._marriagePillsData.push({ x: e.focusX, y: e.bridgeY, m: e, minScale: COMPASS_YEAR_MIN_SCALE });
    }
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

  _buildConnectionOverlayGraphics(g, ov, T, lineWidth) {
    if (!ov) return;
    const CT = T.connect;
    const showShortest = this.connectLayer === 'both' || this.connectLayer === 'shortest';
    const showBlood = this.connectLayer === 'both' || this.connectLayer === 'blood';
    const baseLw = Math.max(2.6, Math.min(4.2, lineWidth * 2.0));

    if (showBlood && ov.bloodSegments?.length) {
      let hasSec = false;
      for (const seg of ov.bloodSegments) {
        if (seg.isClosest) continue;
        addDashedPolyline(g, seg.pts, 7, 5);
        hasSec = true;
      }
      if (hasSec) g.stroke(strokeStyleOf(CT.bloodSecondary, baseLw * 0.72));

      const bloodDual = [];
      const bloodSingle = [];
      for (const seg of ov.bloodSegments) {
        if (!seg.isClosest) continue;
        if (seg.alsoShortest && showShortest) bloodDual.push(seg);
        else bloodSingle.push(seg);
      }
      if (bloodSingle.length) {
        for (const seg of bloodSingle) traceGraphicsRoundedPolyline(g, seg.pts, 10);
        g.stroke(strokeStyleOf(CT.bloodGlow, baseLw * 2.5));
        for (const seg of bloodSingle) traceGraphicsRoundedPolyline(g, seg.pts, 10);
        g.stroke(strokeStyleOf(CT.blood, baseLw * 1.05));
      }
      if (bloodDual.length) {
        for (const seg of bloodDual) traceGraphicsRoundedPolyline(g, seg.pts, 10);
        g.stroke(strokeStyleOf(CT.bloodGlow, baseLw * 3.0));
        for (const seg of bloodDual) traceGraphicsRoundedPolyline(g, seg.pts, 10);
        g.stroke(strokeStyleOf(CT.blood, baseLw * 1.65));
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
        for (const seg of shortNonDualSec) traceGraphicsRoundedPolyline(g, seg.pts, 10);
        g.stroke(strokeStyleOf(CT.shortestGlow, baseLw * 2.7));
        for (const seg of shortNonDualSec) addDashedPolyline(g, seg.pts, 8, 4);
        g.stroke(strokeStyleOf(CT.shortest, baseLw * 0.85));
      }
      if (shortNonDualPrimary.length) {
        for (const seg of shortNonDualPrimary) traceGraphicsRoundedPolyline(g, seg.pts, 10);
        g.stroke(strokeStyleOf(CT.shortestGlow, baseLw * 2.7));
        for (const seg of shortNonDualPrimary) traceGraphicsRoundedPolyline(g, seg.pts, 10);
        g.stroke(strokeStyleOf(CT.shortest, baseLw * 1.15));
      }
      if (shortDual.length) {
        for (const seg of shortDual) traceGraphicsRoundedPolyline(g, seg.pts, 10);
        g.stroke(strokeStyleOf(CT.shortest, Math.max(1.8, baseLw * 0.68)));
      }
      for (const seg of ov.shortestSegments) {
        if (seg.isPrimaryPair) {
          const mid = this._polylineMidpoint(seg.pts);
          if (mid) {
            this._connStepMarkers.push({ x: mid[0], y: mid[1], isPartner: seg.edgeType === 'partner' });
          }
        }
      }
    }
  }

  // =========================================================================
  // GPU-ACCELERATED FAN CHART RENDERER
  // =========================================================================

  _drawFanPortraitCircle(ctx, p, cx, cy, r, T, borderColor = null, borderW = 1.2) {
    const size = r * 2;
    const sp = p.thumb_url ? this.portraitAtlas.getCircleSpriteCanvas(p.thumb_url) : null;
    if (sp) {
      ctx.drawImage(sp.canvas, sp.ix, sp.iy, sp.isize, sp.isize, cx - r, cy - r, size, size);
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

  _ensureFanTexture(T) {
    const fan = this.layout?.fan;
    if (!fan || !this.graph) return null;
    const b = this.layout.bounds;
    const pad = 48;
    const minX = Math.floor(b.minX - pad);
    const minY = Math.floor(b.minY - pad);
    const worldW = Math.ceil((b.maxX + pad) - minX);
    const worldH = Math.ceil((b.maxY + pad) - minY);
    const maxDim = this._useMipmaps ? 3072 : 2048;
    const bakeScale = Math.min(1.8, Math.max(1.25, this.dpr * 1.15), maxDim / Math.max(worldW, worldH, 1));
    const key = `${this.themeName}|${this.selectedId || ''}|${this.focusId || ''}|${Math.round(bakeScale * 100)}|${worldW}x${worldH}|${this._useMipmaps ? 1 : 0}`;

    if (!this._fanCacheDirty && this._fanCacheTexture && this._fanCacheKey === key) {
      return this._fanCacheMeta;
    }

    const pixW = Math.max(1, Math.ceil(worldW * bakeScale));
    const pixH = Math.max(1, Math.ceil(worldH * bakeScale));
    const sizeChanged = !this._fanCacheCanvas || this._fanCacheCanvas.width !== pixW || this._fanCacheCanvas.height !== pixH;

    if (sizeChanged) {
      this._destroyFanCache();
      this._fanCacheCanvas = createOffscreenCanvas(pixW, pixH);
    }

    const fctx = this._fanCacheCanvas.getContext('2d');
    fctx.setTransform(1, 0, 0, 1, 0, 0);
    fctx.clearRect(0, 0, pixW, pixH);
    fctx.setTransform(bakeScale, 0, 0, bakeScale, -minX * bakeScale, -minY * bakeScale);
    this._bakeFanVectorToCanvas(fctx, T);

    if (!this._fanCacheSource) {
      this._fanCacheSource = new CanvasSource({
        resource: this._fanCacheCanvas,
        resolution: 1,
        scaleMode: 'linear',
        autoGenerateMipmaps: this._useMipmaps,
        mipmapFilter: this._useMipmaps ? 'linear' : 'nearest',
        alphaMode: 'premultiply-alpha-on-upload',
      });
      this._fanCacheTexture = new Texture({ source: this._fanCacheSource });
    } else {
      this._fanCacheSource.update();
    }

    this._fanCacheKey = key;
    this._fanCacheDirty = false;
    this._fanCacheMeta = {
      texture: this._fanCacheTexture,
      minX,
      minY,
      worldW,
      worldH,
      pixW,
      pixH,
      bakeScale,
    };
    return this._fanCacheMeta;
  }

  _scheduleFanDetailRefresh() {
    if (this._fanDetailTimer || this._destroyed) return;
    this._fanDetailTimer = setTimeout(() => {
      this._fanDetailTimer = null;
      if (!this._destroyed && this.layout?.kind === 'fan') {
        this.requestRender();
      }
    }, 90);
  }

  _ensureFanDetailTexture(T, baseMeta) {
    const fan = this.layout?.fan;
    if (!fan || !this.graph || !baseMeta) return null;
    const effScale = this.cam.scale * this.dpr;
    if (effScale <= baseMeta.bakeScale * 1.22) {
      return null;
    }

    const halfW = (this.width / 2) / this.cam.scale;
    const halfH = (this.height / 2) / this.cam.scale;
    const vMinX = this.cam.x - halfW;
    const vMaxX = this.cam.x + halfW;
    const vMinY = this.cam.y - halfH;
    const vMaxY = this.cam.y + halfH;

    const fb = this.layout.bounds;
    const pad = 48;
    const fMinX = fb.minX - pad;
    const fMaxX = fb.maxX + pad;
    const fMinY = fb.minY - pad;
    const fMaxY = fb.maxY + pad;

    // Viewport doesn't intersect fan at all
    if (vMaxX < fMinX || vMinX > fMaxX || vMaxY < fMinY || vMinY > fMaxY) return null;

    // Clamp required coverage to the actual fan bounds so reaching the edge NEVER causes cache thrashing!
    const needMinX = Math.max(fMinX, vMinX);
    const needMaxX = Math.min(fMaxX, vMaxX);
    const needMinY = Math.max(fMinY, vMinY);
    const needMaxY = Math.min(fMaxY, vMaxY);

    const maxDim = this._useMipmaps ? 2048 : 1536;
    const targetScale = Math.min(7.8, Math.max(2.0, Math.ceil(effScale * 4) / 4));
    const stateKey = `${this.themeName}|${this.selectedId || ''}|${this.focusId || ''}|${this._useMipmaps ? 1 : 0}`;

    const cur = this._fanDetailMeta;
    const curCovers = !!(
      !this._fanCacheDirty &&
      cur &&
      this._fanDetailKey === stateKey &&
      needMinX >= cur.minX - 0.5 &&
      needMaxX <= cur.maxX + 0.5 &&
      needMinY >= cur.minY - 0.5 &&
      needMaxY <= cur.maxY + 0.5
    );
    if (curCovers && cur.bakeScale >= effScale * 0.85 && cur.bakeScale <= effScale * 1.45) {
      return cur;
    }

    // During active pan/zoom/animation, avoid blocking frames with rapid re-bakes:
    // keep the existing detail tile if it still covers the viewport, or fall back to
    // the 60 FPS base fan sprite while motion continues, then snap razor-sharp 110ms after pause!
    const now = performance.now();
    const isMoving = this.isDragging || this.pointers.size >= 2 || !!this.anim || !!this.inertia;
    if (isMoving) {
      this._scheduleFanDetailRefresh();
      return curCovers ? cur : null;
    }

    // Add generous 50% pan margin around viewport (clamped to fan bounds & maxDim)
    const marginX = halfW * 0.85;
    const marginY = halfH * 0.85;
    const minX = Math.max(fMinX, Math.floor(vMinX - marginX));
    const maxX = Math.min(fMaxX, Math.ceil(vMaxX + marginX));
    const minY = Math.max(fMinY, Math.floor(vMinY - marginY));
    const maxY = Math.min(fMaxY, Math.ceil(vMaxY + marginY));
    const worldW = Math.max(1, maxX - minX);
    const worldH = Math.max(1, maxY - minY);
    const bakeScale = Math.min(targetScale, maxDim / Math.max(worldW, worldH, 1));
    if (bakeScale <= baseMeta.bakeScale * 1.12) return null;

    const pixW = Math.max(1, Math.ceil(worldW * bakeScale));
    const pixH = Math.max(1, Math.ceil(worldH * bakeScale));
    const sizeChanged = !this._fanDetailCanvas || this._fanDetailCanvas.width !== pixW || this._fanDetailCanvas.height !== pixH;
    if (sizeChanged) {
      this._destroyFanDetailCache();
      this._fanDetailCanvas = createOffscreenCanvas(pixW, pixH);
    }

    const dctx = this._fanDetailCanvas.getContext('2d');
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.clearRect(0, 0, pixW, pixH);
    dctx.setTransform(bakeScale, 0, 0, bakeScale, -minX * bakeScale, -minY * bakeScale);
    this._bakeFanVectorToCanvas(dctx, T, { minX, maxX, minY, maxY });

    if (!this._fanDetailSource) {
      this._fanDetailSource = new CanvasSource({
        resource: this._fanDetailCanvas,
        resolution: 1,
        scaleMode: 'linear',
        autoGenerateMipmaps: false,
        alphaMode: 'premultiply-alpha-on-upload',
      });
      this._fanDetailTexture = new Texture({ source: this._fanDetailSource });
    } else {
      this._fanDetailSource.update();
    }

    this._fanDetailLastBakeMs = now;
    this._fanDetailKey = stateKey;
    this._fanDetailMeta = {
      texture: this._fanDetailTexture,
      minX,
      maxX,
      minY,
      maxY,
      worldW,
      worldH,
      pixW,
      pixH,
      bakeScale,
    };
    return this._fanDetailMeta;
  }

  _bakeFanVectorToCanvas(ctx, T, cullBox = null) {
    const fan = this.layout?.fan;
    if (!fan || !this.graph) return;
    const FT = T.fan;
    const activeId = this.selectedId;
    const hasLineageHighlight = !!activeId;
    const ancSet = this.lineage.ancestors;
    const descSet = this.lineage.descendants;
    const uiSheet = this._ensureUiSheet();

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

    const emptyWedges = [];
    const highlightedOverlays = [];
    const strokeLw = 1.0;

    for (const ring of fan.rings) {
      const g = ring.gen;
      const isOdd = g % 2 === 1;
      for (const w of ring.wedges) {
        if (cullBox && (w._maxX < cullBox.minX || w._minX > cullBox.maxX || w._maxY < cullBox.minY || w._minY > cullBox.maxY)) {
          continue;
        }
        const p = w.personId ? this.graph.personById.get(w.personId) : null;
        if (!p) {
          emptyWedges.push(w);
          continue;
        }
        const isSelected = p.id === activeId;
        const isInLineage = isSelected || ancSet.has(p.id) || descSet.has(p.id);
        const isDimmed = hasLineageHighlight && !isInLineage;

        if (isDimmed) ctx.globalAlpha = 0.36;

        ctx.beginPath();
        ctx.arc(0, 0, w.rOut, w.a0, w.a1);
        ctx.arc(0, 0, w.rIn, w.a1, w.a0, true);
        ctx.closePath();

        let fillColor, strokeColor;
        if (isSelected) {
          fillColor = FT.selectedFill;
          strokeColor = FT.selectedStroke;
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

        this._drawFanWedgeContent(ctx, w, p, T, 1.0);

        if (isDimmed) ctx.globalAlpha = 1;
        if (isSelected) highlightedOverlays.push({ w, isSelected: true });
      }
    }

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
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    ctx.strokeStyle = FT.divider;
    ctx.lineWidth = 1.6;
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

    for (const { w } of highlightedOverlays) {
      ctx.beginPath();
      ctx.arc(0, 0, w.rOut, w.a0, w.a1);
      ctx.arc(0, 0, w.rIn, w.a1, w.a0, true);
      ctx.closePath();
      ctx.strokeStyle = FT.selectedStroke;
      ctx.lineWidth = 2.8;
      ctx.stroke();
    }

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

    const fp = this.graph.personById.get(fan.centerNode.personId);
    const centerInCull = !cullBox || (
      fan.centerRadius + 30 >= cullBox.minX && -(fan.centerRadius + 30) <= cullBox.maxX &&
      fan.centerRadius + 30 >= cullBox.minY && -(fan.centerRadius + 30) <= cullBox.maxY
    );
    if (fp && centerInCull) {
      const isSelected = fp.id === activeId;
      const R = fan.centerRadius;
      const ms = isSelected ? uiSheet.fanCenterHover : uiSheet.fanCenterNormal;
      ctx.drawImage(ms.canvas, -ms.half, -ms.half, ms.size, ms.size);

      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? FT.selectedFill : FT.centerBg;
      ctx.fill();
      ctx.strokeStyle = isSelected ? FT.selectedStroke : FT.centerRing;
      ctx.lineWidth = isSelected ? 3.2 : 2.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, R - 4.5, 0, Math.PI * 2);
      ctx.strokeStyle = T.cardBorder;
      ctx.lineWidth = 0.8;
      ctx.stroke();

      this._drawFanPortraitCircle(ctx, fp, 0, -17, 31, T, isSelected ? FT.selectedStroke : FT.centerRing, 1.8);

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
        this._drawFanPortraitCircle(ctx, p, px, py, pr, T, accent, 1.5);
      }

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
      const showLife = !!life;
      ctx.fillText(this.textCache.truncate(ctx, nameFont, p.display_name, radialLen), anchorX, showLife ? -4.8 : 0);
      if (showLife) {
        const lifeFont = `500 8.2px ${FONT_STACK}`;
        ctx.fillStyle = T.textSecondary;
        ctx.font = lifeFont;
        ctx.fillText(this.textCache.truncate(ctx, lifeFont, life, radialLen), anchorX, 5.2);
      }
    } else {
      const nameFont = `600 8.8px ${FONT_STACK}`;
      const label = life ? `${p.display_name} (${p.birth_year || p.death_year || ''})` : p.display_name;
      ctx.fillStyle = T.textPrimary;
      ctx.font = nameFont;
      ctx.fillText(this.textCache.truncate(ctx, nameFont, label, radialLen), anchorX, 0);
    }
    ctx.restore();
  }

  _updateFanScene(T) {
    const fan = this.layout?.fan;
    if (!fan || !this.graph) return;

    const meta = this._ensureFanTexture(T);
    if (meta) {
      if (this.fanStaticSprite.texture !== meta.texture) {
        this.fanStaticSprite.texture = meta.texture;
      }
      this.fanStaticSprite.position.set(meta.minX, meta.minY);
      this.fanStaticSprite.scale.set(meta.worldW / meta.pixW, meta.worldH / meta.pixH);
    }

    const detail = this._ensureFanDetailTexture(T, meta);
    if (detail) {
      this.fanDetailSprite.visible = true;
      this.fanStaticSprite.visible = false;
      if (this.fanDetailSprite.texture !== detail.texture) {
        this.fanDetailSprite.texture = detail.texture;
      }
      this.fanDetailSprite.position.set(detail.minX, detail.minY);
      this.fanDetailSprite.scale.set(detail.worldW / detail.pixW, detail.worldH / detail.pixH);
    } else {
      this.fanStaticSprite.visible = true;
      if (this.fanDetailSprite.visible) this.fanDetailSprite.visible = false;
    }

    const hov = this.hoveredNode;
    const hKey = hov ? `${this.themeName}|${hov.key || ''}|${hov.isFanCenter ? 1 : 0}` : '';
    if (hKey !== this._lastFanHoverKey) {
      this._lastFanHoverKey = hKey;
      const hg = this.fanHoverGraphics;
      hg.clear();
      if (hov) {
        const FT = T.fan;
        if (hov.isFanCenter) {
          hg.circle(0, 0, fan.centerRadius).stroke(strokeStyleOf(FT.hoverStroke, 2.8));
        } else if (hov.rOut > 0 && hov.personId) {
          const fillCss = this.themeName === 'dark' ? 'rgba(255, 255, 255, 0.06)' : 'rgba(47, 111, 109, 0.07)';
          hg.arc(0, 0, hov.rOut, hov.a0, hov.a1)
            .arc(0, 0, hov.rIn, hov.a1, hov.a0, true)
            .closePath()
            .fill(fillStyleOf(fillCss))
            .stroke(strokeStyleOf(FT.hoverStroke, 2.4));
        }
      }
    }
  }

  // =========================================================================
  // GPU-RESIDENT 2-LOD CARD SPRITE BAKING (Skeleton < 0.16, Full Card 4-Tier Density Ladder >= 0.16)
  // =========================================================================

  _canRasterize(rasterBudget, isPriority) {
    if (!rasterBudget) return true;
    if (rasterBudget.strictCap && rasterBudget.count >= rasterBudget.maxCount) {
      rasterBudget.needsMore = true;
      return false;
    }
    if (isPriority) return true;
    if (rasterBudget.count < rasterBudget.minCount) return true;
    if (rasterBudget.count < rasterBudget.maxCount && (performance.now() - rasterBudget.t0) < rasterBudget.maxMs) {
      return true;
    }
    rasterBudget.needsMore = true;
    return false;
  }

  _lod0TextureFor(n, p, T, isSelected, isFocus, hasFocusBadge, isActiveLca, isActiveShort, isActiveBlood, uiSheet) {
    const sexKey = p.sex === 'M' ? 'M' : (p.sex === 'F' ? 'F' : 'U');
    let k;
    if (hasFocusBadge) k = `cmp_${n.focusIndex % T.connect.focusPalette.length}`;
    else if (isActiveLca) k = n.isSharedAllLca ? 'lca_all' : 'lca';
    else if (isSelected) k = `sel_${sexKey}`;
    else if (isActiveShort) k = 'path_short';
    else if (isActiveBlood) k = 'path_blood';
    else if (isFocus) k = `focus_${sexKey}`;
    else k = sexKey;
    return uiSheet.lod0.textures[k] || uiSheet.lod0.textures.U;
  }

  _selectCardTier(scale) {
    const eff = scale * this.dpr;
    if (!this._useMipmaps) {
      if (eff > 1.70) return 'high';
      return 'mid';
    }
    if (eff > 4.05) return 'ultra';
    if (eff > 2.15) return 'super';
    if (eff > 1.22) return 'high';
    return 'mid';
  }

  _ensureCardAtlasForTier(tier) {
    const dpr = this.dpr;
    const useMip = this._useMipmaps;
    const cfg = `${dpr}|${useMip ? 1 : 0}`;

    if (tier === 'mid') {
      const padX = 12, padTop = 10, padBot = 14;
      const cw = CARD_W + padX * 2;
      const ch = CARD_H + padTop + padBot;
      const sc = useMip ? 1.16 : (dpr > 1 ? 0.92 : 0.65);
      const slotW = Math.ceil(cw * sc);
      const slotH = Math.ceil(ch * sc);
      if (!this._cardAtlasMid || this._cardAtlasMidCfg !== cfg) {
        if (this._cardAtlasMid) this._cardAtlasMid.destroy();
        const targetW = useMip ? 1024 : 512;
        const targetH = 512;
        const cols = Math.max(1, Math.floor(targetW / (slotW + 4)));
        const rows = Math.max(1, Math.floor(targetH / (slotH + 4)));
        const maxPages = Math.ceil(MID_ATLAS_CAP / (cols * rows));
        this._cardAtlasMid = new GpuSpriteAtlas(slotW, slotH, {
          gutter: 4, cols, rows, maxPages, useMipmaps: useMip,
        });
        this._cardAtlasMidCfg = cfg;
      }
      return { atlas: this._cardAtlasMid, sc, padX, padTop, padBot, cw, ch, bakeNormalShadow: true };
    }

    if (tier === 'high') {
      const padX = 12, padTop = 10, padBot = 14;
      const cw = CARD_W + padX * 2;
      const ch = CARD_H + padTop + padBot;
      const sc = 2.0;
      const slotW = Math.ceil(cw * sc);
      const slotH = Math.ceil(ch * sc);
      if (!this._cardAtlasHigh || this._cardAtlasHighCfg !== cfg) {
        if (this._cardAtlasHigh) this._cardAtlasHigh.destroy();
        const cols = Math.max(1, Math.floor(1024 / (slotW + 4)));
        const rows = Math.max(1, Math.floor(1024 / (slotH + 4)));
        const maxPages = Math.ceil(96 / (cols * rows));
        this._cardAtlasHigh = new GpuSpriteAtlas(slotW, slotH, {
          gutter: 4, cols, rows, maxPages, useMipmaps: useMip,
        });
        this._cardAtlasHighCfg = cfg;
      }
      return { atlas: this._cardAtlasHigh, sc, padX, padTop, padBot, cw, ch, bakeNormalShadow: true };
    }

    if (tier === 'super') {
      // Tight-padded 3.85x sprite (894x332 -> 1x3 = 3 cards per 1024x1024 page, 4 MB):
      // 1:1 sharp at 100% on DPR 3, up to 200% on DPR 2, and all the way to 260% on DPR 1!
      const padX = 2, padTop = 2, padBot = 2;
      const cw = CARD_W + padX * 2;
      const ch = CARD_H + padTop + padBot;
      const sc = 3.85;
      const slotW = Math.ceil(cw * sc);
      const slotH = Math.ceil(ch * sc);
      if (!this._cardAtlasSuper || this._cardAtlasSuperCfg !== cfg) {
        if (this._cardAtlasSuper) this._cardAtlasSuper.destroy();
        const cols = Math.max(1, Math.floor(1024 / (slotW + 4)));
        const rows = Math.max(1, Math.floor(1024 / (slotH + 4)));
        const maxPages = Math.ceil(36 / (cols * rows));
        this._cardAtlasSuper = new GpuSpriteAtlas(slotW, slotH, {
          gutter: 4, cols, rows, maxPages, useMipmaps: useMip,
        });
        this._cardAtlasSuperCfg = cfg;
      }
      return { atlas: this._cardAtlasSuper, sc, padX, padTop, padBot, cw, ch, bakeNormalShadow: false };
    }

    // tier === 'ultra': tight-fit per-card LRU at exact 260% native pixel density (5.2x on DPR 2, 7.0x on DPR 2.625, 7.8x on DPR 3)
    const padX = 2, padTop = 2, padBot = 2;
    const cw = CARD_W + padX * 2;
    const ch = CARD_H + padTop + padBot;
    const sc = Math.min(7.8, Math.max(5.2, Math.ceil(dpr * 2.6 * 2) / 2));
    const slotW = Math.ceil(cw * sc);
    const slotH = Math.ceil(ch * sc);
    if (!this._cardAtlasUltra || this._cardAtlasUltraCfg !== cfg) {
      if (this._cardAtlasUltra) this._cardAtlasUltra.destroy();
      this._cardAtlasUltra = new GpuCardTileLRU(slotW, slotH, {
        maxEntries: 16,
        useMipmaps: false,
      });
      this._cardAtlasUltraCfg = cfg;
    }
    return { atlas: this._cardAtlasUltra, sc, padX, padTop, padBot, cw, ch, bakeNormalShadow: false };
  }

  _peekFallbackCardSprite(tier, baseKey, isElevated) {
    const keyNoShadow = `${baseKey}|0`;
    const keyWithShadow = `${baseKey}|${isElevated ? 0 : 1}`;
    const order = tier === 'ultra'
      ? [
        [this._cardAtlasSuper, keyNoShadow],
        [this._cardAtlasHigh, keyWithShadow],
        [this._cardAtlasMid, keyWithShadow],
      ]
      : tier === 'super'
        ? [
          [this._cardAtlasHigh, keyWithShadow],
          [this._cardAtlasMid, keyWithShadow],
          [this._cardAtlasUltra, keyNoShadow],
        ]
        : tier === 'high'
          ? [
            [this._cardAtlasMid, keyWithShadow],
            [this._cardAtlasSuper, keyNoShadow],
          ]
          : [
            [this._cardAtlasHigh, keyWithShadow],
          ];
    for (let i = 0; i < order.length; i++) {
      const [a, k] = order[i];
      if (!a) continue;
      const hit = a.peek(k);
      if (hit) return hit;
    }
    return null;
  }

  _getCardSprite(n, p, T, bgColor, borderColor, borderW, isFocus, isElevated, uiSheet, rasterBudget, isPriority, tier) {
    const spec = this._ensureCardAtlasForTier(tier);
    const { atlas, sc, padX, padTop, cw, ch, bakeNormalShadow } = spec;
    const bakeShadow = bakeNormalShadow && !isElevated;

    const baseKey = `${p.id}|${this.themeName}|${bgColor}|${borderColor}|${borderW}|${isFocus ? 1 : 0}|${n.isDuplicate ? 1 : 0}`;
    const key = `${baseKey}|${bakeShadow ? 1 : 0}`;
    let entry = atlas.get(key);
    if (entry) return entry;

    if (!this._canRasterize(rasterBudget, isPriority)) {
      return this._peekFallbackCardSprite(tier, baseKey, isElevated);
    }
    if (rasterBudget) rasterBudget.count++;

    entry = atlas.allocate(key);
    const cctx = entry.ctx;
    cctx.save();
    cctx.setTransform(sc, 0, 0, sc, entry.sx + padX * sc, entry.sy + padTop * sc);

    if (bakeShadow && uiSheet.cardNormalStamp) {
      const sh = uiSheet.cardNormalStamp;
      cctx.drawImage(sh.canvas, -sh.padX, -sh.padTop, sh.w, sh.h);
    }

    const accent = p.sex === 'M' ? T.male : (p.sex === 'F' ? T.female : T.other);
    const soft = p.sex === 'M' ? T.maleSoft : (p.sex === 'F' ? T.femaleSoft : T.otherSoft);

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
    const cx = avatarX + avatarR;
    const cy = avatarY + avatarR;
    const ps = this._getPersonStrings(p);

    cctx.beginPath();
    cctx.arc(cx, cy, avatarR, 0, Math.PI * 2);
    cctx.fillStyle = soft;
    cctx.fill();
    cctx.fillStyle = accent;
    cctx.font = `700 ${Math.max(10, Math.round(avatarR * 0.64))}px ${FONT_STACK}`;
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';
    cctx.fillText(ps.initials, cx, cy + 0.5);
    cctx.beginPath();
    cctx.arc(cx, cy, avatarR, 0, Math.PI * 2);
    cctx.strokeStyle = isFocus ? T.cardBorderFocus : T.cardBorder;
    cctx.lineWidth = isFocus ? 1.8 : 1.05;
    cctx.stroke();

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
    entry.hasBakedShadow = bakeShadow;
    return entry;
  }

  // =========================================================================
  // GPU PILL TEXTURE HELPERS
  // =========================================================================

  _getExpandPillEntry(label, isHover, T, hiRes = false) {
    const atlas = this._ensurePillAtlas(hiRes);
    const key = `exp|${isHover ? 1 : 0}|${label}`;
    const cached = atlas.get(key);
    if (cached) return cached;

    const font = `600 9.5px ${FONT_STACK}`;
    const w = Math.max(32, Math.ceil(this.textCache.measureWidth(this._measureCtx, font, label) + 12));
    const h = 18;
    const pad = 2;
    return atlas.getOrCreate(key, w + pad * 2, h + pad * 2, this._worldPillScale(hiRes), (ctx) => {
      roundRectPath(ctx, pad, pad, w, h, 9);
      ctx.fillStyle = isHover ? T.expandHoverBg : T.expandBg;
      ctx.fill();
      ctx.strokeStyle = isHover ? T.expandHoverBg : T.expandBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = isHover ? T.expandHoverText : T.textSecondary;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pad + w / 2, pad + h / 2 + 0.5);
    });
  }

  _getMarriagePillEntry(m, T, hiRes = false) {
    const label = m.relationType === 'divorced'
      ? (m.marriageYear ? `×${m.marriageYear}` : '×')
      : `${m.marriageYear}`;
    const atlas = this._ensurePillAtlas(hiRes);
    const key = `mar|${label}`;
    const cached = atlas.get(key);
    if (cached) return cached;

    const font = `600 9.5px ${FONT_STACK}`;
    const tw = this.textCache.measureWidth(this._measureCtx, font, label);
    const pw = Math.ceil(tw + 8);
    const ph = 14;
    const pad = 2;
    return atlas.getOrCreate(key, pw + pad * 2, ph + pad * 2, this._worldPillScale(hiRes), (ctx) => {
      roundRectPath(ctx, pad, pad, pw, ph, 7);
      ctx.fillStyle = T.pillYearBg;
      ctx.fill();
      ctx.strokeStyle = T.pillYearBorder;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = T.textSecondary;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pad + pw / 2, pad + ph / 2 + 0.5);
    });
  }

  _getSectionPillEntry(text, tone, T, hiRes = false) {
    const atlas = this._ensurePillAtlas(hiRes);
    const key = `sec|${tone}|${text}`;
    const cached = atlas.get(key);
    if (cached) return cached;

    const palette = T.sectionPills[tone] || T.sectionPills.neutral;
    const font = `600 11.5px ${FONT_STACK}`;
    const tw = this.textCache.measureWidth(this._measureCtx, font, text);
    const pw = Math.ceil(tw + 18);
    const ph = 22;
    const pad = 2;
    return atlas.getOrCreate(key, pw + pad * 2, ph + pad * 2, this._worldPillScale(hiRes), (ctx) => {
      roundRectPath(ctx, pad, pad, pw, ph, 11);
      ctx.fillStyle = palette.bg;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = palette.text;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, pad + pw / 2, pad + ph / 2 + 0.5);
    });
  }

  _getGenLabelEntry(label, withBorder, T) {
    const atlas = this._ensurePillAtlas();
    const key = `gen|${withBorder ? 1 : 0}|${label}`;
    const cached = atlas.get(key);
    if (cached) return cached;

    const font = `600 10.5px ${FONT_STACK}`;
    const tw = this.textCache.measureWidth(this._measureCtx, font, label);
    const pw = Math.ceil(tw + (withBorder ? 14 : 12));
    const ph = 20;
    const pad = 2;
    return atlas.getOrCreate(key, pw + pad * 2, ph + pad * 2, this.dpr, (ctx) => {
      roundRectPath(ctx, pad, pad, pw, ph, 6);
      ctx.fillStyle = T.minimapBg;
      ctx.fill();
      if (withBorder) {
        ctx.strokeStyle = T.minimapBorder;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.fillStyle = T.genText;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pad + pw / 2, pad + ph / 2 + (withBorder ? 0.5 : 0));
    });
  }

  _getFocusBadgeEntry(focusIndex, focusColor, compact, T, hiRes = false) {
    const atlas = this._ensurePillAtlas(hiRes);
    const key = `foc|${focusIndex}|${compact ? 1 : 0}`;
    const cached = atlas.get(key);
    if (cached) return cached;

    const num = `#${focusIndex + 1}`;
    const font = compact ? `700 11px ${FONT_STACK}` : `700 10px ${FONT_STACK}`;
    const w = Math.max(24, Math.ceil(this.textCache.measureWidth(this._measureCtx, font, num) + 10));
    const h = compact ? 20 : 18;
    const pad = 2;
    return atlas.getOrCreate(key, w + pad * 2, h + pad * 2, this._worldPillScale(hiRes), (ctx) => {
      roundRectPath(ctx, pad, pad, w, h, h / 2);
      ctx.fillStyle = focusColor;
      ctx.fill();
      ctx.strokeStyle = T.cardBg;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(num, pad + w / 2, pad + h / 2 + 0.5);
    });
  }

  _getLcaBadgeEntry(isSharedAll, compact, T, hiRes = false) {
    const atlas = this._ensurePillAtlas(hiRes);
    const label = compact
      ? '♛'
      : `♛ ${isSharedAll ? t('connect.lca_all_short') : t('connect.lca_short')}`;
    const key = `lca|${isSharedAll ? 1 : 0}|${compact ? 1 : 0}|${label}`;
    const cached = atlas.get(key);
    if (cached) return cached;

    const CT = T.connect;
    const font = compact ? `700 12px ${FONT_STACK}` : `700 9.5px ${FONT_STACK}`;
    const w = Math.max(22, Math.ceil(this.textCache.measureWidth(this._measureCtx, font, label) + 12));
    const h = compact ? 20 : 18;
    const pad = 2;
    return atlas.getOrCreate(key, w + pad * 2, h + pad * 2, this._worldPillScale(hiRes), (ctx) => {
      roundRectPath(ctx, pad, pad, w, h, h / 2);
      ctx.fillStyle = CT.lcaBg;
      ctx.fill();
      ctx.strokeStyle = isSharedAll ? CT.lcaSharedBorder : CT.lcaBorder;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = CT.lcaText;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pad + w / 2, pad + h / 2 + 0.5);
    });
  }

  _getConnStepEntry(isPartner, T, hiRes = false) {
    const atlas = this._ensurePillAtlas(hiRes);
    const key = `step|${isPartner ? 1 : 0}`;
    const cached = atlas.get(key);
    if (cached) return cached;

    const CT = T.connect;
    const r = isPartner ? 7 : 4.2;
    const pad = 3;
    const size = Math.ceil((r + pad) * 2);
    return atlas.getOrCreate(key, size, size, this._worldPillScale(hiRes), (ctx) => {
      const c = size / 2;
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.fillStyle = CT.stepBg;
      ctx.fill();
      ctx.strokeStyle = T.cardBg;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      if (isPartner) {
        ctx.fillStyle = CT.stepText;
        ctx.font = `700 9px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('♥', c, c + 0.5);
      }
    });
  }

  // =========================================================================
  // MAIN DEMAND-DRIVEN GPU RENDER FRAME
  // =========================================================================

  _render() {
    if (!this.renderer || !this.stage || this._contextLost) return;

    const tStart = performance.now();
    const T = THEMES[this.themeName] || THEMES.light;
    const { width, height, cam } = this;
    this._notifyZoomChange(cam.scale);

    if (this.gridSprite) {
      const showGrid = cam.scale >= (this.rendererType === 'canvas' ? 0.55 : 0.35);
      this.gridSprite.visible = showGrid;
      if (showGrid) {
        const ts = (cam.scale * 40) / (this._useMipmaps ? 128 : 64);
        this.gridSprite.tileScale.set(ts, ts);
        this.gridSprite.tilePosition.set(
          width / 2 - cam.x * cam.scale,
          height / 2 - cam.y * cam.scale,
        );
      }
    }

    this.worldContainer.position.set(
      width / 2 - cam.x * cam.scale,
      height / 2 - cam.y * cam.scale,
    );
    this.worldContainer.scale.set(cam.scale, cam.scale);

    const isFan = this.layout?.kind === 'fan';
    this.fanContainer.visible = isFan;
    this.genGuidesGraphics.visible = !isFan;
    this.staticEdgesGraphics.visible = !isFan;
    this.connectionOverlayGraphics.visible = !isFan;
    this.sectionPillsContainer.visible = !isFan;
    this.cardEffectsContainer.visible = !isFan;
    this.cardHaloGraphics.visible = !isFan;
    this.cardBodiesContainer.visible = !isFan;
    this.portraitsContainer.visible = !isFan;
    this.cardHoverGraphics.visible = !isFan;
    this.badgesContainer.visible = !isFan;
    this.screenOverlayContainer.visible = !isFan;

    let uploads = 0;

    if (isFan) {
      this._updateFanScene(T);
      this._perf.visibleCards = this.layout?.fan?.wedges?.length || 0;
      this._perf.lod = 2;
      this._perf.cardTier = this.fanDetailSprite?.visible ? 'fan-detail' : 'fan-base';
      this._perf.totalRenders++;
      this.renderer.render({ container: this.stage });
      this._perf.lastRenderMs = +(performance.now() - tStart).toFixed(2);
      this._perf.pageUploadsLastFrame = uploads;
      this.callbacks.onRender?.();
      return;
    }

    const halfW = (width / 2) / cam.scale;
    const halfH = (height / 2) / cam.scale;
    const viewLeft = cam.x - halfW - CARD_W;
    const viewRight = cam.x + halfW + CARD_W;
    const viewTop = cam.y - halfH - CARD_H * 2;
    const viewBottom = cam.y + halfH + CARD_H * 2;

    const band = this._zoomBandFor(cam.scale);
    let needStaticRebuild = this._staticGraphDirty || band !== this._staticGraphZoomBand;
    let cullBox = null;
    if (this.rendererType === 'canvas') {
      const cb = this._staticGraphCullBox;
      if (!cb || viewLeft < cb.minX + CARD_W || viewRight > cb.maxX - CARD_W || viewTop < cb.minY + CARD_H || viewBottom > cb.maxY - CARD_H) {
        needStaticRebuild = true;
      }
      if (needStaticRebuild) {
        const mx = Math.max(halfW * 1.4, CARD_W * 3);
        const my = Math.max(halfH * 1.4, CARD_H * 4);
        cullBox = { minX: viewLeft - mx, maxX: viewRight + mx, minY: viewTop - my, maxY: viewBottom + my };
      }
    }
    if (needStaticRebuild) {
      this._rebuildStaticGraph(T, band, cullBox);
    }

    const uiSheet = this._ensureUiSheet();

    this.sectionPillsPool.beginFrame();
    this.cardEffectsPool.beginFrame();
    this.cardBodiesPool.beginFrame();
    this.portraitsPool.beginFrame();
    this.badgesPool.beginFrame();
    this.genLabelsPool.beginFrame();

    const hiResPills = this._useMipmaps && (cam.scale * this.dpr) > 2.6;

    if (this._marriagePillsData.length && cam.scale >= COMPASS_YEAR_MIN_SCALE) {
      for (let i = 0; i < this._marriagePillsData.length; i++) {
        const mp = this._marriagePillsData[i];
        if (cam.scale < mp.minScale) continue;
        if (mp.x + 40 < viewLeft || mp.x - 40 > viewRight || mp.y + 20 < viewTop || mp.y - 20 > viewBottom) continue;
        const e = this._getMarriagePillEntry(mp.m, T, hiResPills);
        if (e) this.sectionPillsPool.acquire(e.texture, mp.x, mp.y, e.w, e.h, 1, 0.5, 0.5);
      }
    }

    if (this._connStepMarkers.length && cam.scale >= 0.44) {
      for (let i = 0; i < this._connStepMarkers.length; i++) {
        const sm = this._connStepMarkers[i];
        if (sm.x + 20 < viewLeft || sm.x - 20 > viewRight || sm.y + 20 < viewTop || sm.y - 20 > viewBottom) continue;
        const e = this._getConnStepEntry(sm.isPartner, T, hiResPills);
        if (e) this.sectionPillsPool.acquire(e.texture, sm.x, sm.y, e.w, e.h, 1, 0.5, 0.5);
      }
    }

    if (this.layout.sectionLabels?.length && cam.scale >= 0.22) {
      for (let i = 0; i < this.layout.sectionLabels.length; i++) {
        const lbl = this.layout.sectionLabels[i];
        if (lbl.x + 120 < viewLeft || lbl.x - 120 > viewRight || lbl.y + 30 < viewTop || lbl.y - 30 > viewBottom) continue;
        const text = `${lbl.prefix || ''}${t(lbl.i18nKey)}${lbl.suffix || ''}`;
        const e = this._getSectionPillEntry(text, lbl.tone, T, hiResPills);
        if (e) this.sectionPillsPool.acquire(e.texture, lbl.x, lbl.y, e.w, e.h, 1, 0.5, 0.5);
      }
    }

    const lod = (LOD0_MAX_SCALE > 0 && cam.scale < LOD0_MAX_SCALE) ? 0 : 2;
    let cardTier = 'lod0';
    const hw = CARD_W / 2;
    const hh = CARD_H / 2;
    const activeId = this.selectedId;
    const hasLineageHighlight = !!activeId;
    const ancSet = this.lineage.ancestors;
    const descSet = this.lineage.descendants;
    const immSet = this.lineage.immediate;
    const isMergedMode = this.layout.mode === 'merged' && !!this.layout.connectionOverlay;
    const showShortest = this.connectLayer === 'both' || this.connectLayer === 'shortest';
    const showBlood = this.connectLayer === 'both' || this.connectLayer === 'blood';
    const nodes = this.layout.nodes;
    let visibleCount = 0;

    if (lod === 0) {
      const lod0Meta = uiSheet.lod0;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.x + hw < viewLeft || n.x - hw > viewRight || n.y + hh < viewTop || n.y - hh > viewBottom) continue;
        const p = this.graph?.personById.get(n.personId);
        if (!p) continue;
        visibleCount++;

        const isSelected = p.id === activeId;
        const isFocus = p.id === this.focusId;
        const hasFocusBadge = isMergedMode && typeof n.focusIndex === 'number' && n.focusIndex >= 0;
        const isActiveShort = isMergedMode && showShortest && !!n.onShortestPath;
        const isActiveBlood = isMergedMode && showBlood && !!n.onBloodPath;
        const isActiveLca = isMergedMode && showBlood && !!n.isLca;

        let alpha = 1;
        if (isMergedMode) {
          if (!isSelected && !(hasFocusBadge || isActiveLca || isActiveShort || isActiveBlood)) alpha = 0.66;
        } else if (hasLineageHighlight && !isSelected && !ancSet.has(p.id) && !descSet.has(p.id) && !immSet.has(p.id)) {
          alpha = 0.38;
        }

        const tex = this._lod0TextureFor(n, p, T, isSelected, isFocus, hasFocusBadge, isActiveLca, isActiveShort, isActiveBlood, uiSheet);
        this.cardBodiesPool.acquire(tex, n.x - hw - lod0Meta.pad, n.y - hh - lod0Meta.pad, lod0Meta.w, lod0Meta.h, alpha);
      }

      if (this._lastHaloKey !== '') {
        this._lastHaloKey = '';
        this.cardHaloGraphics.clear();
      }
      if (this._lastHoverKey !== '') {
        this._lastHoverKey = '';
        this.cardHoverGraphics.clear();
      }
    } else {
      cardTier = this._selectCardTier(cam.scale);
      const rasterBudget = {
        count: 0,
        t0: performance.now(),
        maxCount: cardTier === 'ultra' ? 1 : (cardTier === 'super' ? 2 : 8),
        minCount: 1,
        maxMs: cardTier === 'ultra' ? 2.0 : (cardTier === 'super' ? 2.0 : 1.8),
        strictCap: cardTier === 'ultra',
        needsMore: false,
      };

      const visibleItems = [];
      const haloItems = [];
      let hoveredItem = null;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.x + hw < viewLeft || n.x - hw > viewRight || n.y + hh < viewTop || n.y - hh > viewBottom) continue;
        const p = this.graph?.personById.get(n.personId);
        if (!p) continue;
        visibleCount++;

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

        let alpha = 1;
        if (isMergedMode) {
          if (!isQuickAdd && !isSelected && !isHovered && !isKeyMergedNode) {
            alpha = hasLineageHighlight && (isAnc || isDesc || immSet.has(p.id)) ? 0.88 : 0.72;
          }
        } else if (!isQuickAdd && hasLineageHighlight && !isSelected && !isAnc && !isDesc && !immSet.has(p.id)) {
          alpha = 0.42;
        }

        const bgColor = isSelected ? T.cardBgSelected : T.cardBg;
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
        else if (hasLineageHighlight && isAnc) { borderColor = T.edgeHighlightAnc; borderW = 1.6; }
        else if (hasLineageHighlight && isDesc) { borderColor = T.edgeHighlightDesc; borderW = 1.6; }

        const it = {
          n, p, isSelected, isFocus, isQuickAdd, isHovered,
          hasFocusBadge, focusColor, isActiveShort, isActiveBlood, isActiveLca,
          isElevated, isPriority, alpha, bgColor, borderColor, borderW,
          sprite: null,
        };
        visibleItems.push(it);
        if (lod === 2 && (isQuickAdd || hasFocusBadge || isActiveLca || isSelected)) {
          haloItems.push(it);
        }
        if (isHovered) hoveredItem = it;
      }

      for (let i = 0; i < visibleItems.length; i++) {
        const it = visibleItems[i];
        it.sprite = this._getCardSprite(
          it.n, it.p, T, it.bgColor, it.borderColor, it.borderW, it.isFocus,
          it.isElevated, uiSheet, rasterBudget, it.isPriority, cardTier,
        );
      }
      if (this._cardAtlasMid) uploads += this._cardAtlasMid.flushDirtyPages();
      if (this._cardAtlasHigh) uploads += this._cardAtlasHigh.flushDirtyPages();
      if (this._cardAtlasSuper) uploads += this._cardAtlasSuper.flushDirtyPages();
      if (this._cardAtlasUltra) uploads += this._cardAtlasUltra.flushDirtyPages();

      const lod0Meta = uiSheet.lod0;
      const elevMeta = uiSheet.cardElevated;
      const normMeta = uiSheet.cardNormal;
      const compactMergedBadge = cam.scale < 0.42;
      const showExpandPills = cam.scale >= EXPAND_PILL_MIN_SCALE;

      for (let i = 0; i < visibleItems.length; i++) {
        const it = visibleItems[i];
        const { n, p, alpha, sprite } = it;
        const x = n.x - hw;
        const y = n.y - hh;

        if (it.isElevated) {
          this.cardEffectsPool.acquire(
            elevMeta.texture, x - elevMeta.pad, y - elevMeta.pad, elevMeta.w, elevMeta.h, alpha,
          );
        } else if (sprite && !sprite.hasBakedShadow) {
          this.cardEffectsPool.acquire(
            normMeta.texture, x - normMeta.padX, y - normMeta.padTop, normMeta.w, normMeta.h, alpha,
          );
        }

        if (sprite) {
          this.cardBodiesPool.acquire(sprite.texture, x - sprite.padX, y - sprite.padTop, sprite.w, sprite.h, alpha);
          if (p.thumb_url) {
            const pTex = this.portraitAtlas.getPortraitTexture(p.thumb_url);
            if (pTex) {
              this.portraitsPool.acquire(pTex, x + 14.5, y + 15.5, 51.0, 51.0, alpha);
            }
          }
        } else {
          const tex = this._lod0TextureFor(
            n, p, T, it.isSelected, it.isFocus, it.hasFocusBadge, it.isActiveLca, it.isActiveShort, it.isActiveBlood, uiSheet,
          );
          this.cardBodiesPool.acquire(tex, x - lod0Meta.pad, y - lod0Meta.pad, lod0Meta.w, lod0Meta.h, alpha);
        }

        if (showExpandPills) {
          if (n.hiddenUp > 0) {
            const isHov = this.hoveredBadge?.node?.key === n.key && this.hoveredBadge?.dir === 'up';
            const bp = this._getAncBadgePos(n);
            const pe = this._getExpandPillEntry(`${bp.arrow} ${n.hiddenUp}`, isHov, T, hiResPills);
            if (pe) this.badgesPool.acquire(pe.texture, bp.x, bp.y, pe.w, pe.h, 1, 0.5, 0.5);
          }
          if (n.hiddenDown > 0) {
            const isHov = this.hoveredBadge?.node?.key === n.key && this.hoveredBadge?.dir === 'down';
            const bp = this._getDescBadgePos(n);
            const pe = this._getExpandPillEntry(`${bp.arrow} ${n.hiddenDown}`, isHov, T, hiResPills);
            if (pe) this.badgesPool.acquire(pe.texture, bp.x, bp.y, pe.w, pe.h, 1, 0.5, 0.5);
          }
        }

        if (it.hasFocusBadge) {
          const fe = this._getFocusBadgeEntry(n.focusIndex, it.focusColor, compactMergedBadge, T, hiResPills);
          if (fe) {
            const bx = x + 6 - 2;
            const by = y - (fe.h - 4) / 2 - 1 - 2;
            this.badgesPool.acquire(fe.texture, bx, by, fe.w, fe.h, 1);
          }
        }
        if (it.isActiveLca) {
          const le = this._getLcaBadgeEntry(!!n.isSharedAllLca, compactMergedBadge, T, hiResPills);
          if (le) {
            const bx = x + CARD_W - (le.w - 4) - 6 - 2;
            const by = y - (le.h - 4) / 2 - 1 - 2;
            this.badgesPool.acquire(le.texture, bx, by, le.w, le.h, 1);
          }
        }

        if (lod === 2 && this._shouldShowPlus(n)) {
          const pp = this._getPlusPos(n);
          const isPlusHov = this.hoveredPlus?.key === n.key;
          const pKey = it.isQuickAdd ? (isPlusHov ? 'activeHover' : 'active') : (isPlusHov ? 'hover' : 'normal');
          const pTex = uiSheet.plus.textures[pKey];
          this.badgesPool.acquire(pTex, pp.x, pp.y, uiSheet.plus.size, uiSheet.plus.size, 1, 0.5, 0.5);
        }
      }

      uploads += this.portraitAtlas.flushDirtyPages();

      let haloKey = '';
      for (let i = 0; i < haloItems.length; i++) {
        const it = haloItems[i];
        haloKey += `${it.n.key}@${Math.round(it.n.x)},${Math.round(it.n.y)}:${it.isQuickAdd ? 1 : 0}:${it.isSelected ? 1 : 0}:${it.hasFocusBadge ? 1 : 0}:${it.isActiveLca ? 1 : 0};`;
      }
      if (haloKey !== this._lastHaloKey) {
        this._lastHaloKey = haloKey;
        const hg = this.cardHaloGraphics;
        hg.clear();
        for (let i = 0; i < haloItems.length; i++) {
          const it = haloItems[i];
          const x = it.n.x - hw;
          const y = it.n.y - hh;
          if (it.isQuickAdd) {
            hg.roundRect(x - 5, y - 5, CARD_W + 10, CARD_H + 10, 14)
              .stroke(strokeStyleOf(T.cardBorderFocus, 2.5));
          } else if (it.hasFocusBadge || it.isActiveLca || it.isSelected) {
            const haloCol = it.hasFocusBadge
              ? it.focusColor
              : (it.isActiveLca ? (it.n.isSharedAllLca ? T.connect.lcaSharedBorder : T.connect.lcaBorder) : T.cardBorderSelected);
            const c = parseCssColor(haloCol);
            hg.roundRect(x - 4, y - 4, CARD_W + 8, CARD_H + 8, 13)
              .stroke({ color: c.color, alpha: 0.24, width: 4, cap: 'round', join: 'round' });
          }
        }
      }

      const hoverKey = hoveredItem && !hoveredItem.isSelected && !hoveredItem.isQuickAdd
        ? `${hoveredItem.n.key}|${lod}|${this.themeName}`
        : '';
      if (hoverKey !== this._lastHoverKey) {
        this._lastHoverKey = hoverKey;
        const ovg = this.cardHoverGraphics;
        ovg.clear();
        if (hoverKey) {
          const x = hoveredItem.n.x - hw;
          const y = hoveredItem.n.y - hh;
          ovg.roundRect(x, y, CARD_W, CARD_H, 10)
            .stroke(strokeStyleOf(T.cardBorderHover, 2.0));
        }
      }

      if (rasterBudget.needsMore) {
        const activeAtlas = cardTier === 'ultra'
          ? this._cardAtlasUltra
          : (cardTier === 'super' ? this._cardAtlasSuper : (cardTier === 'high' ? this._cardAtlasHigh : this._cardAtlasMid));
        const cap = activeAtlas?.capacity || 18;
        if (visibleItems.length <= cap) {
          this.dirty = true;
        }
      }
    }

    if (this.showGenGuides && cam.scale >= 0.25 && width >= 640) {
      if (this.layout.genRows?.length) {
        const insets = this.getViewportInsets(false);
        const minY = insets.genTop + 10;
        const maxY = height - insets.bottom - 14;
        for (let i = 0; i < this.layout.genRows.length; i++) {
          const row = this.layout.genRows[i];
          const sy = (row.y - cam.y) * cam.scale + height / 2;
          if (sy < minY || sy > maxY) continue;
          const label = row.gen === 0 ? t('canvas.gen_zero') : (row.gen < 0 ? t('canvas.gen_neg', { n: row.gen }) : t('canvas.gen_pos', { n: row.gen }));
          const ge = this._getGenLabelEntry(label, false, T);
          if (ge) this.genLabelsPool.acquire(ge.texture, 8, sy - ge.h / 2, ge.w, ge.h, 1);
        }
      }

      if (this.layout.genCols?.length) {
        const insets = this.getViewportInsets(false);
        const pillY = insets.genTop + 6;
        const minX = insets.left + 10;
        const maxX = width - insets.right - 10;
        let lastRight = -Infinity;
        for (let i = 0; i < this.layout.genCols.length; i++) {
          const col = this.layout.genCols[i];
          const sx = (col.x - cam.x) * cam.scale + width / 2;
          const label = col.gen === 0 ? t('canvas.gen_zero') : (col.gen < 0 ? t('canvas.gen_neg', { n: col.gen }) : t('canvas.gen_pos', { n: col.gen }));
          const ge = this._getGenLabelEntry(label, true, T);
          if (!ge) continue;
          const pw = ge.w - 4;
          if (sx - pw / 2 < minX || sx + pw / 2 > maxX) continue;
          if (sx - pw / 2 < lastRight + 8) continue;
          this.genLabelsPool.acquire(ge.texture, sx, pillY, ge.w, ge.h, 1, 0.5, 0.5);
          lastRight = sx + pw / 2;
        }
      }
    }

    if (this._pillAtlas) uploads += this._pillAtlas.flush();
    if (this._pillAtlasHi) uploads += this._pillAtlasHi.flush();

    this.sectionPillsPool.endFrame();
    this.cardEffectsPool.endFrame();
    this.cardBodiesPool.endFrame();
    this.portraitsPool.endFrame();
    this.badgesPool.endFrame();
    this.genLabelsPool.endFrame();

    this.renderer.render({ container: this.stage });

    this._perf.visibleCards = visibleCount;
    this._perf.lod = lod;
    this._perf.cardTier = cardTier;
    this._perf.totalRenders++;
    this._perf.lastRenderMs = +(performance.now() - tStart).toFixed(2);
    this._perf.pageUploadsLastFrame = uploads;

    this.callbacks.onRender?.();
  }

  // =========================================================================
  // LIGHTWEIGHT CACHED 2D MINIMAP
  // =========================================================================

  _rebuildMinimapStatic() {
    const T = THEMES[this.themeName] || THEMES.light;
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
    const T = THEMES[this.themeName] || THEMES.light;
    const { mw, mh, ox, oy, scale, minX, minY } = this._minimapMeta;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, mw, mh);
    ctx.drawImage(this._minimapStaticCanvas, 0, 0, mw, mh);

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

  destroy() {
    this._destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this._boundResize);
    this._unbindCanvasEvents();
    if (this.canvas) {
      this.canvas.removeEventListener('webglcontextlost', this._boundContextLost);
      this.canvas.removeEventListener('webglcontextrestored', this._boundContextRestored);
    }
    this._destroyUiSheet();
    this._destroyCardAtlases();
    this._destroyFanCache();
    this._destroyPillAtlases();
    this.portraitAtlas.destroy();
    if (this._gridTexture) { try { this._gridTexture.destroy(false); } catch { /* ignore */ } }
    if (this._gridSource) { try { this._gridSource.destroy(); } catch { /* ignore */ } }
    if (this.stage) { try { this.stage.destroy({ children: true }); } catch { /* ignore */ } }
    if (this.renderer) { try { this.renderer.destroy(false); } catch { /* ignore */ } this.renderer = null; }
  }
}
