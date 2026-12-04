import { describe, expect, it } from 'vitest';
import { IngestDocumentRequestSchema, ProposedGraphSchema } from '@/shared/schemas';

describe('Shared Zod Schemas', () => {
  it('rejects self-loop edges in ProposedGraphSchema', () => {
    const result = ProposedGraphSchema.safeParse({
      nodes: [{ label: 'NodeA', nodeType: 'Entity', properties: {} }],
      edges: [{ sourceLabel: 'NodeA', targetLabel: 'NodeA', relation: 'SELF', weight: 1 }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects ingest request with missing workspaceId or short content', () => {
    const result = IngestDocumentRequestSchema.safeParse({
      workspaceId: '',
      title: 'Test',
      sourceType: 'faq',
      contentMd: 'short',
    });
    expect(result.success).toBe(false);
  });
});
