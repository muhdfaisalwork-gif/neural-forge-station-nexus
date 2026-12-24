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

test.describe('Playtester Visual Audit — Dual-Mode Arcade & Cyber Odyssey', () => {
  test.beforeAll(() => {
    fs.mkdirSync(OUT, { recursive: true });
  });

  test('Desktop Arcade & Cyber Odyssey captures', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Desktop captures run once');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await dismissWelcome(page);

    // 1. Arcade Hub + Hall of Fame
    await page.getByTestId('open-arcade-hub-btn').click();
    await expect(page.getByTestId('arcade-hub-view')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'arc-01-arcade-hub.png'), fullPage: true });

    // 2. Super Architect Bros (Mario-style platformer)
    await page.getByTestId('play-arcade-super-architect-bros').click();
    await expect(page.getByTestId('arcade-super-architect-bros')).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, 'arc-02-super-architect-bros.png'), fullPage: true });

    // 3. Sandbox Bros (Snow Bros containment arena)
    await page.getByRole('button', { name: /Back to Arcade Hub/i }).click();
    await page.getByTestId('play-arcade-sandbox-bros').click();
    await expect(page.getByTestId('arcade-sandbox-bros')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'arc-03-sandbox-bros.png'), fullPage: true });

    // 4. Latency Rush (Sonic streaming runner)
    await page.getByRole('button', { name: /Back to Arcade Hub/i }).click();
    await page.getByTestId('play-arcade-latency-rush').click();
    await expect(page.getByTestId('arcade-latency-rush')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'arc-04-latency-rush.png'), fullPage: true });

    // 5. Cut the Prompt & RAG Tower Defense (show RAG TD Tower Explainer card)
    await page.getByRole('button', { name: /Back to Arcade Hub/i }).click();
    await page.getByTestId('play-arcade-cut-prompt-td').click();
    await expect(page.getByTestId('arcade-cut-prompt-td')).toBeVisible();
    await page.getByRole('button', { name: /RAG Tower Defense/i }).click();
    await expect(page.getByTestId('rag-tower-explainer')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'arc-05-cut-prompt-td.png'), fullPage: true });

    // 5b. Post-run Learning Debrief + Hall of Fame submit form
    await page.getByRole('button', { name: /Save Score/i }).click();
    await expect(page.getByTestId('arcade-learning-debrief')).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, 'arc-09-debrief.png'), fullPage: true });

    // 6. 4-Act Citadel of Cyber-Defense
    await page.getByTestId('nav-cyber').click();
    await expect(page.getByTestId('cyber-citadel-view')).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, 'arc-06-cyber-citadel.png'), fullPage: true });

    // 7. Plug-First Hardware Lab + Pocket Toolkit Drawer
    await page.getByTestId('nav-hub').click();
    await page.getByTestId('open-plug-first-btn').click();
    await expect(page.getByTestId('plug-first-lab')).toBeVisible();
    await page.getByTestId('plug-rj45-btn').click();
    await page.getByTestId('plug-gpu-btn').click();
    await page.getByTestId('toolkit-btn').click();
    await expect(page.getByTestId('pocket-toolkit-drawer')).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, 'arc-07-toolkit-plugfirst.png'), fullPage: true });

    expect(errors).toEqual([]);
  });

  test('Mobile Arcade Hub & Super Architect Bros capture', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'Mobile captures run once');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await dismissWelcome(page);
    await page.getByTestId('mobile-nav-arcade').click();
    await expect(page.getByTestId('arcade-hub-view')).toBeVisible();
    await page.getByTestId('play-arcade-super-architect-bros').click();
    await expect(page.getByTestId('arcade-touch-controls')).toBeVisible();
    await page.waitForTimeout(250);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
    await page.screenshot({ path: path.join(OUT, 'arc-08-arcade-mobile.png'), fullPage: true });

    expect(errors).toEqual([]);
  });
});
