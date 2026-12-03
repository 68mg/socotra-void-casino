import { test, expect, type Page } from '@playwright/test';

async function enter(page: Page, path = '/') {
  await page.goto(`/#${path}`);
  await page.getByRole('button', { name: /I am 18 or older/ }).click();
}

test('age gate blocks until confirmed and shows the unofficial disclaimer', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('dialog')).toContainText('unofficial community project');
  await page.getByRole('button', { name: /I am 18 or older/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('h1').first()).toContainText('Socotra Void Casino');
});

test('every navigation link opens a real page (no broken navigation)', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'sidebar is a drawer on mobile — covered separately');
  await enter(page);
  const links = await page.locator('aside nav a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(links.length).toBe(18); // Administration is hidden without the online backend
  for (const href of links) {
    await page.goto('/' + href);
    await expect(page.locator('main h1').first(), href!).toBeVisible();
    await expect(page.getByText('Something went wrong on this screen')).toHaveCount(0);
  }
});

test('all 40 games load', async ({ page }) => {
  await enter(page, '/games');
  const ids = await page.locator('main a[href^="#/game/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')))]);
  expect(ids).toHaveLength(40);
  for (const href of ids) {
    await page.goto('/' + href);
    await expect(page.locator('main h1').first(), href!).toBeVisible();
  }
});

test('playing a round changes the balance and records history', async ({ page }) => {
  await enter(page, '/game/coin-flip');
  const balance = page.locator('header a[href="#/wallet"]');
  await expect(balance).toContainText('10,000');
  await page.getByRole('button', { name: 'FLIP' }).click();
  await expect(page.locator('main [role=status]')).toContainText(/Landed/, { timeout: 5000 });
  await expect(balance).not.toContainText('10,000 G');
  await page.goto('/#/history');
  await expect(page.locator('main table').last()).toContainText('Coin Flip');
});

test('practice mode does not touch the balance', async ({ page }) => {
  await enter(page, '/game/coin-flip');
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'FLIP' }).click();
  await page.waitForTimeout(1500);
  await expect(page.locator('header a[href="#/wallet"]')).toContainText('10,000');
});

test('invalid bet input is clamped to a whole number', async ({ page }) => {
  await enter(page, '/game/lucky-dice');
  const input = page.locator('#bet-lucky-dice');
  await input.fill('12.7abc');
  await expect(input).toHaveValue('127');
});

test('rules and odds are published for a game', async ({ page }) => {
  await enter(page, '/game/gold-plinko');
  await page.getByRole('button', { name: /Rules & odds/ }).click();
  await expect(page.getByRole('dialog')).toContainText('RTP');
});

test('mobile menu opens and navigates', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile only');
  await enter(page);
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('link', { name: 'Wallet' }).click();
  await expect(page.locator('main h1')).toHaveText('Wallet');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(overflow).toBe(false);
});

test('unknown routes show the custom 404 page', async ({ page }) => {
  await enter(page, '/does-not-exist');
  await expect(page.locator('main')).toContainText("hasn’t been generated yet");
});
