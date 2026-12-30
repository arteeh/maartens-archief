// High-performance family tree layout engines:
//  - hourglass (Geni-style: ancestors up + focus & siblings & spouses + descendants down)
//  - full      (Entire connected forest, layered by generation with couple blocks & lane-routed edges)
//  - ancestors (Tidy upward pedigree from focus person)
//  - descendants (Tidy downward descendant tree from focus person)

export const CARD_W = 228;
export const CARD_H = 82;
export const COUPLE_GAP = 28;
export const SIBLING_GAP = 28;
export const BRANCH_GAP = 54;
export const ROW_H = 166;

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
  // Group horizontal spans by approximate parent/child Y band and assign non-overlapping lanes
  const byBand = new Map();
  for (const edge of childEdges) {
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

function computeBounds(nodes) {
  if (!nodes.length) return { minX: -400, maxX: 400, minY: -300, maxY: 300 };
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const n of nodes) {
    if (n.x - CARD_W / 2 < minX) minX = n.x - CARD_W / 2;
    if (n.x + CARD_W / 2 > maxX) maxX = n.x + CARD_W / 2;
    if (n.y - CARD_H / 2 < minY) minY = n.y - CARD_H / 2;
    if (n.y + CARD_H / 2 > maxY) maxY = n.y + CARD_H / 2;
  }
  return { minX, maxX, minY, maxY };
}

// =========================================================================
// TIDY UPWARD (ANCESTORS) & DOWNWARD (DESCENDANTS) HELPERS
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
    // Position parents nicely above their own subtrees while staying paired!
    let lx = centerX - (CARD_W + COUPLE_GAP) / 2;
    let rx = centerX + (CARD_W + COUPLE_GAP) / 2;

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

  // Row width of person + all spouses laid horizontally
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

  // Place person and spouses horizontally centered around centerX
  const spouses = tree.partnerships.filter(p => p.spouseId);
  const startRowX = centerX - tree.selfRowW / 2 + CARD_W / 2;

  // If 2 spouses: put first on left, hub in center, second on right; else hub on left, spouses right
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

  // Place children subtrees centered beneath centerX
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
    return { nodes, marriageEdges, childEdges, bounds: computeBounds(nodes), genRows: [] };
  }

  // 1. Descendants + focus + spouses
  const seenDesc = new Set();
  const descTree = buildDescendantTree(graph, focusId, 0, maxDesc, seenDesc);
  const focusNode = placeDescendantTree(descTree, -descTree.width / 2, 0, nodes, marriageEdges, childEdges, 0);

  // Measure horizontal extent of gen 0 placed so far (focus + spouses)
  let gen0MinX = Infinity, gen0MaxX = -Infinity;
  for (const n of nodes) {
    if (n.gen === 0) {
      gen0MinX = Math.min(gen0MinX, n.x - CARD_W / 2);
      gen0MaxX = Math.max(gen0MaxX, n.x + CARD_W / 2);
    }
  }

  // 2. Siblings of focus person (placed neatly to the left/right of focus's gen-0 block)
  const siblingNodes = [];
  const pfams = graph.famsAsChild.get(focusId) || [];
  const primaryParentFam = pfams.length ? pfams[0].family : null;
  if (showSiblings && primaryParentFam) {
    const allSibs = (graph.childrenByFam.get(primaryParentFam.id) || []).filter(c => c.child_id !== focusId && !seenDesc.has(c.child_id));
    // Split siblings: older (before focus in birth order) on left, younger on right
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

    // Attach sibling drops onto the primary parent family edge!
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
    nodes,
    marriageEdges,
    childEdges,
    bounds: computeBounds(nodes),
    genRows: genSet.map(g => ({ gen: g, y: g * ROW_H })),
  };
}

// =========================================================================
// MODE 2: ANCESTORS ONLY
// =========================================================================
function layoutAncestors(graph, focusId, opts) {
  const maxAnc = opts.maxAnc ?? 10;
  const nodes = [];
  const marriageEdges = [];
  const childEdges = [];
  if (!focusId || !graph.personById.has(focusId)) {
    return { nodes, marriageEdges, childEdges, bounds: computeBounds(nodes), genRows: [] };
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
    nodes,
    marriageEdges,
    childEdges,
    bounds: computeBounds(nodes),
    genRows: genSet.map(g => ({ gen: g, y: g * ROW_H })),
  };
}

