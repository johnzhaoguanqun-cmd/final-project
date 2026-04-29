const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  timeout: 45_000,
  expect: {
    timeout: 8_000
  },
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "output/playwright/report" }]
  ],
  outputDir: "output/playwright/test-artifacts",
  use: {
    baseURL: "http://127.0.0.1:8000",
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "off"
  },
  webServer: {
    command: "node tools/serve.js",
    url: "http://127.0.0.1:8000/index.html",
    reuseExistingServer: true,
    timeout: 120_000
  }
});

