// Privacy-first genealogy connection & blood-lineage analyzer.
// Operates STRICTLY on a pre-filtered visible graph (role-safe persons, families, children).
// Zero external dependencies.

function ordinalEn(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1: return `${n}st`;
    case 2: return `${n}nd`;
    case 3: return `${n}rd`;
    default: return `${n}th`;
  }
}

function removedEn(r) {
  if (r <= 0) return '';
  if (r === 1) return ' once removed';
  if (r === 2) return ' twice removed';
  return ` ${r}× removed`;
}

export function describeBloodRelationship(genA, genB, opts = {}) {
  if (genA === 0 && genB === 0) {
    return { en: 'Same person', nl: 'Zelfde persoon' };
  }

  // Direct ancestor / descendant line
  if (genA === 0 || genB === 0) {
    const d = Math.max(genA, genB);
    if (d === 1) return { en: 'Parent & child', nl: 'Ouder & kind' };
    if (d === 2) return { en: 'Grandparent & grandchild', nl: 'Grootouder & kleinkind' };
    if (d === 3) return { en: 'Great-grandparent & great-grandchild', nl: 'Overgrootouder & achterkleinkind' };
    if (d === 4) return { en: '2× great-grandparent (4 gen.)', nl: 'Betovergrootouder (4 gen.)' };
    if (d === 5) return { en: '3× great-grandparent (5 gen.)', nl: 'Oudouder (5 gen.)' };
    if (d === 6) return { en: '4× great-grandparent (6 gen.)', nl: 'Oudgrootouder (6 gen.)' };
    return {
      en: `${d - 2}× great-grandparent (${d} gen.)`,
      nl: `Rechtstreekse voorouder (${d} generaties)`,
    };
  }

  // Siblings
  if (genA === 1 && genB === 1) {
    if (opts.isHalfSibling) {
      return { en: 'Half-siblings', nl: 'Halfbroer / halfzus' };
    }
    return { en: 'Siblings', nl: 'Broer / zus' };
  }

  // Aunt / Uncle & Niece / Nephew
  const lo = Math.min(genA, genB);
  const hi = Math.max(genA, genB);
  if (lo === 1) {
    if (hi === 2) return { en: 'Aunt / uncle & niece / nephew', nl: 'Oom / tante & neef / nicht' };
    if (hi === 3) return { en: 'Great-aunt / great-uncle', nl: 'Oudoom / oudtante' };
    if (hi === 4) return { en: '2× great-aunt / great-uncle', nl: 'Betoudoom / betoudtante' };
    return {
      en: `${hi - 2}× great-aunt / great-uncle`,
      nl: `Oudoom / oudtante (${hi - 1} gen. verschil)`,
    };
  }

  // Cousins (lo >= 2)
  const degree = lo - 1;
  const removed = hi - lo;
  const en = `${ordinalEn(degree)} cousins${removedEn(removed)}`;

  let nl;
  if (removed === 0) {
    if (degree === 1) nl = 'Neef / nicht (1e graad)';
    else if (degree === 2) nl = 'Achterneef / achternicht';
    else if (degree === 3) nl = 'Achter-achterneef / -nicht (3e graad)';
    else nl = `${degree}e-graads neef / nicht`;
  } else {
    if (degree === 1 && removed === 1) nl = 'Achterneef / achternicht (1 gen. verschil)';
    else nl = `${degree}e-graads neef / nicht (${removed} gen. verschil)`;
  }

  return { en, nl };
}

