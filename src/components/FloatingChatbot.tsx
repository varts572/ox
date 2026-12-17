'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppIcon } from '@/components/AppIcon';
import { useCompare } from '@/components/CompareProvider';
import type {
  ChatPageContext,
  ChatPropertyMini,
} from '@/lib/chat-engine';
import { buildWhatsAppUrl, formatRupiahHuman } from '@/lib/format';
import type { SiteSettings } from '@/lib/settings';

interface PropertyChatContext {
  propertyId: string;
  propertySlug: string;
  propertyTitle: string;
  area?: string;
  category?: string;
  price?: number;
}

interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  recommendedProperties?: ChatPropertyMini[];
  needsEscalation?: boolean;
  escalationReason?: string;
}

export interface FloatingChatbotProps {
  settings: SiteSettings;
  bottomClass: string;
}

const SESSION_STORAGE_KEY = 'oxnb_chat_session_key';

const GENERAL_STARTER_CHIPS = [
  'Rumah di PIK 2 di bawah 7 Miliar',
  'Ruko atau Rukan siap usaha di PIK 1',
  'Gudang akses kontainer 40ft',
  'Kavling siap bangun di PIK 1 & 2',
];

const PROPERTY_DETAIL_CHIPS = [
  'Apa hotspot terdekat dari unit ini?',
  'Apakah cocok untuk keluarga/orang tua?',
  'Ada unit serupa yang lebih terjangkau?',
];

const COMPARE_PAGE_CHIPS = [
  'Mana yang paling worth it di antara pilihan ini?',
  'Mana yang lebih nyaman untuk keluarga/orang tua?',
  'Bandingkan potensi investasi pilihan ini',
];

