// High-performance family tree layout engines:
//  - hourglass   (Geni-style: ancestors up + focus & siblings & spouses + descendants down)
//  - compass     (4-direction: paternal ← West | maternal → East | siblings ↑ North | descendants ↓ South)
//  - horizontal  (90° rotated widescreen: descendants ← Left | focus+spouses Col 0 | ancestors → Right)
//  - fan         (Interactive 240° concentric ancestor sunburst chart up to 7 generations)
//  - ancestors   (Tidy upward pedigree from focus person)
//  - descendants (Tidy downward descendant tree from focus person)

export const CARD_W = 228;
export const CARD_H = 82;
export const COUPLE_GAP = 28;
export const SIBLING_GAP = 28;
export const BRANCH_GAP = 54;
export const ROW_H = 166;

// Horizontal / Compass layout metrics
export const COL_STEP_X = CARD_W + 80; // 308px column pitch (80px connector channel)
export const H_COUPLE_GAP = 24;        // vertical gap between stacked partners (fits marriage pill)
export const H_SIB_GAP = 22;           // vertical gap between stacked children
export const H_BRANCH_GAP = 34;        // vertical gap between separate branches
export const WING_GAP = 86;            // clearance gap between center corridor & compass wings

export const VALID_MODES = ['hourglass', 'compass', 'horizontal', 'fan', 'ancestors', 'descendants'];

export function buildGraph(treeData) {
  const personById = new Map();
  for (const p of treeData.persons) {
    personById.set(p.id, p);
  }

  const familyById = new Map();
  const famsAsPartner = new Map(); // personId -> [family]
  const famsAsChild = new Map();   // personId -> [{ family, relationship }]
  const childrenByFam = new Map(); // familyId -> [{ child_id, relationship }]

  for (const f of treeData.families) {
    familyById.set(f.id, f);
    childrenByFam.set(f.id, []);
    if (f.partner1_id && personById.has(f.partner1_id)) {
      if (!famsAsPartner.has(f.partner1_id)) famsAsPartner.set(f.partner1_id, []);
      famsAsPartner.get(f.partner1_id).push(f);
    }
    if (f.partner2_id && personById.has(f.partner2_id) && f.partner2_id !== f.partner1_id) {
      if (!famsAsPartner.has(f.partner2_id)) famsAsPartner.set(f.partner2_id, []);
      famsAsPartner.get(f.partner2_id).push(f);
    }
  }

  for (const c of treeData.children) {
    if (!familyById.has(c.family_id) || !personById.has(c.child_id)) continue;
    childrenByFam.get(c.family_id).push(c);
    if (!famsAsChild.has(c.child_id)) famsAsChild.set(c.child_id, []);
    famsAsChild.get(c.child_id).push({
      family: familyById.get(c.family_id),
      relationship: c.relationship,
    });
  }

  // Sort parent families so biological comes first
  for (const arr of famsAsChild.values()) {
    arr.sort((a, b) => (a.relationship === 'biological' ? 0 : 1) - (b.relationship === 'biological' ? 0 : 1));
  }
  // Sort partner families chronologically by marriage year
  for (const arr of famsAsPartner.values()) {
    arr.sort((a, b) => (a.marriage_year || 9999) - (b.marriage_year || 9999) || a.id - b.id);
  }

  return {
    persons: treeData.persons,
    families: treeData.families,
    personById,
    familyById,
    famsAsPartner,
    famsAsChild,
    childrenByFam,
  };
}

// Compute lineage sets (ancestors & descendants of a given person) for visual highlighting
export function computeLineage(graph, personId) {
  const ancestors = new Set();
  const descendants = new Set();
  const immediate = new Set();
  if (!personId || !graph.personById.has(personId)) {
    return { ancestors, descendants, immediate };
  }
  immediate.add(personId);

  // Ancestors BFS
  const aq = [personId];
  while (aq.length) {
    const u = aq.shift();
    const pfams = graph.famsAsChild.get(u) || [];
    for (const { family } of pfams) {
      for (const pid of [family.partner1_id, family.partner2_id]) {
        if (pid && !ancestors.has(pid)) {
          ancestors.add(pid);
          aq.push(pid);
          if (u === personId) immediate.add(pid);
        }
      }
      if (u === personId) {
        for (const ch of graph.childrenByFam.get(family.id) || []) {
          immediate.add(ch.child_id);
        }
      }
    }
  }

  // Descendants BFS (keep spouses of descendants un-dimmed too!)
  const dq = [personId];
  while (dq.length) {
    const u = dq.shift();
    const sfams = graph.famsAsPartner.get(u) || [];
    for (const f of sfams) {
      if (f.partner1_id) immediate.add(f.partner1_id);
      if (f.partner2_id) immediate.add(f.partner2_id);
      for (const ch of graph.childrenByFam.get(f.id) || []) {
        if (!descendants.has(ch.child_id)) {
          descendants.add(ch.child_id);
          dq.push(ch.child_id);
          if (u === personId) immediate.add(ch.child_id);
        }
      }
    }
  }

  return { ancestors, descendants, immediate };
}

function assignBusLanes(childEdges) {
  // Group vertical-layout horizontal spans by approximate parent/child Y band and assign non-overlapping lanes
  const byBand = new Map();
  for (const edge of childEdges) {
    if (edge.orientation === 'h' || edge.type === 'compass-bridge') continue;
    const key = `${Math.round(edge.topY / 40)}_${Math.round(edge.bottomY / 40)}`;
    if (!byBand.has(key)) byBand.set(key, []);
    byBand.get(key).push(edge);
  }

  for (const edges of byBand.values()) {
    edges.sort((a, b) => a.spanMin - b.spanMin || (b.spanMax - b.spanMin) - (a.spanMax - a.spanMin));
    const laneEnds = [];
    for (const e of edges) {
      let chosen = -1;
      for (let i = 0; i < laneEnds.length; i++) {
        if (laneEnds[i] + 10 < e.spanMin) {
          chosen = i;
          laneEnds[i] = e.spanMax;
          break;
        }
      }
      if (chosen === -1) {
        chosen = laneEnds.length;
        laneEnds.push(e.spanMax);
      }
      e.lane = chosen;
    }
    const count = Math.max(1, laneEnds.length);
    for (const e of edges) {
      const gap = Math.max(36, e.bottomY - e.topY);
      const marginTop = 18;
      const marginBottom = 18;
      const usable = Math.max(12, gap - marginTop - marginBottom);
      const t = count === 1 ? 0.5 : e.lane / (count - 1);
      e.busY = e.topY + marginTop + t * usable;
    }
  }
}

function assignHorizBusLanes(childEdges) {
  // Group horizontal-layout edges by column gutter [gutterMinX, gutterMaxX] and assign non-overlapping vertical busX lanes
  const byGutter = new Map();
  for (const edge of childEdges) {
    if (edge.orientation !== 'h') continue;
    const key = `${Math.round(edge.gutterMinX / 20)}_${Math.round(edge.gutterMaxX / 20)}`;
    if (!byGutter.has(key)) byGutter.set(key, []);
    byGutter.get(key).push(edge);
  }

  for (const edges of byGutter.values()) {
    edges.sort((a, b) => a.spanMinY - b.spanMinY || (b.spanMaxY - b.spanMinY) - (a.spanMaxY - a.spanMinY));
    const laneEnds = [];
    for (const e of edges) {
      let chosen = -1;
      for (let i = 0; i < laneEnds.length; i++) {
        if (laneEnds[i] + 10 < e.spanMinY) {
          chosen = i;
          laneEnds[i] = e.spanMaxY;
          break;
        }
      }
      if (chosen === -1) {
        chosen = laneEnds.length;
        laneEnds.push(e.spanMaxY);
      }
      e.lane = chosen;
    }
    const count = Math.max(1, laneEnds.length);
    for (const e of edges) {
      const gap = Math.max(28, e.gutterMaxX - e.gutterMinX);
      const margin = Math.min(18, gap * 0.24);
      const usable = Math.max(8, gap - margin * 2);
      const t = count === 1 ? 0.5 : e.lane / (count - 1);
      e.busX = e.gutterMinX + margin + t * usable;
    }
  }
}