export function describeShortestPath(steps, graph, bloodMeta = null) {
  const hops = steps.length - 1;
  if (hops <= 0) return { en: 'Same person', nl: 'Zelfde persoon' };

  const edges = steps.slice(1);
  const partnerEdges = edges.filter(s => s.edgeType === 'partner');
  const partnerHops = partnerEdges.length;

  // Single-hop relationships
  if (hops === 1) {
    const e = edges[0];
    if (e.edgeType === 'partner') {
      const fam = graph.familyMap.get(e.viaFamilyId);
      const rt = fam?.relation_type || 'married';
      if (rt === 'divorced') return { en: 'Former spouses', nl: 'Ex-echtgenoten' };
      if (rt === 'married') return { en: 'Spouses', nl: 'Echtgenoten' };
      return { en: 'Partners', nl: 'Partners' };
    }
    if (e.relationship && e.relationship !== 'biological') {
      if (e.relationship === 'adopted') return { en: 'Adoptive parent & child', nl: 'Adoptieouder & kind' };
      if (e.relationship === 'step') return { en: 'Step-parent & child', nl: 'Stiefouder & kind' };
      if (e.relationship === 'foster') return { en: 'Foster parent & child', nl: 'Pleegouder & kind' };
    }
    return { en: 'Parent & child', nl: 'Ouder & kind' };
  }

  // Pure biological blood path (strictly parent* then child*)
  if (bloodMeta?.usesOnlyBlood) {
    return describeBloodRelationship(bloodMeta.upSteps, bloodMeta.downSteps, {
      isHalfSibling: bloodMeta.isHalfSibling,
    });
  }

  // Common 2- and 3-hop family-by-marriage relationships
  const sig = edges.map(e => e.edgeType).join(',');
  if (sig === 'child,parent') {
    return { en: 'Co-parents', nl: 'Mede-ouders' };
  }
  if (sig === 'partner,parent' || sig === 'child,partner') {
    return { en: 'Parent-in-law / child-in-law', nl: 'Schoonouder / schoonkind' };
  }
  if (sig === 'parent,partner' || sig === 'partner,child') {
    return { en: 'Step-parent / step-child', nl: 'Stiefouder / stiefkind' };
  }
  if (sig === 'partner,parent,child' || sig === 'parent,child,partner') {
    return { en: 'Sibling-in-law', nl: 'Zwager / schoonzus' };
  }

  // General descriptive label with hop count + marriage/partnership count
  if (partnerHops > 0) {
    const allPartnersNotMarried = partnerEdges.every(e => {
      const rt = graph.familyMap.get(e.viaFamilyId)?.relation_type;
      return rt && rt !== 'married' && rt !== 'divorced';
    });
    const unionEn = partnerHops === 1
      ? (allPartnersNotMarried ? '1 partnership' : '1 marriage')
      : (allPartnersNotMarried ? `${partnerHops} partnerships` : `${partnerHops} marriages`);
    const unionNl = partnerHops === 1
      ? (allPartnersNotMarried ? '1 relatie' : '1 huwelijk')
      : (allPartnersNotMarried ? `${partnerHops} relaties` : `${partnerHops} huwelijken`);
    return {
      en: `Connected in ${hops} steps via ${unionEn}`,
      nl: `Verbonden in ${hops} stappen via ${unionNl}`,
    };
  }

  return {
    en: `Connected in ${hops} steps`,
    nl: `Verbonden in ${hops} stappen`,
  };
}

