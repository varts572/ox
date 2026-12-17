import type { AnalyticsMetricsData } from '@/lib/analytics-engine';
import { formatSlaDuration } from '@/lib/analytics-intelligence';
import { buildCsvDocument } from '@/lib/csv';
import { formatRupiahHuman } from '@/lib/format';

export type DiagnosticPillar = 'traffic' | 'customer' | 'seo' | 'sales';
export type DiagnosticPriority = 'P0' | 'P1' | 'P2';
export type DiagnosticStatus = 'Sehat' | 'Perlu Perhatian' | 'Kritis';

export interface DiagnosticImprovement {
  priority: DiagnosticPriority;
  pillar: DiagnosticPillar;
  title: string;
  explanation: string;
  recommendation: string;
  actionLabel: string;
  actionHref: string;
}

export interface PillarDiagnostic {
  score: number;
  status: DiagnosticStatus;
  situationSummary: string;
  strengths: string[];
  improvements: DiagnosticImprovement[];
}

export interface ExecutiveDiagnosticSummary {
  overallScore: number;
  status: DiagnosticStatus;
  situationSummary: string;
  strengths: string[];
  topImprovements: DiagnosticImprovement[];
}

export interface FullAnalyticsDiagnostics {
  executive: ExecutiveDiagnosticSummary;
  traffic: PillarDiagnostic;
  customer: PillarDiagnostic;
  seo: PillarDiagnostic;
  sales: PillarDiagnostic;
}

export interface FullAnalyticsPayload extends AnalyticsMetricsData {
  diagnostics: FullAnalyticsDiagnostics;
}

export interface StrategicWeeklyAction {
  week: string;
  focus: string;
  actions: string[];
}

export interface StrategicAiBriefResult {
  source: 'ai' | 'deterministic-fallback';
  generatedAt: string;
  headline: string;
  executiveSummary: string;
  weeklyPlan: StrategicWeeklyAction[];
  kpiTargets: string[];
}

export type AnalyticsCsvSection = 'all' | 'traffic' | 'customer' | 'seo' | 'sales';

const PRIORITY_RANK: Record<DiagnosticPriority, number> = {
  P0: 0,
  P1: 1,
  P2: 2,
};

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function statusFromScore(score: number): DiagnosticStatus {
  if (score >= 78) return 'Sehat';
  if (score >= 55) return 'Perlu Perhatian';
  return 'Kritis';
}

function sortImprovements(
  items: DiagnosticImprovement[],
): DiagnosticImprovement[] {
  return [...items].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority],
  );
}

