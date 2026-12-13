import { expect, test } from '@playwright/test';

/**
 * E2E: paper-mode winning journey. Run with:
 *   E2E_WALLET=<solana address with SPL holdings> pnpm test:e2e
 * Requires DATA_MODE=live and EXECUTION_MODE=paper on the dev server.
 */

const WALLET = process.env.E2E_WALLET ?? '';

test.describe('ExitCheck core loop (paper mode)', () => {
  test('landing page rejects invalid addresses inline', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Solana wallet address').fill('not-an-address');
    await page.getByRole('button', { name: 'Analyze wallet' }).click();
    await expect(page.getByText(/not a valid Solana address/i)).toBeVisible();
  });

  test.skip(!WALLET, 'requires E2E_WALLET');
  test('wallet → portfolio → exit → quote → paper receipt', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Solana wallet address').fill(WALLET);
    await page.getByRole('button', { name: 'Analyze wallet' }).click();

    await expect(page.getByRole('heading', { name: 'Portfolio' })).toBeVisible();
    await expect(page.getByText('Total marked value')).toBeVisible();

    const planButton = page.getByRole('link', { name: /Plan exit/i }).first();
    await expect(planButton).toBeVisible({ timeout: 30_000 });
    await planButton.click();

    await expect(page.getByRole('heading', { name: /Exit plan/i })).toBeVisible();
    const quoteButton = page.getByRole('button', { name: 'Get quote' }).first();
    await expect(quoteButton).toBeVisible({ timeout: 30_000 });
    await quoteButton.click();

    await expect(page.getByText('QUOTE', { exact: true })).toBeVisible({ timeout: 30_000 });

    await page.getByRole('button', { name: /Execute \(paper/i }).click();
    await expect(page.getByRole('heading', { name: 'Receipt' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('PAPER', { exact: true })).toBeVisible();
  });

  test.skip(!WALLET, 'requires E2E_WALLET');
  test('renders honest empty/missing states instead of zeros', async ({ page }) => {
    await page.goto(`/portfolio?address=${WALLET}`);
    await expect(page.getByText('Total marked value')).toBeVisible();
    await expect(page.getByText('$0.00')).toHaveCount(0);
  });
});