function buildVisibleGraph(visibleData) {
  const personMap = new Map();
  for (const p of visibleData.persons) {
    personMap.set(p.id, {
      id: p.id,
      display_name: p.display_name,
      sex: p.sex || 'U',
      birth_year: p.birth_year ?? null,
      death_year: p.death_year ?? null,
      is_living: !!p.is_living,
    });
  }

  const familyMap = new Map();
  const famsByPartner = new Map(); // personId -> [family]
  for (const f of visibleData.families) {
    familyMap.set(f.id, f);
    for (const pid of [f.partner1_id, f.partner2_id]) {
      if (pid != null && personMap.has(pid)) {
        if (!famsByPartner.has(pid)) famsByPartner.set(pid, []);
        famsByPartner.get(pid).push(f);
      }
    }
  }

  const childrenByFam = new Map();
  for (const c of visibleData.children) {
    if (!familyMap.has(c.family_id) || !personMap.has(c.child_id)) continue;
    if (!childrenByFam.has(c.family_id)) childrenByFam.set(c.family_id, []);
    childrenByFam.get(c.family_id).push(c);
  }

  const fullAdj = new Map(); // personId -> [{ to, edgeType, viaFamilyId, relationship }]
  const addFullEdge = (from, edge) => {
    let arr = fullAdj.get(from);
    if (!arr) { arr = []; fullAdj.set(from, arr); }
    arr.push(edge);
  };

  // Biological parent-only DAG for direct blood connections
  const bloodParents = new Map(); // childId -> [{ parentId, viaFamilyId }]
  const bloodParentSeen = new Set();

  for (const f of visibleData.families) {
    const p1 = (f.partner1_id != null && personMap.has(f.partner1_id)) ? f.partner1_id : null;
    const p2 = (f.partner2_id != null && personMap.has(f.partner2_id) && f.partner2_id !== p1) ? f.partner2_id : null;

    if (p1 !== null && p2 !== null) {
      addFullEdge(p1, { to: p2, edgeType: 'partner', viaFamilyId: f.id, relationship: f.relation_type || 'married' });
      addFullEdge(p2, { to: p1, edgeType: 'partner', viaFamilyId: f.id, relationship: f.relation_type || 'married' });
    }

    const famChildren = childrenByFam.get(f.id) || [];
    for (const c of famChildren) {
      const rel = c.relationship || 'biological';
      const isBio = rel === 'biological';
      for (const pid of [p1, p2]) {
        if (pid === null || pid === c.child_id) continue;
        addFullEdge(c.child_id, { to: pid, edgeType: 'parent', viaFamilyId: f.id, relationship: rel });
        addFullEdge(pid, { to: c.child_id, edgeType: 'child', viaFamilyId: f.id, relationship: rel });
        if (isBio) {
          const bk = `${c.child_id}:${pid}`;
          if (!bloodParentSeen.has(bk)) {
            bloodParentSeen.add(bk);
            let arr = bloodParents.get(c.child_id);
            if (!arr) { arr = []; bloodParents.set(c.child_id, arr); }
            arr.push({ parentId: pid, viaFamilyId: f.id });
          }
        }
      }
    }
  }

  // Deterministic ordering on adjacency: biological parent/child first, then partner, then non-bio
  const edgePriority = (e) => {
    if ((e.edgeType === 'parent' || e.edgeType === 'child') && e.relationship === 'biological') return 0;
    if (e.edgeType === 'partner') return 1;
    return 2;
  };
  for (const arr of fullAdj.values()) {
    arr.sort((a, b) => edgePriority(a) - edgePriority(b) || a.viaFamilyId - b.viaFamilyId || a.to - b.to);
  }
  for (const arr of bloodParents.values()) {
    arr.sort((a, b) => a.viaFamilyId - b.viaFamilyId || a.parentId - b.parentId);
  }

  return { personMap, familyMap, famsByPartner, childrenByFam, fullAdj, bloodParents };
}

function getBloodAncestors(graph, startId, cache) {
  if (cache.has(startId)) return cache.get(startId);
  const map = new Map();
  map.set(startId, { gen: 0, path: [{ personId: startId, viaFamilyId: null }] });
  const queue = [startId];
  let qi = 0;
  while (qi < queue.length) {
    const u = queue[qi++];
    const cur = map.get(u);
    const pars = graph.bloodParents.get(u);
    if (!pars) continue;
    for (const { parentId, viaFamilyId } of pars) {
      if (!map.has(parentId)) {
        map.set(parentId, {
          gen: cur.gen + 1,
          path: [...cur.path, { personId: parentId, viaFamilyId }],
        });
        queue.push(parentId);
      }
    }
  }
  cache.set(startId, map);
  return map;
}

function isHalfSiblingCheck(graph, idA, idB, sharedParentCount) {
  if (sharedParentCount !== 1) return false;
  const parsA = graph.bloodParents.get(idA) || [];
  const parsB = graph.bloodParents.get(idB) || [];
  return parsA.length >= 2 && parsB.length >= 2;
}

