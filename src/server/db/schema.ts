import {
  pgTable,
  uuid,
  text,
  integer,
  real,
  numeric,
  boolean,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
  customType,
} from 'drizzle-orm/pg-core';

const vector = customType<{ data: number[]; driverData: string }>({
  dataType() {
    return 'vector(1536)';
  },
  toDriver(value: number[]): string {
    return `[${value.join(',')}]`;
  },
  fromDriver(value: string): number[] {
    return value
      .replace(/^\[|\]$/g, '')
      .split(',')
      .filter(Boolean)
      .map(Number);
  },
});

export const documents = pgTable(
  'documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: text('workspace_id').notNull(),
    title: text('title').notNull(),
    sourceType: text('source_type').$type<'faq' | 'garmin'>().notNull(),
    contentMd: text('content_md').notNull(),
    status: text('status').$type<'ingesting' | 'pending_approval' | 'ready'>().notNull().default('ingesting'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_docs_ws').on(table.workspaceId)]
);

export const docChunks = pgTable(
  'doc_chunks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: text('workspace_id').notNull(),
    docId: uuid('doc_id')
      .references(() => documents.id, { onDelete: 'cascade' })
      .notNull(),
    chunkIndex: integer('chunk_index').notNull(),
    chunkText: text('chunk_text').notNull(),
    embedding: vector('embedding').notNull(),
    tokenCount: integer('token_count').notNull(),
  },
  (table) => [index('idx_chunks_ws').on(table.workspaceId)]
);

export const kgNodes = pgTable(
  'kg_nodes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: text('workspace_id').notNull(),
    label: text('label').notNull(),
    nodeType: text('node_type').notNull(),
    propertiesJson: jsonb('properties_json').$type<Record<string, unknown>>().default({}).notNull(),
    sourceChunkId: uuid('source_chunk_id').references(() => docChunks.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('uq_node_ws_label').on(table.workspaceId, table.label, table.nodeType)]
);

export const kgEdges = pgTable(
  'kg_edges',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: text('workspace_id').notNull(),
    sourceId: uuid('source_id')
      .references(() => kgNodes.id, { onDelete: 'cascade' })
      .notNull(),
    targetId: uuid('target_id')
      .references(() => kgNodes.id, { onDelete: 'cascade' })
      .notNull(),
    relation: text('relation').notNull(),
    weight: real('weight').notNull().default(1),
    docId: uuid('doc_id')
      .references(() => documents.id, { onDelete: 'cascade' })
      .notNull(),
  },
  (table) => [
    index('idx_edges_src').on(table.sourceId),
    index('idx_edges_tgt').on(table.targetId),
  ]
);

export const graphApprovals = pgTable(
  'graph_approvals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: text('workspace_id').notNull(),
    docId: uuid('doc_id')
      .references(() => documents.id, { onDelete: 'cascade' })
      .notNull(),
    proposedGraphJson: jsonb('proposed_graph_json').$type<Record<string, unknown>>().notNull(),
    decision: text('decision').$type<'pending' | 'approved' | 'rejected'>().notNull().default('pending'),
    editedGraphJson: jsonb('edited_graph_json').$type<Record<string, unknown> | null>(),
    decidedBy: text('decided_by'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (table) => [index('idx_approvals_ws_dec').on(table.workspaceId, table.decision)]
);

export const evalRuns = pgTable(
  'eval_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: text('workspace_id').notNull(),
    caseId: text('case_id'),
    query: text('query').notNull(),
    mode: text('mode').$type<'vector' | 'graph'>().notNull(),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    answer: text('answer').notNull(),
    citationsJson: jsonb('citations_json').$type<unknown[]>().default([]).notNull(),
    latencyMs: integer('latency_ms').notNull(),
    inputTokens: integer('input_tokens').notNull(),
    outputTokens: integer('output_tokens').notNull(),
    costUsd: numeric('cost_usd', { precision: 10, scale: 6 }).notNull(),
    schemaValid: boolean('schema_valid').notNull().default(true),
    groundedScore: real('grounded_score').notNull().default(0),
    status: text('status').$type<'completed' | 'aborted' | 'failed'>().notNull().default('completed'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_evals_ws_created').on(table.workspaceId, table.createdAt)]
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: text('workspace_id').notNull(),
    actorId: text('actor_id').notNull(),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id').notNull(),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_audit_ws').on(table.workspaceId, table.createdAt)]
);