function computeHiddenBadges(graph, nodes) {
  const shownPersons = new Set(nodes.map(n => n.personId));
  for (const n of nodes) {
    let hiddenUp = 0;
    for (const { family } of graph.famsAsChild.get(n.personId) || []) {
      if (family.partner1_id && !shownPersons.has(family.partner1_id)) hiddenUp++;
      if (family.partner2_id && !shownPersons.has(family.partner2_id)) hiddenUp++;
    }
    let hiddenDown = 0;
    for (const f of graph.famsAsPartner.get(n.personId) || []) {
      const other = f.partner1_id === n.personId ? f.partner2_id : f.partner1_id;
      if (other && !shownPersons.has(other)) hiddenDown++;
      for (const ch of graph.childrenByFam.get(f.id) || []) {
        if (!shownPersons.has(ch.child_id)) hiddenDown++;
      }
    }
    n.hiddenUp = hiddenUp;
    n.hiddenDown = hiddenDown;
  }
}

function computeBounds(nodes, sectionLabels = []) {
  if (!nodes.length) return { minX: -400, maxX: 400, minY: -300, maxY: 300 };
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const n of nodes) {
    if (n.x - CARD_W / 2 < minX) minX = n.x - CARD_W / 2;
    if (n.x + CARD_W / 2 > maxX) maxX = n.x + CARD_W / 2;
    if (n.y - CARD_H / 2 < minY) minY = n.y - CARD_H / 2;
    if (n.y + CARD_H / 2 > maxY) maxY = n.y + CARD_H / 2;
  }
  for (const lbl of sectionLabels) {
    if (lbl.x - 80 < minX) minX = lbl.x - 80;
    if (lbl.x + 80 > maxX) maxX = lbl.x + 80;
    if (lbl.y - 20 < minY) minY = lbl.y - 20;
    if (lbl.y + 20 > maxY) maxY = lbl.y + 20;
  }
  return { minX, maxX, minY, maxY };
}

function orderParents(graph, fam) {
  let fatherId = fam.partner1_id || null;
  let motherId = fam.partner2_id || null;
  if (fatherId && !graph.personById.has(fatherId)) fatherId = null;
  if (motherId && !graph.personById.has(motherId)) motherId = null;
  if (fatherId && motherId) {
    const p1 = graph.personById.get(fatherId);
    const p2 = graph.personById.get(motherId);
    if (p1?.sex === 'F' && p2?.sex === 'M') {
      [fatherId, motherId] = [motherId, fatherId];
    }
  } else if (fatherId && !motherId) {
    const p1 = graph.personById.get(fatherId);
    if (p1?.sex === 'F') {
      motherId = fatherId;
      fatherId = null;
    }
  }
  return { fatherId, motherId };
}

// =========================================================================
// TIDY UPWARD (ANCESTORS) & DOWNWARD (DESCENDANTS) HELPERS (VERTICAL)
// =========================================================================

function buildAncestorTree(graph, personId, depth, maxDepth, seenGlobal) {
  if (depth >= maxDepth) return null;
  const pfams = graph.famsAsChild.get(personId) || [];
  if (!pfams.length) return null;
  const fam = pfams[0].family;
  const p1 = fam.partner1_id;
  const p2 = fam.partner2_id;
  if (!p1 && !p2) return null;

  // Order father on left, mother on right when known
  let leftId = p1, rightId = p2;
  if (leftId && rightId) {
    const lp = graph.personById.get(leftId);
    const rp = graph.personById.get(rightId);
    if (lp?.sex === 'F' && rp?.sex === 'M') {
      [leftId, rightId] = [rightId, leftId];
    }
  }

  const leftDup = leftId ? seenGlobal.has(leftId) : false;
  const rightDup = rightId ? seenGlobal.has(rightId) : false;
  if (leftId) seenGlobal.add(leftId);
  if (rightId) seenGlobal.add(rightId);

  const leftSub = (leftId && !leftDup) ? buildAncestorTree(graph, leftId, depth + 1, maxDepth, seenGlobal) : null;
  const rightSub = (rightId && !rightDup) ? buildAncestorTree(graph, rightId, depth + 1, maxDepth, seenGlobal) : null;

  const coupleW = (leftId && rightId) ? (CARD_W * 2 + COUPLE_GAP) : CARD_W;
  let subW = coupleW;
  if (leftSub && rightSub) {
    subW = Math.max(coupleW, leftSub.width + BRANCH_GAP + rightSub.width);
  } else if (leftSub) {
    subW = Math.max(coupleW, leftSub.width + (rightId ? CARD_W + COUPLE_GAP : 0));
  } else if (rightSub) {
    subW = Math.max(coupleW, rightSub.width + (leftId ? CARD_W + COUPLE_GAP : 0));
  }

  return {
    family: fam,
    relationship: pfams[0].relationship,
    leftId,
    rightId,
    leftDup,
    rightDup,
    leftSub,
    rightSub,
    width: subW,
    coupleW,
    depth: depth + 1,
  };
}

function placeAncestorTree(tree, centerX, baseY, nodes, marriageEdges, childEdges, childNode) {
  if (!tree) return;
  const y = baseY - tree.depth * ROW_H;

  let leftNode = null, rightNode = null;
  if (tree.leftId && tree.rightId) {
    const lx = centerX - (CARD_W + COUPLE_GAP) / 2;
    const rx = centerX + (CARD_W + COUPLE_GAP) / 2;

    leftNode = {
      key: `anc_${tree.leftId}_${nodes.length}`,
      personId: tree.leftId,
      x: lx,
      y,
      gen: -tree.depth,
      isDuplicate: tree.leftDup,
    };
    rightNode = {
      key: `anc_${tree.rightId}_${nodes.length + 1}`,
      personId: tree.rightId,
      x: rx,
      y,
      gen: -tree.depth,
      isDuplicate: tree.rightDup,
    };
    nodes.push(leftNode, rightNode);

    marriageEdges.push({
      familyId: tree.family.id,
      x1: leftNode.x + CARD_W / 2,
      x2: rightNode.x - CARD_W / 2,
      y,
      relationType: tree.family.relation_type,
      marriageYear: tree.family.marriage_year,
      p1Id: tree.leftId,
      p2Id: tree.rightId,
    });

    const trunkX = (leftNode.x + rightNode.x) / 2;
    childEdges.push({
      familyId: tree.family.id,
      parentIds: [tree.leftId, tree.rightId],
      trunkX,
      topY: y,
      bottomY: childNode.y - CARD_H / 2,
      children: [{ x: childNode.x, y: childNode.y - CARD_H / 2, childId: childNode.personId, relationship: tree.relationship }],
      spanMin: Math.min(trunkX, childNode.x),
      spanMax: Math.max(trunkX, childNode.x),
    });

    if (tree.leftSub && tree.rightSub) {
      const totalSub = tree.leftSub.width + BRANCH_GAP + tree.rightSub.width;
      const startX = centerX - totalSub / 2;
      placeAncestorTree(tree.leftSub, startX + tree.leftSub.width / 2, baseY, nodes, marriageEdges, childEdges, leftNode);
      placeAncestorTree(tree.rightSub, startX + tree.leftSub.width + BRANCH_GAP + tree.rightSub.width / 2, baseY, nodes, marriageEdges, childEdges, rightNode);
    } else if (tree.leftSub) {
      placeAncestorTree(tree.leftSub, leftNode.x, baseY, nodes, marriageEdges, childEdges, leftNode);
    } else if (tree.rightSub) {
      placeAncestorTree(tree.rightSub, rightNode.x, baseY, nodes, marriageEdges, childEdges, rightNode);
    }
  } else {
    const onlyId = tree.leftId || tree.rightId;
    const onlyDup = tree.leftId ? tree.leftDup : tree.rightDup;
    const onlySub = tree.leftId ? tree.leftSub : tree.rightSub;
    const pNode = {
      key: `anc_${onlyId}_${nodes.length}`,
      personId: onlyId,
      x: centerX,
      y,
      gen: -tree.depth,
      isDuplicate: onlyDup,
    };
    nodes.push(pNode);
    childEdges.push({
      familyId: tree.family.id,
      parentIds: [onlyId],
      trunkX: pNode.x,
      topY: y + CARD_H / 2,
      bottomY: childNode.y - CARD_H / 2,
      children: [{ x: childNode.x, y: childNode.y - CARD_H / 2, childId: childNode.personId, relationship: tree.relationship }],
      spanMin: Math.min(pNode.x, childNode.x),
      spanMax: Math.max(pNode.x, childNode.x),
    });
    if (onlySub) {
      placeAncestorTree(onlySub, pNode.x, baseY, nodes, marriageEdges, childEdges, pNode);
    }
  }
}

