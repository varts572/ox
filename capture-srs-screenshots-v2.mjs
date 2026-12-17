// capture-srs-screenshots-v2.mjs
// Memotret 18 cuplikan layar fitur unggulan Oxa Noble PIK 1 & 2 (Desktop 1440x900 & Mobile 390x844, 2x Retina)
// Jalankan di C:\Projects\oxnb saat `npm run dev` aktif di http://localhost:3000

import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.SRS_BASE_URL || 'http://localhost:3000';
const OUT_DIR = path.join(process.cwd(), 'srs-screenshots');

const ADMIN_EMAIL = process.env.SRS_ADMIN_EMAIL || 'admin@oxanoble.id';
const ADMIN_PASSWORD = process.env.SRS_ADMIN_PASSWORD || 'AdminOxa2026!';

async function waitStable(page, extraMs = 1000) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(extraMs);
}

async function safeShot(label, fn) {
  try {
    console.log(label);
    await fn();
  } catch (err) {
    console.warn(`  [SKIP] ${label} gagal: ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });

  try {
    // =========================================================
    // A. DESKTOP PUBLIC & INTERACTIVE AI FEATURES (1440 x 900)
    // =========================================================
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await desktopCtx.newPage();

    await safeShot('01/18 Beranda & Katalog Properti (Hero + Capsule Search + 6 Kategori)...', async () => {
      await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
      await waitStable(page, 1300);
      await page.screenshot({ path: path.join(OUT_DIR, '01-beranda-katalog-desktop.png') });
    });

    await safeShot('02/18 Peta Interaktif MapLibre (Pin Harga + Popup + Radius Privasi ±200m)...', async () => {
      await page.goto(`${BASE_URL}/peta`, { waitUntil: 'domcontentloaded' });
      await waitStable(page, 2800);
      await page.screenshot({ path: path.join(OUT_DIR, '02-peta-maplibre-popup.png') });
    });

    await safeShot('03/18 Detail Properti (Galeri Bento + Spesifikasi + Sticky Action Card)...', async () => {
      await page.goto(`${BASE_URL}/properti/rumah-mewah-3-lantai-bukit-golf-pik-1`, {
        waitUntil: 'domcontentloaded',
      });
      await waitStable(page, 1500);
      await page.screenshot({ path: path.join(OUT_DIR, '03-detail-properti-desktop.png') });
    });

    await safeShot('04/18 Floating Chatbot AI Context-Aware (Membahas Unit + Jawaban Grounded)...', async () => {
      const openBtn = page.locator('button[aria-label="Buka Asisten AI Properti"]');
      if (await openBtn.isVisible()) {
        await openBtn.click();
        await page.waitForTimeout(500);
      }
      const chip = page.getByRole('button', { name: 'Apa hotspot terdekat dari unit ini?' });
      if (await chip.isVisible()) {
        await chip.click();
        await waitStable(page, 2200);
      }
      await page.screenshot({ path: path.join(OUT_DIR, '04-chatbot-ai-context-aware.png') });
    });

    await safeShot('05/18 Penjadwalan Survei Lokasi (Kalender >=48px & Cek Slot Anti-Bentrok)...', async () => {
      await page.goto(`${BASE_URL}/properti/rumah-mewah-3-lantai-bukit-golf-pik-1/survei`, {
        waitUntil: 'domcontentloaded',
      });
      await waitStable(page, 1300);
      await page.screenshot({ path: path.join(OUT_DIR, '05-jadwal-survei-anti-bentrok.png') });
    });

    await safeShot('06/18 Smart Property Finder — Hasil Rekomendasi (Badge Cocok X dari 6 Kriteria)...', async () => {
      await page.goto(`${BASE_URL}/pencarian-pintar`, { waitUntil: 'domcontentloaded' });
      await waitStable(page, 800);
      // Jalankan wizard 6 langkah agar langsung menampilkan hasil rekomendasi transparan
      for (let step = 1; step <= 5; step += 1) {
        const nextBtn = page.getByRole('button', { name: 'Lanjut' });
        if (await nextBtn.isVisible()) {
          await nextBtn.click();
          await page.waitForTimeout(250);
        }
      }
      const finishBtn = page.getByRole('button', { name: 'Lihat Rekomendasi Unit' });
      if (await finishBtn.isVisible()) {
        await finishBtn.click();
        await waitStable(page, 1200);
      }
      await page.screenshot({ path: path.join(OUT_DIR, '06-smart-finder-hasil.png') });
    });

    await safeShot('07/18 Perbandingan Properti + AI Comparator (4 Prioritas & Nilai Terbaik)...', async () => {
      await page.goto(`${BASE_URL}/bandingkan`, { waitUntil: 'domcontentloaded' });
      await waitStable(page, 900);
      const quickCompareBtn = page.getByRole('button', { name: 'Bandingkan 2 Unit Rekomendasi' });
      if (await quickCompareBtn.isVisible()) {
        await quickCompareBtn.click();
        await waitStable(page, 2200);
      }
      await page.screenshot({ path: path.join(OUT_DIR, '07-ai-comparator-bandingkan.png') });
    });

    await safeShot('08/18 Direktori Kawasan & Cluster PIK 1 vs PIK 2 (/kawasan)...', async () => {
      await page.goto(`${BASE_URL}/kawasan`, { waitUntil: 'domcontentloaded' });
      await waitStable(page, 1000);
      await page.screenshot({ path: path.join(OUT_DIR, '08-direktori-kawasan.png') });
    });

    // =========================================================
    // B. PANEL ADMIN INTERNAL (KPI, AI DRAFT, AUTO-MATCHING, CRM, ANALITIK BI)
    // =========================================================
    console.log('Login sebagai Administrator untuk memotret Panel Internal...');
    await page.goto(`${BASE_URL}/masuk`, { waitUntil: 'domcontentloaded' });
    await waitStable(page, 600);
    await page.fill('#login-email', ADMIN_EMAIL);
    await page.fill('#login-password', ADMIN_PASSWORD);
    await Promise.all([
      page.waitForURL(/\/admin/, { timeout: 15000 }),
      page.click('button[type="submit"]'),
    ]);
    await waitStable(page, 1400);

    await safeShot('09/18 Dashboard Admin KPI + Widget Kesehatan Bisnis + Recharts...', async () => {
      await page.screenshot({ path: path.join(OUT_DIR, '09-admin-dashboard-kpi.png') });
    });

    await safeShot('10/18 Kelola Properti — Form 6 Tab + Asisten Penulis AI & Penghitung SEO...', async () => {
      await page.goto(`${BASE_URL}/admin/properti`, { waitUntil: 'domcontentloaded' });
      await waitStable(page, 1000);
      const editBtn = page.getByRole('button', { name: 'Edit' }).first();
      if (await editBtn.isVisible()) {
        await editBtn.click();
        await page.waitForTimeout(600);
        await page.evaluate(() => window.scrollBy(0, 320));
        await page.waitForTimeout(300);
      }
      await page.screenshot({ path: path.join(OUT_DIR, '10-admin-properti-ai-draft.png') });
    });

    await safeShot('11/18 Kelola Properti — Modal Auto-Matching Listing ke Prospek Lama (Opt-In)...', async () => {
      await page.goto(`${BASE_URL}/admin/properti`, { waitUntil: 'domcontentloaded' });
      await waitStable(page, 900);
      const matchBtn = page.getByRole('button', { name: 'Cari Prospek Cocok' }).first();
      if (await matchBtn.isVisible()) {
        await matchBtn.click();
        await waitStable(page, 1200);
      }
      await page.screenshot({ path: path.join(OUT_DIR, '11-admin-properti-auto-matching.png') });
    });

    await safeShot('12/18 Kanban CRM 7 Tahap + Slide-Over Timeline LeadActivity & Template WA 1-Klik...', async () => {
      await page.goto(`${BASE_URL}/admin/crm`, { waitUntil: 'domcontentloaded' });
      await waitStable(page, 1200);
      const leadCardBtn = page.locator('article button').filter({ hasText: 'Timeline' }).first();
      if (await leadCardBtn.isVisible()) {
        await leadCardBtn.click();
        await waitStable(page, 1000);
      }
      await page.screenshot({ path: path.join(OUT_DIR, '12-admin-kanban-crm-timeline.png') });
    });

    await safeShot('13/18 Pusat Analitik — Ringkasan Eksekutif & 4 Kartu Skor Kesehatan...', async () => {
      await page.goto(`${BASE_URL}/admin/analitik`, { waitUntil: 'domcontentloaded' });
      await waitStable(page, 1500);
      await page.screenshot({ path: path.join(OUT_DIR, '13-admin-analitik-eksekutif.png') });
    });

    await safeShot('14/18 Pusat Analitik — Tab Traffic (Campaign ROI & Heatmap Jam Sibuk WIB)...', async () => {
      const trafficTab = page.getByRole('tab', { name: 'Traffic & Kunjungan' });
      if (await trafficTab.isVisible()) {
        await trafficTab.click();
        await waitStable(page, 1000);
        // Scroll ke bagian Campaign ROI & Heatmap Jam Sibuk WIB
        const roiHeading = page.getByText('Atribusi Kanal', { exact: false }).first();
        if (await roiHeading.isVisible()) {
          await roiHeading.scrollIntoViewIfNeeded();
          await page.waitForTimeout(500);
        }
      }
      await page.screenshot({ path: path.join(OUT_DIR, '14-admin-analitik-traffic-heatmap.png') });
    });

    await safeShot('15/18 Pusat Analitik — Tab Audit SEO (Checklist Teknis & Skor per Unit)...', async () => {
      await page.evaluate(() => window.scrollTo(0, 0));
      const seoTab = page.getByRole('tab', { name: 'Audit SEO' });
      if (await seoTab.isVisible()) {
        await seoTab.click();
        await waitStable(page, 900);
      }
      await page.screenshot({ path: path.join(OUT_DIR, '15-admin-analitik-seo.png') });
    });

    await safeShot('16/18 Pusat Analitik — Tab Penjualan & CRM (Full Funnel, SLA & Umur Stok)...', async () => {
      await page.evaluate(() => window.scrollTo(0, 0));
      const salesTab = page.getByRole('tab', { name: 'Penjualan & CRM' });
      if (await salesTab.isVisible()) {
        await salesTab.click();
        await waitStable(page, 1000);
        const funnelHeading = page.getByText('Corong Penjualan', { exact: false }).first();
        if (await funnelHeading.isVisible()) {
          await funnelHeading.scrollIntoViewIfNeeded();
          await page.waitForTimeout(500);
        }
      }
      await page.screenshot({ path: path.join(OUT_DIR, '16-admin-analitik-sales-bi.png') });
    });

    await safeShot('17/18 Log Percakapan Chatbot AI (/admin/chat)...', async () => {
      await page.goto(`${BASE_URL}/admin/chat`, { waitUntil: 'domcontentloaded' });
      await waitStable(page, 1000);
      await page.screenshot({ path: path.join(OUT_DIR, '17-admin-log-chatbot.png') });
    });

    await desktopCtx.close();

    // =========================================================
    // C. MOBILE VIEW (390 x 844 — Ergonomi Usia 45-65+ & Bottom Dock)
    // =========================================================
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const mPage = await mobileCtx.newPage();

    await safeShot('18/18 Tampilan Mobile Detail Properti + Unified Bottom Dock (Slot A + 5-Tab)...', async () => {
      await mPage.goto(`${BASE_URL}/properti/rumah-mewah-3-lantai-bukit-golf-pik-1`, {
        waitUntil: 'domcontentloaded',
      });
      await waitStable(mPage, 1400);
      await mPage.screenshot({ path: path.join(OUT_DIR, '18-mobile-detail-bottom-dock.png') });
    });

    await mobileCtx.close();
    console.log(`\nSelesai! Seluruh cuplikan layar tersimpan di: ${OUT_DIR}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('Gagal memotret cuplikan layar:', err);
  process.exit(1);
});