function diagnoseTraffic(data: AnalyticsMetricsData): PillarDiagnostic {
  const { traffic } = data;
  const strengths: string[] = [];
  const improvements: DiagnosticImprovement[] = [];

  // Penanganan jujur jika data kunjungan periode ini masih minim
  if (traffic.totalViews < 5) {
    return {
      score: 65,
      status: 'Perlu Perhatian',
      situationSummary: `Data kunjungan pada periode ini masih minim (${traffic.totalViews} tayangan dari ${traffic.uniqueVisitors} pengunjung unik). Sistem belum memiliki sampel yang cukup besar untuk menyimpulkan tren konversi secara tajam.`,
      strengths: [
        'Sistem pelacakan kunjungan non-PII sudah aktif merekam aktivitas katalog dan klik WhatsApp.',
      ],
      improvements: [
        {
          priority: 'P1',
          pillar: 'traffic',
          title: 'Mulai Distribusikan Tautan Katalog & Unit Unggulan',
          explanation: `Baru tercatat ${traffic.totalViews} kunjungan halaman pada periode terpilih.`,
          recommendation:
            'Bagikan tautan unit unggulan PIK 1 & PIK 2 ke WhatsApp Broadcast, Instagram, dan Google Business Profile menggunakan parameter UTM agar sumber traffic terukur.',
          actionLabel: 'Kelola Properti',
          actionHref: '/admin/properti',
        },
      ],
    };
  }

  let score = 74;
  const highViewLowUnits = traffic.unitPerformance.filter(
    (u) => u.highViewLowInquiry && u.status === 'Tersedia',
  );
  const organicSource = traffic.sources.find((s) => s.key === 'organic');
  const organicPct = organicSource?.percent ?? 0;

  if (traffic.overallInquiryRate >= 8) {
    score += 14;
    strengths.push(
      `Rasio minat klik WhatsApp CS mencapai ${traffic.overallInquiryRate}% (${traffic.totalWaCsClicks} klik dari ${traffic.totalPropertyViews} kunjungan detail unit).`,
    );
  } else if (traffic.overallInquiryRate >= 3) {
    score += 6;
    strengths.push(
      `Pengunjung sudah aktif menghubungi CS (${traffic.totalWaCsClicks} klik WA CS, rasio ${traffic.overallInquiryRate}%).`,
    );
  } else {
    score -= 14;
    improvements.push({
      priority: 'P0',
      pillar: 'traffic',
      title: 'Rasio Klik WhatsApp CS Masih Rendah',
      explanation: `Dari ${traffic.totalPropertyViews} kunjungan halaman detail unit, baru terjadi ${traffic.totalWaCsClicks} klik WhatsApp CS (${traffic.overallInquiryRate}%).`,
      recommendation:
        'Perkuat foto utama (cover), perjelas keunggulan lokasi & harga kompetitif pada deskripsi, serta pastikan status ketersediaan unit selalu aktual.',
      actionLabel: 'Audit Daftar Properti',
      actionHref: '/admin/properti',
    });
  }

  if (traffic.devices.mobilePercent >= 60) {
    strengths.push(
      `${traffic.devices.mobilePercent}% pengunjung mengakses dari ponsel — tata letak ramah ibu jari & WhatsApp langsung sangat relevan bagi pasar Anda.`,
    );
  } else if (traffic.devices.desktopPercent > 0) {
    strengths.push(
      `Akses pengunjung tersebar antara ponsel (${traffic.devices.mobilePercent}%) dan desktop (${traffic.devices.desktopPercent}%).`,
    );
  }

  if (organicPct >= 25) {
    score += 8;
    strengths.push(
      `Sumber kunjungan organik Google menyumbang ${organicPct}% (${organicSource?.count ?? 0} kunjungan).`,
    );
  } else {
    score -= 6;
    improvements.push({
      priority: 'P1',
      pillar: 'traffic',
      title: 'Porsi Kunjungan Organik Mesin Pencari Perlu Ditingkatkan',
      explanation: `Traffic organik baru mencapai ${organicPct}% dari total ${traffic.totalViews} tayangan.`,
      recommendation:
        'Lengkapi Meta Title, Meta Description, dan deskripsi kaya kata kunci lokal PIK 1 & PIK 2 pada seluruh unit di tab Audit SEO.',
      actionLabel: 'Perbaiki SEO Unit',
      actionHref: '/admin/properti',
    });
  }

  if (highViewLowUnits.length > 0) {
    score -= Math.min(18, highViewLowUnits.length * 6);
    const sample = highViewLowUnits[0];
    improvements.push({
      priority: 'P0',
      pillar: 'traffic',
      title: `${highViewLowUnits.length} Unit Banyak Dilihat Namun Minim Klik WhatsApp`,
      explanation: `Ada ${highViewLowUnits.length} unit tersedia dengan kunjungan tinggi (contoh: "${sample.title}" dilihat ${sample.views}x namun klik WA CS hanya ${sample.waClicks}x / ${sample.inquiryRate}%).`,
      recommendation:
        'Tinjau ulang daya tarik foto cover, kewajaran harga penawaran dibanding unit sekitar, dan lengkapi detail fasilitas atau denah di halaman unit tersebut.',
      actionLabel: `Periksa ${sample.title.slice(0, 24)}...`,
      actionHref: sample.actionHref,
    });
  }

  if (
    traffic.comparison.viewsChangePercent !== null &&
    traffic.comparison.viewsChangePercent > 0
  ) {
    score += 4;
    strengths.push(
      `Kunjungan naik +${traffic.comparison.viewsChangePercent}% dibanding periode sebelumnya.`,
    );
  }

  // Fase 9D: Evaluasi Campaign ROI (Vanity Traffic vs Kanal Closing Terbaik)
  const campaignRoi = traffic.campaignRoi ?? [];
  const vanityChannels = campaignRoi.filter((c) => c.isVanityTraffic);
  const bestClosingChannel = [...campaignRoi]
    .filter((c) => c.closedCount > 0)
    .sort((a, b) => b.leadToCloseRate - a.leadToCloseRate || b.closedValue - a.closedValue)[0];

  if (bestClosingChannel) {
    strengths.push(
      `Kanal dengan rasio closing terbaik adalah ${bestClosingChannel.label} (${bestClosingChannel.leadToCloseRate}% dari ${bestClosingChannel.leads} lead, ${bestClosingChannel.closedCount} Closed senilai ${formatRupiahHuman(bestClosingChannel.closedValue)}).`,
    );
  }

  if (vanityChannels.length > 0) {
    const vanity = vanityChannels[0];
    score -= 6;
    improvements.push({
      priority: 'P1',
      pillar: 'traffic',
      title: `Kanal "${vanity.label}" Tinggi Kunjungan Namun Belum Menghasilkan Closing`,
      explanation: `Kanal ${vanity.label} mendatangkan ${vanity.views} kunjungan (${vanity.leads} lead), tetapi belum mencatat transaksi Closed (vanity traffic).${
        bestClosingChannel
          ? ` Bandingkan dengan ${bestClosingChannel.label} yang mencapai rasio closing ${bestClosingChannel.leadToCloseRate}%.`
          : ''
      }`,
      recommendation:
        'Evaluasi kesesuaian materi iklan atau tautan mendarat (landing page) kanal tersebut, lalu prioritaskan anggaran ke kanal yang terbukti menghasilkan survei dan closing.',
      actionLabel: 'Audit Daftar Properti',
      actionHref: '/admin/properti',
    });
  }

  // Fase 9D: Rekomendasi Jam Siaga CS & Jam Broadcast Promo berdasarkan Jam Sibuk WIB
  const peak = traffic.peakHoursWib?.peakActivity;
  const peakWa = traffic.peakHoursWib?.peakWa;
  if (peak) {
    strengths.push(
      `Aktivitas pengunjung paling ramai terjadi pada hari ${peak.day} blok ${peak.blockLabel} WIB (${peak.views} views, ${peak.waClicks} klik WA).`,
    );
    improvements.push({
      priority: 'P2',
      pillar: 'traffic',
      title: `Jadwalkan Siaga CS & Broadcast Promo di Jam Puncak (${peak.day}, ${peak.blockLabel} WIB)`,
      explanation: `Puncak kunjungan terjadi pada ${peak.day} ${peak.blockLabel} WIB${
        peakWa ? ` dan puncak klik WA CS terjadi di ${peakWa.day} ${peakWa.blockLabel} WIB (${peakWa.waClicks} klik)` : ''
      }.`,
      recommendation:
        'Pastikan CS WhatsApp siaga merespons cepat di jam puncak tersebut dan kirimkan katalog kurasi ke kontak promo opt-in 1 jam sebelumnya.',
      actionLabel: 'Unduh Kontak Promo',
      actionHref: '/admin/pengguna',
    });
  }

  const finalScore = clampScore(score);
  const topUnit = traffic.unitPerformance[0];
  const situationSummary = `Tercatat ${traffic.totalViews.toLocaleString('id-ID')} tayangan halaman (${traffic.uniqueVisitors.toLocaleString('id-ID')} pengunjung unik) dengan ${traffic.totalWaCsClicks} klik WhatsApp CS dan rasio minat ${traffic.overallInquiryRate}%.${
    topUnit && topUnit.views > 0
      ? ` Unit paling banyak dilihat saat ini adalah "${topUnit.title}" (${topUnit.views} kunjungan).`
      : ''
  }`;

  return {
    score: finalScore,
    status: statusFromScore(finalScore),
    situationSummary,
    strengths:
      strengths.length > 0
        ? strengths
        : ['Data kunjungan berhasil direkam secara berkala untuk evaluasi kanal pemasaran.'],
    improvements: sortImprovements(improvements),
  };
}

