import path from 'node:path';

const MONTH_MAP = {
  JAN: 1, JANUARI: 1, JANUARY: 1,
  FEB: 2, FEBRUARI: 2, FEBRUARY: 2,
  MAR: 3, MRT: 3, MAART: 3, MARCH: 3,
  APR: 4, APRIL: 4,
  MAY: 5, MEI: 5,
  JUN: 6, JUNI: 6, JUNE: 6,
  JUL: 7, JULI: 7, JULY: 7,
  AUG: 8, AUGUSTUS: 8, AUGUST: 8,
  SEP: 9, SEPT: 9, SEPTEMBER: 9,
  OCT: 10, OKT: 10, OKTOBER: 10, OCTOBER: 10,
  NOV: 11, NOVEMBER: 11,
  DEC: 12, DECEMBER: 12,
};

function parseMaxYear(dateStr) {
  if (!dateStr) return null;
  const matches = String(dateStr).match(/\b(1\d{3}|20\d{2})\b/g);
  if (!matches || !matches.length) return null;
  return Math.max(...matches.map(Number));
}

function validMonthDay(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return false;
  if (day !== null && (!Number.isInteger(day) || day < 1 || day > 31)) return false;
  return true;
}

/**
 * Parse a birth date string + optional birth_year column into conservative parts
 * for exact 100-year calendar cutoff evaluation.
 * Approximate/range dates (ABT/CA/EST/AFT/BEF/BET/YYYY-YYYY) set exact=false and use the latest year.
 */
export function parseBirthDateParts(birthDateStr, birthYearCol) {
  const raw = String(birthDateStr ?? '').trim();
  const colYear = (birthYearCol !== null && birthYearCol !== undefined && birthYearCol !== '' && Number.isFinite(Number(birthYearCol)))
    ? Number(birthYearCol)
    : null;

  if (raw) {
    const upper = raw.toUpperCase();
    const isApproxOrRange = /\b(ABT|ABOUT|CA|CIRCA|CAL|EST|BEF|BEFORE|AFT|AFTER|BET|BETWEEN|FROM|TO)\b/.test(upper)
      || /\b(1\d{3}|20\d{2})\s*[-–/]\s*(1\d{3}|20\d{2})\b/.test(upper);

    if (!isApproxOrRange) {
      // ISO YYYY-MM-DD
      let m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (m) {
        const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
        if (validMonthDay(y, mo, d)) return { year: y, month: mo, day: d, exact: true };
      }
      // ISO YYYY-MM
      m = raw.match(/^(\d{4})-(\d{1,2})$/);
      if (m) {
        const y = Number(m[1]), mo = Number(m[2]);
        if (validMonthDay(y, mo, null)) return { year: y, month: mo, day: null, exact: true };
      }
      // Numeric DD-MM-YYYY or DD/MM/YYYY
      m = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
      if (m) {
        const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
        if (validMonthDay(y, mo, d)) return { year: y, month: mo, day: d, exact: true };
      }
      // GEDCOM / Dutch: DD MON YYYY
      m = upper.match(/^(\d{1,2})\s+([A-Z]+)\.?\s+(\d{4})$/);
      if (m && MONTH_MAP[m[2]]) {
        const d = Number(m[1]), mo = MONTH_MAP[m[2]], y = Number(m[3]);
        if (validMonthDay(y, mo, d)) return { year: y, month: mo, day: d, exact: true };
      }
      // GEDCOM / Dutch: MON YYYY
      m = upper.match(/^([A-Z]+)\.?\s+(\d{4})$/);
      if (m && MONTH_MAP[m[1]]) {
        const mo = MONTH_MAP[m[1]], y = Number(m[2]);
        if (validMonthDay(y, mo, null)) return { year: y, month: mo, day: null, exact: true };
      }
    }

    const latest = parseMaxYear(raw);
    if (latest !== null) {
      const y = colYear !== null ? Math.max(latest, colYear) : latest;
      return { year: y, month: null, day: null, exact: false };
    }
  }

  if (colYear !== null) {
    return { year: colYear, month: null, day: null, exact: false };
  }
  return { year: null, month: null, day: null, exact: false };
}

