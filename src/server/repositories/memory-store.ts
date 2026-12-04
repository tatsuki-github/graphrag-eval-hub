import crypto from 'crypto';
import type { ProposedGraph } from '@/shared/schemas';
import {
  type GraphRepository,
  type GraphTraversalResult,
  type StoredEdge,
  type StoredNode,
  traverseInMemoryGraph,
} from './graph-repository';

export interface MemoryDocument {
  id: string;
  workspaceId: string;
  title: string;
  sourceType: 'faq' | 'garmin';
  contentMd: string;
  status: 'ingesting' | 'pending_approval' | 'ready';
  createdAt: string;
}

export interface MemoryChunk {
  id: string;
  workspaceId: string;
  docId: string;
  chunkIndex: number;
  chunkText: string;
  tokenCount: number;
}

export interface MemoryApproval {
  id: string;
  workspaceId: string;
  docId: string;
  docTitle: string;
  proposedGraphJson: ProposedGraph;
  decision: 'pending' | 'approved' | 'rejected';
  editedGraphJson: ProposedGraph | null;
  decidedBy: string | null;
  decidedAt: string | null;
}

export interface MemoryEvalRun {
  id: string;
  workspaceId: string;
  query: string;
  mode: 'vector' | 'graph';
  provider: string;
  model: string;
  answer: string;
  citationsJson: Array<{ id: string; label: string; snippet: string }>;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  schemaValid: boolean;
  groundedScore: number;
  status: 'completed' | 'aborted' | 'failed';
  createdAt: string;
}

export interface MemoryAuditLog {
  id: string;
  workspaceId: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  metadataJson: Record<string, unknown>;
  createdAt: string;
}

const DEFAULT_WS = 'demo-workspace';

class InMemoryStore implements GraphRepository {
  documents: MemoryDocument[] = [];
  chunks: MemoryChunk[] = [];
  nodes: StoredNode[] = [];
  edges: StoredEdge[] = [];
  approvals: MemoryApproval[] = [];
  evalRuns: MemoryEvalRun[] = [];
  auditLogs: MemoryAuditLog[] = [];
  private seeded = false;

  ensureSeeded(): void {
    if (this.seeded) return;
    this.seeded = true;

    const faqDocId = crypto.randomUUID();
    const garminDocId = crypto.randomUUID();

    this.documents.push(
      {
        id: faqDocId,
        workspaceId: DEFAULT_WS,
        title: 'SaaSセキュリティ＆権限管理ガイド（サンプル）',
        sourceType: 'faq',
        contentMd:
          'EnterpriseプランではSAML SSOとワークスペース単位のテナント分離が必須です。APIアクセスにはWorkspace IDヘッダーと許可リスト検証を適用し、DAST診断基準を満たします。',
        status: 'ready',
        createdAt: new Date().toISOString(),
      },
      {
        id: garminDocId,
        workspaceId: DEFAULT_WS,
        title: 'Garmin週間トレーニング負荷ログ（モック）',
        sourceType: 'garmin',
        contentMd:
          'ポイント練習（1000m×5本）の翌日はHRV低下が見られるため、ジョグ中心のアクティブレストを推奨します。Body Batteryが60未満の場合は高強度インターバルを回避します。',
        status: 'ready',
        createdAt: new Date().toISOString(),
      }
    );

    const c1 = crypto.randomUUID();
    const c2 = crypto.randomUUID();
    this.chunks.push(
      {
        id: c1,
        workspaceId: DEFAULT_WS,
        docId: faqDocId,
        chunkIndex: 0,
        chunkText:
          'EnterpriseプランではSAML SSOとワークスペース単位のテナント分離が必須です。APIアクセスにはWorkspace IDヘッダーと許可リスト検証を適用します。',
        tokenCount: 52,
      },
      {
        id: c2,
        workspaceId: DEFAULT_WS,
        docId: garminDocId,
        chunkIndex: 0,
        chunkText:
          'ポイント練習（1000m×5本）の翌日はHRV低下が見られるため、ジョグ中心のアクティブレストを推奨します。Body Batteryが60未満の場合は高強度を回避します。',
        tokenCount: 56,
      }
    );

    const n1: StoredNode = {
      id: crypto.randomUUID(),
      workspaceId: DEFAULT_WS,
      label: 'Enterpriseプラン',
      nodeType: 'Plan',
      propertiesJson: {},
      sourceChunkId: c1,
    };
    const n2: StoredNode = {
      id: crypto.randomUUID(),
      workspaceId: DEFAULT_WS,
      label: 'SAML SSO',
      nodeType: 'SecurityFeature',
      propertiesJson: {},
      sourceChunkId: c1,
    };
    const n3: StoredNode = {
      id: crypto.randomUUID(),
      workspaceId: DEFAULT_WS,
      label: 'テナント分離',
      nodeType: 'Architecture',
      propertiesJson: {},
      sourceChunkId: c1,
    };
    const n4: StoredNode = {
      id: crypto.randomUUID(),
      workspaceId: DEFAULT_WS,
      label: 'ポイント練習',
      nodeType: 'Workout',
      propertiesJson: {},
      sourceChunkId: c2,
    };
    const n5: StoredNode = {
      id: crypto.randomUUID(),
      workspaceId: DEFAULT_WS,
      label: 'HRV低下',
      nodeType: 'Biometric',
      propertiesJson: {},
      sourceChunkId: c2,
    };
    const n6: StoredNode = {
      id: crypto.randomUUID(),
      workspaceId: DEFAULT_WS,
      label: 'アクティブレスト',
      nodeType: 'Recovery',
      propertiesJson: {},
      sourceChunkId: c2,
    };
    this.nodes.push(n1, n2, n3, n4, n5, n6);

    this.edges.push(
      { id: crypto.randomUUID(), workspaceId: DEFAULT_WS, sourceId: n1.id, targetId: n2.id, relation: 'REQUIRES', weight: 1, docId: faqDocId },
      { id: crypto.randomUUID(), workspaceId: DEFAULT_WS, sourceId: n1.id, targetId: n3.id, relation: 'ENFORCES', weight: 1, docId: faqDocId },
      { id: crypto.randomUUID(), workspaceId: DEFAULT_WS, sourceId: n4.id, targetId: n5.id, relation: 'CAUSES', weight: 0.9, docId: garminDocId },
      { id: crypto.randomUUID(), workspaceId: DEFAULT_WS, sourceId: n5.id, targetId: n6.id, relation: 'RECOMMENDS', weight: 1, docId: garminDocId }
    );
  }