function diagnoseCustomer(data: AnalyticsMetricsData): PillarDiagnostic {
  const { customer } = data;
  const strengths: string[] = [];
  const improvements: DiagnosticImprovement[] = [];

  const totalAreaDemand = customer.areaInterest.pik1 + customer.areaInterest.pik2;
  if (totalAreaDemand < 5 && customer.chatSummary.totalMessages === 0) {
    return {
      score: 68,
      status: 'Perlu Perhatian',
      situationSummary:
        'Sinyal pencarian, favorit, dan percakapan chatbot pelanggan masih sedikit pada periode ini sehingga pemetaan celah stok belum sepenuhnya terisi.',
      strengths: [
        `Tercatat ${customer.promoOptInCount} kontak pelanggan yang sudah menyetujui informasi promosi (opt-in).`,
      ],
      improvements: [
        {
          priority: 'P2',
          pillar: 'customer',
          title: 'Dorong Penggunaan Pencarian Pintar & Simpan Favorit',
          explanation:
            'Interaksi filter dan Smart Property Finder masih rendah pada periode ini.',
          recommendation:
            'Arahkan calon pembeli melalui link /pencarian-pintar saat konsultasi awal agar preferensi budget dan kategori mereka otomatis terekam.',
          actionLabel: 'Kelola Kontak Promo',
          actionHref: '/admin/pengguna',
        },
      ],
    };
  }

  let score = 78;
  const shortageBuckets = customer.supplyDemandGap.filter(
    (b) => b.gapStatus === 'Kekurangan Stok',
  );
  const topCat = [...customer.categoryInterest].sort(
    (a, b) => b.demandCount - a.demandCount,
  )[0];

  const dominantArea =
    customer.areaInterest.pik2 >= customer.areaInterest.pik1
      ? `PIK 2 (${customer.areaInterest.pik2Percent}%)`
      : `PIK 1 (${customer.areaInterest.pik1Percent}%)`;

  strengths.push(
    `Permintaan tertinggi datang dari kawasan ${dominantArea}${
      topCat && topCat.demandCount > 0
        ? ` dengan kategori paling diminati ${topCat.category} (${topCat.demandCount} sinyal minat, stok tersedia ${topCat.availableStock} unit).`
        : '.'
    }`,
  );

  if (customer.promoOptInCount > 0) {
    strengths.push(
      `Tersedia ${customer.promoOptInCount} kontak pelanggan opt-in promosi siap dikirimkan kurasi unit baru secara legal dan sopan.`,
    );
  } else {
    score -= 6;
    improvements.push({
      priority: 'P2',
      pillar: 'customer',
      title: 'Basis Kontak Opt-In Promosi Masih Kosong',
      explanation:
        'Belum ada pelanggan terdaftar yang mengaktifkan izin informasi promosi.',
      recommendation:
        'Ajak pembeli yang mendaftar akun untuk mengaktifkan notifikasi listing baru bila ingin mendapat info unit terbaru PIK 1 & PIK 2.',
      actionLabel: 'Lihat Daftar Pengguna',
      actionHref: '/admin/pengguna',
    });
  }

  for (const bucket of shortageBuckets) {
    score -= 10;
    improvements.push({
      priority: 'P0',
      pillar: 'customer',
      title: `Kekurangan Stok pada Segmen Harga ${bucket.label}`,
      explanation: `Segmen ${bucket.label} diminati oleh ${bucket.demandPercent}% pencarian/kunjungan (${bucket.demandCount} sinyal minat), namun stok berstatus Tersedia hanya ${bucket.availableStock} unit.`,
      recommendation:
        'Prioritaskan akuisisi listing pemilik/developer baru di rentang harga tersebut agar calon pembeli tidak beralih ke agen lain.',
      actionLabel: 'Tambah Listing Baru',
      actionHref: '/admin/properti',
    });
  }

  if (customer.warmProspectsCount > 0) {
    score -= 5;
    improvements.push({
      priority: 'P1',
      pillar: 'customer',
      title: `${customer.warmProspectsCount} Prospek Hangat Belum Menjadwalkan Survei`,
      explanation: `Ada ${customer.warmProspectsCount} pelanggan terdaftar yang sudah menyimpan minimal 2 unit favorit namun belum memiliki jadwal survei.`,
      recommendation:
        'Cek kontak mereka di menu Pengguna & Opt-In lalu tawarkan pendampingan survei akhir pekan (khusus yang sudah opt-in atau aktif menghubungi).',
      actionLabel: 'Buka Daftar Pengguna',
      actionHref: '/admin/pengguna',
    });
  }

  if (customer.chatSummary.unansweredCount > 0) {
    score -= 8;
    improvements.push({
      priority: 'P1',
      pillar: 'customer',
      title: `${customer.chatSummary.unansweredCount} Pertanyaan Chatbot AI Belum Memiliki Unit Cocok`,
      explanation: `Dari ${customer.chatSummary.totalMessages} pertanyaan di Chatbot AI, sebanyak ${customer.chatSummary.unansweredCount} pertanyaan tidak menemukan unit yang cocok di katalog dan ${customer.chatSummary.escalatedCount} kali (${customer.chatSummary.escalationRate}%) dieskalasi ke WA CS.`,
      recommendation:
        'Pelajari contoh pertanyaan pelanggan di tab Customer & Pasar untuk menambah variasi stok atau melengkapi kata kunci fasilitas pada unit yang ada.',
      actionLabel: 'Lengkapi Katalog Unit',
      actionHref: '/admin/properti',
    });
  } else if (customer.chatSummary.totalMessages > 0) {
    score += 5;
    strengths.push(
      `Chatbot AI melayani ${customer.chatSummary.totalMessages} pertanyaan (${customer.chatSummary.uniqueSessions} sesi) dengan rekomendasi katalog yang relevan.`,
    );
  }

  // Fase 9D: Radar Pencarian Kosong (Daftar Belanja Stok Akuisisi)
  const zeroRadar = customer.zeroResultRadar;
  if (zeroRadar && zeroRadar.items.length > 0) {
    const topUnmet = zeroRadar.items[0];
    score -= 6;
    improvements.push({
      priority: 'P1',
      pillar: 'customer',
      title: `Permintaan Belum Terpenuhi Terbanyak: ${topUnmet.label} (${topUnmet.frequency}x)`,
      explanation: `Tercatat ${zeroRadar.totalZeroResultEvents} pencarian filter kosong dan ${zeroRadar.totalZeroResultChats} pertanyaan chatbot tanpa unit cocok, dipimpin oleh "${topUnmet.label}" (${topUnmet.frequency} kali).`,
      recommendation:
        'Jadikan daftar Radar Pencarian Kosong sebagai prioritas belanja stok baru bersama pemilik/developer agar calon pembeli tidak keluar dengan tangan kosong.',
      actionLabel: 'Tambah Stok Listing',
      actionHref: '/admin/properti',
    });
  }

  // Fase 9D: Pemenang Perbandingan (Unit Sering Kalah Saing)
  const losingCompareUnits = (customer.compareIntelligence ?? []).filter(
    (u) => u.frequentlyLoses,
  );
  if (losingCompareUnits.length > 0) {
    const loser = losingCompareUnits[0];
    score -= 6;
    const priceGapNote =
      loser.vsOpponentsPriceDeltaPct !== null && loser.vsOpponentsPriceDeltaPct > 0
        ? ` dengan harga/m² +${loser.vsOpponentsPriceDeltaPct}% lebih tinggi dibanding unit pembandingnya`
        : '';
    improvements.push({
      priority: 'P1',
      pillar: 'customer',
      title: `Unit "${loser.title}" Sering Kalah Saat Dibandingkan (${loser.winRatePct}%)`,
      explanation: `Unit ini masuk fitur Bandingkan ${loser.appearances} kali namun hanya menghasilkan ${loser.waClicks} klik WA & ${loser.surveys} survei${priceGapNote}.`,
      recommendation:
        'Tinjau ulang daya saing harga penawaran atau tonjolkan keunggulan fasilitas/renovasi unit pada deskripsi agar lebih kuat saat disandingkan.',
      actionLabel: 'Evaluasi Unit',
      actionHref: loser.actionHref,
    });
  }

  // Fase 9D: Daya Tarik Hotspot & Fasilitas Terkuat
  const topFactor = customer.attractionFactors?.[0];
  if (topFactor && topFactor.avgInquiryRate > 0) {
    strengths.push(
      `Faktor penarik minat terkuat: "${topFactor.label}" (${topFactor.category}) mencatat rata-rata rasio klik WA ${topFactor.avgInquiryRate}% pada ${topFactor.unitCount} unit.`,
    );
  }

  const finalScore = clampScore(score);
  const situationSummary = `Minat pasar paling kuat mengarah ke ${dominantArea} dengan ${shortageBuckets.length} segmen harga yang mengalami kekurangan stok dan ${customer.warmProspectsCount} prospek hangat (>=2 favorit tanpa survei).`;

  return {
    score: finalScore,
    status: statusFromScore(finalScore),
    situationSummary,
    strengths,
    improvements: sortImprovements(improvements),
  };
}

