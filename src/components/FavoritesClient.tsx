'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppIcon } from '@/components/AppIcon';
import { EmptyState } from '@/components/EmptyState';
import { PropertyCard } from '@/components/PropertyCard';
import { formatRupiahHuman } from '@/lib/format';
import {
  filtersToSearchParams,
  type CatalogProperty,
  type PropertyFilterParams,
} from '@/lib/properties';

const FAVORITES_STORAGE_KEY = 'oxnb_favorite_ids';
const SAVED_FILTERS_STORAGE_KEY = 'oxnb_saved_filters';

export interface SavedFilterRecord {
  id: string;
  name: string;
  criteria: Partial<PropertyFilterParams>;
  createdAt: string;
  source: 'db' | 'local';
}

export interface FavoritesClientProps {
  isLoggedIn: boolean;
  allProperties: CatalogProperty[];
  initialDbFavoriteIds: string[];
  initialDbSavedFilters: SavedFilterRecord[];
}

function summarizeCriteria(criteria: Partial<PropertyFilterParams>): string[] {
  const tags: string[] = [];
  if (criteria.area) tags.push(criteria.area);
  if (criteria.category) tags.push(criteria.category);
  if (criteria.minPrice && criteria.maxPrice) {
    tags.push(
      `${formatRupiahHuman(criteria.minPrice)} – ${formatRupiahHuman(criteria.maxPrice)}`,
    );
  } else if (criteria.maxPrice) {
    tags.push(`Maks ${formatRupiahHuman(criteria.maxPrice)}`);
  } else if (criteria.minPrice) {
    tags.push(`Min ${formatRupiahHuman(criteria.minPrice)}`);
  }
  if (criteria.minLand) tags.push(`LT >= ${criteria.minLand} m²`);
  if (criteria.minBuilding) tags.push(`LB >= ${criteria.minBuilding} m²`);
  if (criteria.bedrooms) tags.push(`${criteria.bedrooms}+ KT`);
  if (criteria.bathrooms) tags.push(`${criteria.bathrooms}+ KM`);
  if (criteria.condition) tags.push(criteria.condition);
  if (Array.isArray(criteria.facilities) && criteria.facilities.length > 0) {
    tags.push(`${criteria.facilities.length} fasilitas`);
  }
  return tags;
}

