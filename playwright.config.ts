import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 3,
  use: { baseURL: 'http://127.0.0.1:5198', viewport: { width: 1280, height: 720 } },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 720 } } },
  ],
  webServer: { command: 'npx vite --port 5198 --strictPort', url: 'http://127.0.0.1:5198', reuseExistingServer: true },
});
