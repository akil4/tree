// Edit your family members here (id, name, gender: 'Male'|'Female'|'', birthYear, fatherId, motherId, partnerId).
const FAMILY = [
  { id: '1',  name: 'Arthur Vance',  gender: 'Male',   birthYear: 1920, fatherId: null, motherId: null, partnerId: '2' },
  { id: '2',  name: 'Clara Vance',   gender: 'Female', birthYear: 1924, fatherId: null, motherId: null, partnerId: '1' },
  { id: '3',  name: 'Edward Vance',  gender: 'Male',   birthYear: 1948, fatherId: '1',  motherId: '2',  partnerId: '4' },
  { id: '4',  name: 'Helen Brooks',  gender: 'Female', birthYear: 1951, fatherId: null, motherId: null, partnerId: '3' },
  { id: '5',  name: 'George Vance',  gender: 'Male',   birthYear: 1952, fatherId: '1',  motherId: '2',  partnerId: '6' },
  { id: '6',  name: 'Meera Vance',   gender: 'Female', birthYear: 1955, fatherId: null, motherId: null, partnerId: '5' },
  { id: '7',  name: 'David Vance',   gender: 'Male',   birthYear: 1978, fatherId: '3',  motherId: '4',  partnerId: null },
  { id: '8',  name: 'Laura Vance',   gender: 'Female', birthYear: 1980, fatherId: '5',  motherId: '6',  partnerId: null },
  { id: '9',  name: 'Maya Vance',    gender: 'Female', birthYear: 2004, fatherId: '7',  motherId: null, partnerId: null },
  { id: '10', name: 'Noah Vance',    gender: 'Male',   birthYear: 2006, fatherId: '8',  motherId: null, partnerId: null },
];

const norm = (v) => (v == null || String(v).trim() === '' ? null : String(v).trim());
const t = (g, m, f, n) => (g === 'Male' ? m : g === 'Female' ? f : n);
const people = new Map(FAMILY.map((p) => [norm(p.id), { ...p, id: norm(p.id), fatherId: norm(p.fatherId), motherId: norm(p.motherId) }]));
const adj = new Map([...people.keys()].map((id) => [id, []]));

for (const p of people.values()) {
  for (const pid of [p.fatherId, p.motherId]) {
    if (pid && pid !== p.id && people.has(pid)) { adj.get(p.id).push({ to: pid, kind: 'parent' }); adj.get(pid).push({ to: p.id, kind: 'child' }); }
  }
  for (const pid of [p.partnerId].flat().map(norm)) {
    if (pid && pid !== p.id && people.has(pid) && !adj.get(p.id).some((e) => e.to === pid && e.kind === 'partner')) {
      adj.get(p.id).push({ to: pid, kind: 'partner' });
      adj.get(pid).push({ to: p.id, kind: 'partner' });
    }
  }
}

function ancestors(startId) {
  const map = new Map([[startId, { dist: 0, prev: null, side: '' }]]), q = [startId];
  for (const id of q) {
    const cur = map.get(id), p = people.get(id);
    for (const [pid, side] of [[p.fatherId, 'Paternal'], [p.motherId, 'Maternal']]) {
      if (pid && people.has(pid) && !map.has(pid)) { map.set(pid, { dist: cur.dist + 1, prev: id, side: cur.dist ? cur.side : side }); q.push(pid); }
    }
  }
  return map;
}

function findLca(a1, a2) {
  let best = null;
  for (const [id, x] of a1) {
    const y = a2.get(id);
    if (!y) continue;
    const total = x.dist + y.dist, max = Math.max(x.dist, y.dist);
    if (!best || total < best.total || (total === best.total && max < best.max)) best = { id, d1: x.dist, d2: y.dist, side: x.side, total, max };
  }
  return best;
}

function shortestPath(fromId, toId, limit = Infinity) {
  const seen = new Set([fromId]), prev = new Map(), q = [{ id: fromId, d: 0 }];
  for (const { id, d } of q) {
    if (id === toId) { const out = []; for (let c = toId; prev.has(c); c = prev.get(c).from) out.push(prev.get(c)); return out.reverse(); }
    if (d + 1 >= limit) continue;
    for (const e of adj.get(id) || []) if (!seen.has(e.to)) { seen.add(e.to); prev.set(e.to, { from: id, to: e.to, kind: e.kind }); q.push({ id: e.to, d: d + 1 }); }
  }
  return null;
}