function diagnoseSeo(data: AnalyticsMetricsData): PillarDiagnostic {
  const { seo } = data;
  const strengths: string[] = [];
  const improvements: DiagnosticImprovement[] = [];

  if (seo.totalUnits === 0) {
    return {
      score: 60,
      status: 'Perlu Perhatian',
      situationSummary:
        'Belum ada unit properti di database untuk diaudit skor SEO-nya.',
      strengths: [
        'Fondasi teknis sitemap.xml, robots.txt, dan OpenGraph dinamis sudah terpasang.',
      ],
      improvements: [
        {
          priority: 'P1',
          pillar: 'seo',
          title: 'Tambahkan Unit Properti Pertama',
          explanation: 'Katalog masih kosong sehingga belum ada halaman unit yang bisa diindeks Google.',
          recommendation:
            'Tambahkan unit properti lengkap dengan Meta Title, Meta Description, deskripsi >= 200 karakter, dan minimal 4 foto.',
          actionLabel: 'Tambah Properti',
          actionHref: '/admin/properti',
        },
      ],
    };
  }

  const score = clampScore(seo.averageScore);
  const missingMetaCount = seo.units.filter(
    (u) => u.breakdown.metaTags < 15,
  ).length;
  const shortDescCount = seo.units.filter(
    (u) => u.breakdown.description < 15,
  ).length;
  const lowPhotoCount = seo.units.filter(
    (u) => u.breakdown.gallery < 15,
  ).length;
  const soldHighViewUnits = seo.units.filter((u) => u.notes.length > 0);
  const nonLocalhostWarn = seo.technicalChecklist.find(
    (item) => item.id === 'site_url' && item.status !== 'ok',
  );

  if (seo.healthyUnits > 0) {
    strengths.push(
      `${seo.healthyUnits} dari ${seo.totalUnits} unit sudah mencapai skor SEO sehat (>= 80/100).`,
    );
  }
  strengths.push(
    'Sitemap dinamis (/sitemap.xml), robots.txt, dan OpenGraph WhatsApp sudah aktif otomatis.',
  );

  if (missingMetaCount > 0) {
    const worstMeta =
      seo.units.find((u) => u.breakdown.metaTags < 15) ?? seo.units[0];
    improvements.push({
      priority: missingMetaCount >= Math.ceil(seo.totalUnits / 2) ? 'P0' : 'P1',
      pillar: 'seo',
      title: `${missingMetaCount} Unit Belum Memiliki Meta Title / Meta Description Ideal`,
      explanation: `Sebanyak ${missingMetaCount} dari ${seo.totalUnits} unit belum melengkapi Meta Title (30–65 karakter) atau Meta Description (110–160 karakter).`,
      recommendation:
        'Klik tombol Perbaiki Unit pada daftar audit untuk mengisi Meta Title & Meta Description yang memuat kategori, cluster, dan kawasan PIK 1/2.',
      actionLabel: 'Perbaiki Unit Terendah',
      actionHref: worstMeta.actionHref,
    });
  }

  if (shortDescCount > 0) {
    const worstDesc =
      seo.units.find((u) => u.breakdown.description < 15) ?? seo.units[0];
    improvements.push({
      priority: 'P1',
      pillar: 'seo',
      title: `${shortDescCount} Unit Memiliki Deskripsi Singkat atau Duplikat`,
      explanation: `Ada ${shortDescCount} unit dengan deskripsi di bawah 200 karakter atau serupa dengan unit lain.`,
      recommendation:
        'Perkaya deskripsi minimal 200 karakter dengan detail tata ruang, arah hadap, row jalan, dan keunggulan cluster agar tampil lebih tinggi di pencarian Google.',
      actionLabel: 'Lengkapi Deskripsi',
      actionHref: worstDesc.actionHref,
    });
  }

  if (lowPhotoCount > 0) {
    const worstGallery =
      seo.units.find((u) => u.breakdown.gallery < 15) ?? seo.units[0];
    improvements.push({
      priority: 'P2',
      pillar: 'seo',
      title: `${lowPhotoCount} Unit Memiliki Kurang dari 4 Foto Galeri`,
      explanation: `Sebanyak ${lowPhotoCount} unit baru menampilkan 1–3 foto sehingga daya tarik visual dan waktu baca halaman belum optimal.`,
      recommendation:
        'Unggah minimal 4 foto berkualitas (fasad, ruang utama, kamar/area kerja, dan lingkungan cluster) melalui tab Galeri Foto.',
      actionLabel: 'Tambah Foto Galeri',
      actionHref: worstGallery.actionHref,
    });
  }

  if (soldHighViewUnits.length > 0) {
    improvements.push({
      priority: 'P2',
      pillar: 'seo',
      title: `${soldHighViewUnits.length} Unit Terjual Masih Mendapat Kunjungan Tinggi`,
      explanation: `Unit seperti "${soldHighViewUnits[0].title}" sudah Terjual tetapi masih menerima ${soldHighViewUnits[0].propertyViews} kunjungan.`,
      recommendation:
        'Jangan hapus halaman unit tersebut agar tidak memunculkan error 404 di Google. Pertahankan status Terjual sebagai penarik traffic menuju unit serupa.',
      actionLabel: 'Tinjau Unit Terjual',
      actionHref: soldHighViewUnits[0].actionHref,
    });
  }

  if (nonLocalhostWarn) {
    improvements.push({
      priority: 'P1',
      pillar: 'seo',
      title: 'Pastikan NEXT_PUBLIC_SITE_URL Memakai Domain HTTPS Produksi',
      explanation: nonLocalhostWarn.detail,
      recommendation:
        'Atur environment variable NEXT_PUBLIC_SITE_URL di Vercel ke domain resmi (misal https://oxanoble.id) sebelum mendaftarkan sitemap ke Google Search Console.',
      actionLabel: 'Cek Pengaturan Brand',
      actionHref: '/admin/pengaturan',
    });
  }

  const situationSummary = `Rata-rata skor SEO katalog saat ini ${seo.averageScore}/100 (${seo.healthyUnits} unit sehat, ${seo.needsWorkUnits} perlu penyempurnaan, ${seo.criticalUnits} perlu perbaikan segera).`;

  return {
    score,
    status: statusFromScore(score),
    situationSummary,
    strengths,
    improvements: sortImprovements(improvements),
  };
}

