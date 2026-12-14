import { expect, test } from '@playwright/test';

const admin = { id: 'admin-e2e', email: 'admin@example.edu', role: 'ADMIN', status: 'ACTIVE' };
const student = { id: 'student-e2e', email: 'student@example.edu', role: 'STUDENT', status: 'ACTIVE' };
const envelope = (data: unknown) => ({ success: true, data, meta: { requestId: 'e2e' } });
const unauthorized = { success: false, error: { code: 'AUTH_FAILED', message: 'Unable to authenticate with the supplied credentials' }, meta: { requestId: 'e2e' } };

test('redirects logged-out users away from protected dashboards', async ({ page }) => {
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ status: 401, json: unauthorized }));
  await page.goto('/student');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test('logs an admin in and out', async ({ page }) => {
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ status: 401, json: unauthorized }));
  await page.route('**/api/v1/auth/login', (route) => route.fulfill({ json: envelope({ user: admin, accessToken: 'e2e-access-token' }) }));
  await page.route('**/api/v1/auth/me', (route) => route.fulfill({ json: envelope({ user: admin, permissions: ['users.manage'] }) }));
  await page.route('**/api/v1/auth/logout', (route) => route.fulfill({ json: envelope({ loggedOut: true }) }));

  await page.goto('/login');
  await page.getByLabel('Email address').fill(admin.email);
  await page.getByLabel('Password').fill('StrongPassword123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Institution overview' })).toBeVisible();
  await expect(page.getByText(admin.email)).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});

test('redirects an authenticated user to their own role dashboard', async ({ page }) => {
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ json: envelope({ accessToken: 'e2e-student-token' }) }));
  await page.route('**/api/v1/auth/me', (route) => route.fulfill({ json: envelope({ user: student, permissions: ['attendance.read.own'] }) }));

  await page.goto('/teacher');
  await expect(page.getByText('Your progress, all in one place.')).toBeVisible();
  await expect(page).toHaveURL(/\/student$/);
  await expect(page.getByRole('link', { name: 'Student home' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Teacher home' })).toHaveCount(0);
});
