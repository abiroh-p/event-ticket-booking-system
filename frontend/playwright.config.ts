import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',

  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,

  timeout: 60_000,

  expect: {
    timeout: 10_000,
  },

  reporter: [
    ['list'],
    ['html', {
      outputFolder: 'playwright-report',
      open: 'never',
    }],
    ['junit', {
      outputFile: 'test-results/junit.xml',
    }],
  ],

  outputDir: 'test-results/artifacts',

  use: {
    baseURL: 'http://127.0.0.1:5174',

    headless: true,
    actionTimeout: 10_000,
    navigationTimeout: 15_000,

    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',

    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
  },

  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: {
          width: 1440,
          height: 900,
        },
      },
    },
  ],

  webServer: [
    {
      command: 'bash ../scripts/start-e2e-backend.sh',

      url: 'http://127.0.0.1:8001/api/schema/',

      reuseExistingServer: false,
      timeout: 120_000,

      stdout: 'pipe',
      stderr: 'pipe',
    },
    {
      command:
        'BACKEND_PROXY_TARGET=http://127.0.0.1:8001 VITE_API_BASE_URL=/api npm run dev -- --host 127.0.0.1 --port 5174 --strictPort',

      url: 'http://127.0.0.1:5174',

      reuseExistingServer: false,
      timeout: 60_000,

      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
})
