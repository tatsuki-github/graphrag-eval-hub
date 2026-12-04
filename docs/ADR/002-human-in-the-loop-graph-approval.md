# ADR 002: Human-in-the-Loop グラフ承認フローと監査ログ設計

- **日付**: 2026-12-04
- **ステータス**: 採用（Accepted）

## 背景
LLMを用いたエンティティ・関係性抽出は非決定的であり、表記揺れや誤ったエッジがそのままナレッジグラフへ混入すると、後続の Graph RAG の回答品質を劣化させるリスクがある。

## 決定
1. **2段階反映（Staging → Approval → Production Graph）**
   - `POST /api/documents/ingest` は抽出結果を `kg_nodes` / `kg_edges` に直接書き込まず、Zod検証を通した上で `graph_approvals`（`decision = 'pending'`）へ保存する。
   - 人間が承認画面で内容を確認・編集し、`POST /api/graph/approvals/:id/decide` で `approved` を確定した時点でのみ単一トランザクションで本番グラフへ反映する。
2. **監査ログ（`audit_logs`）の必須記録**
   - 誰がいつ承認・却下・編集を行ったかを `audit_logs` に永続化し、BtoB SaaS で求められるトレーサビリティを担保する。

## 結果・トレードオフ
- 文書投入からグラフ反映までに人間の1ステップが入るため完全自動よりは手間が増えるが、本番グラフの品質汚染を防ぎ、面接でも「AI出力をどう統制するか」の具体例として提示できる。