function diagnoseSales(data: AnalyticsMetricsData): PillarDiagnostic {
  const { sales } = data;
  const strengths: string[] = [];
  const improvements: DiagnosticImprovement[] = [];

  if (sales.totalLeads === 0 && sales.staleLeads.length === 0) {
    return {
      score: 68,
      status: 'Perlu Perhatian',
      situationSummary:
        'Belum ada prospek CRM yang tercatat pada periode ini. Pipeline penjualan akan terisi otomatis dari Pertanyaan Cepat, Jadwal Survei Web, maupun input manual tim.',
      strengths: [
        'Papan Kanban CRM 7 tahap dan pencatatan nilai transaksi (Closed) serta alasan Lost sudah siap digunakan.',
      ],
      improvements: [
        {
          priority: 'P1',
          pillar: 'sales',
          title: 'Catat Prospek WhatsApp Masuk ke Kanban CRM',
          explanation: 'Belum ada data lead masuk pada periode terpilih.',
          recommendation:
            'Biasakan admin dan agen mencatat prospek yang masuk via WhatsApp ke menu Kanban CRM agar rasio konversi dan nilai pipeline terukur.',
          actionLabel: 'Buka Kanban CRM',
          actionHref: '/admin/crm',
        },
      ],
    };
  }

  let score = 76;

  if (sales.closedCount > 0) {
    score += 12;
    strengths.push(
      `Tercatat ${sales.closedCount} transaksi Closed senilai ${formatRupiahHuman(sales.closedDealValue)}${
        sales.avgDaysToClose !== null
          ? ` dengan rata-rata waktu closing ${sales.avgDaysToClose} hari.`
          : '.'
      }`,
    );
  }

  if (sales.activePipelineValue > 0) {
    score += 6;
    strengths.push(
      `Estimasi nilai pipeline aktif (Survey Scheduled & Negotiation) sebesar ${formatRupiahHuman(sales.activePipelineValue)}.`,
    );
  }

  if (sales.staleLeads.length > 0) {
    score -= Math.min(24, sales.staleLeads.length * 8);
    const oldest = sales.staleLeads[0];
    improvements.push({
      priority: 'P0',
      pillar: 'sales',
      title: `${sales.staleLeads.length} Prospek Baru Belum Ditindaklanjuti (> 24 Jam)`,
      explanation: `Ada ${sales.staleLeads.length} prospek di tahap New Lead yang menunggu lebih dari 24 jam (terlama: "${oldest.customerName}" sudah menunggu ${oldest.hoursWaiting} jam).`,
      recommendation:
        'Segera hubungi prospek tersebut via WhatsApp di papan Kanban CRM dan pindahkan ke tahap Contacted agar peluang tidak dingin.',
      actionLabel: 'Tindak Lanjuti di CRM',
      actionHref: '/admin/crm',
    });
  } else {
    score += 6;
    strengths.push(
      'Kecepatan respon terjaga: tidak ada prospek New Lead yang mangkrak lebih dari 24 jam.',
    );
  }

  if (sales.biggestDropOff && sales.biggestDropOff.dropPercent >= 45) {
    score -= 10;
    improvements.push({
      priority: 'P1',
      pillar: 'sales',
      title: `Penurunan Terbesar Terjadi di Tahap ${sales.biggestDropOff.fromStage} → ${sales.biggestDropOff.toStage}`,
      explanation: `Sebanyak ${sales.biggestDropOff.dropPercent}% prospek tertahan atau gugur saat berpindah dari ${sales.biggestDropOff.fromStage} ke ${sales.biggestDropOff.toStage}.`,
      recommendation:
        'Evaluasi skrip follow-up, kecepatan pengiriman brosur/denah, dan tawaran slot survei alternatif bersama agen PIC pada tahap tersebut.',
      actionLabel: 'Evaluasi Pipeline CRM',
      actionHref: '/admin/crm',
    });
  }

  if (sales.lostReasons.length > 0) {
    const topLost = sales.lostReasons[0];
    improvements.push({
      priority: 'P2',
      pillar: 'sales',
      title: `Alasan Batal Tertinggi: "${topLost.reason}" (${topLost.percent}%)`,
      explanation: `Dari ${sales.lostCount} prospek Lost, sebanyak ${topLost.count} kasus (${topLost.percent}%) disebabkan oleh "${topLost.reason}".`,
      recommendation:
        topLost.reason === 'Harga terlalu tinggi'
          ? 'Siapkan unit alternatif di kelas budget satu tingkat lebih rendah melalui fitur Bandingkan agar pembeli tetap bertahan di ekosistem Oxa Noble.'
          : 'Gunakan temuan alasan batal ini sebagai bahan evaluasi kurasi unit dan skrip konsultasi mingguan bersama tim agen.',
      actionLabel: 'Lihat Prospek Lost',
      actionHref: '/admin/crm',
    });
  }

  // Fase 9D: Unit Mandek >= 45 Hari & Harga/m² > +15% di Atas Rata-Rata Pasar
  const invPricing = sales.inventoryPricing;
  const stagnantOverpriced = (invPricing?.items ?? []).filter(
    (item) => item.isStagnant && item.isOverpriced,
  );
  const stagnantOnly = (invPricing?.items ?? []).filter(
    (item) => item.isStagnant && !item.isOverpriced,
  );

  if (stagnantOverpriced.length > 0) {
    const worst = stagnantOverpriced[0];
    score -= 10;
    improvements.push({
      priority: 'P0',
      pillar: 'sales',
      title: `${stagnantOverpriced.length} Unit Mandek > 45 Hari dengan Harga/m² di Atas Pasar`,
      explanation: `"${worst.title}" sudah tayang ${worst.daysOnMarket} hari (${worst.leadCount} lead, ${worst.surveyCount} survei) dengan harga/m² +${worst.pricePerSqmDeltaPct}% di atas rata-rata ${worst.category} ${worst.area} (Rp ${worst.peerAvgPricePerSqm.toLocaleString('id-ID')}/m²).`,
      recommendation:
        'Diskusikan opsi penyesuaian harga (re-pricing) dengan pemilik atau perbarui foto & judul pemasaran agar kembali dilirik pasar.',
      actionLabel: 'Evaluasi Harga Unit',
      actionHref: worst.actionHref,
    });
  } else if (stagnantOnly.length > 0) {
    const oldest = stagnantOnly[0];
    score -= 5;
    improvements.push({
      priority: 'P1',
      pillar: 'sales',
      title: `${stagnantOnly.length} Unit Tersedia Mandek Lebih dari 45 Hari`,
      explanation: `"${oldest.title}" sudah tayang ${oldest.daysOnMarket} hari namun baru menerima ${oldest.leadCount} lead dan ${oldest.surveyCount} survei.`,
      recommendation:
        'Gunakan fitur Auto-Matching Prospek Cocok di Kelola Properti dan segarkan foto sampul untuk menghidupkan kembali minat unit ini.',
      actionLabel: 'Evaluasi Unit',
      actionHref: oldest.actionHref,
    });
  }

  // Fase 9D: Peringatan Slot Survei dengan Pembatalan Tinggi
  const highCancelSlot = (sales.surveyShowUp?.slots ?? []).find(
    (s) => s.total >= 2 && s.cancelRatePct >= 40,
  );
  if (highCancelSlot) {
    score -= 5;
    improvements.push({
      priority: 'P1',
      pillar: 'sales',
      title: `Slot Survei ${highCancelSlot.slot} Memiliki Pembatalan Tinggi (${highCancelSlot.cancelRatePct}%)`,
      explanation: `Dari ${highCancelSlot.total} jadwal pada jam ${highCancelSlot.slot}, sebanyak ${highCancelSlot.cancelled} jadwal dibatalkan (${highCancelSlot.cancelRatePct}%).`,
      recommendation:
        'Kirim pengingat WhatsApp 1-klik H-1 dan 2 jam sebelum kunjungan melalui halaman Jadwal Survei untuk menekan pembatalan mendadak.',
      actionLabel: 'Kelola Jadwal Survei',
      actionHref: '/admin/survei',
    });
  } else if (
    sales.surveyShowUp?.overallShowUpRatePct !== null &&
    sales.surveyShowUp?.overallShowUpRatePct !== undefined &&
    sales.surveyShowUp.overallShowUpRatePct >= 70
  ) {
    strengths.push(
      `Rasio kehadiran survei (Show-Up Rate) terjaga tinggi di angka ${sales.surveyShowUp.overallShowUpRatePct}%.`,
    );
  }

  // Fase 9D: SLA Respons Pertama Agen (> 4 jam = 240 menit)
  const slowAgents = sales.agentPerformance.filter(
    (ag) =>
      ag.avgFirstResponseMinutes !== null &&
      ag.avgFirstResponseMinutes !== undefined &&
      ag.avgFirstResponseMinutes > 240,
  );
  const companyAvgSla = sales.avgFirstResponseMinutes ?? null;

  if (
    (companyAvgSla !== null && companyAvgSla > 240) ||
    slowAgents.length > 0
  ) {
    score -= 8;
    const slowest = [...slowAgents].sort(
      (a, b) => (b.avgFirstResponseMinutes ?? 0) - (a.avgFirstResponseMinutes ?? 0),
    )[0];
    improvements.push({
      priority: 'P0',
      pillar: 'sales',
      title: `Rata-Rata Respons Pertama Agen Melewati Target 4 Jam`,
      explanation: slowest
        ? `Rata-rata waktu respons pertama ${slowest.agentName} mencapai ${formatSlaDuration(slowest.avgFirstResponseMinutes ?? null)} (rata-rata tim: ${formatSlaDuration(companyAvgSla)}).`
        : `Rata-rata waktu respons pertama tim saat ini ${formatSlaDuration(companyAvgSla)} (melebihi target <= 4 jam).`,
      recommendation:
        'Gunakan tombol Template WA 1-Klik pada Slide-Over Kanban CRM segera setelah lead masuk agar respon pertama terjaga di bawah 2 jam.',
      actionLabel: 'Pantau CRM Tim',
      actionHref: '/admin/crm',
    });
  } else if (companyAvgSla !== null) {
    strengths.push(
      `Kecepatan respons pertama tim sangat baik dengan rata-rata ${formatSlaDuration(companyAvgSla)} (di bawah target 4 jam).`,
    );
  }

  const finalScore = clampScore(score);
  const situationSummary = `Tercatat ${sales.totalLeads} prospek masuk dengan ${sales.closedCount} transaksi Closed (${formatRupiahHuman(sales.closedDealValue)}), pipeline aktif ${formatRupiahHuman(sales.activePipelineValue)}, dan ${sales.staleLeads.length} lead baru yang menunggu > 24 jam.`;

  return {
    score: finalScore,
    status: statusFromScore(finalScore),
    situationSummary,
    strengths:
      strengths.length > 0
        ? strengths
        : ['Seluruh prospek dan tahapan CRM sudah tercatat rapi dalam satu sistem.'],
    improvements: sortImprovements(improvements),
  };
}