function buildDescendantTree(graph, personId, depth, maxDepth, seen) {
  seen.add(personId);
  const fams = graph.famsAsPartner.get(personId) || [];
  const partnerships = [];

  for (const f of fams) {
    const otherId = f.partner1_id === personId ? f.partner2_id : f.partner1_id;
    const spouseId = (otherId && !seen.has(otherId)) ? otherId : null;
    if (spouseId) seen.add(spouseId);

    const childSubs = [];
    if (depth < maxDepth) {
      for (const ch of graph.childrenByFam.get(f.id) || []) {
        if (!seen.has(ch.child_id)) {
          const sub = buildDescendantTree(graph, ch.child_id, depth + 1, maxDepth, seen);
          sub.relationship = ch.relationship;
          childSubs.push(sub);
        }
      }
    }

    const childrenW = childSubs.length
      ? childSubs.reduce((acc, s) => acc + s.width, 0) + (childSubs.length - 1) * SIBLING_GAP
      : 0;
    const pairW = spouseId ? (CARD_W * 2 + COUPLE_GAP) : CARD_W;
    partnerships.push({
      family: f,
      spouseId,
      childSubs,
      childrenW,
      pairW,
    });
  }

  const spouseCount = partnerships.filter(p => p.spouseId).length;
  const selfRowW = CARD_W + spouseCount * (CARD_W + COUPLE_GAP);

  let totalChildrenW = 0;
  for (let i = 0; i < partnerships.length; i++) {
    const p = partnerships[i];
    if (p.childrenW > 0) {
      if (totalChildrenW > 0) totalChildrenW += BRANCH_GAP;
      totalChildrenW += p.childrenW;
    }
  }

  const width = Math.max(selfRowW, totalChildrenW);
  return {
    personId,
    depth,
    partnerships,
    selfRowW,
    totalChildrenW,
    width,
  };
}

function placeDescendantTree(tree, leftX, baseY, nodes, marriageEdges, childEdges, forcedCenterX = null) {
  const y = baseY + tree.depth * ROW_H;
  const centerX = forcedCenterX !== null ? forcedCenterX : (leftX + tree.width / 2);

  const spouses = tree.partnerships.filter(p => p.spouseId);
  const startRowX = centerX - tree.selfRowW / 2 + CARD_W / 2;

  let hubX;
  const spouseNodes = new Map();
  if (spouses.length === 2) {
    const s0 = spouses[0];
    const s1 = spouses[1];
    const n0 = { key: `desc_${s0.spouseId}_${nodes.length}`, personId: s0.spouseId, x: startRowX, y, gen: tree.depth };
    hubX = startRowX + CARD_W + COUPLE_GAP;
    const nHub = { key: `desc_${tree.personId}_${nodes.length + 1}`, personId: tree.personId, x: hubX, y, gen: tree.depth };
    const n1 = { key: `desc_${s1.spouseId}_${nodes.length + 2}`, personId: s1.spouseId, x: hubX + CARD_W + COUPLE_GAP, y, gen: tree.depth };
    nodes.push(n0, nHub, n1);
    spouseNodes.set(s0.family.id, n0);
    spouseNodes.set(s1.family.id, n1);

    marriageEdges.push({
      familyId: s0.family.id, x1: n0.x + CARD_W / 2, x2: nHub.x - CARD_W / 2, y,
      relationType: s0.family.relation_type, marriageYear: s0.family.marriage_year,
      p1Id: s0.spouseId, p2Id: tree.personId,
    });
    marriageEdges.push({
      familyId: s1.family.id, x1: nHub.x + CARD_W / 2, x2: n1.x - CARD_W / 2, y,
      relationType: s1.family.relation_type, marriageYear: s1.family.marriage_year,
      p1Id: tree.personId, p2Id: s1.spouseId,
    });
    tree.hubNode = nHub;
  } else {
    hubX = startRowX;
    const nHub = { key: `desc_${tree.personId}_${nodes.length}`, personId: tree.personId, x: hubX, y, gen: tree.depth };
    nodes.push(nHub);
    tree.hubNode = nHub;
    let curX = hubX;
    for (const sp of spouses) {
      curX += CARD_W + COUPLE_GAP;
      const sn = { key: `desc_${sp.spouseId}_${nodes.length}`, personId: sp.spouseId, x: curX, y, gen: tree.depth };
      nodes.push(sn);
      spouseNodes.set(sp.family.id, sn);
      marriageEdges.push({
        familyId: sp.family.id,
        x1: (curX - CARD_W - COUPLE_GAP) + CARD_W / 2,
        x2: sn.x - CARD_W / 2,
        y,
        relationType: sp.family.relation_type,
        marriageYear: sp.family.marriage_year,
        p1Id: tree.personId,
        p2Id: sp.spouseId,
      });
    }
  }

  if (tree.totalChildrenW > 0) {
    let curChildX = centerX - tree.totalChildrenW / 2;
    for (const p of tree.partnerships) {
      if (!p.childSubs.length) continue;
      const spNode = spouseNodes.get(p.family.id);
      const trunkX = spNode ? (tree.hubNode.x + spNode.x) / 2 : tree.hubNode.x;
      const topY = spNode ? y : (y + CARD_H / 2);

      const placedChildren = [];
      let minX = trunkX, maxX = trunkX;
      for (const cs of p.childSubs) {
        const childNode = placeDescendantTree(cs, curChildX, baseY, nodes, marriageEdges, childEdges);
        placedChildren.push({
          x: childNode.x,
          y: childNode.y - CARD_H / 2,
          childId: childNode.personId,
          relationship: cs.relationship || 'biological',
        });
        if (childNode.x < minX) minX = childNode.x;
        if (childNode.x > maxX) maxX = childNode.x;
        curChildX += cs.width + SIBLING_GAP;
      }
      curChildX = curChildX - SIBLING_GAP + BRANCH_GAP;

      const parentIds = [tree.personId];
      if (p.spouseId) parentIds.push(p.spouseId);
      childEdges.push({
        familyId: p.family.id,
        parentIds,
        trunkX,
        topY,
        bottomY: baseY + (tree.depth + 1) * ROW_H - CARD_H / 2,
        children: placedChildren,
        spanMin: minX,
        spanMax: maxX,
      });
    }
  }

  return tree.hubNode;
}

// =========================================================================
// TIDY HORIZONTAL ANCESTORS & DESCENDANTS HELPERS (FOR COMPASS & HORIZONTAL)
// =========================================================================

function buildHorizAncestorTree(graph, personId, depth, maxDepth, seenGlobal) {
  if (depth >= maxDepth) return null;
  const pfams = graph.famsAsChild.get(personId) || [];
  if (!pfams.length) return null;
  const fam = pfams[0].family;
  const p1 = fam.partner1_id;
  const p2 = fam.partner2_id;
  if (!p1 && !p2) return null;

  // Standard horizontal pedigree order: Father on TOP, Mother on BOTTOM
  let topId = p1, botId = p2;
  if (topId && botId) {
    const tp = graph.personById.get(topId);
    const bp = graph.personById.get(botId);
    if (tp?.sex === 'F' && bp?.sex === 'M') {
      [topId, botId] = [botId, topId];
    }
  }

  const topDup = topId ? seenGlobal.has(topId) : false;
  const botDup = botId ? seenGlobal.has(botId) : false;
  if (topId) seenGlobal.add(topId);
  if (botId) seenGlobal.add(botId);

  const topSub = (topId && !topDup) ? buildHorizAncestorTree(graph, topId, depth + 1, maxDepth, seenGlobal) : null;
  const botSub = (botId && !botDup) ? buildHorizAncestorTree(graph, botId, depth + 1, maxDepth, seenGlobal) : null;

  const coupleH = (topId && botId) ? (CARD_H * 2 + H_COUPLE_GAP) : CARD_H;
  let subH = coupleH;
  if (topSub && botSub) {
    subH = Math.max(coupleH, topSub.height + H_BRANCH_GAP + botSub.height);
  } else if (topSub) {
    subH = Math.max(coupleH, topSub.height + (botId ? CARD_H + H_COUPLE_GAP : 0));
  } else if (botSub) {
    subH = Math.max(coupleH, botSub.height + (topId ? CARD_H + H_COUPLE_GAP : 0));
  }

  return {
    family: fam,
    relationship: pfams[0].relationship,
    topId,
    botId,
    topDup,
    botDup,
    topSub,
    botSub,
    height: subH,
    coupleH,
    depth: depth + 1,
  };
}

