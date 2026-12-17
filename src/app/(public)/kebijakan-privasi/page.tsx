import type { Metadata } from 'next';
import Link from 'next/link';
import { AppIcon } from '@/components/AppIcon';
import { buildWhatsAppUrl } from '@/lib/format';
import { getSiteSettings } from '@/lib/settings';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    title: `Kebijakan Privasi — ${settings.brand_name}`,
    description: `Penjelasan transparan mengenai pengelolaan data pengguna, analitik non-PII, izin promosi opt-in, dan privasi alamat properti di ${settings.brand_name}.`,
  };
}

export default async function PrivacyPolicyPage() {
  const settings = await getSiteSettings();
  const brand = settings.brand_name;
  const adminWaUrl = buildWhatsAppUrl(
    settings.admin_wa_number,
    `Halo Admin ${brand}, saya ingin menanyakan mengenai Kebijakan Privasi dan pengelolaan data akun saya.`,
  );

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
            Dokumen Legal &amp; Perlindungan Data
          </p>
          <h1 className="text-[28px] sm:text-[34px] font-extrabold text-ink-primary leading-tight">
            Kebijakan Privasi {brand}
          </h1>
          <p className="text-[15px] text-ink-muted">
            Pembaruan terakhir: Desember 2026
          </p>
        </header>

        <section className="space-y-3 text-[17px] leading-[1.7] text-ink-secondary">
          <h2 className="text-[21px] font-bold text-ink-primary">
            1. Data yang Kami Kumpulkan
          </h2>
          <p>
            {brand} hanya mengumpulkan data yang Anda berikan secara sadar untuk membantu pencarian dan kunjungan properti di kawasan PIK 1 dan PIK 2:
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              <strong className="text-ink-primary">Data Akun Pelanggan:</strong> Nama lengkap, alamat email, kata sandi terenkripsi (hash satu arah), dan nomor WhatsApp opsional saat Anda mendaftar di halaman Daftar.
            </li>
            <li>
              <strong className="text-ink-primary">Jadwal Survei &amp; Pertanyaan Cepat:</strong> Nama, nomor WhatsApp aktif, pilihan tanggal/jam survei, unit yang diminati, serta catatan tambahan yang Anda kirimkan untuk ditindaklanjuti konsultan kami.
            </li>
            <li>
              <strong className="text-ink-primary">Simpanan Preferensi:</strong> Daftar unit favorit dan filter pencarian yang Anda simpan agar memudahkan perbandingan.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-[17px] leading-[1.7] text-ink-secondary">
          <h2 className="text-[21px] font-bold text-ink-primary">
            2. Pelacakan Analitik Non-PII (Tanpa Menyimpan IP Mentah)
          </h2>
          <p>
            Untuk memahami minat kawasan, kategori properti, dan kenyamanan penggunaan situs, {brand} mencatat interaksi umum seperti kunjungan halaman, pencarian filter, serta klik tombol WhatsApp.
          </p>
          <p>
            Estimasi pengunjung unik harian dihitung di server menggunakan hash kriptografis anonim harian (<code className="text-[15px] px-1.5 py-0.5 rounded bg-surface-subtle">SHA-256</code>). Kami <strong className="text-ink-primary">tidak pernah menyimpan alamat IP mentah</strong> maupun identitas pribadi Anda pada tabel analitik.
          </p>
        </section>

        <section className="space-y-3 text-[17px] leading-[1.7] text-ink-secondary">
          <h2 className="text-[21px] font-bold text-ink-primary">
            3. Izin Promosi (Opt-In) &amp; Hak Mencabut Kapan Saja
          </h2>
          <p>
            Kami menghormati ketenangan komunikasi Anda. Saat mendaftar akun, kotak persetujuan informasi promosi (<strong className="text-ink-primary">promoOptIn</strong>) secara bawaan dalam keadaan <strong className="text-ink-primary">tidak tercentang</strong>.
          </p>
          <p>
            Anda hanya akan menerima informasi listing baru atau penawaran khusus apabila secara sadar mencentang persetujuan tersebut. Anda dapat mengaktifkan atau mencabut izin promosi kapan saja melalui sakelar di halaman{' '}
            <Link
              href="/akun"
              className="font-bold text-brand-secondary-text underline"
            >
              Profil Akun Saya (/akun)
            </Link>
            .
          </p>
        </section>

        <section className="space-y-3 text-[17px] leading-[1.7] text-ink-secondary">
          <h2 className="text-[21px] font-bold text-ink-primary">
            4. Perlindungan Privasi Alamat Properti (&plusmn;200 Meter)
          </h2>
          <p>
            Demi menjaga keamanan dan privasi pemilik unit, peta lokasi publik pada situs {brand} menampilkan estimasi lingkaran area beradius <strong className="text-ink-primary">&plusmn;200 meter</strong> di sekitar cluster terkait. Alamat nomor rumah atau titik temu detail hanya diberikan secara langsung oleh konsultan kami setelah jadwal survei resmi terkonfirmasi.
          </p>
        </section>

        <section className="space-y-3 text-[17px] leading-[1.7] text-ink-secondary">
          <h2 className="text-[21px] font-bold text-ink-primary">
            5. Keamanan Sesi &amp; Hubungi Kami
          </h2>
          <p>
            Sesi login disimpan pada cookie aman <code className="text-[15px] px-1.5 py-0.5 rounded bg-surface-subtle">HttpOnly</code> dan otomatis dicabut di seluruh perangkat saat Anda mengatur ulang kata sandi. Kami tidak menjual atau membagikan data pribadi Anda kepada pihak ketiga mana pun.
          </p>
          <div className="pt-2">
            <a
              href={adminWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] px-5 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
            >
              <AppIcon name="whatsapp" size={18} />
              <span>Hubungi Admin Privasi via WhatsApp</span>
            </a>
          </div>
        </section>
      </article>
    </div>
  );
}
