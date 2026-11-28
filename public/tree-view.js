const SVG_NS = 'http://www.w3.org/2000/svg';

export const NODE_W = 196;
export const NODE_H = 78;
const H_GAP = 40;
const V_GAP = 64;
const PAD_X = 36;
const PAD_Y = 32;
const MIN_CANVAS_W = 460;

const MAX_LINE = 22;
const ROLE_TAG_Y = 16;
const NAME_Y_TAGGED_1 = 41;
const NAME_Y_TAGGED_2 = 34;
const NAME_Y_PLAIN_1 = 33;
const NAME_Y_PLAIN_2 = 26;
const NAME_LINE_HEIGHT = 15;
const META_BOTTOM_PAD = 11;
const NO_PATH_LABEL_OFFSET = 8;

const FONT_SIZE_TAG = 10;
const FONT_SIZE_NAME = 12.5;
const FONT_SIZE_META = 10.5;
const FONT_SIZE_NO_PATH = 11;

const ROLE_TAGS = Object.freeze({
  target_a: 'Person 1',
  target_b: 'Person 2',
  ancestor: 'Common Ancestor',
  lineage: '',
});

function el(tag, attrs = {}, text = '') {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (text) node.textContent = text;
  return node;
}

function clip(str) {
  return str.length > MAX_LINE ? `${str.slice(0, MAX_LINE - 1)}…` : str;
}

/**
 * Splits a person's full name into at most two lines of up to 22 characters without reordering words.
 *
 * @param {string} name
 * @returns {string[]}
 */
export function splitNameLines(name) {
  if (name.length <= MAX_LINE) return [name];
  const words = name.split(/\s+/);
  let line1 = '';
  let i = 0;
  while (i < words.length) {
    const next = line1 ? `${line1} ${words[i]}` : words[i];
    if (next.length > MAX_LINE) break;
    line1 = next;
    i++;
  }
  if (!line1) {
    line1 = words[0];
    i = 1;
  }
  const line2 = words.slice(i).join(' ');
  return line2 ? [clip(line1), clip(line2)] : [clip(line1)];
}

function averageParentX(id, parentsOf, pos) {
  const parents = (parentsOf.get(id) || []).map((pid) => pos.get(pid)).filter(Boolean);
  if (parents.length === 0) return null;
  return parents.reduce((sum, p) => sum + p.x, 0) / parents.length;
}

function groupPartners(row, partnersOf) {
  const rowById = new Map(row.map((n) => [n.id, n]));
  const placed = new Set();
  const out = [];
  for (const node of row) {
    if (placed.has(node.id)) continue;
    out.push(node);
    placed.add(node.id);
    for (const pid of partnersOf.get(node.id) || []) {
      const partner = rowById.get(pid);
      if (partner && !placed.has(pid)) {
        out.push(partner);
        placed.add(pid);
      }
    }
  }
  return out;
}

/**
 * Computes deterministic generation-tiered positions with adjacent same-generation partners.
 *
 * @param {Array<{ id: string, name: string, generation: number, role: string }>} nodes
 * @param {Array<{ from: string, to: string, type: 'child'|'partner' }>} edges
 * @returns {{ pos: Map<string, object>, totalWidth: number, totalHeight: number }}
 */
export function layoutTree(nodes, edges) {
  const byGen = new Map();
  let maxGen = 0;

  nodes.forEach((n, idx) => {
    const g = n.generation || 0;
    if (g > maxGen) maxGen = g;
    if (!byGen.has(g)) byGen.set(g, []);
    byGen.get(g).push({ ...n, origIdx: idx });
  });

  const parentsOf = new Map();
  const partnersOf = new Map();
  for (const edge of edges) {
    if (edge.type === 'child') {
      if (!parentsOf.has(edge.to)) parentsOf.set(edge.to, []);
      parentsOf.get(edge.to).push(edge.from);
    } else if (edge.type === 'partner') {
      if (!partnersOf.has(edge.from)) partnersOf.set(edge.from, []);
      if (!partnersOf.has(edge.to)) partnersOf.set(edge.to, []);
      partnersOf.get(edge.from).push(edge.to);
      partnersOf.get(edge.to).push(edge.from);
    }
  }

  let maxCols = 1;
  for (const list of byGen.values()) {
    if (list.length > maxCols) maxCols = list.length;
  }

  const totalWidth = Math.max(MIN_CANVAS_W, maxCols * NODE_W + (maxCols - 1) * H_GAP + PAD_X * 2);
  const totalHeight = (maxGen + 1) * NODE_H + maxGen * V_GAP + PAD_Y * 2;
  const pos = new Map();

  for (let g = 0; g <= maxGen; g++) {
    const row = [...(byGen.get(g) || [])];
    if (g > 0) {
      const anchorById = new Map();
      for (const node of row) {
        anchorById.set(node.id, averageParentX(node.id, parentsOf, pos) ?? Infinity);
      }
      row.sort((a, b) => {
        const ax = anchorById.get(a.id);
        const bx = anchorById.get(b.id);
        if (ax !== bx) return ax - bx;
        return a.origIdx - b.origIdx;
      });
    }

    const orderedRow = groupPartners(row, partnersOf);
    const rowWidth = orderedRow.length * NODE_W + (orderedRow.length - 1) * H_GAP;
    const startX = (totalWidth - rowWidth) / 2;
    const y = PAD_Y + g * (NODE_H + V_GAP);

    orderedRow.forEach((node, i) => {
      pos.set(node.id, {
        ...node,
        x: startX + i * (NODE_W + H_GAP),
        y,
      });
    });
  }

  return { pos, totalWidth, totalHeight };
}

