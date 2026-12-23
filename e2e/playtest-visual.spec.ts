import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve(process.cwd(), 'output/playwright');

async function dismissWelcome(page: Page) {
  const modal = page.getByTestId('welcome-guide-modal');
  if (await modal.isVisible().catch(() => false)) {
    await page.getByTestId('welcome-explore-btn').click();
    await expect(modal).toBeHidden();
  }
}

test.describe('Playtester Visual Audit — Beginner UX Upgrade', () => {
  test.beforeAll(() => {
    fs.mkdirSync(OUT, { recursive: true });
  });

  test('Desktop friendly UX captures', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Desktop captures run once');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await expect(page.getByText('Welcome back')).toBeVisible();

    // Re-open Welcome Guide if previously dismissed in earlier test DB
    await page.getByTestId('guide-btn').click();
    await expect(page.getByTestId('welcome-guide-modal')).toBeVisible();
    await page.screenshot({ path: path.join(OUT, 'ux-01-welcome-guide.png') });
    await page.getByTestId('welcome-explore-btn').click();

    // Hub with Start-Here card + Orbital Blueprint Map
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, 'ux-02-hub-desktop.png'), fullPage: true });

    // Mission 1.1 with Concept Primer + opened Glossary Chip (deterministic regardless of progress order)
    await page.getByTestId('world-card-1').click();
    await page.getByTestId('mission-card-1.1').click();
    await expect(page.getByTestId('concept-primer')).toBeVisible();
    await page.getByTestId('glossary-chip-sram').click();
    await expect(page.getByTestId('glossary-chip-card')).toBeVisible();
    await page.screenshot({ path: path.join(OUT, 'ux-03-mission-primer.png'), fullPage: true });

    // Library -> Plain-English Glossary tab
    await page.getByTestId('nav-codex').click();
    await expect(page.getByTestId('glossary-view')).toBeVisible();
    await page.screenshot({ path: path.join(OUT, 'ux-04-glossary-desktop.png') });

    expect(errors).toEqual([]);
  });

  test('Mobile friendly UX captures (Learn | Practice switch)', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'Mobile captures run once');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await dismissWelcome(page);
    await page.getByTestId('start-next-mission-btn').click();
    await expect(page.getByTestId('mobile-stage-learn')).toBeVisible();
    await page.screenshot({ path: path.join(OUT, 'ux-05-mission-learn-mobile.png'), fullPage: true });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);

    await page.getByTestId('mobile-start-practice-btn').click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'ux-06-mission-practice-mobile.png'), fullPage: true });

    expect(errors).toEqual([]);
  });
});
