#!/usr/bin/env node
// Chrome's own installability check (what Lighthouse's old PWA category used) via CDP.
// Usage: node installability.mjs [url]   Prints {ok, installabilityErrors, serviceWorkers}; exit 1 if not installable.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://localhost:4173/SlotTracker/';
// A persistent context is required: Chrome reports "in-incognito" for ordinary contexts.
const userDir = mkdtempSync(join(tmpdir(), 'verify-app-'));
let browser;
try {
  browser = await chromium.launchPersistentContext(userDir);
} catch {
  browser = await chromium.launchPersistentContext(userDir, { executablePath: process.env.CHROME_PATH });
}
const page = await browser.newPage();
await page.goto(url);
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload();
const cdp = await page.context().newCDPSession(page);
const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
const serviceWorkers = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map((r) => r.scope));
await browser.close();
rmSync(userDir, { recursive: true, force: true });
const ok = installabilityErrors.length === 0 && serviceWorkers.length > 0;
console.log(JSON.stringify({ ok, installabilityErrors, serviceWorkers }));
process.exit(ok ? 0 : 1);
