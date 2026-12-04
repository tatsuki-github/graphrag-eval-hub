import { z } from 'zod';

export const WorkspaceIdSchema = z
  .string()
  .trim()
  .min(1, 'workspaceId is required')
  .max(64, 'workspaceId must be <= 64 characters');

export const SourceTypeSchema = z.enum(['faq', 'garmin']);

export const GraphNodeInputSchema = z.object({
  label: z.string().trim().min(1).max(120),
  nodeType: z.string().trim().min(1).max(60),
  properties: z.record(z.unknown()).default({}),
  sourceChunkIndex: z.number().int().nonnegative().optional(),
});

export const GraphEdgeInputSchema = z
  .object({
    sourceLabel: z.string().trim().min(1).max(120),
    targetLabel: z.string().trim().min(1).max(120),
    relation: z.string().trim().min(1).max(80),
    weight: z.number().min(0).max(1).default(1),
  })
  .refine((edge) => edge.sourceLabel !== edge.targetLabel, {
    message: 'Self-loop edges are not allowed',
  });

export const ProposedGraphSchema = z.object({
  nodes: z.array(GraphNodeInputSchema).min(1).max(100),
  edges: z.array(GraphEdgeInputSchema).max(200),
});

export const IngestDocumentRequestSchema = z.object({
  workspaceId: WorkspaceIdSchema,
  title: z.string().trim().min(1, 'Title is required').max(200),
  sourceType: SourceTypeSchema,
  contentMd: z.string().trim().min(10, 'Content must be at least 10 characters').max(50000),
});

export const DecideApprovalRequestSchema = z.object({
  workspaceId: WorkspaceIdSchema,
  decision: z.enum(['approved', 'rejected']),
  decidedBy: z.string().trim().min(1).max(80).default('reviewer'),
  editedGraph: ProposedGraphSchema.optional(),
});

export const EvalCompareRequestSchema = z.object({
  workspaceId: WorkspaceIdSchema,
  query: z.string().trim().min(1, 'Query is required').max(2000),
  model: z.enum(['gpt-4o-mini', 'claude-3-5-haiku', 'gemini-2.5-flash']).default('gpt-4o-mini'),
  maxHops: z.union([z.literal(1), z.literal(2)]).default(2),
});

export type ProposedGraph = z.infer<typeof ProposedGraphSchema>;
export type IngestDocumentRequest = z.infer<typeof IngestDocumentRequestSchema>;
export type DecideApprovalRequest = z.infer<typeof DecideApprovalRequestSchema>;
export type EvalCompareRequest = z.infer<typeof EvalCompareRequestSchema>;
