'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ProposedGraph } from '@/shared/schemas';

interface ApprovalItem {
  id: string;
  docTitle: string;
  decision: 'pending' | 'approved' | 'rejected';
  proposedGraphJson: ProposedGraph;
  decidedAt: string | null;
}

export default function ApprovalsPage() {
  const [title, setTitle] = useState('');
  const [sourceType, setSourceType] = useState<'faq' | 'garmin'>('faq');
  const [contentMd, setContentMd] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);

  const fetchApprovals = useCallback(async () => {
    const res = await fetch('/api/graph/approvals?workspaceId=demo-workspace');
    if (!res.ok) return;
    const data = (await res.json()) as { approvals: ApprovalItem[] };
    setApprovals(data.approvals);
  }, []);

  useEffect(() => {
    void fetchApprovals();
  }, [fetchApprovals]);

  async function handleIngest(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);

    const res = await fetch('/api/documents/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: 'demo-workspace',
        title,
        sourceType,
        contentMd,
      }),
    });

    if (!res.ok) {
      setStatusMsg('入力バリデーションエラーです（タイトルと10文字以上の本文が必要です）。');
      return;
    }

    setTitle('');
    setContentMd('');
    setStatusMsg('文書を取り込み、承認キュー（pending）へ追加しました。');
    await fetchApprovals();
  }

  async function handleDecide(id: string, decision: 'approved' | 'rejected') {
    const res = await fetch(`/api/graph/approvals/${id}/decide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: 'demo-workspace',
        decision,
        decidedBy: 'tatsuki-reviewer',
      }),
    });
    if (res.ok) {
      await fetchApprovals();
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">文書投入（承認キューへ送信）</h1>
        <form onSubmit={handleIngest} className="mt-3 space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="ドキュメントタイトル"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2"
            />
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as 'faq' | 'garmin')}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="faq">SaaS FAQ / 規約</option>
              <option value="garmin">Garmin / トレーニングログ</option>
            </select>
          </div>
          <textarea
            value={contentMd}
            onChange={(e) => setContentMd(e.target.value)}
            rows={3}
            placeholder="Markdownテキストを入力（10文字以上）..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            抽出して承認キューへ送る
          </button>
          {statusMsg && <p className="text-sm text-blue-700">{statusMsg}</p>}
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Human-in-the-Loop グラフ承認キュー</h2>
        {approvals.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">承認待ち・処理済みのアイテムはまだありません。</p>
        ) : (
          <div className="mt-3 space-y-3">
            {approvals.map((item) => (
              <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-slate-900">{item.docTitle}</h3>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium">
                    {item.decision}
                  </span>
                </div>
                <pre className="mt-2 overflow-x-auto rounded bg-slate-50 p-2 text-xs text-slate-700">
                  {JSON.stringify(item.proposedGraphJson, null, 2)}
                </pre>
                {item.decision === 'pending' && (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDecide(item.id, 'approved')}
                      className="rounded bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                    >
                      承認してグラフへ反映
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDecide(item.id, 'rejected')}
                      className="rounded bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700"
                    >
                      却下
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
