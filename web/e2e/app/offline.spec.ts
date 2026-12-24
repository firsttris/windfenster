/**
 * Without reception: the app and the places opened before come from the service worker
 * (web/public/sw.js), dated, and the network's answers are back once it is.
 */
import { signUp, someone } from './accounts';
import { expect, test } from './fixtures';

test.use({ serviceWorkers: 'allow' });

test('shows the last state offline and says from when', async ({ page, context }) => {
  await page.goto('/station/edsb');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  // From here on the worker sees every request
  await page.reload();
  const measured = page.getByRole('article', { name: 'Jetzt gemessen' });
  await expect(measured).toContainText('kn');
  const text = 'Keine Verbindung. Du siehst den Stand von';
  await expect(page.getByText(text)).toHaveCount(0);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(text)).toBeVisible();
  await expect(measured).toContainText('kn');
  await expect(page.getByRole('heading', { name: '10-Tage-Vorhersage' })).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText(text)).toHaveCount(0);
});

test('nothing of an account stays after signing out', async ({ page }) => {
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await signUp(page, someone('offline'));
  await page.goto('/');
  const kept = () =>
    page.evaluate(async () => {
      const cache = await caches.open('wf-data-v1');
      const me = await cache.match('/api/me', { ignoreVary: true });
      return { me: me ? await me.json() : null, favorites: Boolean(await cache.match('/api/favorites')) };
    });
  await expect.poll(async () => (await kept()).favorites).toBe(true);
  await page.goto('/account');
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
  await expect.poll(kept).toEqual({ me: null, favorites: false });
});

test('an account just signed in, and a spot just added, are there offline', async ({ page, context }) => {
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  const who = someone('beach');
  await signUp(page, who);
  await page.goto('/station/edsb');
  await page.getByRole('button', { name: 'Als Spot merken' }).click();
  const spot = page.getByRole('dialog', { name: 'Dein Spot' });
  await spot.getByLabel('Name').fill('Mein Strand');
  await spot.getByRole('button', { name: 'Speichern' }).click();
  await expect(spot).toBeHidden();
  const keptNames = () =>
    page.evaluate(async () => {
      const cache = await caches.open('wf-data-v1');
      const list = await (await cache.match('/api/favorites', { ignoreVary: true }))?.json();
      return list?.map((f: { name: string }) => f.name);
    });
  await expect.poll(keptNames).toEqual(['Mein Strand']);
  await context.setOffline(true);
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Mein Strand/ }).first()).toBeVisible();
});
