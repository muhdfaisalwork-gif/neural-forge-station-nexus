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

test.describe('Playtester Visual Audit — 2D Isometric RPG Odyssey', () => {
  test.beforeAll(() => {
    fs.mkdirSync(OUT, { recursive: true });
  });

  test('Desktop RPG Odyssey captures', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Desktop captures run once');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await expect(page.getByText('Welcome back')).toBeVisible();
    await dismissWelcome(page);

    // 1. Playable Isometric World Map
    await expect(page.getByTestId('world-map-canvas')).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT, 'rpg-01-world-map.png'), fullPage: true });

    // 2. Command Hub Briefing
    await page.getByTestId('map-open-hub-btn').click();
    await expect(page.getByTestId('command-hub-view')).toBeVisible();
    await page.getByTestId('hub-choice-1').click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, 'rpg-02-command-hub.png'), fullPage: true });

    // 3. System Loadout Screen
    await page.getByTestId('nav-loadout').click();
    await expect(page.getByTestId('loadout-view')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'rpg-03-loadout.png'), fullPage: true });

    // 4. Knowledge Matrix Skill Tree
    await page.getByTestId('nav-ladder').click();
    await expect(page.getByTestId('skill-tree-view')).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, 'rpg-04-skill-tree.png'), fullPage: true });

    // 5. Walkable Zone Explorer (World 1)
    await page.getByTestId('nav-hub').click();
    await page.getByTestId('world-card-1').click();
    await expect(page.getByTestId('zone-explorer-canvas')).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, 'rpg-05-zone-explorer.png'), fullPage: true });

    // 6. Debug Compilation Arena + S-Rank Victory Scorecard (Mission 1.1)
    await page.getByTestId('mission-card-1.1').click();
    await expect(page.getByTestId('debug-arena-banner')).toBeVisible();
    const lab = page.getByTestId('practice-lab-card');
    await lab.getByRole('button', { name: /SRAM \/ L1-L2/i }).nth(0).click();
    await lab.getByRole('button', { name: /RAM \/ VRAM/i }).nth(1).click();
    await lab.getByRole('button', { name: /NVMe SSD/i }).nth(2).click();
    await lab.getByRole('button', { name: /Object Store/i }).nth(3).click();
    await page.getByRole('button', { name: /Run Memory Allocation Benchmark/i }).click();
    await expect(page.getByTestId('victory-scorecard')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'rpg-06-debug-arena-victory.png'), fullPage: true });

    expect(errors).toEqual([]);
  });

  test('Mobile Zone Explorer capture (Virtual Joystick)', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'Mobile captures run once');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await dismissWelcome(page);
    await page.getByTestId('world-card-1').click();
    await expect(page.getByTestId('zone-explorer-canvas')).toBeVisible();
    await expect(page.getByTestId('virtual-joystick')).toBeVisible();
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
    await page.screenshot({ path: path.join(OUT, 'rpg-07-zone-mobile.png'), fullPage: true });

    expect(errors).toEqual([]);
  });
});
