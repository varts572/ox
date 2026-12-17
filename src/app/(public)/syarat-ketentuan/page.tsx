import type { Metadata } from 'next';
import Link from 'next/link';
import { AppIcon } from '@/components/AppIcon';
import { getSiteSettings } from '@/lib/settings';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    title: `Syarat & Ketentuan — ${settings.brand_name}`,
    description: `Ketentuan penggunaan katalog properti, penjadwalan survei lokasi, dan layanan Asisten AI di platform ${settings.brand_name} PIK 1 & PIK 2.`,
  };
}

export default async function TermsPage() {
  const settings = await getSiteSettings();
  const brand = settings.brand_name;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 lg:pt-10 space-y-6">
      <Link
        href="/"
        className="min-h-[48px] px-4 rounded-pill bg-surface border-[1.5px] border-line-strong hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
      >
        <AppIcon name="arrow-left" size={18} />
        <span>Kembali ke Katalog</span>
      </Link>

      <article className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-6 sm:p-9 space-y-7">
        <header className="space-y-2 pb-5 border-b border-line-subtle">
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-brand-secondary-text">
            Ketentuan Layanan Platform
          </p>
          <h1 className="text-[28px] sm:text-[34px] font-extrabold text-ink-primary leading-tight">
            Syarat &amp; Ketentuan {brand}
          </h1>
          <p className="text-[15px] text-ink-muted">
            Pembaruan terakhir: Desember 2026
          </p>
        </header>

        <section className="space-y-3 text-[17px] leading-[1.7] text-ink-secondary">
          <h2 className="text-[21px] font-bold text-ink-primary">
            1. Ruang Lingkup Layanan
          </h2>
          <p>
            Platform digital {brand} menyediakan informasi katalog properti (Rumah, Apartemen, Ruko, Gudang, Rukan, dan Kavling) di kawasan PIK 1 dan PIK 2, peta interaktif, fitur perbandingan unit, serta penjadwalan survei lokasi bersama konsultan properti resmi kami.
          </p>
        </section>

        <section className="space-y-3 text-[17px] leading-[1.7] text-ink-secondary">
          <h2 className="text-[21px] font-bold text-ink-primary">
            2. Akurasi Informasi, Harga &amp; Ketersediaan Unit
          </h2>
          <p>
            Seluruh spesifikasi, foto, dan harga penawaran diupayakan selalu akurat dan mutakhir. Meskipun demikian, status ketersediaan unit (<strong className="text-ink-primary">Tersedia</strong> atau <strong className="text-ink-primary">Terjual</strong>), harga akhir hasil negosiasi, serta dokumen legalitas (SHM/PPJB/AJB) tunduk pada verifikasi langsung dengan pemilik unit saat transaksi resmi berlangsung.
          </p>
        </section>

        <section className="space-y-3 text-[17px] leading-[1.7] text-ink-secondary">
          <h2 className="text-[21px] font-bold text-ink-primary">
            3. Penjadwalan Survei Lokasi
          </h2>
          <p>
            Pengajuan jadwal survei melalui halaman properti merupakan permintaan kunjungan awal yang akan dikonfirmasi ulang oleh tim konsultan kami melalui WhatsApp. {brand} berhak mengusulkan penyesuaian jam apabila terjadi perubahan ketersediaan akses unit dari pemilik.
          </p>
        </section>

        <section className="space-y-3 text-[17px] leading-[1.7] text-ink-secondary">
          <h2 className="text-[21px] font-bold text-ink-primary">
            4. Fitur Asisten AI &amp; AI Comparator
          </h2>
          <p>
            Rekomendasi dan ringkasan yang ditampilkan oleh Smart Property Finder, AI Comparator, maupun Asisten Chatbot AI bersifat panduan informatif berbasis data katalog kami untuk memudahkan perbandingan awal, dan bukan merupakan nasihat hukum, pajak, atau penilaian appraisal resmi.
          </p>
        </section>

        <section className="space-y-3 text-[17px] leading-[1.7] text-ink-secondary">
          <h2 className="text-[21px] font-bold text-ink-primary">
            5. Kebijakan Privasi &amp; Penggunaan Wajar
          </h2>
          <p>
            Pengguna setuju untuk tidak melakukan pengambilan data massal otomatis (scraping), pengiriman spam pada formulir survei/pertanyaan cepat, atau percobaan akses tidak sah ke sistem internal. Pelajari pengelolaan data Anda secara lengkap di halaman{' '}
            <Link
              href="/kebijakan-privasi"
              className="font-bold text-brand-secondary-text underline"
            >
              Kebijakan Privasi
            </Link>
            .
          </p>
        </section>
      </article>
    </div>
  );
}
