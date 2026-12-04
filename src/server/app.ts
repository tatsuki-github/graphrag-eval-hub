import crypto from 'crypto';
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import {
  DecideApprovalRequestSchema,
  EvalCompareRequestSchema,
  IngestDocumentRequestSchema,
  WorkspaceIdSchema,
} from '@/shared/schemas';
import { memoryStore } from './repositories/memory-store';
import { chunkMarkdown } from './services/rag/chunker';
import { extractProposedGraphDeterministic } from './services/rag/extractor';
import { runVectorVsGraphComparison } from './services/rag/evaluator';
import { checkRateLimit } from './middleware/rate-limit';

export const app = new Hono().basePath('/api');

app.get('/health', (c) => {
  return c.json({ ok: true, timestamp: new Date().toISOString() });
});

app.post('/documents/ingest', async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  const parsed = IngestDocumentRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.flatten() }, 400);
  }

  const { workspaceId, title, sourceType, contentMd } = parsed.data;
  if (!checkRateLimit(`ingest:${workspaceId}`, 20, 60_000)) {
    return c.json({ error: 'Rate limit exceeded' }, 429);
  }

  memoryStore.ensureSeeded();
  const docId = crypto.randomUUID();
  const chunks = chunkMarkdown(contentMd);

  memoryStore.documents.unshift({
    id: docId,
    workspaceId,
    title,
    sourceType,
    contentMd,
    status: 'pending_approval',
    createdAt: new Date().toISOString(),
  });

  for (const chunk of chunks) {
    memoryStore.chunks.push({
      id: crypto.randomUUID(),
      workspaceId,
      docId,
      chunkIndex: chunk.index,
      chunkText: chunk.text,
      tokenCount: chunk.tokenCount,
    });
  }

  const proposedGraph = extractProposedGraphDeterministic(title, contentMd);
  const approvalId = crypto.randomUUID();

  memoryStore.approvals.unshift({
    id: approvalId,
    workspaceId,
    docId,
    docTitle: title,
    proposedGraphJson: proposedGraph,
    decision: 'pending',
    editedGraphJson: null,
    decidedBy: null,
    decidedAt: null,
  });

  memoryStore.auditLogs.unshift({
    id: crypto.randomUUID(),
    workspaceId,
    actorId: 'system',
    action: 'DOCUMENT_INGESTED_PENDING_APPROVAL',
    resourceType: 'graph_approval',
    resourceId: approvalId,
    metadataJson: { docId, title, chunkCount: chunks.length },
    createdAt: new Date().toISOString(),
  });

  return c.json({ docId, approvalId, status: 'pending_approval', proposedGraph }, 201);
});

app.get('/graph/approvals', (c) => {
  const wsParsed = WorkspaceIdSchema.safeParse(c.req.query('workspaceId') ?? 'demo-workspace');
  if (!wsParsed.success) {
    return c.json({ error: 'Invalid workspaceId' }, 400);
  }
  const decision = c.req.query('decision');
  memoryStore.ensureSeeded();

  const items = memoryStore.approvals.filter(
    (a) => a.workspaceId === wsParsed.data && (!decision || a.decision === decision)
  );
  return c.json({ approvals: items });
});

app.post('/graph/approvals/:id/decide', async (c) => {
  const approvalId = c.req.param('id');
  const body: unknown = await c.req.json().catch(() => null);
  const parsed = DecideApprovalRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.flatten() }, 400);
  }

  memoryStore.ensureSeeded();
  const approval = memoryStore.approvals.find(
    (a) => a.id === approvalId && a.workspaceId === parsed.data.workspaceId
  );
  if (!approval) {
    return c.json({ error: 'Approval not found' }, 404);
  }
  if (approval.decision !== 'pending') {
    return c.json({ error: 'Approval already decided' }, 409);
  }

  const finalGraph = parsed.data.editedGraph ?? approval.proposedGraphJson;
  approval.decision = parsed.data.decision;
  approval.editedGraphJson = parsed.data.editedGraph ?? null;
  approval.decidedBy = parsed.data.decidedBy;
  approval.decidedAt = new Date().toISOString();

  let upsertStats = { nodeCount: 0, edgeCount: 0 };
  if (parsed.data.decision === 'approved') {
    const docChunks = memoryStore.chunks
      .filter((ch) => ch.docId === approval.docId && ch.workspaceId === approval.workspaceId)
      .map((ch) => ch.id);
    upsertStats = await memoryStore.upsertApprovedGraph(
      approval.workspaceId,
      approval.docId,
      finalGraph,
      docChunks
    );
    const doc = memoryStore.documents.find((d) => d.id === approval.docId);
    if (doc) doc.status = 'ready';
  }

  memoryStore.auditLogs.unshift({
    id: crypto.randomUUID(),
    workspaceId: approval.workspaceId,
    actorId: parsed.data.decidedBy,
    action: parsed.data.decision === 'approved' ? 'GRAPH_APPROVED' : 'GRAPH_REJECTED',
    resourceType: 'graph_approval',
    resourceId: approval.id,
    metadataJson: { docId: approval.docId, ...upsertStats },
    createdAt: new Date().toISOString(),
  });

  return c.json({ ok: true, approval, upsertStats });
});