function placeHorizAncestorTree(tree, centerY, baseX, dir, depthOffset, nodes, marriageEdges, childEdges, childNode, prefix = 'hanc') {
  if (!tree) return;
  const x = baseX + dir * (tree.depth * COL_STEP_X);
  const gen = -(tree.depth + depthOffset);
  const ancDir = dir < 0 ? 'left' : 'right';
  const descDir = dir < 0 ? 'right' : 'left';

  const childAnchorX = childNode.x + dir * (CARD_W / 2);
  const parentInnerX = x - dir * (CARD_W / 2);
  const gutterMinX = Math.min(childAnchorX, parentInnerX);
  const gutterMaxX = Math.max(childAnchorX, parentInnerX);

  if (tree.topId && tree.botId) {
    const ty = centerY - (CARD_H + H_COUPLE_GAP) / 2;
    const by = centerY + (CARD_H + H_COUPLE_GAP) / 2;

    const topNode = {
      key: `${prefix}_${tree.topId}_${nodes.length}`,
      personId: tree.topId,
      x,
      y: ty,
      gen,
      isDuplicate: tree.topDup,
      ancDir,
      descDir,
    };
    const botNode = {
      key: `${prefix}_${tree.botId}_${nodes.length + 1}`,
      personId: tree.botId,
      x,
      y: by,
      gen,
      isDuplicate: tree.botDup,
      ancDir,
      descDir,
    };
    nodes.push(topNode, botNode);

    // Vertical marriage bar between topNode & botNode
    marriageEdges.push({
      familyId: tree.family.id,
      vertical: true,
      x,
      y1: topNode.y + CARD_H / 2,
      y2: botNode.y - CARD_H / 2,
      relationType: tree.family.relation_type,
      marriageYear: tree.family.marriage_year,
      p1Id: tree.topId,
      p2Id: tree.botId,
    });

    // Horizontal orthogonal edge from marriage midpoint (x, centerY) back to child's outer edge
    childEdges.push({
      orientation: 'h',
      familyId: tree.family.id,
      parentIds: [tree.topId, tree.botId],
      trunkX: x,
      trunkY: centerY,
      gutterMinX,
      gutterMaxX,
      children: [{
        x: childAnchorX,
        y: childNode.y,
        childId: childNode.personId,
        relationship: tree.relationship,
      }],
      spanMinY: Math.min(centerY, childNode.y),
      spanMaxY: Math.max(centerY, childNode.y),
    });

    if (tree.topSub && tree.botSub) {
      const totalSub = tree.topSub.height + H_BRANCH_GAP + tree.botSub.height;
      const startY = centerY - totalSub / 2;
      placeHorizAncestorTree(tree.topSub, startY + tree.topSub.height / 2, baseX, dir, depthOffset, nodes, marriageEdges, childEdges, topNode, prefix);
      placeHorizAncestorTree(tree.botSub, startY + tree.topSub.height + H_BRANCH_GAP + tree.botSub.height / 2, baseX, dir, depthOffset, nodes, marriageEdges, childEdges, botNode, prefix);
    } else if (tree.topSub) {
      placeHorizAncestorTree(tree.topSub, topNode.y, baseX, dir, depthOffset, nodes, marriageEdges, childEdges, topNode, prefix);
    } else if (tree.botSub) {
      placeHorizAncestorTree(tree.botSub, botNode.y, baseX, dir, depthOffset, nodes, marriageEdges, childEdges, botNode, prefix);
    }
  } else {
    const onlyId = tree.topId || tree.botId;
    const onlyDup = tree.topId ? tree.topDup : tree.botDup;
    const onlySub = tree.topId ? tree.topSub : tree.botSub;
    const pNode = {
      key: `${prefix}_${onlyId}_${nodes.length}`,
      personId: onlyId,
      x,
      y: centerY,
      gen,
      isDuplicate: onlyDup,
      ancDir,
      descDir,
    };
    nodes.push(pNode);

    childEdges.push({
      orientation: 'h',
      familyId: tree.family.id,
      parentIds: [onlyId],
      trunkX: parentInnerX,
      trunkY: pNode.y,
      gutterMinX,
      gutterMaxX,
      children: [{
        x: childAnchorX,
        y: childNode.y,
        childId: childNode.personId,
        relationship: tree.relationship,
      }],
      spanMinY: Math.min(pNode.y, childNode.y),
      spanMaxY: Math.max(pNode.y, childNode.y),
    });

    if (onlySub) {
      placeHorizAncestorTree(onlySub, pNode.y, baseX, dir, depthOffset, nodes, marriageEdges, childEdges, pNode, prefix);
    }
  }
}

function buildHorizDescendantTree(graph, personId, depth, maxDepth, seen) {
  seen.add(personId);
  const fams = graph.famsAsPartner.get(personId) || [];
  const partnerships = [];

  for (const f of fams) {
    const otherId = f.partner1_id === personId ? f.partner2_id : f.partner1_id;
    const spouseId = (otherId && !seen.has(otherId)) ? otherId : null;
    if (spouseId) seen.add(spouseId);

    const childSubs = [];
    if (depth < maxDepth) {
      for (const ch of graph.childrenByFam.get(f.id) || []) {
        if (!seen.has(ch.child_id)) {
          const sub = buildHorizDescendantTree(graph, ch.child_id, depth + 1, maxDepth, seen);
          sub.relationship = ch.relationship;
          childSubs.push(sub);
        }
      }
    }

    const childrenH = childSubs.length
      ? childSubs.reduce((acc, s) => acc + s.height, 0) + (childSubs.length - 1) * H_SIB_GAP
      : 0;
    const pairH = spouseId ? (CARD_H * 2 + H_COUPLE_GAP) : CARD_H;
    partnerships.push({
      family: f,
      spouseId,
      childSubs,
      childrenH,
      pairH,
    });
  }

  const spouseCount = partnerships.filter(p => p.spouseId).length;
  const selfColH = CARD_H + spouseCount * (CARD_H + H_COUPLE_GAP);

  let totalChildrenH = 0;
  for (const p of partnerships) {
    if (p.childrenH > 0) {
      if (totalChildrenH > 0) totalChildrenH += H_BRANCH_GAP;
      totalChildrenH += p.childrenH;
    }
  }

  const height = Math.max(selfColH, totalChildrenH);
  return {
    personId,
    depth,
    partnerships,
    selfColH,
    totalChildrenH,
    height,
  };
}

