import test from 'node:test';
import assert from 'node:assert/strict';
import { splitNameLines, layoutTree, NODE_W } from '../public/tree-view.js';

test('splitNameLines preserves word order on overflow and clips with ellipsis', () => {
  assert.deepEqual(splitNameLines('Noah Miller'), ['Noah Miller']);

  // Middle word exceeds MAX_LINE: trailing short word must NOT jump back onto line 1
  assert.deepEqual(
    splitNameLines('Christopher Alexanderson Lee'),
    ['Christopher', 'Alexanderson Lee']
  );

  // Oversized first word clips on line 1 while preserving remaining words on line 2
  assert.deepEqual(
    splitNameLines('Supercalifragilisticexpialidocious Smith'),
    ['Supercalifragilistice…', 'Smith']
  );

  // Oversized second line clips at 22 chars with ellipsis
  const longSecond = splitNameLines('Arthur Vance Montgomeryellingtonshire');
  assert.equal(longSecond[0], 'Arthur Vance');
  assert.equal(longSecond[1], 'Montgomeryellingtonsh…');
  assert.equal(longSecond[1].length, 22);
});

test('layoutTree keeps same-generation partners adjacent and rows overlap-free', () => {
  // Row 0 has P1, UNRELATED, P2 (partner of P1); row 1 has C1, C2, PARTNER_OF_C1
  const nodes = [
    { id: 'P1', name: 'Partner One', generation: 0, role: 'ancestor' },
    { id: 'U0', name: 'Unrelated Zero', generation: 0, role: 'lineage' },
    { id: 'P2', name: 'Partner Two', generation: 0, role: 'lineage' },
    { id: 'C1', name: 'Child One', generation: 1, role: 'target_a' },
    { id: 'C2', name: 'Child Two', generation: 1, role: 'lineage' },
    { id: 'C1P', name: 'Child One Spouse', generation: 1, role: 'target_b' },
  ];
  const edges = [
    { from: 'P1', to: 'P2', type: 'partner' },
    { from: 'P1', to: 'C1', type: 'child' },
    { from: 'U0', to: 'C2', type: 'child' },
    { from: 'C1', to: 'C1P', type: 'partner' },
  ];

  const { pos } = layoutTree(nodes, edges);

  // Partners sit adjacent in both row 0 and row 1
  const row0 = ['P1', 'U0', 'P2'].map((id) => pos.get(id)).sort((a, b) => a.x - b.x);
  assert.equal(Math.abs(row0.findIndex((n) => n.id === 'P1') - row0.findIndex((n) => n.id === 'P2')), 1);

  const row1 = ['C1', 'C2', 'C1P'].map((id) => pos.get(id)).sort((a, b) => a.x - b.x);
  assert.equal(Math.abs(row1.findIndex((n) => n.id === 'C1') - row1.findIndex((n) => n.id === 'C1P')), 1);

  // No overlapping boxes in any row
  for (const row of [row0, row1]) {
    for (let i = 0; i < row.length - 1; i++) {
      assert.ok(row[i + 1].x >= row[i].x + NODE_W);
    }
  }
});

test('layoutTree sorts mixed anchored and unanchored nodes transitively', () => {
  // Parents ordered so L is left of R; in row 1 input order is [childOfR, unanchored, childOfL]
  const nodes = [
    { id: 'L', name: 'Left Parent', generation: 0, role: 'lineage' },
    { id: 'R', name: 'Right Parent', generation: 0, role: 'lineage' },
    { id: 'CR', name: 'Child Of Right', generation: 1, role: 'target_b' },
    { id: 'UN', name: 'Unanchored Node', generation: 1, role: 'lineage' },
    { id: 'CL', name: 'Child Of Left', generation: 1, role: 'target_a' },
  ];
  const edges = [
    { from: 'L', to: 'CL', type: 'child' },
    { from: 'R', to: 'CR', type: 'child' },
  ];

  const { pos } = layoutTree(nodes, edges);
  assert.ok(pos.get('CL').x < pos.get('CR').x);
  assert.ok(pos.get('CR').x < pos.get('UN').x);
});