export function FavoritesClient({
  isLoggedIn,
  allProperties,
  initialDbFavoriteIds,
  initialDbSavedFilters,
}: FavoritesClientProps) {
  const [activeTab, setActiveTab] = useState<'units' | 'filters'>('units');
  const [favoriteIds, setFavoriteIds] = useState<string[]>(initialDbFavoriteIds);
  const [savedFilters, setSavedFilters] = useState<SavedFilterRecord[]>(
    initialDbSavedFilters,
  );
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const propertyMap = useMemo(
    () => new Map(allProperties.map((p) => [p.id, p])),
    [allProperties],
  );

  // Gabungkan data localStorage agar favorit/filter sebelum login tetap terbaca dan tersinkron ke DB jika login
  useEffect(() => {
    let localFavIds: string[] = [];
    let localFilters: SavedFilterRecord[] = [];

    try {
      const rawFav = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (rawFav) {
        const parsed = JSON.parse(rawFav);
        if (Array.isArray(parsed)) {
          localFavIds = parsed.filter(
            (id): id is string => typeof id === 'string' && propertyMap.has(id),
          );
        }
      }

      const rawFilters = window.localStorage.getItem(SAVED_FILTERS_STORAGE_KEY);
      if (rawFilters) {
        const parsed = JSON.parse(rawFilters);
        if (Array.isArray(parsed)) {
          localFilters = parsed
            .filter(
              (item): item is { id: string; name: string; criteria: Partial<PropertyFilterParams>; createdAt?: string } =>
                Boolean(item) &&
                typeof item.id === 'string' &&
                typeof item.name === 'string' &&
                typeof item.criteria === 'object',
            )
            .map((item) => ({
              id: item.id,
              name: item.name,
              criteria: item.criteria,
              createdAt: item.createdAt ?? new Date().toISOString(),
              source: 'local' as const,
            }));
        }
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }

    if (!isLoggedIn) {
      setFavoriteIds(localFavIds);
      setSavedFilters(localFilters);
      return;
    }

    // Jika sudah login, sinkronkan item lokal yang belum ada di DB secara otomatis
    const missingFavs = localFavIds.filter(
      (id) => !initialDbFavoriteIds.includes(id),
    );
    if (missingFavs.length > 0) {
      setFavoriteIds(Array.from(new Set([...initialDbFavoriteIds, ...missingFavs])));
      Promise.all(
        missingFavs.map((propertyId) =>
          fetch('/api/favorites', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ propertyId }),
          }),
        ),
      )
        .then(() => {
          try {
            window.localStorage.setItem(
              FAVORITES_STORAGE_KEY,
              JSON.stringify(
                Array.from(new Set([...initialDbFavoriteIds, ...missingFavs])),
              ),
            );
          } catch {
            // Abaikan
          }
        })
        .catch(() => {
          // Abaikan kegagalan sinkron latar
        });
    } else {
      try {
        window.localStorage.setItem(
          FAVORITES_STORAGE_KEY,
          JSON.stringify(initialDbFavoriteIds),
        );
      } catch {
        // Abaikan
      }
    }

    if (localFilters.length > 0) {
      const existingNames = new Set(initialDbSavedFilters.map((f) => f.name));
      const uniqueLocal = localFilters.filter((f) => !existingNames.has(f.name));
      if (uniqueLocal.length > 0) {
        Promise.all(
          uniqueLocal.map((flt) =>
            fetch('/api/saved-filters', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: flt.name, criteria: flt.criteria }),
            }).then((r) => (r.ok ? r.json() : null)),
          ),
        )
          .then((results) => {
            const newlyCreated: SavedFilterRecord[] = results
              .filter((r) => r?.data?.id)
              .map((r) => ({
                id: r.data.id,
                name: r.data.name,
                criteria: r.data.criteria as Partial<PropertyFilterParams>,
                createdAt: r.data.createdAt,
                source: 'db' as const,
              }));
            if (newlyCreated.length > 0) {
              setSavedFilters((prev) => [...newlyCreated, ...prev]);
              try {
                window.localStorage.removeItem(SAVED_FILTERS_STORAGE_KEY);
              } catch {
                // Abaikan
              }
            }
          })
          .catch(() => {
            setSavedFilters([...initialDbSavedFilters, ...uniqueLocal]);
          });
      }
    }
  }, [initialDbFavoriteIds, initialDbSavedFilters, isLoggedIn, propertyMap]);

  const favoriteProperties = useMemo(
    () =>
      favoriteIds
        .map((id) => propertyMap.get(id))
        .filter((item): item is CatalogProperty => Boolean(item)),
    [favoriteIds, propertyMap],
  );

  const handleRemoveFavorite = useCallback(
    async (propertyId: string) => {
      const next = favoriteIds.filter((id) => id !== propertyId);
      setFavoriteIds(next);
      try {
        window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Abaikan
      }

      if (isLoggedIn) {
        await fetch(
          `/api/favorites?propertyId=${encodeURIComponent(propertyId)}`,
          { method: 'DELETE' },
        ).catch(() => null);
      }
      setSyncMessage('Unit berhasil dihapus dari daftar favorit.');
    },
    [favoriteIds, isLoggedIn],
  );

  const handleDeleteFilter = useCallback(
    async (filter: SavedFilterRecord) => {
      const next = savedFilters.filter((item) => item.id !== filter.id);
      setSavedFilters(next);

      if (filter.source === 'db' && isLoggedIn) {
        await fetch(`/api/saved-filters?id=${encodeURIComponent(filter.id)}`, {
          method: 'DELETE',
        }).catch(() => null);
      } else {
        try {
          const localOnly = next.filter((f) => f.source === 'local');
          window.localStorage.setItem(
            SAVED_FILTERS_STORAGE_KEY,
            JSON.stringify(localOnly),
          );
        } catch {
          // Abaikan
        }
      }

      setSyncMessage(`Filter "${filter.name}" telah dihapus.`);
    },
    [isLoggedIn, savedFilters],
  );

  return (
    <div className="max-w-[1380px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-5 lg:pt-8 space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text">
            <AppIcon name="heart" size={18} />
            <span>Koleksi Pilihan Anda</span>
          </span>
          <h1 className="mt-1 text-[26px] sm:text-[34px] font-extrabold text-ink-primary leading-tight">
            Favorit &amp; Filter Tersimpan
          </h1>
          <p className="mt-1.5 text-[16px] text-ink-secondary">
            Akses cepat unit properti yang Anda simpan serta kombinasi filter pencarian pilihan Anda.
          </p>
        </div>

        {!isLoggedIn ? (
          <Link
            href="/masuk?next=/favorit"
            className="min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150"
          >
            <AppIcon name="user" size={18} />
            <span>Masuk untuk Sinkron Akun</span>
          </Link>
        ) : null}
      </header>

      {/* Banner informasi untuk Guest */}
      {!isLoggedIn ? (
        <div className="rounded-2xl bg-brand-secondary-soft border border-brand-secondary/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-[15px] text-ink-secondary">
            <AppIcon
              name="shield-check"
              size={20}
              className="text-brand-secondary-text mt-0.5"
            />
            <span>
              Saat ini daftar disimpan di perangkat ini. Masuk ke akun agar unit favorit &amp; filter Anda aman tersimpan lintas perangkat.
            </span>
          </div>
          <Link
            href="/daftar?next=/favorit"
            className="min-h-[44px] px-4 rounded-pill border border-brand-secondary bg-surface text-brand-secondary-text text-[14px] font-bold inline-flex items-center justify-center shrink-0"
          >
            Daftar Gratis
          </Link>
        </div>
      ) : null}

      {/* 2 Tab Besar (Unit Favorit + Filter Pencarian Tersimpan) */}
      <div
        role="tablist"
        aria-label="Kategori Simpanan"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'units'}
          onClick={() => setActiveTab('units')}
          className={`min-h-[56px] px-5 rounded-2xl border-[1.5px] text-[16px] font-bold flex items-center justify-between gap-3 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
            activeTab === 'units'
              ? 'bg-brand-primary border-brand-primary text-ink-inverse shadow-card'
              : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
          }`}
        >
          <span className="inline-flex items-center gap-2.5">
            <AppIcon name="heart" size={20} />
            <span>Unit Favorit</span>
          </span>
          <span
            className={`min-w-[28px] h-[28px] px-2 rounded-full text-[13px] font-extrabold tabular-nums inline-flex items-center justify-center ${
              activeTab === 'units'
                ? 'bg-white/20 text-white'
                : 'bg-surface-subtle text-ink-primary'
            }`}
          >
            {favoriteProperties.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'filters'}
          onClick={() => setActiveTab('filters')}
          className={`min-h-[56px] px-5 rounded-2xl border-[1.5px] text-[16px] font-bold flex items-center justify-between gap-3 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
            activeTab === 'filters'
              ? 'bg-brand-primary border-brand-primary text-ink-inverse shadow-card'
              : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
          }`}
        >
          <span className="inline-flex items-center gap-2.5">
            <AppIcon name="bookmark" size={20} />
            <span>Filter Pencarian Tersimpan</span>
          </span>
          <span
            className={`min-w-[28px] h-[28px] px-2 rounded-full text-[13px] font-extrabold tabular-nums inline-flex items-center justify-center ${
              activeTab === 'filters'
                ? 'bg-white/20 text-white'
                : 'bg-surface-subtle text-ink-primary'
            }`}
          >
            {savedFilters.length}
          </span>
        </button>
      </div>

      {syncMessage ? (
        <div
          role="status"
          className="rounded-xl bg-surface border border-line-subtle px-4 py-3 flex items-center justify-between gap-3 text-[14px] font-semibold text-ink-primary shadow-card"
        >
          <span>{syncMessage}</span>
          <button
            type="button"
            onClick={() => setSyncMessage(null)}
            aria-label="Tutup pesan"
            className="min-w-[40px] min-h-[40px] rounded-full hover:bg-surface-subtle flex items-center justify-center"
          >
            <AppIcon name="close" size={16} />
          </button>
        </div>
      ) : null}

      {/* TAB 1: UNIT FAVORIT */}
      {activeTab === 'units' ? (
        <section role="tabpanel" aria-label="Daftar Unit Favorit">
          {favoriteProperties.length === 0 ? (
            <div className="py-8">
              <EmptyState
                icon="heart"
                title="Belum Ada Unit Favorit"
                description="Ketuk ikon hati pada kartu properti di katalog untuk menyimpannya agar mudah dibandingkan kembali nanti."
                actionLabel="Jelajahi Katalog Properti"
                onAction={() => {
                  window.location.href = '/';
                }}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {favoriteProperties.map((property) => (
                <div key={property.id} className="flex flex-col gap-2">
                  <PropertyCard
                    property={property}
                    isFavorited
                    onToggleFavorite={(id) => void handleRemoveFavorite(id)}
                  />
                  <button
                    type="button"
                    onClick={() => void handleRemoveFavorite(property.id)}
                    className="min-h-[44px] px-4 rounded-pill border border-line-subtle bg-surface hover:border-[var(--danger-primary)] hover:text-[var(--danger-primary)] text-ink-muted text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150"
                  >
                    <AppIcon name="trash" size={16} />
                    <span>Hapus dari Favorit</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        /* TAB 2: FILTER PENCARIAN TERSIMPAN */
        <section role="tabpanel" aria-label="Daftar Filter Tersimpan">
          {savedFilters.length === 0 ? (
            <div className="py-8">
              <EmptyState
                icon="bookmark"
                title="Belum Ada Filter Tersimpan"
                description="Gunakan Filter Lengkap di Katalog atau Smart Property Finder lalu klik Simpan Filter agar tidak perlu mengatur ulang kriteria."
                actionLabel="Buka Smart Property Finder"
                onAction={() => {
                  window.location.href = '/pencarian-pintar';
                }}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedFilters.map((filter) => {
                const tags = summarizeCriteria(filter.criteria);
                const qs = filtersToSearchParams(filter.criteria).toString();
                const applyHref = qs ? `/?${qs}` : '/';

                return (
                  <article
                    key={filter.id}
                    className="bg-surface rounded-[22px] border border-line-subtle shadow-card p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-10 h-10 rounded-xl bg-brand-secondary-soft text-brand-secondary-text flex items-center justify-center shrink-0">
                            <AppIcon name="bookmark" size={20} />
                          </span>
                          <h2 className="text-[19px] font-bold text-ink-primary leading-snug break-words">
                            {filter.name}
                          </h2>
                        </div>
                      </div>

                      {tags.length > 0 ? (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2.5 py-1 rounded-sm bg-surface-subtle text-ink-secondary text-[13px] font-semibold"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-2 text-[14px] text-ink-muted">
                          Menampilkan seluruh properti PIK 1 &amp; PIK 2.
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 pt-2 border-t border-line-subtle">
                      <Link
                        href={applyHref}
                        className="flex-1 min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
                      >
                        <AppIcon name="search" size={18} />
                        <span>Terapkan Filter</span>
                      </Link>

                      <button
                        type="button"
                        onClick={() => void handleDeleteFilter(filter)}
                        className="min-h-[48px] px-4 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-[var(--danger-primary)] hover:text-[var(--danger-primary)] text-ink-primary text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors duration-150"
                      >
                        <AppIcon name="trash" size={18} />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
