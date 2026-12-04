import { ProposedGraphSchema, type ProposedGraph } from '@/shared/schemas';

/**
 * Extracts a structured knowledge graph from Markdown content.
 * Validates output strictly against ProposedGraphSchema.
 * When no external LLM key is configured, uses deterministic heuristic extraction
 * so local development, demos, and CI tests work without paid API calls.
 */
export function extractProposedGraphDeterministic(
  title: string,
  contentMd: string
): ProposedGraph {
  const sentences = contentMd
    .split(/[。\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);

  const rootLabel = title.slice(0, 40);
  const nodes: ProposedGraph['nodes'] = [
    {
      label: rootLabel,
      nodeType: 'Document',
      properties: { source: 'ingest' },
      sourceChunkIndex: 0,
    },
  ];
  const edges: ProposedGraph['edges'] = [];

  const seenLabels = new Set<string>([rootLabel]);

  for (const [idx, sentence] of sentences.slice(0, 5).entries()) {
    const keywordMatch = sentence.match(/([A-Za-z0-9_-]{3,}|[ァ-ヶー]{3,}|[一-龥]{2,6})/);
    const concept = keywordMatch?.[1] ?? `Concept-${idx + 1}`;
    if (!seenLabels.has(concept)) {
      seenLabels.add(concept);
      nodes.push({
        label: concept,
        nodeType: 'Entity',
        properties: { excerpt: sentence.slice(0, 80) },
        sourceChunkIndex: 0,
      });
      edges.push({
        sourceLabel: rootLabel,
        targetLabel: concept,
        relation: 'MENTIONS',
        weight: 0.9,
      });
    }
  }

  return ProposedGraphSchema.parse({ nodes, edges });
}