export function buildFullDiagnostics(
  data: AnalyticsMetricsData,
): FullAnalyticsDiagnostics {
  const traffic = diagnoseTraffic(data);
  const customer = diagnoseCustomer(data);
  const seo = diagnoseSeo(data);
  const sales = diagnoseSales(data);

  const overallScore = clampScore(
    Math.round(
      traffic.score * 0.25 +
        customer.score * 0.2 +
        seo.score * 0.25 +
        sales.score * 0.3,
    ),
  );
  const status = statusFromScore(overallScore);

  const allImprovements = sortImprovements([
    ...traffic.improvements,
    ...customer.improvements,
    ...seo.improvements,
    ...sales.improvements,
  ]);

  const p0Count = allImprovements.filter((i) => i.priority === 'P0').length;
  const strengths = [
    traffic.strengths[0],
    customer.strengths[0],
    seo.strengths[0],
    sales.strengths[0],
  ].filter((s): s is string => Boolean(s));

  const situationSummary =
    p0Count > 0
      ? `Kesehatan bisnis Oxa Noble berada di skor ${overallScore}/100 (${status}) dengan ${p0Count} perbaikan prioritas tinggi (P0) yang perlu segera ditangani minggu ini agar traffic dan prospek lebih cepat berubah menjadi closing.`
      : `Kesehatan bisnis Oxa Noble berada di skor ${overallScore}/100 (${status}). Operasional utama berjalan stabil tanpa bottleneck kritis; fokuskan tim pada optimasi SEO dan ekspansi stok segmen diminati.`;

  return {
    executive: {
      overallScore,
      status,
      situationSummary,
      strengths,
      topImprovements: allImprovements.slice(0, 6),
    },
    traffic,
    customer,
    seo,
    sales,
  };
}

