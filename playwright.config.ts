import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'output/playwright-report', open: 'never' }]],
  outputDir: 'output/playwright/test-results',
  use: {
    baseURL: 'http://127.0.0.1:3100',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'tablet',
      use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 }, hasTouch: true },
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, hasTouch: true },
    },
  ],
  webServer: {
    command: 'node --import tsx server/index.ts --port 3100 --no-open',
    url: 'http://127.0.0.1:3100/api/health',
    env: {
      NEURAL_FORGE_DB_PATH: 'output/playwright/e2e.sqlite',
      PORT: '3100',
    },
    reuseExistingServer: false,
    timeout: 30000,
  },
});