function bloodLabel(d1, d2, g, side) {
  const p = (n) => (n > 0 ? 'Great-'.repeat(n) : ''), s = side ? `${side} ` : '';
  if (!d1 && !d2) return 'Self';
  if (!d1) return d2 === 1 ? t(g, 'Son', 'Daughter', 'Child') : p(d2 - 2) + t(g, 'Grandson', 'Granddaughter', 'Grandchild');
  if (!d2) return d1 === 1 ? t(g, 'Father', 'Mother', 'Parent') : s + p(d1 - 2) + t(g, 'Grandfather', 'Grandmother', 'Grandparent');
  if (d1 === 1 && d2 === 1) return t(g, 'Brother', 'Sister', 'Sibling');
  if (d1 === 1) return p(d2 - 2) + t(g, 'Nephew', 'Niece', 'Nibling');
  if (d2 === 1) return s + p(d1 - 2) + t(g, 'Uncle', 'Aunt', 'Aunt/Uncle');
  const deg = Math.min(d1, d2) - 1, rem = Math.abs(d1 - d2);
  const ord = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth'][deg] || `${deg}th`;
  return `${ord} Cousin${rem === 0 ? '' : rem === 1 ? ' Once Removed' : rem === 2 ? ' Twice Removed' : ` ${rem} Times Removed`}`;
}

function mixedLabel(steps) {
  const g = people.get(steps[steps.length - 1].to).gender;
  const sig = steps.map((s) => (s.kind === 'partner' ? 'M' : s.kind[0])).join('');
  const direct = {
    M: t(g, 'Husband', 'Wife', 'Partner'), Mp: t(g, 'Father-in-law', 'Mother-in-law', 'Parent-in-law'),
    cM: t(g, 'Son-in-law', 'Daughter-in-law', 'Child-in-law'), pM: t(g, 'Stepfather', 'Stepmother', 'Stepparent'),
    Mc: t(g, 'Stepson', 'Stepdaughter', 'Stepchild'),
    Mpc: t(g, 'Brother-in-law', 'Sister-in-law', 'Sibling-in-law'), pcM: t(g, 'Brother-in-law', 'Sister-in-law', 'Sibling-in-law'),
  }[sig];
  if (direct) return direct;
  const end = sig.endsWith('M') && !sig.slice(0, -1).includes('M'), start = sig.startsWith('M') && !sig.slice(1).includes('M');
  if (steps.length >= 2 && (end || start)) {
    const lca = findLca(ancestors(end ? steps[0].from : steps[0].to), ancestors(end ? steps[steps.length - 2].to : steps[steps.length - 1].to));
    if (lca) return `${bloodLabel(lca.d1, lca.d2, g, '')} (by marriage)`;
  }
  return 'Relative by marriage';
}

const describe = (steps) => steps.map((s, i) => {
  const fp = people.get(s.from), tp = people.get(s.to);
  const rel = s.kind === 'parent' ? (tp.id === fp.fatherId ? 'father' : 'mother') : s.kind === 'child' ? t(tp.gender, 'son', 'daughter', 'child') : t(tp.gender, 'husband', 'wife', 'partner');
  return `${i ? 'whose' : `${fp.name}'s`} ${rel} is ${tp.name}`;
}).join(', ') + '.';

function findRelationship(fromId, toId) {
  const from = people.get(fromId), to = people.get(toId);
  const result = (label, description, steps, lcaId = null, custom = null) => {
    const gen = new Map([[fromId, 0]]), edges = [];
    let minG = 0;
    for (const s of steps) {
      if (!gen.has(s.to)) { gen.set(s.to, gen.get(s.from) + (s.kind === 'parent' ? -1 : s.kind === 'child' ? 1 : 0)); minG = Math.min(minG, gen.get(s.to)); }
      edges.push({ from: s.kind === 'parent' ? s.to : s.from, to: s.kind === 'parent' ? s.from : s.to, type: s.kind === 'partner' ? 'partner' : 'child' });
    }
    const nodes = custom || [...gen.entries()].map(([id, g]) => ({ ...people.get(id), gen: g - minG, role: id === fromId ? 'target_a' : id === toId ? 'target_b' : id === lcaId ? 'ancestor' : 'lineage' }));
    return { from, to, label, description, nodes, edges };
  };

  if (fromId === toId) return result('Self', `${from.name} is the same person.`, []);
  const a1 = ancestors(fromId), a2 = ancestors(toId), lca = findLca(a1, a2);
  if (lca) {
    const label = bloodLabel(lca.d1, lca.d2, to.gender, lca.side);
    const alt = lca.total > 1 && shortestPath(fromId, toId, lca.total);
    if (alt && alt.some((s) => s.kind === 'partner')) return result(mixedLabel(alt), `${describe(alt)} Also ${label} by blood (via ${people.get(lca.id).name}).`, alt);
    const trace = (a, id) => { const c = []; for (let cur = id; cur !== null; cur = a.get(cur)?.prev ?? null) c.push(cur); return c.reverse(); };
    const up = trace(a1, lca.id), down = trace(a2, lca.id).reverse();
    const steps = [...up.slice(0, -1).map((id, i) => ({ from: id, to: up[i + 1], kind: 'parent' })), ...down.slice(0, -1).map((id, i) => ({ from: id, to: down[i + 1], kind: 'child' }))];
    return result(label, describe(steps), steps, lca.id);
  }
  const mixed = shortestPath(fromId, toId);
  if (mixed) return result(mixedLabel(mixed), describe(mixed), mixed);
  return result('Not connected', `No blood or marriage path connects ${from.name} and ${to.name}.`, [], null, [{ ...from, gen: 0, role: 'target_a' }, { ...to, gen: 0, role: 'target_b' }]);
}

