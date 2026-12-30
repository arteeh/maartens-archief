import path from 'node:path';

function parseYear(dateStr) {
  if (!dateStr) return null;
  const m = String(dateStr).match(/\b(1\d{3}|20\d{2})\b/);
  return m ? Number(m[1]) : null;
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

function hasDeathRecord(p) {
  if (p.death_year !== null && p.death_year !== undefined) return true;
  if (p.death_date && String(p.death_date).trim() !== '') return true;
  if (p.burial_date && String(p.burial_date).trim() !== '') return true;
  return false;
}

export function computePrivacySnapshot(db) {
  const currentYear = new Date().getFullYear();
  const cutoffYear = currentYear - 100;

  const persons = db.prepare(`
    SELECT id, is_living, birth_date, birth_year, death_date, death_year, burial_date, updated_at
    FROM persons
  `).all();
  const families = db.prepare('SELECT id, partner1_id, partner2_id FROM families').all();
  const children = db.prepare('SELECT family_id, child_id FROM family_children').all();

  const livingIds = new Set();
  for (const p of persons) {
    if (p.is_living === 1) livingIds.add(p.id);
  }

  // Group family members to identify anyone directly connected in families/family_children to a living person
  const famMembers = new Map();
  for (const f of families) {
    const members = [];
    if (f.partner1_id != null) members.push(f.partner1_id);
    if (f.partner2_id != null) members.push(f.partner2_id);
    famMembers.set(f.id, members);
  }
  for (const c of children) {
    let members = famMembers.get(c.family_id);
    if (!members) {
      members = [];
      famMembers.set(c.family_id, members);
    }
    members.push(c.child_id);
  }

  const connectedToLiving = new Set();
  for (const members of famMembers.values()) {
    let touchesLiving = false;
    for (const pid of members) {
      if (livingIds.has(pid)) {
        touchesLiving = true;
        break;
      }
    }
    if (touchesLiving) {
      for (const pid of members) connectedToLiving.add(pid);
    }
  }

  const protectedPersonIds = new Set();
  const publicPersonIds = new Set();

  for (const p of persons) {
    const dead = hasDeathRecord(p);
    const by = (p.birth_year !== null && p.birth_year !== undefined)
      ? Number(p.birth_year)
      : parseYear(p.birth_date);

    let isProtected = false;
    if (p.is_living === 1) {
      isProtected = true;
    } else if (!dead && by !== null && by > cutoffYear) {
      isProtected = true;
    } else if (!dead && by === null && connectedToLiving.has(p.id)) {
      isProtected = true;
    }

    if (isProtected) protectedPersonIds.add(p.id);
    else publicPersonIds.add(p.id);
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
  const mediaHasEvProt = new Set();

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
      if (evHasProt.has(e.id)) mediaHasEvProt.add(e.media_id);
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
        !mediaHasEvProt.has(m.id);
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
  const publicContentSig = `${currentYear}:${publicPersonIds.size}:${publicMediaIds.size}:${publicEvidenceIds.size}:${publicRemarkIds.size}:${maxPubPersonUpd}:${maxPubEvUpd}:${maxPubRemUpd}:${pubCropSum.toFixed(4)}`;

  return {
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
      const year = new Date().getFullYear();
      const fullKey = `${year}:${versionKey}`;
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
