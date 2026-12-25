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

test.describe('Playtester Visual Audit — Walkable 2D Isometric Tech HQ RPG', () => {
  test.beforeAll(() => {
    fs.mkdirSync(OUT, { recursive: true });
  });

  test('Desktop Walkable RPG Floors & Level-Up Modal captures', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Desktop captures run once');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await dismissWelcome(page);

    // 1. Home Hub above-the-fold playable world map + Hero Bar
    await expect(page.getByTestId('world-map-canvas')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'rpg-sim-01-home.png'), fullPage: true });

    // 2. Floor 1: Walkable IT Hardware & Rack Room
    await page.getByTestId('hero-play-hq-btn').click();
    await expect(page.getByTestId('arcade-it-specialist-sim')).toBeVisible();
    await expect(page.getByTestId('office-floor-canvas')).toBeVisible();
    await page.keyboard.down('d');
    await page.waitForTimeout(200);
    await page.keyboard.up('d');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'rpg-sim-02-office-floor.png'), fullPage: true });

    // 3. Complete Ticket 1 -> MISSION ACCOMPLISHED! / LEVEL UP! modal
    await page.getByTestId('it-patch-cable-btn').click();
    await page.getByTestId('cli-chip-ip-addr').click();
    await page.getByTestId('it-autofill-nic-btn').click();
    await page.getByTestId('cli-chip-ping-10-10-10-1').click();
    await expect(page.getByTestId('mission-levelup-modal')).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, 'rpg-sim-03-levelup.png'), fullPage: false });
    await page.getByTestId('levelup-continue-btn').click();

    // 4. Floor 2: Network & Cyber Security SOC
    await page.getByRole('button', { name: /Back to Arcade Hub/i }).click();
    await page.getByTestId('play-arcade-network-cyber-sim').click();
    await expect(page.getByTestId('arcade-network-cyber-sim')).toBeVisible();
    await expect(page.getByTestId('office-floor-canvas')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'rpg-sim-04-network-soc.png'), fullPage: true });

    // 5. Floor 3: SysAdmin Odyssey NOC
    await page.getByRole('button', { name: /Back to Arcade Hub/i }).click();
    await page.getByTestId('play-arcade-sysadmin-odyssey-sim').click();
    await expect(page.getByTestId('arcade-sysadmin-odyssey-sim')).toBeVisible();
    await expect(page.getByTestId('office-floor-canvas')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'rpg-sim-05-sysadmin-noc.png'), fullPage: true });

    // 6. Floor 4: Phishing Forensics & Hybrid RAG Lab
    await page.getByRole('button', { name: /Back to Arcade Hub/i }).click();
    await page.getByTestId('play-arcade-phishing-rag-lab').click();
    await expect(page.getByTestId('arcade-phishing-rag-lab')).toBeVisible();
    await expect(page.getByTestId('office-floor-canvas')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'rpg-sim-06-phishing-floor.png'), fullPage: true });

    // 7. NEW Action-RPG 5-Level Boss Campaign Visual Captures
    await page.getByTestId('nav-hub').click();
    await expect(page.getByTestId('play-action-rpg-banner')).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, 'play-01-home-hero.png'), fullPage: false });

    await page.getByTestId('play-action-rpg-btn').click();
    await expect(page.getByTestId('action-rpg-canvas')).toBeVisible();
    // Walk right to grab RJ45 Cat6 Cable & prove side-by-side Guide + Tool Belt + Knowledge Card!
    await page.keyboard.down('d');
    await page.waitForTimeout(550);
    await page.keyboard.up('d');
    await page.keyboard.press('Space');
    await expect(page.getByTestId('rpg-tool-belt')).toContainText('1/3');
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(OUT, 'play-02-level1-combat.png'), fullPage: false });

    await page.getByTestId('rpg-hack-btn').click();
    await expect(page.getByTestId('boss-hack-modal')).toBeVisible();
    await page.getByTestId('boss-l1-patch-btn').click();
    await page.getByTestId('boss-l1-autofill-btn').click();
    await page.getByTestId('boss-l1-ipaddr-btn').click();
    await page.getByTestId('boss-l1-ping-btn').click();
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(OUT, 'play-03-boss-hack-modal.png'), fullPage: false });
    await page.getByTestId('boss-shatter-btn').click();
    await page.waitForTimeout(250);

    await page.getByTestId('rpg-level-btn-2').click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, 'play-04-level2-wyrm.png'), fullPage: false });

    await page.getByTestId('rpg-level-btn-5').click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, 'play-05-level5-leviathan.png'), fullPage: false });

    expect(errors).toEqual([]);
  });

  test('Mobile Walkable Floor & Action-RPG capture (390×844)', async ({ page }, testInfo) => {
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
    await page.getByTestId('hub-play-floor1-btn').click();
    await expect(page.getByTestId('arcade-it-specialist-sim')).toBeVisible();
    await expect(page.getByTestId('office-floor-canvas')).toBeVisible();
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
    await page.screenshot({ path: path.join(OUT, 'rpg-sim-07-mobile-floor.png'), fullPage: true });

    await page.getByTestId('mobile-nav-play').click();
    await expect(page.getByTestId('action-rpg-canvas')).toBeVisible();
    await page.waitForTimeout(300);
    const rpgOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(rpgOverflow).toBe(false);
    await page.screenshot({ path: path.join(OUT, 'play-06-mobile-action-rpg.png'), fullPage: false });

    expect(errors).toEqual([]);
  });
});
