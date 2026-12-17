'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { AppIcon } from '@/components/AppIcon';
import { StatusBadge } from '@/components/StatusBadge';

export interface AdminChatLogRow {
  id: string;
  sessionKey: string;
  propertyId: string | null;
  userMessage: string;
  detectedArea: string | null;
  detectedCategory: string | null;
  escalatedToWa: boolean;
  recommendedCount: number;
  aiSource: string;
  createdAt: string;
  property: {
    id: string;
    title: string;
    slug: string;
    area: string;
  } | null;
}

export interface AdminChatLogSummary {
  totalMessages: number;
  noResultCount: number;
  escalatedCount: number;
  escalationRate: number;
  llmCount: number;
  fallbackCount: number;
}

export interface AdminChatLogsClientProps {
  initialLogs: AdminChatLogRow[];
  initialSummary: AdminChatLogSummary;
  initialTotal: number;
}

function formatWibTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

export function AdminChatLogsClient({
  initialLogs,
  initialSummary,
  initialTotal,
}: AdminChatLogsClientProps) {
  const [logs, setLogs] = useState<AdminChatLogRow[]>(initialLogs);
  const [summary, setSummary] = useState<AdminChatLogSummary>(initialSummary);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(
    Math.max(1, Math.ceil(initialTotal / 20)),
  );

  const [onlyNoResult, setOnlyNoResult] = useState(false);
  const [onlyEscalated, setOnlyEscalated] = useState(false);
  const [aiSource, setAiSource] = useState<'all' | 'llm' | 'fallback'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchLogs = useCallback(
    async (opts: {
      nextNoResult: boolean;
      nextEscalated: boolean;
      nextAiSource: 'all' | 'llm' | 'fallback';
      nextSearch: string;
      nextPage: number;
    }) => {
      setLoading(true);
      setErrorMsg(null);

      try {
        const params = new URLSearchParams({
          page: String(opts.nextPage),
          limit: '20',
        });
        if (opts.nextNoResult) params.set('onlyNoResult', 'true');
        if (opts.nextEscalated) params.set('onlyEscalated', 'true');
        if (opts.nextAiSource !== 'all') params.set('aiSource', opts.nextAiSource);
        if (opts.nextSearch.trim()) params.set('q', opts.nextSearch.trim());

        const res = await fetch(`/api/admin/chat-logs?${params.toString()}`, {
          cache: 'no-store',
        });
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload?.error || 'Gagal memuat log percakapan.');
        }

        setLogs(Array.isArray(payload.data) ? payload.data : []);
        if (payload.summary) setSummary(payload.summary);
        setTotal(payload.meta?.total ?? 0);
        setPage(payload.meta?.page ?? opts.nextPage);
        setTotalPages(payload.meta?.totalPages ?? 1);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Gangguan saat memuat log chat.',
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void fetchLogs({
      nextNoResult: onlyNoResult,
      nextEscalated: onlyEscalated,
      nextAiSource: aiSource,
      nextSearch: search,
      nextPage: 1,
    });
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-brand-secondary-text">
          Pemantauan Asisten AI • Khusus Admin
        </p>
        <h1 className="mt-1 text-[26px] sm:text-[32px] font-extrabold text-ink-primary leading-tight">
          Log Percakapan Chatbot AI
        </h1>
        <p className="mt-1 text-[16px] text-ink-secondary">
          Pantau pertanyaan nyata calon pembeli, deteksi kebutuhan unit yang belum tersedia di katalog, serta awasi rasio jawaban AI LLM vs fallback.
        </p>
      </header>

      <section
        aria-label="Ringkasan Log Chatbot"
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <article className="bg-surface rounded-[22px] border border-line-subtle shadow-card p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[14px] font-bold text-ink-secondary">
              Total Pesan Masuk
            </p>
            <span className="w-10 h-10 rounded-xl bg-brand-primary-soft text-brand-primary flex items-center justify-center">
              <AppIcon name="chat" size={20} />
            </span>
          </div>
          <p className="text-[34px] font-extrabold text-ink-primary tabular-nums leading-none">
            {summary.totalMessages.toLocaleString('id-ID')}
          </p>
          <p className="text-[13px] font-semibold text-ink-muted tabular-nums">
            LLM Aktif: <strong className="text-ink-primary">{summary.llmCount}</strong> • Fallback:{' '}
            <strong className="text-brand-secondary-text">{summary.fallbackCount}</strong>
          </p>
        </article>

        <article className="bg-surface rounded-[22px] border border-line-subtle shadow-card p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[14px] font-bold text-ink-secondary">
              Tanpa Rekomendasi Unit
            </p>
            <span className="w-10 h-10 rounded-xl bg-[var(--status-pending-bg)] text-[var(--status-pending-text)] flex items-center justify-center">
              <AppIcon name="alert-circle" size={20} />
            </span>
          </div>
          <p className="text-[34px] font-extrabold text-ink-primary tabular-nums leading-none">
            {summary.noResultCount.toLocaleString('id-ID')}
          </p>
          <p className="text-[13px] text-ink-muted">
            Pesan spesifik atau permintaan unit belum ada di katalog
          </p>
        </article>

        <article className="bg-surface rounded-[22px] border border-line-subtle shadow-card p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[14px] font-bold text-ink-secondary">
              Rasio Eskalasi WA CS
            </p>
            <span className="w-10 h-10 rounded-xl bg-wa-soft text-wa flex items-center justify-center">
              <AppIcon name="whatsapp" size={20} />
            </span>
          </div>
          <p className="text-[34px] font-extrabold text-ink-primary tabular-nums leading-none">
            {summary.escalationRate}%
          </p>
          <p className="text-[13px] font-semibold text-ink-muted tabular-nums">
            {summary.escalatedCount.toLocaleString('id-ID')} pesan diarahkan ke CS WhatsApp
          </p>
        </article>
      </section>

      <div className="bg-surface rounded-[22px] border border-line-subtle shadow-card p-4 space-y-3">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1 max-w-md">
            <AppIcon
              name="search"
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kata kunci pesan pengunjung..."
              className="w-full min-h-[48px] pl-10 pr-4 rounded-sm bg-canvas border border-line-strong text-[16px] text-ink-primary focus:bg-surface focus:border-brand-secondary focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold shrink-0"
          >
            {loading ? 'Mencari...' : 'Cari Pesan'}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={onlyNoResult}
            onClick={() => {
              const next = !onlyNoResult;
              setOnlyNoResult(next);
              void fetchLogs({
                nextNoResult: next,
                nextEscalated: onlyEscalated,
                nextAiSource: aiSource,
                nextSearch: search,
                nextPage: 1,
              });
            }}
            className={`min-h-[44px] px-4 rounded-pill border-[1.5px] text-[14px] font-semibold transition-colors duration-150 ${
              onlyNoResult
                ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                : 'bg-surface border-line-subtle text-ink-primary hover:border-brand-secondary'
            }`}
          >
            Tanpa Rekomendasi Unit
          </button>

          <button
            type="button"
            aria-pressed={onlyEscalated}
            onClick={() => {
              const next = !onlyEscalated;
              setOnlyEscalated(next);
              void fetchLogs({
                nextNoResult: onlyNoResult,
                nextEscalated: next,
                nextAiSource: aiSource,
                nextSearch: search,
                nextPage: 1,
              });
            }}
            className={`min-h-[44px] px-4 rounded-pill border-[1.5px] text-[14px] font-semibold transition-colors duration-150 ${
              onlyEscalated
                ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                : 'bg-surface border-line-subtle text-ink-primary hover:border-brand-secondary'
            }`}
          >
            Eskalasi WA CS
          </button>

          {(['all', 'llm', 'fallback'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={aiSource === mode}
              onClick={() => {
                setAiSource(mode);
                void fetchLogs({
                  nextNoResult: onlyNoResult,
                  nextEscalated: onlyEscalated,
                  nextAiSource: mode,
                  nextSearch: search,
                  nextPage: 1,
                });
              }}
              className={`min-h-[44px] px-4 rounded-pill border text-[14px] font-semibold transition-colors duration-150 ${
                aiSource === mode
                  ? 'bg-brand-secondary border-brand-secondary text-white'
                  : 'bg-surface border-line-subtle text-ink-secondary hover:border-brand-secondary'
              }`}
            >
              {mode === 'all'
                ? 'Semua Sumber AI'
                : mode === 'llm'
                  ? 'LLM (Gemini/API)'
                  : 'Fallback Deterministik'}
            </button>
          ))}
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[14px] font-semibold text-[var(--danger-primary)]"
        >
          {errorMsg}
        </div>
      ) : null}

      <section className="bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left border-collapse">
            <thead>
              <tr className="bg-surface-subtle border-b border-line-subtle text-[13px] font-extrabold uppercase tracking-[0.05em] text-ink-secondary">
                <th className="p-4">Waktu (WIB)</th>
                <th className="p-4">Pesan Pengunjung</th>
                <th className="p-4">Unit Konteks</th>
                <th className="p-4">Area &amp; Kategori</th>
                <th className="p-4">Status &amp; Sumber AI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle text-[14px]">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="p-10 text-center text-[15px] text-ink-muted"
                  >
                    Belum ada log percakapan yang cocok dengan filter ini.
                  </td>
                </tr>
              ) : (
                logs.map((row) => (
                  <tr key={row.id} className="hover:bg-canvas/60 align-top">
                    <td className="p-4 whitespace-nowrap text-[13px] font-semibold text-ink-muted tabular-nums">
                      {formatWibTime(row.createdAt)}
                      <span className="block text-[11px] font-mono opacity-70 mt-0.5">
                        {row.sessionKey.slice(0, 12)}
                      </span>
                    </td>

                    <td className="p-4 max-w-[340px]">
                      <p className="text-[15px] font-medium text-ink-primary leading-relaxed break-words">
                        &ldquo;{row.userMessage}&rdquo;
                      </p>
                    </td>

                    <td className="p-4 max-w-[220px]">
                      {row.property ? (
                        <Link
                          href={`/properti/${row.property.slug}`}
                          target="_blank"
                          className="font-bold text-brand-secondary-text hover:underline line-clamp-2"
                        >
                          {row.property.title}
                        </Link>
                      ) : (
                        <span className="text-ink-muted">Umum / Katalog</span>
                      )}
                    </td>

                    <td className="p-4 whitespace-nowrap">
                      <p className="font-bold text-ink-primary">
                        {row.detectedArea ?? '—'}
                      </p>
                      <p className="text-[12px] font-semibold text-brand-secondary-text">
                        {row.detectedCategory ?? 'Umum'}
                      </p>
                    </td>

                    <td className="p-4 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-[12px] font-bold ${
                            row.aiSource === 'llm'
                              ? 'bg-brand-primary-soft text-brand-primary'
                              : 'bg-brand-secondary-soft text-brand-secondary-text'
                          }`}
                        >
                          <AppIcon name="sparkles" size={14} />
                          <span>
                            {row.aiSource === 'llm' ? 'LLM' : 'Fallback'} •{' '}
                            {row.recommendedCount} unit
                          </span>
                        </span>

                        {row.escalatedToWa ? (
                          <StatusBadge
                            status="Perlu Perhatian"
                            customLabel="Eskalasi WA CS"
                          />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 ? (
          <div className="p-4 border-t border-line-subtle flex items-center justify-between gap-3">
            <p className="text-[13px] font-semibold text-ink-muted tabular-nums">
              Halaman {page} dari {totalPages} ({total} pesan)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() =>
                  void fetchLogs({
                    nextNoResult: onlyNoResult,
                    nextEscalated: onlyEscalated,
                    nextAiSource: aiSource,
                    nextSearch: search,
                    nextPage: page - 1,
                  })
                }
                className="min-h-[44px] px-4 rounded-pill border border-line-strong bg-surface disabled:opacity-45 text-[14px] font-semibold"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() =>
                  void fetchLogs({
                    nextNoResult: onlyNoResult,
                    nextEscalated: onlyEscalated,
                    nextAiSource: aiSource,
                    nextSearch: search,
                    nextPage: page + 1,
                  })
                }
                className="min-h-[44px] px-4 rounded-pill border border-line-strong bg-surface disabled:opacity-45 text-[14px] font-semibold"
              >
                Berikutnya
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