// =========================================================================
// MODE 3: DESCENDANTS ONLY
// =========================================================================
function layoutDescendants(graph, focusId, opts) {
  const maxDesc = opts.maxDesc ?? 10;
  const nodes = [];
  const marriageEdges = [];
  const childEdges = [];
  if (!focusId || !graph.personById.has(focusId)) {
    return { nodes, marriageEdges, childEdges, bounds: computeBounds(nodes), genRows: [] };
  }
  const seen = new Set();
  const descTree = buildDescendantTree(graph, focusId, 0, maxDesc, seen);
  placeDescendantTree(descTree, -descTree.width / 2, 0, nodes, marriageEdges, childEdges, 0);
  assignBusLanes(childEdges);
  computeHiddenBadges(graph, nodes);
  const genSet = [...new Set(nodes.map(n => n.gen))].sort((a, b) => a - b);
  return {
    nodes,
    marriageEdges,
    childEdges,
    bounds: computeBounds(nodes),
    genRows: genSet.map(g => ({ gen: g, y: g * ROW_H })),
  };
}

// =========================================================================
// MODE 4: FULL FOREST (ENTIRE TREE, LAYERED SUGIYAMA + COUPLE BLOCKS)
// =========================================================================
function layoutFullForest(graph, focusId) {
  const nodes = [];
  const marriageEdges = [];
  const childEdges = [];
  if (!graph.persons.length) {
    return { nodes, marriageEdges, childEdges, bounds: computeBounds(nodes), genRows: [] };
  }

  // 1. Assign generations via BFS from focusId (and any other disconnected components)
  const gen = new Map();
  const seeds = [];
  if (focusId && graph.personById.has(focusId)) seeds.push(focusId);
  for (const p of graph.persons) {
    if (p.id !== focusId) seeds.push(p.id);
  }

  for (const seed of seeds) {
    if (gen.has(seed)) continue;
    gen.set(seed, 0);
    const q = [seed];
    while (q.length) {
      const u = q.shift();
      const g = gen.get(u);
      for (const f of graph.famsAsPartner.get(u) || []) {
        const sp = f.partner1_id === u ? f.partner2_id : f.partner1_id;
        if (sp && graph.personById.has(sp) && !gen.has(sp)) {
          gen.set(sp, g);
          q.push(sp);
        }
        for (const ch of graph.childrenByFam.get(f.id) || []) {
          if (!gen.has(ch.child_id)) {
            gen.set(ch.child_id, g + 1);
            q.push(ch.child_id);
          }
        }
      }
      for (const { family } of graph.famsAsChild.get(u) || []) {
        for (const pid of [family.partner1_id, family.partner2_id]) {
          if (pid && graph.personById.has(pid) && !gen.has(pid)) {
            gen.set(pid, g - 1);
            q.push(pid);
          }
        }
        for (const ch of graph.childrenByFam.get(family.id) || []) {
          if (!gen.has(ch.child_id)) {
            gen.set(ch.child_id, g);
            q.push(ch.child_id);
          }
        }
      }
    }
  }

  // Enforce child strictly below parents (bounded passes to handle cycles safely)
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (const f of graph.families) {
      let maxParentG = -Infinity;
      if (f.partner1_id && gen.has(f.partner1_id)) maxParentG = Math.max(maxParentG, gen.get(f.partner1_id));
      if (f.partner2_id && gen.has(f.partner2_id)) maxParentG = Math.max(maxParentG, gen.get(f.partner2_id));
      if (maxParentG === -Infinity) continue;
      for (const ch of graph.childrenByFam.get(f.id) || []) {
        if (gen.get(ch.child_id) <= maxParentG) {
          gen.set(ch.child_id, maxParentG + 1);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  // Re-center generation numbers so focusId is gen 0
  const offsetG = focusId && gen.has(focusId) ? gen.get(focusId) : 0;
  for (const [pid, g] of gen.entries()) {
    gen.set(pid, g - offsetG);
  }

  // 2. Group same-generation partners into atomic horizontal blocks
  const rowsMap = new Map(); // gen -> [personId]
  for (const [pid, g] of gen.entries()) {
    if (!rowsMap.has(g)) rowsMap.set(g, []);
    rowsMap.get(g).push(pid);
  }
  const genList = [...rowsMap.keys()].sort((a, b) => a - b);

  const blockByPerson = new Map();
  const blocksByGen = new Map();

  for (const g of genList) {
    const rowIds = new Set(rowsMap.get(g));
    const visited = new Set();
    const blocks = [];

    // Build adjacency of same-generation spouses
    const spouseAdj = new Map();
    for (const pid of rowIds) {
      spouseAdj.set(pid, []);
      for (const f of graph.famsAsPartner.get(pid) || []) {
        const sp = f.partner1_id === pid ? f.partner2_id : f.partner1_id;
        if (sp && rowIds.has(sp)) {
          spouseAdj.get(pid).push({ sp, fam: f });
        }
      }
    }

    // Order persons deterministically so multi-spouse chains form clean sequences
    for (const pid of rowIds) {
      if (visited.has(pid)) continue;
      // BFS connected spouse component in this row
      const comp = [];
      const q = [pid];
      visited.add(pid);
      while (q.length) {
        const u = q.shift();
        comp.push(u);
        for (const { sp } of spouseAdj.get(u) || []) {
          if (!visited.has(sp)) {
            visited.add(sp);
            q.push(sp);
          }
        }
      }

      // Arrange comp into a linear sequence keeping married pairs adjacent
      let ordered;
      if (comp.length === 1) {
        ordered = comp;
      } else if (comp.length === 2) {
        const pA = graph.personById.get(comp[0]);
        const pB = graph.personById.get(comp[1]);
        ordered = (pA?.sex === 'F' && pB?.sex === 'M') ? [comp[1], comp[0]] : [comp[0], comp[1]];
      } else {
        // Put highest-degree hub in the middle or traverse from degree-1 endpoint
        const endpoints = comp.filter(id => (spouseAdj.get(id)?.length || 0) <= 1);
        const start = endpoints[0] ?? comp[0];
        ordered = [];
        const used = new Set();
        const dfs = (u) => {
          used.add(u);
          ordered.push(u);
          for (const { sp } of spouseAdj.get(u) || []) {
            if (!used.has(sp)) dfs(sp);
          }
        };
        dfs(start);
        for (const u of comp) if (!used.has(u)) ordered.push(u);
      }

      // Primary parent family key for sibling grouping
      let parentFamKey = null;
      let minBirth = 9999;
      for (const id of ordered) {
        const pf = graph.famsAsChild.get(id);
        if (pf && pf.length && parentFamKey === null) parentFamKey = pf[0].family.id;
        const by = graph.personById.get(id)?.birth_year;
        if (by && by < minBirth) minBirth = by;
      }

      const width = ordered.length * CARD_W + (ordered.length - 1) * COUPLE_GAP;
      const block = {
        id: `b_${g}_${blocks.length}`,
        gen: g,
        members: ordered,
        width,
        parentFamKey,
        minBirth,
        x: 0, // center X of block
      };
      blocks.push(block);
      for (const id of ordered) blockByPerson.set(id, block);
    }

    blocksByGen.set(g, blocks);
  }

  // Helper: pack a row tightly around 0
  function packRow(blocks) {
    let cur = 0;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (i > 0) {
        const prev = blocks[i - 1];
        const sameSibs = prev.parentFamKey !== null && prev.parentFamKey === b.parentFamKey;
        cur += sameSibs ? SIBLING_GAP : BRANCH_GAP;
      }
      b.x = cur + b.width / 2;
      cur += b.width;
    }
    const mid = cur / 2;
    for (const b of blocks) b.x -= mid;
  }

  // Initial sort by surname / parentFam / birthYear, then pack
  for (const g of genList) {
    const blocks = blocksByGen.get(g);
    blocks.sort((a, b) => {
      const sa = graph.personById.get(a.members[0])?.surname || '';
      const sb = graph.personById.get(b.members[0])?.surname || '';
      return sa.localeCompare(sb) || a.minBirth - b.minBirth;
    });
    packRow(blocks);
  }

  // Helper: get member X from its block
  function memberX(pid) {
    const b = blockByPerson.get(pid);
    if (!b) return null;
    const idx = b.members.indexOf(pid);
    return (b.x - b.width / 2) + CARD_W / 2 + idx * (CARD_W + COUPLE_GAP);
  }

  // Helper: barycenter of parents or children for a block
  function parentBarycenter(block) {
    let sum = 0, cnt = 0;
    for (const pid of block.members) {
      for (const { family } of graph.famsAsChild.get(pid) || []) {
        for (const p of [family.partner1_id, family.partner2_id]) {
          const px = memberX(p);
          if (px !== null) { sum += px; cnt++; }
        }
      }
    }
    return cnt > 0 ? sum / cnt : null;
  }

  function childBarycenter(block) {
    let sum = 0, cnt = 0;
    for (const pid of block.members) {
      for (const f of graph.famsAsPartner.get(pid) || []) {
        for (const ch of graph.childrenByFam.get(f.id) || []) {
          const cx = memberX(ch.child_id);
          if (cx !== null) { sum += cx; cnt++; }
        }
      }
    }
    return cnt > 0 ? sum / cnt : null;
  }

  // 3. Alternating top-down & bottom-up barycenter crossing minimization
  for (let iter = 0; iter < 6; iter++) {
    // Top-down
    for (let gi = 1; gi < genList.length; gi++) {
      const blocks = blocksByGen.get(genList[gi]);
      for (const b of blocks) {
        const pb = parentBarycenter(b);
        b._key = pb !== null ? pb : b.x;
      }
      blocks.sort((a, b) => a._key - b._key || (a.parentFamKey || 0) - (b.parentFamKey || 0) || a.minBirth - b.minBirth);
      packRow(blocks);
    }
    // Bottom-up
    for (let gi = genList.length - 2; gi >= 0; gi--) {
      const blocks = blocksByGen.get(genList[gi]);
      for (const b of blocks) {
        const cb = childBarycenter(b);
        b._key = cb !== null ? cb : b.x;
      }
      blocks.sort((a, b) => a._key - b._key || a.minBirth - b.minBirth);
      packRow(blocks);
    }
  }

  // 4. Coordinate relaxation (pull blocks toward parents/children while eliminating overlaps!)
  function resolveRowOverlaps(blocks) {
    if (!blocks.length) return;
    // Left-to-right push
    for (let i = 1; i < blocks.length; i++) {
      const prev = blocks[i - 1];
      const cur = blocks[i];
      const gap = (prev.parentFamKey !== null && prev.parentFamKey === cur.parentFamKey) ? SIBLING_GAP : BRANCH_GAP;
      const minX = prev.x + prev.width / 2 + gap + cur.width / 2;
      if (cur.x < minX) cur.x = minX;
    }
    // Center row nicely around its weighted mean to prevent drift
    const firstLeft = blocks[0].x - blocks[0].width / 2;
    const lastRight = blocks[blocks.length - 1].x + blocks[blocks.length - 1].width / 2;
    const shift = (firstLeft + lastRight) / 2;
    // Only soft-recenter if far off
    if (Math.abs(shift) > 400) {
      for (const b of blocks) b.x -= shift * 0.25;
    }
  }

  for (let pass = 0; pass < 8; pass++) {
    // Top-down pull toward parents
    for (let gi = 1; gi < genList.length; gi++) {
      const blocks = blocksByGen.get(genList[gi]);
      for (const b of blocks) {
        const pb = parentBarycenter(b);
        if (pb !== null) b.x = b.x * 0.35 + pb * 0.65;
      }
      resolveRowOverlaps(blocks);
    }
    // Bottom-up pull toward children
    for (let gi = genList.length - 2; gi >= 0; gi--) {
      const blocks = blocksByGen.get(genList[gi]);
      for (const b of blocks) {
        const cb = childBarycenter(b);
        if (cb !== null) b.x = b.x * 0.35 + cb * 0.65;
      }
      resolveRowOverlaps(blocks);
    }
  }

  // Shift entire layout so focusId is at x = 0, y = 0!
  const focusShiftX = (focusId && memberX(focusId) !== null) ? memberX(focusId) : 0;

  // 5. Materialize nodes
  const nodeByPerson = new Map();
  for (const g of genList) {
    const y = g * ROW_H;
    for (const b of blocksByGen.get(g)) {
      const leftEdge = (b.x - b.width / 2) - focusShiftX;
      b.members.forEach((pid, idx) => {
        const x = leftEdge + CARD_W / 2 + idx * (CARD_W + COUPLE_GAP);
        const n = {
          key: `full_${pid}`,
          personId: pid,
          x,
          y,
          gen: g,
          hiddenUp: 0,
          hiddenDown: 0,
        };
        nodes.push(n);
        nodeByPerson.set(pid, n);
      });
    }
  }

  // 6. Materialize marriage & parent->child edges
  for (const f of graph.families) {
    const n1 = f.partner1_id ? nodeByPerson.get(f.partner1_id) : null;
    const n2 = f.partner2_id ? nodeByPerson.get(f.partner2_id) : null;
    let trunkX = null, topY = null;
    const parentIds = [];
    if (n1) parentIds.push(n1.personId);
    if (n2) parentIds.push(n2.personId);

    if (n1 && n2) {
      if (Math.abs(n1.y - n2.y) < 1) {
        const left = n1.x < n2.x ? n1 : n2;
        const right = n1.x < n2.x ? n2 : n1;
        marriageEdges.push({
          familyId: f.id,
          x1: left.x + CARD_W / 2,
          x2: right.x - CARD_W / 2,
          y: left.y,
          relationType: f.relation_type,
          marriageYear: f.marriage_year,
          p1Id: n1.personId,
          p2Id: n2.personId,
          isLong: (right.x - left.x) > (CARD_W + COUPLE_GAP + 20),
        });
        trunkX = (left.x + right.x) / 2;
        topY = left.y;
      } else {
        // Cross-generation marriage!
        marriageEdges.push({
          familyId: f.id,
          x1: n1.x,
          y1: n1.y,
          x2: n2.x,
          y2: n2.y,
          crossGen: true,
          relationType: f.relation_type,
          marriageYear: f.marriage_year,
          p1Id: n1.personId,
          p2Id: n2.personId,
        });
        const lower = n1.y > n2.y ? n1 : n2;
        trunkX = lower.x;
        topY = lower.y + CARD_H / 2;
      }
    } else if (n1 || n2) {
      const only = n1 || n2;
      trunkX = only.x;
      topY = only.y + CARD_H / 2;
    }

    const chList = graph.childrenByFam.get(f.id) || [];
    if (chList.length && trunkX !== null) {
      const children = [];
      let minX = trunkX, maxX = trunkX, minChildTopY = Infinity;
      for (const ch of chList) {
        const cn = nodeByPerson.get(ch.child_id);
        if (!cn) continue;
        const cy = cn.y - CARD_H / 2;
        children.push({ x: cn.x, y: cy, childId: cn.personId, relationship: ch.relationship });
        if (cn.x < minX) minX = cn.x;
        if (cn.x > maxX) maxX = cn.x;
        if (cy < minChildTopY) minChildTopY = cy;
      }
      if (children.length) {
        childEdges.push({
          familyId: f.id,
          parentIds,
          trunkX,
          topY,
          bottomY: minChildTopY,
          children,
          spanMin: minX,
          spanMax: maxX,
        });
      }
    }
  }

  assignBusLanes(childEdges);

  return {
    nodes,
    marriageEdges,
    childEdges,
    bounds: computeBounds(nodes),
    genRows: genList.map(g => ({ gen: g, y: g * ROW_H })),
  };
}

export function computeLayout(graph, mode, focusId, opts = {}) {
  switch (mode) {
    case 'full':        return layoutFullForest(graph, focusId);
    case 'ancestors':   return layoutAncestors(graph, focusId, opts);
    case 'descendants': return layoutDescendants(graph, focusId, opts);
    case 'hourglass':
    default:            return layoutHourglass(graph, focusId, opts);
  }
}
