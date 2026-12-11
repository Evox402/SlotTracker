#!/usr/bin/env node
// Read-only check: is the preview worth driving? Port answers, title is right, no console errors on load.
import { createRequire } from 'node:module';
const require = createRequire(`${process.cwd()}/`);
const { chromium } = require('@playwright/test');
const url = process.argv[2] ?? 'http://localhost:4173/SlotTracker/';
const res = await fetch(url).catch((e) => ({ ok: false, status: String(e) }));
if (!res.ok) {
  console.error(`doctor: ${url} answered ${res.status}`);
  process.exit(1);
}
let browser;
try {
  browser = await chromium.launch();
} catch {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
}
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url);
await page.getByRole('heading').first().waitFor();
const title = await page.title();
await browser.close();
const problems = [...(title === 'SlotTracker' ? [] : [`title is "${title}"`]), ...errors];
console.log(problems.length ? `doctor: FAIL ${JSON.stringify(problems)}` : 'doctor: ok');
process.exit(problems.length ? 1 : 0);