  async traverseFromQuery(
    workspaceId: string,
    query: string,
    maxHops: 1 | 2
  ): Promise<GraphTraversalResult> {
    this.ensureSeeded();
    return traverseInMemoryGraph(this.nodes, this.edges, workspaceId, query, maxHops);
  }

  async upsertApprovedGraph(
    workspaceId: string,
    docId: string,
    graph: ProposedGraph,
    chunkIds: string[]
  ): Promise<{ nodeCount: number; edgeCount: number }> {
    this.ensureSeeded();
    const labelToId = new Map<string, string>();
    for (const existing of this.nodes.filter((n) => n.workspaceId === workspaceId)) {
      labelToId.set(existing.label, existing.id);
    }

    let addedNodes = 0;
    for (const node of graph.nodes) {
      if (!labelToId.has(node.label)) {
        const id = crypto.randomUUID();
        const chunkId =
          node.sourceChunkIndex !== undefined ? chunkIds[node.sourceChunkIndex] ?? null : chunkIds[0] ?? null;
        this.nodes.push({
          id,
          workspaceId,
          label: node.label,
          nodeType: node.nodeType,
          propertiesJson: node.properties,
          sourceChunkId: chunkId,
        });
        labelToId.set(node.label, id);
        addedNodes++;
      }
    }

    let addedEdges = 0;
    for (const edge of graph.edges) {
      const sourceId = labelToId.get(edge.sourceLabel);
      const targetId = labelToId.get(edge.targetLabel);
      if (sourceId && targetId && sourceId !== targetId) {
        this.edges.push({
          id: crypto.randomUUID(),
          workspaceId,
          sourceId,
          targetId,
          relation: edge.relation,
          weight: edge.weight,
          docId,
        });
        addedEdges++;
      }
    }

    return { nodeCount: addedNodes, edgeCount: addedEdges };
  }

  async getWorkspaceGraph(workspaceId: string, docId?: string): Promise<GraphTraversalResult> {
    this.ensureSeeded();
    const wsEdges = this.edges.filter(
      (e) => e.workspaceId === workspaceId && (!docId || e.docId === docId)
    );
    const wsNodes = this.nodes.filter((n) => n.workspaceId === workspaceId);
    return { nodes: wsNodes, edges: wsEdges };
  }
}

export const memoryStore = new InMemoryStore();