export function getLocalTodayParts(nowDate = new Date()) {
  const year = nowDate.getFullYear();
  const month = nowDate.getMonth() + 1;
  const day = nowDate.getDate();
  const key = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, key };
}

/**
 * Exact 100-year AVG cutoff:
 * - Full exact date known: protected unless age >= 100 today.
 * - Month + year known: protected unless entire birth month is >= 100 years ago.
 * - Year-only or approximate/range: require birth_year <= currentYear - 101
 *   (so someone born in currentYear - 100 with unknown birthday stays protected).
 */
export function isProtectedByAge(birthParts, today) {
  if (!birthParts || birthParts.year === null) return false;
  const y = birthParts.year;
  if (birthParts.exact && birthParts.month !== null && birthParts.day !== null) {
    if (y > today.year - 100) return true;
    if (y < today.year - 100) return false;
    if (birthParts.month > today.month) return true;
    if (birthParts.month < today.month) return false;
    return birthParts.day > today.day;
  }
  if (birthParts.exact && birthParts.month !== null) {
    if (y > today.year - 100) return true;
    if (y < today.year - 100) return false;
    return birthParts.month >= today.month;
  }
  return y > today.year - 101;
}

export function normalizeRelMediaPath(raw) {
  if (typeof raw !== 'string') return null;
  if (!raw || raw.includes('\0') || raw.includes('\\')) return null;
  const stripped = raw.replace(/^\/+/, '');
  if (!stripped) return null;
  const norm = path.posix.normalize(stripped);
  if (!norm || norm === '.' || norm === '..' || norm.startsWith('../') || norm.startsWith('/')) {
    return null;
  }
  return norm;
}

export function isGeniUrl(raw) {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase();
    return host === 'geni.com' || host.endsWith('.geni.com');
  } catch {
    return /\bgeni\.com\b/i.test(trimmed);
  }
}

export function sanitizePublicUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return isGeniUrl(raw) ? '' : raw;
}

export function sanitizePublicRepository(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^(?:https?:\/\/)?(?:[\w-]+\.)*geni\.com(?:\/.*)?$/i.test(trimmed)) {
    return 'Geni';
  }
  return stripGeniFromPublicText(trimmed);
}

