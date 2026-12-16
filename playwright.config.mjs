import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    baseURL: "http://127.0.0.1:8080",
    trace: "off",
  },
  webServer: {
    command: "python3 -m http.server 8080",
    url: "http://127.0.0.1:8080/a/",
    reuseExistingServer: true,
    timeout: 15000,
  },
});
