'use client';

import { useEffect, useState } from 'react';

interface RunRow {
  id: string;
  query: string;
  mode: string;
  model: string;
  latencyMs: number;
  costUsd: number;
  groundedScore: number;
  status: string;
  createdAt: string;
}

interface AuditRow {
  id: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  createdAt: string;
}

export default function HistoryPage() {
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [logs, setLogs] = useState<AuditRow[]>([]);

  useEffect(() => {
    async function load() {
      const [runsRes, logsRes] = await Promise.all([
        fetch('/api/evals/runs?workspaceId=demo-workspace'),
        fetch('/api/audit-logs?workspaceId=demo-workspace'),
      ]);
      if (runsRes.ok) {
        const d = (await runsRes.json()) as { runs: RunRow[] };
        setRuns(d.runs);
      }
      if (logsRes.ok) {
        const d = (await logsRes.json()) as { logs: AuditRow[] };
        setLogs(d.logs);
      }
    }
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">Eval 実行履歴</h1>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2">Mode</th>
                <th className="py-2">Model</th>
                <th className="py-2">Query</th>
                <th className="py-2">Latency</th>
                <th className="py-2">Cost</th>
                <th className="py-2">Grounded</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.id} className="border-b border-slate-100">
                  <td className="py-2 font-medium">{r.mode}</td>
                  <td className="py-2">{r.model}</td>
                  <td className="max-w-xs truncate py-2">{r.query}</td>
                  <td className="py-2">{r.latencyMs}ms</td>
                  <td className="py-2">${r.costUsd}</td>
                  <td className="py-2">{r.groundedScore}</td>
                  <td className="py-2">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">監査ログ（Audit Logs）</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2">Action</th>
                <th className="py-2">Actor</th>
                <th className="py-2">Resource</th>
                <th className="py-2">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-slate-100">
                  <td className="py-2 font-medium">{l.action}</td>
                  <td className="py-2">{l.actorId}</td>
                  <td className="py-2">{l.resourceType}</td>
                  <td className="py-2">{l.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
