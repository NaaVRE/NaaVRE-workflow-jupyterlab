import { hasDirectedCycle } from './chart';

function createGraph(edges: Array<[string, string]>): {
  nodes: Record<string, unknown>;
  links: Record<string, { from: { nodeId: string }; to: { nodeId?: string } }>;
} {
  const nodes = Object.fromEntries(
    Array.from(new Set(edges.flatMap(([from, to]) => [from, to]))).map(id => [
      id,
      {}
    ])
  );
  const links = Object.fromEntries(
    edges.map(([from, to], index) => [
      `link-${index}`,
      { from: { nodeId: from }, to: { nodeId: to } }
    ])
  );
  return { nodes, links };
}

describe('hasDirectedCycle', () => {
  test('detects a directed cycle', () => {
    expect(
      hasDirectedCycle(
        createGraph([
          ['a', 'b'],
          ['b', 'c'],
          ['c', 'a']
        ])
      )
    ).toBe(true);
  });

  test('does not treat a directed acyclic graph as cyclic', () => {
    expect(
      hasDirectedCycle(
        createGraph([
          ['a', 'b'],
          ['a', 'c'],
          ['b', 'd'],
          ['c', 'd']
        ])
      )
    ).toBe(false);
  });

  test('ignores incomplete links and detects a cycle in disconnected nodes', () => {
    expect(
      hasDirectedCycle({
        ...createGraph([
          ['a', 'b'],
          ['b', 'a']
        ]),
        links: {
          incomplete: { from: { nodeId: 'outside' }, to: {} }
        }
      })
    ).toBe(false);

    expect(
      hasDirectedCycle(
        createGraph([
          ['a', 'b'],
          ['c', 'd'],
          ['d', 'c']
        ])
      )
    ).toBe(true);
  });
});
