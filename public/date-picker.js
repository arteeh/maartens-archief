import {
  t,
  GEDCOM_MONTHS,
  parseGedcomDate,
  parseSimpleDatePart,
  serializeSimplePartToGedcom,
  formatDate,
} from './i18n.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function partToInputDisplay(part) {
  if (!part) return '';
  if (part.kind === 'year') return String(part.year);
  if (part.kind === 'month') return `${GEDCOM_MONTHS[part.month - 1]} ${part.year}`;
  if (part.kind === 'exact') {
    const dd = String(part.day).padStart(2, '0');
    const mm = String(part.month).padStart(2, '0');
    return `${dd}-${mm}-${part.year}`;
  }
  return '';
}

function normalizeApproxToken(str) {
  const s = String(str || '').trim();
  if (!s) return '';
  const p = parseSimpleDatePart(s);
  if (p && p.kind !== 'day_month') return serializeSimplePartToGedcom(p);
  return s.toUpperCase();
}

/**
 * Render HTML placeholder for a Genealogy Date Picker inside a form template.
 * Call hydrateDatePickers(container) right after setting innerHTML.
 */
export function datePickerHtml(name, value = '', id = '') {
  const safeId = id || `gdp-${name}-${Math.random().toString(36).slice(2, 7)}`;
  return `<div class="gdp" data-gdp-name="${esc(name)}" data-gdp-value="${esc(value || '')}" id="${esc(safeId)}"></div>`;
}

/**
 * Hydrate all .gdp containers inside `root` into interactive Genealogy Date Pickers.
 */
export function hydrateDatePickers(root) {
  root.querySelectorAll('.gdp').forEach(el => mountDatePicker(el));
}

