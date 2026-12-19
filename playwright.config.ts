import { defineConfig, devices } from '@playwright/test';
import { credentialsFor, env, ROLES } from './config/env.config';
import { createRedactingVisitor } from './src/utils/redact';

const isCI = !!process.env.CI;

/**
 * Dashboard (monocart-reporter): one self-contained HTML page with pass-rate trends,
 * results by tag/browser, and attachments. Each run reads the previous run's index.json
 * from the same folder to extend the trend chart (CI restores it from GitHub Pages first).
 * Secrets are replaced with *** in its data, since steps like `Fill "<password>"` record typed values.
 */
const DASHBOARD_DIR = 'monocart-report';

/**
 * Headless by default; pass `--headed` on the CLI (or use the *:headed npm scripts)
 * for visual inspection. No config edits needed to switch modes.
 * The *:headed scripts use one browser and one worker, so only one window is open at a time.
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './tests',
  // Prod is read-only: only @smoke tests run there. A --grep on the CLI narrows this further.
  grep: env.ENV === 'prod' ? /@smoke/ : undefined,
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 10_000 },

  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    [
      'monocart-reporter',
      {
        name: `Awesome Testing (${env.ENV})`,
        outputFile: `${DASHBOARD_DIR}/index.html`,
        trend: `${DASHBOARD_DIR}/index.json`,
        // Every role's password, so a new role is redacted without touching this line.
        visitor: createRedactingVisitor(ROLES.map((role) => credentialsFor(role)?.password)),
        tags: {
          smoke: { background: '#2E7D32' },
          regression: { background: '#1565C0' },
          auth: { background: '#6A1B9A' },
          a11y: { background: '#EF6C00' },
        },
      },
    ],
  ],

  metadata: {
    environment: env.ENV,
    baseURL: env.BASE_URL,
  },

  use: {
    baseURL: env.BASE_URL,
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    // SLOW_MO=500 slows every action by 500ms so headed runs are easy to follow.
    launchOptions: { slowMo: Number(process.env.SLOW_MO ?? 0) },
  },

  projects: [
    // Logs in once and saves the session (see src/fixtures/authState.ts).
    { name: 'setup', testMatch: /.*\.setup\.ts/, use: { ...devices['Desktop Chrome'] } },

    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, dependencies: ['setup'] },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, dependencies: ['setup'] },
    { name: 'Mobile Chrome', use: { ...devices['Pixel 7'] }, dependencies: ['setup'] },
  ],
});
