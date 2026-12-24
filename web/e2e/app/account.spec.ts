/**
 * Accounts against the real server: signing up and in with a passkey (Chrome's virtual
 * authenticator stands in for the phone or the password manager; it also takes the passkey the
 * sign-in page offers in its e-mail field) and with e-mail and password, saving a spot, its alarm,
 * the account page.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** A passkey store in the browser, as a phone's or a password manager's would be */
async function authenticator(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  return { cdp, authenticatorId };
}

/** A name of its own for each run, as the server keeps its accounts between tests */
const someone = (who: string) => `${who} ${Date.now().toString(36)}`;

test('a passkey account: sign up, save a spot with its alarm, sign out and in again', async ({ page }) => {
  const { cdp, authenticatorId } = await authenticator(page);
  const name = someone('Kim');

  // Without an account the spot stays in this browser, with its own name and GFS to open with
  await page.goto('/station/edsb');
  await page.getByRole('button', { name: 'Als Spot merken' }).click();
  const spot = page.getByRole('dialog', { name: 'Dein Spot' });
  await expect(spot).toContainText('Er bleibt in diesem Browser');
  await spot.getByLabel('Name').fill('Baden Airpark');
  await spot.getByLabel('Startmodell').selectOption({ label: 'GFS' });
  await spot.getByRole('button', { name: 'Speichern' }).click();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Deine Spots' })).toBeVisible();
  await page
    .getByRole('link', { name: /Baden Airpark/ })
    .first()
    .click();

  // Its alarm needs one: the button leads to the sign-up and back, and the spot comes along
  await page.getByRole('link', { name: 'Alarm', exact: true }).click();
  await expect(page).toHaveURL(/\/login\?redirect=%2Fstation%2Fedsb/);
  await page.getByRole('button', { name: 'Ich bin neu hier' }).click();
  await page.getByLabel('Dein Name').fill(name);
  await page.getByRole('button', { name: 'Konto mit Passkey anlegen' }).click();
  await expect(page).toHaveURL(/\/station\/edsb$/);
  const { credentials } = await cdp.send('WebAuthn.getCredentials', { authenticatorId });
  expect(credentials).toHaveLength(1);
  await expect(page.getByRole('link', { name: `Konto von ${name}` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gemerkt' })).toBeVisible();
  await expect
    .poll(async () => (await (await page.request.get('/api/favorites')).json()).map((f: { name: string }) => f.name))
    .toEqual(['Baden Airpark']);
  // The forecast opens with it, also after a reload
  await expect(page.getByRole('button', { name: /^GFS 13 km/ })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByRole('button', { name: /^GFS 13 km/ })).toHaveAttribute('aria-pressed', 'true');
  // The quick view now marks the hours that work at the spot
  await expect(page.getByRole('region', { name: 'Auf einen Blick' })).toContainText(
    'Grün: Stunden, die bei Baden Airpark gehen',
  );

  // Its alarm: on this server neither push (no browser permission) nor e-mail (no SMTP) is set
  // up, so saving needs a way first and says so
  await page.getByRole('button', { name: 'Alarm', exact: true }).click();
  const alarm = page.getByRole('dialog', { name: /Alarm für/ });
  await expect(alarm).toBeVisible();
  await expect(alarm.getByText('E-Mails sind auf diesem Server nicht eingerichtet.')).toBeVisible();
  // What is no number is not taken for "any gust"
  await alarm.getByLabel('Böen höchstens').fill('30 kn');
  await alarm.getByRole('button', { name: 'Alarm speichern' }).click();
  await expect(alarm.getByRole('alert')).toContainText('Prüf den Alarm');
  // Not above 30 kn of gusts, three days ahead: kept as set
  await alarm.getByLabel('Böen höchstens').fill('30');
  await alarm.getByLabel('Wie weit voraus').selectOption('bis zu 3 Tage');
  await alarm.getByRole('button', { name: 'Alarm speichern' }).click();
  await expect(alarm).toBeHidden();
  await page.reload();
  await page.getByRole('button', { name: 'Alarm an', exact: true }).click();
  await expect(alarm.getByLabel('Böen höchstens')).toHaveValue('30');
  await expect(alarm.getByLabel('Wie weit voraus')).toHaveValue('3');
  await alarm.press('Escape');

  // The home page lists it, in place of the example stations
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Deine Spots' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Baden Airpark/ }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Zum Beispiel' })).toHaveCount(0);

  // Out, and in again with the same passkey
  await page.getByRole('link', { name: `Konto von ${name}` }).click();
  await expect(page.getByRole('heading', { name: 'Dein Konto' })).toBeVisible();
  await expect(page.getByText('1 Passkey für dieses Konto')).toBeVisible();
  // Its only way in: listed, but it cannot be removed
  await expect(page.getByText(/^Angelegt am /)).toHaveCount(1);
  await expect(page.getByText(/einziger Weg ins Konto/)).toBeVisible();
  await expect(page.getByRole('button', { name: / entfernen$/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Anmelden' })).toBeVisible();
  // Signed out, the start page shows the examples again
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Zum Beispiel' })).toBeVisible();
  // The sign-in page offers the passkey in the e-mail field as soon as it opens (autofill); the
  // virtual authenticator takes it at once, as a tap on the offer would
  await page.goto('/login');
  await expect(page.getByRole('link', { name: `Konto von ${name}` })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test('an account with e-mail and password', async ({ page, browser }) => {
  const email = `${Date.now().toString(36)}@example.org`;
  await page.goto('/login');
  await page.getByRole('button', { name: 'Ich bin neu hier' }).click();
  await page.getByLabel('Dein Name').fill(someone('Alex'));
  await page.getByRole('button', { name: 'Mit E-Mail und Passwort' }).click();
  await page.getByLabel('E-Mail').fill(email);
  // Too short first: the browser does not send it
  await page.getByLabel('Passwort').fill('kurz');
  await page.getByRole('button', { name: 'Konto mit Passwort anlegen' }).click();
  expect(await page.getByLabel('Passwort').evaluate((el) => (el as HTMLInputElement).validity.valid)).toBe(false);
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('Passwort').fill('lang genug 123');
  await page.getByRole('button', { name: 'Konto mit Passwort anlegen' }).click();
  await expect(page.getByRole('link', { name: /^Konto von Alex/ })).toBeVisible();

  // Out, then a wrong password, then the right one
  await page.getByRole('link', { name: /^Konto von Alex/ }).click();
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
  await page.goto('/login');
  await page.getByLabel('E-Mail').fill(email);
  await page.getByLabel('Passwort').fill('falsches passwort');
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('E-Mail oder Passwort stimmen nicht.');
  await page.getByLabel('Passwort').fill('lang genug 123');
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page.getByRole('link', { name: /^Konto von Alex/ })).toBeVisible();

  // A passkey on this device, named after the browser and system, then by the user, and away
  // again: the password stays the way in
  const { cdp, authenticatorId } = await authenticator(page);
  await page.getByRole('link', { name: /^Konto von Alex/ }).click();
  await page.getByRole('button', { name: 'Passkey auf diesem Gerät hinzufügen' }).click();
  await expect(page.getByText('1 Passkey für dieses Konto')).toBeVisible();
  expect((await cdp.send('WebAuthn.getCredentials', { authenticatorId })).credentials).toHaveLength(1);
  // Playwright's "Desktop Chrome" sends a User-Agent of Chrome on Windows
  await expect(page.getByText('Chrome auf Windows')).toBeVisible();
  await expect(page.getByText(/noch nie benutzt/)).toBeVisible();
  await page.getByRole('button', { name: 'Chrome auf Windows umbenennen' }).click();
  await page.getByLabel('Name des Passkeys').fill('Büro-Laptop');
  await page.getByLabel('Name des Passkeys').press('Enter');
  await expect(page.getByText('Büro-Laptop')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Büro-Laptop entfernen' }).click();
  await page.getByRole('button', { name: 'Entfernen', exact: true }).click();
  await expect(page.getByText('0 Passkeys für dieses Konto')).toBeVisible();
  await expect(page.getByText(/^Angelegt am /)).toHaveCount(0);

  // Signed in on a second device too; signing out the others ends that one, not this one
  const { baseURL, locale } = test.info().project.use;
  const other = await browser.newPage({ baseURL, locale });
  await other.goto('/login');
  await other.getByLabel('E-Mail').fill(email);
  await other.getByLabel('Passwort').fill('lang genug 123');
  await other.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(other.getByRole('link', { name: /^Konto von Alex/ })).toBeVisible();
  await page.getByRole('button', { name: 'Auf anderen Geräten abmelden' }).click();
  await expect(page.getByText('Auf 1 anderen Gerät abgemeldet.')).toBeVisible();
  await other.reload();
  await expect(other.getByRole('link', { name: 'Anmelden' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dein Konto' })).toBeVisible();
  await other.close();
});

test('a confirmation link confirms only by its button, and only a valid one', async ({ page }) => {
  // Opening the page confirms nothing: a made-up link is refused once the button is pressed.
  await page.goto('/confirm-email?token=made-up');
  await expect(page.getByRole('heading', { name: 'E-Mail-Adresse bestätigen' })).toBeVisible();
  await page.getByRole('button', { name: 'Adresse bestätigen' }).click();
  await expect(page.getByRole('alert')).toHaveText(/ungültig, schon benutzt oder abgelaufen/);
  // Without a token there is nothing to press.
  await page.goto('/confirm-email');
  await expect(page.getByRole('button', { name: 'Adresse bestätigen' })).toBeDisabled();
});
