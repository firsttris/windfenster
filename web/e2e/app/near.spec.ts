/** "In meiner Nähe" on the start page: the stations around the position the browser gives. */
import { expect, test } from '@playwright/test';

test('lists the stations around, and keeps the position in the browser', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 48.7912, longitude: 8.1034 });
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto('/');
  await page.getByRole('button', { name: 'In meiner Nähe' }).click();
  const near = page.getByRole('region', { name: 'Hier weht es gerade' });
  // The airport 2 km away first
  await expect(near.getByRole('listitem').first()).toContainText('Karlsruhe Baden-Baden Airport');
  expect(asked.filter((u) => /48\.7|8\.1/.test(u))).toEqual([]);
  await near.getByRole('link', { name: 'Vorhersage für meinen Standort' }).click();
  await expect(page).toHaveURL(/\/point\?lat=48\.79&lon=8\.1&/);
});

test('says so when the position is not shared', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'In meiner Nähe' }).click();
  await expect(page.getByRole('alert')).toContainText('nicht freigegeben');
});

test('the answer of a place not saved does not go by the gear', async ({ page }) => {
  await page.goto('/station/edsb');
  const answer = page.getByRole('region', { name: 'Wann weht es hier?' });
  const before = await answer.textContent();
  await page.evaluate(() =>
    localStorage.setItem('wf.gear', JSON.stringify([{ kind: 'kite', size: 3, minKn: 60, maxKn: 70 }])),
  );
  await page.reload();
  await expect(answer).toBeVisible();
  expect(await answer.textContent()).toBe(before);
});