function placeHorizDescendantTree(tree, topY, baseX, nodes, marriageEdges, childEdges, forcedCenterY = null) {
  const x = baseX - tree.depth * COL_STEP_X; // Descendants expand LEFT (-X)
  const centerY = forcedCenterY !== null ? forcedCenterY : (topY + tree.height / 2);

  const spouses = tree.partnerships.filter(p => p.spouseId);
  const startColY = centerY - tree.selfColH / 2 + CARD_H / 2;

  let hubY;
  const spouseNodes = new Map();
  if (spouses.length === 2) {
    const s0 = spouses[0];
    const s1 = spouses[1];
    const n0 = { key: `hdesc_${s0.spouseId}_${nodes.length}`, personId: s0.spouseId, x, y: startColY, gen: tree.depth, ancDir: 'right', descDir: 'left' };
    hubY = startColY + CARD_H + H_COUPLE_GAP;
    const nHub = { key: `hdesc_${tree.personId}_${nodes.length + 1}`, personId: tree.personId, x, y: hubY, gen: tree.depth, ancDir: 'right', descDir: 'left' };
    const n1 = { key: `hdesc_${s1.spouseId}_${nodes.length + 2}`, personId: s1.spouseId, x, y: hubY + CARD_H + H_COUPLE_GAP, gen: tree.depth, ancDir: 'right', descDir: 'left' };
    nodes.push(n0, nHub, n1);
    spouseNodes.set(s0.family.id, n0);
    spouseNodes.set(s1.family.id, n1);

    marriageEdges.push({
      familyId: s0.family.id, vertical: true, x, y1: n0.y + CARD_H / 2, y2: nHub.y - CARD_H / 2,
      relationType: s0.family.relation_type, marriageYear: s0.family.marriage_year,
      p1Id: s0.spouseId, p2Id: tree.personId,
    });
    marriageEdges.push({
      familyId: s1.family.id, vertical: true, x, y1: nHub.y + CARD_H / 2, y2: n1.y - CARD_H / 2,
      relationType: s1.family.relation_type, marriageYear: s1.family.marriage_year,
      p1Id: tree.personId, p2Id: s1.spouseId,
    });
    tree.hubNode = nHub;
  } else {
    hubY = startColY;
    const nHub = { key: `hdesc_${tree.personId}_${nodes.length}`, personId: tree.personId, x, y: hubY, gen: tree.depth, ancDir: 'right', descDir: 'left' };
    nodes.push(nHub);
    tree.hubNode = nHub;
    let curY = hubY;
    for (const sp of spouses) {
      curY += CARD_H + H_COUPLE_GAP;
      const sn = { key: `hdesc_${sp.spouseId}_${nodes.length}`, personId: sp.spouseId, x, y: curY, gen: tree.depth, ancDir: 'right', descDir: 'left' };
      nodes.push(sn);
      spouseNodes.set(sp.family.id, sn);
      marriageEdges.push({
        familyId: sp.family.id,
        vertical: true,
        x,
        y1: (curY - CARD_H - H_COUPLE_GAP) + CARD_H / 2,
        y2: sn.y - CARD_H / 2,
        relationType: sp.family.relation_type,
        marriageYear: sp.family.marriage_year,
        p1Id: tree.personId,
        p2Id: sp.spouseId,
      });
    }
  }

  if (tree.totalChildrenH > 0) {
    let curChildY = centerY - tree.totalChildrenH / 2;
    const childColX = baseX - (tree.depth + 1) * COL_STEP_X;
    const gutterMinX = childColX + CARD_W / 2;
    const gutterMaxX = x - CARD_W / 2;

    for (const p of tree.partnerships) {
      if (!p.childSubs.length) continue;
      const spNode = spouseNodes.get(p.family.id);
      const trunkY = spNode ? (tree.hubNode.y + spNode.y) / 2 : tree.hubNode.y;
      const trunkX = spNode ? x : (x - CARD_W / 2);

      const placedChildren = [];
      let minY = trunkY, maxY = trunkY;
      for (const cs of p.childSubs) {
        const childNode = placeHorizDescendantTree(cs, curChildY, baseX, nodes, marriageEdges, childEdges);
        placedChildren.push({
          x: childNode.x + CARD_W / 2,
          y: childNode.y,
          childId: childNode.personId,
          relationship: cs.relationship || 'biological',
        });
        if (childNode.y < minY) minY = childNode.y;
        if (childNode.y > maxY) maxY = childNode.y;
        curChildY += cs.height + H_SIB_GAP;
      }
      curChildY = curChildY - H_SIB_GAP + H_BRANCH_GAP;

      const parentIds = [tree.personId];
      if (p.spouseId) parentIds.push(p.spouseId);
      childEdges.push({
        orientation: 'h',
        familyId: p.family.id,
        parentIds,
        trunkX,
        trunkY,
        gutterMinX,
        gutterMaxX,
        children: placedChildren,
        spanMinY: minY,
        spanMaxY: maxY,
      });
    }
  }

  return tree.hubNode;
}

// =========================================================================
// MODE 1: HOURGLASS (GENI FOCUS VIEW)
// =========================================================================
function layoutHourglass(graph, focusId, opts) {
  const maxAnc = opts.maxAnc ?? 8;
  const maxDesc = opts.maxDesc ?? 6;
  const showSiblings = opts.showSiblings ?? true;

  const nodes = [];
  const marriageEdges = [];
  const childEdges = [];

  if (!focusId || !graph.personById.has(focusId)) {
    return { kind: 'cards', mode: 'hourglass', nodes, marriageEdges, childEdges, bounds: computeBounds(nodes), genRows: [], genCols: [], sectionLabels: [], fan: null };
  }

  // 1. Descendants + focus + spouses
  const seenDesc = new Set();
  const descTree = buildDescendantTree(graph, focusId, 0, maxDesc, seenDesc);
  const focusNode = placeDescendantTree(descTree, -descTree.width / 2, 0, nodes, marriageEdges, childEdges, 0);

  let gen0MinX = Infinity, gen0MaxX = -Infinity;
  for (const n of nodes) {
    if (n.gen === 0) {
      gen0MinX = Math.min(gen0MinX, n.x - CARD_W / 2);
      gen0MaxX = Math.max(gen0MaxX, n.x + CARD_W / 2);
    }
  }

  // 2. Siblings of focus person
  const siblingNodes = [];
  const pfams = graph.famsAsChild.get(focusId) || [];
  const primaryParentFam = pfams.length ? pfams[0].family : null;
  if (showSiblings && primaryParentFam) {
    const allSibs = (graph.childrenByFam.get(primaryParentFam.id) || []).filter(c => c.child_id !== focusId && !seenDesc.has(c.child_id));
    const allOrder = (graph.childrenByFam.get(primaryParentFam.id) || []).map(c => c.child_id);
    const focusIdx = allOrder.indexOf(focusId);
    const leftSibs = allSibs.filter(c => allOrder.indexOf(c.child_id) < focusIdx);
    const rightSibs = allSibs.filter(c => allOrder.indexOf(c.child_id) > focusIdx);

    let lx = gen0MinX - SIBLING_GAP - CARD_W / 2;
    for (let i = leftSibs.length - 1; i >= 0; i--) {
      const sn = {
        key: `sib_${leftSibs[i].child_id}`,
        personId: leftSibs[i].child_id,
        x: lx,
        y: 0,
        gen: 0,
        relationship: leftSibs[i].relationship,
      };
      nodes.push(sn);
      siblingNodes.push(sn);
      lx -= (CARD_W + SIBLING_GAP);
    }

    let rx = gen0MaxX + SIBLING_GAP + CARD_W / 2;
    for (let i = 0; i < rightSibs.length; i++) {
      const sn = {
        key: `sib_${rightSibs[i].child_id}`,
        personId: rightSibs[i].child_id,
        x: rx,
        y: 0,
        gen: 0,
        relationship: rightSibs[i].relationship,
      };
      nodes.push(sn);
      siblingNodes.push(sn);
      rx += (CARD_W + SIBLING_GAP);
    }
  }

  // 3. Ancestors upward from focusNode
  const seenAnc = new Set([focusId]);
  const ancTree = buildAncestorTree(graph, focusId, 0, maxAnc, seenAnc);
  if (ancTree) {
    const childEdgeCountBefore = childEdges.length;
    placeAncestorTree(ancTree, focusNode.x, 0, nodes, marriageEdges, childEdges, focusNode);

    if (siblingNodes.length && childEdges.length > childEdgeCountBefore) {
      const parentEdge = childEdges[childEdgeCountBefore];
      for (const sn of siblingNodes) {
        parentEdge.children.push({
          x: sn.x,
          y: sn.y - CARD_H / 2,
          childId: sn.personId,
          relationship: sn.relationship || 'biological',
        });
        parentEdge.spanMin = Math.min(parentEdge.spanMin, sn.x);
        parentEdge.spanMax = Math.max(parentEdge.spanMax, sn.x);
      }
    }
  }

  assignBusLanes(childEdges);
  computeHiddenBadges(graph, nodes);

  const genSet = [...new Set(nodes.map(n => n.gen))].sort((a, b) => a - b);
  return {
    kind: 'cards',
    mode: 'hourglass',
    nodes,
    marriageEdges,
    childEdges,
    bounds: computeBounds(nodes),
    genRows: genSet.map(g => ({ gen: g, y: g * ROW_H })),
    genCols: [],
    sectionLabels: [],
    fan: null,
  };
}

// =========================================================================
// MODE 2: COMPASS (PATERNAL ← | MATERNAL → | SIBLINGS ↑ | DESCENDANTS ↓)
// =========================================================================
function shiftSubtreeX(nodes, marriageEdges, childEdges, dx) {
  for (const n of nodes) n.x += dx;
  for (const m of marriageEdges) {
    if (m.vertical) m.x += dx;
    else { m.x1 += dx; m.x2 += dx; }
  }
  for (const e of childEdges) {
    if (e.orientation === 'h') {
      e.trunkX += dx;
      e.gutterMinX += dx;
      e.gutterMaxX += dx;
      if (e.busX != null) e.busX += dx;
      for (const c of e.children) c.x += dx;
    } else if (e.type !== 'compass-bridge') {
      e.trunkX += dx;
      e.spanMin += dx;
      e.spanMax += dx;
      for (const c of e.children) c.x += dx;
    }
  }
}

