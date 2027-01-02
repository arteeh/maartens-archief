import { buildGraph, computeLayout, computeLineage, CARD_W, CARD_H, VALID_MODES } from './layout.js';
import { TreeCanvas } from './canvas.js';
import {
  initI18n, t, formatDate, formatNumber, formatBytes, getLocale, setLocale,
} from './i18n.js';
import {
  datePickerHtml, hydrateDatePickers, setDatePickerValue, getDatePickerValue, extractExifDate,
} from './date-picker.js';
import { openCropEditorModal } from './crop-editor.js';
import {
  apiFetch,
  fetchAuthMe,
  getAuthState,
  setAuthState,
  isAdmin,
  isAuthenticated,
  configureAuthCallbacks,
  openLoginModal,
  openChangePasswordModal,
  openPrivacyModal,
  openAdminModal,
} from './auth-admin.js';

const DEFAULT_DEPTH = 4;

const state = {
  treeData: null,
  graph: null,
  layout: null,
  mode: 'hourglass', // hourglass | compass | horizontal | fan | ancestors | descendants
  depth: DEFAULT_DEPTH,
  rootId: null,
  focusId: null,
  urlHadFocus: false,
  selectedId: null,
  inspectorTab: 'overview', // overview | media | evidence
  selectedDetail: null,
  inspectorPushedHistory: false,
  suppressNextPopState: false,
  suppressNextHashChange: false,
  quickAdd: null, // { personId, nodeKey }
  history: [],
  historyIdx: -1,
  version: '',
  theme: window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ? 'dark' : 'light',
  showFaceTags: true,
  lightboxMedia: null,
  lightboxPersonDetail: null,
  compareActive: false,
  compareIds: [],
  comparePreMode: 'hourglass',
  compareData: null,
  compareLoading: false,
  compareError: null,
  compareLayer: 'both', // 'both' | 'shortest' | 'blood'
  compareScope: 'merged', // 'merged' | 'path'
  compareDrawerCollapsed: false,
  compareReqSeq: 0,
  pendingCompareIds: null,
};

// DOM references
const canvasEl = document.getElementById('tree-canvas');
const minimapEl = document.getElementById('minimap-canvas');
const quickAddOverlay = document.getElementById('quick-add-overlay');
const qaCancelBtn = document.getElementById('qa-cancel');

const topbar = document.getElementById('topbar');
const btnMobileMenu = document.getElementById('btn-mobile-menu');
const btnMobileMenuClose = document.getElementById('btn-mobile-menu-close');
const mobileMenuBackdrop = document.getElementById('mobile-menu-backdrop');
const mobileStatsPill = document.getElementById('mobile-stats-pill');
const btnPrivacyInfo = document.getElementById('btn-privacy-info');
const btnSignIn = document.getElementById('btn-sign-in');
const userMenuWrap = document.getElementById('user-menu-wrap');
const btnUserMenu = document.getElementById('btn-user-menu');
const userChipAvatar = document.getElementById('user-chip-avatar');
const userChipName = document.getElementById('user-chip-name');
const userDropdownName = document.getElementById('user-dropdown-name');
const userChipRole = document.getElementById('user-chip-role');
const userDropdown = document.getElementById('user-dropdown');
const menuAdminBtn = document.getElementById('menu-admin-btn');
const menuChangePwBtn = document.getElementById('menu-change-pw-btn');
const menuLogoutBtn = document.getElementById('menu-logout-btn');
const focusPrivacyPill = document.getElementById('focus-privacy-pill');
const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('search-clear-btn');
const searchResults = document.getElementById('search-results');
const modeSwitcher = document.getElementById('mode-switcher');
const btnViewPicker = document.getElementById('btn-view-picker');
const viewPickerIcon = document.getElementById('view-picker-icon');
const viewPickerLabel = document.getElementById('view-picker-label');
const viewPickerMenu = document.getElementById('view-picker-menu');
const depthWrap = document.getElementById('depth-wrap');
const depthSelect = document.getElementById('depth-select');
const btnHome = document.getElementById('btn-home');
const btnBack = document.getElementById('btn-back');
const btnForward = document.getElementById('btn-forward');
const btnLang = document.getElementById('btn-lang');
const focusBar = document.getElementById('focus-bar');
const focusNameEl = document.getElementById('focus-name');
const visibleCountEl = document.getElementById('visible-count');
const zoomLabel = document.getElementById('zoom-label');
const btnZoomIn = document.getElementById('btn-zoom-in');
const btnZoomOut = document.getElementById('btn-zoom-out');
const btnFit = document.getElementById('btn-fit');
const btnCenter = document.getElementById('btn-center');
const btnMinimap = document.getElementById('btn-minimap');

const inspector = document.getElementById('inspector');
const inspectorBackdrop = document.getElementById('inspector-backdrop');
const btnConnect = document.getElementById('btn-connect');
const compareBar = document.getElementById('compare-bar');
const compareChipsEl = document.getElementById('compare-chips');
const compareAddWrap = document.getElementById('compare-add-wrap');
const btnCompareAdd = document.getElementById('btn-compare-add');
const comparePicker = document.getElementById('compare-picker');
const comparePickerInput = document.getElementById('compare-picker-input');
const comparePickerClose = document.getElementById('compare-picker-close');
const comparePickerResults = document.getElementById('compare-picker-results');
const btnCompareDone = document.getElementById('btn-compare-done');
const compareControlsRow = document.getElementById('compare-controls-row');
const compareLayerSeg = document.getElementById('compare-layer-seg');
const compareScopeSeg = document.getElementById('compare-scope-seg');
const btnComparePanelToggle = document.getElementById('btn-compare-panel-toggle');
const connectionDrawer = document.getElementById('connection-drawer');
const connDrawerHead = document.getElementById('conn-drawer-head');
const connDrawerSubtitle = document.getElementById('conn-drawer-subtitle');
const btnConnDrawerCollapse = document.getElementById('btn-conn-drawer-collapse');
const connDrawerBody = document.getElementById('conn-drawer-body');

const inspFocusBtn = document.getElementById('insp-focus-btn');
const inspConnectBtn = document.getElementById('insp-connect-btn');
const inspAddBtn = document.getElementById('insp-add-btn');
const inspEditBtn = document.getElementById('insp-edit-btn');
const inspCloseBtn = document.getElementById('insp-close-btn');
const inspectorBody = document.getElementById('inspector-body');

const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxFaceOverlay = document.getElementById('lightbox-face-overlay');
const lightboxTitle = document.getElementById('lightbox-title');
const lightboxDateBadge = document.getElementById('lightbox-date-badge');
const lightboxCaption = document.getElementById('lightbox-caption');
const lightboxTags = document.getElementById('lightbox-tags');
const lightboxLinks = document.getElementById('lightbox-links');
const lightboxClose = document.getElementById('lightbox-close');

const formModal = document.getElementById('form-modal');
const formModalTitle = document.getElementById('form-modal-title');
const formModalClose = document.getElementById('form-modal-close');
const modalForm = document.getElementById('modal-form');
const toastEl = document.getElementById('toast');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2800);
}

const activeObjectUrls = [];
function trackObjectUrl(file) {
  const url = URL.createObjectURL(file);
  activeObjectUrls.push(url);
  return url;
}
function revokeTrackedObjectUrls() {
  while (activeObjectUrls.length) {
    try { URL.revokeObjectURL(activeObjectUrls.pop()); } catch {}
  }
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeHttpUrl(raw) {
  const s = String(raw ?? '').trim();
  return /^https?:\/\/\S+$/i.test(s) ? s : '';
}

function linkifyText(raw) {
  const escaped = esc(raw || '');
  return escaped.replace(/(https?:\/\/[^\s<]+)/g, (url) => {
    const clean = url.replace(/[.,;)\]]+$/, '');
    const tail = url.slice(clean.length);
    return `<a href="${clean}" target="_blank" rel="noopener noreferrer">${clean}</a>${tail}`;
  });
}

function initials(p) {
  const name = p.display_name || p.computed_display_name || `${p.given_name || ''} ${p.surname || ''}`.trim();
  const parts = name.split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function yearsStr(p) {
  const b = p.birth_year || '';
  const d = p.death_year || '';
  if (b && d) return `${b} – ${d}`;
  if (b) return t('canvas.born_abbr', { year: b });
  if (d) return t('canvas.died_abbr', { year: d });
  return p.is_living ? t('common.living') : '';
}

function eventLabel(code) {
  const k = `events.${code}`;
  const v = t(k);
  return v !== k ? v : code;
}

function relationLabel(rel) {
  const k = `qa.rel_${rel}`;
  const v = t(k);
  return v !== k ? v : rel;
}

function remarkCategoryLabel(cat) {
  const valid = ['story', 'remark', 'bio', 'source_note'].includes(cat) ? cat : 'story';
  return t(`inspector.remark_cat_${valid}`);
}

function formatUrlHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Source';
  }
}

// Initialize Canvas
const treeCanvas = new TreeCanvas(canvasEl, minimapEl, {
  onSelectPerson(personId) {
    setMobileMenuOpen(false);
    closeViewPickerMenu();
    closeComparePicker();
    closeQuickAdd();
    selectPerson(personId, { pan: false });
  },
  onFocusPerson(personId) {
    setMobileMenuOpen(false);
    closeQuickAdd();
    if (state.compareActive) {
      selectPerson(personId, { pan: true });
      return;
    }
    setFocus(personId, { pushHistory: true, select: window.innerWidth > 768, fit: false });
  },
  onExpandBadge(personId) {
    setMobileMenuOpen(false);
    closeQuickAdd();
    const isDesktop = window.innerWidth > 768;
    if (!isDesktop) closeInspector();
    setFocus(personId, { pushHistory: true, select: isDesktop, fit: false });
  },
  onQuickAdd(personId, nodeKey) {
    if (!isAdmin()) return;
    setMobileMenuOpen(false);
    if (state.quickAdd && state.quickAdd.personId === personId && (!nodeKey || state.quickAdd.nodeKey === nodeKey)) {
      closeQuickAdd();
    } else {
      openQuickAdd(personId, nodeKey);
    }
  },
  onRender() {
    if (state.quickAdd) positionQuickAddOverlay();
  },
  onBackgroundClick() {
    closeViewPickerMenu();
    closeComparePicker();
    if (isMobileMenuOpen()) {
      setMobileMenuOpen(false);
      return;
    }
    if (state.quickAdd) {
      closeQuickAdd();
      return;
    }
    closeInspector();
  },
  onZoomChange(scale) {
    const nextText = `${Math.round(scale * 100)}%`;
    if (zoomLabel.textContent !== nextText) {
      zoomLabel.textContent = nextText;
    }
  },
});

// Default minimap collapsed on narrow mobile screens (< 768px) so it never clutters the canvas
let minimapUserToggled = false;
function syncDefaultMinimap() {
  if (minimapUserToggled) return;
  const shouldShow = window.innerWidth > 768;
  treeCanvas.setMinimapVisible(shouldShow);
  btnMinimap.classList.toggle('active', shouldShow);
}
syncDefaultMinimap();

const COMPACT_HEADER_BP = 1140;

function isMobileMenuOpen() {
  return !!topbar?.classList.contains('menu-open');
}

function setMobileMenuOpen(open) {
  if (!topbar) return;
  const next = !!open && window.innerWidth <= COMPACT_HEADER_BP;
  if (next) closeComparePicker();
  topbar.classList.toggle('menu-open', next);
  if (btnMobileMenu) {
    btnMobileMenu.classList.toggle('active', next);
    btnMobileMenu.setAttribute('aria-expanded', String(next));
  }
  if (mobileMenuBackdrop) {
    mobileMenuBackdrop.classList.toggle('hidden', !next);
  }
}

function syncTopbarClearance() {
  if (!topbar) return;
  const r = topbar.getBoundingClientRect();
  if (r.height > 0) {
    const gap = window.innerWidth <= COMPACT_HEADER_BP ? 8 : 10;
    document.documentElement.style.setProperty('--below-topbar', `${Math.ceil(r.bottom) + gap}px`);
    treeCanvas.invalidateInsets();
  }
}
if (topbar && typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => syncTopbarClearance()).observe(topbar);
}
syncTopbarClearance();

function syncResponsivePlaceholder() {
  if (!searchInput) return;
  const key = window.innerWidth <= 640 ? 'toolbar.search_placeholder_short' : 'toolbar.search_placeholder';
  const val = t(key);
  if (val && val !== key) searchInput.placeholder = val;
}

window.addEventListener('resize', () => {
  if (window.innerWidth > COMPACT_HEADER_BP && isMobileMenuOpen()) setMobileMenuOpen(false);
  syncTopbarClearance();
  syncDefaultMinimap();
  syncResponsivePlaceholder();
  if (state.compareActive) positionConnectionDrawer();
});

// Automatic browser/OS light/dark mode detection (zero manual toggle)
const darkSchemeMql = window.matchMedia?.('(prefers-color-scheme: dark)') || null;
try { localStorage.removeItem('stamboom_theme'); } catch {}

function getSystemTheme() {
  return darkSchemeMql?.matches ? 'dark' : 'light';
}

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  treeCanvas.setTheme(theme);
  if (state.compareActive) {
    renderCompareChips();
    renderConnectionDrawer();
  }
}
applyTheme(getSystemTheme());
if (darkSchemeMql) {
  const onSchemeChange = () => applyTheme(getSystemTheme());
  if (darkSchemeMql.addEventListener) darkSchemeMql.addEventListener('change', onSchemeChange);
  else if (darkSchemeMql.addListener) darkSchemeMql.addListener(onSchemeChange);
}

// ---------- Last-Focused Person Persistence ----------
const LAST_FOCUS_KEY_PUBLIC = 'stamboom_last_focus';
const LAST_FOCUS_KEY_AUTH = 'stamboom_last_focus_auth';

function getLastFocusKey() {
  return isAuthenticated() ? LAST_FOCUS_KEY_AUTH : LAST_FOCUS_KEY_PUBLIC;
}

function loadLastFocus() {
  try {
    const key = getLastFocusKey();
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    if (!/^[1-9]\d*$/.test(raw)) {
      localStorage.removeItem(key);
      return null;
    }
    const n = Number(raw);
    if (!Number.isSafeInteger(n) || n <= 0) {
      localStorage.removeItem(key);
      return null;
    }
    return n;
  } catch {
    return null;
  }
}

function saveLastFocus(personId) {
  if (!Number.isInteger(personId) || personId <= 0) return;
  try {
    localStorage.setItem(getLastFocusKey(), String(personId));
  } catch {}
}

function clearLastFocus(key = getLastFocusKey()) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

// ---------- URL Hash State ----------
function parseCompareParam(raw) {
  if (!raw) return null;
  const ids = [];
  const seen = new Set();
  for (const tok of String(raw).split(',')) {
    const t0 = tok.trim();
    if (!/^[1-9]\d*$/.test(t0)) continue;
    const n = Number(t0);
    if (!seen.has(n)) {
      seen.add(n);
      ids.push(n);
      if (ids.length >= 6) break;
    }
  }
  return ids.length >= 2 ? ids : null;
}

function readHash() {
  const hashStr = location.hash.replace(/^#/, '');
  const h = new URLSearchParams(hashStr);
  const q = new URLSearchParams(location.search);
  const cmpRaw = h.get('compare') || q.get('compare');
  const cmpIds = parseCompareParam(cmpRaw);
  state.pendingCompareIds = cmpIds;

  const layer = h.get('layer') || q.get('layer');
  if (layer === 'shortest' || layer === 'blood' || layer === 'both') {
    state.compareLayer = layer;
    treeCanvas.setConnectLayer(layer);
  }
  const scope = h.get('scope') || q.get('scope');
  if (scope === 'path' || scope === 'merged') {
    state.compareScope = scope;
  }

  const mode = h.get('mode');
  if (VALID_MODES.includes(mode)) state.mode = mode;
  else if (mode === 'full') state.mode = 'hourglass';
  const focusRaw = h.get('focus') ?? h.get('id');
  state.urlHadFocus = focusRaw !== null;
  if (focusRaw !== null) {
    const focus = Number(focusRaw);
    state.focusId = (Number.isInteger(focus) && focus > 0) ? focus : null;
  }
  const person = Number(h.get('person'));
  state.selectedId = person > 0 ? person : null;
  const depth = Number(h.get('depth') || h.get('gen'));
  state.depth = depth > 0 ? depth : DEFAULT_DEPTH;
}

function buildHashString() {
  const h = new URLSearchParams();
  if (state.compareActive && state.compareIds.length >= 2) {
    h.set('compare', state.compareIds.join(','));
    if (state.compareLayer !== 'both') h.set('layer', state.compareLayer);
    if (state.compareScope !== 'merged') h.set('scope', state.compareScope);
    if (state.selectedId) h.set('person', String(state.selectedId));
    return '#' + h.toString();
  }
  if (state.mode) h.set('mode', state.mode);
  if (state.focusId) h.set('focus', String(state.focusId));
  if (state.selectedId) h.set('person', String(state.selectedId));
  if (state.depth !== DEFAULT_DEPTH) h.set('depth', String(state.depth));
  return '#' + h.toString();
}

function writeHash() {
  history.replaceState(history.state, '', buildHashString());
}

// ---------- Geni-style Quick-Add Relative Overlay ----------
function positionQuickAddOverlay() {
  if (!state.quickAdd) return;
  const rect = treeCanvas.getNodeScreenRect(state.quickAdd.nodeKey, state.quickAdd.personId);
  if (!rect) {
    closeQuickAdd();
    return;
  }
  const viewW = treeCanvas.width;
  const viewH = treeCanvas.height;
  const insets = treeCanvas.getViewportInsets();
  let shiftX = 0;
  let shiftY = 0;

  if (viewW <= 640) {
    // Keep stacked 2-col button rows strictly inside mobile viewport bounds even if user pans!
    const groupW = Math.min(336, viewW - 24);
    const halfW = groupW / 2;
    const clampedX = Math.max(halfW + 12, Math.min(viewW - halfW - 12, rect.cx));
    shiftX = clampedX - rect.cx;

    const minCy = insets.top + rect.height / 2 + 58;
    const maxCy = viewH - insets.bottom - rect.height / 2 - 210;
    if (minCy <= maxCy) {
      const clampedY = Math.max(minCy, Math.min(maxCy, rect.cy));
      shiftY = clampedY - rect.cy;
    }
  }

  quickAddOverlay.style.transform = `translate(${rect.cx.toFixed(1)}px, ${rect.cy.toFixed(1)}px)`;
  quickAddOverlay.style.setProperty('--qa-w', `${rect.width.toFixed(1)}px`);
  quickAddOverlay.style.setProperty('--qa-h', `${rect.height.toFixed(1)}px`);
  quickAddOverlay.style.setProperty('--qa-shift-x', `${shiftX.toFixed(1)}px`);
  quickAddOverlay.style.setProperty('--qa-shift-y', `${shiftY.toFixed(1)}px`);
}

function openQuickAdd(personId, nodeKey = null) {
  if (!isAdmin()) return;
  if (!state.graph?.personById.has(personId)) return;
  if (state.mode === 'fan') {
    state.mode = 'hourglass';
    rebuildLayout({ recenter: true, fit: false });
  }
  setMobileMenuOpen(false);
  if (window.innerWidth <= 768 && !inspector.classList.contains('hidden')) {
    closeInspector();
  }
  let node = treeCanvas.findNode(nodeKey, personId);
  if (!node) {
    // Person isn't currently rendered on canvas — focus on them first so card is shown
    setFocus(personId, { pushHistory: true, select: false, fit: false });
    node = treeCanvas.findNode(null, personId);
    if (!node) return;
  }

  state.quickAdd = { personId, nodeKey: node.key };
  treeCanvas.setQuickAddNode(node.key);
  quickAddOverlay.classList.remove('hidden');
  quickAddOverlay.classList.remove('qa-animate');
  void quickAddOverlay.offsetWidth;
  quickAddOverlay.classList.add('qa-animate');

  // Gently pan/zoom if card + radial buttons would clip or hide behind topbar / inspector drawer
  const viewW = treeCanvas.width;
  const viewH = treeCanvas.height;
  const insets = treeCanvas.getViewportInsets();
  const isCompact = viewW <= 640;
  const drawerOpen = !inspector.classList.contains('hidden') && window.innerWidth > 768;
  const usableRight = drawerOpen ? Math.max(360, viewW - 420) : viewW;

  const curScale = treeCanvas.cam.scale;
  let targetScale = curScale;
  if (isCompact) {
    if (curScale < 0.72) targetScale = 0.84;
    else if (curScale > 1.05) targetScale = 0.92;
  } else {
    if (curScale < 0.78) targetScale = 0.88;
    else if (curScale > 1.32) targetScale = 1.08;
  }

  const cardW = CARD_W * targetScale;
  const cardH = CARD_H * targetScale;
  const curScreen = treeCanvas.worldToScreen(node.x, node.y);
  let targetScreenX = curScreen.x;
  let targetScreenY = curScreen.y;

  if (isCompact) {
    targetScreenX = viewW / 2;
    const minY = insets.top + cardH / 2 + 64;
    const maxY = viewH - insets.bottom - cardH / 2 - 216;
    if (minY <= maxY) {
      const idealY = Math.max(minY, Math.min(maxY, (insets.top + viewH - insets.bottom) / 2 - 58));
      targetScreenY = Math.max(minY, Math.min(maxY, curScreen.y < minY || curScreen.y > maxY ? idealY : curScreen.y));
    } else {
      targetScreenY = insets.top + cardH / 2 + 64;
    }
  } else {
    const padLeft = cardW / 2 + 156;
    const padRight = cardW / 2 + 156;
    const padTop = insets.top + cardH / 2 + 56;
    const padBottom = insets.bottom + cardH / 2 + 96;

    const minX = padLeft;
    const maxX = usableRight - padRight;
    if (minX <= maxX) {
      targetScreenX = Math.max(minX, Math.min(maxX, targetScreenX));
    } else {
      targetScreenX = usableRight / 2;
    }

    const minY = padTop;
    const maxY = viewH - padBottom;
    if (minY <= maxY) {
      targetScreenY = Math.max(minY, Math.min(maxY, targetScreenY));
    } else {
      targetScreenY = viewH / 2;
    }
  }

  const needsMove = Math.abs(targetScreenX - curScreen.x) > 4 ||
    Math.abs(targetScreenY - curScreen.y) > 4 ||
    Math.abs(targetScale - curScale) > 0.01;

  if (needsMove) {
    const targetCamX = node.x - (targetScreenX - viewW / 2) / targetScale;
    const targetCamY = node.y - (targetScreenY - viewH / 2) / targetScale;
    treeCanvas.flyTo(targetCamX, targetCamY, targetScale, 280);
  }
  positionQuickAddOverlay();
}

function closeQuickAdd() {
  if (!state.quickAdd && quickAddOverlay.classList.contains('hidden')) return;
  state.quickAdd = null;
  quickAddOverlay.classList.add('hidden');
  quickAddOverlay.classList.remove('qa-animate');
  treeCanvas.setQuickAddNode(null);
}

for (const btn of quickAddOverlay.querySelectorAll('.qa-btn')) {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!state.quickAdd) return;
    const anchorId = state.quickAdd.personId;
    const rel = btn.dataset.rel;
    const presetSex = btn.dataset.sex || null;
    closeQuickAdd();
    openAddRelativeModal(anchorId, rel, presetSex);
  });
}
qaCancelBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  closeQuickAdd();
});

