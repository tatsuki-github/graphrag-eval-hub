import crypto from 'crypto';
import { calculateTokenCostUsd, estimateTokenCount, getModelProvider, type SupportedModel } from '../llm/cost';
import { memoryStore, type MemoryEvalRun } from '../../repositories/memory-store';

export interface RagComparisonOutput {
  vectorRun: MemoryEvalRun;
  graphRun: MemoryEvalRun;
}

function scoreTokensOverlap(query: string, text: string): number {
  const tokens = query
    .toLowerCase()
    .split(/[\s、。,.!?！？]+/)
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return 0;
  const lower = text.toLowerCase();
  const matched = tokens.filter((t) => lower.includes(t));
  return matched.length / tokens.length;
}

export async function runVectorVsGraphComparison(params: {
  workspaceId: string;
  query: string;
  model: SupportedModel;
  maxHops: 1 | 2;
  signal?: AbortSignal;
}): Promise<RagComparisonOutput> {
  const { workspaceId, query, model, maxHops, signal } = params;
  memoryStore.ensureSeeded();

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const provider = getModelProvider(model);

  // 1. Vector RAG simulation (keyword/chunk similarity ranking)
  const vStart = performance.now();
  const wsChunks = memoryStore.chunks.filter((c) => c.workspaceId === workspaceId);
  const rankedChunks = wsChunks
    .map((chunk) => ({ chunk, score: scoreTokensOverlap(query, chunk.chunkText) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);

  const vCitations = rankedChunks.map((r) => ({
    id: r.chunk.id,
    label: `Chunk #${r.chunk.chunkIndex}`,
    snippet: r.chunk.chunkText,
  }));

  const vAnswer =
    vCitations.length > 0
      ? `[Vector RAG (${model})] 類似チャンク上位${vCitations.length}件に基づく回答: ${vCitations
          .map((c) => c.snippet)
          .join(' / ')}`
      : `[Vector RAG (${model})] 該当するチャンクが見つかりませんでした。`;

  const vLatency = Math.max(12, Math.round(performance.now() - vStart));
  const vInTokens = estimateTokenCount(query + vCitations.map((c) => c.snippet).join(' '));
  const vOutTokens = estimateTokenCount(vAnswer);

  const vectorRun: MemoryEvalRun = {
    id: crypto.randomUUID(),
    workspaceId,
    query,
    mode: 'vector',
    provider,
    model,
    answer: vAnswer,
    citationsJson: vCitations,
    latencyMs: vLatency,
    inputTokens: vInTokens,
    outputTokens: vOutTokens,
    costUsd: calculateTokenCostUsd(model, vInTokens, vOutTokens),
    schemaValid: true,
    groundedScore: rankedChunks[0] ? Number(Math.min(1, 0.55 + rankedChunks[0].score * 0.4).toFixed(2)) : 0.2,
    status: 'completed',
    createdAt: new Date().toISOString(),
  };

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  // 2. Graph RAG (1-2 hop traversal + source chunk resolution)
  const gStart = performance.now();
  const traversal = await memoryStore.traverseFromQuery(workspaceId, query, maxHops);
  const nodeMap = new Map(traversal.nodes.map((n) => [n.id, n]));

  const gCitations = traversal.edges.map((edge) => {
    const src = nodeMap.get(edge.sourceId)?.label ?? edge.sourceId;
    const tgt = nodeMap.get(edge.targetId)?.label ?? edge.targetId;
    return {
      id: edge.id,
      label: `${src} -[${edge.relation}]-> ${tgt}`,
      snippet: `Hop relation (${edge.relation}) connecting ${src} and ${tgt}`,
    };
  });

  const gAnswer =
    gCitations.length > 0
      ? `[Graph RAG (${model}, ${maxHops}-hop)] グラフ関係パス(${gCitations.length}件)を辿った統合回答: ${gCitations
          .map((c) => c.label)
          .join(' / ')}`
      : `[Graph RAG (${model})] グラフ上の接続ノードが見つかりませんでした。`;

  const gLatency = Math.max(18, Math.round(performance.now() - gStart));
  const gInTokens = estimateTokenCount(query + gCitations.map((c) => c.label).join(' '));
  const gOutTokens = estimateTokenCount(gAnswer);

  const graphRun: MemoryEvalRun = {
    id: crypto.randomUUID(),
    workspaceId,
    query,
    mode: 'graph',
    provider,
    model,
    answer: gAnswer,
    citationsJson: gCitations,
    latencyMs: gLatency,
    inputTokens: gInTokens,
    outputTokens: gOutTokens,
    costUsd: calculateTokenCostUsd(model, gInTokens, gOutTokens),
    schemaValid: true,
    groundedScore: gCitations.length > 0 ? Number(Math.min(1, 0.72 + gCitations.length * 0.07).toFixed(2)) : 0.25,
    status: 'completed',
    createdAt: new Date().toISOString(),
  };

  memoryStore.evalRuns.unshift(graphRun, vectorRun);
  return { vectorRun, graphRun };
}