export function mountDatePicker(container) {
  const name = container.dataset.gdpName;
  const initialVal = container.dataset.gdpValue || '';
  const parsed = parseGedcomDate(initialVal);

  let mode = 'exact';
  let exactIso = '';
  let monthVal = '';
  let yearVal = '';
  let qualifier = 'ABT';
  let approx1 = '';
  let approx2 = '';
  let rawVal = '';
  let hasRawMode = false;

  if (parsed.mode === 'exact') {
    mode = 'exact';
    exactIso = parsed.iso;
  } else if (parsed.mode === 'month') {
    mode = 'month';
    monthVal = String(parsed.month);
    yearVal = String(parsed.year);
  } else if (parsed.mode === 'year') {
    mode = 'year';
    yearVal = String(parsed.year);
  } else if (parsed.mode === 'approx') {
    mode = 'approx';
    qualifier = parsed.qualifier || 'ABT';
    approx1 = partToInputDisplay(parsed.part1);
    approx2 = partToInputDisplay(parsed.part2);
  } else if (parsed.mode === 'raw' && parsed.raw) {
    mode = 'raw';
    rawVal = parsed.raw;
    hasRawMode = true;
  }

  function computeGedcom() {
    if (mode === 'exact') {
      if (!exactIso) return '';
      const p = parseSimpleDatePart(exactIso);
      return p ? serializeSimplePartToGedcom(p) : '';
    }
    if (mode === 'month') {
      const m = Number(monthVal);
      const y = Number(yearVal);
      if (m >= 1 && m <= 12 && y >= 100 && y <= 2999) {
        return `${GEDCOM_MONTHS[m - 1]} ${y}`;
      }
      if (y >= 100 && y <= 2999) return String(y);
      return '';
    }
    if (mode === 'year') {
      const y = Number(yearVal);
      return (y >= 100 && y <= 2999) ? String(y) : '';
    }
    if (mode === 'approx') {
      const a1 = normalizeApproxToken(approx1);
      if (qualifier === 'BET') {
        const a2 = normalizeApproxToken(approx2);
        if (a1 && a2) return `BET ${a1} AND ${a2}`;
        if (a1) return `ABT ${a1}`;
        return '';
      }
      return a1 ? `${qualifier} ${a1}` : '';
    }
    if (mode === 'raw') {
      return rawVal.trim();
    }
    return '';
  }

  const hidden = document.createElement('input');
  hidden.type = 'hidden';
  hidden.name = name;
  hidden.value = initialVal;

  function syncHiddenAndPreview() {
    const val = computeGedcom();
    hidden.value = val;
    container.dataset.gdpValue = val;
    const prev = container.querySelector('.gdp-preview');
    const clearBtn = container.querySelector('.gdp-clear');
    if (prev) {
      if (val) {
        const nice = formatDate(val);
        prev.textContent = nice || val;
        prev.classList.remove('empty');
        prev.title = val;
      } else {
        prev.textContent = t('date.preview_empty');
        prev.classList.add('empty');
        prev.title = '';
      }
    }
    if (clearBtn) {
      clearBtn.classList.toggle('invisible', !val && !exactIso && !yearVal && !approx1 && !approx2 && !rawVal);
    }
    container.dispatchEvent(new CustomEvent('gdp-change', { detail: { value: val }, bubbles: true }));
  }

  function render() {
    const months = t('date.months');
    const monthOpts = (Array.isArray(months) ? months : GEDCOM_MONTHS).map((mName, idx) =>
      `<option value="${idx + 1}" ${String(idx + 1) === String(monthVal) ? 'selected' : ''}>${esc(mName)}</option>`
    ).join('');

    let inputsHtml = '';
    if (mode === 'exact') {
      inputsHtml = `<input type="date" class="gdp-input gdp-date" value="${esc(exactIso)}" max="2100-12-31">`;
    } else if (mode === 'month') {
      inputsHtml = `
        <div class="gdp-inline-pair">
          <select class="gdp-input gdp-month">
            <option value="">${esc(t('date.month_placeholder'))}</option>
            ${monthOpts}
          </select>
          <input type="number" class="gdp-input gdp-year" min="1000" max="2100" step="1" value="${esc(yearVal)}" placeholder="${esc(t('date.year_placeholder'))}">
        </div>`;
    } else if (mode === 'year') {
      inputsHtml = `<input type="number" class="gdp-input gdp-year" min="1000" max="2100" step="1" value="${esc(yearVal)}" placeholder="${esc(t('date.year_placeholder'))}">`;
    } else if (mode === 'approx') {
      inputsHtml = `
        <div class="gdp-approx-row">
          <select class="gdp-input gdp-qual">
            <option value="ABT" ${qualifier === 'ABT' ? 'selected' : ''}>${esc(t('date.qual_abt'))}</option>
            <option value="BEF" ${qualifier === 'BEF' ? 'selected' : ''}>${esc(t('date.qual_bef'))}</option>
            <option value="AFT" ${qualifier === 'AFT' ? 'selected' : ''}>${esc(t('date.qual_aft'))}</option>
            <option value="BET" ${qualifier === 'BET' ? 'selected' : ''}>${esc(t('date.qual_bet'))}</option>
          </select>
          <input type="text" class="gdp-input gdp-a1" value="${esc(approx1)}" placeholder="${esc(qualifier === 'BET' ? t('date.year_from_placeholder') : t('date.year_placeholder'))}">
          ${qualifier === 'BET' ? `
            <span class="gdp-and">${esc(t('date.and'))}</span>
            <input type="text" class="gdp-input gdp-a2" value="${esc(approx2)}" placeholder="${esc(t('date.year_to_placeholder'))}">
          ` : ''}
        </div>`;
    } else {
      inputsHtml = `<input type="text" class="gdp-input gdp-raw" value="${esc(rawVal)}">`;
    }

    container.innerHTML = `
      <div class="gdp-top">
        <select class="gdp-mode" aria-label="Date precision">
          <option value="exact" ${mode === 'exact' ? 'selected' : ''}>${esc(t('date.mode_exact'))}</option>
          <option value="month" ${mode === 'month' ? 'selected' : ''}>${esc(t('date.mode_month'))}</option>
          <option value="year" ${mode === 'year' ? 'selected' : ''}>${esc(t('date.mode_year'))}</option>
          <option value="approx" ${mode === 'approx' ? 'selected' : ''}>${esc(t('date.mode_approx'))}</option>
          ${hasRawMode ? `<option value="raw" ${mode === 'raw' ? 'selected' : ''}>${esc(t('date.mode_raw'))}</option>` : ''}
        </select>
        <span class="gdp-preview"></span>
        <button type="button" class="gdp-clear" title="${esc(t('date.clear_title'))}" aria-label="${esc(t('date.clear_title'))}">✕</button>
      </div>
      <div class="gdp-body">${inputsHtml}</div>
    `;
    container.appendChild(hidden);

    container.querySelector('.gdp-mode').addEventListener('change', (e) => {
      const prevMode = mode;
      mode = e.target.value;
      // Preserve year when switching modes smoothly
      if (prevMode === 'exact' && exactIso) {
        const parts = exactIso.split('-');
        if (!yearVal && parts[0]) yearVal = String(Number(parts[0]));
        if (!monthVal && parts[1]) monthVal = String(Number(parts[1]));
        if (!approx1 && parts[0]) approx1 = String(Number(parts[0]));
      } else if ((prevMode === 'year' || prevMode === 'month') && yearVal && !approx1) {
        approx1 = yearVal;
      } else if (prevMode === 'approx' && approx1 && !yearVal) {
        const m = approx1.match(/\b(\d{4})\b/);
        if (m) yearVal = m[1];
      }
      render();
    });

    container.querySelector('.gdp-clear').addEventListener('click', () => {
      exactIso = '';
      monthVal = '';
      yearVal = '';
      approx1 = '';
      approx2 = '';
      rawVal = '';
      hasRawMode = false;
      if (mode === 'raw') mode = 'exact';
      render();
    });

    const dateIn = container.querySelector('.gdp-date');
    if (dateIn) dateIn.addEventListener('input', () => { exactIso = dateIn.value; syncHiddenAndPreview(); });

    const monthIn = container.querySelector('.gdp-month');
    if (monthIn) monthIn.addEventListener('change', () => { monthVal = monthIn.value; syncHiddenAndPreview(); });

    const yearIn = container.querySelector('.gdp-year');
    if (yearIn) yearIn.addEventListener('input', () => { yearVal = yearIn.value; syncHiddenAndPreview(); });

    const qualIn = container.querySelector('.gdp-qual');
    if (qualIn) qualIn.addEventListener('change', () => { qualifier = qualIn.value; render(); });

    const a1In = container.querySelector('.gdp-a1');
    if (a1In) a1In.addEventListener('input', () => { approx1 = a1In.value; syncHiddenAndPreview(); });

    const a2In = container.querySelector('.gdp-a2');
    if (a2In) a2In.addEventListener('input', () => { approx2 = a2In.value; syncHiddenAndPreview(); });

    const rawIn = container.querySelector('.gdp-raw');
    if (rawIn) rawIn.addEventListener('input', () => { rawVal = rawIn.value; syncHiddenAndPreview(); });

    syncHiddenAndPreview();
  }

  // Expose programmatic setter (used for EXIF auto-prefill on photo upload!)
  container._setDateValue = (newVal) => {
    container.dataset.gdpValue = newVal || '';
    mountDatePicker(container);
  };
  container._getDateValue = () => hidden.value;

  render();
}

