# CLAUDE.md — Agentic Coding & Quality Rules

このファイルは、AIコーディングエージェント（Claude Code / Codex 等）および開発者が `graphrag-eval-hub` で遵守する設計・実装規約です。

## 1. アーキテクチャと境界ルール
- **TypeScript Strict**: `strict: true`、明示的な `any` 禁止。
- **スキーマ単一情報源（Single Source of Truth）**: API入出力およびLLM構造化出力はすべて `src/shared/schemas/` の Zod スキーマで定義し、FE/BE間で型を共有する。
- **マルチテナント境界**: DBアクセス（`src/server/repositories/`）は必ず `workspaceId` を必須引数に取り、クエリ条件に含める。
- **リポジトリ抽象化**: グラフ探索ロジックは `GraphRepository` インターフェース越しに実装し、将来の Neo4j / Spanner Graph 移行に備える。

## 2. AI・安全性の不変条件（Invariants）
- **Human-in-the-Loop**: LLMが抽出したナレッジグラフ（ノード・エッジ）は、決して直接 `kg_nodes` / `kg_edges` に書き込まず、必ず `graph_approvals`（`decision = 'pending'`）を経由する。
- **監査証跡**: グラフ承認・却下および文書投入などの状態変更は必ず `audit_logs` に記録する。
- **SSE異常系**: `POST /api/evals/compare` は `AbortController` によるクライアント中断を検知し、途中終了時は `status = 'aborted'` として計測結果を保存する。

## 3. テストとPR前チェック
- ロジック変更時は `tests/unit/`（Vitest）を追加・更新すること。
- 主要ユーザー導線（文書投入 → 承認 → グラフ表示 → 比較Eval → 異常系拒否）は `tests/e2e/`（Playwright）で担保する。
- 変更完了前に `pnpm lint && pnpm typecheck && pnpm test` を必ず通すこと。
