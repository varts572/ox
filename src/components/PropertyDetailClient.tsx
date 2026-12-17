'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { useCompare } from '@/components/CompareProvider';
import { InteractiveMap } from '@/components/InteractiveMap';
import { StatusBadge } from '@/components/StatusBadge';
import { buildWhatsAppUrl, formatRupiahHuman } from '@/lib/format';
import type { PropertyDetailData } from '@/lib/property-detail';
import type { SiteSettings } from '@/lib/settings';
import { getStoredUtm, trackEvent } from '@/lib/track';
import { QUICK_INQUIRY_TOPICS } from '@/lib/validators';

const FAVORITES_STORAGE_KEY = 'oxnb_favorite_ids';

export interface PropertyDetailClientProps {
  property: PropertyDetailData;
  settings: SiteSettings;
  siteUrl: string;
}

interface SpecBoxItem {
  label: string;
  value: string;
  icon: AppIconName;
}

function getCategoryIcon(category: string): AppIconName {
  switch (category) {
    case 'Rumah':
      return 'home';
    case 'Apartemen':
      return 'building';
    case 'Ruko':
      return 'store';
    case 'Gudang':
      return 'warehouse';
    case 'Rukan':
      return 'briefcase';
    case 'Kavling':
      return 'land';
    default:
      return 'home';
  }
}

function getHotspotIcon(category: string): AppIconName {
  switch (category) {
    case 'Mal & Kuliner':
      return 'mall';
    case 'Sekolah':
      return 'school';
    case 'Rumah Sakit':
      return 'hospital';
    case 'Akses Tol':
      return 'highway';
    default:
      return 'map-pin';
  }
}

function extractFacilityValue(
  facilities: string[],
  keywords: string[],
  fallback: string,
): string {
  for (const item of facilities) {
    const lower = item.toLowerCase();
    for (const kw of keywords) {
      if (lower.includes(kw)) {
        const stripped = item
          .replace(new RegExp(`^${kw}\\s*[:\\-]?\\s*`, 'i'), '')
          .trim();
        return stripped || item;
      }
    }
  }
  return fallback;
}

function buildDetailSpecs(property: PropertyDetailData): SpecBoxItem[] {
  const landVal = `${property.landArea.toLocaleString('id-ID')} m²`;
  const buildingVal = property.buildingArea
    ? `${property.buildingArea.toLocaleString('id-ID')} m²`
    : '—';

  if (property.category === 'Gudang') {
    return [
      { label: 'Luas Tanah', value: landVal, icon: 'ruler' },
      { label: 'Luas Bangunan', value: buildingVal, icon: 'layers' },
      {
        label: 'Tinggi Plafon',
        value:
          property.extraSpecs?.ceilingHeight ||
          extractFacilityValue(property.facilities, ['plafon'], 'Standar Tinggi'),
        icon: 'warehouse',
      },
      {
        label: 'Akses Kendaraan',
        value:
          property.extraSpecs?.accessRoad ||
          extractFacilityValue(
            property.facilities,
            ['kontainer', 'akses kontainer'],
            'Akses Truk / Logistik',
          ),
        icon: 'highway',
      },
      {
        label: 'Jumlah Lantai',
        value: property.floors ? `${property.floors} Lantai` : '1 Lantai',
        icon: 'building',
      },
      { label: 'Kondisi Unit', value: property.condition, icon: 'check-circle' },
    ];
  }

  if (property.category === 'Kavling') {
    return [
      { label: 'Luas Tanah', value: landVal, icon: 'ruler' },
      {
        label: 'Dimensi',
        value:
          property.extraSpecs?.dimensions ||
          extractFacilityValue(property.facilities, ['dimensi'], 'Proporsional'),
        icon: 'land',
      },
      {
        label: 'Arah Hadap',
        value:
          property.extraSpecs?.facing ||
          extractFacilityValue(property.facilities, ['hadap'], 'Utara / Timur'),
        icon: 'compass',
      },
      {
        label: 'Bentuk Tanah',
        value:
          property.extraSpecs?.shape ||
          extractFacilityValue(property.facilities, ['bentuk'], 'Kotak Siap Bangun'),
        icon: 'layers',
      },
      { label: 'Status / Kondisi', value: property.condition, icon: 'check-circle' },
    ];
  }

  if (property.category === 'Ruko' || property.category === 'Rukan') {
    return [
      {
        label: 'Jumlah Lantai',
        value: property.floors ? `${property.floors} Lantai` : '—',
        icon: 'layers',
      },
      {
        label: 'Kamar Mandi',
        value: property.bathrooms !== null ? `${property.bathrooms} KM` : '—',
        icon: 'bath',
      },
      { label: 'Luas Tanah', value: landVal, icon: 'ruler' },
      { label: 'Luas Bangunan', value: buildingVal, icon: 'building' },
      { label: 'Kondisi Unit', value: property.condition, icon: 'check-circle' },
    ];
  }

  return [
    {
      label: 'Kamar Tidur',
      value: property.bedrooms !== null ? `${property.bedrooms} KT` : '—',
      icon: 'bed',
    },
    {
      label: 'Kamar Mandi',
      value: property.bathrooms !== null ? `${property.bathrooms} KM` : '—',
      icon: 'bath',
    },
    { label: 'Luas Tanah', value: landVal, icon: 'ruler' },
    { label: 'Luas Bangunan', value: buildingVal, icon: 'layers' },
    {
      label: 'Jumlah Lantai',
      value: property.floors ? `${property.floors} Lantai` : '1 Lantai',
      icon: 'building',
    },
    { label: 'Kondisi Unit', value: property.condition, icon: 'check-circle' },
  ];
}

