import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

const systemEdgePath = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const useSystemEdge = process.platform === 'win32' && existsSync(systemEdgePath);
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:5173', ...(useSystemEdge ? { channel: 'msedge' as const } : {}), ...devices['Desktop Chrome'] },
  webServer: { command: `${npmCommand} run dev -- --host localhost`, url: 'http://localhost:5173', reuseExistingServer: !process.env.CI, timeout: 30_000 },
});
