import type { ProposedGraph } from '@/shared/schemas';

export interface StoredNode {
  id: string;
  workspaceId: string;
  label: string;
  nodeType: string;
  propertiesJson: Record<string, unknown>;
  sourceChunkId: string | null;
}

export interface StoredEdge {
  id: string;
  workspaceId: string;
  sourceId: string;
  targetId: string;
  relation: string;
  weight: number;
  docId: string;
}

export interface GraphTraversalResult {
  nodes: StoredNode[];
  edges: StoredEdge[];
}

export interface GraphRepository {
  traverseFromQuery(
    workspaceId: string,
    query: string,
    maxHops: 1 | 2
  ): Promise<GraphTraversalResult>;
  upsertApprovedGraph(
    workspaceId: string,
    docId: string,
    graph: ProposedGraph,
    chunkIds: string[]
  ): Promise<{ nodeCount: number; edgeCount: number }>;
  getWorkspaceGraph(workspaceId: string, docId?: string): Promise<GraphTraversalResult>;
}

export function traverseInMemoryGraph(
  allNodes: StoredNode[],
  allEdges: StoredEdge[],
  workspaceId: string,
  query: string,
  maxHops: 1 | 2
): GraphTraversalResult {
  const wsNodes = allNodes.filter((n) => n.workspaceId === workspaceId);
  const wsEdges = allEdges.filter((e) => e.workspaceId === workspaceId);

  const tokens = query
    .toLowerCase()
    .split(/[\s、。,.!?！？]+/)
    .filter((t) => t.length >= 2);

  const seedNodes = wsNodes.filter((n) => {
    const label = n.label.toLowerCase();
    return tokens.some((tok) => label.includes(tok) || tok.includes(label));
  });

  const visitedNodeIds = new Set<string>(seedNodes.map((n) => n.id));
  const collectedEdges = new Map<string, StoredEdge>();

  let frontier = new Set<string>(visitedNodeIds);
  for (let hop = 0; hop < maxHops; hop++) {
    const nextFrontier = new Set<string>();
    for (const edge of wsEdges) {
      if (frontier.has(edge.sourceId) || frontier.has(edge.targetId)) {
        collectedEdges.set(edge.id, edge);
        if (!visitedNodeIds.has(edge.sourceId)) {
          visitedNodeIds.add(edge.sourceId);
          nextFrontier.add(edge.sourceId);
        }
        if (!visitedNodeIds.has(edge.targetId)) {
          visitedNodeIds.add(edge.targetId);
          nextFrontier.add(edge.targetId);
        }
      }
    }
    frontier = nextFrontier;
    if (frontier.size === 0) break;
  }

  return {
    nodes: wsNodes.filter((n) => visitedNodeIds.has(n.id)),
    edges: Array.from(collectedEdges.values()),
  };
}