export function PropertyDetailClient({
  property,
  settings,
  siteUrl,
}: PropertyDetailClientProps) {
  const router = useRouter();
  const { isSelected, toggleCompare, setHasCustomSlotA } = useCompare();

  const [slotAElement, setSlotAElement] = useState<HTMLElement | null>(null);
  const [isFavorited, setIsFavorited] = useState(false);

  // Galeri Carousel Mobile & Lightbox Layar Penuh
  const [activeSlide, setActiveSlide] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  // Feedback aksi AI Assistant (saat event dispatched)
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  // Modal Pertanyaan Cepat
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [topic, setTopic] = useState<string>(QUICK_INQUIRY_TOPICS[0]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const images = property.images;
  const totalImages = images.length;
  const compared = isSelected(property.id);

  // Catat kunjungan halaman detail properti secara non-blocking
  useEffect(() => {
    trackEvent({
      eventType: 'property_view',
      path: `/properti/${property.slug}`,
      propertyId: property.id,
      metadata: {
        area: property.area,
        category: property.category,
      },
    });
  }, [property.area, property.category, property.id, property.slug]);

  const handleTrackWaCsClick = useCallback(() => {
    trackEvent({
      eventType: 'wa_cs_click',
      path: `/properti/${property.slug}`,
      propertyId: property.id,
      metadata: {
        area: property.area,
        category: property.category,
      },
    });
  }, [property.area, property.category, property.id, property.slug]);

  // Registrasi Mobile Slot A agar Unified Bottom Dock menampilkan 2 tombol detail unit
  useEffect(() => {
    setHasCustomSlotA(true);
    setSlotAElement(document.getElementById('mobile-dock-slot-a'));
    return () => {
      setHasCustomSlotA(false);
    };
  }, [setHasCustomSlotA]);

  // Sinkronisasi status favorit lokal
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setIsFavorited(parsed.includes(property.id));
        }
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
  }, [property.id]);

  // Kontrol keyboard Lightbox & Modal
  useEffect(() => {
    if (!lightboxOpen && !inquiryOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (lightboxOpen) setLightboxOpen(false);
        if (inquiryOpen) setInquiryOpen(false);
      }
      if (lightboxOpen && totalImages > 1) {
        if (event.key === 'ArrowRight') {
          setActiveSlide((prev) => (prev + 1) % totalImages);
        } else if (event.key === 'ArrowLeft') {
          setActiveSlide((prev) => (prev - 1 + totalImages) % totalImages);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [inquiryOpen, lightboxOpen, totalImages]);

  useEffect(() => {
    if (!aiNotice) return;
    const timer = window.setTimeout(() => setAiNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [aiNotice]);

  const toggleFavorite = useCallback(() => {
    setIsFavorited((prev) => {
      const nextState = !prev;
      try {
        const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
        const list = raw ? JSON.parse(raw) : [];
        const safeList = Array.isArray(list)
          ? list.filter((item): item is string => typeof item === 'string')
          : [];
        const updated = nextState
          ? Array.from(new Set([...safeList, property.id]))
          : safeList.filter((id) => id !== property.id);
        window.localStorage.setItem(
          FAVORITES_STORAGE_KEY,
          JSON.stringify(updated),
        );
      } catch {
        // Abaikan kegagalan storage
      }
      return nextState;
    });
  }, [property.id]);

  const unitUrl = useMemo(() => {
    const cleanBase = siteUrl.replace(/\/$/, '');
    return `${cleanBase}/properti/${property.slug}`;
  }, [property.slug, siteUrl]);

  const csWhatsAppUrl = useMemo(() => {
    const message = [
      `Halo CS ${settings.brand_name}, saya tertarik dengan properti berikut:`,
      `• Unit: ${property.title}`,
      `• Lokasi: ${property.clusterName}, ${property.area}`,
      `• Harga: ${formatRupiahHuman(property.price)}`,
      `• Link Unit: ${unitUrl}`,
      '',
      'Mohon informasi ketersediaan dan detail lebih lanjut. Terima kasih.',
    ].join('\n');

    return buildWhatsAppUrl(settings.cs_wa_number, message);
  }, [
    property.area,
    property.clusterName,
    property.price,
    property.title,
    settings.brand_name,
    settings.cs_wa_number,
    unitUrl,
  ]);

  const pricePerSqm = useMemo(() => {
    const basis =
      property.category === 'Apartemen' && property.buildingArea
        ? property.buildingArea
        : property.landArea;
    if (!basis || basis <= 0) return null;
    return Math.round(property.price / basis);
  }, [property.buildingArea, property.category, property.landArea, property.price]);

  const specs = useMemo(() => buildDetailSpecs(property), [property]);

  const mapHotspots = useMemo(
    () => property.hotspots.map((rel) => rel.hotspot),
    [property.hotspots],
  );

  const handleBackClick = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
      return;
    }
    router.push('/');
  };

  const handleOpenAiAssistant = () => {
    const event = new CustomEvent('oxnb:open-ai-chat', {
      cancelable: true,
      detail: {
        propertyId: property.id,
        propertySlug: property.slug,
        propertyTitle: property.title,
        area: property.area,
        category: property.category,
        price: property.price,
      },
    });
    const handled = !window.dispatchEvent(event);
    if (!handled) {
      setAiNotice(
        `Konteks "${property.title}" siap dikirim ke Asisten AI. Panel Chatbot AI dapat diakses begitu diaktifkan atau gunakan Pencarian Pintar.`,
      );
    }
  };

  const openInquiryModal = () => {
    setFormError(null);
    setFieldErrors({});
    setSubmitSuccess(null);
    setInquiryOpen(true);
  };

  const handleInquirySubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    try {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          propertyId: property.id,
          source: 'Pertanyaan Cepat',
          topic,
          notes,
          ...getStoredUtm(),
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        if (payload?.fieldErrors && typeof payload.fieldErrors === 'object') {
          setFieldErrors(payload.fieldErrors);
        }
        setFormError(
          payload?.error || 'Gagal mengirim pertanyaan. Periksa kembali data Anda.',
        );
        return;
      }

      setSubmitSuccess(
        payload?.message ||
          'Pertanyaan Anda berhasil terkirim ke tim konsultan kami.',
      );
      setNotes('');
    } catch {
      setFormError('Terjadi gangguan jaringan. Silakan coba beberapa saat lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const goPrevSlide = () => {
    if (totalImages <= 1) return;
    setActiveSlide((prev) => (prev - 1 + totalImages) % totalImages);
  };

  const goNextSlide = () => {
    if (totalImages <= 1) return;
    setActiveSlide((prev) => (prev + 1) % totalImages);
  };

  const handleTouchStart = (event: React.TouchEvent) => {
    touchStartXRef.current = event.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    if (touchStartXRef.current === null || totalImages <= 1) return;
    const endX = event.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = touchStartXRef.current - endX;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta > 0) goNextSlide();
    else goPrevSlide();
  };

  // Mobile Slot A Sticky Bar (2 tombol sejajar: Jadwal Survei + WhatsApp CS)
  const mobileSlotABar = (
    <div
      role="region"
      aria-label="Aksi Cepat Unit Properti"
      className="px-3.5 py-2.5 bg-surface border-b border-line-subtle grid grid-cols-2 gap-2.5"
    >
      <Link
        href={`/properti/${property.slug}/survei`}
        className="min-h-[48px] px-3 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
      >
        <AppIcon name="calendar" size={18} />
        <span>Jadwal Survei</span>
      </Link>

      <a
        href={csWhatsAppUrl}
        target="_blank"
        onClick={handleTrackWaCsClick}
        rel="noopener noreferrer"
        className="min-h-[48px] px-3 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wa"
      >
        <AppIcon name="whatsapp" size={18} />
        <span>WhatsApp CS</span>
      </a>
    </div>
  );

  return (
    <div className="max-w-[1380px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 lg:pt-7">
      {/* =========================================================
          1. BREADCRUMB (DESKTOP) & TOMBOL KEMBALI 48PX (MOBILE)
         ========================================================= */}
      <nav
        aria-label="Breadcrumb"
        className="hidden lg:flex items-center gap-2 text-[14px] font-medium text-ink-muted mb-5"
      >
        <Link href="/" className="hover:text-ink-primary transition-colors duration-150">
          Katalog Properti
        </Link>
        <AppIcon name="chevron-right" size={16} />
        <Link
          href={`/?area=${encodeURIComponent(property.area)}`}
          className="hover:text-ink-primary transition-colors duration-150"
        >
          {property.area}
        </Link>
        <AppIcon name="chevron-right" size={16} />
        <Link
          href={`/?category=${encodeURIComponent(property.category)}`}
          className="hover:text-ink-primary transition-colors duration-150"
        >
          {property.category}
        </Link>
        <AppIcon name="chevron-right" size={16} />
        <span className="text-ink-primary font-semibold truncate max-w-[420px]">
          {property.title}
        </span>
      </nav>

      <div className="lg:hidden mb-3.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleBackClick}
          className="min-h-[48px] px-4 rounded-pill bg-surface border-[1.5px] border-line-strong text-ink-primary text-[15px] font-semibold inline-flex items-center gap-2 shadow-card transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
        >
          <AppIcon name="arrow-left" size={20} />
          <span>Kembali</span>
        </button>

        <StatusBadge status={property.status} />
      </div>

      {/* =========================================================
          2. GALERI BENTO (DESKTOP h-[440px]) & CAROUSEL SWIPE (MOBILE)
         ========================================================= */}
      <section aria-label="Galeri Foto Properti">
        {/* Desktop Bento Gallery */}
        <div className="hidden lg:block">
          {totalImages === 0 ? (
            <div className="h-[440px] rounded-[24px] bg-surface-subtle border border-line-subtle flex flex-col items-center justify-center gap-3 text-ink-muted">
              <AppIcon name={getCategoryIcon(property.category)} size={40} />
              <p className="text-[16px] font-semibold">Foto properti segera diperbarui</p>
            </div>
          ) : totalImages === 1 ? (
            <button
              type="button"
              onClick={() => {
                setActiveSlide(0);
                setLightboxOpen(true);
              }}
              className="relative w-full h-[440px] rounded-[24px] overflow-hidden bg-surface-subtle group block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
            >
              <Image
                src={images[0]}
                alt={property.title}
                fill
                priority
                sizes="(max-width: 1380px) 100vw, 1380px"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </button>
          ) : totalImages === 2 ? (
            <div className="grid grid-cols-12 gap-3 h-[440px]">
              <button
                type="button"
                onClick={() => {
                  setActiveSlide(0);
                  setLightboxOpen(true);
                }}
                className="col-span-8 relative rounded-[24px] overflow-hidden bg-surface-subtle group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
              >
                <Image
                  src={images[0]}
                  alt={`${property.title} — Foto 1`}
                  fill
                  priority
                  sizes="920px"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSlide(1);
                  setLightboxOpen(true);
                }}
                className="col-span-4 relative rounded-[24px] overflow-hidden bg-surface-subtle group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
              >
                <Image
                  src={images[1]}
                  alt={`${property.title} — Foto 2`}
                  fill
                  sizes="460px"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute bottom-4 right-4 min-h-[48px] px-4 rounded-pill bg-[#1F1C18]/86 text-white text-[14px] font-semibold inline-flex items-center gap-2 shadow-card">
                  <AppIcon name="eye" size={18} />
                  <span>Lihat Galeri ({totalImages} Foto)</span>
                </span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-12 grid-rows-2 gap-3 h-[440px]">
              <button
                type="button"
                onClick={() => {
                  setActiveSlide(0);
                  setLightboxOpen(true);
                }}
                className="col-span-8 row-span-2 relative rounded-[24px] overflow-hidden bg-surface-subtle group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
              >
                <Image
                  src={images[0]}
                  alt={`${property.title} — Foto utama`}
                  fill
                  priority
                  sizes="920px"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSlide(1);
                  setLightboxOpen(true);
                }}
                className="col-span-4 row-span-1 relative rounded-[20px] overflow-hidden bg-surface-subtle group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
              >
                <Image
                  src={images[1]}
                  alt={`${property.title} — Foto 2`}
                  fill
                  sizes="460px"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSlide(2);
                  setLightboxOpen(true);
                }}
                className="col-span-4 row-span-1 relative rounded-[20px] overflow-hidden bg-surface-subtle group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
              >
                <Image
                  src={images[2]}
                  alt={`${property.title} — Foto 3`}
                  fill
                  sizes="460px"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute bottom-3.5 right-3.5 min-h-[48px] px-4 rounded-pill bg-[#1F1C18]/88 text-white text-[14px] font-semibold inline-flex items-center gap-2 shadow-card">
                  <AppIcon name="eye" size={18} />
                  <span>Lihat Semua ({totalImages} Foto)</span>
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Mobile Carousel (Swipe + Panah 48px) */}
        <div className="lg:hidden">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative aspect-[16/10] w-full rounded-[22px] overflow-hidden bg-surface-subtle shadow-card"
          >
            {totalImages > 0 ? (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label={`Perbesar foto ${activeSlide + 1} dari ${totalImages}`}
                className="relative w-full h-full block"
              >
                <Image
                  src={images[activeSlide] ?? images[0]}
                  alt={`${property.title} — Foto ${activeSlide + 1}`}
                  fill
                  priority
                  sizes="(max-width: 1023px) 95vw, 800px"
                  className="object-cover"
                />
              </button>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-ink-muted">
                <AppIcon name={getCategoryIcon(property.category)} size={32} />
                <span className="text-[14px] font-semibold">Foto segera hadir</span>
              </div>
            )}

            {totalImages > 1 ? (
              <>
                <button
                  type="button"
                  onClick={goPrevSlide}
                  aria-label="Foto sebelumnya"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-surface/92 text-ink-primary border border-line-subtle shadow-card flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
                >
                  <AppIcon name="chevron-left" size={22} />
                </button>

                <button
                  type="button"
                  onClick={goNextSlide}
                  aria-label="Foto berikutnya"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-surface/92 text-ink-primary border border-line-subtle shadow-card flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
                >
                  <AppIcon name="chevron-right" size={22} />
                </button>
              </>
            ) : null}

            {totalImages > 0 ? (
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                <span className="px-3 py-1 rounded-pill bg-[#1F1C18]/85 text-white text-[13px] font-bold tabular-nums">
                  {activeSlide + 1} / {totalImages}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="pointer-events-auto min-h-[40px] px-3.5 rounded-pill bg-surface/95 text-ink-primary text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-card"
                >
                  <AppIcon name="eye" size={16} />
                  <span>Perbesar</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* =========================================================
          3. GRID KONTEN UTAMA (Kiri 8 Cols) + STICKY ACTION CARD (Kanan 4 Cols)
         ========================================================= */}
      <div className="mt-6 lg:mt-8 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-start">
        {/* KONTEN UTAMA */}
        <article className="lg:col-span-8 space-y-8 min-w-0">
          {/* Identitas, Judul & Harga */}
          <header className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2">
              <div className="hidden lg:block">
                <StatusBadge status={property.status} />
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-brand-primary text-ink-inverse text-[13px] font-bold leading-none">
                <AppIcon name="map-pin" size={15} />
                <span>{property.area}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-brand-secondary-soft text-brand-secondary-text text-[13px] font-bold leading-none">
                <AppIcon name={getCategoryIcon(property.category)} size={15} />
                <span>{property.category}</span>
              </span>
              <span className="text-[14px] font-semibold text-ink-muted">
                {property.clusterName}
              </span>
            </div>

            <h1 className="mt-4 text-[26px] sm:text-[32px] lg:text-[36px] font-extrabold text-ink-primary leading-[1.18] break-words">
              {property.title}
            </h1>

            <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p className="text-[22px] lg:text-[26px] font-bold text-brand-secondary-text tabular-nums leading-[1.2]">
                {formatRupiahHuman(property.price)}
              </p>
              {pricePerSqm ? (
                <p className="text-[14px] font-semibold text-ink-muted tabular-nums">
                  ± Rp {pricePerSqm.toLocaleString('id-ID')} / m²
                </p>
              ) : null}
            </div>

            {/* Kotak Spesifikasi Adaptif (Datar bg-surface-subtle — Anti Card-in-Card) */}
            <dl className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {specs.map((spec) => (
                <div
                  key={spec.label}
                  className="p-3.5 rounded-xl bg-surface-subtle flex items-start gap-2.5 min-w-0"
                >
                  <span className="w-9 h-9 rounded-lg bg-surface text-brand-secondary-text flex items-center justify-center shrink-0">
                    <AppIcon name={spec.icon} size={18} />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-[12px] font-semibold text-ink-muted leading-tight">
                      {spec.label}
                    </dt>
                    <dd className="mt-0.5 text-[15px] font-bold text-ink-primary tabular-nums leading-snug break-words">
                      {spec.value}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>

            {/* Aksi Tambahan Mobile (Pertanyaan Cepat, Tanya AI, Simpan, Bandingkan) */}
            <div className="mt-5 pt-5 border-t border-line-subtle space-y-2.5 lg:hidden">
              <button
                type="button"
                onClick={handleOpenAiAssistant}
                className="w-full min-h-[48px] px-5 rounded-pill bg-brand-secondary-soft border border-brand-secondary/35 text-brand-secondary-text text-[15px] font-semibold inline-flex items-center justify-center gap-2"
              >
                <AppIcon name="sparkles" size={20} />
                <span>Tanya Asisten AI tentang Unit Ini</span>
              </button>

              <button
                type="button"
                onClick={openInquiryModal}
                className="w-full min-h-[48px] px-5 rounded-pill bg-surface border-[1.5px] border-line-strong text-ink-primary text-[15px] font-semibold inline-flex items-center justify-center gap-2"
              >
                <AppIcon name="chat" size={20} />
                <span>Kirim Pertanyaan Cepat</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={toggleFavorite}
                  aria-pressed={isFavorited}
                  className={`min-h-[48px] px-4 rounded-pill border-[1.5px] text-[15px] font-semibold inline-flex items-center justify-center gap-2 ${
                    isFavorited
                      ? 'bg-brand-primary-soft border-brand-primary text-brand-primary'
                      : 'bg-surface border-line-strong text-ink-primary'
                  }`}
                >
                  <AppIcon name="heart" size={18} />
                  <span>{isFavorited ? 'Tersimpan' : 'Simpan'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleCompare(property.id)}
                  aria-pressed={compared}
                  className={`min-h-[48px] px-4 rounded-pill border-[1.5px] text-[15px] font-semibold inline-flex items-center justify-center gap-2 ${
                    compared
                      ? 'bg-brand-primary-soft border-brand-primary text-brand-primary'
                      : 'bg-surface border-line-strong text-ink-primary'
                  }`}
                >
                  <AppIcon name={compared ? 'check' : 'scale'} size={18} />
                  <span>{compared ? 'Dipilih' : 'Bandingkan'}</span>
                </button>
              </div>
            </div>
          </header>

          {/* Notifikasi konteks Asisten AI */}
          {aiNotice ? (
            <div
              role="status"
              className="rounded-2xl bg-brand-secondary-soft border border-brand-secondary/40 p-4 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 text-[15px] text-ink-primary">
                <AppIcon
                  name="sparkles"
                  size={20}
                  className="text-brand-secondary-text mt-0.5"
                />
                <span>{aiNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setAiNotice(null)}
                aria-label="Tutup pemberitahuan"
                className="min-w-[40px] min-h-[40px] rounded-full hover:bg-brand-secondary/15 flex items-center justify-center"
              >
                <AppIcon name="close" size={18} />
              </button>
            </div>
          ) : null}

          {/* Deskripsi Unit */}
          <section className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-7">
            <h2 className="text-[22px] lg:text-[26px] font-bold text-ink-primary">
              Tentang Properti Ini
            </h2>
            <p className="mt-4 text-[17px] leading-[1.65] text-ink-secondary max-w-[68ch] whitespace-pre-line">
              {property.description}
            </p>
          </section>

          {/* Fasilitas 2 Kolom */}
          {property.facilities.length > 0 ? (
            <section className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-7">
              <h2 className="text-[22px] lg:text-[26px] font-bold text-ink-primary">
                Fasilitas &amp; Keunggulan
              </h2>
              <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {property.facilities.map((facility) => (
                  <li
                    key={facility}
                    className="p-3.5 rounded-xl bg-surface-subtle flex items-center gap-3 text-[16px] font-semibold text-ink-primary"
                  >
                    <AppIcon
                      name="check-circle"
                      size={20}
                      className="text-brand-secondary-text"
                    />
                    <span>{facility}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Peta Lokasi MapLibre Radius Privasi ±200m + Daftar Hotspot Terverifikasi */}
          <section className="bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-7 space-y-5">
            <div>
              <h2 className="text-[22px] lg:text-[26px] font-bold text-ink-primary">
                Lokasi &amp; Fasilitas Terdekat
              </h2>
              <p className="mt-1.5 text-[16px] text-ink-secondary">
                Area {property.clusterName}, {property.area} — ditampilkan dalam estimasi radius privasi ±200 meter.
              </p>
            </div>

            <div className="h-[360px] sm:h-[420px] rounded-[20px] overflow-hidden border border-line-subtle">
              <InteractiveMap
                properties={[property]}
                hotspots={mapHotspots}
                selectedPropertyId={property.id}
                mode="detail"
                showHotspotFilters={false}
                attributionBottomClass="bottom-3"
                controlsBottomClass="top-3"
              />
            </div>

            {property.hotspots.length > 0 ? (
              <div>
                <h3 className="text-[18px] font-bold text-ink-primary mb-3">
                  Jarak ke Hotspot Terverifikasi
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {property.hotspots.map((item) => (
                    <li
                      key={item.hotspot.id}
                      className="p-3.5 rounded-xl bg-surface-subtle flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-surface text-brand-secondary-text flex items-center justify-center shrink-0">
                          <AppIcon
                            name={getHotspotIcon(item.hotspot.category)}
                            size={20}
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[15px] font-bold text-ink-primary truncate">
                            {item.hotspot.name}
                          </p>
                          <p className="text-[13px] font-medium text-ink-muted">
                            {item.hotspot.category} • {item.hotspot.area}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-[15px] font-bold text-ink-primary">
                          {item.distanceKm.toLocaleString('id-ID', {
                            maximumFractionDigits: 1,
                          })}{' '}
                          km
                        </p>
                        <p className="text-[12px] font-semibold text-brand-secondary-text">
                          ±{item.driveMinutes} menit
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        </article>

        {/* STICKY ACTION CARD (DESKTOP KANAN) */}
        <aside className="hidden lg:block lg:col-span-4 sticky top-[96px]">
          <div className="bg-surface rounded-[24px] border border-line-subtle shadow-floating p-6 space-y-5">
            <div className="pb-4 border-b border-line-subtle">
              <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-ink-muted">
                Harga Penawaran
              </p>
              <p className="mt-1 text-[26px] font-bold text-brand-secondary-text tabular-nums leading-tight">
                {formatRupiahHuman(property.price)}
              </p>
              <p className="mt-1.5 text-[14px] text-ink-secondary">
                {property.clusterName} • {property.area}
              </p>
            </div>

            {/* Urutan Tombol Terkunci sesuai DESIGN.md 6.3 */}
            <div className="space-y-2.5">
              {/* 1. Hubungi CS via WhatsApp */}
              <a
                href={csWhatsAppUrl}
                target="_blank"
                onClick={handleTrackWaCsClick}
                rel="noopener noreferrer"
                className="w-full min-h-[52px] px-5 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wa"
              >
                <AppIcon name="whatsapp" size={20} />
                <span>Hubungi CS via WhatsApp</span>
              </a>

              {/* 2. Jadwalkan Survei Lokasi */}
              <Link
                href={`/properti/${property.slug}/survei`}
                className="w-full min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover active:bg-brand-primary-active text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
              >
                <AppIcon name="calendar" size={20} />
                <span>Jadwalkan Survei Lokasi</span>
              </Link>

              {/* 3. Tanya Asisten AI tentang Unit Ini */}
              <button
                type="button"
                onClick={handleOpenAiAssistant}
                className="w-full min-h-[48px] px-5 rounded-pill bg-brand-secondary-soft hover:bg-brand-secondary/20 border border-brand-secondary/30 text-brand-secondary-text text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
              >
                <AppIcon name="sparkles" size={20} />
                <span>Tanya Asisten AI tentang Unit Ini</span>
              </button>

              {/* 4. Kirim Pertanyaan Cepat */}
              <button
                type="button"
                onClick={openInquiryModal}
                className="w-full min-h-[48px] px-5 rounded-pill bg-surface hover:border-brand-secondary hover:bg-brand-secondary-soft/40 border-[1.5px] border-line-strong text-ink-primary text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
              >
                <AppIcon name="chat" size={20} />
                <span>Kirim Pertanyaan Cepat</span>
              </button>
            </div>

            {/* Utilitas: Simpan & Bandingkan */}
            <div className="pt-4 border-t border-line-subtle grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={toggleFavorite}
                aria-pressed={isFavorited}
                className={`min-h-[48px] px-4 rounded-pill border-[1.5px] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                  isFavorited
                    ? 'bg-brand-primary-soft border-brand-primary text-brand-primary'
                    : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
                }`}
              >
                <AppIcon name="heart" size={18} />
                <span>{isFavorited ? 'Tersimpan' : 'Simpan'}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleCompare(property.id)}
                aria-pressed={compared}
                className={`min-h-[48px] px-4 rounded-pill border-[1.5px] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                  compared
                    ? 'bg-brand-primary-soft border-brand-primary text-brand-primary'
                    : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
                }`}
              >
                <AppIcon name={compared ? 'check' : 'scale'} size={18} />
                <span>{compared ? 'Dipilih' : 'Bandingkan'}</span>
              </button>
            </div>

            {property.agent ? (
              <div className="p-3.5 rounded-xl bg-surface-subtle flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-brand-primary text-ink-inverse flex items-center justify-center shrink-0">
                  <AppIcon name="user" size={20} />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-ink-muted">
                    Konsultan Properti PIC
                  </p>
                  <p className="text-[15px] font-bold text-ink-primary truncate">
                    {property.agent.name}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      {/* =========================================================
          4. LIGHTBOX GALERI LAYAR PENUH (Tombol 56x56px & Tutup Galeri)
         ========================================================= */}
      {lightboxOpen && totalImages > 0 ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Galeri Foto ${property.title}`}
          className="fixed inset-0 z-[90] bg-[#12100E]/96 text-white flex flex-col justify-between p-4 sm:p-6"
        >
          {/* Header Lightbox */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-white/75 tabular-nums">
                Foto {activeSlide + 1} dari {totalImages}
              </p>
              <h2 className="text-[17px] sm:text-[20px] font-bold text-white truncate">
                {property.title}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="min-h-[48px] px-4 rounded-pill bg-white/14 hover:bg-white/22 border border-white/25 text-white text-[15px] font-semibold inline-flex items-center gap-2 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <AppIcon name="close" size={20} />
              <span>Tutup Galeri</span>
            </button>
          </div>

          {/* Foto Utama Lightbox */}
          <div className="relative flex-1 my-4 flex items-center justify-center min-h-0">
            <div className="relative w-full h-full max-w-5xl max-h-[72dvh]">
              <Image
                src={images[activeSlide] ?? images[0]}
                alt={`${property.title} — Foto ${activeSlide + 1}`}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </div>
          </div>

          {/* Kontrol Navigasi Bawah Lightbox (Sebelumnya & Berikutnya >= 56x56px) */}
          <div className="flex items-center justify-center gap-3 pb-[env(safe-area-inset-bottom)]">
            <button
              type="button"
              disabled={totalImages <= 1}
              onClick={goPrevSlide}
              aria-label="Foto sebelumnya"
              className="min-w-[56px] min-h-[56px] px-5 rounded-pill bg-white/14 hover:bg-white/24 disabled:opacity-40 disabled:cursor-not-allowed border border-white/25 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <AppIcon name="chevron-left" size={22} />
              <span>Sebelumnya</span>
            </button>

            <button
              type="button"
              disabled={totalImages <= 1}
              onClick={goNextSlide}
              aria-label="Foto berikutnya"
              className="min-w-[56px] min-h-[56px] px-5 rounded-pill bg-white/14 hover:bg-white/24 disabled:opacity-40 disabled:cursor-not-allowed border border-white/25 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span>Berikutnya</span>
              <AppIcon name="chevron-right" size={22} />
            </button>
          </div>
        </div>
      ) : null}

      {/* =========================================================
          5. MODAL PERTANYAAN CEPAT -> POST /api/leads (New Lead)
         ========================================================= */}
      {inquiryOpen ? (
        <div className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <button
            type="button"
            aria-label="Tutup modal pertanyaan cepat"
            onClick={() => setInquiryOpen(false)}
            className="fixed inset-0 bg-[#171512]/60 backdrop-blur-[2px]"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Kirim Pertanyaan Cepat"
            className="relative z-10 w-full sm:max-w-lg max-h-[92dvh] bg-surface rounded-t-[24px] sm:rounded-[24px] shadow-floating flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-line-subtle flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text">
                  Pertanyaan Cepat
                </p>
                <h2 className="text-[20px] font-bold text-ink-primary truncate">
                  {property.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setInquiryOpen(false)}
                className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong text-[15px] font-semibold text-ink-primary hover:bg-surface-subtle inline-flex items-center gap-1.5 shrink-0"
              >
                <AppIcon name="close" size={18} />
                <span>Tutup</span>
              </button>
            </div>

            <div className="p-5 overflow-y-auto pb-[calc(20px+env(safe-area-inset-bottom))]">
              {submitSuccess ? (
                <div className="py-4 text-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-wa-soft text-wa mx-auto flex items-center justify-center">
                    <AppIcon name="check-circle" size={28} />
                  </div>
                  <h3 className="text-[21px] font-bold text-ink-primary">
                    Pertanyaan Berhasil Terkirim
                  </h3>
                  <p className="text-[16px] text-ink-secondary leading-relaxed">
                    {submitSuccess}
                  </p>
                  <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                    <a
                      href={csWhatsAppUrl}
                      target="_blank"
                      onClick={handleTrackWaCsClick}
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[48px] px-5 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <AppIcon name="whatsapp" size={20} />
                      <span>Chat CS Sekarang</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setInquiryOpen(false)}
                      className="min-h-[48px] px-5 rounded-pill border-[1.5px] border-line-strong bg-surface text-ink-primary text-[15px] font-semibold"
                    >
                      Selesai
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleInquirySubmit} className="space-y-4" noValidate>
                  {formError ? (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[var(--danger-primary)] text-[14px] font-semibold flex items-start gap-2"
                    >
                      <AppIcon name="alert-circle" size={18} className="mt-0.5" />
                      <span>{formError}</span>
                    </div>
                  ) : null}

                  <div>
                    <label
                      htmlFor="quick-lead-name"
                      className="block text-[16px] font-semibold text-ink-primary mb-1.5"
                    >
                      Nama Lengkap
                    </label>
                    <input
                      id="quick-lead-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Contoh: Bapak Hendarto / Ibu Ratna"
                      className={`w-full min-h-[48px] px-4 rounded-sm bg-surface text-[16px] text-ink-primary placeholder:text-ink-muted focus:outline-none ${
                        fieldErrors.customerName
                          ? 'border-[2px] border-[var(--danger-primary)]'
                          : 'border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20'
                      }`}
                    />
                    {fieldErrors.customerName ? (
                      <p
                        role="alert"
                        className="mt-1.5 text-[13px] font-semibold text-[var(--danger-primary)] flex items-center gap-1.5"
                      >
                        <AppIcon name="alert-circle" size={16} />
                        <span>{fieldErrors.customerName}</span>
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="quick-lead-phone"
                      className="block text-[16px] font-semibold text-ink-primary mb-1.5"
                    >
                      Nomor WhatsApp Aktif
                    </label>
                    <input
                      id="quick-lead-phone"
                      type="tel"
                      inputMode="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Contoh: 081234567890"
                      className={`w-full min-h-[48px] px-4 rounded-sm bg-surface text-[16px] tabular-nums text-ink-primary placeholder:text-ink-muted focus:outline-none ${
                        fieldErrors.customerPhone
                          ? 'border-[2px] border-[var(--danger-primary)]'
                          : 'border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20'
                      }`}
                    />
                    {fieldErrors.customerPhone ? (
                      <p
                        role="alert"
                        className="mt-1.5 text-[13px] font-semibold text-[var(--danger-primary)] flex items-center gap-1.5"
                      >
                        <AppIcon name="alert-circle" size={16} />
                        <span>{fieldErrors.customerPhone}</span>
                      </p>
                    ) : null}
                  </div>

                  <fieldset>
                    <legend className="block text-[16px] font-semibold text-ink-primary mb-2">
                      Pilih Topik Pertanyaan
                    </legend>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {QUICK_INQUIRY_TOPICS.map((option) => {
                        const selected = topic === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setTopic(option)}
                            className={`min-h-[48px] px-3.5 py-2 rounded-xl border-[1.5px] text-left text-[14px] font-semibold flex items-center gap-2 transition-colors duration-150 ${
                              selected
                                ? 'bg-brand-primary-soft border-brand-primary text-brand-primary'
                                : 'bg-surface border-line-subtle text-ink-primary hover:border-brand-secondary'
                            }`}
                          >
                            <AppIcon
                              name={selected ? 'check-circle' : 'chat'}
                              size={18}
                            />
                            <span>{option}</span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div>
                    <label
                      htmlFor="quick-lead-notes"
                      className="block text-[16px] font-semibold text-ink-primary mb-1.5"
                    >
                      Catatan Tambahan <span className="font-normal text-ink-muted">(Opsional)</span>
                    </label>
                    <textarea
                      id="quick-lead-notes"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Misal: Mohon kirimkan denah lantai dan informasi cara bayar."
                      className="w-full px-4 py-3 rounded-sm bg-surface border-[1.5px] border-line-strong focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/20 focus:outline-none text-[16px] text-ink-primary placeholder:text-ink-muted"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[52px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover disabled:bg-surface-subtle disabled:text-ink-muted disabled:cursor-not-allowed text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
                  >
                    <AppIcon name="send" size={20} />
                    <span>
                      {submitting ? 'Mengirim Pertanyaan...' : 'Kirim Pertanyaan Sekarang'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile Slot A Portal ke Unified Bottom Dock */}
      {slotAElement ? createPortal(mobileSlotABar, slotAElement) : null}
    </div>
  );
}
