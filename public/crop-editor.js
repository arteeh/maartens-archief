import { t } from './i18n.js';
import { apiFetch } from './auth-admin.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/**
 * Opens an interactive Crop / Tag Face modal inside the shared #form-modal container
 * (or its own crisp overlay). Uses pointer events so both mouse & touch work smoothly.
 */
export function openCropEditorModal({
  media,
  initialPersonId = null,
  searchPersons = null,
  onSaved = null,
  showToast = null,
}) {
  // Create a dedicated modal backdrop so it cleanly stacks over the lightbox if opened from lightbox!
  const existing = document.getElementById('crop-editor-modal');
  if (existing) existing.remove();

  const tagged = Array.isArray(media.tagged_persons) ? [...media.tagged_persons] : [];
  let selectedPersonId = initialPersonId
    || (tagged[0] ? tagged[0].id : null);

  function findTagged(pid) {
    return tagged.find(tp => tp.id === Number(pid)) || null;
  }

  let aspectLocked = true; // Square 1:1 default for crisp tree avatars
  let imgNatW = 1;
  let imgNatH = 1;
  // Normalized crop box in 0..1 image coordinates
  let box = { x: 0.25, y: 0.15, w: 0.5, h: 0.5 };

  function loadBoxForPerson(pid) {
    const tp = findTagged(pid);
    const hasOwn = tp && tp.crop_x != null && tp.crop_y != null && tp.crop_w != null && tp.crop_h != null;
    const hasMediaOwn = !tp && media.crop_x != null && media.crop_y != null && media.crop_w != null && media.crop_h != null;
    if (hasOwn) {
      box = { x: Number(tp.crop_x), y: Number(tp.crop_y), w: Number(tp.crop_w), h: Number(tp.crop_h) };
    } else if (hasMediaOwn) {
      box = { x: Number(media.crop_x), y: Number(media.crop_y), w: Number(media.crop_w), h: Number(media.crop_h) };
    } else {
      // Nice centered square in pixel space (~45% of shortest side, slightly above center for portraits)
      const sidePx = Math.min(imgNatW, imgNatH) * 0.48;
      const w = sidePx / imgNatW;
      const h = sidePx / imgNatH;
      box = {
        x: Math.max(0, (1 - w) / 2),
        y: Math.max(0, Math.min(1 - h, (1 - h) * 0.35)),
        w: Math.min(1, w),
        h: Math.min(1, h),
      };
    }
  }

  const backdrop = document.createElement('div');
  backdrop.id = 'crop-editor-modal';
  backdrop.className = 'modal-backdrop crop-modal-backdrop';

  const personOptionsHtml = tagged.map(tp =>
    `<option value="${tp.id}" ${tp.id === selectedPersonId ? 'selected' : ''}>${esc(tp.name)}${tp.crop_x != null ? ' ✓' : ''}</option>`
  ).join('');

  const curTagged = findTagged(selectedPersonId);
  const initialIsPrimary = curTagged ? !!curTagged.is_primary : !!media.is_primary;

  backdrop.innerHTML = `
    <div class="crop-card">
      <div class="form-header">
        <h3>${esc(t('crop.title'))}</h3>
        <button type="button" class="icon-btn-sm" id="crop-close" title="${esc(t('common.close'))}">✕</button>
      </div>
      <div class="crop-body">
        <div class="crop-controls-top">
          <div class="crop-person-wrap">
            <label for="crop-person-sel">${esc(t('crop.person_label'))}</label>
            <div class="crop-person-row">
              <select id="crop-person-sel" ${tagged.length ? '' : 'class="hidden"'}>${personOptionsHtml}</select>
              ${searchPersons ? `
                <div class="crop-add-person-wrap">
                  <input type="search" id="crop-person-search" placeholder="${esc(t('forms.tag_person_ph'))}" autocomplete="off">
                  <div id="crop-person-results" class="search-results hidden"></div>
                </div>
              ` : ''}
            </div>
          </div>
          <div class="crop-aspect-seg">
            <button type="button" class="seg-btn active" data-aspect="square">${esc(t('crop.aspect_square'))}</button>
            <button type="button" class="seg-btn" data-aspect="free">${esc(t('crop.aspect_free'))}</button>
          </div>
        </div>

        <div class="crop-workspace">
          <div class="crop-stage-outer">
            <div class="crop-stage" id="crop-stage">
              <img id="crop-img" src="${esc(media.url)}" alt="" draggable="false">
              <div class="crop-box" id="crop-box">
                <div class="crop-grid" aria-hidden="true"></div>
                <div class="crop-handle crop-h-nw" data-handle="nw"></div>
                <div class="crop-handle crop-h-ne" data-handle="ne"></div>
                <div class="crop-handle crop-h-sw" data-handle="sw"></div>
                <div class="crop-handle crop-h-se" data-handle="se"></div>
              </div>
            </div>
          </div>

          <div class="crop-preview-col">
            <div class="crop-preview-item">
              <canvas id="crop-prev-circle" width="96" height="96" class="crop-prev-canvas circle"></canvas>
              <span>${esc(t('crop.preview_circle'))}</span>
            </div>
            <div class="crop-preview-item">
              <canvas id="crop-prev-square" width="96" height="96" class="crop-prev-canvas square"></canvas>
              <span>${esc(t('crop.preview_square'))}</span>
            </div>
            <p class="crop-hint">${esc(t('crop.hint'))}</p>
            <label class="crop-primary-check">
              <input type="checkbox" id="crop-set-primary" ${initialIsPrimary ? 'checked' : ''}>
              <span>${esc(t('crop.set_primary_check'))}</span>
            </label>
          </div>
        </div>

        <div class="form-error hidden" id="crop-err"></div>

        <div class="form-footer-split">
          <button type="button" class="btn-sm btn-danger-outline" id="crop-clear">${esc(t('crop.clear_crop'))}</button>
          <div class="form-footer-right">
            <button type="button" class="btn-sm" id="crop-cancel">${esc(t('common.cancel'))}</button>
            <button type="button" class="btn-sm btn-primary" id="crop-save">${esc(t('crop.save_crop'))}</button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);

  const imgEl = backdrop.querySelector('#crop-img');
  const stageEl = backdrop.querySelector('#crop-stage');
  const boxEl = backdrop.querySelector('#crop-box');
  const prevCircle = backdrop.querySelector('#crop-prev-circle');
  const prevSquare = backdrop.querySelector('#crop-prev-square');
  const personSel = backdrop.querySelector('#crop-person-sel');
  const setPrimChk = backdrop.querySelector('#crop-set-primary');
  const errEl = backdrop.querySelector('#crop-err');
  const clearBtn = backdrop.querySelector('#crop-clear');
  const saveBtn = backdrop.querySelector('#crop-save');

  function close() {
    window.removeEventListener('keydown', onKeyDown, true);
    backdrop.remove();
  }
  function onKeyDown(e) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  }
  window.addEventListener('keydown', onKeyDown, true);
  backdrop.querySelector('#crop-close').onclick = close;
  backdrop.querySelector('#crop-cancel').onclick = close;
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });

  function updateClearVisibility() {
    const tp = findTagged(selectedPersonId);
    const hasExisting = (tp && tp.crop_x != null) || (!tp && media.crop_x != null);
    clearBtn.classList.toggle('hidden', !hasExisting);
  }

  function renderBoxAndPreviews() {
    boxEl.style.left = `${(box.x * 100).toFixed(4)}%`;
    boxEl.style.top = `${(box.y * 100).toFixed(4)}%`;
    boxEl.style.width = `${(box.w * 100).toFixed(4)}%`;
    boxEl.style.height = `${(box.h * 100).toFixed(4)}%`;

    if (!imgEl.complete || !imgEl.naturalWidth) return;
    const sx = box.x * imgNatW;
    const sy = box.y * imgNatH;
    const sw = Math.max(1, box.w * imgNatW);
    const sh = Math.max(1, box.h * imgNatH);

    // Cover-crop preview to match ffmpeg scale=increase,crop=size:size
    const side = Math.min(sw, sh);
    const csx = sx + (sw - side) / 2;
    const csy = sy + (sh - side) / 2;

    for (const cvs of [prevCircle, prevSquare]) {
      const ctx = cvs.getContext('2d');
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      ctx.drawImage(imgEl, csx, csy, side, side, 0, 0, cvs.width, cvs.height);
    }
  }

  imgEl.onload = () => {
    imgNatW = imgEl.naturalWidth || 1;
    imgNatH = imgEl.naturalHeight || 1;
    loadBoxForPerson(selectedPersonId);
    updateClearVisibility();
    renderBoxAndPreviews();
  };
  if (imgEl.complete && imgEl.naturalWidth) {
    imgEl.onload();
  }

  // Aspect toggle
  backdrop.querySelectorAll('.crop-aspect-seg .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      backdrop.querySelectorAll('.crop-aspect-seg .seg-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      aspectLocked = btn.dataset.aspect === 'square';
      if (aspectLocked && imgNatW > 0 && imgNatH > 0) {
        const cx = (box.x + box.w / 2) * imgNatW;
        const cy = (box.y + box.h / 2) * imgNatH;
        const side = Math.min(Math.max(box.w * imgNatW, box.h * imgNatH), imgNatW, imgNatH);
        const nx = Math.max(0, Math.min(imgNatW - side, cx - side / 2));
        const ny = Math.max(0, Math.min(imgNatH - side, cy - side / 2));
        box = { x: nx / imgNatW, y: ny / imgNatH, w: side / imgNatW, h: side / imgNatH };
        renderBoxAndPreviews();
      }
    });
  });

  // Person dropdown change
  if (personSel) {
    personSel.addEventListener('change', () => {
      selectedPersonId = Number(personSel.value);
      const tp = findTagged(selectedPersonId);
      setPrimChk.checked = tp ? !!tp.is_primary : false;
      loadBoxForPerson(selectedPersonId);
      updateClearVisibility();
      renderBoxAndPreviews();
    });
  }

  // Inline search to add/select another person from the tree
  const searchIn = backdrop.querySelector('#crop-person-search');
  const searchRes = backdrop.querySelector('#crop-person-results');
  if (searchIn && searchRes && searchPersons) {
    searchIn.addEventListener('input', () => {
      const q = searchIn.value.trim();
      if (!q) { searchRes.classList.add('hidden'); return; }
      const matches = searchPersons(q, 8);
      if (!matches.length) {
        searchRes.innerHTML = `<div class="search-empty">${esc(t('search.no_results'))}</div>`;
      } else {
        searchRes.innerHTML = matches.map(p => `
          <div class="search-item" data-pid="${p.id}">
            <div class="search-item-name">${esc(p.display_name)}</div>
            <div class="search-item-sub">${esc([p.birth_year, p.death_year].filter(Boolean).join('–'))}</div>
          </div>
        `).join('');
        searchRes.querySelectorAll('.search-item').forEach(el => {
          el.addEventListener('click', () => {
            const pid = Number(el.dataset.pid);
            const found = matches.find(m => m.id === pid);
            if (!findTagged(pid) && found) {
              tagged.push({ id: pid, name: found.display_name, is_primary: false, crop_x: null, crop_y: null, crop_w: null, crop_h: null });
              const opt = document.createElement('option');
              opt.value = String(pid);
              opt.textContent = found.display_name;
              personSel.appendChild(opt);
              personSel.classList.remove('hidden');
            }
            selectedPersonId = pid;
            personSel.value = String(pid);
            searchIn.value = '';
            searchRes.classList.add('hidden');
            const tp = findTagged(pid);
            setPrimChk.checked = tp ? !!tp.is_primary : false;
            loadBoxForPerson(pid);
            updateClearVisibility();
            renderBoxAndPreviews();
          });
        });
      }
      searchRes.classList.remove('hidden');
    });
  }

  // Interactive Pointer Dragging & Resizing
  let drag = null;
  boxEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const rect = stageEl.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const handleEl = e.target.closest?.('.crop-handle');
    const handle = handleEl?.dataset.handle || e.target.dataset.handle || 'move';
    boxEl.setPointerCapture(e.pointerId);
    boxEl.classList.add('dragging');
    drag = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      rectW: rect.width,
      rectH: rect.height,
      orig: { ...box },
    };
  });

  boxEl.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = (e.clientX - drag.startX) / drag.rectW;
    const dy = (e.clientY - drag.startY) / drag.rectH;
    const minW = Math.max(0.04, 24 / drag.rectW);
    const minH = Math.max(0.04, 24 / drag.rectH);
    const o = drag.orig;

    if (drag.handle === 'move') {
      box.x = Math.max(0, Math.min(1 - o.w, o.x + dx));
      box.y = Math.max(0, Math.min(1 - o.h, o.y + dy));
      box.w = o.w;
      box.h = o.h;
    } else if (aspectLocked) {
      // Square in rendered pixel space (= square in natural image pixels since stage matches image aspect)
      const rW = drag.rectW;
      const rH = drag.rectH;
      let anchorX, anchorY, curX, curY;
      if (drag.handle === 'se') {
        anchorX = o.x * rW; anchorY = o.y * rH;
        curX = (o.x + o.w + dx) * rW; curY = (o.y + o.h + dy) * rH;
        const maxSide = Math.min(rW - anchorX, rH - anchorY);
        const side = Math.max(24, Math.min(maxSide, Math.max(curX - anchorX, curY - anchorY)));
        box = { x: anchorX / rW, y: anchorY / rH, w: side / rW, h: side / rH };
      } else if (drag.handle === 'sw') {
        anchorX = (o.x + o.w) * rW; anchorY = o.y * rH;
        curX = (o.x + dx) * rW; curY = (o.y + o.h + dy) * rH;
        const maxSide = Math.min(anchorX, rH - anchorY);
        const side = Math.max(24, Math.min(maxSide, Math.max(anchorX - curX, curY - anchorY)));
        box = { x: (anchorX - side) / rW, y: anchorY / rH, w: side / rW, h: side / rH };
      } else if (drag.handle === 'ne') {
        anchorX = o.x * rW; anchorY = (o.y + o.h) * rH;
        curX = (o.x + o.w + dx) * rW; curY = (o.y + dy) * rH;
        const maxSide = Math.min(rW - anchorX, anchorY);
        const side = Math.max(24, Math.min(maxSide, Math.max(curX - anchorX, anchorY - curY)));
        box = { x: anchorX / rW, y: (anchorY - side) / rH, w: side / rW, h: side / rH };
      } else if (drag.handle === 'nw') {
        anchorX = (o.x + o.w) * rW; anchorY = (o.y + o.h) * rH;
        curX = (o.x + dx) * rW; curY = (o.y + dy) * rH;
        const maxSide = Math.min(anchorX, anchorY);
        const side = Math.max(24, Math.min(maxSide, Math.max(anchorX - curX, anchorY - curY)));
        box = { x: (anchorX - side) / rW, y: (anchorY - side) / rH, w: side / rW, h: side / rH };
      }
    } else {
      let x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h;
      if (drag.handle.includes('w')) x1 = Math.max(0, Math.min(x2 - minW, o.x + dx));
      if (drag.handle.includes('e')) x2 = Math.min(1, Math.max(x1 + minW, o.x + o.w + dx));
      if (drag.handle.includes('n')) y1 = Math.max(0, Math.min(y2 - minH, o.y + dy));
      if (drag.handle.includes('s')) y2 = Math.min(1, Math.max(y1 + minH, o.y + o.h + dy));
      box = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    }
    renderBoxAndPreviews();
  });

  function endDrag() {
    if (!drag) return;
    drag = null;
    boxEl.classList.remove('dragging');
  }
  boxEl.addEventListener('pointerup', endDrag);
  boxEl.addEventListener('pointercancel', endDrag);

  // Save crop
  saveBtn.addEventListener('click', async () => {
    if (!selectedPersonId) {
      errEl.textContent = t('forms.select_person_err');
      errEl.classList.remove('hidden');
      return;
    }
    errEl.classList.add('hidden');
    saveBtn.disabled = true;
    try {
      const payload = {
        crop_x: Number(box.x.toFixed(6)),
        crop_y: Number(box.y.toFixed(6)),
        crop_w: Number(box.w.toFixed(6)),
        crop_h: Number(box.h.toFixed(6)),
      };
      if (setPrimChk.checked) payload.is_primary = true;
      const res = await apiFetch(`/api/persons/${selectedPersonId}/media/${media.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t('crop.failed'));
      close();
      showToast?.(t('crop.saved'));
      if (onSaved) await onSaved(data, selectedPersonId);
    } catch (err) {
      errEl.textContent = err.message || t('crop.failed');
      errEl.classList.remove('hidden');
      saveBtn.disabled = false;
    }
  });

  // Clear crop
  clearBtn.addEventListener('click', async () => {
    if (!selectedPersonId) return;
    clearBtn.disabled = true;
    try {
      const res = await apiFetch(`/api/persons/${selectedPersonId}/media/${media.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clear_crop: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t('crop.failed'));
      close();
      showToast?.(t('crop.cleared'));
      if (onSaved) await onSaved(data, selectedPersonId);
    } catch (err) {
      errEl.textContent = err.message || t('crop.failed');
      errEl.classList.remove('hidden');
      clearBtn.disabled = false;
    }
  });
}
