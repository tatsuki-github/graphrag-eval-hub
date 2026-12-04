import { expect, test } from '@playwright/test';

test.describe('graphrag-eval-hub E2E', () => {
  test('runs Vector vs Graph RAG comparison on home page', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Vector RAG vs Graph RAG 定量比較（Eval）')).toBeVisible();
    await page.getByRole('button', { name: '比較Evalを実行' }).click();
    await expect(page.getByText('[Vector RAG')).toBeVisible();
    await expect(page.getByText('[Graph RAG')).toBeVisible();
  });

  test('validates empty ingest form and completes approval flow', async ({ page }) => {
    await page.goto('/approvals');
    await page.getByRole('button', { name: '抽出して承認キューへ送る' }).click();
    await expect(page.getByText('入力バリデーションエラーです')).toBeVisible();

    await page.getByPlaceholder('ドキュメントタイトル').fill('E2Eテスト規約');
    await page
      .getByPlaceholder('Markdownテキストを入力（10文字以上）...')
      .fill('PlaywrightによるE2EテストではSSE完了と不正入力拒否を検証します。');
    await page.getByRole('button', { name: '抽出して承認キューへ送る' }).click();
    await expect(page.getByText('承認キュー（pending）へ追加しました')).toBeVisible();

    await page.getByRole('button', { name: '承認してグラフへ反映' }).first().click();
    await expect(page.getByText('approved').first()).toBeVisible();
  });
});
