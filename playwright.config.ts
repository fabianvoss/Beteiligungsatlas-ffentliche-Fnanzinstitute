import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  // By default only those above five minutes are told.
  reportSlowTests: { max: 10, threshold: 20_000 },
  use: {
    channel: process.env.CHROME_CHANNEL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    offline: !process.env.ATLAS_URL,
    locale: "de-DE",
  },
  projects: [
    { name: "Desktop" },
    {
      name: "Mobil",
      use: { hasTouch: true, viewport: { width: 375, height: 812 } },
    },
    // Every browser on an iPhone runs on WebKit. It is not installed everywhere,
    // so this project only exists where it is asked for, as in the CI.
    ...(process.env.WEBKIT
      ? [
          {
            name: "iPhone",
            // WebKit draws in software. Side by side, tests run out of time.
            workers: 1,
            use: {
              ...devices["iPhone 15"],
              channel: undefined,
              launchOptions: {},
            },
          },
        ]
      : []),
  ],
});