export function buildDeterministicStrategicBrief(
  payload: FullAnalyticsPayload,
): StrategicAiBriefResult {
  const { diagnostics, traffic, customer, seo, sales } = payload;
  const topActions = diagnostics.executive.topImprovements;

  const p0Items = topActions.filter((i) => i.priority === 'P0');
  const p1Items = topActions.filter((i) => i.priority === 'P1');

  const shortage = customer.supplyDemandGap.find(
    (b) => b.gapStatus === 'Kekurangan Stok',
  );

  return {
    source: 'deterministic-fallback',
    generatedAt: new Date().toISOString(),
    headline: `Rencana Pertumbuhan 30 Hari Oxa Noble PIK 1 & 2 (Skor Kesehatan: ${diagnostics.executive.overallScore}/100)`,
    executiveSummary: diagnostics.executive.situationSummary,
    weeklyPlan: [
      {
        week: 'Minggu 1 — Tangani Kebocoran Cepat (Prioritas P0)',
        focus: 'Kecepatan respon prospek & perbaikan unit ber-traffic tinggi',
        actions:
          p0Items.length > 0
            ? p0Items.slice(0, 3).map((item) => `${item.title}: ${item.recommendation}`)
            : [
                'Pertahankan SLA respon lead baru di bawah 2 jam kerja melalui WhatsApp.',
                'Audit ulang foto cover 3 unit dengan kunjungan tertinggi minggu ini.',
              ],
      },
      {
        week: 'Minggu 2 — Optimasi SEO & Pratinjau WhatsApp',
        focus: `Naikkan skor SEO rata-rata dari ${seo.averageScore}/100 menuju >= 85/100`,
        actions: [
          `Lengkapi Meta Title, Meta Description, dan deskripsi >= 200 karakter pada ${seo.needsWorkUnits + seo.criticalUnits} unit yang belum mencapai skor 80.`,
          'Pastikan seluruh unit memiliki minimal 4 foto terang dan terhubung ke minimal 2 hotspot PIK 1/PIK 2.',
        ],
      },
      {
        week: 'Minggu 3 — Penyelarasan Stok & Aktivasi Kontak Opt-In',
        focus: 'Menutup celah permintaan pasar dan mengonversi prospek hangat',
        actions: [
          shortage
            ? `Prioritaskan akuisisi 3–5 listing baru pada segmen ${shortage.label} yang sedang diminati ${shortage.demandPercent}% pencari.`
            : 'Perkuat kurasi listing pada kategori dengan permintaan tertinggi di PIK 1 & PIK 2.',
          `Unduh ${customer.promoOptInCount} kontak promo opt-in dari /admin/pengguna untuk pengiriman katalog kurasi bulanan.`,
        ],
      },
      {
        week: 'Minggu 4 — Evaluasi Funnel & Peningkatan Closing Agen',
        focus: 'Review konversi antar tahap Kanban CRM & alasan batal (Lost)',
        actions:
          p1Items.length > 0
            ? p1Items.slice(0, 2).map((item) => `${item.title}: ${item.recommendation}`)
            : [
                `Tinjau progres pipeline aktif senilai ${formatRupiahHuman(sales.activePipelineValue)} bersama setiap agen PIC.`,
                'Evaluasi efektivitas sumber traffic (Google vs Media Sosial) dan alokasikan promosi pada kanal berkonversi tertinggi.',
              ],
      },
    ],
    kpiTargets: [
      `Target Rasio Klik WA CS: >= ${Math.max(5, Math.ceil(traffic.overallInquiryRate + 2))}% dari kunjungan detail unit.`,
      'Target SLA Respon New Lead: 0 prospek menunggu lebih dari 24 jam.',
      `Target Skor SEO Rata-rata Katalog: >= ${Math.min(92, Math.max(82, seo.averageScore + 10))}/100.`,
      `Target Konversi Pipeline Aktif: tutup minimal ${Math.max(1, sales.closedCount + 1)} transaksi Closed dalam 30 hari.`,
    ],
  };
}

