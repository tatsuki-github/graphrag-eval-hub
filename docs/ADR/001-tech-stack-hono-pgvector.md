# ADR 001: Next.js + Hono + PostgreSQL (pgvector) 構成の採用理由

- **日付**: 2026-12-04
- **ステータス**: 採用（Accepted）

## 背景
Vector RAG と Graph RAG を同一基盤上で比較検証でき、かつ FE/BE を TypeScript で統一して型安全・運用シンプルさを両立する構成が必要だった。

## 決定
1. **API層に Hono + Zod を採用し、Next.js App Router（`/api/[[...route]]`）にマウントする**。
   - Hono RPC と共有 Zod スキーマ（`src/shared/schemas/`）により、API入出力とLLM構造化出力の型をFE/BEで単一ソース化する。
2. **データベースに PostgreSQL（`pgvector`）+ Drizzle ORM を採用し、ベクトルとグラフ（`kg_nodes` / `kg_edges`）を単一DBで管理する**。
   - 初期フェーズでは Neo4j や Spanner Graph を別建てにする運用コストを避け、単一トランザクションで文書チャンクとグラフ整合性を保つ。
   - 将来ホップ数や規模が拡大した場合にグラフ専用DBへ切り出せるよう、`src/server/repositories/` でリポジトリ抽象化を行う。

## 結果・トレードオフ
- 単一リポジトリ・単一デプロイ（Vercel + Supabase/Neon等）で完結し、開発速度とCIの再現性が高い。
- 3ホップ以上の大規模グラフ探索が必要になった場合は、抽象化した `GraphRepository` 実装を差し替えることで移行可能。
