import { defineConfig, devices } from "@playwright/test";

// E2E テストは、発表で見せる操作（登録 → 一覧 → AI の結果）を画面から通す。
// 開発用のデータを汚さないように、バックエンドは .env.test（Neon の test ブランチ）を使い、
// 開発用のサーバーとは別のポート（バックエンド 8100、フロントエンド 5174）で起動する。
// バックエンド（Spring Boot）の起動には時間がかかるので、待ち時間を長めにしている。
const backendPort = 8100;
const frontendPort = 5174;

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${frontendPort}`,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // Windows では gradlew.bat、Mac では ./gradlew で起動する
      command: `${process.platform === "win32" ? "gradlew.bat" : "./gradlew"} bootRun --args=--server.port=${backendPort}`,
      cwd: "../backend",
      url: `http://localhost:${backendPort}/api/health`,
      reuseExistingServer: false,
      timeout: 180_000,
      // OpenAI は呼ばず、決まった出力を返す偽物を使う（工程4で使う）
      env: { ENV_FILE: ".env.test", AI_MOCK: "true" },
    },
    {
      command: `npx vite --port ${frontendPort} --strictPort`,
      url: `http://localhost:${frontendPort}`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { API_PROXY_TARGET: `http://localhost:${backendPort}` },
    },
  ],
});