export function serializeAnalyticsCsv(
  payload: FullAnalyticsPayload,
  section: AnalyticsCsvSection = 'all',
): string {
  if (section === 'traffic') {
    const unitRows: Array<Array<string | number>> =
      payload.traffic.unitPerformance.map((u) => [
        'Unit',
        u.title,
        `${u.area} • ${u.category}`,
        u.views,
        u.waClicks,
        `${u.inquiryRate}%`,
        u.highViewLowInquiry ? 'Kunjungan Tinggi / WA Rendah' : u.status,
      ]);

    const roiRows: Array<Array<string | number>> = (
      payload.traffic.campaignRoi ?? []
    ).map((c) => [
      'Campaign ROI',
      c.label,
      `Survei: ${c.surveys} | Closed: ${c.closedCount}`,
      c.views,
      c.leads,
      `${c.leadToCloseRate}%`,
      c.isVanityTraffic
        ? 'Vanity Traffic (0 Closing)'
        : formatRupiahHuman(c.closedValue),
    ]);

    const peakRows: Array<Array<string | number>> = payload.traffic.peakHoursWib
      ?.peakActivity
      ? [
          [
            'Jam Sibuk WIB',
            `${payload.traffic.peakHoursWib.peakActivity.day} ${payload.traffic.peakHoursWib.peakActivity.blockLabel}`,
            'Puncak Aktivitas Kunjungan',
            payload.traffic.peakHoursWib.peakActivity.views,
            payload.traffic.peakHoursWib.peakActivity.waClicks,
            '-',
            'Rekomendasi Jam Siaga CS',
          ],
        ]
      : [];

    return buildCsvDocument(
      [
        'Bagian',
        'Nama / Kanal',
        'Detail',
        'Views',
        'Klik WA / Leads',
        'Rasio (%)',
        'Catatan / Nilai',
      ],
      [...unitRows, ...roiRows, ...peakRows],
    );
  }

  if (section === 'customer') {
    const gapRows: Array<Array<string | number>> =
      payload.customer.supplyDemandGap.map((row) => [
        'Supply-Demand Gap',
        row.label,
        row.demandCount,
        `${row.demandPercent}%`,
        `Stok: ${row.availableStock} unit`,
        row.gapStatus,
      ]);

    const radarRows: Array<Array<string | number>> = (
      payload.customer.zeroResultRadar?.items ?? []
    ).map((item) => [
      'Pencarian Kosong',
      item.label,
      item.frequency,
      item.sources.join(' / '),
      item.examples.join(' | '),
      'Belum Terpenuhi',
    ]);

    const compareRows: Array<Array<string | number>> = (
      payload.customer.compareIntelligence ?? []
    ).map((item) => [
      'Head-to-Head Compare',
      item.title,
      item.appearances,
      `Win Rate ${item.winRatePct}%`,
      `WA: ${item.waClicks}, Survei: ${item.surveys}`,
      item.frequentlyLoses ? 'Sering Kalah Saing' : 'Kompetitif',
    ]);

    const attractionRows: Array<Array<string | number>> = (
      payload.customer.attractionFactors ?? []
    ).map((f) => [
      'Faktor Daya Tarik',
      f.label,
      f.totalViews,
      `${f.avgInquiryRate}% klik WA`,
      `${f.unitCount} unit`,
      f.category,
    ]);

    return buildCsvDocument(
      ['Bagian', 'Segmen / Unit / Faktor', 'Volume', 'Rasio / Sumber', 'Rincian', 'Status'],
      [...gapRows, ...radarRows, ...compareRows, ...attractionRows],
    );
  }

  if (section === 'seo') {
    return buildCsvDocument(
      [
        'Unit Properti',
        'Area',
        'Kategori',
        'Status',
        'Skor SEO (0-100)',
        'Kunjungan Unit',
        'Daftar Temuan Perbaikan',
      ],
      payload.seo.units.map((u) => [
        u.title,
        u.area,
        u.category,
        u.status,
        u.score,
        u.propertyViews,
        u.issues.length > 0 ? u.issues.join(' | ') : 'Sudah Optimal',
      ]),
    );
  }

  if (section === 'sales') {
    const agentRows: Array<Array<string | number>> =
      payload.sales.agentPerformance.map((ag) => [
        'Performa Agen',
        ag.agentName,
        `Leads: ${ag.totalLeads} | Survei Selesai: ${ag.completedSurveys}`,
        ag.closedCount,
        ag.closedDealValue,
        `Closing ${ag.closingRate}% | SLA: ${formatSlaDuration(ag.avgFirstResponseMinutes ?? null)}`,
      ]);

    const domRows: Array<Array<string | number>> = (
      payload.sales.inventoryPricing?.items ?? []
    ).map((item) => [
      'Umur Stok & Harga/m2',
      item.title,
      `${item.daysOnMarket} hari | Rp ${item.pricePerSqm.toLocaleString('id-ID')}/m2 (${item.pricePerSqmDeltaPct >= 0 ? '+' : ''}${item.pricePerSqmDeltaPct}%)`,
      item.leadCount,
      item.price,
      item.isStagnant
        ? item.isOverpriced
          ? 'Mandek & Overpriced'
          : 'Mandek >=45 Hari'
        : item.isOverpriced
          ? 'Di Atas Pasar >15%'
          : 'Sehat',
    ]);

    const slotRows: Array<Array<string | number>> = (
      payload.sales.surveyShowUp?.slots ?? []
    ).map((s) => [
      'Show-Up Survei',
      s.slot,
      `Total: ${s.total} | Selesai: ${s.completed} | Batal: ${s.cancelled}`,
      s.progressedToNegoOrClosed,
      0,
      `Show-Up: ${s.showUpRatePct !== null ? `${s.showUpRatePct}%` : '-'} | Lanjut Nego/Closed: ${s.postSurveyConversionPct !== null ? `${s.postSurveyConversionPct}%` : '-'}`,
    ]);

    return buildCsvDocument(
      ['Bagian', 'Nama / Unit / Slot', 'Metrik Utama', 'Closed / Leads / Lanjut', 'Nilai (Rp)', 'Status / SLA'],
      [...agentRows, ...domRows, ...slotRows],
    );
  }

  // Default: 'all' — Ringkasan Eksekutif & Daftar Aksi Prioritas
  const rows: Array<Array<string | number>> = [
    [
      'Ringkasan',
      'Skor Kesehatan Bisnis',
      `${payload.diagnostics.executive.overallScore}/100`,
      payload.diagnostics.executive.status,
      payload.diagnostics.executive.situationSummary,
    ],
    [
      'Traffic',
      'Total Tayangan / Pengunjung Unik',
      `${payload.traffic.totalViews} / ${payload.traffic.uniqueVisitors}`,
      payload.diagnostics.traffic.status,
      `Klik WA CS: ${payload.traffic.totalWaCsClicks} (${payload.traffic.overallInquiryRate}%)`,
    ],
    [
      'Customer',
      'Minat Area & Kontak Opt-In',
      `PIK 1 ${payload.customer.areaInterest.pik1Percent}% vs PIK 2 ${payload.customer.areaInterest.pik2Percent}%`,
      payload.diagnostics.customer.status,
      `Kontak Opt-In: ${payload.customer.promoOptInCount}, Prospek Hangat: ${payload.customer.warmProspectsCount}`,
    ],
    [
      'SEO',
      'Rata-rata Skor SEO Katalog',
      `${payload.seo.averageScore}/100`,
      payload.diagnostics.seo.status,
      `Sehat: ${payload.seo.healthyUnits}, Perlu Perbaikan: ${payload.seo.needsWorkUnits + payload.seo.criticalUnits}`,
    ],
    [
      'Penjualan',
      'Closed & Pipeline Aktif',
      `${payload.sales.closedCount} Closed (${formatRupiahHuman(payload.sales.closedDealValue)})`,
      payload.diagnostics.sales.status,
      `Pipeline Aktif: ${formatRupiahHuman(payload.sales.activePipelineValue)}, Lead Mangkrak >24j: ${payload.sales.staleLeads.length}, SLA Tim: ${formatSlaDuration(payload.sales.avgFirstResponseMinutes ?? null)}, Stok Mandek: ${payload.sales.inventoryPricing?.stagnantCount ?? 0}`,
    ],
    ...payload.diagnostics.executive.topImprovements.map((imp) => [
      `Aksi ${imp.priority}`,
      imp.title,
      imp.pillar.toUpperCase(),
      imp.actionLabel,
      `${imp.explanation} Rekomendasi: ${imp.recommendation}`,
    ]),
  ];

  return buildCsvDocument(
    ['Pilar / Prioritas', 'Indikator / Judul', 'Nilai / Kategori', 'Status / Aksi', 'Penjelasan & Rekomendasi'],
    rows,
  );
}
