'use client';

import { useRef, useState } from 'react';

interface EvalRunCard {
  id: string;
  mode: 'vector' | 'graph';
  model: string;
  answer: string;
  citationsJson: Array<{ id: string; label: string; snippet: string }>;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  groundedScore: number;
  status: string;
}

const PRESET_QUERIES = [
  'Enterpriseプランで必須となるセキュリティ機能と設計要件は？',
  'ポイント練習の翌日にHRV低下が起きた場合の推奨リカバリーは？',
];

export default function CompareEvalPage() {
  const [query, setQuery] = useState(PRESET_QUERIES[0] ?? '');
  const [model, setModel] = useState<'gpt-4o-mini' | 'claude-3-5-haiku' | 'gemini-2.5-flash'>('gpt-4o-mini');
  const [maxHops, setMaxHops] = useState<1 | 2>(2);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [vectorRun, setVectorRun] = useState<EvalRunCard | null>(null);
  const [graphRun, setGraphRun] = useState<EvalRunCard | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function handleRunEval(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setVectorRun(null);
    setGraphRun(null);

    if (!query.trim()) {
      setErrorMsg('質問を入力してください。');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    try {
      const res = await fetch('/api/evals/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: 'demo-workspace',
          query,
          model,
          maxHops,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(err.error ?? `HTTP ${res.status}`);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) return;

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const rawEvent of events) {
          const lines = rawEvent.split('\n');
          const eventLine = lines.find((l) => l.startsWith('event:'));
          const dataLine = lines.find((l) => l.startsWith('data:'));
          if (!eventLine || !dataLine) continue;

          const eventName = eventLine.replace('event:', '').trim();
          const payload = JSON.parse(dataLine.replace('data:', '').trim());

          if (eventName === 'vector_result') setVectorRun(payload as EvalRunCard);
          if (eventName === 'graph_result') setGraphRun(payload as EvalRunCard);
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setErrorMsg('生成を中断しました（AbortController）。');
      } else {
        setErrorMsg('比較Evalの実行中にエラーが発生しました。');
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }

  function handleAbort() {
    abortRef.current?.abort();
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">
          Vector RAG vs Graph RAG 定量比較（Eval）
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          同一クエリに対してチャンク類似検索とナレッジグラフ探索（1〜2ホップ）を並列実行し、根拠・レイテンシ・コストを比較します。
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {PRESET_QUERIES.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setQuery(preset)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700 hover:bg-slate-100"
            >
              {preset}
            </button>
          ))}
        </div>

        <form onSubmit={handleRunEval} className="mt-4 space-y-3">
          <textarea
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            rows={2}
            placeholder="比較検証したい質問を入力..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={model}
              onChange={(e) => setModel(e.target.value as typeof model)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              <option value="gpt-4o-mini">gpt-4o-mini</option>
              <option value="claude-3-5-haiku">claude-3-5-haiku</option>
              <option value="gemini-2.5-flash">gemini-2.5-flash</option>
            </select>

            <select
              value={maxHops}
              onChange={(e) => setMaxHops(Number(e.target.value) as 1 | 2)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              <option value={1}>Graph: 1-hop</option>
              <option value={2}>Graph: 2-hop</option>
            </select>

            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? '比較実行中...' : '比較Evalを実行'}
            </button>

            {loading && (
              <button
                type="button"
                onClick={handleAbort}
                className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
              >
                生成停止 (Abort)
              </button>
            )}
          </div>
          {errorMsg && <p className="text-sm text-red-600">{errorMsg}</p>}
        </form>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {[
          { title: 'Vector RAG（チャンク類似検索）', run: vectorRun },
          { title: 'Graph RAG（ホップ探索統合）', run: graphRun },
        ].map(({ title, run }) => (
          <section key={title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {!run ? (
              <p className="mt-3 text-sm text-slate-400">実行すると結果とメトリクスが表示されます。</p>
            ) : (
              <div className="mt-3 space-y-3">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded bg-slate-100 px-2 py-1">Latency: {run.latencyMs}ms</span>
                  <span className="rounded bg-slate-100 px-2 py-1">Cost: ${run.costUsd}</span>
                  <span className="rounded bg-blue-50 px-2 py-1 text-blue-700">
                    Grounded: {run.groundedScore}
                  </span>
                </div>
                <p className="rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-800">
                  {run.answer}
                </p>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    引用根拠 ({run.citationsJson.length})
                  </h3>
                  <ul className="mt-1 space-y-1 text-xs text-slate-600">
                    {run.citationsJson.map((cit) => (
                      <li key={cit.id} className="rounded border border-slate-100 bg-slate-50 p-2">
                        <span className="font-medium text-slate-800">{cit.label}: </span>
                        {cit.snippet}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