function findShortestPath(graph, fromId, toId) {
  if (fromId === toId) {
    return {
      hops: 0,
      partnerHops: 0,
      usesOnlyBlood: true,
      sameAsBlood: true,
      label: { en: 'Same person', nl: 'Zelfde persoon' },
      steps: [{ personId: fromId, viaFamilyId: null, edgeType: null, relationship: null }],
    };
  }

  const prev = new Map(); // personId -> { from, edgeType, viaFamilyId, relationship }
  const visited = new Set([fromId]);
  const queue = [fromId];
  let qi = 0;
  let found = false;

  while (qi < queue.length) {
    const u = queue[qi++];
    const edges = graph.fullAdj.get(u);
    if (!edges) continue;
    for (const e of edges) {
      if (visited.has(e.to)) continue;
      visited.add(e.to);
      prev.set(e.to, { from: u, edgeType: e.edgeType, viaFamilyId: e.viaFamilyId, relationship: e.relationship });
      if (e.to === toId) {
        found = true;
        break;
      }
      queue.push(e.to);
    }
    if (found) break;
  }

  if (!found) return null;

  const rev = [];
  let cur = toId;
  while (cur !== fromId) {
    const p = prev.get(cur);
    rev.push({
      personId: cur,
      viaFamilyId: p.viaFamilyId,
      edgeType: p.edgeType,
      relationship: p.relationship,
    });
    cur = p.from;
  }
  rev.push({ personId: fromId, viaFamilyId: null, edgeType: null, relationship: null });
  const steps = rev.reverse();

  // Analyze whether path is a pure biological parent* -> child* blood lineage
  let partnerHops = 0;
  let sawChild = false;
  let usesOnlyBlood = true;
  let upSteps = 0;
  let downSteps = 0;

  for (let i = 1; i < steps.length; i++) {
    const s = steps[i];
    if (s.edgeType === 'partner') {
      partnerHops++;
      usesOnlyBlood = false;
    } else if (s.edgeType === 'parent') {
      if (sawChild || s.relationship !== 'biological') usesOnlyBlood = false;
      else upSteps++;
    } else if (s.edgeType === 'child') {
      if (s.relationship !== 'biological') usesOnlyBlood = false;
      else {
        sawChild = true;
        downSteps++;
      }
    }
  }

  let isHalfSibling = false;
  if (usesOnlyBlood && upSteps === 1 && downSteps === 1) {
    const pA = new Set((graph.bloodParents.get(fromId) || []).map(x => x.parentId));
    const pB = new Set((graph.bloodParents.get(toId) || []).map(x => x.parentId));
    let shared = 0;
    for (const x of pA) if (pB.has(x)) shared++;
    isHalfSibling = isHalfSiblingCheck(graph, fromId, toId, shared);
  }

  return {
    hops: steps.length - 1,
    partnerHops,
    usesOnlyBlood,
    sameAsBlood: false,
    label: describeShortestPath(steps, graph, { usesOnlyBlood, upSteps, downSteps, isHalfSibling }),
    steps,
  };
}

function findBloodConnection(graph, idA, idB, ancCache) {
  const ancA = getBloodAncestors(graph, idA, ancCache);
  const ancB = getBloodAncestors(graph, idB, ancCache);

  const common = [];
  for (const ancId of ancA.keys()) {
    if (ancB.has(ancId)) common.push(ancId);
  }
  if (!common.length) return { connected: false, lcas: [] };

  const commonSet = new Set(common);
  const redundant = new Set();
  for (const c of common) {
    const ancOfC = getBloodAncestors(graph, c, ancCache);
    for (const u of ancOfC.keys()) {
      if (u !== c && commonSet.has(u)) redundant.add(u);
    }
  }

  const minimal = common
    .filter(c => !redundant.has(c))
    .map(c => {
      const a = ancA.get(c);
      const b = ancB.get(c);
      return {
        ancestorId: c,
        genA: a.gen,
        genB: b.gen,
        sum: a.gen + b.gen,
        max: Math.max(a.gen, b.gen),
        diff: Math.abs(a.gen - b.gen),
        pathA: a.path,
        pathB: b.path,
      };
    });

  minimal.sort((x, y) => x.sum - y.sum || x.max - y.max || x.diff - y.diff || x.ancestorId - y.ancestorId);

  const sharedGen1Count = minimal.filter(m => m.genA === 1 && m.genB === 1).length;
  const isHalfSibling = isHalfSiblingCheck(graph, idA, idB, sharedGen1Count);

  const lcas = minimal.slice(0, 3).map(m => ({
    ancestorId: m.ancestorId,
    genA: m.genA,
    genB: m.genB,
    isDirectLine: m.genA === 0 || m.genB === 0,
    label: describeBloodRelationship(m.genA, m.genB, { isHalfSibling }),
    pathA: m.pathA,
    pathB: m.pathB,
  }));

  return { connected: lcas.length > 0, lcas };
}