function layoutCompass(graph, focusId, opts) {
  const maxAnc = opts.maxAnc ?? 8;
  const maxDesc = opts.maxDesc ?? 6;
  const showSiblings = opts.showSiblings ?? true;

  const nodes = [];
  const marriageEdges = [];
  const childEdges = [];
  const sectionLabels = [];
  const genCols = [];

  if (!focusId || !graph.personById.has(focusId)) {
    return { kind: 'cards', mode: 'compass', nodes, marriageEdges, childEdges, bounds: computeBounds(nodes), genRows: [], genCols, sectionLabels, fan: null };
  }

  // 1. Place Focus + Spouse(s) at y=0 and Descendants South (y > 0)
  const centerNodes = [];
  const centerMarriages = [];
  const centerChildEdges = [];
  const seenDesc = new Set();
  const descTree = buildDescendantTree(graph, focusId, 0, maxDesc, seenDesc);
  const focusNode = placeDescendantTree(descTree, -descTree.width / 2, 0, centerNodes, centerMarriages, centerChildEdges, 0);

  // Shift center+descendants horizontally so focusNode is anchored at EXACT x = 0!
  if (focusNode.x !== 0) {
    shiftSubtreeX(centerNodes, centerMarriages, centerChildEdges, -focusNode.x);
  }
  for (const n of centerNodes) {
    n.ancDir = 'up';
    n.descDir = 'down';
  }
  assignBusLanes(centerChildEdges);

  // 2. Siblings of focus person placed NORTH (y = -176, clear above Parents Bridge at y = -74)
  const pfams = graph.famsAsChild.get(focusId) || [];
  const primaryParentFam = pfams.length ? pfams[0].family : null;
  const focusRel = pfams.length ? pfams[0].relationship : 'biological';
  const siblingNodes = [];
  const SIB_Y = -178;
  const BRIDGE_Y = -74;
  const SIB_BUS_Y = -108;

  if (showSiblings && primaryParentFam) {
    const allSibs = (graph.childrenByFam.get(primaryParentFam.id) || [])
      .filter(c => c.child_id !== focusId && !seenDesc.has(c.child_id));
    if (allSibs.length) {
      const totalSibW = allSibs.length * CARD_W + (allSibs.length - 1) * SIBLING_GAP;
      let sx = -totalSibW / 2 + CARD_W / 2;
      for (const s of allSibs) {
        const sn = {
          key: `csib_${s.child_id}`,
          personId: s.child_id,
          x: sx,
          y: SIB_Y,
          gen: 0,
          isSibling: true,
          relationship: s.relationship || 'biological',
          ancDir: 'up',
          descDir: 'down',
        };
        siblingNodes.push(sn);
        centerNodes.push(sn);
        sx += CARD_W + SIBLING_GAP;
      }
      sectionLabels.push({
        key: 'siblings',
        i18nKey: 'canvas.siblings',
        prefix: '↑ ',
        x: 0,
        y: SIB_Y - CARD_H / 2 - 24,
        tone: 'neutral',
      });
    }
  }

  // Measure center row (y = 0) horizontal bounds
  let row0MinX = -CARD_W / 2;
  let row0MaxX = CARD_W / 2;
  let hasDescendants = false;
  let descMaxY = 0;
  let descCenterX = 0;
  let descMinX = Infinity, descMaxX = -Infinity;
  for (const n of centerNodes) {
    if (n.y === 0) {
      row0MinX = Math.min(row0MinX, n.x - CARD_W / 2);
      row0MaxX = Math.max(row0MaxX, n.x + CARD_W / 2);
    } else if (n.y > 0) {
      hasDescendants = true;
      descMaxY = Math.max(descMaxY, n.y + CARD_H / 2);
      descMinX = Math.min(descMinX, n.x - CARD_W / 2);
      descMaxX = Math.max(descMaxX, n.x + CARD_W / 2);
    }
  }
  if (hasDescendants) {
    descCenterX = (descMinX + descMaxX) / 2;
    sectionLabels.push({
      key: 'descendants',
      i18nKey: 'canvas.descendants',
      prefix: '↓ ',
      x: descCenterX,
      y: descMaxY + 28,
      tone: 'desc',
    });
  }

  // Build obstacle boxes for exact 2D contour clearance (every center/sibling/descendant card + horizontal bus)
  const centerObstacles = centerNodes.map(n => ({
    x0: n.x - CARD_W / 2,
    x1: n.x + CARD_W / 2,
    y0: n.y - CARD_H / 2,
    y1: n.y + CARD_H / 2,
  }));
  for (const e of centerChildEdges) {
    const by = e.busY ?? ((e.topY + e.bottomY) / 2);
    centerObstacles.push({
      x0: e.spanMin - 8,
      x1: e.spanMax + 8,
      y0: Math.min(e.topY, by) - 6,
      y1: Math.max(e.bottomY, by) + 6,
    });
  }

  // 3. Build Paternal (West, dir=-1) & Maternal (East, dir=+1) ancestor wings
  let fatherId = null, motherId = null;
  if (primaryParentFam && maxAnc >= 1) {
    const ordered = orderParents(graph, primaryParentFam);
    fatherId = ordered.fatherId;
    motherId = ordered.motherId;
  }

  const seenAnc = new Set([focusId]);
  if (fatherId) seenAnc.add(fatherId);
  if (motherId) seenAnc.add(motherId);

  // Helper to build one wing placed locally with col1 at x = 0, then compute exact non-overlapping shift!
  function buildWing(parentId, dir, prefix) {
    if (!parentId) return null;
    const wNodes = [];
    const wMarriages = [];
    const wChildEdges = [];
    const ancDir = dir < 0 ? 'left' : 'right';
    const descDir = dir < 0 ? 'right' : 'left';

    const rootNode = {
      key: `${prefix}_${parentId}_0`,
      personId: parentId,
      x: 0,
      y: 0,
      gen: -1,
      ancDir,
      descDir,
    };
    wNodes.push(rootNode);

    if (maxAnc >= 2) {
      const sub = buildHorizAncestorTree(graph, parentId, 0, maxAnc - 1, seenAnc);
      if (sub) {
        placeHorizAncestorTree(sub, 0, 0, dir, 1, wNodes, wMarriages, wChildEdges, rootNode, prefix);
      }
    }
    assignHorizBusLanes(wChildEdges);

    // Collect wing bounding boxes (nodes + vertical edge buses) relative to col1 = 0
    const wingBoxes = wNodes.map(n => ({
      x0: n.x - CARD_W / 2,
      x1: n.x + CARD_W / 2,
      y0: n.y - CARD_H / 2,
      y1: n.y + CARD_H / 2,
    }));
    for (const e of wChildEdges) {
      const bx = e.busX ?? ((e.gutterMinX + e.gutterMaxX) / 2);
      wingBoxes.push({
        x0: Math.min(e.gutterMinX, bx) - 6,
        x1: Math.max(e.gutterMaxX, bx) + 6,
        y0: e.spanMinY - 8,
        y1: e.spanMaxY + 8,
      });
    }

    // Compute exact horizontal shift so every wing box clears every center obstacle by WING_GAP
    // whenever their Y intervals overlap (with 28px vertical safety margin)
    const V_MARGIN = 28;
    const H_MARGIN = WING_GAP;
    let shiftX;
    if (dir < 0) {
      // West wing: shift left (shiftX < 0)
      shiftX = row0MinX - H_MARGIN - CARD_W / 2;
      for (const wb of wingBoxes) {
        for (const cb of centerObstacles) {
          if (wb.y1 + V_MARGIN > cb.y0 && wb.y0 - V_MARGIN < cb.y1) {
            const req = cb.x0 - H_MARGIN - wb.x1;
            if (req < shiftX) shiftX = req;
          }
        }
      }
    } else {
      // East wing: shift right (shiftX > 0)
      shiftX = row0MaxX + H_MARGIN + CARD_W / 2;
      for (const wb of wingBoxes) {
        for (const cb of centerObstacles) {
          if (wb.y1 + V_MARGIN > cb.y0 && wb.y0 - V_MARGIN < cb.y1) {
            const req = cb.x1 + H_MARGIN - wb.x0;
            if (req > shiftX) shiftX = req;
          }
        }
      }
    }

    shiftSubtreeX(wNodes, wMarriages, wChildEdges, shiftX);
    return { rootNode, nodes: wNodes, marriages: wMarriages, childEdges: wChildEdges, col1X: shiftX };
  }

  const westWing = buildWing(fatherId, -1, 'cwest');
  const eastWing = buildWing(motherId, +1, 'ceast');

  // Assemble all nodes and edges
  nodes.push(...centerNodes);
  marriageEdges.push(...centerMarriages);
  childEdges.push(...centerChildEdges);

  if (westWing) {
    nodes.push(...westWing.nodes);
    marriageEdges.push(...westWing.marriages);
    childEdges.push(...westWing.childEdges);

    // West column guides (Gen -1, Gen -2, ...)
    const westCols = new Map();
    for (const n of westWing.nodes) {
      if (!westCols.has(n.gen)) westCols.set(n.gen, n.x);
    }
    for (const [g, cx] of [...westCols.entries()].sort((a, b) => a[1] - b[1])) {
      genCols.push({ gen: g, x: cx, side: 'paternal' });
    }
    sectionLabels.push({
      key: 'paternal',
      i18nKey: 'canvas.paternal',
      prefix: '← ',
      x: westWing.col1X,
      y: -CARD_H / 2 - 28,
      tone: 'paternal',
    });
  }

  if (eastWing) {
    nodes.push(...eastWing.nodes);
    marriageEdges.push(...eastWing.marriages);
    childEdges.push(...eastWing.childEdges);

    const eastCols = new Map();
    for (const n of eastWing.nodes) {
      if (!eastCols.has(n.gen)) eastCols.set(n.gen, n.x);
    }
    for (const [g, cx] of [...eastCols.entries()].sort((a, b) => a[1] - b[1])) {
      genCols.push({ gen: g, x: cx, side: 'maternal' });
    }
    sectionLabels.push({
      key: 'maternal',
      i18nKey: 'canvas.maternal',
      suffix: ' →',
      x: eastWing.col1X,
      y: -CARD_H / 2 - 28,
      tone: 'maternal',
    });
  }

  // 4. Compass Parents Bridge connecting Father (West) <-> Mother (East) -> Focus (Center) & Siblings (North)
  if (westWing || eastWing || siblingNodes.length) {
    const parentIds = [];
    if (fatherId) parentIds.push(fatherId);
    if (motherId) parentIds.push(motherId);

    const stubLen = 28;
    const westEdgeX = westWing ? (westWing.rootNode.x + CARD_W / 2) : null;
    const westTurnX = westWing ? (westEdgeX + stubLen) : null;
    const eastEdgeX = eastWing ? (eastWing.rootNode.x - CARD_W / 2) : null;
    const eastTurnX = eastWing ? (eastEdgeX - stubLen) : null;

    childEdges.push({
      type: 'compass-bridge',
      familyId: primaryParentFam?.id || null,
      parentIds,
      fatherId,
      motherId,
      westEdgeX,
      westTurnX,
      eastEdgeX,
      eastTurnX,
      parentY: 0,
      bridgeY: BRIDGE_Y,
      focusX: 0,
      focusTopY: -CARD_H / 2,
      focusId,
      focusRelationship: focusRel,
      relationType: primaryParentFam?.relation_type || 'married',
      marriageYear: primaryParentFam?.marriage_year || null,
      sibBusY: SIB_BUS_Y,
      siblings: siblingNodes.map(sn => ({
        x: sn.x,
        bottomY: sn.y + CARD_H / 2,
        childId: sn.personId,
        relationship: sn.relationship || 'biological',
      })),
      children: [
        { x: 0, y: -CARD_H / 2, childId: focusId, relationship: focusRel },
        ...siblingNodes.map(sn => ({ x: sn.x, y: sn.y + CARD_H / 2, childId: sn.personId, relationship: sn.relationship })),
      ],
    });
  }

  computeHiddenBadges(graph, nodes);
  // In compass, Focus's own ancestors are left/right (not up) — if any parent is hidden it's shown cleanly on Focus
  if (!westWing || !eastWing) {
    focusNode.ancDir = !westWing ? 'left' : 'right';
  }

  genCols.sort((a, b) => a.x - b.x);
  return {
    kind: 'cards',
    mode: 'compass',
    nodes,
    marriageEdges,
    childEdges,
    bounds: computeBounds(nodes, sectionLabels),
    genRows: [],
    genCols,
    sectionLabels,
    fan: null,
  };
}

