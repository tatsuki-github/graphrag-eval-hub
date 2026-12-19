# graphrag-eval-hub

[![CI](https://github.com/tatsuki-github/graphrag-eval-hub/actions/workflows/ci.yml/badge.svg)](https://github.com/tatsuki-github/graphrag-eval-hub/actions/workflows/ci.yml)

> **TypeScript統一（Next.js + Hono + Zod + pgvector）で構築した、Human-in-the-Loop承認機能・Cytoscape.js可視化・マルチLLMコスト比較を備えた Graph RAG vs Vector RAG 定量評価コンソール**

## アーキテクチャ概要

```mermaid
flowchart LR
  UI["Next.js App Router<br/>React + Tailwind + Cytoscape.js"] -->|"SSE / Zod型共有"| API["Hono + @hono/zod-openapi<br/>Rate Limit Middleware"]
  API --> EVAL["RAG Evaluator<br/>Vector RAG vs Graph RAG"]
  API --> HITL["Human-in-the-Loop<br/>承認キュー + 監査ログ"]
  EVAL --> DB["PostgreSQL + pgvector<br/>Drizzle ORM"]
  HITL --> DB
```

## なぜ作ったか（課題意識）
生成AIを業務やBtoB SaaSへ組み込む際、実務で最も重要になるのは以下の3点です。
1. **RAG手法の定量比較**: 通常の Vector RAG と Graph RAG で、精度・引用根拠・レイテンシ・トークンコストがどう変わるかを定量的に検証したい。
2. **LLM抽出結果の品質担保（Human-in-the-Loop）**: LLMが抽出したエンティティ・関係性をそのまま本番DBへ反映すると表記揺れや誤関係で検索品質が劣化するため、承認ゲートと監査ログを挟みたい。
3. **異常系と型安全**: FE/BE間のZodスキーマ統一、SSEストリーミングの中断（Abort）、レート制限、E2Eテスト（Playwright）までを一貫して担保したい。

## 主な機能
- **Vector RAG vs Graph RAG 比較Eval（SSE）**: 同一クエリに対して並列実行し、回答・参照ノード/チャンク・トークンコスト・レイテンシを横並びで比較。
- **ナレッジグラフ可視化（Cytoscape.js）**: 抽出されたノード・エッジと、元ドキュメントの根拠チャンクを連動表示。
- **Human-in-the-Loop グラフ承認キュー**: LLMの抽出結果を即反映せず、人間が画面上で確認・修正・承認してからトランザクション更新＋監査ログ記録。
- **題材データプリセット（守秘義務フリー）**: 公開SaaS FAQ・利用規約サンプルおよびランニングデータ（`garmin-mcp` モック）を同梱。

## 技術スタック
- **Frontend**: Next.js (App Router), React, TypeScript, Tailwind CSS, Cytoscape.js
- **Backend / RPC**: Hono, `@hono/zod-openapi`, Zod
- **Database**: PostgreSQL (`pgvector`), Drizzle ORM
- **Testing & CI**: Vitest, Playwright (E2E), GitHub Actions

## ドキュメント・設計判断記録（ADR）
- [ADR 001: Next.js + Hono + pgvector 構成の採用理由](docs/ADR/001-tech-stack-hono-pgvector.md)
- [ADR 002: Human-in-the-Loop グラフ承認フローと監査ログ設計](docs/ADR/002-human-in-the-loop-graph-approval.md)
- [CLAUDE.md: Agentic Coding 規約](CLAUDE.md)

## セットアップ
```bash
pnpm install
cp .env.example .env.local
pnpm db:push
pnpm db:seed
pnpm dev
```

## テスト実行
```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
```