function findSharedBloodAncestorsAll(graph, ids, ancCache) {
  if (ids.length < 3) return [];
  const maps = ids.map(id => getBloodAncestors(graph, id, ancCache));
  const common = [];
  for (const ancId of maps[0].keys()) {
    if (maps.every(m => m.has(ancId))) common.push(ancId);
  }
  if (!common.length) return [];

  const commonSet = new Set(common);
  const redundant = new Set();
  for (const c of common) {
    const ancOfC = getBloodAncestors(graph, c, ancCache);
    for (const u of ancOfC.keys()) {
      if (u !== c && commonSet.has(u)) redundant.add(u);
    }
  }

  const minimal = common
    .filter(c => !redundant.has(c))
    .map(c => {
      const gens = ids.map((pid, idx) => ({
        personId: pid,
        gen: maps[idx].get(c).gen,
        path: maps[idx].get(c).path,
      }));
      const totalGenerations = gens.reduce((s, g) => s + g.gen, 0);
      const maxGeneration = gens.reduce((m, g) => Math.max(m, g.gen), 0);
      return { ancestorId: c, totalGenerations, maxGeneration, generations: gens };
    });

  minimal.sort((x, y) =>
    x.totalGenerations - y.totalGenerations
    || x.maxGeneration - y.maxGeneration
    || x.ancestorId - y.ancestorId
  );

  return minimal.slice(0, 3);
}