// ---------- Data Loading & Layout ----------
async function fetchTree({ silent = false, refit = false } = {}) {
  const res = await apiFetch('/api/tree');
  if (res.status === 403) {
    const errData = await res.json().catch(() => ({}));
    if (errData?.error === 'password_change_required' || errData?.code === 'MUST_CHANGE_PASSWORD') {
      promptForcedPasswordChange();
      return false;
    }
    throw new Error(errData?.error || 'HTTP 403');
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  state.treeData = data;
  state.version = data.version;
  state.graph = buildGraph(data);
  state.rootId = data.root_person_id;

  if (state.focusId && state.graph.personById.has(state.focusId)) {
    if (state.urlHadFocus) saveLastFocus(state.focusId);
  } else if (state.urlHadFocus) {
    // Explicit hash pointed to an unknown or private person -> fall back to default root
    state.focusId = state.rootId;
  } else {
    // No explicit focus in URL -> restore last focused person if still visible, else default root
    const saved = loadLastFocus();
    if (saved && state.graph.personById.has(saved)) {
      state.focusId = saved;
    } else {
      if (saved) clearLastFocus();
      state.focusId = state.rootId;
    }
  }
  state.urlHadFocus = false;
  if (state.history.length === 0 && state.focusId) {
    state.history = [state.focusId];
    state.historyIdx = 0;
  }
  updateHistoryButtons();

  const st = data.stats;
  updateStatsPill(st);

  // Apply pending #compare=id1,id2... from URL hash/query or refresh active comparison
  if (state.pendingCompareIds && state.pendingCompareIds.length >= 2) {
    const reqIds = state.pendingCompareIds;
    state.pendingCompareIds = null;
    const allVisible = reqIds.every(id => state.graph.personById.has(id));
    if (allVisible) {
      await enterCompareMode(reqIds, { openPicker: false, fit: true });
      if (state.selectedId && state.graph.personById.has(state.selectedId)) {
        loadPersonDetail(state.selectedId);
      }
      if (!silent) showToast(t('toast.reloaded'));
      return;
    } else {
      showToast(t('connect.error_hidden'));
    }
  } else if (state.compareActive) {
    const kept = state.compareIds.filter(id => state.graph.personById.has(id));
    if (kept.length >= 2) {
      state.compareIds = kept;
      await refreshConnection({ fit: refit, silent: true });
      if (state.selectedId && state.graph.personById.has(state.selectedId)) {
        loadPersonDetail(state.selectedId);
      } else if (state.selectedId && !state.graph.personById.has(state.selectedId)) {
        closeInspector();
      }
      if (!silent) showToast(t('toast.reloaded'));
      return;
    } else {
      resetCompareStateOnly();
    }
  }

  rebuildLayout({ recenter: refit, fit: false });

  if (state.selectedId && state.graph.personById.has(state.selectedId)) {
    loadPersonDetail(state.selectedId);
  } else if (state.selectedId && !state.graph.personById.has(state.selectedId)) {
    closeInspector();
  }
  if (!silent) {
    showToast(t('toast.reloaded'));
  }
}

function updateStatsPill(st) {
  if (!st) return;
  const txt = t('toolbar.stats', {
    persons: formatNumber(st.persons),
    families: formatNumber(st.families),
    media: formatNumber(st.media),
    evidence: formatNumber(st.evidence),
  });
  if (mobileStatsPill) mobileStatsPill.textContent = txt;
}

function rebuildLayout({ recenter = false, fit = false } = {}) {
  if (!state.graph) return;
  const isMerged = state.compareActive && state.compareIds.length >= 2 && !!state.compareData;
  if (!isMerged && (!state.focusId || !state.graph.personById.has(state.focusId))) {
    state.focusId = state.rootId;
  }
  const effectiveMode = isMerged ? 'merged' : state.mode;
  const layout = isMerged
    ? computeLayout(state.graph, 'merged', state.compareIds[0], {
        focusIds: state.compareIds,
        connectionData: state.compareData,
        pathOnly: state.compareScope === 'path',
        contextAnc: 2,
        contextDesc: 2,
      })
    : computeLayout(state.graph, state.mode, state.focusId, {
        maxAnc: state.depth,
        maxDesc: state.depth,
        showSiblings: true,
      });

  state.layout = layout;
  const lineage = computeLineage(state.graph, state.selectedId);
  treeCanvas.setConnectLayer(state.compareLayer);
  treeCanvas.setData(state.graph, layout, {
    focusId: isMerged ? state.compareIds[0] : state.focusId,
    selectedId: state.selectedId,
    lineage,
  });

  // Update mode buttons, 'More' dropdown state, & depth selector
  syncModeControls();
  depthWrap.classList.toggle('hidden', isMerged);
  const depthStr = String(state.depth);
  if (![...depthSelect.options].some(o => o.value === depthStr)) {
    const opt = document.createElement('option');
    opt.value = depthStr;
    opt.textContent = depthStr;
    depthSelect.appendChild(opt);
  }
  depthSelect.value = depthStr;

  // Update focus breadcrumb pill (hidden when Compare Bar is active)
  const fp = state.graph.personById.get(state.focusId);
  if (!state.compareActive && fp) {
    focusBar.classList.remove('hidden');
    focusNameEl.textContent = fp.display_name;
    const uniqueShown = new Set(layout.nodes.map(n => n.personId)).size;
    visibleCountEl.textContent = `(${t('inspector.showing_count', { shown: formatNumber(uniqueShown), total: formatNumber(state.graph.persons.length) })})`;
  } else {
    focusBar.classList.add('hidden');
  }
  treeCanvas.invalidateInsets();

  if (effectiveMode === 'merged') {
    if (fit || recenter) {
      requestAnimationFrame(() => treeCanvas.fitBounds(320));
    }
  } else if (state.mode === 'fan') {
    if (fit || recenter) treeCanvas.fitBounds(320);
  } else if (fit === 'smart') {
    const fs = treeCanvas.computeFitScale();
    if (fs >= 0.44) {
      treeCanvas.fitBounds(320);
    } else if (state.focusId) {
      treeCanvas.centerOnPerson(state.focusId, state.mode === 'compass' ? 0.66 : 0.78, 320);
    }
  } else if (fit) {
    treeCanvas.fitBounds(320);
  } else if (recenter && state.focusId) {
    treeCanvas.centerOnPerson(state.focusId, state.mode === 'compass' ? 0.72 : 0.88, 320);
  }

  if (state.quickAdd) {
    const n = treeCanvas.findNode(state.quickAdd.nodeKey, state.quickAdd.personId);
    if (n) {
      state.quickAdd.nodeKey = n.key;
      treeCanvas.setQuickAddNode(n.key);
      positionQuickAddOverlay();
    } else {
      closeQuickAdd();
    }
  }
  writeHash();
}

function updateHistoryButtons() {
  btnBack.disabled = state.historyIdx <= 0;
  btnForward.disabled = state.historyIdx < 0 || state.historyIdx >= state.history.length - 1;
}

function setFocus(personId, { pushHistory = true, select = true, fit = false } = {}) {
  if (!state.graph?.personById.has(personId)) return;
  if (state.compareActive) resetCompareStateOnly();
  closeQuickAdd();
  state.focusId = personId;
  saveLastFocus(personId);
  if (pushHistory && state.history[state.historyIdx] !== personId) {
    state.history = state.history.slice(0, state.historyIdx + 1);
    state.history.push(personId);
    state.historyIdx = state.history.length - 1;
    updateHistoryButtons();
  }
  const wasClosed = inspector.classList.contains('hidden');
  if (select && wasClosed && window.innerWidth <= 768 && !state.inspectorPushedHistory) {
    // Write base focus hash first, then push a lightweight inspector entry for Android Back
    state.selectedId = null;
    rebuildLayout({ recenter: !fit, fit });
    state.selectedId = personId;
    treeCanvas.setSelection(personId, computeLineage(state.graph, personId));
    state.inspectorPushedHistory = true;
    history.pushState({ maInspector: true, personId }, '', buildHashString());
    loadPersonDetail(personId);
    return;
  }
  if (select) state.selectedId = personId;
  rebuildLayout({ recenter: !fit, fit });
  if (select) loadPersonDetail(personId);
}

function selectPerson(personId, { pan = true, pushMobileHistory = true } = {}) {
  if (!state.graph?.personById.has(personId)) return;
  const wasClosed = inspector.classList.contains('hidden');
  state.selectedId = personId;
  const lineage = computeLineage(state.graph, personId);
  treeCanvas.setSelection(personId, lineage);

  if (pan) {
    const visible = treeCanvas.centerOnPerson(personId, Math.max(treeCanvas.cam.scale, 0.82), 360);
    if (!visible) {
      // Person isn't in current focus subset — shift focus to them!
      setFocus(personId, { pushHistory: true, select: true, fit: false });
      return;
    }
  }

  // On mobile/small-tablet, push a lightweight history entry when opening from closed
  // so Android's system Back button closes the inspector and keeps exact camera position!
  if (pushMobileHistory && wasClosed && window.innerWidth <= 768 && !state.inspectorPushedHistory) {
    state.inspectorPushedHistory = true;
    history.pushState({ maInspector: true, personId }, '', buildHashString());
  } else {
    writeHash();
  }
  loadPersonDetail(personId);
}

function closeInspector({ fromPopState = false } = {}) {
  const wasPushed = state.inspectorPushedHistory;
  state.selectedId = null;
  state.selectedDetail = null;
  inspector.classList.add('hidden');
  if (inspectorBackdrop) inspectorBackdrop.classList.add('hidden');
  document.body.classList.remove('drawer-open');
  treeCanvas.invalidateInsets();
  treeCanvas.setSelection(null, { ancestors: new Set(), descendants: new Set(), immediate: new Set() });

  if (!fromPopState && wasPushed) {
    state.inspectorPushedHistory = false;
    state.suppressNextPopState = true;
    state.suppressNextHashChange = true;
    setTimeout(() => {
      state.suppressNextPopState = false;
      state.suppressNextHashChange = false;
    }, 300);
    history.back();
  } else {
    state.inspectorPushedHistory = false;
    writeHash();
  }
}

// ---------- Person Inspector ----------
async function loadPersonDetail(personId) {
  if (state.compareActive && window.innerWidth <= 768 && !state.compareDrawerCollapsed) {
    setCompareDrawerCollapsed(true);
  }
  inspector.classList.remove('hidden');
  if (inspectorBackdrop) inspectorBackdrop.classList.remove('hidden');
  document.body.classList.add('drawer-open');
  treeCanvas.invalidateInsets();
  inspectorBody.innerHTML = `<div class="empty-state">${esc(t('app.loading'))}</div>`;

  try {
    const res = await apiFetch(`/api/person/${personId}`);
    if (!res.ok) throw new Error('Not found');
    const detail = await res.json();
    if (state.selectedId !== personId) return;
    state.selectedDetail = detail;
    renderInspector(detail);
  } catch (err) {
    inspectorBody.innerHTML = `<div class="empty-state">Failed to load: ${esc(err.message)}</div>`;
  }
}

function renderInspector(detail) {
  const { person: p, media, evidence, remarks = [] } = detail;

  const sexTag = p.sex === 'M'
    ? `<span class="tag tag-male">${esc(t('common.male'))}</span>`
    : p.sex === 'F'
      ? `<span class="tag tag-female">${esc(t('common.female'))}</span>`
      : '';
  const livingTag = p.is_living
    ? `<span class="tag tag-accent">${esc(t('common.living'))}</span>`
    : `<span class="tag">${esc(t('common.deceased'))}</span>`;
  const geniHref = safeHttpUrl(p.geni_url || (p.geni_id ? `https://www.geni.com/profile/index/${p.geni_id}` : ''));
  const geniTag = geniHref
    ? `<a class="tag tag-gold tag-link" href="${esc(geniHref)}" target="_blank" rel="noopener noreferrer">Geni ↗</a>`
    : '';

  const legalName = `${p.given_name || ''} ${p.surname || ''}`.trim();
  const subParts = [];
  if (legalName && legalName !== p.computed_display_name) subParts.push(`Born: ${legalName}`);
  if (p.nickname) subParts.push(`"${p.nickname}"`);
  if (p.married_name && p.married_name !== p.surname) subParts.push(`Married surname: ${p.married_name}`);

  const canEdit = isAdmin();
  const hasPhoto = !!p.photo_url;
  const avatarHtml = p.thumb_url
    ? `<img src="${esc(p.thumb_url)}" alt="${esc(p.computed_display_name)}"><span class="hero-avatar-overlay">${esc(t('common.open_original'))}</span>`
    : (canEdit
      ? `<span>${esc(initials(p))}</span><span class="hero-avatar-overlay">+ ${esc(t('forms.type_photo'))}</span>`
      : `<span>${esc(initials(p))}</span>`);

  let tabContent = '';
  if (state.inspectorTab === 'overview') {
    tabContent = renderOverviewTab(detail);
  } else if (state.inspectorTab === 'media') {
    tabContent = renderMediaTab(detail);
  } else {
    tabContent = renderEvidenceTab(detail);
  }

  inspectorBody.innerHTML = `
    <div class="hero">
      <div class="hero-avatar-wrap">
        <div class="hero-avatar ${hasPhoto ? '' : 'hero-avatar-empty'}${!hasPhoto && !canEdit ? ' hero-avatar-readonly' : ''}" id="hero-avatar-btn" title="${esc(hasPhoto ? t('inspector.hero_open_original') : (canEdit ? t('inspector.hero_add_photo') : ''))}">
          ${avatarHtml}
        </div>
        ${canEdit ? `<button type="button" class="hero-avatar-cam" id="hero-avatar-upload-btn" title="${esc(t('inspector.hero_change_photo'))}">+</button>` : ''}
      </div>
      <div class="hero-info">
        <h2 class="hero-name">${esc(p.computed_display_name)}</h2>
        ${subParts.length ? `<div class="hero-subname">${esc(subParts.join(' · '))}</div>` : ''}
        <div class="hero-tags">${sexTag}${livingTag}${geniTag}</div>
      </div>
    </div>

    <div class="insp-tabs">
      <button class="insp-tab ${state.inspectorTab === 'overview' ? 'active' : ''}" data-tab="overview">${esc(t('inspector.tab_overview'))}</button>
      <button class="insp-tab ${state.inspectorTab === 'media' ? 'active' : ''}" data-tab="media">${esc(t('inspector.tab_media'))} (${media.length})</button>
      <button class="insp-tab ${state.inspectorTab === 'evidence' ? 'active' : ''}" data-tab="evidence">${esc(t('inspector.tab_evidence'))} (${evidence.length})</button>
    </div>

    <div id="insp-tab-panel">${tabContent}</div>
  `;

  // Wire hero avatar interactions
  const heroBtn = document.getElementById('hero-avatar-btn');
  if (heroBtn) {
    heroBtn.addEventListener('click', () => {
      if (hasPhoto) {
        const prim = media.find(m => m.is_primary) || media.find(m => m.url === p.photo_url) || media[0];
        openLightbox(prim || {
          url: p.photo_url,
          title: p.computed_display_name,
          caption: '',
          source_url: '',
          tagged_persons: [],
        }, detail);
      } else if (isAdmin()) {
        openUploadMediaModal(detail);
      }
    });
  }
  const heroCamBtn = document.getElementById('hero-avatar-upload-btn');
  if (heroCamBtn) {
    heroCamBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openUploadMediaModal(detail);
    });
  }

  // Wire inspector tabs
  for (const btn of inspectorBody.querySelectorAll('.insp-tab')) {
    btn.addEventListener('click', () => {
      state.inspectorTab = btn.dataset.tab;
      renderInspector(detail);
    });
  }

  // Wire relative jump chips
  for (const chip of inspectorBody.querySelectorAll('[data-jump-person]')) {
    chip.addEventListener('click', () => {
      const targetId = Number(chip.dataset.jumpPerson);
      selectPerson(targetId, { pan: true });
    });
  }

  // Wire media actions
  for (const btn of inspectorBody.querySelectorAll('[data-open-media]')) {
    btn.addEventListener('click', () => {
      const m = media.find(x => x.id === Number(btn.dataset.openMedia));
      if (!m) return;
      if (m.mime_type && m.mime_type.startsWith('image/')) {
        openLightbox(m, detail);
      } else {
        window.open(m.url, '_blank', 'noopener');
      }
    });
  }
  for (const btn of inspectorBody.querySelectorAll('[data-set-primary]')) {
    btn.addEventListener('click', async () => {
      const mediaId = Number(btn.dataset.setPrimary);
      const res = await apiFetch(`/api/persons/${p.id}/primary-media`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ media_id: mediaId }),
      });
      if (res.ok) {
        showToast('Main profile photo updated');
        await fetchTree({ silent: true });
      } else {
        showToast('Failed to set main photo');
      }
    });
  }
  for (const btn of inspectorBody.querySelectorAll('[data-crop-media]')) {
    btn.addEventListener('click', () => {
      const m = media.find(x => x.id === Number(btn.dataset.cropMedia));
      if (!m) return;
      openCropEditorModal({
        media: m,
        initialPersonId: p.id,
        searchPersons: (q, lim) => searchGraphPersons(q, new Set(), lim),
        showToast,
        onSaved: async () => { await fetchTree({ silent: true }); },
      });
    });
  }
  for (const btn of inspectorBody.querySelectorAll('[data-edit-media]')) {
    btn.addEventListener('click', () => {
      const m = media.find(x => x.id === Number(btn.dataset.editMedia));
      if (m) openEditMediaModal(m, detail);
    });
  }
  const btnAddEvent = document.getElementById('btn-add-event');
  if (btnAddEvent) btnAddEvent.addEventListener('click', () => openEventModal(detail, null));
  for (const btn of inspectorBody.querySelectorAll('[data-edit-event]')) {
    btn.addEventListener('click', () => {
      const ev = (detail.events || []).find(x => x.id === Number(btn.dataset.editEvent));
      if (ev) openEventModal(detail, ev);
    });
  }
  for (const btn of inspectorBody.querySelectorAll('[data-edit-family]')) {
    btn.addEventListener('click', () => {
      const fid = Number(btn.dataset.editFamily);
      if (fid) openEditFamilyModal(fid, p.id);
    });
  }
  for (const btn of inspectorBody.querySelectorAll('[data-edit-parent-link]')) {
    btn.addEventListener('click', () => {
      const fid = Number(btn.dataset.editParentLink);
      const pf = (detail.parents || []).find(x => x.family_id === fid);
      if (pf) openEditParentLinkModal(detail, pf);
    });
  }
  for (const btn of inspectorBody.querySelectorAll('[data-unlink-media]')) {
    btn.addEventListener('click', async () => {
      const m = media.find(x => x.id === Number(btn.dataset.unlinkMedia));
      if (!m) return;
      const otherLinks = Math.max(0, (m.tagged_persons?.length || 1) - 1);
      const evRefs = m.evidence_count || 0;
      if (otherLinks === 0 && evRefs === 0) {
        openRemoveMediaChoiceModal(p, m);
      } else {
        const note = [
          otherLinks ? `still tagged on ${otherLinks} other ${otherLinks === 1 ? 'person' : 'people'}` : '',
          evRefs ? `used by ${evRefs} evidence ${evRefs === 1 ? 'record' : 'records'}` : '',
        ].filter(Boolean).join(' and ');
        if (!confirm(`Unlink "${m.title || 'this photo'}" from ${p.computed_display_name}? (${note})`)) return;
        const res = await apiFetch(`/api/persons/${p.id}/media/${m.id}`, { method: 'DELETE' });
        if (res.ok) {
          showToast('Media unlinked from person');
          await fetchTree({ silent: true });
        }
      }
    });
  }
  const btnAddMedia = document.getElementById('btn-upload-media');
  if (btnAddMedia) btnAddMedia.addEventListener('click', () => openUploadMediaModal(detail));

  // Wire evidence actions
  for (const img of inspectorBody.querySelectorAll('[data-open-ev-media]')) {
    img.addEventListener('click', () => {
      const ev = evidence.find(x => x.link_id === Number(img.dataset.openEvMedia));
      if (!ev || !ev.media_url) return;
      if (ev.media_mime_type && ev.media_mime_type.startsWith('image/')) {
        openLightbox({
          id: ev.media_id || null,
          url: ev.media_url,
          title: ev.title,
          caption: ev.citation || ev.repository || '',
          source_url: ev.url || '',
        }, detail);
      } else {
        window.open(ev.media_url, '_blank', 'noopener');
      }
    });
  }
  for (const btn of inspectorBody.querySelectorAll('[data-del-ev]')) {
    btn.addEventListener('click', async () => {
      if (!confirm('Remove this evidence link?')) return;
      const linkId = Number(btn.dataset.delEv);
      const res = await apiFetch(`/api/person-evidence/${linkId}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('Evidence removed');
        await fetchTree({ silent: true });
      }
    });
  }
  for (const sel of inspectorBody.querySelectorAll('[data-ev-vis]')) {
    sel.addEventListener('change', async () => {
      const evId = Number(sel.dataset.evVis);
      const raw = sel.value;
      const isPublic = raw === 'auto' ? null : Number(raw);
      const res = await apiFetch(`/api/evidence/${evId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_public: isPublic }),
      });
      if (res.ok) {
        showToast(t('admin.settings_saved_toast'));
        await fetchTree({ silent: true });
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || 'Failed to update visibility');
      }
    });
  }
  const btnAddEv = document.getElementById('btn-add-evidence');
  if (btnAddEv) btnAddEv.addEventListener('click', () => openAddEvidenceModal(p.id));

  // Wire remarks & stories actions
  const btnAddRemark = document.getElementById('btn-add-remark');
  if (btnAddRemark) btnAddRemark.addEventListener('click', () => openRemarkModal(detail, null));

  for (const btn of inspectorBody.querySelectorAll('[data-edit-remark]')) {
    btn.addEventListener('click', () => {
      const r = remarks.find(x => x.id === Number(btn.dataset.editRemark));
      if (r) openRemarkModal(detail, r);
    });
  }
  for (const btn of inspectorBody.querySelectorAll('[data-del-remark]')) {
    btn.addEventListener('click', async () => {
      const r = remarks.find(x => x.id === Number(btn.dataset.delRemark));
      if (!r) return;
      const label = r.title ? `"${r.title}"` : 'this remark';
      if (!confirm(`Delete ${label}?`)) return;
      const res = await apiFetch(`/api/remarks/${r.id}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('Remark deleted');
        await fetchTree({ silent: true });
      } else {
        showToast('Failed to delete remark');
      }
    });
  }
  for (const btn of inspectorBody.querySelectorAll('[data-jump-evidence]')) {
    btn.addEventListener('click', () => {
      const evId = Number(btn.dataset.jumpEvidence);
      state.inspectorTab = 'evidence';
      renderInspector(detail);
      requestAnimationFrame(() => {
        const card = inspectorBody.querySelector(`[data-ev-card="${evId}"]`);
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          card.classList.add('ev-highlight');
          setTimeout(() => card.classList.remove('ev-highlight'), 2200);
        }
      });
    });
  }
}

function relChipHtml(person, extra = '') {
  if (!person) return '';
  const av = person.thumb_url
    ? `<img src="${esc(person.thumb_url)}" alt="">`
    : esc(initials(person));
  const meta = [yearsStr(person), extra].filter(Boolean).join(' · ');
  return `
    <button class="rel-chip" data-jump-person="${person.id}">
      <span class="rel-avatar">${av}</span>
      <span class="rel-info">
        <div class="rel-name">${esc(person.display_name)}</div>
        ${meta ? `<div class="rel-meta">${esc(meta)}</div>` : ''}
      </span>
    </button>
  `;
}

function renderOverviewTab({ person: p, alt_names, events, parents, siblings, spouses, evidence = [], remarks = [] }) {
  const facts = [];
  if (p.birth_date || p.birth_place) {
    facts.push({ label: t('inspector.birth'), val: formatDate(p.birth_date) || '—', place: p.birth_place });
  }
  if (p.death_date || p.death_place) {
    facts.push({ label: t('inspector.death'), val: formatDate(p.death_date) || '—', place: p.death_place });
  }
  if (p.burial_date || p.burial_place) {
    facts.push({ label: t('inspector.burial'), val: formatDate(p.burial_date) || '—', place: p.burial_place });
  }
  if (p.occupation) {
    facts.push({ label: t('inspector.occupation'), val: p.occupation, place: '' });
  }

  const extraEvents = events.filter(e => !['BIRT', 'DEAT', 'BURI'].includes(e.event_type) || e.notes);
  for (const e of extraEvents) {
    const lbl = eventLabel(e.event_type);
    const val = [e.value, formatDate(e.event_date)].filter(Boolean).join(' · ') || '—';
    const place = [e.place, e.notes].filter(Boolean).join(' — ');
    if (e.event_type === 'OCCU' && !e.event_date && !e.place && e.value === p.occupation) continue;
    facts.push({ label: lbl, val, place, eventId: e.id });
  }

  if (alt_names.length > 1) {
    facts.push({ label: t('inspector.also_known_as'), val: alt_names.map(a => a.full_name).join('; '), place: '' });
  }

  const factsHtml = facts.length
    ? `<div class="facts-grid">${facts.map(f => `
        <div class="fact-row">
          <div class="fact-label">${esc(f.label)}</div>
          <div class="fact-val">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:4px">
              <span>${esc(f.val)}</span>
              ${(f.eventId && isAdmin()) ? `<span class="fact-row-actions"><button type="button" class="fact-edit-btn" data-edit-event="${f.eventId}" title="${esc(t('common.edit'))}">✎</button></span>` : ''}
            </div>
            ${f.place ? `<div class="fact-place">${esc(f.place)}</div>` : ''}
          </div>
        </div>
      `).join('')}</div>`
    : `<div class="empty-state" style="padding:10px 0">${esc(t('inspector.no_facts'))}</div>`;

  let famHtml = '';
  if (parents.length) {
    famHtml += parents.map(pf => {
      const relLabel = pf.relationship && pf.relationship !== 'biological'
        ? t('inspector.parents_rel', { rel: childRelLabel(pf.relationship) })
        : t('inspector.parents');
      const items = [pf.partner1, pf.partner2].filter(Boolean).map(pa =>
        relChipHtml(pa, pa.sex === 'M' ? t('qa.rel_father') : pa.sex === 'F' ? t('qa.rel_mother') : t('inspector.parent'))
      ).join('');
      return items ? `
        <div class="rel-group">
          <div class="rel-group-head">
            <div class="rel-group-label">${esc(relLabel)}</div>
            ${isAdmin() ? `<button type="button" class="rel-edit-btn" data-edit-parent-link="${pf.family_id}" title="${esc(t('inspector.edit_parent_link'))}" aria-label="${esc(t('inspector.edit_parent_link'))}">✎</button>` : ''}
          </div>
          <div class="rel-list">${items}</div>
        </div>
      ` : '';
    }).join('');
  }

  if (spouses.length) {
    famHtml += spouses.map((sp, idx) => {
      const mInfo = formatSpouseHeaderInfo(sp);
      const title = spouses.length > 1
        ? t('inspector.partner_n', { n: idx + 1 })
        : t('inspector.spouses_children');
      const partnerRole = sp.relation_type === 'divorced'
        ? t('inspector.former_spouse')
        : (sp.relation_type === 'married' ? t('inspector.spouse') : t('inspector.partner'));
      return `
        <div class="rel-group">
          <div class="rel-group-head">
            <div class="rel-group-label">${esc(title)}${mInfo ? ` — ${esc(mInfo)}` : ''}</div>
            ${isAdmin() ? `<button type="button" class="rel-edit-btn" data-edit-family="${sp.family_id}" title="${esc(t('inspector.edit_relationship'))}" aria-label="${esc(t('inspector.edit_relationship'))}">✎</button>` : ''}
          </div>
          <div class="rel-list">
            ${sp.partner ? relChipHtml(sp.partner, partnerRole) : ''}
            ${sp.children.map(ch => relChipHtml(
              ch,
              ch.relationship && ch.relationship !== 'biological'
                ? t('inspector.child_rel', { rel: childRelLabel(ch.relationship) })
                : t('inspector.child')
            )).join('')}
          </div>
        </div>
      `;
    }).join('');
  }

  if (siblings.length) {
    famHtml += `
      <div class="rel-group">
        <div class="rel-group-label">${esc(t('inspector.siblings_count', { count: siblings.length }))}</div>
        <div class="rel-list">
          ${siblings.map(s => relChipHtml(s, s.is_half ? t('inspector.half_sibling') : t('inspector.sibling'))).join('')}
        </div>
      </div>
    `;
  }

  const personEvidenceIds = new Set(evidence.map(ev => ev.id));

  const canEdit = isAdmin();
  const renderRemarksSection = (compact = false) => {
    if ((compact || !remarks.length) && !canEdit) return '';
    const countLabel = remarks.length ? ` (${remarks.length})` : '';
    const head = `
      <div class="section-head">
        <h3 class="section-title">${esc(t('inspector.remarks_heading'))}${countLabel}</h3>
        ${canEdit ? `<button type="button" id="btn-add-remark" class="btn-xs btn-primary-soft">${esc(t('inspector.add_remark'))}</button>` : ''}
      </div>
    `;
    if (compact || !remarks.length) {
      return `
        <div class="section">
          ${head}
          <div class="remarks-empty">${esc(t('inspector.no_remarks'))}</div>
        </div>
      `;
    }
    const cards = remarks.map(r => {
      const cat = ['story', 'remark', 'bio', 'source_note'].includes(r.category) ? r.category : 'story';
      const catLabel = remarkCategoryLabel(cat);
      const privBadge = (canEdit && r.is_public === false)
        ? `<span class="vis-badge vis-private">${esc(t('privacy.badge_private'))}</span>`
        : '';
      const topHtml = r.title
        ? `<div class="remark-top"><div class="remark-title">${esc(r.title)}</div><span class="remark-cat cat-${esc(cat)}">${esc(catLabel)}</span>${privBadge}</div>`
        : `<div class="remark-top"><span class="remark-cat cat-${esc(cat)}">${esc(catLabel)}</span>${privBadge}</div>`;

      const sourceParts = [];
      const safeSrcUrl = safeHttpUrl(r.source_url);
      if (safeSrcUrl) {
        const lbl = r.source_label || formatUrlHost(safeSrcUrl);
        sourceParts.push(`<a class="remark-source-link" href="${esc(safeSrcUrl)}" target="_blank" rel="noopener noreferrer" title="${esc(safeSrcUrl)}">↗ ${esc(lbl)}</a>`);
      } else if (r.source_label) {
        sourceParts.push(`<span class="remark-source-text">${esc(r.source_label)}</span>`);
      }
      if (r.evidence_id && r.evidence_title) {
        const safeEvUrl = safeHttpUrl(r.evidence_url);
        if (personEvidenceIds.has(r.evidence_id)) {
          sourceParts.push(`<button type="button" class="remark-ev-pill" data-jump-evidence="${r.evidence_id}" title="${esc(t('inspector.jump_to_evidence', { title: r.evidence_title }))}">§ ${esc(r.evidence_title)}</button>`);
        } else if (safeEvUrl) {
          sourceParts.push(`<a class="remark-ev-pill" href="${esc(safeEvUrl)}" target="_blank" rel="noopener noreferrer" title="${esc(r.evidence_title)}">§ ${esc(r.evidence_title)} ↗</a>`);
        } else {
          sourceParts.push(`<span class="remark-ev-pill remark-ev-pill-static" title="${esc(r.evidence_title)}">§ ${esc(r.evidence_title)}</span>`);
        }
      }

      return `
        <div class="remark-card cat-${esc(cat)}" data-remark-id="${r.id}">
          ${topHtml}
          <div class="remark-body">${linkifyText(r.body)}</div>
          <div class="remark-footer">
            <div class="remark-sources">${sourceParts.join('')}</div>
            ${canEdit ? `
              <div class="remark-actions">
                <button type="button" class="btn-xs" data-edit-remark="${r.id}">${esc(t('common.edit'))}</button>
                <button type="button" class="btn-xs btn-danger" data-del-remark="${r.id}">${esc(t('common.delete'))}</button>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
    return `
      <div class="section">
        ${head}
        <div class="remarks-list">${cards}</div>
      </div>
    `;
  };

  return `
    <div class="section">
      <div class="section-head">
        <h3 class="section-title">${esc(t('inspector.life_facts'))}</h3>
        ${canEdit ? `<button type="button" id="btn-add-event" class="btn-xs btn-primary-soft">${esc(t('inspector.add_event'))}</button>` : ''}
      </div>
      ${factsHtml}
    </div>
    ${remarks.length ? renderRemarksSection(false) : ''}
    ${p.notes ? `
      <div class="section">
        <div class="section-head"><h3 class="section-title">${esc(t('inspector.notes'))}</h3></div>
        <div class="notes-box">${linkifyText(p.notes)}</div>
      </div>
    ` : ''}
    <div class="section">
      <div class="section-head"><h3 class="section-title">${esc(t('inspector.immediate_family'))}</h3></div>
      ${famHtml || '<div class="empty-state" style="padding:10px 0">—</div>'}
    </div>
    ${!remarks.length ? renderRemarksSection(true) : ''}
  `;
}

function renderMediaTab({ media }) {
  const canEdit = isAdmin();
  const header = `
    <div class="section-head">
      <h3 class="section-title">${esc(t('inspector.media_heading'))}</h3>
      ${canEdit ? `<button id="btn-upload-media" class="btn-sm btn-primary">${esc(t('inspector.upload_media'))}</button>` : ''}
    </div>
  `;
  if (!media.length) {
    return `${header}<div class="empty-state">${esc(t('inspector.no_media'))}</div>`;
  }
  const cards = media.map(m => {
    const isImg = (m.mime_type || '').startsWith('image/');
    const thumb = isImg
      ? `<img src="${esc(m.thumb_url || m.url)}" alt="${esc(m.title || '')}" loading="lazy">`
      : `<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:26px;color:var(--text-2)">📄</div>`;
    const tagCount = m.tagged_persons?.length || 0;
    const hasCrop = m.crop_x != null && m.crop_y != null && m.crop_w != null && m.crop_h != null;
    const formattedDate = formatDate(m.date_taken);
    const subParts = [m.place, m.caption || m.link_caption].filter(Boolean);
    const subLine = subParts.join(' · ') || (m.role && m.role !== 'photo' ? m.role : '');
    const visBadge = canEdit && m.is_public === 0
      ? `<span class="vis-badge vis-private">${esc(t('privacy.badge_private'))}</span>`
      : (canEdit && m.is_public === 1
        ? `<span class="vis-badge vis-public">${esc(t('privacy.badge_forced_public'))}</span>`
        : '');
    return `
      <div class="media-card">
        <button class="media-thumb-btn" data-open-media="${m.id}" title="${esc(t('common.open_original'))}">
          ${thumb}
          ${m.is_primary ? `<span class="media-primary-badge">★ ${esc(t('inspector.main_badge'))}</span>` : ''}
          ${tagCount > 1 ? `<span class="media-tag-badge" title="${esc(t('inspector.face_tags_count', { count: tagCount }))}">👥 ${tagCount}</span>` : ''}
          ${hasCrop ? `<span class="media-crop-pill" title="${esc(t('inspector.cropped_badge'))}">✂</span>` : ''}
        </button>
        <div class="media-card-body">
          <div class="media-card-title" title="${esc(m.title || m.file_path)}">${esc(m.title || m.caption || m.role || t('forms.type_photo'))} ${visBadge}</div>
          ${formattedDate ? `<div class="media-date-badge" title="${esc(m.date_taken)}">📅 ${esc(formattedDate)}</div>` : ''}
          ${subLine ? `<div class="media-card-sub" title="${esc(subLine)}">${esc(subLine)}</div>` : ''}
          ${canEdit ? `
            <div class="media-card-actions">
              ${(!m.is_primary && isImg) ? `<button class="btn-xs btn-primary-soft" data-set-primary="${m.id}">★ ${esc(t('inspector.set_main'))}</button>` : ''}
              ${isImg ? `<button class="btn-xs" data-crop-media="${m.id}">✂ ${esc(t('inspector.crop_face'))}</button>` : ''}
              <button class="btn-xs" data-edit-media="${m.id}">${esc(t('inspector.edit_media'))}</button>
              <button class="btn-xs btn-danger" data-unlink-media="${m.id}" title="${esc(t('inspector.remove_media'))}">${esc(t('inspector.remove_media'))}</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');

  return `${header}<div class="media-grid">${cards}</div>`;
}

function renderEvidenceTab({ evidence }) {
  const canEdit = isAdmin();
  const header = `
    <div class="section-head">
      <h3 class="section-title">${esc(t('inspector.evidence_heading'))}</h3>
      ${canEdit ? `<button id="btn-add-evidence" class="btn-sm btn-primary">${esc(t('inspector.add_evidence'))}</button>` : ''}
    </div>
  `;
  if (!evidence.length) {
    return `${header}<div class="empty-state">${esc(t('inspector.no_evidence'))}</div>`;
  }
  const cards = evidence.map(ev => {
    const meta = [ev.repository, ev.citation, formatDate(ev.event_date)].filter(Boolean).join(' · ');
    const isImg = (ev.media_mime_type || '').startsWith('image/');
    const safeUrl = safeHttpUrl(ev.url);
    const visVal = ev.is_public === 0 ? '0' : (ev.is_public === 1 ? '1' : 'auto');
    return `
      <div class="evidence-card" data-ev-card="${ev.id}">
        <div class="ev-top">
          <div class="ev-title">${esc(ev.title)}</div>
          <span class="ev-conf conf-${esc(ev.confidence)}">${esc(ev.confidence)}</span>
        </div>
        ${meta ? `<div class="ev-meta">${esc(meta)}</div>` : ''}
        ${ev.claim ? `<span class="ev-claim">Supports: ${esc(ev.claim)}</span>` : ''}
        ${ev.transcription ? `<div class="ev-transcription">${esc(ev.transcription)}</div>` : ''}
        ${ev.notes ? `<div class="ev-meta">${linkifyText(ev.notes)}</div>` : ''}
        <div class="ev-attachments">
          ${ev.media_url && isImg ? `<img class="ev-thumb" src="${esc(ev.media_thumb_url || ev.media_url)}" data-open-ev-media="${ev.link_id}" title="View attached scan">` : ''}
          ${ev.media_url && !isImg ? `<a class="ev-link" href="${esc(ev.media_url)}" target="_blank" rel="noopener">📄 Open local copy ↗</a>` : ''}
          ${safeUrl ? `<a class="ev-link" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">Source link ↗</a>` : ''}
          ${canEdit ? `
            <select class="ev-vis-select" data-ev-vis="${ev.id}" title="${esc(t('privacy.vis_label'))}">
              <option value="auto" ${visVal === 'auto' ? 'selected' : ''}>${esc(t('privacy.vis_auto'))}</option>
              <option value="1" ${visVal === '1' ? 'selected' : ''}>${esc(t('privacy.vis_public'))}</option>
              <option value="0" ${visVal === '0' ? 'selected' : ''}>${esc(t('privacy.vis_private'))}</option>
            </select>
            <button class="btn-xs btn-danger" data-del-ev="${ev.link_id}">${esc(t('common.remove'))}</button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');

  return `${header}<div class="evidence-list">${cards}</div>`;
}

// ---------- Lightbox (Original Image + Hoverable / Toggleable Face-Tag Boxes) ----------
function openLightbox(m, personDetail = null) {
  state.lightboxMedia = m;
  state.lightboxPersonDetail = personDetail;

  lightboxImg.src = m.url;
  lightboxTitle.textContent = m.title || '';

  const formattedDate = formatDate(m.date_taken);
  if (formattedDate) {
    lightboxDateBadge.textContent = `📅 ${formattedDate}`;
    lightboxDateBadge.title = m.date_taken || '';
    lightboxDateBadge.classList.remove('hidden');
  } else {
    lightboxDateBadge.textContent = '';
    lightboxDateBadge.classList.add('hidden');
  }

  lightboxCaption.textContent = [m.caption || m.link_caption, m.place].filter(Boolean).join(' · ');

  const tagged = Array.isArray(m.tagged_persons) ? m.tagged_persons : [];
  const faceTags = tagged.filter(tp =>
    tp.crop_x != null && tp.crop_y != null && tp.crop_w != null && tp.crop_h != null
  );

  lightboxFaceOverlay.classList.toggle('tags-hidden', !state.showFaceTags);
  lightboxFaceOverlay.innerHTML = faceTags.map(tp => {
    const left = (Number(tp.crop_x) * 100).toFixed(4);
    const top = (Number(tp.crop_y) * 100).toFixed(4);
    const width = (Number(tp.crop_w) * 100).toFixed(4);
    const height = (Number(tp.crop_h) * 100).toFixed(4);
    const labelAbove = (Number(tp.crop_y) + Number(tp.crop_h)) > 0.84;
    return `
      <button type="button" class="face-tag-box ${labelAbove ? 'label-above' : ''}"
        data-face-pid="${tp.id}"
        style="left:${left}%;top:${top}%;width:${width}%;height:${height}%"
        title="${esc(tp.name)} — ${esc(t('lightbox.click_tag_hint'))}">
        <span class="face-tag-label">${esc(tp.name)}</span>
      </button>
    `;
  }).join('');

  lightboxTags.innerHTML = tagged.map(tp => {
    const hasBox = tp.crop_x != null && tp.crop_y != null && tp.crop_w != null && tp.crop_h != null;
    return `<button class="btn-xs tag-pill" data-lb-jump="${tp.id}">${hasBox ? '▢ ' : ''}${esc(tp.name)}</button>`;
  }).join('');

  function setHighlight(pid, on) {
    lightboxFaceOverlay.querySelectorAll(`[data-face-pid="${pid}"]`).forEach(el => el.classList.toggle('highlighted', on));
    lightboxTags.querySelectorAll(`[data-lb-jump="${pid}"]`).forEach(el => el.classList.toggle('highlighted', on));
  }

  for (const box of lightboxFaceOverlay.querySelectorAll('[data-face-pid]')) {
    const pid = Number(box.dataset.facePid);
    box.addEventListener('mouseenter', () => setHighlight(pid, true));
    box.addEventListener('mouseleave', () => setHighlight(pid, false));
    box.addEventListener('click', (e) => {
      e.stopPropagation();
      closeLightbox();
      selectPerson(pid, { pan: true });
    });
  }
  for (const b of lightboxTags.querySelectorAll('[data-lb-jump]')) {
    const pid = Number(b.dataset.lbJump);
    b.addEventListener('mouseenter', () => setHighlight(pid, true));
    b.addEventListener('mouseleave', () => setHighlight(pid, false));
    b.addEventListener('click', () => {
      closeLightbox();
      selectPerson(pid, { pan: true });
    });
  }

  const isImg = !m.mime_type || m.mime_type.startsWith('image/');
  const adminRole = isAdmin();
  const canSetPrimary = Boolean(adminRole && personDetail && m.id && isImg && !m.is_primary);
  const canEdit = Boolean(adminRole && m.id);
  const safeSrc = safeHttpUrl(m.source_url);

  lightboxLinks.innerHTML = `
    <div class="lightbox-actions">
      ${faceTags.length ? `<button type="button" class="btn-sm" id="lb-toggle-tags">${esc(state.showFaceTags ? t('lightbox.hide_tags') : t('lightbox.show_tags'))} (${faceTags.length})</button>` : ''}
      ${(canEdit && isImg) ? `<button type="button" class="btn-sm" id="lb-crop-face">✂ ${esc(t('lightbox.crop_tag'))}</button>` : ''}
      ${canSetPrimary ? `<button type="button" class="btn-sm btn-primary" id="lb-set-primary">★ ${esc(t('lightbox.set_primary'))}</button>` : ''}
      ${(personDetail && m.is_primary) ? `<span class="tag tag-gold">★ ${esc(t('lightbox.is_primary'))}</span>` : ''}
      ${canEdit ? `<button type="button" class="btn-sm" id="lb-edit-media">${esc(t('lightbox.edit_photo'))}</button>` : ''}
      <a class="ev-link" href="${esc(m.url)}" target="_blank" rel="noopener">${esc(t('lightbox.open_original'))} ↗</a>
      ${safeSrc ? `<a class="ev-link" href="${esc(safeSrc)}" target="_blank" rel="noopener noreferrer">${esc(t('lightbox.view_source'))} ↗</a>` : ''}
    </div>
  `;

  const toggleBtn = document.getElementById('lb-toggle-tags');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      state.showFaceTags = !state.showFaceTags;
      lightboxFaceOverlay.classList.toggle('tags-hidden', !state.showFaceTags);
      toggleBtn.textContent = `${state.showFaceTags ? t('lightbox.hide_tags') : t('lightbox.show_tags')} (${faceTags.length})`;
    });
  }

  const cropBtn = document.getElementById('lb-crop-face');
  if (cropBtn) {
    cropBtn.addEventListener('click', () => {
      const targetPid = personDetail?.person?.id || state.selectedId || (tagged[0]?.id ?? null);
      openCropEditorModal({
        media: m,
        initialPersonId: targetPid,
        searchPersons: (q, lim) => searchGraphPersons(q, new Set(), lim),
        showToast,
        onSaved: async (data) => {
          await fetchTree({ silent: true });
          const updatedMedia = data?.media ? { ...m, ...data.media } : m;
          if (!lightbox.classList.contains('hidden')) {
            openLightbox(updatedMedia, state.selectedDetail || personDetail);
          }
        },
      });
    });
  }

  const setPrimBtn = document.getElementById('lb-set-primary');
  if (setPrimBtn && personDetail) {
    setPrimBtn.addEventListener('click', async () => {
      setPrimBtn.disabled = true;
      const res = await apiFetch(`/api/persons/${personDetail.person.id}/primary-media`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ media_id: m.id }),
      });
      if (res.ok) {
        m.is_primary = true;
        showToast(t('toast.primary_updated'));
        await fetchTree({ silent: true });
        openLightbox(m, state.selectedDetail || personDetail);
      } else {
        setPrimBtn.disabled = false;
        showToast(t('toast.primary_failed'));
      }
    });
  }

  const editBtn = document.getElementById('lb-edit-media');
  if (editBtn) {
    editBtn.addEventListener('click', () => {
      closeLightbox();
      openEditMediaModal(m, personDetail || state.selectedDetail);
    });
  }

  lightbox.classList.remove('hidden');
}

function closeLightbox() {
  lightbox.classList.add('hidden');
  lightboxImg.src = '';
  lightboxFaceOverlay.innerHTML = '';
  state.lightboxMedia = null;
  state.lightboxPersonDetail = null;
}
lightboxClose.addEventListener('click', closeLightbox);
lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });

// ---------- Shared Person Search Helper ----------
function searchGraphPersons(query, excludeIds = new Set(), limit = 25) {
  if (!state.graph) return [];
  const q = (query || '').trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  const scored = [];
  for (const p of state.graph.persons) {
    if (excludeIds.has(p.id)) continue;
    if (!tokens.length) {
      scored.push({ p, score: p.thumb_url ? 5 : 0 });
      continue;
    }
    const hay = [
      p.display_name, p.given_name, p.surname, p.married_name, p.nickname,
      ...(p.alt_names || []),
      p.birth_place, p.death_place,
      p.birth_year ? String(p.birth_year) : '',
      p.death_year ? String(p.death_year) : '',
      p.geni_id || '',
    ].join(' ').toLowerCase();
    let ok = true;
    for (const t of tokens) {
      if (!hay.includes(t)) { ok = false; break; }
    }
    if (!ok) continue;
    let score = 0;
    if (p.display_name.toLowerCase().startsWith(q)) score += 100;
    if ((p.nickname || '').toLowerCase() === q) score += 90;
    if ((p.given_name || '').toLowerCase().startsWith(tokens[0])) score += 40;
    if ((p.surname || '').toLowerCase().startsWith(tokens[0])) score += 35;
    if (p.thumb_url) score += 5;
    scored.push({ p, score });
  }
  scored.sort((a, b) => b.score - a.score || a.p.display_name.localeCompare(b.p.display_name));
  return scored.slice(0, limit).map(s => s.p);
}

// ---------- Form Modals ----------
function closeFormModal() {
  revokeTrackedObjectUrls();
  formModal.classList.add('hidden');
  modalForm.innerHTML = '';
  modalForm.onsubmit = null;
}
formModalClose.addEventListener('click', closeFormModal);
formModal.addEventListener('click', (e) => { if (e.target === formModal) closeFormModal(); });

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// ---------- Feature 1: Add Relative Modal (Create New or Link Existing) ----------
function openAddRelativeModal(anchorId, relation, presetSex = null) {
  const anchor = state.graph?.personById.get(anchorId);
  if (!anchor) return;

  const relLabel = relationLabel(relation);
  formModalTitle.textContent = t('forms.add_rel_title', { rel: relLabel, name: anchor.display_name });

  const defaultSex = presetSex
    || (['father', 'brother', 'son'].includes(relation) ? 'M'
      : ['mother', 'sister', 'daughter'].includes(relation) ? 'F'
      : (anchor.sex === 'M' ? 'F' : anchor.sex === 'F' ? 'M' : 'U'));

  // Smart living default
  let defaultLiving = true;
  if (relation === 'father' || relation === 'mother') {
    if (anchor.birth_year && anchor.birth_year < 1945) defaultLiving = false;
    else defaultLiving = !!anchor.is_living && (!anchor.birth_year || anchor.birth_year >= 1955);
  } else if (relation === 'son' || relation === 'daughter') {
    if (anchor.birth_year && anchor.birth_year < 1905) defaultLiving = false;
    else defaultLiving = !!anchor.is_living || (anchor.birth_year && anchor.birth_year >= 1920);
  } else {
    defaultLiving = !!anchor.is_living || (anchor.birth_year && anchor.birth_year >= 1935);
  }

  // Relationship context data from graph
  const partnerFams = state.graph.famsAsPartner.get(anchorId) || [];
  const parentLinks = state.graph.famsAsChild.get(anchorId) || [];

  function familyLabel(fam) {
    const p1 = fam.partner1_id ? state.graph.personById.get(fam.partner1_id) : null;
    const p2 = fam.partner2_id ? state.graph.personById.get(fam.partner2_id) : null;
    const names = [p1?.display_name, p2?.display_name].filter(Boolean);
    return names.length ? names.join(' & ') : `Family #${fam.id}`;
  }

  function suggestSurnameForChild(famIdVal) {
    if (!famIdVal || famIdVal === 'new') return anchor.surname || '';
    const fam = state.graph.familyById.get(Number(famIdVal));
    if (!fam) return anchor.surname || '';
    const p1 = fam.partner1_id ? state.graph.personById.get(fam.partner1_id) : null;
    const p2 = fam.partner2_id ? state.graph.personById.get(fam.partner2_id) : null;
    if (p1?.sex === 'M' && p1.surname) return p1.surname;
    if (p2?.sex === 'M' && p2.surname) return p2.surname;
    return anchor.surname || p1?.surname || p2?.surname || '';
  }

  // Build context box HTML depending on relation
  let contextHtml = '';
  let initialFamId = 'new';

  if (relation === 'son' || relation === 'daughter') {
    const famOptions = partnerFams.map(f => {
      const otherId = f.partner1_id === anchorId ? f.partner2_id : f.partner1_id;
      const other = otherId ? state.graph.personById.get(otherId) : null;
      const label = other
        ? `With ${other.display_name}${f.marriage_year ? ` (m. ${f.marriage_year})` : ''}`
        : `Existing single-parent family (#${f.id})`;
      return { id: String(f.id), label, hasOther: !!other };
    });
    const preferred = famOptions.find(o => o.hasOther) || famOptions[0];
    initialFamId = preferred ? preferred.id : 'new';

    contextHtml = `
      <div class="rel-context-box">
        <div class="form-row-wide">
          <div class="field">
            <label>Other parent / family</label>
            <select name="family_id" id="rel-family-select">
              ${famOptions.map(o => `<option value="${esc(o.id)}" ${o.id === initialFamId ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
              <option value="new" ${initialFamId === 'new' ? 'selected' : ''}>Only ${esc(anchor.display_name)} (new/unknown other parent)</option>
            </select>
          </div>
          <div class="field">
            <label>Relationship</label>
            <select name="relationship">
              <option value="biological" selected>Biological</option>
              <option value="adopted">Adopted</option>
              <option value="step">Step-child</option>
              <option value="foster">Foster</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>
        </div>
      </div>
    `;
  } else if (relation === 'partner') {
    const openSingleFams = partnerFams.filter(f => (f.partner1_id === null || f.partner2_id === null));
    const defaultRelType = (anchor.birth_year && anchor.birth_year < 1970) ? 'married' : 'partner';
    const openFamSelect = openSingleFams.length ? `
      <div class="field">
        <label>Attach to family</label>
        <select name="family_id" id="rel-family-select">
          ${openSingleFams.map((f, i) => {
            const kids = (state.graph.childrenByFam.get(f.id) || [])
              .map(c => state.graph.personById.get(c.child_id)?.display_name)
              .filter(Boolean);
            const kidStr = kids.length ? ` — children: ${kids.slice(0, 3).join(', ')}${kids.length > 3 ? '…' : ''}` : '';
            return `<option value="${f.id}" ${i === 0 ? 'selected' : ''}>Complete existing family (#${f.id}${esc(kidStr)})</option>`;
          }).join('')}
          <option value="new">New partnership / marriage</option>
        </select>
      </div>
    ` : '<input type="hidden" name="family_id" value="new">';

    contextHtml = `
      <div class="rel-context-box">
        ${openFamSelect}
        <div class="form-row">
          <div class="field">
            <label>Relationship type</label>
            <select name="relation_type">
              <option value="married" ${defaultRelType === 'married' ? 'selected' : ''}>Married</option>
              <option value="partner" ${defaultRelType === 'partner' ? 'selected' : ''}>Partner / unmarried</option>
              <option value="divorced">Divorced / former</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>
          <div class="field">
            <label>${esc(t('forms.marriage_date'))}</label>
            ${datePickerHtml('marriage_date', '')}
          </div>
        </div>
        <div class="field">
          <label>Marriage place (optional)</label>
          <input name="marriage_place" placeholder="e.g. Urk, Nederland">
        </div>
      </div>
    `;
  } else if (relation === 'father' || relation === 'mother') {
    const openParentFams = parentLinks.filter(({ family }) => family.partner1_id === null || family.partner2_id === null);
    const fullParentFams = parentLinks.filter(({ family }) => family.partner1_id !== null && family.partner2_id !== null);
    const preselectOpen = openParentFams[0]?.family.id ? String(openParentFams[0].family.id) : 'new';

    const existingHint = fullParentFams.length
      ? `<div class="rel-hint">Note: <strong>${esc(anchor.display_name)}</strong> already has recorded parents (${esc(fullParentFams.map(x => familyLabel(x.family)).join('; '))}). Adding another creates an additional parent family (e.g. adoptive/step).</div>`
      : '';

    contextHtml = `
      <div class="rel-context-box">
        ${existingHint}
        <div class="form-row-wide">
          <div class="field">
            <label>Parent family</label>
            <select name="family_id" id="rel-family-select">
              ${openParentFams.map(({ family }) => {
                const otherId = family.partner1_id || family.partner2_id;
                const other = otherId ? state.graph.personById.get(otherId) : null;
                const lbl = other ? `Join existing parent family with ${other.display_name}` : `Join existing empty parent family (#${family.id})`;
                return `<option value="${family.id}" ${String(family.id) === preselectOpen ? 'selected' : ''}>${esc(lbl)}</option>`;
              }).join('')}
              <option value="new" ${preselectOpen === 'new' ? 'selected' : ''}>${openParentFams.length ? 'Create separate / additional parent family' : `Create new parent family for ${esc(anchor.display_name)}`}</option>
            </select>
          </div>
          <div class="field">
            <label>Parentage</label>
            <select name="relationship">
              <option value="biological" ${!fullParentFams.length ? 'selected' : ''}>Biological</option>
              <option value="adopted" ${fullParentFams.length ? 'selected' : ''}>Adopted</option>
              <option value="step">Step-parent</option>
              <option value="foster">Foster</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>
        </div>
      </div>
    `;
  } else if (relation === 'brother' || relation === 'sister') {
    if (parentLinks.length > 0) {
      contextHtml = `
        <div class="rel-context-box">
          <div class="form-row-wide">
            <div class="field">
              <label>Shared parent family</label>
              <select name="family_id" id="rel-family-select">
                ${parentLinks.map(({ family, relationship }, idx) =>
                  `<option value="${family.id}" ${idx === 0 ? 'selected' : ''}>Parents: ${esc(familyLabel(family))}${relationship !== 'biological' ? ` (${relationship})` : ''}</option>`
                ).join('')}
              </select>
            </div>
            <div class="field">
              <label>Relationship</label>
              <select name="relationship">
                <option value="biological" selected>Biological</option>
                <option value="adopted">Adopted</option>
                <option value="step">Step-sibling</option>
                <option value="foster">Foster</option>
              </select>
            </div>
          </div>
        </div>
      `;
    } else {
      contextHtml = `
        <div class="rel-context-box">
          <div class="rel-hint">No parents recorded yet for <strong>${esc(anchor.display_name)}</strong> — a shared parent family will be created automatically so you can add their parents later.</div>
          <input type="hidden" name="family_id" value="new">
          <div class="field">
            <label>Relationship</label>
            <select name="relationship">
              <option value="biological" selected>Biological</option>
              <option value="adopted">Adopted</option>
              <option value="step">Step-sibling</option>
              <option value="foster">Foster</option>
            </select>
          </div>
        </div>
      `;
    }
  }

  // Initial surname suggestion
  let initialSurname = '';
  let surnamePlaceholder = 'Birth surname';
  if (relation === 'son' || relation === 'daughter') {
    initialSurname = suggestSurnameForChild(initialFamId);
  } else if (relation === 'father' || relation === 'brother' || relation === 'sister') {
    initialSurname = anchor.surname || '';
  } else {
    surnamePlaceholder = 'Maiden / birth surname';
  }

  modalForm.innerHTML = `
    <div id="rel-error" class="form-error hidden"></div>

    <div class="modal-mode-tabs" role="tablist">
      <button type="button" class="modal-mode-tab active" data-rel-mode="create">Create new person</button>
      <button type="button" class="modal-mode-tab" data-rel-mode="link">Link existing person</button>
    </div>

    ${contextHtml}

    <div id="rel-create-panel" style="display:flex;flex-direction:column;gap:10px">
      <div class="form-row">
        <div class="field">
          <label>Given name(s)</label>
          <input name="given_name" id="rel-given-input" placeholder="e.g. Jan" autocomplete="off">
        </div>
        <div class="field">
          <label>Birth surname</label>
          <input name="surname" id="rel-surname-input" value="${esc(initialSurname)}" placeholder="${esc(surnamePlaceholder)}" autocomplete="off">
        </div>
      </div>

      <div class="form-row" style="align-items:end">
        <div class="field">
          <label>Sex</label>
          <select name="sex">
            <option value="M" ${defaultSex === 'M' ? 'selected' : ''}>Male</option>
            <option value="F" ${defaultSex === 'F' ? 'selected' : ''}>Female</option>
            <option value="X" ${defaultSex === 'X' ? 'selected' : ''}>Other</option>
            <option value="U" ${defaultSex === 'U' ? 'selected' : ''}>Unknown</option>
          </select>
        </div>
        <div class="field" style="padding-bottom:7px">
          <label class="check-row">
            <input type="checkbox" name="is_living" id="rel-living-check" ${defaultLiving ? 'checked' : ''}>
            Living person
          </label>
        </div>
      </div>

      <div class="form-row">
        <div class="field">
          <label>${esc(t('forms.birth_date'))}</label>
          ${datePickerHtml('birth_date', '')}
        </div>
        <div class="field">
          <label>${esc(t('forms.birth_place'))}</label>
          <input name="birth_place" placeholder="${esc(t('forms.place_ph'))}">
        </div>
      </div>

      <div class="form-row ${defaultLiving ? 'hidden' : ''}" id="rel-death-row">
        <div class="field">
          <label>${esc(t('forms.death_date'))}</label>
          ${datePickerHtml('death_date', '')}
        </div>
        <div class="field">
          <label>${esc(t('forms.death_place'))}</label>
          <input name="death_place" placeholder="e.g. Emmeloord, Nederland">
        </div>
      </div>

      <div class="field">
        <label>Profile photo (optional)</label>
        <div class="rel-photo-row">
          <img id="rel-photo-preview" class="rel-photo-thumb hidden" alt="Preview">
          <input type="file" name="photo" id="rel-photo-input" accept="image/*" style="flex:1;min-width:0">
        </div>
      </div>

      <div class="field">
        <label>Notes (optional)</label>
        <textarea name="notes" style="min-height:54px" placeholder="Optional biography, source, or note…"></textarea>
      </div>
    </div>

    <div id="rel-link-panel" class="hidden" style="display:flex;flex-direction:column;gap:8px">
      <div class="field">
        <label>Find existing person in tree</label>
        <input type="search" id="rel-existing-search" placeholder="Type name, maiden name, birth year, place…" autocomplete="off">
      </div>
      <div id="rel-existing-list" class="existing-picker-list"></div>
    </div>

    <div class="form-footer">
      <button type="button" class="btn-sm" id="fm-cancel">Cancel</button>
      <button type="submit" class="btn-sm btn-primary" id="rel-submit-btn">Add ${esc(relLabel)}</button>
    </div>
  `;

  hydrateDatePickers(modalForm);
  let mode = 'create';
  let selectedExistingId = null;
  let surnameTouched = false;

  const errBox = document.getElementById('rel-error');
  const createPanel = document.getElementById('rel-create-panel');
  const linkPanel = document.getElementById('rel-link-panel');
  const submitBtn = document.getElementById('rel-submit-btn');
  const givenInput = document.getElementById('rel-given-input');
  const surnameInput = document.getElementById('rel-surname-input');
  const livingCheck = document.getElementById('rel-living-check');
  const deathRow = document.getElementById('rel-death-row');
  const famSelect = document.getElementById('rel-family-select');
  const photoInput = document.getElementById('rel-photo-input');
  const photoPreview = document.getElementById('rel-photo-preview');
  const existingSearch = document.getElementById('rel-existing-search');
  const existingList = document.getElementById('rel-existing-list');

  function showErr(msg) {
    if (!msg) { errBox.classList.add('hidden'); errBox.textContent = ''; return; }
    errBox.textContent = msg;
    errBox.classList.remove('hidden');
  }

  surnameInput.addEventListener('input', () => { surnameTouched = true; });
  if (famSelect && (relation === 'son' || relation === 'daughter')) {
    famSelect.addEventListener('change', () => {
      if (!surnameTouched) {
        surnameInput.value = suggestSurnameForChild(famSelect.value);
      }
    });
  }

  livingCheck.addEventListener('change', () => {
    deathRow.classList.toggle('hidden', livingCheck.checked);
  });

  photoInput.addEventListener('change', () => {
    const file = photoInput.files?.[0];
    if (file && file.type.startsWith('image/')) {
      photoPreview.src = trackObjectUrl(file);
      photoPreview.classList.remove('hidden');
    } else {
      photoPreview.classList.add('hidden');
      photoPreview.removeAttribute('src');
    }
  });

  function renderExistingList() {
    const matches = searchGraphPersons(existingSearch.value, new Set([anchorId]), 30);
    if (!matches.length) {
      existingList.innerHTML = '<div class="empty-state" style="padding:14px">No matching people found.</div>';
      return;
    }
    existingList.innerHTML = matches.map(p => {
      const sub = [yearsStr(p), (p.birth_place || '').split(',')[0]].filter(Boolean).join(' · ');
      return `
        <button type="button" class="existing-pick-row ${selectedExistingId === p.id ? 'selected' : ''}" data-pick-id="${p.id}">
          <span class="existing-pick-main">${esc(p.display_name)}</span>
          <span class="existing-pick-sub">${esc(sub || `#${p.id}`)}</span>
        </button>
      `;
    }).join('');
    for (const row of existingList.querySelectorAll('[data-pick-id]')) {
      row.addEventListener('click', () => {
        selectedExistingId = Number(row.dataset.pickId);
        showErr('');
        renderExistingList();
      });
    }
  }

  existingSearch.addEventListener('input', renderExistingList);

  for (const tab of modalForm.querySelectorAll('[data-rel-mode]')) {
    tab.addEventListener('click', () => {
      mode = tab.dataset.relMode;
      showErr('');
      for (const t of modalForm.querySelectorAll('[data-rel-mode]')) {
        t.classList.toggle('active', t.dataset.relMode === mode);
      }
      createPanel.classList.toggle('hidden', mode !== 'create');
      linkPanel.classList.toggle('hidden', mode !== 'link');
      submitBtn.textContent = mode === 'create' ? `Add ${relLabel}` : `Link ${relLabel}`;
      if (mode === 'link') {
        renderExistingList();
        existingSearch.focus();
      } else {
        givenInput.focus();
      }
    });
  }

  document.getElementById('fm-cancel').onclick = closeFormModal;

  modalForm.onsubmit = async (e) => {
    e.preventDefault();
    showErr('');
    const fd = new FormData(modalForm);
    const payload = {
      relation,
      family_id: fd.get('family_id') || 'new',
      relationship: fd.get('relationship') || 'biological',
    };
    if (relation === 'partner') {
      payload.relation_type = fd.get('relation_type') || 'partner';
      payload.marriage_date = fd.get('marriage_date') || '';
      payload.marriage_place = fd.get('marriage_place') || '';
    }

    if (mode === 'link') {
      if (!selectedExistingId) {
        showErr('Please select an existing person from the list.');
        return;
      }
      payload.existing_person_id = selectedExistingId;
    } else {
      const given = String(fd.get('given_name') || '').trim();
      const surname = String(fd.get('surname') || '').trim();
      if (!given && !surname) {
        showErr('Please enter at least a given name or birth surname.');
        givenInput.focus();
        return;
      }
      const isLiving = livingCheck.checked;
      payload.person = {
        given_name: given,
        surname,
        sex: fd.get('sex') || defaultSex,
        is_living: isLiving,
        birth_date: String(fd.get('birth_date') || '').trim(),
        birth_place: String(fd.get('birth_place') || '').trim(),
        death_date: isLiving ? '' : String(fd.get('death_date') || '').trim(),
        death_place: isLiving ? '' : String(fd.get('death_place') || '').trim(),
        notes: String(fd.get('notes') || '').trim(),
      };
    }

    submitBtn.disabled = true;
    const origLabel = submitBtn.textContent;
    submitBtn.textContent = 'Saving…';

    try {
      const res = await apiFetch(`/api/persons/${anchorId}/relatives`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      const createdPerson = data.person?.person;
      const newId = createdPerson?.id;

      // Optional profile photo upload right after creating new person
      const photoFile = mode === 'create' ? photoInput.files?.[0] : null;
      if (newId && photoFile) {
        const b64 = await fileToBase64(photoFile);
        await apiFetch(`/api/persons/${newId}/media`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            file_base64: b64,
            filename: photoFile.name,
            title: createdPerson.computed_display_name || photoFile.name,
            role: 'portrait',
            is_primary: true,
          }),
        });
      }

      closeFormModal();
      await fetchTree({ silent: true, refit: false });

      if (newId) {
        // Ensure new person is visible; if hidden in current hourglass subset, refocus on anchor so both appear
        const isVisible = state.layout?.nodes.some(n => n.personId === newId);
        if (!isVisible) {
          setFocus(anchorId, { pushHistory: true, select: false, fit: false });
        }
        selectPerson(newId, { pan: true });
      }
      const name = createdPerson?.computed_display_name || relLabel;
      showToast(mode === 'create' ? `Added ${name}` : `Linked ${name}`);
    } catch (err) {
      showErr(err.message);
      submitBtn.disabled = false;
      submitBtn.textContent = origLabel;
    }
  };

  formModal.classList.remove('hidden');
  setTimeout(() => givenInput.focus(), 20);
}

// ---------- Edit Person Modal (+ Delete Person) ----------
function openEditPersonModal(detail) {
  const p = detail.person;
  formModalTitle.textContent = t('forms.edit_person_title', { name: p.computed_display_name });
  modalForm.innerHTML = `
    <div class="form-row">
      <div class="field"><label>${esc(t('forms.given_name'))}</label><input name="given_name" value="${esc(p.given_name)}"></div>
      <div class="field"><label>${esc(t('forms.birth_surname'))}</label><input name="surname" value="${esc(p.surname)}"></div>
    </div>
    <div class="form-row">
      <div class="field"><label>${esc(t('forms.display_name'))}</label><input name="display_name" value="${esc(p.display_name)}" placeholder="${esc(t('forms.display_name_ph'))}"></div>
      <div class="field"><label>${esc(t('forms.nickname'))}</label><input name="nickname" value="${esc(p.nickname)}"></div>
    </div>
    <div class="form-row">
      <div class="field"><label>${esc(t('forms.married_surname'))}</label><input name="married_name" value="${esc(p.married_name)}"></div>
      <div class="field"><label>${esc(t('forms.sex'))}</label>
        <select name="sex">
          <option value="M" ${p.sex === 'M' ? 'selected' : ''}>${esc(t('common.male'))}</option>
          <option value="F" ${p.sex === 'F' ? 'selected' : ''}>${esc(t('common.female'))}</option>
          <option value="X" ${p.sex === 'X' ? 'selected' : ''}>${esc(t('common.other'))}</option>
          <option value="U" ${p.sex === 'U' ? 'selected' : ''}>${esc(t('common.unknown'))}</option>
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="field"><label>${esc(t('forms.birth_date'))}</label>${datePickerHtml('birth_date', p.birth_date || '')}</div>
      <div class="field"><label>${esc(t('forms.birth_place'))}</label><input name="birth_place" value="${esc(p.birth_place)}"></div>
    </div>
    <div class="form-row">
      <div class="field"><label>${esc(t('forms.death_date'))}</label>${datePickerHtml('death_date', p.death_date || '')}</div>
      <div class="field"><label>${esc(t('forms.death_place'))}</label><input name="death_place" value="${esc(p.death_place)}"></div>
    </div>
    <div class="form-row">
      <div class="field"><label>${esc(t('forms.burial_date'))}</label>${datePickerHtml('burial_date', p.burial_date || '')}</div>
      <div class="field"><label>${esc(t('forms.burial_place'))}</label><input name="burial_place" value="${esc(p.burial_place || '')}"></div>
    </div>
    <div class="form-row">
      <div class="field"><label>${esc(t('forms.occupation'))}</label><input name="occupation" value="${esc(p.occupation)}"></div>
      <div class="field"><label>${esc(t('forms.status'))}</label>
        <select name="is_living">
          <option value="0" ${!p.is_living ? 'selected' : ''}>${esc(t('common.deceased'))}</option>
          <option value="1" ${p.is_living ? 'selected' : ''}>${esc(t('common.living'))}</option>
        </select>
      </div>
    </div>
    <div class="field"><label>${esc(t('forms.notes_bio'))}</label><textarea name="notes">${esc(p.notes)}</textarea></div>
    <div class="form-footer-split">
      <button type="button" class="btn-sm btn-danger-outline" id="fm-delete-person">${esc(t('forms.delete_person'))}</button>
      <div class="form-footer-right">
        <button type="button" class="btn-sm" id="fm-cancel">${esc(t('common.cancel'))}</button>
        <button type="submit" class="btn-sm btn-primary">${esc(t('common.save_changes'))}</button>
      </div>
    </div>
  `;
  hydrateDatePickers(modalForm);
  document.getElementById('fm-cancel').onclick = closeFormModal;
  document.getElementById('fm-delete-person').onclick = async () => {
    const ok = confirm(
      `Permanently delete ${p.computed_display_name} (#${p.id})?\n\n` +
      `This removes their profile, family links, events, and evidence links. This cannot be undone.`
    );
    if (!ok) return;
    const res = await apiFetch(`/api/persons/${p.id}`, { method: 'DELETE' });
    if (res.ok) {
      closeFormModal();
      closeQuickAdd();
      if (state.selectedId === p.id) closeInspector();
      if (state.focusId === p.id) {
        state.focusId = state.rootId;
        if (state.focusId) saveLastFocus(state.focusId);
      }
      state.history = state.history.filter(id => id !== p.id);
      state.historyIdx = Math.min(state.historyIdx, state.history.length - 1);
      await fetchTree({ silent: true, refit: false });
      showToast(`Deleted ${p.computed_display_name}`);
    } else {
      showToast('Failed to delete person');
    }
  };
  modalForm.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(modalForm);
    const payload = Object.fromEntries(fd.entries());
    payload.is_living = payload.is_living === '1';
    const res = await apiFetch(`/api/persons/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      closeFormModal();
      showToast('Person updated');
      await fetchTree({ silent: true });
    }
  };
  formModal.classList.remove('hidden');
}

// ---------- Feature 2: Upload, Edit, Tag & Delete Photo / Media Modals ----------
function openUploadMediaModal(detail) {
  const p = detail.person;
  const hasProfilePhoto = !!p.photo_url;
  const defaultRole = hasProfilePhoto ? 'photo' : 'portrait';

  formModalTitle.textContent = `Upload Photo / Media — ${p.computed_display_name}`;
  modalForm.innerHTML = `
    <div id="up-error" class="form-error hidden"></div>
    <div class="media-preview-box" id="up-preview-box">Choose an image or document to preview</div>
    <div class="field">
      <label>File (image, PDF, etc.)</label>
      <input type="file" name="file" id="up-file-input" required>
    </div>
    <div class="form-row">
      <div class="field"><label>Title</label><input name="title" id="up-title-input" placeholder="e.g. Portrait 1965"></div>
      <div class="field"><label>Role</label>
        <select name="role" id="up-role-select">
          <option value="portrait" ${defaultRole === 'portrait' ? 'selected' : ''}>Portrait</option>
          <option value="photo" ${defaultRole === 'photo' ? 'selected' : ''}>Photo</option>
          <option value="document" ${defaultRole === 'document' ? 'selected' : ''}>Document</option>
          <option value="headstone" ${defaultRole === 'headstone' ? 'selected' : ''}>Headstone</option>
          <option value="other" ${defaultRole === 'other' ? 'selected' : ''}>Other</option>
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="field">
        <label>${esc(t('forms.date_taken'))}</label>
        ${datePickerHtml('date_taken', '', 'up-date-picker')}
        <div id="up-exif-hint" class="gdp-exif-hint hidden"></div>
      </div>
      <div class="field"><label>${esc(t('forms.place_label'))}</label><input name="place" placeholder="${esc(t('forms.place_ph'))}"></div>
    </div>
    <div class="field"><label>Caption / description</label><input name="caption" placeholder="Context, people in photo, details…"></div>
    <div class="field"><label>Source URL (optional)</label><input name="source_url" type="url" placeholder="https://…"></div>
    <label class="check-row" id="up-primary-wrap">
      <input type="checkbox" name="is_primary" id="up-primary-check" ${!hasProfilePhoto ? 'checked' : ''}>
      Set as main profile picture for ${esc(p.computed_display_name)}
    </label>
    <div class="form-footer">
      <button type="button" class="btn-sm" id="fm-cancel">Cancel</button>
      <button type="submit" class="btn-sm btn-primary" id="up-submit-btn">Upload</button>
    </div>
  `;

  hydrateDatePickers(modalForm);
  const fileInput = document.getElementById('up-file-input');
  const previewBox = document.getElementById('up-preview-box');
  const titleInput = document.getElementById('up-title-input');
  const roleSelect = document.getElementById('up-role-select');
  const primaryCheck = document.getElementById('up-primary-check');
  const errBox = document.getElementById('up-error');
  const submitBtn = document.getElementById('up-submit-btn');
  const datePickerEl = document.getElementById('up-date-picker');
  const exifHintEl = document.getElementById('up-exif-hint');

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (exifHintEl) { exifHintEl.textContent = ''; exifHintEl.classList.add('hidden'); }
    if (!file) {
      previewBox.textContent = 'Choose an image or document to preview';
      return;
    }
    if (!titleInput.value.trim()) {
      titleInput.value = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    }
    if (file.type.startsWith('image/')) {
      const url = trackObjectUrl(file);
      previewBox.innerHTML = `<img src="${url}" alt="Preview">`;
      if (datePickerEl && !getDatePickerValue(datePickerEl)) {
        const exif = await extractExifDate(file);
        if (exif && !getDatePickerValue(datePickerEl)) {
          setDatePickerValue(datePickerEl, exif.gedcom);
          if (exifHintEl) {
            exifHintEl.textContent = t('date.exif_detected', { date: formatDate(exif.gedcom) });
            exifHintEl.classList.remove('hidden');
          }
        }
      }
    } else {
      previewBox.innerHTML = `<span>📄 ${esc(file.name)} (${esc(formatBytes(file.size))})</span>`;
      if (file.type === 'application/pdf') {
        roleSelect.value = 'document';
        primaryCheck.checked = false;
      }
    }
  });

  document.getElementById('fm-cancel').onclick = closeFormModal;
  modalForm.onsubmit = async (e) => {
    e.preventDefault();
    errBox.classList.add('hidden');
    const file = fileInput.files?.[0];
    if (!file) return;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Uploading…';
    try {
      const b64 = await fileToBase64(file);
      const fd = new FormData(modalForm);
      const res = await apiFetch(`/api/persons/${p.id}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file_base64: b64,
          filename: file.name,
          title: String(fd.get('title') || '').trim() || file.name,
          caption: String(fd.get('caption') || '').trim(),
          date_taken: String(fd.get('date_taken') || '').trim(),
          place: String(fd.get('place') || '').trim(),
          source_url: String(fd.get('source_url') || '').trim(),
          role: fd.get('role') || 'photo',
          media_type: (fd.get('role') === 'document') ? 'document' : '',
          is_primary: primaryCheck.checked,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Upload failed (${res.status})`);
      closeFormModal();
      showToast('Photo uploaded');
      await fetchTree({ silent: true });
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Upload';
    }
  };
  formModal.classList.remove('hidden');
}

function openRemoveMediaChoiceModal(person, m) {
  formModalTitle.textContent = 'Remove Photo / Media';
  modalForm.innerHTML = `
    <div class="media-edit-top">
      ${(m.mime_type || '').startsWith('image/')
        ? `<img class="media-edit-thumb" src="${esc(m.thumb_url || m.url)}" alt="">`
        : '<div class="media-edit-thumb">📄</div>'}
      <div class="media-edit-info">
        <div class="media-edit-path">${esc(m.title || m.file_path)}</div>
        <div>Only linked to <strong>${esc(person.computed_display_name)}</strong> (not referenced by other people or evidence).</div>
      </div>
    </div>
    <div class="rel-hint">
      Choose whether to just unlink this item from ${esc(person.computed_display_name)}, or delete the file permanently from Maartens Archief and disk.
    </div>
    <div class="form-footer-split">
      <button type="button" class="btn-sm btn-danger-outline" id="rm-delete-perm">Delete permanently</button>
      <div class="form-footer-right">
        <button type="button" class="btn-sm" id="fm-cancel">Cancel</button>
        <button type="button" class="btn-sm btn-primary" id="rm-unlink-only">Unlink only</button>
      </div>
    </div>
  `;
  document.getElementById('fm-cancel').onclick = closeFormModal;
  document.getElementById('rm-unlink-only').onclick = async () => {
    const res = await apiFetch(`/api/persons/${person.id}/media/${m.id}`, { method: 'DELETE' });
    if (res.ok) {
      closeFormModal();
      showToast('Media unlinked');
      await fetchTree({ silent: true });
    }
  };
  document.getElementById('rm-delete-perm').onclick = async () => {
    const res = await apiFetch(`/api/media/${m.id}`, { method: 'DELETE' });
    if (res.ok) {
      closeFormModal();
      showToast('Photo deleted permanently');
      await fetchTree({ silent: true });
    }
  };
  modalForm.onsubmit = (e) => e.preventDefault();
  formModal.classList.remove('hidden');
}

function openEditMediaModal(mediaItem, personDetail) {
  const p = personDetail?.person || null;
  let currentTags = (mediaItem.tagged_persons || []).map(t => ({ ...t }));
  const isImg = (mediaItem.mime_type || '').startsWith('image/');
  const evCount = mediaItem.evidence_count || 0;
  const metaSummary = [
    mediaItem.mime_type,
    formatBytes(mediaItem.file_size),
    (mediaItem.width && mediaItem.height) ? `${mediaItem.width}×${mediaItem.height}` : '',
  ].filter(Boolean).join(' · ');

  formModalTitle.textContent = 'Edit Photo / Media';
  modalForm.innerHTML = `
    <div id="em-error" class="form-error hidden"></div>

    <div class="media-edit-top">
      ${isImg
        ? `<img class="media-edit-thumb" src="${esc(mediaItem.thumb_url || mediaItem.url)}" alt="">`
        : '<div class="media-edit-thumb">📄</div>'}
      <div class="media-edit-info">
        <div class="media-edit-path" title="${esc(mediaItem.file_path || '')}">${esc(mediaItem.title || mediaItem.file_path || 'Media')}</div>
        ${metaSummary ? `<div>${esc(metaSummary)}</div>` : ''}
        <div><a class="ev-link" href="${esc(mediaItem.url)}" target="_blank" rel="noopener">Open full file ↗</a></div>
      </div>
    </div>

    <div class="form-row">
      <div class="field">
        <label>Title</label>
        <input name="title" value="${esc(mediaItem.title || '')}" placeholder="Photo title">
      </div>
      <div class="field">
        <label>Role${p ? ` (for ${esc(p.computed_display_name)})` : ''}</label>
        <select name="role">
          <option value="portrait" ${mediaItem.role === 'portrait' ? 'selected' : ''}>Portrait</option>
          <option value="photo" ${(!mediaItem.role || mediaItem.role === 'photo') ? 'selected' : ''}>Photo</option>
          <option value="document" ${mediaItem.role === 'document' ? 'selected' : ''}>Document</option>
          <option value="headstone" ${mediaItem.role === 'headstone' ? 'selected' : ''}>Headstone</option>
          <option value="other" ${mediaItem.role === 'other' ? 'selected' : ''}>Other</option>
        </select>
      </div>
    </div>

    <div class="form-row">
      <div class="field">
        <label>${esc(t('forms.date_taken'))}</label>
        ${datePickerHtml('date_taken', mediaItem.date_taken || '')}
      </div>
      <div class="field">
        <label>${esc(t('forms.place_label'))}</label>
        <input name="place" value="${esc(mediaItem.place || '')}" placeholder="${esc(t('forms.place_ph'))}">
      </div>
    </div>

    <div class="field">
      <label>Caption / description</label>
      <textarea name="caption" style="min-height:56px" placeholder="Context, event, people pictured…">${esc(mediaItem.caption || mediaItem.link_caption || '')}</textarea>
    </div>

    <div class="field">
      <label>Source URL</label>
      <input name="source_url" type="url" value="${esc(mediaItem.source_url || '')}" placeholder="https://…">
    </div>

    <div class="field">
      <label>${esc(t('privacy.vis_label'))}</label>
      <select name="is_public">
        <option value="auto" ${mediaItem.is_public === null || mediaItem.is_public === undefined ? 'selected' : ''}>${esc(t('privacy.vis_auto'))}</option>
        <option value="1" ${mediaItem.is_public === 1 ? 'selected' : ''}>${esc(t('privacy.vis_public'))}</option>
        <option value="0" ${mediaItem.is_public === 0 ? 'selected' : ''}>${esc(t('privacy.vis_private'))}</option>
      </select>
    </div>

    ${(p && isImg) ? `
      <label class="check-row">
        <input type="checkbox" name="is_primary" id="em-primary-check" ${mediaItem.is_primary ? 'checked' : ''}>
        Main profile picture for ${esc(p.computed_display_name)}
      </label>
    ` : ''}

    <div class="rel-context-box">
      <div class="field">
        <label>Tagged people (<span id="em-tag-count">${currentTags.length}</span>)</label>
        <div class="tag-pills" id="em-tag-pills"></div>
      </div>
      <div class="field">
        <input type="search" id="em-tag-search" placeholder="Tag another person in this photo…" autocomplete="off">
        <div id="em-tag-results" class="tag-search-results hidden"></div>
      </div>
    </div>

    <div class="form-footer-split">
      <button type="button" class="btn-sm btn-danger-outline" id="fm-delete-media">Delete permanently</button>
      <div class="form-footer-right">
        <button type="button" class="btn-sm" id="fm-cancel">Cancel</button>
        <button type="submit" class="btn-sm btn-primary" id="em-submit-btn">Save changes</button>
      </div>
    </div>
  `;

  hydrateDatePickers(modalForm);
  const errBox = document.getElementById('em-error');
  const tagPills = document.getElementById('em-tag-pills');
  const tagCountEl = document.getElementById('em-tag-count');
  const tagSearch = document.getElementById('em-tag-search');
  const tagResults = document.getElementById('em-tag-results');
  const submitBtn = document.getElementById('em-submit-btn');

  function renderTagPills() {
    tagCountEl.textContent = String(currentTags.length);
    if (!currentTags.length) {
      tagPills.innerHTML = '<span class="rel-hint">No people tagged yet.</span>';
      return;
    }
    tagPills.innerHTML = currentTags.map(tp => `
      <span class="tag-pill">
        <span>${esc(tp.name)}</span>
        <button type="button" class="tag-pill-remove" data-untag-id="${tp.id}" title="Untag ${esc(tp.name)}">×</button>
      </span>
    `).join('');
    for (const btn of tagPills.querySelectorAll('[data-untag-id]')) {
      btn.addEventListener('click', async () => {
        const pid = Number(btn.dataset.untagId);
        const res = await apiFetch(`/api/media/${mediaItem.id}/tags/${pid}`, { method: 'DELETE' });
        if (res.ok) {
          const data = await res.json();
          currentTags = data.media?.tagged_persons || currentTags.filter(t => t.id !== pid);
          renderTagPills();
          showToast('Person untagged');
          await fetchTree({ silent: true });
        }
      });
    }
  }

  function renderTagSearchResults() {
    const q = tagSearch.value.trim();
    if (!q) {
      tagResults.classList.add('hidden');
      tagResults.innerHTML = '';
      return;
    }
    const exclude = new Set(currentTags.map(t => t.id));
    const matches = searchGraphPersons(q, exclude, 15);
    if (!matches.length) {
      tagResults.innerHTML = '<div class="empty-state" style="padding:10px">No matching people</div>';
      tagResults.classList.remove('hidden');
      return;
    }
    tagResults.innerHTML = matches.map(cand => `
      <button type="button" class="existing-pick-row" data-add-tag="${cand.id}">
        <span class="existing-pick-main">${esc(cand.display_name)}</span>
        <span class="existing-pick-sub">${esc(yearsStr(cand) || `#${cand.id}`)}</span>
      </button>
    `).join('');
    tagResults.classList.remove('hidden');
    for (const row of tagResults.querySelectorAll('[data-add-tag]')) {
      row.addEventListener('click', async () => {
        const pid = Number(row.dataset.addTag);
        const res = await apiFetch(`/api/media/${mediaItem.id}/tags`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ person_id: pid, role: 'photo', is_primary: false }),
        });
        if (res.ok) {
          const data = await res.json();
          currentTags = data.media?.tagged_persons || currentTags;
          tagSearch.value = '';
          tagResults.classList.add('hidden');
          renderTagPills();
          showToast('Person tagged in photo');
          await fetchTree({ silent: true });
        }
      });
    }
  }

  tagSearch.addEventListener('input', renderTagSearchResults);
  renderTagPills();

  // Fetch freshest media metadata (useful if opened from evidence lightbox where tags weren't preloaded)
  apiFetch(`/api/media/${mediaItem.id}`).then(r => r.ok ? r.json() : null).then(fresh => {
    if (fresh && Array.isArray(fresh.tagged_persons) && !formModal.classList.contains('hidden')) {
      currentTags = fresh.tagged_persons;
      mediaItem.evidence_count = fresh.evidence_count;
      renderTagPills();
    }
  }).catch(() => {});

  document.getElementById('fm-cancel').onclick = closeFormModal;

  document.getElementById('fm-delete-media').onclick = async () => {
    const peopleCount = currentTags.length;
    const refEv = mediaItem.evidence_count ?? evCount;
    const details = [
      `${peopleCount} ${peopleCount === 1 ? 'person' : 'people'}`,
      `${refEv} evidence ${refEv === 1 ? 'item' : 'items'}`,
    ].join(' and ');
    const ok = confirm(
      `Permanently delete "${mediaItem.title || mediaItem.file_path}"?\n\n` +
      `Currently referenced by ${details}. This deletes the database record and removes the file & thumbnail from disk permanently.`
    );
    if (!ok) return;
    const res = await apiFetch(`/api/media/${mediaItem.id}`, { method: 'DELETE' });
    if (res.ok) {
      closeFormModal();
      showToast('Photo deleted permanently');
      await fetchTree({ silent: true });
    } else {
      errBox.textContent = 'Failed to delete photo.';
      errBox.classList.remove('hidden');
    }
  };

  modalForm.onsubmit = async (e) => {
    e.preventDefault();
    errBox.classList.add('hidden');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving…';

    const fd = new FormData(modalForm);
    const rawPub = String(fd.get('is_public') || 'auto');
    const payload = {
      title: String(fd.get('title') || '').trim(),
      caption: String(fd.get('caption') || '').trim(),
      date_taken: String(fd.get('date_taken') || '').trim(),
      place: String(fd.get('place') || '').trim(),
      source_url: String(fd.get('source_url') || '').trim(),
      is_public: rawPub === 'auto' ? null : Number(rawPub),
    };
    if (p) {
      payload.person_id = p.id;
      payload.role = fd.get('role') || 'photo';
      const primCheck = document.getElementById('em-primary-check');
      if (primCheck) payload.is_primary = primCheck.checked;
    }

    try {
      const res = await apiFetch(`/api/media/${mediaItem.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Save failed (${res.status})`);
      closeFormModal();
      showToast('Photo updated');
      await fetchTree({ silent: true });
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Save changes';
    }
  };

  formModal.classList.remove('hidden');
}

// ---------- Add / Edit Remark Modal ----------
function openRemarkModal(detail, existing = null) {
  const p = detail.person;
  const evList = detail.evidence || [];
  const isEdit = !!existing;
  formModalTitle.textContent = isEdit
    ? `Edit Remark — ${p.computed_display_name}`
    : `Add Remark / Story — ${p.computed_display_name}`;

  const currentCat = existing?.category || 'story';
  const currentEvId = existing?.evidence_id ? Number(existing.evidence_id) : null;

  const evOptions = ['<option value="">— None —</option>'];
  const seenEv = new Set();
  for (const ev of evList) {
    seenEv.add(ev.id);
    const label = [ev.title, ev.repository].filter(Boolean).join(' — ');
    evOptions.push(`<option value="${ev.id}" ${currentEvId === ev.id ? 'selected' : ''}>${esc(label)}</option>`);
  }
  if (currentEvId && !seenEv.has(currentEvId)) {
    const label = [existing.evidence_title || `Evidence #${currentEvId}`, existing.evidence_repository].filter(Boolean).join(' — ');
    evOptions.push(`<option value="${currentEvId}" selected>${esc(label)}</option>`);
  }

  modalForm.innerHTML = `
    <div id="rm-error" class="form-error hidden"></div>

    <div class="form-row form-row-wide">
      <div class="field">
        <label>Title (optional)</label>
        <input name="title" value="${esc(existing?.title || '')}" placeholder="e.g., Shipwreck survivor, 1894">
      </div>
      <div class="field">
        <label>Category</label>
        <select name="category">
          <option value="story" ${currentCat === 'story' ? 'selected' : ''}>Story</option>
          <option value="remark" ${currentCat === 'remark' ? 'selected' : ''}>Remark</option>
          <option value="bio" ${currentCat === 'bio' ? 'selected' : ''}>Bio</option>
          <option value="source_note" ${currentCat === 'source_note' ? 'selected' : ''}>Note</option>
        </select>
      </div>
    </div>

    <div class="field">
      <label>Remark / Story *</label>
      <textarea name="body" required style="min-height:96px" placeholder="Short, factual remark or remarkable story…">${esc(existing?.body || '')}</textarea>
    </div>

    <div class="field">
      <label>Link existing evidence (optional)</label>
      <select name="evidence_id">
        ${evOptions.join('')}
      </select>
      ${evList.length ? '<div class="rel-hint">Linked evidence appears as a clickable citation pill on the card.</div>' : '<div class="rel-hint">No evidence records on this person yet — you can add a source label &amp; URL below.</div>'}
    </div>

    <div class="form-row">
      <div class="field">
        <label>Source label (optional)</label>
        <input name="source_label" value="${esc(existing?.source_label || '')}" placeholder="e.g., Delpher / Leeuwarder Courant">
      </div>
      <div class="field">
        <label>Source URL (optional)</label>
        <input name="source_url" type="url" value="${esc(existing?.source_url || '')}" placeholder="https://…">
      </div>
    </div>

    <label class="check-row">
      <input type="checkbox" name="is_public" id="rm-public-check" ${(existing ? existing.is_public !== false : true) ? 'checked' : ''}>
      ${esc(t('privacy.remark_public_label'))}
    </label>

    ${isEdit ? `
      <div class="form-footer-split">
        <button type="button" class="btn-sm btn-danger-outline" id="rm-delete-btn">Delete</button>
        <div class="form-footer-right">
          <button type="button" class="btn-sm" id="fm-cancel">Cancel</button>
          <button type="submit" class="btn-sm btn-primary" id="rm-submit-btn">Save changes</button>
        </div>
      </div>
    ` : `
      <div class="form-footer">
        <button type="button" class="btn-sm" id="fm-cancel">Cancel</button>
        <button type="submit" class="btn-sm btn-primary" id="rm-submit-btn">Add remark</button>
      </div>
    `}
  `;

  const errBox = document.getElementById('rm-error');
  const submitBtn = document.getElementById('rm-submit-btn');
  const titleInput = modalForm.querySelector('input[name="title"]');
  const bodyInput = modalForm.querySelector('textarea[name="body"]');

  function showErr(msg) {
    errBox.textContent = msg;
    errBox.classList.remove('hidden');
  }

  document.getElementById('fm-cancel').onclick = closeFormModal;

  const delBtn = document.getElementById('rm-delete-btn');
  if (delBtn && isEdit) {
    delBtn.onclick = async () => {
      const label = existing.title ? `"${existing.title}"` : 'this remark';
      if (!confirm(`Delete ${label}?`)) return;
      delBtn.disabled = true;
      try {
        const res = await apiFetch(`/api/remarks/${existing.id}`, { method: 'DELETE' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
        closeFormModal();
        showToast('Remark deleted');
        await fetchTree({ silent: true });
      } catch (err) {
        showErr(err.message);
        delBtn.disabled = false;
      }
    };
  }

  modalForm.onsubmit = async (e) => {
    e.preventDefault();
    errBox.classList.add('hidden');
    const fd = new FormData(modalForm);
    const body = String(fd.get('body') || '').trim();
    if (!body) {
      showErr('Please enter the remark or story text.');
      bodyInput.focus();
      return;
    }
    const sourceUrl = String(fd.get('source_url') || '').trim();
    if (sourceUrl && !/^https?:\/\/\S+$/i.test(sourceUrl)) {
      showErr('Source URL must start with http:// or https://');
      return;
    }
    const evRaw = String(fd.get('evidence_id') || '').trim();
    const rmPubCheck = document.getElementById('rm-public-check');
    const payload = {
      title: String(fd.get('title') || '').trim(),
      category: String(fd.get('category') || 'story'),
      body,
      evidence_id: evRaw ? Number(evRaw) : null,
      source_label: String(fd.get('source_label') || '').trim(),
      source_url: sourceUrl,
      is_public: rmPubCheck ? rmPubCheck.checked : true,
    };

    submitBtn.disabled = true;
    const origLbl = submitBtn.textContent;
    submitBtn.textContent = 'Saving…';
    try {
      const url = isEdit ? `/api/remarks/${existing.id}` : `/api/persons/${p.id}/remarks`;
      const method = isEdit ? 'PATCH' : 'POST';
      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      closeFormModal();
      showToast(isEdit ? 'Remark updated' : 'Remark added');
      await fetchTree({ silent: true });
    } catch (err) {
      showErr(err.message);
      submitBtn.disabled = false;
      submitBtn.textContent = origLbl;
    }
  };

  formModal.classList.remove('hidden');
  setTimeout(() => (isEdit ? bodyInput : titleInput).focus(), 20);
}

function childRelLabel(rel) {
  const map = {
    biological: 'forms.child_rel_biological',
    adopted: 'forms.child_rel_adopted',
    foster: 'forms.child_rel_foster',
    step: 'forms.child_rel_step',
    unknown: 'forms.child_rel_unknown',
  };
  return t(map[rel] || 'forms.child_rel_unknown');
}

function formatSpouseHeaderInfo(sp) {
  const mDate = sp.marriage_date ? formatDate(sp.marriage_date) : '';
  const dDate = sp.divorce_date ? formatDate(sp.divorce_date) : '';
  const mPlace = sp.marriage_place || '';

  if (sp.relation_type === 'divorced') {
    const parts = [];
    if (mDate || mPlace) {
      const mStr = [mDate ? t('inspector.married_on', { date: mDate }) : t('inspector.married'), mPlace].filter(Boolean).join(', ');
      parts.push(mStr);
    }
    parts.push(dDate ? t('inspector.divorced_on', { date: dDate }) : t('inspector.divorced'));
    return parts.join(' · ');
  }
  if (sp.relation_type === 'married') {
    return [mDate ? t('inspector.married_on', { date: mDate }) : t('inspector.married'), mPlace].filter(Boolean).join(', ');
  }
  if (sp.relation_type === 'partner') {
    return [t('inspector.partner'), mDate, mPlace].filter(Boolean).join(', ');
  }
  const unk = [mDate, mPlace].filter(Boolean).join(', ');
  return unk || (sp.partner ? t('inspector.partner') : '');
}

// ---------- Edit Relationship (Partner / Marriage) Modal ----------
async function openEditFamilyModal(familyId, anchorPersonId = null) {
  let fam = null;
  try {
    const res = await apiFetch(`/api/families/${familyId}`);
    if (!res.ok) throw new Error('Family not found');
    fam = await res.json();
  } catch (err) {
    showToast(err.message || t('toast.rel_save_failed'));
    return;
  }

  const p1 = fam.partner1;
  const p2 = fam.partner2;
  const p1Name = p1?.display_name || t('forms.unknown_partner');
  const p2Name = p2?.display_name || t('forms.unknown_partner');
  let currentChildren = Array.isArray(fam.children) ? fam.children.slice() : [];
  const childRels = ['biological', 'adopted', 'foster', 'step', 'unknown'];
  const showDivorceInitially = fam.relation_type === 'divorced' || Boolean(fam.divorce_date);

  const renderChildRow = (ch) => {
    const av = ch.thumb_url
      ? `<img src="${esc(ch.thumb_url)}" alt="">`
      : esc(initials(ch));
    const yrs = yearsStr(ch);
    return `
      <div class="rel-child-row" data-rel-child-row="${ch.id}">
        <span class="rel-child-avatar">${av}</span>
        <span class="rel-child-info">
          <div class="rel-child-name">${esc(ch.display_name)}</div>
          ${yrs ? `<div class="rel-child-years">${esc(yrs)}</div>` : ''}
        </span>
        <select class="rel-child-select" data-rel-child-select="${ch.id}" aria-label="${esc(t('forms.relationship_type'))}">
          ${childRels.map(r => `<option value="${r}" ${ch.relationship === r ? 'selected' : ''}>${esc(childRelLabel(r))}</option>`).join('')}
        </select>
        <button type="button" class="btn-xs btn-danger" data-rel-child-unlink="${ch.id}">${esc(t('forms.unlink'))}</button>
      </div>
    `;
  };

  formModalTitle.textContent = t('forms.edit_rel_title');
  modalForm.innerHTML = `
    <div class="rel-modal-banner">
      <div class="rel-modal-partners">
        <span>${esc(p1Name)}</span>
        <span class="rel-modal-amp">&amp;</span>
        <span>${esc(p2Name)}</span>
      </div>
      <div class="rel-modal-hint">${esc(t('forms.rel_shared_hint'))}</div>
    </div>

    <div class="form-row">
      <div class="field">
        <label>${esc(t('forms.relation_kind'))}</label>
        <select name="relation_type" id="fm-rel-type">
          <option value="married" ${fam.relation_type === 'married' ? 'selected' : ''}>${esc(t('forms.union_married'))}</option>
          <option value="partner" ${fam.relation_type === 'partner' ? 'selected' : ''}>${esc(t('forms.union_partner'))}</option>
          <option value="divorced" ${fam.relation_type === 'divorced' ? 'selected' : ''}>${esc(t('forms.union_divorced'))}</option>
          <option value="unknown" ${fam.relation_type === 'unknown' ? 'selected' : ''}>${esc(t('forms.union_unknown'))}</option>
        </select>
      </div>
      <div class="field">
        <label>${esc(t('forms.marriage_place'))}</label>
        <input name="marriage_place" value="${esc(fam.marriage_place || '')}" placeholder="${esc(t('forms.place_ph'))}">
      </div>
    </div>

    <div class="field">
      <label>${esc(t('forms.marriage_date'))}</label>
      ${datePickerHtml('marriage_date', fam.marriage_date || '')}
    </div>

    <div id="fm-divorce-wrap" class="${showDivorceInitially ? '' : 'hidden'}">
      <div class="field">
        <label>${esc(t('forms.divorce_date'))}</label>
        ${datePickerHtml('divorce_date', fam.divorce_date || '')}
      </div>
    </div>
    <div id="fm-divorce-toggle-wrap" class="rel-divorce-toggle-wrap ${showDivorceInitially ? 'hidden' : ''}">
      <button type="button" class="rel-divorce-toggle" id="fm-show-divorce">${esc(t('forms.add_divorce_date'))}</button>
    </div>

    <div class="field">
      <label>${esc(t('forms.rel_notes_label'))}</label>
      <textarea name="notes" style="min-height:56px" placeholder="${esc(t('forms.rel_notes_ph'))}">${esc(fam.notes || '')}</textarea>
    </div>

    <div id="fm-rel-children-wrap" class="${currentChildren.length ? '' : 'hidden'}">
      <div class="rel-children-box">
        <div class="rel-children-head" id="fm-rel-children-head">${esc(t('forms.rel_children_heading', { count: currentChildren.length }))}</div>
        <div class="rel-children-list" id="fm-rel-children-list">
          ${currentChildren.map(renderChildRow).join('')}
        </div>
      </div>
    </div>

    <div id="fm-rel-remove-panel" class="rel-remove-panel hidden"></div>
    <div class="form-error hidden" id="fm-error"></div>

    <div class="form-footer-split">
      <button type="button" class="btn-sm btn-danger-outline" id="fm-remove-family">${esc(t('forms.remove_relationship'))}</button>
      <div class="form-footer-right">
        <button type="button" class="btn-sm" id="fm-cancel">${esc(t('common.cancel'))}</button>
        <button type="submit" class="btn-sm btn-primary" id="fm-submit">${esc(t('common.save_changes'))}</button>
      </div>
    </div>
  `;

  hydrateDatePickers(modalForm);
  const errEl = document.getElementById('fm-error');
  const showErr = (msg) => {
    errEl.textContent = msg;
    errEl.classList.remove('hidden');
  };

  document.getElementById('fm-cancel').onclick = closeFormModal;

  const relTypeSel = document.getElementById('fm-rel-type');
  const divorceWrap = document.getElementById('fm-divorce-wrap');
  const divorceToggleWrap = document.getElementById('fm-divorce-toggle-wrap');
  const showDivorceBtn = document.getElementById('fm-show-divorce');

  const revealDivorce = () => {
    divorceWrap.classList.remove('hidden');
    divorceToggleWrap.classList.add('hidden');
  };
  showDivorceBtn.onclick = revealDivorce;
  relTypeSel.onchange = () => {
    if (relTypeSel.value === 'divorced') revealDivorce();
  };

  const childrenWrap = document.getElementById('fm-rel-children-wrap');
  const childrenHead = document.getElementById('fm-rel-children-head');
  const childrenList = document.getElementById('fm-rel-children-list');
  const removePanel = document.getElementById('fm-rel-remove-panel');

  const wireChildControls = () => {
    for (const sel of childrenList.querySelectorAll('[data-rel-child-select]')) {
      sel.onchange = async () => {
        const cid = Number(sel.dataset.relChildSelect);
        const rel = sel.value;
        sel.disabled = true;
        try {
          const res = await apiFetch(`/api/families/${fam.id}/children/${cid}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ relationship: rel }),
          });
          if (!res.ok) {
            const j = await res.json().catch(() => ({}));
            throw new Error(j.error || t('toast.rel_save_failed'));
          }
          const ch = currentChildren.find(x => x.id === cid);
          if (ch) ch.relationship = rel;
          showToast(t('toast.child_rel_updated'));
          await fetchTree({ silent: true });
        } catch (err) {
          showErr(err.message);
        } finally {
          sel.disabled = false;
        }
      };
    }

    for (const btn of childrenList.querySelectorAll('[data-rel-child-unlink]')) {
      btn.onclick = async () => {
        const cid = Number(btn.dataset.relChildUnlink);
        const ch = currentChildren.find(x => x.id === cid);
        if (!ch) return;
        if (!confirm(t('forms.confirm_unlink_child', { name: ch.display_name }))) return;
        btn.disabled = true;
        try {
          const res = await apiFetch(`/api/families/${fam.id}/children/${cid}`, { method: 'DELETE' });
          const j = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(j.error || t('toast.rel_save_failed'));
          currentChildren = currentChildren.filter(x => x.id !== cid);
          showToast(t('toast.child_unlinked'));
          if (j.family_deleted) {
            closeFormModal();
            await fetchTree({ silent: true });
            return;
          }
          const row = childrenList.querySelector(`[data-rel-child-row="${cid}"]`);
          if (row) row.remove();
          childrenHead.textContent = t('forms.rel_children_heading', { count: currentChildren.length });
          if (currentChildren.length === 0) {
            childrenWrap.classList.add('hidden');
            removePanel.classList.add('hidden');
          }
          await fetchTree({ silent: true });
        } catch (err) {
          showErr(err.message);
          btn.disabled = false;
        }
      };
    }
  };
  wireChildControls();

  const renderRemoveWithChildrenPanel = () => {
    const count = currentChildren.length;
    const btns = [];
    if (p1 && p2) {
      // Put the non-anchor partner first as the primary safe-unlink choice
      const ordered = (anchorPersonId && p1.id === anchorPersonId)
        ? [[p2, p1], [p1, p2]]
        : [[p1, p2], [p2, p1]];
      for (const [toUnlink, kept] of ordered) {
        btns.push(`
          <button type="button" class="btn-sm" data-safe-unlink-partner="${toUnlink.id}">
            ${esc(t('forms.unlink_partner_keep_children', { name: toUnlink.display_name, other: kept.display_name }))}
          </button>
        `);
      }
    } else if (p1 || p2) {
      const sole = p1 || p2;
      btns.push(`
        <button type="button" class="btn-sm" data-safe-unlink-partner="${sole.id}">
          ${esc(t('forms.unlink_single_partner', { name: sole.display_name }))}
        </button>
      `);
    }
    btns.push(`
      <button type="button" class="btn-sm btn-danger-outline" id="fm-force-delete-family">
        ${esc(t('forms.delete_family_and_unlink_all', { count }))}
      </button>
    `);

    removePanel.innerHTML = `
      <div class="rel-remove-title">${esc(t('forms.remove_rel_has_children_title', { count }))}</div>
      <div class="rel-remove-desc">${esc(t('forms.remove_rel_has_children_desc'))}</div>
      <div class="rel-remove-actions">${btns.join('')}</div>
      <div style="display:flex;justify-content:flex-end">
        <button type="button" class="btn-xs" id="fm-remove-panel-cancel">${esc(t('common.cancel'))}</button>
      </div>
    `;
    removePanel.classList.remove('hidden');
    removePanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    document.getElementById('fm-remove-panel-cancel').onclick = () => removePanel.classList.add('hidden');
    for (const btn of removePanel.querySelectorAll('[data-safe-unlink-partner]')) {
      btn.onclick = async () => {
        const pid = Number(btn.dataset.safeUnlinkPartner);
        const res = await apiFetch(`/api/families/${fam.id}?unlink_partner=${pid}`, { method: 'DELETE' });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) {
          showErr(j.error || t('toast.rel_save_failed'));
          return;
        }
        closeFormModal();
        showToast(t('toast.partner_unlinked'));
        await fetchTree({ silent: true });
      };
    }
    document.getElementById('fm-force-delete-family').onclick = async () => {
      if (!confirm(t('forms.confirm_force_delete_rel', { count: currentChildren.length }))) return;
      const res = await apiFetch(`/api/families/${fam.id}?force=1`, { method: 'DELETE' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        showErr(j.error || t('toast.rel_save_failed'));
        return;
      }
      closeFormModal();
      showToast(t('toast.rel_removed'));
      await fetchTree({ silent: true });
    };
  };

  document.getElementById('fm-remove-family').onclick = async () => {
    errEl.classList.add('hidden');
    if (currentChildren.length === 0) {
      if (!confirm(t('forms.confirm_remove_rel_empty'))) return;
      const res = await apiFetch(`/api/families/${fam.id}`, { method: 'DELETE' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        showErr(j.error || t('toast.rel_save_failed'));
        return;
      }
      closeFormModal();
      showToast(t('toast.rel_removed'));
      await fetchTree({ silent: true });
    } else {
      if (!removePanel.classList.contains('hidden')) {
        removePanel.classList.add('hidden');
      } else {
        renderRemoveWithChildrenPanel();
      }
    }
  };

  modalForm.onsubmit = async (e) => {
    e.preventDefault();
    errEl.classList.add('hidden');
    const fd = new FormData(modalForm);
    const payload = {
      relation_type: String(fd.get('relation_type') || 'unknown'),
      marriage_date: String(fd.get('marriage_date') || '').trim(),
      marriage_place: String(fd.get('marriage_place') || '').trim(),
      divorce_date: String(fd.get('divorce_date') || '').trim(),
      notes: String(fd.get('notes') || '').trim(),
    };
    const submitBtn = document.getElementById('fm-submit');
    submitBtn.disabled = true;
    try {
      const res = await apiFetch(`/api/families/${fam.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || t('toast.rel_save_failed'));
      closeFormModal();
      showToast(t('toast.rel_updated'));
      await fetchTree({ silent: true });
    } catch (err) {
      showErr(err.message);
      submitBtn.disabled = false;
    }
  };

  formModal.classList.remove('hidden');
}

// ---------- Edit Parent–Child Link Modal ----------
function openEditParentLinkModal(detail, parentFam) {
  const p = detail.person;
  const childName = p.computed_display_name;
  const parentList = [parentFam.partner1, parentFam.partner2].filter(Boolean);
  const parentsLabel = parentList.map(pa => pa.display_name).join(' & ') || t('forms.unknown_partner');
  const childRels = ['biological', 'adopted', 'foster', 'step', 'unknown'];

  formModalTitle.textContent = t('forms.edit_parent_link_title');
  modalForm.innerHTML = `
    <div class="rel-modal-banner">
      <div class="rel-modal-partners">${esc(t('forms.parent_link_summary', { child: childName, parents: parentsLabel }))}</div>
    </div>

    <div class="field">
      <label>${esc(t('forms.parent_link_rel_label'))}</label>
      <select name="relationship">
        ${childRels.map(r => `<option value="${r}" ${parentFam.relationship === r ? 'selected' : ''}>${esc(childRelLabel(r))}</option>`).join('')}
      </select>
    </div>

    ${(parentFam.partner1 && parentFam.partner2) ? `
      <button type="button" class="parent-marriage-btn" id="fm-edit-parents-marriage">
        <span>${esc(t('forms.edit_parents_marriage'))}</span>
      </button>
    ` : ''}

    <div class="form-error hidden" id="fm-error"></div>

    <div class="form-footer-split">
      <button type="button" class="btn-sm btn-danger-outline" id="fm-unlink-parents">${esc(t('forms.unlink_from_parents'))}</button>
      <div class="form-footer-right">
        <button type="button" class="btn-sm" id="fm-cancel">${esc(t('common.cancel'))}</button>
        <button type="submit" class="btn-sm btn-primary" id="fm-submit">${esc(t('common.save'))}</button>
      </div>
    </div>
  `;

  const errEl = document.getElementById('fm-error');
  const showErr = (msg) => {
    errEl.textContent = msg;
    errEl.classList.remove('hidden');
  };

  document.getElementById('fm-cancel').onclick = closeFormModal;

  const editParentsBtn = document.getElementById('fm-edit-parents-marriage');
  if (editParentsBtn) {
    editParentsBtn.onclick = () => {
      openEditFamilyModal(parentFam.family_id, parentFam.partner1?.id || parentFam.partner2?.id || null);
    };
  }

  document.getElementById('fm-unlink-parents').onclick = async () => {
    if (!confirm(t('forms.confirm_unlink_parents', { name: childName, parents: parentsLabel }))) return;
    const res = await apiFetch(`/api/families/${parentFam.family_id}/children/${p.id}`, { method: 'DELETE' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      showErr(j.error || t('toast.rel_save_failed'));
      return;
    }
    closeFormModal();
    showToast(t('toast.parents_unlinked'));
    await fetchTree({ silent: true });
  };

  modalForm.onsubmit = async (e) => {
    e.preventDefault();
    errEl.classList.add('hidden');
    const fd = new FormData(modalForm);
    const relationship = String(fd.get('relationship') || 'biological');
    const submitBtn = document.getElementById('fm-submit');
    submitBtn.disabled = true;
    try {
      const res = await apiFetch(`/api/families/${parentFam.family_id}/children/${p.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ relationship }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || t('toast.rel_save_failed'));
      closeFormModal();
      showToast(t('toast.child_rel_updated'));
      await fetchTree({ silent: true });
    } catch (err) {
      showErr(err.message);
      submitBtn.disabled = false;
    }
  };

  formModal.classList.remove('hidden');
}

// ---------- Add / Edit Life Event Modal ----------
function openEventModal(detail, existing = null) {
  const p = detail.person;
  const isEdit = !!existing;
  const evTypes = ['BAPM', 'CHR', 'MARR', 'DIV', 'OCCU', 'RESI', 'GRAD', 'IMMI', 'EMIG', 'CENS', 'MILI', 'EVEN'];
  const curType = existing?.event_type || 'RESI';
  if (!evTypes.includes(curType)) evTypes.unshift(curType);

  formModalTitle.textContent = isEdit
    ? t('forms.edit_event_title')
    : t('forms.add_event_title', { name: p.computed_display_name });
  modalForm.innerHTML = `
    <div class="form-row">
      <div class="field">
        <label>${esc(t('forms.event_type_label'))}</label>
        <select name="event_type">
          ${evTypes.map(code => `<option value="${esc(code)}" ${code === curType ? 'selected' : ''}>${esc(eventLabel(code))}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>${esc(t('forms.event_date_label'))}</label>
        ${datePickerHtml('event_date', existing?.event_date || '')}
      </div>
    </div>
    <div class="form-row">
      <div class="field"><label>${esc(t('forms.event_place_label'))}</label><input name="place" value="${esc(existing?.place || '')}" placeholder="${esc(t('forms.place_ph'))}"></div>
      <div class="field"><label>${esc(t('forms.event_value_label'))}</label><input name="value" value="${esc(existing?.value || '')}"></div>
    </div>
    <div class="field"><label>${esc(t('forms.event_notes_label'))}</label><textarea name="notes" style="min-height:56px">${esc(existing?.notes || '')}</textarea></div>
    <div class="${isEdit ? 'form-footer-split' : 'form-footer'}">
      ${isEdit ? `<button type="button" class="btn-sm btn-danger-outline" id="fm-delete-event">${esc(t('forms.delete_event'))}</button>` : ''}
      <div class="form-footer-right">
        <button type="button" class="btn-sm" id="fm-cancel">${esc(t('common.cancel'))}</button>
        <button type="submit" class="btn-sm btn-primary">${esc(t('common.save'))}</button>
      </div>
    </div>
  `;
  hydrateDatePickers(modalForm);
  document.getElementById('fm-cancel').onclick = closeFormModal;
  const delBtn = document.getElementById('fm-delete-event');
  if (delBtn && existing) {
    delBtn.onclick = async () => {
      if (!confirm(t('forms.confirm_delete_event'))) return;
      const res = await apiFetch(`/api/events/${existing.id}`, { method: 'DELETE' });
      if (res.ok) {
        closeFormModal();
        showToast(t('toast.event_deleted'));
        await fetchTree({ silent: true });
      }
    };
  }
  modalForm.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(modalForm);
    const payload = {
      event_type: fd.get('event_type'),
      event_date: String(fd.get('event_date') || '').trim(),
      place: String(fd.get('place') || '').trim(),
      value: String(fd.get('value') || '').trim(),
      notes: String(fd.get('notes') || '').trim(),
    };
    const res = await apiFetch(isEdit ? `/api/events/${existing.id}` : `/api/persons/${p.id}/events`, {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      closeFormModal();
      showToast(t('toast.event_saved'));
      await fetchTree({ silent: true });
    }
  };
  formModal.classList.remove('hidden');
}

// ---------- Add Evidence Modal ----------
function openAddEvidenceModal(personId) {
  formModalTitle.textContent = t('forms.add_evidence_title', { name: state.selectedDetail?.person?.computed_display_name || '' });
  modalForm.innerHTML = `
    <div class="field"><label>Title</label><input name="title" required placeholder="e.g. Geboorteakte Urk 1899 #42"></div>
    <div class="form-row">
      <div class="field"><label>Type</label>
        <select name="evidence_type">
          <option value="civil_record">Civil record (BS)</option>
          <option value="church_record">Church record (DTB)</option>
          <option value="census">Population register / Census</option>
          <option value="newspaper">Newspaper (Delpher)</option>
          <option value="grave">Gravestone / Burial</option>
          <option value="photo">Photo</option>
          <option value="website">Website / Archive</option>
          <option value="tree_reference">Tree reference</option>
          <option value="document">Document</option>
          <option value="oral">Oral / Family memory</option>
        </select>
      </div>
      <div class="field"><label>Confidence</label>
        <select name="confidence">
          <option value="high">High (primary source)</option>
          <option value="medium" selected>Medium</option>
          <option value="low">Low</option>
          <option value="unverified">Unverified</option>
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="field"><label>Repository / Archive</label><input name="repository" placeholder="e.g. Het Flevolands Archief, OpenArchieven"></div>
      <div class="field"><label>Claim supported</label><input name="claim" placeholder="e.g. Birth date & parents"></div>
    </div>
    <div class="form-row">
      <div class="field"><label>${esc(t('forms.ev_citation'))}</label><input name="citation" placeholder="Inv.nr., aktenr., folio"></div>
      <div class="field"><label>${esc(t('forms.ev_date'))}</label>${datePickerHtml('event_date', '')}</div>
    </div>
    <div class="field"><label>Source URL (optional)</label><input name="url" type="url" placeholder="https://…"></div>
    <div class="field"><label>Attach local file copy (optional scan / PDF)</label><input type="file" name="file"></div>
    <div class="field"><label>Transcription / Extract</label><textarea name="transcription" placeholder="Verbatim text or key details…"></textarea></div>
    <div class="field"><label>Notes</label><input name="notes"></div>
    <div class="form-footer">
      <button type="button" class="btn-sm" id="fm-cancel">Cancel</button>
      <button type="submit" class="btn-sm btn-primary">Save evidence</button>
    </div>
  `;
  hydrateDatePickers(modalForm);
  document.getElementById('fm-cancel').onclick = closeFormModal;
  modalForm.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(modalForm);
    const payload = {
      title: fd.get('title'),
      evidence_type: fd.get('evidence_type'),
      confidence: fd.get('confidence'),
      repository: fd.get('repository'),
      claim: fd.get('claim'),
      citation: fd.get('citation'),
      event_date: fd.get('event_date'),
      url: fd.get('url'),
      transcription: fd.get('transcription'),
      notes: fd.get('notes'),
    };
    const file = modalForm.querySelector('input[type=file]').files[0];
    if (file) {
      payload.file_base64 = await fileToBase64(file);
      payload.filename = file.name;
    }
    const res = await apiFetch(`/api/persons/${personId}/evidence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      closeFormModal();
      showToast('Evidence added');
      await fetchTree({ silent: true });
    }
  };
  formModal.classList.remove('hidden');
}

// ---------- Instant Search ----------
let searchMatches = [];
let searchIdx = -1;

function runSearch(query) {
  const q = query.trim();
  if (!q || !state.graph) {
    searchResults.classList.add('hidden');
    searchMatches = [];
    return;
  }
  searchMatches = searchGraphPersons(q, new Set(), 25);
  searchIdx = searchMatches.length ? 0 : -1;
  renderSearchDropdown();
}

function syncSearchClear() {
  const hasVal = !!searchInput.value.length;
  searchInput.parentElement?.classList.toggle('has-value', hasVal);
  if (searchClearBtn) searchClearBtn.classList.toggle('hidden', !hasVal);
}

function renderSearchDropdown() {
  if (!searchMatches.length) {
    searchResults.innerHTML = `<div class="empty-state" style="padding:12px">${esc(t('search.no_results'))}</div>`;
    searchResults.classList.remove('hidden');
    return;
  }
  searchResults.innerHTML = searchMatches.map((p, idx) => {
    const av = p.thumb_url
      ? `<img class="search-item-avatar" src="${esc(p.thumb_url)}" alt="">`
      : `<div class="search-item-avatar">${esc(initials(p))}</div>`;
    const sub = [
      p.nickname && !p.display_name.toLowerCase().includes(p.nickname.toLowerCase()) ? `"${p.nickname}"` : '',
      yearsStr(p),
      (p.birth_place || p.death_place || '').split(',')[0],
    ].filter(Boolean).join(' · ');
    return `
      <div class="search-item ${idx === searchIdx ? 'active' : ''}" data-search-id="${p.id}">
        ${av}
        <div class="search-item-main">
          <div class="search-item-name">${esc(p.display_name)}</div>
          ${sub ? `<div class="search-item-sub">${esc(sub)}</div>` : ''}
        </div>
      </div>
    `;
  }).join('');
  searchResults.classList.remove('hidden');
  for (const el of searchResults.querySelectorAll('[data-search-id]')) {
    // Prevent blur on desktop mouse click while still allowing touch scrolling inside dropdown
    el.addEventListener('mousedown', (e) => { e.preventDefault(); });
    el.addEventListener('click', () => {
      pickSearchResult(Number(el.dataset.searchId));
    });
  }
}

function pickSearchResult(personId) {
  searchResults.classList.add('hidden');
  searchInput.value = '';
  syncSearchClear();
  searchInput.blur();
  setMobileMenuOpen(false);
  closeQuickAdd();
  selectPerson(personId, { pan: true });
}

if (searchClearBtn) {
  searchClearBtn.addEventListener('mousedown', (e) => e.preventDefault());
  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    syncSearchClear();
    searchResults.classList.add('hidden');
    searchMatches = [];
    searchInput.focus();
  });
}

searchInput.addEventListener('input', () => {
  syncSearchClear();
  runSearch(searchInput.value);
});
searchInput.addEventListener('focus', () => {
  setMobileMenuOpen(false);
  if (searchInput.value.trim()) runSearch(searchInput.value);
});
searchInput.addEventListener('blur', () => setTimeout(() => searchResults.classList.add('hidden'), 220));
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (searchMatches.length) {
      searchIdx = (searchIdx + 1) % searchMatches.length;
      renderSearchDropdown();
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (searchMatches.length) {
      searchIdx = (searchIdx - 1 + searchMatches.length) % searchMatches.length;
      renderSearchDropdown();
    }
  } else if (e.key === 'Enter' && searchMatches[searchIdx]) {
    e.preventDefault();
    pickSearchResult(searchMatches[searchIdx].id);
  } else if (e.key === 'Escape') {
    searchResults.classList.add('hidden');
    searchInput.blur();
  }
});

// ---------- Toolbar & Controls ----------
if (btnMobileMenu) {
  btnMobileMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    setMobileMenuOpen(!isMobileMenuOpen());
  });
}
if (btnMobileMenuClose) {
  btnMobileMenuClose.addEventListener('click', () => setMobileMenuOpen(false));
}
if (mobileMenuBackdrop) {
  mobileMenuBackdrop.addEventListener('click', () => setMobileMenuOpen(false));
}

function closeViewPickerMenu() {
  if (viewPickerMenu) viewPickerMenu.classList.add('hidden');
  if (btnViewPicker) btnViewPicker.setAttribute('aria-expanded', 'false');
}

function syncModeControls() {
  const isComparing = state.compareActive;
  if (modeSwitcher) {
    for (const btn of modeSwitcher.querySelectorAll('[data-mode]')) {
      btn.classList.toggle('active', !isComparing && btn.dataset.mode === state.mode);
    }
  }
  let activeMenuItem = null;
  if (viewPickerMenu) {
    for (const item of viewPickerMenu.querySelectorAll('[data-mode]')) {
      const active = !isComparing && item.dataset.mode === state.mode;
      item.classList.toggle('active', active);
      item.setAttribute('aria-checked', String(active));
      if (item.dataset.mode === state.mode) activeMenuItem = item;
    }
  }
  if (viewPickerLabel) {
    viewPickerLabel.textContent = t(`toolbar.mode_${state.mode}`);
  }
  if (viewPickerIcon && activeMenuItem) {
    const srcSvg = activeMenuItem.querySelector('.view-menu-icon svg');
    if (srcSvg) viewPickerIcon.innerHTML = srcSvg.outerHTML;
  }
  if (btnConnect) btnConnect.classList.toggle('active', isComparing);
}

function setMode(newMode) {
  if (!VALID_MODES.includes(newMode)) return;
  closeViewPickerMenu();
  setMobileMenuOpen(false);
  if (state.compareActive) {
    exitCompareMode({ focusPersonId: state.compareIds[0] || state.focusId, restoreMode: newMode });
    return;
  }
  if (newMode === state.mode) return;
  closeQuickAdd();
  state.mode = newMode;
  rebuildLayout({ recenter: false, fit: newMode === 'fan' ? true : 'smart' });
}

if (modeSwitcher) {
  for (const btn of modeSwitcher.querySelectorAll('[data-mode]')) {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  }
}
if (viewPickerMenu) {
  for (const item of viewPickerMenu.querySelectorAll('[data-mode]')) {
    item.addEventListener('click', () => setMode(item.dataset.mode));
  }
}

if (btnViewPicker && viewPickerMenu) {
  btnViewPicker.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = viewPickerMenu.classList.contains('hidden');
    closeUserDropdown();
    viewPickerMenu.classList.toggle('hidden', !opening);
    btnViewPicker.setAttribute('aria-expanded', opening ? 'true' : 'false');
  });
  document.addEventListener('click', (e) => {
    if (!viewPickerMenu.classList.contains('hidden') && !btnViewPicker.contains(e.target) && !viewPickerMenu.contains(e.target)) {
      closeViewPickerMenu();
    }
  });
}

depthSelect.addEventListener('change', () => {
  closeQuickAdd();
  state.depth = Number(depthSelect.value);
  rebuildLayout({ recenter: false, fit: state.mode === 'fan' ? true : 'smart' });
  setMobileMenuOpen(false);
});

btnHome.addEventListener('click', () => {
  setMobileMenuOpen(false);
  const isDesktop = window.innerWidth > 768;
  if (!isDesktop) closeInspector();
  if (state.rootId) setFocus(state.rootId, { pushHistory: true, select: isDesktop, fit: false });
});

btnBack.addEventListener('click', () => {
  if (state.historyIdx > 0) {
    state.historyIdx--;
    updateHistoryButtons();
    setMobileMenuOpen(false);
    const isDesktop = window.innerWidth > 768;
    if (!isDesktop) closeInspector();
    setFocus(state.history[state.historyIdx], { pushHistory: false, select: isDesktop });
  }
});

btnForward.addEventListener('click', () => {
  if (state.historyIdx < state.history.length - 1) {
    state.historyIdx++;
    updateHistoryButtons();
    setMobileMenuOpen(false);
    const isDesktop = window.innerWidth > 768;
    if (!isDesktop) closeInspector();
    setFocus(state.history[state.historyIdx], { pushHistory: false, select: isDesktop });
  }
});



function syncLangButton() {
  if (btnLang) btnLang.textContent = getLocale().toUpperCase();
  syncResponsivePlaceholder();
}
if (btnLang) {
  btnLang.addEventListener('click', async () => {
    const next = getLocale() === 'en' ? 'nl' : 'en';
    await setLocale(next);
    syncLangButton();
    if (state.treeData?.stats) updateStatsPill(state.treeData.stats);
    if (state.layout && state.graph) {
      const fp = state.graph.personById.get(state.focusId);
      if (fp) {
        const uniqueShown = new Set(state.layout.nodes.map(n => n.personId)).size;
        visibleCountEl.textContent = `(${t('inspector.showing_count', { shown: formatNumber(uniqueShown), total: formatNumber(state.graph.persons.length) })})`;
      }
      treeCanvas.invalidateTextCache();
    }
    syncModeControls();
    updateAuthUI();
    if (state.compareActive) {
      syncCompareUI();
      renderConnectionDrawer();
    }
    if (state.selectedDetail) renderInspector(state.selectedDetail);
    if (state.lightboxMedia && !lightbox.classList.contains('hidden')) {
      openLightbox(state.lightboxMedia, state.lightboxPersonDetail);
    }
    showToast(t('toast.lang_switched'));
  });
}

btnZoomIn.addEventListener('click', () => treeCanvas.zoomBy(1.25));
btnZoomOut.addEventListener('click', () => treeCanvas.zoomBy(0.8));
btnFit.addEventListener('click', () => treeCanvas.fitBounds(360));
btnCenter.addEventListener('click', () => {
  if (state.mode === 'fan') {
    if (state.selectedId && state.selectedId !== state.focusId && treeCanvas.centerOnPerson(state.selectedId, 0.92)) return;
    treeCanvas.fitBounds(360);
    return;
  }
  if (state.selectedId && treeCanvas.centerOnPerson(state.selectedId, 0.9)) return;
  if (state.focusId) treeCanvas.centerOnPerson(state.focusId, 0.9);
});
btnMinimap.addEventListener('click', () => {
  minimapUserToggled = true;
  const next = !treeCanvas.showMinimap;
  treeCanvas.setMinimapVisible(next);
  btnMinimap.classList.toggle('active', next);
});

inspFocusBtn.addEventListener('click', () => {
  if (!state.selectedId) return;
  const pid = state.selectedId;
  const isDesktop = window.innerWidth > 768;
  if (!isDesktop) closeInspector();
  setFocus(pid, { pushHistory: true, select: isDesktop, fit: false });
});
if (inspConnectBtn) {
  inspConnectBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!state.selectedId || !state.graph?.personById.has(state.selectedId)) return;
    const pid = state.selectedId;
    if (window.innerWidth <= 768) closeInspector();
    if (!state.compareActive) {
      enterCompareMode([pid], { openPicker: true, fit: false });
    } else if (!state.compareIds.includes(pid)) {
      addComparePerson(pid);
    } else {
      openComparePicker();
    }
  });
}
inspAddBtn.addEventListener('click', () => {
  if (isAdmin() && state.selectedId) openQuickAdd(state.selectedId);
});
inspEditBtn.addEventListener('click', () => {
  if (isAdmin() && state.selectedDetail) openEditPersonModal(state.selectedDetail);
});
inspCloseBtn.addEventListener('click', () => closeInspector());
if (inspectorBackdrop) inspectorBackdrop.addEventListener('click', () => closeInspector());

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  const inInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  if (e.key === 'Escape') {
    if (comparePicker && !comparePicker.classList.contains('hidden')) return closeComparePicker();
    if (viewPickerMenu && !viewPickerMenu.classList.contains('hidden')) return closeViewPickerMenu();
    if (!lightbox.classList.contains('hidden')) return closeLightbox();
    if (!formModal.classList.contains('hidden')) return closeFormModal();
    if (isMobileMenuOpen()) return setMobileMenuOpen(false);
    if (state.quickAdd) return closeQuickAdd();
    if (!inInput) closeInspector();
    return;
  }
  if (inInput || e.metaKey || e.ctrlKey || e.altKey) return;
  if (!formModal.classList.contains('hidden') || !lightbox.classList.contains('hidden')) return;
  if (e.key === '/') { e.preventDefault(); searchInput.focus(); }
  else if (e.key === '1') setMode('hourglass');
  else if (e.key === '2') setMode('compass');
  else if (e.key === '3') setMode('horizontal');
  else if (e.key === '4') setMode('fan');
  else if (e.key === '5') setMode('ancestors');
  else if (e.key === '6') setMode('descendants');
  else if (e.key === 'f' || e.key === 'F') treeCanvas.fitBounds(360);
  else if (e.key === 'c' || e.key === 'C') btnCenter.click();
  else if (e.key === 'h' || e.key === 'H') btnHome.click();
  else if (e.key === 'm' || e.key === 'M') btnMinimap.click();
  else if (e.key === '+' || e.key === '=') treeCanvas.zoomBy(1.22);
  else if (e.key === '-') treeCanvas.zoomBy(0.82);
});

// Live SQLite change polling (detects direct SQL edits immediately!)
setInterval(async () => {
  if (document.hidden || !state.version || getAuthState().user?.must_change_password) return;
  try {
    const res = await apiFetch('/api/version');
    if (!res.ok) return;
    const data = await res.json();
    if (data.version && data.version !== state.version) {
      await fetchTree({ silent: true, refit: false });
      showToast(t('toast.tree_refreshed'));
    }
  } catch { /* ignore transient offline */ }
}, 5000);

// Android system Back button closes mobile inspector without moving camera or exiting site
window.addEventListener('popstate', () => {
  if (state.suppressNextPopState) {
    state.suppressNextPopState = false;
    // Keep URL hash synced with current mode/focus if user tapped Focus/Connect before closing
    writeHash();
    return;
  }
  if (state.inspectorPushedHistory && !inspector.classList.contains('hidden')) {
    state.inspectorPushedHistory = false;
    state.suppressNextHashChange = true;
    setTimeout(() => { state.suppressNextHashChange = false; }, 120);
    closeInspector({ fromPopState: true });
  }
});

// Sync state when URL hash changes directly
window.addEventListener('hashchange', async () => {
  if (state.suppressNextHashChange) {
    state.suppressNextHashChange = false;
    return;
  }
  if (!state.graph) return;
  const prevMode = state.mode;
  const prevFocus = state.focusId;
  const prevSelected = state.selectedId;
  const prevDepth = state.depth;
  const prevCmpKey = state.compareActive ? state.compareIds.join(',') : '';
  readHash();
  let normalizedInvalidHash = false;
  if (!state.focusId || !state.graph.personById.has(state.focusId)) {
    state.focusId = state.rootId;
    normalizedInvalidHash = true;
  } else if (state.urlHadFocus) {
    saveLastFocus(state.focusId);
  }
  state.urlHadFocus = false;
  if (state.selectedId && !state.graph.personById.has(state.selectedId)) {
    state.selectedId = null;
    normalizedInvalidHash = true;
  }
  if (state.pendingCompareIds && state.pendingCompareIds.length >= 2) {
    const reqIds = state.pendingCompareIds;
    state.pendingCompareIds = null;
    const allVisible = reqIds.every(id => state.graph.personById.has(id));
    if (allVisible) {
      if (reqIds.join(',') !== prevCmpKey) {
        await enterCompareMode(reqIds, { openPicker: false, fit: true });
      } else {
        syncCompareUI();
        rebuildLayout({ recenter: false, fit: false });
      }
      if (state.selectedId && state.selectedId !== prevSelected) {
        selectPerson(state.selectedId, { pan: false, pushMobileHistory: false });
      }
      return;
    } else {
      if (state.compareActive) resetCompareStateOnly();
      showToast(t('connect.error_hidden'));
    }
  } else if (state.compareActive) {
    resetCompareStateOnly();
  }
  const focusChanged = state.focusId !== prevFocus || state.mode !== prevMode || state.depth !== prevDepth || !!prevCmpKey;
  if (focusChanged) {
    closeQuickAdd();
    rebuildLayout({ recenter: true, fit: state.mode === 'fan' ? true : false });
  } else if (normalizedInvalidHash) {
    writeHash();
  }
  if (state.selectedId && state.selectedId !== prevSelected) {
    selectPerson(state.selectedId, { pan: !focusChanged, pushMobileHistory: false });
  } else if (!state.selectedId && prevSelected) {
    closeInspector({ fromPopState: true });
  }
});

// ---------- Auth & RBAC UI ----------
function closeUserDropdown() {
  if (userDropdown) userDropdown.classList.add('hidden');
  if (btnUserMenu) btnUserMenu.setAttribute('aria-expanded', 'false');
}

function updateAuthUI() {
  const { role, user } = getAuthState();
  const authed = isAuthenticated();
  const admin = isAdmin();

  document.body.dataset.role = role;
  treeCanvas.setAllowEdit(admin);

  if (focusPrivacyPill) focusPrivacyPill.classList.toggle('hidden', authed);
  if (btnPrivacyInfo) btnPrivacyInfo.classList.toggle('hidden', authed);
  if (btnSignIn) btnSignIn.classList.toggle('hidden', authed);
  if (userMenuWrap) userMenuWrap.classList.toggle('hidden', !authed);
  if (menuAdminBtn) menuAdminBtn.classList.toggle('hidden', !admin);
  if (inspAddBtn) inspAddBtn.classList.toggle('hidden', !admin);
  if (inspEditBtn) inspEditBtn.classList.toggle('hidden', !admin);

  if (authed && user) {
    const label = user.display_name || user.username || '';
    if (userChipName) userChipName.textContent = label;
    if (userDropdownName) userDropdownName.textContent = label;
    if (userChipAvatar) userChipAvatar.textContent = label.trim().charAt(0).toUpperCase() || '?';
    if (userChipRole) {
      userChipRole.textContent = admin ? t('auth.role_admin') : t('auth.role_reader');
      userChipRole.className = `user-chip-role role-${role}`;
    }
  } else {
    closeUserDropdown();
    closeQuickAdd();
  }
}

async function performLogout() {
  closeUserDropdown();
  setMobileMenuOpen(false);
  clearLastFocus(LAST_FOCUS_KEY_AUTH);
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch {}
  await fetchAuthMe();
  resetCompareStateOnly();
  state.focusId = null;
  state.urlHadFocus = false;
  state.selectedId = null;
  state.selectedDetail = null;
  state.history = [];
  state.historyIdx = -1;
  closeInspector();
  closeQuickAdd();
  updateAuthUI();
  await fetchTree({ silent: true, refit: true });
  showToast(t('auth.signed_out_toast'));
}

function promptForcedPasswordChange() {
  openChangePasswordModal({
    forced: true,
    onLogout: performLogout,
    onSuccess: async () => {
      updateAuthUI();
      await fetchTree({ silent: true, refit: true });
    },
  });
}

async function handlePostLogin(user) {
  resetCompareStateOnly();
  updateAuthUI();
  state.focusId = null;
  state.urlHadFocus = false;
  state.selectedId = null;
  state.history = [];
  state.historyIdx = -1;
  closeInspector();
  closeQuickAdd();
  if (user?.must_change_password) {
    promptForcedPasswordChange();
    return;
  }
  await fetchTree({ silent: true, refit: true });
}

configureAuthCallbacks({
  showToast,
  onSessionExpired: async () => {
    clearLastFocus(LAST_FOCUS_KEY_AUTH);
    resetCompareStateOnly();
    setAuthState({ role: 'public', user: null, csrfToken: null });
    updateAuthUI();
    state.focusId = null;
    state.urlHadFocus = false;
    state.selectedId = null;
    closeInspector();
    await fetchTree({ silent: true, refit: true });
    showToast(t('auth.session_expired_toast'));
  },
  onMustChangePassword: () => {
    promptForcedPasswordChange();
  },
});

if (btnPrivacyInfo) {
  btnPrivacyInfo.addEventListener('click', () => {
    setMobileMenuOpen(false);
    openPrivacyModal();
  });
}
if (focusPrivacyPill) {
  focusPrivacyPill.addEventListener('click', () => openPrivacyModal());
}
if (btnSignIn) {
  btnSignIn.addEventListener('click', () => {
    setMobileMenuOpen(false);
    openLoginModal({ onSuccess: handlePostLogin });
  });
}
if (btnUserMenu) {
  btnUserMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    closeViewPickerMenu();
    const isOpen = !userDropdown.classList.contains('hidden');
    userDropdown.classList.toggle('hidden', isOpen);
    btnUserMenu.setAttribute('aria-expanded', String(!isOpen));
  });
}
document.addEventListener('click', (e) => {
  if (userMenuWrap && !userMenuWrap.contains(e.target)) {
    closeUserDropdown();
  }
});
if (menuAdminBtn) {
  menuAdminBtn.addEventListener('click', () => {
    closeUserDropdown();
    setMobileMenuOpen(false);
    openAdminModal({
      graph: state.graph,
      onSettingsSaved: async () => {
        await fetchAuthMe();
        await fetchTree({ silent: true, refit: false });
        updateAuthUI();
      },
    });
  });
}
if (menuChangePwBtn) {
  menuChangePwBtn.addEventListener('click', () => {
    closeUserDropdown();
    setMobileMenuOpen(false);
    openChangePasswordModal({ forced: false, onSuccess: () => updateAuthUI() });
  });
}
if (menuLogoutBtn) {
  menuLogoutBtn.addEventListener('click', performLogout);
}

// ---------- Multi-Person Focus & Connection Path Visualizer ----------
const COMPARE_COLORS_LIGHT = ['#2f6f6d', '#3a6ea5', '#7d4d96', '#b85d3b', '#4d7c4a', '#5b6c7d'];
const COMPARE_COLORS_DARK  = ['#43a89f', '#64a2e8', '#b886d8', '#e58e69', '#7ec178', '#8ea6be'];

function compareColor(idx) {
  const pal = state.theme === 'dark' ? COMPARE_COLORS_DARK : COMPARE_COLORS_LIGHT;
  return pal[Math.max(0, idx) % pal.length];
}

function localizedPairLabel(lblObj) {
  if (!lblObj) return '';
  const loc = getLocale();
  return lblObj[loc] || lblObj.en || lblObj.nl || '';
}

function hopsText(hops) {
  return hops === 1 ? t('connect.hops_one') : t('connect.hops_other', { count: hops });
}

function shortFirstName(p) {
  if (!p) return '?';
  const nick = (p.nickname || '').trim();
  if (nick && nick.length <= 14 && !/[\s/,?]/.test(nick)) return nick;
  const dn = (p.display_name || '').trim();
  const first = dn.split(/\s+/)[0];
  return first || dn || `#${p.id}`;
}

function resetCompareStateOnly() {
  state.compareActive = false;
  state.compareIds = [];
  state.compareData = null;
  state.compareLoading = false;
  state.compareError = null;
  state.compareReqSeq++;
  closeComparePicker();
  if (compareBar) compareBar.classList.add('hidden');
  if (connectionDrawer) connectionDrawer.classList.add('hidden');
  if (btnConnect) btnConnect.classList.remove('active');
  document.body.classList.remove('compare-active');
}

function setCompareDrawerCollapsed(collapsed) {
  state.compareDrawerCollapsed = !!collapsed;
  if (connectionDrawer) {
    connectionDrawer.classList.toggle('collapsed', state.compareDrawerCollapsed);
  }
  if (btnConnDrawerCollapse) {
    btnConnDrawerCollapse.textContent = state.compareDrawerCollapsed ? '▴' : '▾';
  }
  if (btnComparePanelToggle) {
    btnComparePanelToggle.classList.toggle('active', !state.compareDrawerCollapsed);
  }
  treeCanvas.invalidateInsets();
}

function syncCompareUI() {
  if (!compareBar) return;
  const active = state.compareActive;
  document.body.classList.toggle('compare-active', active);
  compareBar.classList.toggle('hidden', !active);
  if (focusBar && active) focusBar.classList.add('hidden');
  if (btnConnect) btnConnect.classList.toggle('active', active);
  if (!active) {
    if (connectionDrawer) connectionDrawer.classList.add('hidden');
    treeCanvas.invalidateInsets();
    return;
  }

  const hasTwo = state.compareIds.length >= 2;
  if (compareControlsRow) compareControlsRow.classList.toggle('hidden', !hasTwo);
  if (btnCompareAdd) btnCompareAdd.classList.toggle('hidden', state.compareIds.length >= 6);

  if (compareLayerSeg) {
    for (const btn of compareLayerSeg.querySelectorAll('[data-layer]')) {
      btn.classList.toggle('active', btn.dataset.layer === state.compareLayer);
    }
  }
  if (compareScopeSeg) {
    for (const btn of compareScopeSeg.querySelectorAll('[data-scope]')) {
      btn.classList.toggle('active', btn.dataset.scope === state.compareScope);
    }
  }
  if (connectionDrawer) {
    connectionDrawer.classList.toggle('hidden', !hasTwo);
  }
  setCompareDrawerCollapsed(state.compareDrawerCollapsed);
  renderCompareChips();
  syncModeControls();
  requestAnimationFrame(positionConnectionDrawer);
}

function positionConnectionDrawer() {
  if (!connectionDrawer || connectionDrawer.classList.contains('hidden')) return;
  const barRect = compareBar && !compareBar.classList.contains('hidden')
    ? compareBar.getBoundingClientRect()
    : null;
  if (window.innerWidth <= 768) {
    connectionDrawer.style.top = '';
    if (barRect && barRect.bottom > 0) {
      const avail = Math.max(160, Math.floor(window.innerHeight - barRect.bottom - 86));
      const capped = Math.min(Math.floor(window.innerHeight * 0.54), avail);
      connectionDrawer.style.maxHeight = `${capped}px`;
    } else {
      connectionDrawer.style.maxHeight = '';
    }
    treeCanvas.invalidateInsets();
    return;
  }
  connectionDrawer.style.maxHeight = '';
  const topPx = barRect && barRect.bottom > 0 ? Math.ceil(barRect.bottom) + 10 : 156;
  connectionDrawer.style.top = `${topPx}px`;
  treeCanvas.invalidateInsets();
}

function renderCompareChips() {
  if (!compareChipsEl || !state.graph) return;
  compareChipsEl.innerHTML = state.compareIds.map((id, idx) => {
    const p = state.graph.personById.get(id);
    const name = p ? p.display_name : `#${id}`;
    const col = compareColor(idx);
    return `
      <span class="compare-chip" style="--chip-color:${col}">
        <button type="button" class="compare-chip-btn" data-chip-pan="${id}" title="${esc(name)}">
          <span class="compare-chip-num">${idx + 1}</span>
          <span class="compare-chip-name">${esc(name)}</span>
        </button>
        <button type="button" class="compare-chip-remove" data-chip-remove="${id}" title="${esc(t('connect.remove_person_title', { name }))}" aria-label="${esc(t('connect.remove_person_title', { name }))}">✕</button>
      </span>
    `;
  }).join('');

  for (const btn of compareChipsEl.querySelectorAll('[data-chip-pan]')) {
    btn.addEventListener('click', () => {
      closeComparePicker();
      const pid = Number(btn.dataset.chipPan);
      const scale = Math.max(treeCanvas.cam.scale, 0.85);
      treeCanvas.centerOnPerson(pid, scale, 340);
      if (window.innerWidth > 768) {
        selectPerson(pid, { pan: false });
      }
    });
  }
  for (const btn of compareChipsEl.querySelectorAll('[data-chip-remove]')) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      removeComparePerson(Number(btn.dataset.chipRemove));
    });
  }
}

// Inline search picker for adding focused people
let comparePickerMatches = [];
let comparePickerIdx = 0;

function getCompareSuggestions() {
  if (!state.graph) return [];
  const exclude = new Set(state.compareIds);
  const out = [];
  const added = new Set();
  const push = (pid, reason) => {
    if (!pid || exclude.has(pid) || added.has(pid)) return;
    const p = state.graph.personById.get(pid);
    if (!p) return;
    added.add(pid);
    out.push({ person: p, reason });
  };

  const anchorId = state.compareIds[0] || state.focusId || state.rootId;
  if (anchorId && state.graph.personById.has(anchorId)) {
    // Immediate partner(s) first (great for testing partner + blood cousin connections!)
    for (const f of state.graph.famsAsPartner.get(anchorId) || []) {
      const other = f.partner1_id === anchorId ? f.partner2_id : f.partner1_id;
      push(other, t('connect.edge_partner'));
    }
    // Parents & siblings
    for (const { family } of state.graph.famsAsChild.get(anchorId) || []) {
      push(family.partner1_id, t('connect.edge_parent'));
      push(family.partner2_id, t('connect.edge_parent'));
      for (const ch of state.graph.childrenByFam.get(family.id) || []) {
        push(ch.child_id, t('inspector.sibling'));
      }
    }
  }
  // Featured historical branch roots (great in public mode!)
  for (const fr of state.treeData?.featured_roots || []) {
    push(fr.id, t('toolbar.branch_label'));
  }
  return out.slice(0, 8);
}

function renderComparePickerResults() {
  if (!comparePickerResults || !state.graph) return;
  const q = (comparePickerInput?.value || '').trim();
  const exclude = new Set(state.compareIds);

  if (!q) {
    const suggestions = getCompareSuggestions();
    comparePickerMatches = suggestions.map(s => s.person);
    if (comparePickerIdx >= comparePickerMatches.length) comparePickerIdx = 0;

    let html = '';
    if (state.compareIds.length < 2) {
      html += `<div class="compare-picker-heading">${esc(t('connect.picker_hint'))}</div>`;
    }
    if (suggestions.length) {
      html += `<div class="compare-picker-heading">${esc(t('connect.picker_suggestions'))}</div>`;
      html += suggestions.map((s, idx) => {
        const p = s.person;
        const meta = [yearsStr(p), (p.birth_place || p.death_place || '').split(',')[0].trim()].filter(Boolean).join(' · ');
        return `
          <button type="button" class="compare-picker-item ${idx === comparePickerIdx ? 'active' : ''}" data-pick-id="${p.id}">
            <span class="compare-picker-item-main">
              <span class="compare-picker-item-name">${esc(p.display_name)}</span>
              ${meta ? `<span class="compare-picker-item-meta">${esc(meta)}</span>` : ''}
            </span>
            <span class="compare-picker-item-badge">${esc(s.reason)}</span>
          </button>
        `;
      }).join('');
    }
    comparePickerResults.innerHTML = html;
  } else {
    comparePickerMatches = searchGraphPersons(q, exclude, 24);
    if (comparePickerIdx >= comparePickerMatches.length) comparePickerIdx = 0;
    if (!comparePickerMatches.length) {
      comparePickerResults.innerHTML = `<div class="empty-state" style="padding:12px">${esc(t('connect.picker_no_matches'))}</div>`;
    } else {
      comparePickerResults.innerHTML = comparePickerMatches.map((p, idx) => {
        const meta = [yearsStr(p), (p.birth_place || p.death_place || '').split(',')[0].trim()].filter(Boolean).join(' · ');
        return `
          <button type="button" class="compare-picker-item ${idx === comparePickerIdx ? 'active' : ''}" data-pick-id="${p.id}">
            <span class="compare-picker-item-main">
              <span class="compare-picker-item-name">${esc(p.display_name)}</span>
              ${meta ? `<span class="compare-picker-item-meta">${esc(meta)}</span>` : ''}
            </span>
            <span class="compare-picker-item-badge">#${p.id}</span>
          </button>
        `;
      }).join('');
    }
  }

  for (const btn of comparePickerResults.querySelectorAll('[data-pick-id]')) {
    btn.addEventListener('click', () => {
      addComparePerson(Number(btn.dataset.pickId));
    });
  }
}

function openComparePicker() {
  if (!comparePicker || state.compareIds.length >= 6) return;
  closeViewPickerMenu();
  closeUserDropdown();
  setMobileMenuOpen(false);
  if (window.innerWidth <= 768 && !state.compareDrawerCollapsed) {
    setCompareDrawerCollapsed(true);
  }
  comparePicker.classList.remove('align-right');
  comparePicker.classList.remove('hidden');
  if (window.innerWidth > 768) {
    const r = comparePicker.getBoundingClientRect();
    if (r.right > window.innerWidth - 12) {
      comparePicker.classList.add('align-right');
    }
  }
  if (comparePickerInput) {
    const anchor = state.graph?.personById.get(state.compareIds[0]);
    comparePickerInput.placeholder = (state.compareIds.length === 1 && anchor)
      ? t('connect.picker_placeholder_with', { name: shortFirstName(anchor) })
      : t('connect.picker_placeholder');
    comparePickerInput.value = '';
    comparePickerIdx = 0;
    renderComparePickerResults();
    if (window.innerWidth > 768) {
      requestAnimationFrame(() => comparePickerInput.focus());
    }
  }
}

function closeComparePicker() {
  if (comparePicker) comparePicker.classList.add('hidden');
}

async function enterCompareMode(initialIds = [], { openPicker = false, fit = true } = {}) {
  if (!state.graph) return;
  setMobileMenuOpen(false);
  closeQuickAdd();
  closeViewPickerMenu();

  if (!state.compareActive) {
    state.comparePreMode = VALID_MODES.includes(state.mode) ? state.mode : 'hourglass';
  }

  const valid = [];
  const seen = new Set();
  for (const raw of initialIds) {
    const id = Number(raw);
    if (state.graph.personById.has(id) && !seen.has(id)) {
      seen.add(id);
      valid.push(id);
      if (valid.length >= 6) break;
    }
  }
  if (!valid.length) {
    const seed = state.selectedId || state.focusId || state.rootId;
    if (seed && state.graph.personById.has(seed)) valid.push(seed);
  }

  state.compareActive = true;
  state.compareIds = valid;
  state.compareDrawerCollapsed = window.innerWidth <= 768;
  if (window.innerWidth <= 768 && !inspector.classList.contains('hidden')) {
    closeInspector();
  }
  syncCompareUI();

  if (state.compareIds.length >= 2) {
    if (!openPicker) closeComparePicker();
    await refreshConnection({ fit });
    if (openPicker) openComparePicker();
  } else {
    state.compareData = null;
    state.compareError = null;
    renderConnectionDrawer();
    openComparePicker();
  }
}

function exitCompareMode({ focusPersonId = null, restoreMode = null } = {}) {
  const prevPrimary = focusPersonId || state.compareIds[0] || state.focusId || state.rootId;
  const targetMode = (restoreMode && VALID_MODES.includes(restoreMode))
    ? restoreMode
    : (VALID_MODES.includes(state.comparePreMode) ? state.comparePreMode : 'hourglass');

  resetCompareStateOnly();
  state.mode = targetMode;
  if (prevPrimary && state.graph?.personById.has(prevPrimary)) {
    state.focusId = prevPrimary;
    saveLastFocus(prevPrimary);
  }
  rebuildLayout({ recenter: true, fit: targetMode === 'fan' });
}

async function addComparePerson(personId) {
  if (!state.graph?.personById.has(personId)) return;
  const p = state.graph.personById.get(personId);
  if (state.compareIds.includes(personId)) {
    closeComparePicker();
    showToast(t('connect.toast_already_added', { name: p.display_name }));
    return;
  }
  if (state.compareIds.length >= 6) {
    closeComparePicker();
    showToast(t('connect.picker_max_reached'));
    return;
  }
  if (!state.compareActive) {
    state.comparePreMode = VALID_MODES.includes(state.mode) ? state.mode : 'hourglass';
    state.compareActive = true;
  }
  const wasSingle = state.compareIds.length < 2;
  state.compareIds = [...state.compareIds, personId];
  closeComparePicker();
  if (wasSingle && window.innerWidth <= 768) {
    state.compareDrawerCollapsed = true;
    if (!inspector.classList.contains('hidden')) closeInspector();
  }
  syncCompareUI();
  if (state.compareIds.length >= 2) {
    await refreshConnection({ fit: true });
    showToast(t('connect.toast_added', { name: p.display_name }));
  } else {
    openComparePicker();
  }
}

async function removeComparePerson(personId) {
  state.compareIds = state.compareIds.filter(id => id !== personId);
  if (state.compareIds.length === 0) {
    exitCompareMode();
    return;
  }
  if (state.compareIds.length === 1) {
    state.compareData = null;
    state.compareError = null;
    state.focusId = state.compareIds[0];
    syncCompareUI();
    renderConnectionDrawer();
    rebuildLayout({ recenter: true, fit: false });
    openComparePicker();
    return;
  }
  syncCompareUI();
  await refreshConnection({ fit: true });
}

async function refreshConnection({ fit = true, silent = false } = {}) {
  if (!state.compareActive || state.compareIds.length < 2) return;
  const reqId = ++state.compareReqSeq;
  state.compareLoading = true;
  state.compareError = null;
  if (!silent) renderConnectionDrawer();

  try {
    const res = await apiFetch(`/api/connection?ids=${state.compareIds.join(',')}`);
    if (reqId !== state.compareReqSeq) return;
    if (res.status === 404) {
      state.compareLoading = false;
      state.compareError = t('connect.error_hidden');
      renderConnectionDrawer();
      showToast(t('connect.error_hidden'));
      return;
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    if (reqId !== state.compareReqSeq) return;
    state.compareData = data;
    state.compareLoading = false;
    state.compareError = null;
    state.focusId = state.compareIds[0];
    syncCompareUI();
    renderConnectionDrawer();
    rebuildLayout({ recenter: false, fit });
  } catch (err) {
    if (reqId !== state.compareReqSeq) return;
    state.compareLoading = false;
    state.compareError = `${t('connect.error_load')}: ${err.message}`;
    renderConnectionDrawer();
  }
}

function jumpToComparePerson(personId) {
  if (!state.graph?.personById.has(personId)) return;
  const isNarrow = window.innerWidth <= 768;
  if (isNarrow) {
    setCompareDrawerCollapsed(true);
    state.selectedId = personId;
    treeCanvas.setSelection(personId, computeLineage(state.graph, personId));
    requestAnimationFrame(() => {
      treeCanvas.centerOnPerson(personId, Math.max(treeCanvas.cam.scale, 0.84), 360);
    });
    writeHash();
    return;
  }
  selectPerson(personId, { pan: true });
}

function renderConnectionDrawer() {
  if (!connectionDrawer || !connDrawerBody) return;
  if (!state.compareActive || state.compareIds.length < 2) {
    connectionDrawer.classList.add('hidden');
    return;
  }
  connectionDrawer.classList.remove('hidden');

  const data = state.compareData;
  const focusIdxMap = new Map(state.compareIds.map((id, i) => [id, i]));

  // Subtitle summary (especially helpful when collapsed on mobile!)
  if (connDrawerSubtitle) {
    if (state.compareLoading && !data) {
      connDrawerSubtitle.textContent = t('connect.loading');
    } else if (data?.pairs?.length) {
      const p0 = data.pairs[0];
      if (state.compareIds.length === 2) {
        if (p0.connected && p0.shortestPath) {
          const lbl = localizedPairLabel(p0.shortestPath.label);
          let sub = t('connect.summary_connected', { label: lbl, hops: hopsText(p0.shortestPath.hops) });
          if (p0.bloodConnection?.connected && !p0.shortestPath.sameAsBlood && p0.bloodConnection.lcas[0]) {
            sub += ` · ${localizedPairLabel(p0.bloodConnection.lcas[0].label)}`;
          }
          connDrawerSubtitle.textContent = sub;
        } else {
          connDrawerSubtitle.textContent = t('connect.summary_disconnected');
        }
      } else {
        connDrawerSubtitle.textContent = t('connect.drawer_people_count', { count: state.compareIds.length });
      }
    } else {
      connDrawerSubtitle.textContent = t('connect.drawer_people_count', { count: state.compareIds.length });
    }
  }

  if (state.compareLoading && !data) {
    connDrawerBody.innerHTML = `<div class="empty-state">${esc(t('connect.loading'))}</div>`;
    return;
  }
  if (state.compareError) {
    connDrawerBody.innerHTML = `<div class="empty-state">${esc(state.compareError)}</div>`;
    return;
  }
  if (!data) {
    connDrawerBody.innerHTML = `<div class="empty-state">${esc(t('connect.need_two'))}</div>`;
    return;
  }

  const getPerson = (pid) => state.graph?.personById.get(pid) || data.persons?.[String(pid)] || { id: pid, display_name: `#${pid}` };

  const edgeArrowText = (edgeType) => {
    if (edgeType === 'parent') return `↑ ${t('connect.edge_parent')}`;
    if (edgeType === 'child') return `↓ ${t('connect.edge_child')}`;
    if (edgeType === 'partner') return `♥ ${t('connect.edge_partner')}`;
    return '→';
  };

  let html = '';

  // 1. Shared Blood Ancestor of ALL 3+ people
  if (data.sharedBloodAncestorsAll && data.sharedBloodAncestorsAll.length > 0) {
    html += `
      <div class="conn-shared-banner">
        <div class="conn-shared-banner-head">♛ ${esc(t('connect.shared_all_title', { count: data.ids.length }))}</div>
        ${data.sharedBloodAncestorsAll.map(sa => {
          const anc = getPerson(sa.ancestorId);
          const yrs = yearsStr(anc);
          const gens = sa.generations.map(g => t('connect.gen_from', {
            n: g.gen,
            name: shortFirstName(getPerson(g.personId)),
          })).join(' · ');
          return `
            <button type="button" class="conn-shared-item" data-conn-jump="${sa.ancestorId}">
              <span class="conn-shared-item-name">♛ ${esc(anc.display_name)}${yrs ? ` (${esc(yrs)})` : ''}</span>
              <span class="conn-shared-item-gens">${esc(gens)}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  // 2. Pair cards (primary pairs first, then secondary pairs if 3-4 people)
  const renderPairCard = (pair) => {
    const pA = getPerson(pair.fromId);
    const pB = getPerson(pair.toId);
    const colA = compareColor(focusIdxMap.get(pair.fromId) ?? 0);
    const colB = compareColor(focusIdxMap.get(pair.toId) ?? 1);

    let shortHtml;
    if (pair.connected && pair.shortestPath) {
      const sp = pair.shortestPath;
      const chainHtml = sp.steps.map((st, idx) => {
        const spPerson = getPerson(st.personId);
        const arrow = idx > 0 ? `<span class="conn-step-edge">${esc(edgeArrowText(st.edgeType))}</span>` : '';
        return `${arrow}<button type="button" class="conn-step-btn" data-conn-jump="${st.personId}">${esc(spPerson.display_name)}</button>`;
      }).join('');
      shortHtml = `
        <div class="conn-rel-row">
          <span class="conn-rel-badge shortest">${esc(localizedPairLabel(sp.label))}</span>
          <span class="conn-meta-pill">${esc(hopsText(sp.hops))}</span>
        </div>
        <div class="conn-chain">${chainHtml}</div>
      `;
    } else {
      shortHtml = `<div class="conn-muted">${esc(t('connect.no_connection'))}</div>`;
    }

    let bloodHtml;
    if (pair.bloodConnection?.connected && pair.bloodConnection.lcas?.length) {
      const lcas = pair.bloodConnection.lcas;
      const sameTag = pair.shortestPath?.sameAsBlood
        ? `<span class="conn-meta-pill">${esc(t('connect.same_as_blood'))}</span>`
        : '';
      const lcaItemsHtml = lcas.map(lca => {
        const anc = getPerson(lca.ancestorId);
        const yrs = yearsStr(anc);
        const genDesc = lca.isDirectLine
          ? `${t('connect.direct_line_badge')} · ${t('connect.gen_from', { n: lca.genA, name: shortFirstName(pA) })}, ${t('connect.gen_from', { n: lca.genB, name: shortFirstName(pB) })}`
          : `${t('connect.gen_from', { n: lca.genA, name: shortFirstName(pA) })} · ${t('connect.gen_from', { n: lca.genB, name: shortFirstName(pB) })}`;
        return `
          <button type="button" class="conn-lca-item" data-conn-jump="${lca.ancestorId}">
            <div class="conn-lca-top">
              <span class="conn-lca-name">♛ ${esc(anc.display_name)}</span>
              ${yrs ? `<span class="conn-lca-years">${esc(yrs)}</span>` : ''}
            </div>
            <div class="conn-rel-row">
              <span class="conn-rel-badge blood">${esc(localizedPairLabel(lca.label))}</span>
            </div>
            <div class="conn-lca-gens">${esc(genDesc)}</div>
          </button>
        `;
      }).join('');
      bloodHtml = `
        ${sameTag ? `<div class="conn-rel-row">${sameTag}</div>` : ''}
        <div class="conn-lca-list">${lcaItemsHtml}</div>
      `;
    } else {
      bloodHtml = `<div class="conn-muted">${esc(t('connect.no_blood_connection'))}</div>`;
    }

    return `
      <div class="conn-pair-card">
        <div class="conn-pair-header">
          <button type="button" class="conn-pair-person" data-conn-jump="${pair.fromId}">
            <span class="conn-dot" style="background:${colA}"></span>
            <span>${esc(pA.display_name)}</span>
          </button>
          <span class="conn-pair-arrow">↔</span>
          <button type="button" class="conn-pair-person" data-conn-jump="${pair.toId}">
            <span class="conn-dot" style="background:${colB}"></span>
            <span>${esc(pB.display_name)}</span>
          </button>
        </div>
        <div class="conn-subblock">
          <div class="conn-subblock-head">
            <span class="conn-subblock-title shortest"><span class="conn-swatch shortest"></span>${esc(t('connect.shortest_heading'))}</span>
          </div>
          ${shortHtml}
        </div>
        <div class="conn-subblock">
          <div class="conn-subblock-head">
            <span class="conn-subblock-title blood"><span class="conn-swatch blood"></span>${esc(t('connect.blood_heading'))}</span>
          </div>
          ${bloodHtml}
        </div>
      </div>
    `;
  };

  const primaryPairs = data.pairs.filter(p => p.isPrimaryPair);
  const secondaryPairs = data.pairs.filter(p => !p.isPrimaryPair);
  if (secondaryPairs.length) {
    html += `<div class="conn-group-label">${esc(t('connect.primary_connections', { name: shortFirstName(getPerson(data.primaryId)) }))}</div>`;
  }
  html += primaryPairs.map(renderPairCard).join('');
  if (secondaryPairs.length) {
    html += `<div class="conn-group-label">${esc(t('connect.other_pairs'))}</div>`;
    html += secondaryPairs.map(renderPairCard).join('');
  }

  // 3. Compact Color Legend
  html += `
    <div class="conn-legend">
      <span class="conn-legend-item"><span class="conn-swatch shortest"></span>${esc(t('connect.legend_shortest'))}</span>
      <span class="conn-legend-item"><span class="conn-swatch blood"></span>${esc(t('connect.legend_blood'))}</span>
      <span class="conn-legend-item">♛ ${esc(t('connect.legend_lca'))}</span>
    </div>
  `;

  connDrawerBody.innerHTML = html;
  for (const el of connDrawerBody.querySelectorAll('[data-conn-jump]')) {
    el.addEventListener('click', () => {
      jumpToComparePerson(Number(el.dataset.connJump));
    });
  }
}

// Wire Compare UI Events
if (btnConnect) {
  btnConnect.addEventListener('click', (e) => {
    e.stopPropagation();
    setMobileMenuOpen(false);
    if (!state.compareActive) {
      const seed = state.selectedId || state.focusId || state.rootId;
      enterCompareMode(seed ? [seed] : [], { openPicker: true, fit: false });
    } else if (state.compareIds.length < 2) {
      openComparePicker();
    } else {
      setCompareDrawerCollapsed(!state.compareDrawerCollapsed);
    }
  });
}

if (btnCompareAdd) {
  btnCompareAdd.addEventListener('click', (e) => {
    e.stopPropagation();
    if (comparePicker && !comparePicker.classList.contains('hidden')) {
      closeComparePicker();
    } else {
      openComparePicker();
    }
  });
}
if (comparePickerClose) {
  comparePickerClose.addEventListener('click', closeComparePicker);
}
if (comparePickerInput) {
  comparePickerInput.addEventListener('input', () => {
    comparePickerIdx = 0;
    renderComparePickerResults();
  });
  comparePickerInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (comparePickerMatches.length) {
        comparePickerIdx = (comparePickerIdx + 1) % comparePickerMatches.length;
        renderComparePickerResults();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (comparePickerMatches.length) {
        comparePickerIdx = (comparePickerIdx - 1 + comparePickerMatches.length) % comparePickerMatches.length;
        renderComparePickerResults();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (comparePickerMatches[comparePickerIdx]) {
        addComparePerson(comparePickerMatches[comparePickerIdx].id);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeComparePicker();
    }
  });
}
document.addEventListener('click', (e) => {
  if (comparePicker && !comparePicker.classList.contains('hidden')
    && compareAddWrap && !compareAddWrap.contains(e.target)
    && (!btnConnect || !btnConnect.contains(e.target))
    && (!inspConnectBtn || !inspConnectBtn.contains(e.target))) {
    closeComparePicker();
  }
});

if (btnCompareDone) {
  btnCompareDone.addEventListener('click', () => exitCompareMode());
}

if (compareLayerSeg) {
  for (const btn of compareLayerSeg.querySelectorAll('[data-layer]')) {
    btn.addEventListener('click', () => {
      state.compareLayer = btn.dataset.layer;
      treeCanvas.setConnectLayer(state.compareLayer);
      syncCompareUI();
      writeHash();
    });
  }
}

if (compareScopeSeg) {
  for (const btn of compareScopeSeg.querySelectorAll('[data-scope]')) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.scope;
      if (next === state.compareScope) return;
      state.compareScope = next;
      syncCompareUI();
      rebuildLayout({ recenter: false, fit: true });
    });
  }
}

if (btnComparePanelToggle) {
  btnComparePanelToggle.addEventListener('click', () => {
    setCompareDrawerCollapsed(!state.compareDrawerCollapsed);
    if (window.innerWidth > 768) {
      requestAnimationFrame(() => treeCanvas.fitBounds(280));
    }
  });
}
if (connDrawerHead) {
  connDrawerHead.addEventListener('click', () => {
    setCompareDrawerCollapsed(!state.compareDrawerCollapsed);
    if (window.innerWidth > 768) {
      requestAnimationFrame(() => treeCanvas.fitBounds(280));
    }
  });
}

// Boot (load i18n catalogs and auth state before first render)
initI18n()
  .then(async () => {
    syncLangButton();
    syncModeControls();
    const authInfo = await fetchAuthMe();
    updateAuthUI();
    readHash();
    if (authInfo.user?.must_change_password) {
      promptForcedPasswordChange();
      return;
    }
    await fetchTree({ silent: true, refit: true });
  })
  .catch(err => {
    showToast(`Error: ${err.message}`);
  });
