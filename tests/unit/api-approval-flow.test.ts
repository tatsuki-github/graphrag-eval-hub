import { describe, expect, it } from 'vitest';
import { app } from '@/server/app';

describe('Human-in-the-Loop Graph Approval API Flow', () => {
  it('holds extracted graph in pending state until explicitly approved, then logs audit trail', async () => {
    const ws = 'test-ws-hitl';

    const ingestRes = await app.request('/api/documents/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: ws,
        title: 'AzureOpenAI運用ガイド',
        sourceType: 'faq',
        contentMd: 'AzureOpenAIの本番運用ではレート制限とコスト監視が必須です。ResponsesAPI移行後は状態管理を簡素化できます。',
      }),
    });
    expect(ingestRes.status).toBe(201);
    const ingestJson = (await ingestRes.json()) as { approvalId: string; status: string };
    expect(ingestJson.status).toBe('pending_approval');

    // Before approval: graph must remain empty for this workspace
    const graphBefore = await app.request(`/api/graph?workspaceId=${ws}`);
    const graphBeforeJson = (await graphBefore.json()) as { elements: { nodes: unknown[] } };
    expect(graphBeforeJson.elements.nodes.length).toBe(0);

    // Approve the proposed graph
    const decideRes = await app.request(`/api/graph/approvals/${ingestJson.approvalId}/decide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: ws,
        decision: 'approved',
        decidedBy: 'qa-tester',
      }),
    });
    expect(decideRes.status).toBe(200);

    // After approval: nodes are committed and audit log exists
    const graphAfter = await app.request(`/api/graph?workspaceId=${ws}`);
    const graphAfterJson = (await graphAfter.json()) as { elements: { nodes: unknown[] } };
    expect(graphAfterJson.elements.nodes.length).toBeGreaterThan(0);

    const auditRes = await app.request(`/api/audit-logs?workspaceId=${ws}`);
    const auditJson = (await auditRes.json()) as { logs: Array<{ action: string }> };
    expect(auditJson.logs.some((l) => l.action === 'GRAPH_APPROVED')).toBe(true);
  });
});