app.get('/graph', async (c) => {
  const wsParsed = WorkspaceIdSchema.safeParse(c.req.query('workspaceId') ?? 'demo-workspace');
  if (!wsParsed.success) {
    return c.json({ error: 'Invalid workspaceId' }, 400);
  }
  const docId = c.req.query('docId');
  const graph = await memoryStore.getWorkspaceGraph(wsParsed.data, docId);
  const chunksById = new Map(
    memoryStore.chunks
      .filter((ch) => ch.workspaceId === wsParsed.data)
      .map((ch) => [ch.id, ch.chunkText])
  );

  return c.json({
    elements: {
      nodes: graph.nodes.map((n) => ({
        data: {
          id: n.id,
          label: n.label,
          nodeType: n.nodeType,
          excerpt: n.sourceChunkId ? chunksById.get(n.sourceChunkId) ?? '' : '',
        },
      })),
      edges: graph.edges.map((e) => ({
        data: {
          id: e.id,
          source: e.sourceId,
          target: e.targetId,
          label: e.relation,
          weight: e.weight,
        },
      })),
    },
  });
});

app.post('/evals/compare', async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  const parsed = EvalCompareRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.flatten() }, 400);
  }

  if (!checkRateLimit(`eval:${parsed.data.workspaceId}`, 30, 60_000)) {
    return c.json({ error: 'Rate limit exceeded' }, 429);
  }

  const abortController = new AbortController();
  c.req.raw.signal.addEventListener('abort', () => abortController.abort());

  return streamSSE(c, async (stream) => {
    try {
      const result = await runVectorVsGraphComparison({
        workspaceId: parsed.data.workspaceId,
        query: parsed.data.query,
        model: parsed.data.model,
        maxHops: parsed.data.maxHops,
        signal: abortController.signal,
      });

      await stream.writeSSE({
        event: 'vector_result',
        data: JSON.stringify(result.vectorRun),
      });
      await stream.writeSSE({
        event: 'graph_result',
        data: JSON.stringify(result.graphRun),
      });
      await stream.writeSSE({
        event: 'done',
        data: JSON.stringify({ ok: true }),
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        memoryStore.evalRuns.unshift({
          id: crypto.randomUUID(),
          workspaceId: parsed.data.workspaceId,
          query: parsed.data.query,
          mode: 'graph',
          provider: 'aborted',
          model: parsed.data.model,
          answer: '',
          citationsJson: [],
          latencyMs: 0,
          inputTokens: 0,
          outputTokens: 0,
          costUsd: 0,
          schemaValid: true,
          groundedScore: 0,
          status: 'aborted',
          createdAt: new Date().toISOString(),
        });
        await stream.writeSSE({ event: 'aborted', data: JSON.stringify({ status: 'aborted' }) });
        return;
      }
      await stream.writeSSE({
        event: 'error',
        data: JSON.stringify({ error: 'Comparison failed' }),
      });
    }
  });
});

app.get('/evals/runs', (c) => {
  const wsParsed = WorkspaceIdSchema.safeParse(c.req.query('workspaceId') ?? 'demo-workspace');
  if (!wsParsed.success) {
    return c.json({ error: 'Invalid workspaceId' }, 400);
  }
  memoryStore.ensureSeeded();
  const runs = memoryStore.evalRuns.filter((r) => r.workspaceId === wsParsed.data);
  return c.json({ runs });
});

app.get('/audit-logs', (c) => {
  const wsParsed = WorkspaceIdSchema.safeParse(c.req.query('workspaceId') ?? 'demo-workspace');
  if (!wsParsed.success) {
    return c.json({ error: 'Invalid workspaceId' }, 400);
  }
  memoryStore.ensureSeeded();
  const logs = memoryStore.auditLogs.filter((l) => l.workspaceId === wsParsed.data);
  return c.json({ logs });
});