/**
 * Renders the focused kinship tree inside the target SVG element.
 *
 * @param {SVGSVGElement} svgEl
 * @param {object} result
 */
export function renderFocusedTree(svgEl, result) {
  svgEl.replaceChildren();
  const { pos, totalWidth, totalHeight } = layoutTree(result.treeNodes, result.treeEdges);

  svgEl.setAttribute('role', 'img');
  svgEl.setAttribute('aria-label', `${result.relationshipLabel}. ${result.description}`);
  svgEl.setAttribute('viewBox', `0 0 ${totalWidth} ${totalHeight}`);
  svgEl.setAttribute('width', String(totalWidth));
  svgEl.setAttribute('height', String(totalHeight));

  const edgeLayer = el('g');
  const nodeLayer = el('g');

  if (result.relationshipLabel === 'Not connected' && result.treeNodes.length === 2) {
    const a = pos.get(result.treeNodes[0].id);
    const b = pos.get(result.treeNodes[1].id);
    if (a && b) {
      const y = a.y + NODE_H / 2;
      edgeLayer.appendChild(
        el('line', {
          x1: a.x + NODE_W,
          y1: y,
          x2: b.x,
          y2: y,
          class: 'tree-edge--no-path',
        })
      );
      edgeLayer.appendChild(
        el(
          'text',
          {
            x: (a.x + NODE_W + b.x) / 2,
            y: y - NO_PATH_LABEL_OFFSET,
            'text-anchor': 'middle',
            'font-size': FONT_SIZE_NO_PATH,
            class: 'tree-no-path-label',
          },
          'No path'
        )
      );
    }
  }

  for (const edge of result.treeEdges) {
    const from = pos.get(edge.from);
    const to = pos.get(edge.to);
    if (!from || !to) continue;

    if (edge.type === 'partner') {
      const left = from.x <= to.x ? from : to;
      const right = from.x <= to.x ? to : from;
      const y = left.y + NODE_H / 2;
      edgeLayer.appendChild(
        el('line', {
          x1: left.x + NODE_W,
          y1: y,
          x2: right.x,
          y2: y,
          class: 'tree-edge--partner',
        })
      );
    } else {
      const x1 = from.x + NODE_W / 2;
      const y1 = from.y + NODE_H;
      const x2 = to.x + NODE_W / 2;
      const y2 = to.y;
      const midY = (y1 + y2) / 2;
      edgeLayer.appendChild(
        el('path', {
          d: `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`,
          class: 'tree-edge--child',
        })
      );
    }
  }

  for (const node of pos.values()) {
    const role = ROLE_TAGS[node.role] !== undefined ? node.role : 'lineage';
    const tagText = ROLE_TAGS[role];
    const g = el('g');

    g.appendChild(el('title', {}, node.name));

    g.appendChild(
      el('rect', {
        x: node.x,
        y: node.y,
        width: NODE_W,
        height: NODE_H,
        rx: 10,
        class: `tree-node tree-node--${role}`,
      })
    );

    if (tagText) {
      g.appendChild(
        el(
          'text',
          {
            x: node.x + NODE_W / 2,
            y: node.y + ROLE_TAG_Y,
            'text-anchor': 'middle',
            'font-size': FONT_SIZE_TAG,
            class: `tree-node-tag tree-node-tag--${role}`,
          },
          tagText
        )
      );
    }

    const lines = splitNameLines(node.name);
    const nameBaseY = tagText
      ? (lines.length === 1 ? NAME_Y_TAGGED_1 : NAME_Y_TAGGED_2)
      : (lines.length === 1 ? NAME_Y_PLAIN_1 : NAME_Y_PLAIN_2);

    lines.forEach((line, idx) => {
      g.appendChild(
        el(
          'text',
          {
            x: node.x + NODE_W / 2,
            y: node.y + nameBaseY + idx * NAME_LINE_HEIGHT,
            'text-anchor': 'middle',
            'font-size': FONT_SIZE_NAME,
            class: 'tree-node-name',
          },
          line
        )
      );
    });

    const subParts = [];
    if (node.gender) subParts.push(node.gender);
    if (node.birthYear) subParts.push(`b. ${node.birthYear}`);

    if (subParts.length > 0) {
      g.appendChild(
        el(
          'text',
          {
            x: node.x + NODE_W / 2,
            y: node.y + NODE_H - META_BOTTOM_PAD,
            'text-anchor': 'middle',
            'font-size': FONT_SIZE_META,
            class: 'tree-node-meta',
          },
          subParts.join(' • ')
        )
      );
    }

    nodeLayer.appendChild(g);
  }

  svgEl.append(edgeLayer, nodeLayer);
}
