#!/usr/bin/env node
// Read-only: is the instance at <url> worth driving? Usage: node doctor.mjs [url]
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://localhost:4173/SlotTracker/';
const problems = [];

const res = await fetch(url).catch((e) => ({ status: 0, error: String(e) }));
if (res.status !== 200) problems.push(`GET ${url} -> ${res.status} ${res.error ?? ''}`);

if (!problems.length) {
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
  const title = await page.title();
  if (title !== 'SlotTracker') problems.push(`title is "${title}", expected "SlotTracker"`);
  await page.getByRole('heading').first().waitFor({ timeout: 5000 }).catch(() => problems.push('no heading rendered'));
  if (errors.length) problems.push(`console errors on load: ${errors.join(' | ')}`);
  await browser.close();
}

console.log(JSON.stringify({ ok: problems.length === 0, url, problems }));
process.exit(problems.length ? 1 : 0);
