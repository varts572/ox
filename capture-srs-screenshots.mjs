// capture-srs-screenshots.mjs
// Jalankan di C:\Projects\oxnb saat `npm run dev` aktif di http://localhost:3000
// Perintah: npx -y playwright@latest test --version || node capture-srs-screenshots.mjs
// Cara termudah (tanpa menambah dependency ke package.json):
//   npm install --no-save playwright && npx playwright install chromium && node capture-srs-screenshots.mjs

import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.SRS_BASE_URL || 'http://localhost:3000';
const OUT_DIR = path.join(process.cwd(), 'srs-screenshots');

const ADMIN_EMAIL = process.env.SRS_ADMIN_EMAIL || 'admin@oxanoble.id';
const ADMIN_PASSWORD = process.env.SRS_ADMIN_PASSWORD || 'AdminOxa2026!';

async function waitPageStable(page, extraMs = 900) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(extraMs);
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });

  try {
    // 1. DESKTOP PUBLIC PAGES (1440 x 900)
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await desktopCtx.newPage();

    console.log('1/8 Memotret Beranda & Katalog (Desktop)...');
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await waitPageStable(page, 1200);
    await page.screenshot({ path: path.join(OUT_DIR, '01-katalog-desktop.png') });

    console.log('2/8 Memotret Peta Interaktif MapLibre (Desktop)...');
    await page.goto(`${BASE_URL}/peta`, { waitUntil: 'domcontentloaded' });
    await waitPageStable(page, 2500);
    await page.screenshot({ path: path.join(OUT_DIR, '02-peta-interaktif-desktop.png') });

    console.log('3/8 Memotret Detail Properti & Sticky Action Card...');
    await page.goto(
      `${BASE_URL}/properti/rumah-mewah-3-lantai-bukit-golf-pik-1`,
      { waitUntil: 'domcontentloaded' },
    );
    await waitPageStable(page, 1500);
    await page.screenshot({ path: path.join(OUT_DIR, '03-detail-properti-desktop.png') });

    console.log('4/8 Memotret Smart Property Finder...');
    await page.goto(`${BASE_URL}/pencarian-pintar`, { waitUntil: 'domcontentloaded' });
    await waitPageStable(page, 900);
    await page.screenshot({ path: path.join(OUT_DIR, '04-pencarian-pintar-desktop.png') });

    console.log('5/8 Memotret Direktori Kawasan & Cluster...');
    await page.goto(`${BASE_URL}/kawasan`, { waitUntil: 'domcontentloaded' });
    await waitPageStable(page, 900);
    await page.screenshot({ path: path.join(OUT_DIR, '05-direktori-kawasan-desktop.png') });

    // 2. LOGIN ADMIN -> PANEL INTERNAL
    console.log('Login Admin untuk memotret Panel Internal...');
    await page.goto(`${BASE_URL}/masuk`, { waitUntil: 'domcontentloaded' });
    await waitPageStable(page, 600);
    await page.fill('#login-email', ADMIN_EMAIL);
    await page.fill('#login-password', ADMIN_PASSWORD);
    await Promise.all([
      page.waitForURL(/\/admin/, { timeout: 15000 }),
      page.click('button[type="submit"]'),
    ]);
    await waitPageStable(page, 1200);

    console.log('6/8 Memotret Kanban CRM 7 Tahap (/admin/crm)...');
    await page.goto(`${BASE_URL}/admin/crm`, { waitUntil: 'domcontentloaded' });
    await waitPageStable(page, 1200);
    await page.screenshot({ path: path.join(OUT_DIR, '06-admin-kanban-crm.png') });

    console.log('7/8 Memotret Pusat Analitik & Pertumbuhan (/admin/analitik)...');
    await page.goto(`${BASE_URL}/admin/analitik`, { waitUntil: 'domcontentloaded' });
    await waitPageStable(page, 1600);
    await page.screenshot({ path: path.join(OUT_DIR, '07-admin-analitik-eksekutif.png') });

    await desktopCtx.close();

    // 3. MOBILE PUBLIC VIEW (390 x 844 — Ergonomi Senior & Bottom Dock 5-Tab)
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const mPage = await mobileCtx.newPage();

    console.log('8/8 Memotret Tampilan Mobile Detail Properti + Bottom Dock...');
    await mPage.goto(
      `${BASE_URL}/properti/rumah-mewah-3-lantai-bukit-golf-pik-1`,
      { waitUntil: 'domcontentloaded' },
    );
    await waitPageStable(mPage, 1500);
    await mPage.screenshot({ path: path.join(OUT_DIR, '08-detail-properti-mobile.png') });

    await mobileCtx.close();
    console.log(`\nSelesai! 8 cuplikan layar tersimpan di: ${OUT_DIR}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('Gagal memotret cuplikan layar:', err);
  process.exit(1);
});