export function setDatePickerValue(container, gedcomStr) {
  if (container && typeof container._setDateValue === 'function') {
    container._setDateValue(gedcomStr);
  }
}

export function getDatePickerValue(container) {
  if (container && typeof container._getDateValue === 'function') {
    return container._getDateValue();
  }
  const hidden = container?.querySelector('input[type="hidden"]');
  return hidden ? hidden.value : '';
}

// ---------- Zero-Dependency Browser EXIF DateTimeOriginal Extractor ----------

function parseTiffExifDate(view, tiffStart) {
  if (tiffStart + 8 > view.byteLength) return null;
  const bom = view.getUint16(tiffStart, false);
  const le = bom === 0x4949;
  if (!le && bom !== 0x4d4d) return null;
  if (view.getUint16(tiffStart + 2, le) !== 42) return null;
  const ifd0Offset = view.getUint32(tiffStart + 4, le);

  function readAscii(offset, count) {
    const start = tiffStart + offset;
    if (start < 0 || start + count > view.byteLength) return '';
    let s = '';
    for (let i = 0; i < count; i++) {
      const ch = view.getUint8(start + i);
      if (ch === 0) break;
      s += String.fromCharCode(ch);
    }
    return s.trim();
  }

  function scanIfd(relOffset) {
    const pos = tiffStart + relOffset;
    if (pos + 2 > view.byteLength) return {};
    const count = view.getUint16(pos, le);
    const out = {};
    for (let i = 0; i < count; i++) {
      const entry = pos + 2 + i * 12;
      if (entry + 12 > view.byteLength) break;
      const tag = view.getUint16(entry, le);
      const type = view.getUint16(entry + 2, le);
      const num = view.getUint32(entry + 4, le);
      const valOffset = view.getUint32(entry + 8, le);
      if (tag === 0x8769) {
        out.exifIfd = valOffset;
      } else if ((tag === 0x9003 || tag === 0x9004 || tag === 0x0132) && type === 2 && num >= 10) {
        out[tag] = readAscii(valOffset, Math.min(num, 32));
      }
    }
    return out;
  }

  const ifd0 = scanIfd(ifd0Offset);
  let exif = {};
  if (ifd0.exifIfd) exif = scanIfd(ifd0.exifIfd);

  const raw = exif[0x9003] || exif[0x9004] || ifd0[0x0132] || '';
  const m = raw.match(/^(\d{4}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if (y < 1800 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return {
    iso: `${m[1]}-${m[2]}-${m[3]}`,
    gedcom: `${d} ${GEDCOM_MONTHS[mo - 1]} ${y}`,
  };
}

/**
 * Inspect a local File (JPEG or PNG) in-memory and extract EXIF DateTimeOriginal if present.
 * Returns { iso, gedcom } or null. Never throws.
 */
export async function extractExifDate(file) {
  try {
    if (!file || !file.size) return null;
    const slice = file.slice(0, Math.min(file.size, 262144));
    const buf = await slice.arrayBuffer();
    const view = new DataView(buf);
    if (view.byteLength < 12) return null;

    // JPEG: starts with 0xFFD8
    if (view.getUint16(0, false) === 0xffd8) {
      let off = 2;
      while (off + 4 <= view.byteLength) {
        if (view.getUint8(off) !== 0xff) break;
        const marker = view.getUint8(off + 1);
        if (marker === 0xda || marker === 0xd9) break; // SOS / EOI
        const len = view.getUint16(off + 2, false);
        if (len < 2) break;
        if (marker === 0xe1 && off + 10 <= view.byteLength) {
          // Check "Exif\0\0"
          if (view.getUint32(off + 4, false) === 0x45786966 && view.getUint16(off + 8, false) === 0x0000) {
            return parseTiffExifDate(view, off + 10);
          }
        }
        off += 2 + len;
      }
      return null;
    }

    // PNG: starts with 89 50 4E 47 0D 0A 1A 0A, look for eXIf chunk
    if (view.getUint32(0, false) === 0x89504e47 && view.getUint32(4, false) === 0x0d0a1a0a) {
      let off = 8;
      while (off + 12 <= view.byteLength) {
        const len = view.getUint32(off, false);
        const type = view.getUint32(off + 4, false);
        if (type === 0x65584966) { // 'eXIf'
          return parseTiffExifDate(view, off + 8);
        }
        if (type === 0x49454e44) break; // 'IEND'
        off += 12 + len;
      }
    }
    return null;
  } catch {
    return null;
  }
}
