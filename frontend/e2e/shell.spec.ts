import { expect, test } from '@playwright/test';

test('loads role previews and navigates to a workspace', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /a clearer view/i })).toBeVisible();
  await page.getByRole('link', { name: /student my attendance/i }).click();
  await expect(page.getByRole('heading', { name: /your progress/i })).toBeVisible();
});

test('shows an API failure state when the backend is unavailable', async ({ page }) => {
  await page.route('**/api/v1/health', (route) => route.abort());
  await page.goto('/admin');
  await expect(page.getByRole('alert')).toContainText('Workspace service unavailable');
});
