import { test, expect } from '@playwright/test';

test('puede ver las salas públicas', async ({ page }) => {
  await page.goto('/explore-rooms');
  await expect(page.getByRole('heading', { name: 'Explorar salas' })).toBeVisible();
});