// =========================================================================
// MODE 3: HORIZONTAL (90° ROTATED WIDESCREEN PEDIGREE / HOURGLASS)
// Descendants ← Left | Focus (+ Spouse(s)) Col 0 | Ancestors → Right
// =========================================================================
function layoutHorizontal(graph, focusId, opts) {
  const maxAnc = opts.maxAnc ?? 8;
  const maxDesc = opts.maxDesc ?? 6;

  const nodes = [];
  const marriageEdges = [];
  const childEdges = [];
  const sectionLabels = [];

  if (!focusId || !graph.personById.has(focusId)) {
    return { kind: 'cards', mode: 'horizontal', nodes, marriageEdges, childEdges, bounds: computeBounds(nodes), genRows: [], genCols: [], sectionLabels, fan: null };
  }

  // 1. Focus + Spouse(s) at Col 0 & Descendants expanding LEFT (-X)
  const seenDesc = new Set();
  const descTree = buildHorizDescendantTree(graph, focusId, 0, maxDesc, seenDesc);
  const focusNode = placeHorizDescendantTree(descTree, -descTree.height / 2, 0, nodes, marriageEdges, childEdges, 0);

  // Shift vertically so focusNode is at exact (0, 0)
  if (focusNode.y !== 0) {
    const dy = -focusNode.y;
    for (const n of nodes) n.y += dy;
    for (const m of marriageEdges) {
      if (m.vertical) { m.y1 += dy; m.y2 += dy; }
      else m.y += dy;
    }
    for (const e of childEdges) {
      e.trunkY += dy;
      e.spanMinY += dy;
      e.spanMaxY += dy;
      for (const c of e.children) c.y += dy;
    }
  }

  // 2. Ancestors expanding RIGHT (+X) from focusNode
  const seenAnc = new Set([focusId]);
  const ancTree = buildHorizAncestorTree(graph, focusId, 0, maxAnc, seenAnc);
  if (ancTree) {
    placeHorizAncestorTree(ancTree, focusNode.y, 0, +1, 0, nodes, marriageEdges, childEdges, focusNode, 'hanc');
  }

  assignHorizBusLanes(childEdges);
  computeHiddenBadges(graph, nodes);

  // Build sorted vertical generation guide columns (left-to-right: Gen +2, Gen +1, Gen 0, Gen -1, Gen -2...)
  const colMap = new Map();
  let minYDesc = Infinity, minYAnc = Infinity;
  let hasDesc = false, hasAnc = false;
  for (const n of nodes) {
    if (!colMap.has(n.gen)) colMap.set(n.gen, n.x);
    if (n.gen === 1) {
      hasDesc = true;
      minYDesc = Math.min(minYDesc, n.y - CARD_H / 2);
    } else if (n.gen === -1) {
      hasAnc = true;
      minYAnc = Math.min(minYAnc, n.y - CARD_H / 2);
    }
  }

  const genCols = [...colMap.entries()]
    .map(([gen, x]) => ({ gen, x }))
    .sort((a, b) => a.x - b.x);

  if (hasDesc) {
    sectionLabels.push({
      key: 'descendants',
      i18nKey: 'canvas.descendants',
      prefix: '← ',
      x: -COL_STEP_X,
      y: minYDesc - 26,
      tone: 'desc',
    });
  }
  if (hasAnc) {
    sectionLabels.push({
      key: 'ancestors',
      i18nKey: 'canvas.ancestors',
      suffix: ' →',
      x: COL_STEP_X,
      y: minYAnc - 26,
      tone: 'anc',
    });
  }

  return {
    kind: 'cards',
    mode: 'horizontal',
    nodes,
    marriageEdges,
    childEdges,
    bounds: computeBounds(nodes, sectionLabels),
    genRows: [],
    genCols,
    sectionLabels,
    fan: null,
  };
}

// =========================================================================
// MODE 4: FAN CHART (240° CONCENTRIC ANCESTOR SUNBURST, UP TO 7 RINGS)
// =========================================================================
const FAN_CENTER_R = 88;
// Carefully calibrated ring intervals [rIn, rOut]:
//   Gen 1-3: tangential text (with upright portrait circles in Gen 1 & 2)
//   Gen 4-7: radial text (generous radial thickness so 128 Gen-7 wedges never overlap!)
const FAN_RING_SPEC = [
  null, // gen 0 is center circle
  { rIn: 94,  rOut: 196, textMode: 'tangential', portraitR: 20 }, // Gen 1 (2)
  { rIn: 198, rOut: 296, textMode: 'tangential', portraitR: 16 }, // Gen 2 (4)
  { rIn: 298, rOut: 392, textMode: 'tangential', portraitR: 0  }, // Gen 3 (8)
  { rIn: 394, rOut: 532, textMode: 'radial',     portraitR: 0  }, // Gen 4 (16)
  { rIn: 534, rOut: 682, textMode: 'radial',     portraitR: 0  }, // Gen 5 (32)
  { rIn: 684, rOut: 838, textMode: 'radial',     portraitR: 0  }, // Gen 6 (64)
  { rIn: 840, rOut: 1002, textMode: 'radial',    portraitR: 0  }, // Gen 7 (128)
];

