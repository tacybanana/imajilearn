// Shared Playwright launch. PLAYWRIGHT_CHROMIUM can point at an already installed browser.
import { chromium } from "@playwright/test";

export const launch = (args = []) => chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args });

export const viewports = {
  laptop: { width: 1366, height: 768 },
  short: { width: 1280, height: 600 },
  mobile: { width: 390, height: 844 },
  landscape: { width: 844, height: 390 },
};