export function analyzeConnections(visibleData, requestedIds) {
  const graph = visibleData._graph || (visibleData._graph = buildVisibleGraph(visibleData));
  const ancCache = new Map();
  const primaryId = requestedIds[0];

  // Pair list: always all (ids[0], ids[i]), plus pairwise when 3 <= ids.length <= 4
  const pairSpecs = [];
  for (let i = 1; i < requestedIds.length; i++) {
    pairSpecs.push({ fromId: primaryId, toId: requestedIds[i], isPrimaryPair: true });
  }
  if (requestedIds.length >= 3 && requestedIds.length <= 4) {
    for (let i = 1; i < requestedIds.length; i++) {
      for (let j = i + 1; j < requestedIds.length; j++) {
        pairSpecs.push({ fromId: requestedIds[i], toId: requestedIds[j], isPrimaryPair: false });
      }
    }
  }

  const pairs = [];
  for (const spec of pairSpecs) {
    const shortestPath = findShortestPath(graph, spec.fromId, spec.toId);
    const bloodConnection = findBloodConnection(graph, spec.fromId, spec.toId, ancCache);
    if (shortestPath && shortestPath.usesOnlyBlood && bloodConnection.connected && bloodConnection.lcas.length > 0) {
      const best = bloodConnection.lcas[0];
      if (shortestPath.hops === best.genA + best.genB) {
        shortestPath.sameAsBlood = true;
      }
    }
    pairs.push({
      fromId: spec.fromId,
      toId: spec.toId,
      isPrimaryPair: spec.isPrimaryPair,
      connected: !!shortestPath,
      shortestPath,
      bloodConnection,
    });
  }

  const sharedBloodAncestorsAll = findSharedBloodAncestorsAll(graph, requestedIds, ancCache);

  // Build deduplicated subgraph sets for merged layout & highlighting
  const shortestPathPersonSet = new Set();
  const shortestPathFamilySet = new Set();
  const shortestPathEdges = [];
  const shortestEdgeSeen = new Set();

  const bloodPathPersonSet = new Set();
  const bloodPathFamilySet = new Set();
  const bloodPathEdges = [];
  const bloodEdgeSeen = new Set();

  const lcaSet = new Set();
  const sharedAllLcaSet = new Set();

  const addBloodPath = (path, isClosest) => {
    if (!path || !path.length) return;
    for (let i = 0; i < path.length; i++) {
      bloodPathPersonSet.add(path[i].personId);
      if (i > 0) {
        const fromId = path[i - 1].personId;
        const toId = path[i].personId;
        const viaFamilyId = path[i].viaFamilyId;
        if (viaFamilyId != null) bloodPathFamilySet.add(viaFamilyId);
        const ek = `${fromId}->${toId}:${viaFamilyId}`;
        if (!bloodEdgeSeen.has(ek)) {
          bloodEdgeSeen.add(ek);
          bloodPathEdges.push({ fromId, toId, viaFamilyId, edgeType: 'parent', isClosest });
        } else if (isClosest) {
          const existing = bloodPathEdges.find(x => x.fromId === fromId && x.toId === toId && x.viaFamilyId === viaFamilyId);
          if (existing) existing.isClosest = true;
        }
      }
    }
  };

  for (const pair of pairs) {
    if (pair.shortestPath) {
      const steps = pair.shortestPath.steps;
      for (let i = 0; i < steps.length; i++) {
        shortestPathPersonSet.add(steps[i].personId);
        if (i > 0) {
          const fromId = steps[i - 1].personId;
          const toId = steps[i].personId;
          const viaFamilyId = steps[i].viaFamilyId;
          const edgeType = steps[i].edgeType;
          if (viaFamilyId != null) shortestPathFamilySet.add(viaFamilyId);
          const ek = `${Math.min(fromId, toId)}-${Math.max(fromId, toId)}:${viaFamilyId}:${edgeType}`;
          if (!shortestEdgeSeen.has(ek)) {
            shortestEdgeSeen.add(ek);
            shortestPathEdges.push({
              fromId,
              toId,
              viaFamilyId,
              edgeType,
              isPrimaryPair: pair.isPrimaryPair,
            });
          }
        }
      }
    }
    if (pair.bloodConnection.connected) {
      const minSum = pair.bloodConnection.lcas[0].genA + pair.bloodConnection.lcas[0].genB;
      for (const lca of pair.bloodConnection.lcas) {
        lcaSet.add(lca.ancestorId);
        const isClosest = (lca.genA + lca.genB) === minSum;
        addBloodPath(lca.pathA, isClosest);
        addBloodPath(lca.pathB, isClosest);
      }
    }
  }

  for (const shared of sharedBloodAncestorsAll) {
    sharedAllLcaSet.add(shared.ancestorId);
    lcaSet.add(shared.ancestorId);
    for (const g of shared.generations) {
      addBloodPath(g.path, true);
    }
  }

  // Build minimal included subgraph (all focus + path nodes + spouses of LCAs & path family couples)
  const includedPersonSet = new Set([
    ...requestedIds,
    ...shortestPathPersonSet,
    ...bloodPathPersonSet,
    ...lcaSet,
  ]);
  const includedFamilySet = new Set([
    ...shortestPathFamilySet,
    ...bloodPathFamilySet,
  ]);

  // Include both partners of any path family & spouses of LCAs so family units render naturally
  for (const fid of [...includedFamilySet]) {
    const f = graph.familyMap.get(fid);
    if (!f) continue;
    if (f.partner1_id != null && graph.personMap.has(f.partner1_id)) includedPersonSet.add(f.partner1_id);
    if (f.partner2_id != null && graph.personMap.has(f.partner2_id)) includedPersonSet.add(f.partner2_id);
  }
  for (const lid of lcaSet) {
    for (const f of graph.famsByPartner.get(lid) || []) {
      const other = f.partner1_id === lid ? f.partner2_id : f.partner1_id;
      // Include spouse if this family is on a blood path OR has visible children in includedPersonSet
      const famKids = graph.childrenByFam.get(f.id) || [];
      const hasIncludedChild = famKids.some(c => includedPersonSet.has(c.child_id));
      if (includedFamilySet.has(f.id) || hasIncludedChild) {
        includedFamilySet.add(f.id);
        if (other != null && graph.personMap.has(other)) includedPersonSet.add(other);
      }
    }
  }

  // Any visible family whose both partners are already included gets its marriage bar included
  for (const f of visibleData.families) {
    if (f.partner1_id != null && f.partner2_id != null
      && includedPersonSet.has(f.partner1_id)
      && includedPersonSet.has(f.partner2_id)) {
      includedFamilySet.add(f.id);
    }
  }

  // Compact person metadata for all included persons
  const persons = {};
  for (const pid of includedPersonSet) {
    const p = graph.personMap.get(pid);
    if (p) persons[String(pid)] = p;
  }

  return {
    ids: requestedIds,
    primaryId,
    persons,
    pairs,
    sharedBloodAncestorsAll,
    subgraph: {
      focusIds: requestedIds,
      shortestPathPersonIds: [...shortestPathPersonSet],
      shortestPathFamilyIds: [...shortestPathFamilySet],
      shortestPathEdges,
      bloodPathPersonIds: [...bloodPathPersonSet],
      bloodPathFamilyIds: [...bloodPathFamilySet],
      bloodPathEdges,
      lcaIds: [...lcaSet],
      sharedAllLcaIds: [...sharedAllLcaSet],
      includedPersonIds: [...includedPersonSet],
      includedFamilyIds: [...includedFamilySet],
    },
  };
}
