import { describe, expect, it } from 'vitest';
import { calculateTokenCostUsd } from '@/server/services/llm/cost';
import { traverseInMemoryGraph, type StoredEdge, type StoredNode } from '@/server/repositories/graph-repository';

describe('Cost Calculation & Multi-tenant Graph Traversal', () => {
  it('calculates USD cost accurately for gpt-4o-mini', () => {
    const cost = calculateTokenCostUsd('gpt-4o-mini', 1000, 500);
    expect(cost).toBe(0.00045);
  });

  it('enforces workspaceId isolation during 2-hop graph traversal', () => {
    const nodes: StoredNode[] = [
      { id: 'n1', workspaceId: 'ws-a', label: 'Enterprise', nodeType: 'Plan', propertiesJson: {}, sourceChunkId: null },
      { id: 'n2', workspaceId: 'ws-a', label: 'SAML', nodeType: 'Auth', propertiesJson: {}, sourceChunkId: null },
      { id: 'n3', workspaceId: 'ws-b', label: 'Enterprise', nodeType: 'Plan', propertiesJson: {}, sourceChunkId: null },
      { id: 'n4', workspaceId: 'ws-b', label: 'SecretNode', nodeType: 'Secret', propertiesJson: {}, sourceChunkId: null },
    ];
    const edges: StoredEdge[] = [
      { id: 'e1', workspaceId: 'ws-a', sourceId: 'n1', targetId: 'n2', relation: 'REQUIRES', weight: 1, docId: 'd1' },
      { id: 'e2', workspaceId: 'ws-b', sourceId: 'n3', targetId: 'n4', relation: 'LEAKS', weight: 1, docId: 'd2' },
    ];

    const res = traverseInMemoryGraph(nodes, edges, 'ws-a', 'Enterprise', 2);
    expect(res.nodes.map((n) => n.id)).toEqual(['n1', 'n2']);
    expect(res.edges.map((e) => e.id)).toEqual(['e1']);
  });
});