function slugToReadableTitle(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((word) => {
      if (word.toLowerCase() === 'pik') return 'PIK';
      if (/^\dbr$/i.test(word)) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function getOrCreateSessionKey(): string {
  if (typeof window === 'undefined') return 'oxnb-ssr';
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const created = `chat-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return `chat-${Date.now().toString(36)}`;
  }
}

export function FloatingChatbot({
  settings,
  bottomClass,
}: FloatingChatbotProps) {
  const pathname = usePathname() || '/';
  const searchParams = useSearchParams();
  const { compareIds } = useCompare();

  const [isOpen, setIsOpen] = useState(false);
  const [explicitUnitContext, setExplicitUnitContext] =
    useState<PropertyChatContext | null>(null);
  const [resolvedTitleFromApi, setResolvedTitleFromApi] = useState<
    string | null
  >(null);
  const [ignorePageContext, setIgnorePageContext] = useState(false);

  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [lastUserQuestion, setLastUserQuestion] = useState('');
  const [messages, setMessages] = useState<ChatMessageItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `Halo, saya konsultan properti ${settings.brand_name}. Tanyakan spesifikasi unit yang sedang dibuka, lokasi terdekat, atau kisaran budget PIK 1 & PIK 2 yang Bapak/Ibu incar.`,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const sessionKeyRef = useRef<string>('');

  useEffect(() => {
    sessionKeyRef.current = getOrCreateSessionKey();
  }, []);

  useEffect(() => {
    setIgnorePageContext(false);
    setResolvedTitleFromApi(null);
    if (!pathname.startsWith('/properti/')) {
      setExplicitUnitContext(null);
    }
  }, [pathname]);

  const derivedPageContext = useMemo<ChatPageContext>(() => {
    const surveyMatch = pathname.match(/^\/properti\/([^/]+)\/survei\/?$/);
    if (surveyMatch?.[1]) {
      return {
        pageType: 'survey',
        slug: decodeURIComponent(surveyMatch[1]),
      };
    }

    const detailMatch = pathname.match(/^\/properti\/([^/]+)\/?$/);
    if (detailMatch?.[1]) {
      return {
        pageType: 'property_detail',
        slug: decodeURIComponent(detailMatch[1]),
      };
    }

    if (pathname.startsWith('/bandingkan')) {
      return {
        pageType: 'compare',
        propertyIds: compareIds.slice(0, 3),
      };
    }

    if (pathname === '/' || pathname.startsWith('/peta')) {
      const area = searchParams.get('area') || undefined;
      const category = searchParams.get('category') || undefined;
      const q = searchParams.get('q') || undefined;
      const minPriceRaw = searchParams.get('minPrice');
      const maxPriceRaw = searchParams.get('maxPrice');
      const minPrice =
        minPriceRaw && Number.isFinite(Number(minPriceRaw))
          ? Number(minPriceRaw)
          : undefined;
      const maxPrice =
        maxPriceRaw && Number.isFinite(Number(maxPriceRaw))
          ? Number(maxPriceRaw)
          : undefined;

      const hasFilters = Boolean(
        area || category || q || minPrice !== undefined || maxPrice !== undefined,
      );

      return {
        pageType: pathname.startsWith('/peta') ? 'map' : 'catalog',
        filters: hasFilters
          ? { area, category, q, minPrice, maxPrice }
          : undefined,
      };
    }

    if (pathname.startsWith('/favorit')) {
      return { pageType: 'favorites' };
    }

    return { pageType: 'other' };
  }, [compareIds, pathname, searchParams]);

  const effectivePageContext = useMemo<ChatPageContext | undefined>(() => {
    if (ignorePageContext) return undefined;
    return derivedPageContext;
  }, [derivedPageContext, ignorePageContext]);

  const contextPillLabel = useMemo<string | null>(() => {
    if (ignorePageContext) return null;

    if (
      derivedPageContext.pageType === 'property_detail' ||
      derivedPageContext.pageType === 'survey'
    ) {
      const title =
        explicitUnitContext?.propertyTitle ||
        resolvedTitleFromApi ||
        (derivedPageContext.slug
          ? slugToReadableTitle(derivedPageContext.slug)
          : 'Unit Properti Ini');
      return derivedPageContext.pageType === 'survey'
        ? `Jadwal Survei: ${title}`
        : title;
    }

    if (derivedPageContext.pageType === 'compare') {
      const count = derivedPageContext.propertyIds?.length ?? 0;
      return count > 0
        ? `Halaman Bandingkan (${count} Unit)`
        : 'Halaman Bandingkan';
    }

    if (
      (derivedPageContext.pageType === 'catalog' ||
        derivedPageContext.pageType === 'map') &&
      derivedPageContext.filters
    ) {
      const parts = [
        derivedPageContext.filters.category,
        derivedPageContext.filters.area,
        derivedPageContext.filters.q
          ? `"${derivedPageContext.filters.q}"`
          : null,
      ].filter(Boolean);
      if (parts.length > 0) {
        return `${derivedPageContext.pageType === 'map' ? 'Peta' : 'Katalog'}: ${parts.join(' • ')}`;
      }
    }

    return null;
  }, [
    derivedPageContext,
    explicitUnitContext?.propertyTitle,
    ignorePageContext,
    resolvedTitleFromApi,
  ]);

  useEffect(() => {
    const handleOpenEvent = (event: Event) => {
      event.preventDefault();
      const custom = event as CustomEvent<PropertyChatContext>;
      const detail = custom.detail;
      if (detail?.propertyId && detail?.propertyTitle) {
        setIgnorePageContext(false);
        setExplicitUnitContext(detail);
        setMessages((prev) => [
          ...prev,
          {
            id: `ctx-${Date.now()}`,
            role: 'assistant',
            content: `Saya sudah membaca data lengkap "${detail.propertyTitle}". Silakan tanyakan spesifikasi, jarak fasilitas sekitar, atau bandingkan dengan opsi lain.`,
          },
        ]);
      }
      setIsOpen(true);
    };

    window.addEventListener('oxnb:open-ai-chat', handleOpenEvent);
    return () => {
      window.removeEventListener('oxnb:open-ai-chat', handleOpenEvent);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [isOpen, messages, isSending]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const csEscalationWaUrl = useMemo(() => {
    const lines = [
      `Halo CS ${settings.brand_name}, saya memerlukan bantuan lanjutan dari Asisten AI:`,
    ];
    if (contextPillLabel) {
      lines.push(`• Konteks: ${contextPillLabel}`);
    }
    if (lastUserQuestion) {
      lines.push(`• Pertanyaan: ${lastUserQuestion}`);
    }
    lines.push('Mohon informasi detail lebih lanjut. Terima kasih.');
    return buildWhatsAppUrl(settings.cs_wa_number, lines.join('\n'));
  }, [
    contextPillLabel,
    lastUserQuestion,
    settings.brand_name,
    settings.cs_wa_number,
  ]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isSending) return;

      const userMsg: ChatMessageItem = {
        id: `usr-${Date.now()}`,
        role: 'user',
        content: text,
      };

      const historyPayload = messages
        .filter((m) => m.id !== 'welcome')
        .slice(-8)
        .map((m) => ({
          role: m.role,
          content: m.content.slice(0, 600),
        }));

      setMessages((prev) => [...prev, userMsg]);
      setLastUserQuestion(text);
      setInputValue('');
      setIsSending(true);

      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            sessionKey: sessionKeyRef.current || getOrCreateSessionKey(),
            propertyContextId: !ignorePageContext
              ? explicitUnitContext?.propertyId
              : undefined,
            pageContext: effectivePageContext,
            history: historyPayload,
          }),
        });

        const payload = await res.json();

        if (!res.ok || !payload?.data) {
          setMessages((prev) => [
            ...prev,
            {
              id: `err-${Date.now()}`,
              role: 'assistant',
              content:
                payload?.error ||
                'Maaf, Asisten AI sedang sibuk. Bapak/Ibu dapat langsung menghubungi CS kami melalui WhatsApp.',
              needsEscalation: true,
            },
          ]);
          return;
        }

        if (payload.data.resolvedContextTitle) {
          setResolvedTitleFromApi(payload.data.resolvedContextTitle as string);
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: 'assistant',
            content: payload.data.reply,
            recommendedProperties: payload.data.recommendedProperties,
            needsEscalation: payload.data.needsEscalation,
            escalationReason: payload.data.escalationReason,
          },
        ]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content:
              'Koneksi sedang terganggu. Silakan langsung hubungi CS kami melalui WhatsApp untuk respon cepat.',
            needsEscalation: true,
          },
        ]);
      } finally {
        setIsSending(false);
        inputRef.current?.focus();
      }
    },
    [
      effectivePageContext,
      explicitUnitContext?.propertyId,
      ignorePageContext,
      isSending,
      messages,
    ],
  );

  const handleFormSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void sendMessage(inputValue);
  };

  const starterChips = useMemo(() => {
    if (ignorePageContext) return GENERAL_STARTER_CHIPS;

    if (
      derivedPageContext.pageType === 'property_detail' ||
      derivedPageContext.pageType === 'survey'
    ) {
      return PROPERTY_DETAIL_CHIPS;
    }

    if (derivedPageContext.pageType === 'compare') {
      return COMPARE_PAGE_CHIPS;
    }

    if (
      (derivedPageContext.pageType === 'catalog' ||
        derivedPageContext.pageType === 'map') &&
      derivedPageContext.filters?.area
    ) {
      const area = derivedPageContext.filters.area;
      return [
        `Rekomendasi rumah terbaik di ${area}`,
        `Unit komersial siap usaha di ${area}`,
        `Fasilitas RS & sekolah terdekat di ${area}`,
      ];
    }

    return GENERAL_STARTER_CHIPS;
  }, [derivedPageContext, ignorePageContext]);

  return (
    <>
      {!isOpen ? (
        <div className={`fixed right-4 lg:right-5 z-50 ${bottomClass}`}>
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label="Buka Asisten AI Properti"
            aria-expanded={isOpen}
            className="min-h-[48px] px-4 rounded-pill bg-brand-primary hover:bg-brand-primary-hover active:bg-brand-primary-active text-ink-inverse border border-white/15 shadow-floating inline-flex items-center gap-2 text-[14px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
          >
            <AppIcon name="sparkles" size={20} />
            <span>Tanya AI</span>
          </button>
        </div>
      ) : null}

      {isOpen ? (
        <div className="fixed inset-0 z-[80] lg:inset-auto lg:bottom-6 lg:right-5 lg:w-[410px] flex flex-col justify-end pointer-events-none">
          <button
            type="button"
            aria-label="Tutup panel Asisten AI"
            onClick={() => setIsOpen(false)}
            className="lg:hidden fixed inset-0 bg-[#171512]/55 backdrop-blur-[2px] pointer-events-auto"
          />

          <section
            role="dialog"
            aria-modal="true"
            aria-label="Asisten Properti AI"
            className="relative z-10 pointer-events-auto w-full h-[84dvh] lg:h-[600px] max-h-[calc(100dvh-24px)] bg-surface rounded-t-[24px] lg:rounded-[24px] border border-line-subtle shadow-floating flex flex-col overflow-hidden"
          >
            <header className="px-4 py-3.5 bg-brand-primary text-ink-inverse flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <AppIcon name="sparkles" size={20} />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[16px] font-bold leading-tight truncate">
                    Asisten AI {settings.brand_name}
                  </h2>
                  <p className="text-[12px] text-white/80 truncate">
                    Konsultan properti berbasis data katalog PIK 1 &amp; 2
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="min-h-[44px] px-3.5 rounded-pill bg-white/14 hover:bg-white/22 text-white text-[14px] font-semibold inline-flex items-center gap-1 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <AppIcon name="close" size={16} />
                <span>Tutup</span>
              </button>
            </header>

            {contextPillLabel ? (
              <div className="px-4 py-2.5 bg-brand-secondary-soft border-b border-brand-secondary/30 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <AppIcon
                    name={
                      derivedPageContext.pageType === 'compare'
                        ? 'scale'
                        : derivedPageContext.pageType === 'map'
                          ? 'map'
                          : 'home'
                    }
                    size={16}
                    className="text-brand-secondary-text shrink-0"
                  />
                  <p className="text-[13px] font-semibold text-ink-primary truncate">
                    <span className="text-brand-secondary-text font-bold">
                      Membahas:{' '}
                    </span>
                    {contextPillLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIgnorePageContext(true)}
                  className="min-h-[36px] px-2.5 rounded-lg hover:bg-brand-secondary/15 text-[12px] font-bold text-brand-secondary-text shrink-0"
                >
                  Umum
                </button>
              </div>
            ) : null}

            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-4 space-y-4 bg-canvas"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-2.5 ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 text-[15px] leading-[1.6] whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-brand-primary text-ink-inverse rounded-br-sm'
                        : 'bg-surface border border-line-subtle text-ink-primary rounded-bl-sm shadow-card'
                    }`}
                  >
                    {msg.content}
                  </div>

                  {msg.recommendedProperties &&
                  msg.recommendedProperties.length > 0 ? (
                    <div className="w-full space-y-2">
                      {msg.recommendedProperties.map((unit) => (
                        <Link
                          key={unit.id}
                          href={`/properti/${unit.slug}`}
                          onClick={() => setIsOpen(false)}
                          className="block rounded-2xl bg-surface border border-line-subtle hover:border-brand-secondary p-2.5 shadow-card transition-colors duration-150"
                        >
                          <div className="flex items-center gap-3">
                            <div className="relative w-[78px] h-[64px] rounded-xl overflow-hidden bg-surface-subtle shrink-0">
                              {unit.image ? (
                                <Image
                                  src={unit.image}
                                  alt={unit.title}
                                  fill
                                  sizes="80px"
                                  className="object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-ink-muted">
                                  <AppIcon name="home" size={20} />
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-bold text-brand-secondary-text">
                                {unit.area} • {unit.category}
                              </p>
                              <p className="text-[15px] font-bold text-ink-primary leading-snug line-clamp-1">
                                {unit.title}
                              </p>
                              <p className="text-[14px] font-semibold text-brand-secondary-text tabular-nums">
                                {formatRupiahHuman(unit.price)}
                              </p>
                            </div>

                            <AppIcon
                              name="chevron-right"
                              size={18}
                              className="text-ink-muted shrink-0"
                            />
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : null}

                  {msg.needsEscalation ? (
                    <div className="w-full rounded-2xl bg-wa-soft border border-wa/35 p-3.5 space-y-2.5">
                      <p className="text-[13px] font-semibold text-[var(--status-available-text)] leading-snug">
                        {msg.escalationReason ||
                          'Ingin kepastian harga net, brosur, atau jadwal kunjungan langsung?'}
                      </p>
                      <a
                        href={csEscalationWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full min-h-[48px] px-4 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
                      >
                        <AppIcon name="whatsapp" size={18} />
                        <span>Tanya Langsung ke WA CS</span>
                      </a>
                    </div>
                  ) : null}
                </div>
              ))}

              {isSending ? (
                <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-surface border border-line-subtle text-[14px] font-semibold text-ink-muted">
                  <AppIcon
                    name="sparkles"
                    size={18}
                    className="animate-pulse text-brand-secondary-text"
                  />
                  <span>Mencari data properti...</span>
                </div>
              ) : null}

              <div className="pt-1 space-y-1.5">
                <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-ink-muted">
                  Pertanyaan Cepat
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {starterChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={isSending}
                      onClick={() => void sendMessage(chip)}
                      className="min-h-[42px] px-3.5 py-1.5 rounded-pill bg-surface border border-line-strong hover:border-brand-secondary hover:bg-brand-secondary-soft/40 text-[13px] font-semibold text-ink-primary text-left transition-colors duration-150"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-3 bg-surface border-t border-line-subtle space-y-2 pb-[calc(12px+env(safe-area-inset-bottom))] shrink-0">
              <form
                onSubmit={handleFormSubmit}
                className="flex items-center gap-2"
              >
                <label htmlFor="ai-chat-input" className="sr-only">
                  Ketik pertanyaan properti Anda
                </label>
                <input
                  ref={inputRef}
                  id="ai-chat-input"
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Tulis pertanyaan properti..."
                  className="flex-1 min-h-[48px] px-4 rounded-pill bg-canvas border-[1.5px] border-line-strong focus:border-brand-secondary focus:bg-surface focus:outline-none text-[16px] text-ink-primary placeholder:text-ink-muted"
                />
                <button
                  type="submit"
                  disabled={isSending || !inputValue.trim()}
                  aria-label="Kirim pesan ke Asisten AI"
                  className="min-h-[48px] px-4 rounded-pill bg-brand-primary hover:bg-brand-primary-hover disabled:bg-surface-subtle disabled:text-ink-muted disabled:cursor-not-allowed text-ink-inverse text-[14px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors duration-150"
                >
                  <AppIcon name="send" size={18} />
                  <span>Kirim</span>
                </button>
              </form>

              <a
                href={csEscalationWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] px-4 rounded-pill bg-wa-soft hover:bg-wa/15 text-[var(--status-available-text)] text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors duration-150"
              >
                <AppIcon name="whatsapp" size={16} />
                <span>Butuh bantuan cepat? Tanya Langsung ke WA CS</span>
              </a>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
