import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'graphrag-eval-hub | Vector vs Graph RAG Eval Console',
  description:
    'TypeScript-unified Graph RAG vs Vector RAG evaluation console with Human-in-the-Loop approval and Cytoscape.js visualization.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
              <span className="rounded bg-blue-600 px-2 py-0.5 text-xs font-bold text-white">
                EVAL
              </span>
              <span>graphrag-eval-hub</span>
            </Link>
            <nav className="flex items-center gap-5 text-sm font-medium text-slate-600">
              <Link href="/" className="hover:text-blue-600">
                比較Eval
              </Link>
              <Link href="/graph" className="hover:text-blue-600">
                グラフ探索
              </Link>
              <Link href="/approvals" className="hover:text-blue-600">
                承認キュー・投入
              </Link>
              <Link href="/history" className="hover:text-blue-600">
                履歴・監査ログ
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
