'use client';

import { useEffect, useRef, useState } from 'react';
import cytoscape from 'cytoscape';

interface SelectedNodeInfo {
  id: string;
  label: string;
  nodeType: string;
  excerpt: string;
}

export default function GraphExplorerPage() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selected, setSelected] = useState<SelectedNodeInfo | null>(null);
  const [counts, setCounts] = useState({ nodes: 0, edges: 0 });

  useEffect(() => {
    let cyInstance: cytoscape.Core | null = null;

    async function loadGraph() {
      const res = await fetch('/api/graph?workspaceId=demo-workspace');
      if (!res.ok || !containerRef.current) return;
      const data = (await res.json()) as {
        elements: {
          nodes: Array<{ data: SelectedNodeInfo }>;
          edges: Array<{ data: { id: string; source: string; target: string; label: string } }>;
        };
      };

      setCounts({
        nodes: data.elements.nodes.length,
        edges: data.elements.edges.length,
      });

      cyInstance = cytoscape({
        container: containerRef.current,
        elements: [...data.elements.nodes, ...data.elements.edges],
        style: [
          {
            selector: 'node',
            style: {
              'background-color': '#2563eb',
              label: 'data(label)',
              color: '#0f172a',
              'font-size': '12px',
              'text-valign': 'bottom',
              'text-margin-y': 6,
            },
          },
          {
            selector: 'edge',
            style: {
              width: 2,
              'line-color': '#94a3b8',
              'target-arrow-color': '#94a3b8',
              'target-arrow-shape': 'triangle',
              'curve-style': 'bezier',
              label: 'data(label)',
              'font-size': '10px',
              color: '#475569',
            },
          },
        ],
        layout: { name: 'cose', animate: false },
      });

      cyInstance.on('tap', 'node', (evt) => {
        const nodeData = evt.target.data() as SelectedNodeInfo;
        setSelected(nodeData);
      });
    }

    void loadGraph();
    return () => {
      cyInstance?.destroy();
    };
  }, []);

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:col-span-2">
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-lg font-semibold text-slate-900">ナレッジグラフ探索（Cytoscape.js）</h1>
          <span className="text-xs text-slate-500">
            Nodes: {counts.nodes} / Edges: {counts.edges}
          </span>
        </div>
        <div ref={containerRef} className="h-[460px] w-full rounded-lg border border-slate-200 bg-slate-50" />
      </section>

      <aside className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">ノード根拠インスペクタ</h2>
        {!selected ? (
          <p className="mt-3 text-sm text-slate-500">
            左のグラフ上でノードをクリックすると、種別と元文書の根拠チャンクが表示されます。
          </p>
        ) : (
          <div className="mt-3 space-y-3 text-sm">
            <div>
              <span className="text-xs text-slate-500">ラベル</span>
              <p className="font-semibold text-slate-900">{selected.label}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">種別</span>
              <p className="inline-block rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
                {selected.nodeType}
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-500">元ドキュメント根拠抜粋</span>
              <p className="mt-1 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                {selected.excerpt || '根拠チャンクなし'}
              </p>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
