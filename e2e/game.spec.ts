import { test, expect, type Page } from '@playwright/test';

async function dismissWelcomeIfOpen(page: Page) {
  const modal = page.getByTestId('welcome-guide-modal');
  if (await modal.isVisible().catch(() => false)) {
    await page.getByTestId('welcome-explore-btn').click();
    await expect(modal).toBeHidden();
  }
}

async function ensurePracticeTab(page: Page) {
  const tab = page.getByTestId('mobile-stage-practice');
  if (await tab.isVisible().catch(() => false)) {
    await tab.click();
  }
}

test.describe('Neural Forge: Station Nexus — Full E2E Flow', () => {
  test('Welcome Guide, Hub Start-Here, QR modal, Glossary, settings & audio', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await expect(page.getByText('Welcome back')).toBeVisible();
    await dismissWelcomeIfOpen(page);

    await expect(page.getByTestId('start-here-card')).toBeVisible();
    await expect(page.getByTestId('world-card-1')).toBeVisible();
    await expect(page.getByTestId('world-card-6')).toBeVisible();

    // Check zero horizontal overflow on current viewport (desktop, tablet, mobile)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);

    // Open QR Connect Mobile modal
    await page.getByTestId('connect-mobile-btn').click();
    await expect(page.getByTestId('connect-device-modal')).toBeVisible();
    await expect(page.getByAltText('LAN QR Code')).toBeVisible();
    await page.getByLabel('Close modal').click();

    // Toggle audio mute
    await page.getByTestId('audio-mute-btn').click();
    await expect(page.getByLabel('Unmute audio')).toBeVisible();
    await page.getByTestId('audio-mute-btn').click();

    // Re-open Quick Start Guide via ? Guide button
    await page.getByTestId('guide-btn').click();
    await expect(page.getByTestId('welcome-guide-modal')).toBeVisible();
    await page.getByTestId('welcome-explore-btn').click();

    // Open settings drawer
    await page.getByTestId('settings-btn').click();
    await expect(page.getByTestId('settings-drawer')).toBeVisible();
    await page.getByLabel('Close settings').click();

    // Library -> Plain-English Glossary search
    const desktopNav = page.getByTestId('nav-codex');
    if (await desktopNav.isVisible().catch(() => false)) {
      await desktopNav.click();
    } else {
      await page.getByTestId('mobile-nav-codex').click();
    }
    await expect(page.getByTestId('glossary-view')).toBeVisible();
    await page.getByTestId('glossary-search').fill('KV Cache');
    await expect(page.getByText('KV Cache (Key-Value Cache)')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Mission 1.1 Concept Primer, Glossary Chip, solve, Takeaway & SQLite persistence', async ({ page }) => {
    await page.goto('/');
    await dismissWelcomeIfOpen(page);

    await page.getByTestId('world-card-1').click();
    await expect(page.getByTestId('world-view-1')).toBeVisible();

    await page.getByTestId('mission-card-1.1').click();
    await expect(page.getByTestId('mission-view-1.1')).toBeVisible();

    // Tap a plain-English glossary chip
    await expect(page.getByTestId('concept-primer')).toBeVisible();
    await page.getByTestId('glossary-chip-sram').click();
    await expect(page.getByTestId('glossary-chip-card')).toContainText('desk');

    // Switch to Practice Lab on mobile viewports
    await ensurePracticeTab(page);

    // Solve Memory Hierarchy Profiler
    const lab = page.getByTestId('practice-lab-card');
    await lab.getByRole('button', { name: /SRAM \/ L1-L2/i }).nth(0).click();
    await lab.getByRole('button', { name: /RAM \/ VRAM/i }).nth(1).click();
    await lab.getByRole('button', { name: /NVMe SSD/i }).nth(2).click();
    await lab.getByRole('button', { name: /Object Store/i }).nth(3).click();

    await page.getByRole('button', { name: /Run Memory Allocation Benchmark/i }).click();
    await expect(page.getByTestId('mission-result-card')).toContainText('Contract Cleared!');
    await expect(page.getByTestId('real-world-takeaway')).toBeVisible();
    await expect(page.getByTestId('pareto-chart')).toContainText('Beat Target');

    // Reload page and confirm persistence from host SQLite DB
    await page.reload();
    await dismissWelcomeIfOpen(page);
    await page.getByTestId('world-card-1').click();
    await expect(page.getByTestId('mission-card-1.1')).toContainText('/100');
  });

  test('World 1.4 SQLite WASM boss shows Advance to World 2 + World 5.3 QuickJS-WASM boss', async ({ page }) => {
    await page.goto('/');
    await dismissWelcomeIfOpen(page);
    await page.getByTestId('world-card-1').click();
    await page.getByTestId('mission-card-1.4').click();
    await ensurePracticeTab(page);
    await page.getByRole('button', { name: /Load Fix Template/i }).click();
    await page.getByRole('button', { name: /Execute & Audit Tenant Isolation/i }).click();
    await expect(page.getByTestId('mission-result-card')).toContainText('Contract Cleared!', { timeout: 15000 });
    await expect(page.getByTestId('advance-next-world-btn')).toBeVisible();

    await page.goto('/');
    await dismissWelcomeIfOpen(page);
    await page.getByTestId('world-card-5').click();
    await page.getByTestId('mission-card-5.3').click();
    await ensurePracticeTab(page);
    await page.getByRole('button', { name: /QuickJS-WASM VM/i }).click();
    await page.getByLabel(/Enable Strict AST Allowlist/i).check();
    await page.getByRole('button', { name: /Run Escape & Benign Suite/i }).click();
    await expect(page.getByTestId('mission-result-card')).toContainText('Contract Cleared!', { timeout: 15000 });
  });

  test('World 3.2 Attention Matrix + World 5.1 React Flow DAG render cleanly', async ({ page }) => {
    await page.goto('/');
    await dismissWelcomeIfOpen(page);
    await page.getByTestId('world-card-3').click();
    await page.getByTestId('mission-card-3.2').click();
    await ensurePracticeTab(page);
    await page.getByRole('button', { name: /Open 3D Transformer Explorer/i }).click();
    await expect(page.getByText(/3D Attention Tower View/i)).toBeVisible({ timeout: 10000 });

    await page.goto('/');
    await dismissWelcomeIfOpen(page);
    await page.getByTestId('world-card-5').click();
    await page.getByTestId('mission-card-5.1').click();
    await ensurePracticeTab(page);
    await expect(page.getByText('Shadow Flow DAG (React Flow)')).toBeVisible();
  });

  test('Simulated host PC server offline shows clear offline overlay and recovers', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Welcome back')).toBeVisible();
    await dismissWelcomeIfOpen(page);

    // Intercept /api/health to simulate PC server stopping
    await page.route('**/api/health', (route) => route.abort('connectionrefused'));
    await expect(page.getByTestId('host-offline-overlay')).toBeVisible({ timeout: 8000 });
    await expect(page.getByText('Host PC Server Offline')).toBeVisible();

    // Restore server response and retry
    await page.unroute('**/api/health');
    await page.getByRole('button', { name: /Retry Connection/i }).click();
    await expect(page.getByTestId('host-offline-overlay')).toBeHidden({ timeout: 8000 });
  });

  test('RPG Odyssey: World Map, Zone Explorer, Command Hub, Loadout, Skill Tree & Debug Arena', async ({ page }) => {
    await page.goto('/');
    await dismissWelcomeIfOpen(page);

    // World Map renders cleanly
    await expect(page.getByTestId('world-map-canvas')).toBeVisible();

    // Command Hub dialogue choices
    await page.getByTestId('map-open-hub-btn').click();
    await expect(page.getByTestId('command-hub-view')).toBeVisible();
    await page.getByTestId('hub-choice-1').click();
    await expect(page.getByTestId('hub-launch-recommended-btn')).toBeVisible();

    // Loadout screen + artifact slot inspector
    await page.getByRole('button', { name: /Back to World Map/i }).click();
    await page.getByTestId('map-open-loadout-btn').click();
    await expect(page.getByTestId('loadout-view')).toBeVisible();
    await page.getByTestId('artifact-slot-1.4').click();
    await expect(page.getByTestId('artifact-inspector')).toContainText('Supabase RLS Lockbox');

    // Skill Tree constellation
    await page.getByRole('button', { name: /World Map/i }).first().click();
    await page.getByTestId('map-open-skilltree-btn').click();
    await expect(page.getByTestId('skill-tree-view')).toBeVisible();
    await page.getByTestId('skill-node-node-5.1').click();
    await expect(page.getByTestId('skill-node-inspector')).toContainText("Kahn's DAG Swarm");

    // Enter World 1 -> walkable Zone Explorer + keyboard move + zero overflow
    await page.getByRole('button', { name: /World Map/i }).first().click();
    await page.getByTestId('world-card-1').click();
    await expect(page.getByTestId('zone-explorer-canvas')).toBeVisible();
    await page.keyboard.down('d');
    await page.waitForTimeout(180);
    await page.keyboard.up('d');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);

    // Enter Mission 1.1 -> Debug Arena + pass triggers Victory Scorecard
    await page.getByTestId('mission-card-1.1').click();
    await ensurePracticeTab(page);
    await expect(page.getByTestId('debug-arena-banner')).toBeVisible();
    const lab = page.getByTestId('practice-lab-card');
    await lab.getByRole('button', { name: /SRAM \/ L1-L2/i }).nth(0).click();
    await lab.getByRole('button', { name: /RAM \/ VRAM/i }).nth(1).click();
    await lab.getByRole('button', { name: /NVMe SSD/i }).nth(2).click();
    await lab.getByRole('button', { name: /Object Store/i }).nth(3).click();
    await page.getByRole('button', { name: /Run Memory Allocation Benchmark/i }).click();
    await expect(page.getByTestId('victory-scorecard')).toBeVisible();
  });

  test('Dual-Mode Arcade Hub, 4 Cabinets, Hall of Fame, Cyber Citadel, Pocket Toolkit & Plug-First Lab', async ({ page }) => {
    await page.goto('/');
    await dismissWelcomeIfOpen(page);

    // Zero horizontal overflow on Hub with new dual-mode strip & header icons
    const hubOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(hubOverflow).toBe(false);

    // Pocket Toolkit Drawer (CIDR + VRAM)
    await page.getByTestId('toolkit-btn').click();
    await expect(page.getByTestId('pocket-toolkit-drawer')).toBeVisible();
    await expect(page.getByTestId('toolkit-cidr-result')).toContainText('254');
    await page.getByTestId('toolkit-tab-vram').click();
    await expect(page.getByTestId('toolkit-vram-result')).toContainText('Total VRAM');
    await page.getByLabel('Close toolkit').click();

    // Plug-First Hardware Lab
    await page.getByTestId('open-plug-first-btn').click();
    await expect(page.getByTestId('plug-first-lab')).toBeVisible();
    await page.getByTestId('plug-rj45-btn').click();
    await page.getByTestId('plug-gpu-btn').click();
    await page.getByTestId('plug-killswitch-btn').click();
    await expect(page.getByTestId('plug-first-complete')).toBeVisible();

    // 4-Act Citadel of Cyber-Defense
    await page.getByRole('button', { name: /Back to World Map/i }).click();
    await page.getByTestId('open-cyber-citadel-btn').click();
    await expect(page.getByTestId('cyber-citadel-view')).toBeVisible();
    await page.getByTestId('cyber-act-4').click();
    await expect(page.getByRole('heading', { name: 'Act 4: OWASP Agentic Citadel' })).toBeVisible();

    // Arcade Hub -> launch Super Architect Bros -> check Learning Bar -> Finish & Save -> check Debrief
    await page.getByRole('button', { name: /Back to Hub/i }).click();
    await page.getByTestId('open-arcade-hub-btn').click();
    await expect(page.getByTestId('arcade-hub-view')).toBeVisible();
    await page.getByTestId('play-arcade-super-architect-bros').click();
    await expect(page.getByTestId('arcade-super-architect-bros')).toBeVisible();
    await expect(page.getByTestId('arcade-concept-ticker')).toBeVisible();
    const legend = page.getByTestId('arcade-learning-legend');
    if (!(await legend.isVisible().catch(() => false))) {
      await page.getByRole('button', { name: /Legend/i }).click();
    }
    await expect(legend).toBeVisible();
    await page.getByRole('button', { name: /Finish & Save/i }).click();
    await expect(page.getByTestId('arcade-learning-debrief')).toBeVisible();
    await page.getByTestId('arcade-alias-input').fill('E2EHero');
    await page.getByTestId('arcade-submit-score-btn').click();
    await expect(page.getByTestId('arcade-learning-debrief')).toBeVisible();
    await page.getByRole('button', { name: /Back to Arcade Hub/i }).click();
    await expect(page.getByTestId('hall-of-fame-panel')).toContainText('E2EHero');

    // Quick smoke render of remaining 3 cabinets
    await page.getByTestId('play-arcade-sandbox-bros').click();
    await expect(page.getByTestId('arcade-sandbox-bros')).toBeVisible();
    await page.getByRole('button', { name: /Back to Arcade Hub/i }).click();

    await page.getByTestId('play-arcade-latency-rush').click();
    await expect(page.getByTestId('arcade-latency-rush')).toBeVisible();
    await page.getByRole('button', { name: /Back to Arcade Hub/i }).click();

    await page.getByTestId('play-arcade-cut-prompt-td').click();
    await expect(page.getByTestId('arcade-cut-prompt-td')).toBeVisible();

    const arcOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(arcOverflow).toBe(false);
  });
});