export function stripGeniFromPublicText(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/https?:\/\/[^\s"'<>)]*geni\.com[^\s"'<>)]*/gi, '')
    .replace(/\(\s*geni:\s*\d+\s*\)/gi, '')
    .replace(/\bgeni:\s*\d+\b/gi, '')
    .replace(/\b(?:www\.|media\.)?geni\.com\b/gi, 'Geni')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function hasDeathRecord(p) {
  if (p.death_year !== null && p.death_year !== undefined) return true;
  if (p.death_date && String(p.death_date).trim() !== '') return true;
  if (p.burial_date && String(p.burial_date).trim() !== '') return true;
  return false;
}

export function computePrivacySnapshot(db, nowDate = new Date()) {
  const today = getLocalTodayParts(nowDate);
  const currentYear = today.year;
  const cutoffYear = currentYear - 100;
  const historicalUndatedCutoff = currentYear - 110;

  const persons = db.prepare(`
    SELECT id, is_living, birth_date, birth_year, death_date, death_year, burial_date, updated_at
    FROM persons
  `).all();
  const families = db.prepare('SELECT id, partner1_id, partner2_id, marriage_date, marriage_year FROM families').all();
  const children = db.prepare('SELECT family_id, child_id FROM family_children').all();
  const events = db.prepare('SELECT person_id, event_date, event_year FROM events WHERE person_id IS NOT NULL').all();

  const personIds = new Set(persons.map(p => p.id));
  const directlyProtected = new Set();
  const directlyHistorical = new Set();
  const undatedIds = new Set();

  // Conservative upper bound on each person's birth year from their own dates
  const ownBirthUpper = new Map();
  // Explicit birth year (for contradiction checks against modern relatives)
  const ownBirthYear = new Map();
  // Latest own marriage/event year (to catch undated people with modern life events)
  const ownMaxLifeEventYear = new Map();

  for (const p of persons) {
    const dead = hasDeathRecord(p);
    const birthParts = parseBirthDateParts(p.birth_date, p.birth_year);
    const dy = (p.death_year !== null && p.death_year !== undefined)
      ? Number(p.death_year)
      : (parseMaxYear(p.death_date) ?? parseMaxYear(p.burial_date));

    if (birthParts.year !== null) {
      ownBirthUpper.set(p.id, birthParts.year);
      ownBirthYear.set(p.id, birthParts.year);
    } else if (dy !== null) {
      ownBirthUpper.set(p.id, dy);
    }

    if (p.is_living === 1) {
      directlyProtected.add(p.id);
    } else if (!dead && birthParts.year !== null && isProtectedByAge(birthParts, today)) {
      directlyProtected.add(p.id);
    } else if (dead || birthParts.year !== null) {
      directlyHistorical.add(p.id);
    } else {
      undatedIds.add(p.id);
    }
  }

  // Incorporate marriage years & personal event years as conservative birth upper bounds
  const famChildren = new Map();
  for (const c of children) {
    if (!personIds.has(c.child_id)) continue;
    let arr = famChildren.get(c.family_id);
    if (!arr) { arr = []; famChildren.set(c.family_id, arr); }
    arr.push(c.child_id);
  }

  for (const f of families) {
    const my = (f.marriage_year !== null && f.marriage_year !== undefined)
      ? Number(f.marriage_year)
      : parseMaxYear(f.marriage_date);
    if (my !== null) {
      for (const par of [f.partner1_id, f.partner2_id]) {
        if (par != null && personIds.has(par)) {
          const est = my - 15;
          const prev = ownBirthUpper.get(par);
          if (prev === undefined || est < prev) ownBirthUpper.set(par, est);
          const prevMax = ownMaxLifeEventYear.get(par);
          if (prevMax === undefined || est > prevMax) ownMaxLifeEventYear.set(par, est);
        }
      }
    }
  }

  for (const ev of events) {
    if (!personIds.has(ev.person_id)) continue;
    const ey = (ev.event_year !== null && ev.event_year !== undefined)
      ? Number(ev.event_year)
      : parseMaxYear(ev.event_date);
    if (ey !== null) {
      const prev = ownBirthUpper.get(ev.person_id);
      if (prev === undefined || ey < prev) ownBirthUpper.set(ev.person_id, ey);
      const prevMax = ownMaxLifeEventYear.get(ev.person_id);
      if (prevMax === undefined || ey > prevMax) ownMaxLifeEventYear.set(ev.person_id, ey);
    }
  }

  // Build family graph for M8 fail-closed undated historical inference:
  // Directed edge u -> v with conservative delta means: birth_year(v) <= birth_year(u) + delta
  const revAdj = new Map();
  const undir = new Map();
  const directRels = new Map(); // pid -> Array<{ nbr, relOfNbrToPid }>
  for (const pid of personIds) {
    revAdj.set(pid, []);
    undir.set(pid, new Set());
    directRels.set(pid, []);
  }

  const addRelEdge = (u, v, delta, relOfUToV) => {
    revAdj.get(v).push({ from: u, delta });
    undir.get(u).add(v);
    undir.get(v).add(u);
    directRels.get(v).push({ nbr: u, rel: relOfUToV });
  };

  for (const f of families) {
    const p1 = (f.partner1_id != null && personIds.has(f.partner1_id)) ? f.partner1_id : null;
    const p2 = (f.partner2_id != null && personIds.has(f.partner2_id)) ? f.partner2_id : null;
    const kids = famChildren.get(f.id) || [];

    if (p1 !== null && p2 !== null) {
      addRelEdge(p1, p2, 25, 'partner');
      addRelEdge(p2, p1, 25, 'partner');
    }
    for (const k of kids) {
      if (p1 !== null) {
        addRelEdge(k, p1, -15, 'child');  // parent is at least 15y older than child
        addRelEdge(p1, k, 55, 'parent');  // child is at most 55y younger than parent
      }
      if (p2 !== null) {
        addRelEdge(k, p2, -15, 'child');
        addRelEdge(p2, k, 55, 'parent');
      }
    }
    for (let i = 0; i < kids.length; i++) {
      for (let j = i + 1; j < kids.length; j++) {
        addRelEdge(kids[i], kids[j], 25, 'sibling');
        addRelEdge(kids[j], kids[i], 25, 'sibling');
      }
    }
  }

  // BFS up to 2 hops from directlyProtected persons (catches undated parents, children, partners,
  // siblings, AND undated siblings of undated parents of living persons!)
  const nearProtected = new Set(directlyProtected);
  {
    const queue = [];
    for (const pid of directlyProtected) queue.push({ id: pid, dist: 0 });
    let qi = 0;
    while (qi < queue.length) {
      const { id, dist } = queue[qi++];
      if (dist >= 2) continue;
      for (const nbr of undir.get(id) || []) {
        if (!nearProtected.has(nbr)) {
          nearProtected.add(nbr);
          queue.push({ id: nbr, dist: dist + 1 });
        }
      }
    }
  }

  const protectedPersonIds = new Set(directlyProtected);
  const publicPersonIds = new Set(directlyHistorical);

  // Evaluate undated persons fail-closed: remain protected unless graph proves safe historical era
  for (const pid of undatedIds) {
    // 1. Any undated person within 2 hops of a living or <100 person stays protected
    if (nearProtected.has(pid)) {
      protectedPersonIds.add(pid);
      continue;
    }

    // 2. Check for contradicting modern own life events or immediate dated relatives
    const ownMaxEst = ownMaxLifeEventYear.get(pid);
    if (ownMaxEst !== undefined && ownMaxEst > historicalUndatedCutoff) {
      protectedPersonIds.add(pid);
      continue;
    }
    let contradicted = false;
    for (const { nbr, rel } of directRels.get(pid) || []) {
      const nbrBirth = ownBirthYear.get(nbr);
      if (nbrBirth === undefined) continue;
      if (rel === 'child' && (nbrBirth - 15) > historicalUndatedCutoff) {
        contradicted = true;
        break;
      }
      if ((rel === 'partner' || rel === 'sibling') && nbrBirth > historicalUndatedCutoff) {
        contradicted = true;
        break;
      }
      if (rel === 'parent' && (nbrBirth + 55) > historicalUndatedCutoff) {
        contradicted = true;
        break;
      }
    }
    if (contradicted) {
      protectedPersonIds.add(pid);
      continue;
    }

    // 3. Conservative reverse Bellman-Ford / BFS up to 6 hops to dated historical anchors
    const dist = new Map([[pid, 0]]);
    let frontier = new Set([pid]);
    for (let hop = 0; hop < 6 && frontier.size > 0; hop++) {
      const nextFrontier = new Set();
      for (const v of frontier) {
        const dv = dist.get(v);
        for (const edge of revAdj.get(v) || []) {
          if (directlyProtected.has(edge.from)) continue;
          const nd = dv + edge.delta;
          const prev = dist.get(edge.from);
          if (prev === undefined || nd < prev) {
            dist.set(edge.from, nd);
            nextFrontier.add(edge.from);
          }
        }
      }
      frontier = nextFrontier;
    }

    let bestEst = null;
    for (const [anchorId, deltaSum] of dist.entries()) {
      if (directlyProtected.has(anchorId)) continue;
      const anchorUpper = ownBirthUpper.get(anchorId);
      if (anchorUpper === undefined) continue;
      const cand = anchorUpper + deltaSum;
      if (bestEst === null || cand < bestEst) {
        bestEst = cand;
      }
    }

    if (bestEst !== null && bestEst <= historicalUndatedCutoff) {
      publicPersonIds.add(pid);
    } else {
      protectedPersonIds.add(pid);
    }
  }

  // Evidence visibility
  const evidenceRows = db.prepare('SELECT id, evidence_type, media_id, is_public, updated_at FROM evidence').all();
  const peRows = db.prepare('SELECT person_id, evidence_id FROM person_evidence').all();
  const evHasPub = new Set();
  const evHasProt = new Set();
  for (const pe of peRows) {
    if (protectedPersonIds.has(pe.person_id)) evHasProt.add(pe.evidence_id);
    else if (publicPersonIds.has(pe.person_id)) evHasPub.add(pe.evidence_id);
  }

  const publicEvidenceIds = new Set();
  const mediaHasEvPub = new Set();
  const mediaHasWithheldEv = new Set();

  for (const e of evidenceRows) {
    let isPub = false;
    if (e.is_public === 0) {
      isPub = false;
    } else if (e.is_public === 1) {
      isPub = true;
    } else {
      isPub = e.evidence_type !== 'oral' && evHasPub.has(e.id) && !evHasProt.has(e.id);
    }
    if (isPub) publicEvidenceIds.add(e.id);

    if (e.media_id != null) {
      if (isPub) mediaHasEvPub.add(e.media_id);
      // M9: ANY withheld or oral evidence row linked to a media item withholds auto media
      if (!isPub || e.evidence_type === 'oral' || evHasProt.has(e.id)) {
        mediaHasWithheldEv.add(e.media_id);
      }
    }
  }

  // Media visibility
  const mediaRows = db.prepare('SELECT id, file_path, thumb_path, media_type, is_public FROM media').all();
  const pmRows = db.prepare('SELECT person_id, media_id, crop_x, crop_y, crop_w, crop_h FROM person_media').all();
  const mediaHasPmPub = new Set();
  const mediaHasPmProt = new Set();
  for (const pm of pmRows) {
    if (protectedPersonIds.has(pm.person_id)) mediaHasPmProt.add(pm.media_id);
    else if (publicPersonIds.has(pm.person_id)) mediaHasPmPub.add(pm.media_id);
  }

  const publicMediaIds = new Set();
  const publicFilePathSet = new Set();
  const publicThumbPathSet = new Set();

  for (const m of mediaRows) {
    let isPub = false;
    if (m.is_public === 0) {
      isPub = false;
    } else if (m.is_public === 1) {
      isPub = true;
    } else {
      isPub = (mediaHasPmPub.has(m.id) || mediaHasEvPub.has(m.id)) &&
        !mediaHasPmProt.has(m.id) &&
        !mediaHasWithheldEv.has(m.id);
    }
    if (isPub) {
      publicMediaIds.add(m.id);
      const normFile = normalizeRelMediaPath(m.file_path);
      if (normFile) {
        publicFilePathSet.add(normFile);
        publicThumbPathSet.add(normFile);
      }
      if (m.thumb_path) {
        const normThumb = normalizeRelMediaPath(m.thumb_path);
        if (normThumb) publicThumbPathSet.add(normThumb);
      }
    }
  }

  // Remarks visibility
  const remarkRows = db.prepare('SELECT id, person_id, is_public, updated_at FROM person_remarks').all();
  const publicRemarkIds = new Set();
  for (const r of remarkRows) {
    if (r.is_public === 1 && publicPersonIds.has(r.person_id)) {
      publicRemarkIds.add(r.id);
    }
  }

  let maxPubPersonUpd = '';
  for (const p of persons) {
    if (publicPersonIds.has(p.id) && p.updated_at && p.updated_at > maxPubPersonUpd) {
      maxPubPersonUpd = p.updated_at;
    }
  }
  let maxPubEvUpd = '';
  for (const e of evidenceRows) {
    if (publicEvidenceIds.has(e.id) && e.updated_at && e.updated_at > maxPubEvUpd) {
      maxPubEvUpd = e.updated_at;
    }
  }
  let maxPubRemUpd = '';
  for (const r of remarkRows) {
    if (publicRemarkIds.has(r.id) && r.updated_at && r.updated_at > maxPubRemUpd) {
      maxPubRemUpd = r.updated_at;
    }
  }
  let pubCropSum = 0;
  for (const pm of pmRows) {
    if (publicPersonIds.has(pm.person_id) && publicMediaIds.has(pm.media_id) && pm.crop_x != null) {
      pubCropSum += Number(pm.crop_x) * 1000 + Number(pm.crop_y) * 100 + Number(pm.crop_w) * 10 + Number(pm.crop_h);
    }
  }
  const publicContentSig = `${today.key}:${publicPersonIds.size}:${publicMediaIds.size}:${publicEvidenceIds.size}:${publicRemarkIds.size}:${maxPubPersonUpd}:${maxPubEvUpd}:${maxPubRemUpd}:${pubCropSum.toFixed(4)}`;

  return {
    todayKey: today.key,
    currentYear,
    cutoffYear,
    publicContentSig,
    protectedPersonIds,
    publicPersonIds,
    publicEvidenceIds,
    publicMediaIds,
    publicFilePathSet,
    publicThumbPathSet,
    publicRemarkIds,
    summary: {
      persons_total: persons.length,
      persons_public: publicPersonIds.size,
      persons_hidden: protectedPersonIds.size,
      media_total: mediaRows.length,
      media_public: publicMediaIds.size,
      media_hidden: mediaRows.length - publicMediaIds.size,
      evidence_total: evidenceRows.length,
      evidence_public: publicEvidenceIds.size,
      evidence_hidden: evidenceRows.length - publicEvidenceIds.size,
      remarks_total: remarkRows.length,
      remarks_public: publicRemarkIds.size,
      remarks_hidden: remarkRows.length - publicRemarkIds.size,
    },
  };
}

export function redactFamilyForPublic(fam, childList, snap) {
  const p1Id = fam.partner1_id ?? null;
  const p2Id = fam.partner2_id ?? null;
  const p1Prot = p1Id !== null && snap.protectedPersonIds.has(p1Id);
  const p2Prot = p2Id !== null && snap.protectedPersonIds.has(p2Id);

  // If both partners exist and both are protected -> omit family completely
  if (p1Id !== null && p2Id !== null && p1Prot && p2Prot) return null;

  const pubP1 = p1Prot ? null : p1Id;
  const pubP2 = p2Prot ? null : p2Id;
  const pubChildren = (childList || []).filter(c => {
    const cid = c.child_id ?? c.id;
    return cid != null && snap.publicPersonIds.has(cid);
  });

  const pubPartnerCount = (pubP1 !== null ? 1 : 0) + (pubP2 !== null ? 1 : 0);
  // Omit if no public children remain and fewer than 2 public partners, or if 0 public partners and < 2 siblings
  if (pubChildren.length === 0 && pubPartnerCount < 2) return null;
  if (pubPartnerCount === 0 && pubChildren.length < 2) return null;

  const touchesProtected = p1Prot || p2Prot;
  return {
    ...fam,
    partner1_id: pubP1,
    partner2_id: pubP2,
    relation_type: touchesProtected ? 'unknown' : fam.relation_type,
    marriage_date: touchesProtected ? '' : (fam.marriage_date || ''),
    marriage_year: touchesProtected ? null : (fam.marriage_year ?? null),
    marriage_place: touchesProtected ? '' : (fam.marriage_place || ''),
    divorce_date: touchesProtected ? '' : (fam.divorce_date || ''),
    divorce_year: touchesProtected ? null : (fam.divorce_year ?? null),
    notes: '',
    _redacted_partner: touchesProtected,
    children: pubChildren,
  };
}

export function createPrivacyCache(db) {
  let cachedKey = null;
  let cachedSnap = null;

  return {
    get(versionKey) {
      const todayKey = getLocalTodayParts().key;
      const fullKey = `${todayKey}:${versionKey}`;
      if (cachedSnap && cachedKey === fullKey) return cachedSnap;
      cachedSnap = computePrivacySnapshot(db);
      cachedKey = fullKey;
      return cachedSnap;
    },
    invalidate() {
      cachedKey = null;
      cachedSnap = null;
    },
  };
}