function renderTree(svg, res) {
  svg.replaceChildren();
  const [W, H, HG, VG, PAD] = [184, 70, 32, 50, 24];
  const TAGS = { target_a: 'Person 1', target_b: 'Person 2', ancestor: 'Common Ancestor' };
  const el = (tag, attrs = {}, text = '') => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (text) n.textContent = text; return n; };
  const layer = (items) => { const g = el('g'); g.append(...items); return g; };
  const rows = [];
  for (const n of res.nodes) (rows[n.gen] ||= []).push(n);
  const cols = Math.max(...rows.map((r) => r.length));
  const width = Math.max(440, cols * W + (cols - 1) * HG + PAD * 2), height = rows.length * H + (rows.length - 1) * VG + PAD * 2;
  const pos = new Map();
  rows.forEach((row, g) => { const x0 = (width - (row.length * W + (row.length - 1) * HG)) / 2; row.forEach((n, i) => pos.set(n.id, { ...n, x: x0 + i * (W + HG), y: PAD + g * (H + VG) })); });

  svg.setAttribute('viewBox', `0 0 ${width} ${height}`); svg.setAttribute('width', width); svg.setAttribute('height', height);
  svg.setAttribute('aria-label', `${res.label}. ${res.description}`);

  const edgeEls = [];
  if (res.label === 'Not connected') {
    const [a, b] = res.nodes.map((n) => pos.get(n.id)), y = a.y + H / 2;
    edgeEls.push(el('line', { x1: a.x + W, y1: y, x2: b.x, y2: y, class: 'tree-edge--none' }), el('text', { x: (a.x + W + b.x) / 2, y: y - 8, 'text-anchor': 'middle', 'font-size': 11, class: 'tree-none-label' }, 'No path'));
  }
  for (const e of res.edges) {
    const f = pos.get(e.from), t = pos.get(e.to);
    if (e.type === 'partner') { const [l, r] = f.x <= t.x ? [f, t] : [t, f]; edgeEls.push(el('line', { x1: l.x + W, y1: l.y + H / 2, x2: r.x, y2: l.y + H / 2, class: 'tree-edge--partner' })); }
    else { const [x1, y1, x2, y2] = [f.x + W / 2, f.y + H, t.x + W / 2, t.y], m = (y1 + y2) / 2; edgeEls.push(el('path', { d: `M ${x1} ${y1} C ${x1} ${m}, ${x2} ${m}, ${x2} ${y2}`, class: 'tree-edge--child' })); }
  }
  const nodeEls = [...pos.values()].map((n) => {
    const tag = TAGS[n.role], meta = [n.gender, n.birthYear && `b. ${n.birthYear}`].filter(Boolean).join(' • ');
    return layer([
      el('rect', { x: n.x, y: n.y, width: W, height: H, rx: 10, class: `tree-node tree-node--${n.role}` }),
      tag && el('text', { x: n.x + W / 2, y: n.y + 15, 'text-anchor': 'middle', 'font-size': 10, class: `tree-tag tree-tag--${n.role}` }, tag),
      el('text', { x: n.x + W / 2, y: n.y + (tag ? 38 : 32), 'text-anchor': 'middle', 'font-size': 12.5, class: 'tree-name' }, n.name),
      meta && el('text', { x: n.x + W / 2, y: n.y + H - 10, 'text-anchor': 'middle', 'font-size': 10.5, class: 'tree-meta' }, meta),
    ].filter(Boolean));
  });
  svg.append(layer(edgeEls), layer(nodeEls));
}

const $ = (id) => document.getElementById(id), [selA, selB] = [$('personA'), $('personB')];
for (const p of people.values()) { const txt = `${p.name}${p.birthYear ? ` (b. ${p.birthYear})` : ''}`; selA.add(new Option(txt, p.id)); selB.add(new Option(txt, p.id)); }
selA.value = FAMILY[8]?.id || FAMILY[0]?.id || '';
selB.value = FAMILY[9]?.id || FAMILY[1]?.id || FAMILY[0]?.id || '';

function update() {
  if (!selA.value || !selB.value) return;
  const res = findRelationship(selA.value, selB.value);
  $('contextText').textContent = `${res.to.name} relative to ${res.from.name}:`;
  $('relationLabel').textContent = res.label;
  $('relationDescription').textContent = res.description;
  renderTree($('treeSvg'), res);
}

selA.addEventListener('change', update);
selB.addEventListener('change', update);
$('swapBtn').addEventListener('click', () => { [selA.value, selB.value] = [selB.value, selA.value]; update(); });
update();