function layoutFan(graph, focusId, opts) {
  const reqMax = Math.max(1, Math.min(7, opts.maxAnc ?? 6));
  const startAngle = -Math.PI / 2 - (Math.PI * 2) / 3; // -210° (-7π/6)
  const sweep = (Math.PI * 4) / 3;                     // 240°
  const endAngle = startAngle + sweep;                 // +30° (+π/6)

  if (!focusId || !graph.personById.has(focusId)) {
    return {
      kind: 'fan',
      mode: 'fan',
      nodes: [],
      marriageEdges: [],
      childEdges: [],
      bounds: { minX: -400, maxX: 400, minY: -350, maxY: 200 },
      genRows: [],
      genCols: [],
      sectionLabels: [],
      fan: null,
    };
  }

  // Build Ahnentafel slots up to reqMax generations
  // slotsByGen[g] is an array of length 2^g holding personId | null
  const slotsByGen = [[focusId]];
  let deepestKnownGen = 0;

  for (let g = 1; g <= reqMax; g++) {
    const prev = slotsByGen[g - 1];
    const cur = new Array(prev.length * 2).fill(null);
    let anyKnown = false;
    for (let i = 0; i < prev.length; i++) {
      const childId = prev[i];
      if (!childId) continue;
      const pfams = graph.famsAsChild.get(childId) || [];
      if (!pfams.length) continue;
      const { fatherId, motherId } = orderParents(graph, pfams[0].family);
      if (fatherId) { cur[i * 2] = fatherId; anyKnown = true; }
      if (motherId) { cur[i * 2 + 1] = motherId; anyKnown = true; }
    }
    slotsByGen.push(cur);
    if (anyKnown) deepestKnownGen = g;
  }

  // Trim completely empty outer rings beyond max(deepestKnownGen, min(reqMax, 3))
  const numRings = Math.max(Math.min(reqMax, 3), deepestKnownGen);

  const centerNode = {
    key: `fan_0_0_${focusId}`,
    personId: focusId,
    x: 0,
    y: 0,
    gen: 0,
    isFanCenter: true,
    rIn: 0,
    rOut: FAN_CENTER_R,
    hiddenUp: 0,
    hiddenDown: 0,
  };

  const nodes = [centerNode];
  const rings = [];
  const wedges = [];

  for (let g = 1; g <= numRings; g++) {
    const spec = FAN_RING_SPEC[g];
    const slotCount = 1 << g;
    const dTheta = sweep / slotCount;
    const ringWedges = [];
    const curSlots = slotsByGen[g];

    for (let s = 0; s < slotCount; s++) {
      const pid = curSlots[s] || null;
      const a0 = startAngle + s * dTheta;
      const a1 = a0 + dTheta;
      const midA = (a0 + a1) / 2;
      const midR = (spec.rIn + spec.rOut) / 2;
      // Quadrant: 0=Paternal-Paternal, 1=Paternal-Maternal, 2=Maternal-Paternal, 3=Maternal-Maternal
      const quadrant = g === 1 ? (s === 0 ? 0 : 3) : Math.floor((s / slotCount) * 4);
      const side = s < slotCount / 2 ? 'paternal' : 'maternal';

      const w = {
        key: pid ? `fan_${g}_${s}_${pid}` : `fan_empty_${g}_${s}`,
        personId: pid,
        gen: -g,
        ring: g,
        slot: s,
        slotCount,
        quadrant,
        side,
        rIn: spec.rIn,
        rOut: spec.rOut,
        midR,
        a0,
        a1,
        midA,
        textMode: spec.textMode,
        portraitR: spec.portraitR,
        x: Math.cos(midA) * midR,
        y: Math.sin(midA) * midR,
        isFanWedge: true,
        hiddenUp: 0,
        hiddenDown: 0,
      };
      ringWedges.push(w);
      wedges.push(w);
      if (pid) nodes.push(w);
    }

    rings.push({
      gen: g,
      slotCount,
      rIn: spec.rIn,
      rOut: spec.rOut,
      midR: (spec.rIn + spec.rOut) / 2,
      textMode: spec.textMode,
      portraitR: spec.portraitR,
      wedges: ringWedges,
    });
  }

  const maxR = rings.length ? rings[rings.length - 1].rOut : FAN_CENTER_R;
  // Tight bounds for 240° arch (-210° to +30°):
  // Leftmost & rightmost points are at -180° (-maxR) and 0° (+maxR);
  // Topmost is -maxR; bottommost is max(maxR * sin(30°) + 44, FAN_CENTER_R + 48)
  const bounds = {
    minX: -maxR - 46,
    maxX: maxR + 46,
    minY: -maxR - 36,
    maxY: Math.max(maxR * 0.5 + 56, FAN_CENTER_R + 56),
  };

  return {
    kind: 'fan',
    mode: 'fan',
    nodes,
    marriageEdges: [],
    childEdges: [],
    bounds,
    genRows: [],
    genCols: [],
    sectionLabels: [],
    fan: {
      centerNode,
      centerRadius: FAN_CENTER_R,
      startAngle,
      endAngle,
      sweep,
      numRings,
      maxR,
      rings,
      wedges,
    },
  };
}

// =========================================================================
// MODE 5: ANCESTORS ONLY
// =========================================================================
function layoutAncestors(graph, focusId, opts) {
  const maxAnc = opts.maxAnc ?? 10;
  const nodes = [];
  const marriageEdges = [];
  const childEdges = [];
  if (!focusId || !graph.personById.has(focusId)) {
    return { kind: 'cards', mode: 'ancestors', nodes, marriageEdges, childEdges, bounds: computeBounds(nodes), genRows: [], genCols: [], sectionLabels: [], fan: null };
  }
  const focusNode = { key: `focus_${focusId}`, personId: focusId, x: 0, y: 0, gen: 0 };
  nodes.push(focusNode);
  const seen = new Set([focusId]);
  const ancTree = buildAncestorTree(graph, focusId, 0, maxAnc, seen);
  if (ancTree) placeAncestorTree(ancTree, 0, 0, nodes, marriageEdges, childEdges, focusNode);
  assignBusLanes(childEdges);
  computeHiddenBadges(graph, nodes);
  const genSet = [...new Set(nodes.map(n => n.gen))].sort((a, b) => a - b);
  return {
    kind: 'cards',
    mode: 'ancestors',
    nodes,
    marriageEdges,
    childEdges,
    bounds: computeBounds(nodes),
    genRows: genSet.map(g => ({ gen: g, y: g * ROW_H })),
    genCols: [],
    sectionLabels: [],
    fan: null,
  };
}

// =========================================================================
// MODE 6: DESCENDANTS ONLY
// =========================================================================
function layoutDescendants(graph, focusId, opts) {
  const maxDesc = opts.maxDesc ?? 10;
  const nodes = [];
  const marriageEdges = [];
  const childEdges = [];
  if (!focusId || !graph.personById.has(focusId)) {
    return { kind: 'cards', mode: 'descendants', nodes, marriageEdges, childEdges, bounds: computeBounds(nodes), genRows: [], genCols: [], sectionLabels: [], fan: null };
  }
  const seen = new Set();
  const descTree = buildDescendantTree(graph, focusId, 0, maxDesc, seen);
  placeDescendantTree(descTree, -descTree.width / 2, 0, nodes, marriageEdges, childEdges, 0);
  assignBusLanes(childEdges);
  computeHiddenBadges(graph, nodes);
  const genSet = [...new Set(nodes.map(n => n.gen))].sort((a, b) => a - b);
  return {
    kind: 'cards',
    mode: 'descendants',
    nodes,
    marriageEdges,
    childEdges,
    bounds: computeBounds(nodes),
    genRows: genSet.map(g => ({ gen: g, y: g * ROW_H })),
    genCols: [],
    sectionLabels: [],
    fan: null,
  };
}

export function computeLayout(graph, mode, focusId, opts = {}) {
  switch (mode) {
    case 'compass':     return layoutCompass(graph, focusId, opts);
    case 'horizontal':  return layoutHorizontal(graph, focusId, opts);
    case 'fan':         return layoutFan(graph, focusId, opts);
    case 'ancestors':   return layoutAncestors(graph, focusId, opts);
    case 'descendants': return layoutDescendants(graph, focusId, opts);
    case 'hourglass':
    default:            return layoutHourglass(graph, focusId, opts);
  }
}
