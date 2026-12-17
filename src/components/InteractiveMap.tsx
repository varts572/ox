'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import './interactive-map.css';

import {
  Map as MapLibreMap,
  Marker,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
} from 'maplibre-gl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { formatRupiahHuman, formatRupiahShort } from '@/lib/format';
import {
  createPrivacyCircleGeoJSON,
  FALLBACK_LIGHT_RASTER_STYLE,
  hasConfiguredVectorStyle,
  MAP_CONFIG,
  type MapHotspotItem,
} from '@/lib/map-config';

export interface MapPropertyItem {
  id: string;
  title: string;
  slug: string;
  area: string;
  clusterName: string;
  category: string;
  status: string;
  price: number;
  images: string[];
  latitude: number;
  longitude: number;
}

export interface InteractiveMapProps {
  properties: MapPropertyItem[];
  hotspots: MapHotspotItem[];
  selectedPropertyId?: string | null;
  hoveredPropertyId?: string | null;
  onSelectProperty?: (propertyId: string | null) => void;
  onHoverProperty?: (propertyId: string | null) => void;
  mode?: 'explorer' | 'detail';
  showHotspotFilters?: boolean;
  initialCenter?: [number, number];
  initialZoom?: number;
  attributionBottomClass?: string;
  controlsBottomClass?: string;
  className?: string;
}

type HotspotFilterValue =
  | 'all'
  | 'Mal & Kuliner'
  | 'Sekolah'
  | 'Rumah Sakit'
  | 'Akses Tol';

const HOTSPOT_FILTER_PILLS: Array<{
  value: HotspotFilterValue;
  label: string;
  icon: AppIconName;
}> = [
  { value: 'all', label: 'Semua Hotspot', icon: 'compass' },
  { value: 'Mal & Kuliner', label: 'Mal & Kuliner', icon: 'mall' },
  { value: 'Sekolah', label: 'Sekolah', icon: 'school' },
  { value: 'Rumah Sakit', label: 'Rumah Sakit', icon: 'hospital' },
  { value: 'Akses Tol', label: 'Akses Tol', icon: 'highway' },
];

const PRIVACY_SOURCE_ID = 'oxnb-privacy-circle-source';
const PRIVACY_FILL_LAYER_ID = 'oxnb-privacy-circle-fill';
const PRIVACY_LINE_LAYER_ID = 'oxnb-privacy-circle-line';

const EMPTY_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: [],
};

let workerConfigured = false;
function configureMapLibreWorker() {
  if (workerConfigured || typeof window === 'undefined') return;
  // MapLibre GL v6 (ESM) membutuhkan worker .mjs beserta chunk shared .mjs di folder statis yang sama
  setWorkerUrl('/maplibre/maplibre-gl-worker.mjs');
  workerConfigured = true;
}

function isSafeImageUrl(url: string | undefined): url is string {
  if (!url) return false;
  return url.startsWith('https://') || url.startsWith('/');
}

function getHotspotSvgMarkup(category: string): string {
  const fill = 'rgba(166, 124, 82, 0.22)';
  switch (category) {
    case 'Mal & Kuliner':
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 8.5h13l1 11.5h-15l1-11.5Z" fill="${fill}" stroke="none"/><path d="M5.5 8.5h13l1 11.5h-15l1-11.5Z"/><path d="M9 8.5V6.5a3 3 0 0 1 6 0v2"/></svg>`;
    case 'Sekolah':
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12,4.5 21,9 12,13.5 3,9" fill="${fill}" stroke="none"/><polygon points="12,4.5 21,9 12,13.5 3,9"/><path d="M6.5 11v5.2c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8V11"/></svg>`;
    case 'Rumah Sakit':
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="4.5" width="15" height="15" rx="2.5" fill="${fill}" stroke="none"/><rect x="4.5" y="4.5" width="15" height="15" rx="2.5"/><path d="M12 8.5v7M8.5 12h7"/></svg>`;
    case 'Akses Tol':
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="7.5,4.5 16.5,4.5 19.5,19.5 4.5,19.5" fill="${fill}" stroke="none"/><path d="M7.5 4.5 4.5 19.5M16.5 4.5l3 15M12 6.5v3m0 3.5v3"/></svg>`;
    default:
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="${fill}" stroke="none"/><circle cx="12" cy="12" r="8"/></svg>`;
  }
}

// Bangun DOM popup dengan textContent agar 100% bebas XSS
function buildPropertyPopupElement(property: MapPropertyItem): HTMLDivElement {
  const root = document.createElement('div');
  root.style.width = '276px';
  root.style.backgroundColor = 'var(--bg-surface)';

  const mediaWrap = document.createElement('div');
  mediaWrap.style.position = 'relative';
  mediaWrap.style.width = '100%';
  mediaWrap.style.aspectRatio = '16 / 9';
  mediaWrap.style.backgroundColor = 'var(--bg-surface-subtle)';
  mediaWrap.style.overflow = 'hidden';

  const coverUrl = property.images[0];
  if (isSafeImageUrl(coverUrl)) {
    const img = document.createElement('img');
    img.src = coverUrl;
    img.alt = property.title;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    img.style.display = 'block';
    mediaWrap.appendChild(img);
  }

  const areaPill = document.createElement('span');
  areaPill.textContent = property.area;
  areaPill.style.position = 'absolute';
  areaPill.style.top = '10px';
  areaPill.style.left = '10px';
  areaPill.style.padding = '4px 10px';
  areaPill.style.borderRadius = '8px';
  areaPill.style.backgroundColor = 'rgba(31, 28, 24, 0.86)';
  areaPill.style.color = '#FFFFFF';
  areaPill.style.fontSize = '12px';
  areaPill.style.fontWeight = '700';
  mediaWrap.appendChild(areaPill);

  root.appendChild(mediaWrap);

  const body = document.createElement('div');
  body.style.padding = '14px';

  const metaRow = document.createElement('div');
  metaRow.style.display = 'flex';
  metaRow.style.alignItems = 'center';
  metaRow.style.gap = '6px';
  metaRow.style.marginBottom = '6px';

  const catBadge = document.createElement('span');
  catBadge.textContent = property.category;
  catBadge.style.padding = '3px 8px';
  catBadge.style.borderRadius = '8px';
  catBadge.style.backgroundColor = 'var(--brand-secondary-soft)';
  catBadge.style.color = 'var(--brand-secondary-text)';
  catBadge.style.fontSize = '12px';
  catBadge.style.fontWeight = '700';
  metaRow.appendChild(catBadge);

  const clusterSpan = document.createElement('span');
  clusterSpan.textContent = property.clusterName;
  clusterSpan.style.fontSize = '12px';
  clusterSpan.style.fontWeight = '500';
  clusterSpan.style.color = 'var(--text-muted)';
  clusterSpan.style.overflow = 'hidden';
  clusterSpan.style.textOverflow = 'ellipsis';
  clusterSpan.style.whiteSpace = 'nowrap';
  metaRow.appendChild(clusterSpan);

  body.appendChild(metaRow);

  // Judul (20px bold) wajib lebih besar daripada Harga (17px semibold)
  const titleEl = document.createElement('h3');
  titleEl.textContent = property.title;
  titleEl.style.margin = '0';
  titleEl.style.fontSize = '20px';
  titleEl.style.fontWeight = '700';
  titleEl.style.lineHeight = '1.28';
  titleEl.style.color = 'var(--text-primary)';
  titleEl.style.display = '-webkit-box';
  titleEl.style.webkitLineClamp = '2';
  titleEl.style.webkitBoxOrient = 'vertical';
  titleEl.style.overflow = 'hidden';
  body.appendChild(titleEl);

  const priceEl = document.createElement('p');
  priceEl.textContent = formatRupiahHuman(property.price);
  priceEl.style.margin = '6px 0 0 0';
  priceEl.style.fontSize = '17px';
  priceEl.style.fontWeight = '600';
  priceEl.style.fontVariantNumeric = 'tabular-nums';
  priceEl.style.color = 'var(--brand-secondary-text)';
  body.appendChild(priceEl);

  const cta = document.createElement('a');
  cta.href = `/properti/${encodeURIComponent(property.slug)}`;
  cta.textContent = 'Lihat Detail Unit →';
  cta.style.marginTop = '12px';
  cta.style.width = '100%';
  cta.style.minHeight = '48px';
  cta.style.padding = '0 16px';
  cta.style.borderRadius = '9999px';
  cta.style.backgroundColor = 'var(--brand-primary)';
  cta.style.color = '#FFFFFF';
  cta.style.fontSize = '15px';
  cta.style.fontWeight = '600';
  cta.style.textDecoration = 'none';
  cta.style.display = 'inline-flex';
  cta.style.alignItems = 'center';
  cta.style.justifyContent = 'center';
  cta.style.boxSizing = 'border-box';
  body.appendChild(cta);

  root.appendChild(body);
  return root;
}

export function InteractiveMap({
  properties,
  hotspots,
  selectedPropertyId = null,
  hoveredPropertyId = null,
  onSelectProperty,
  onHoverProperty,
  mode = 'explorer',
  showHotspotFilters = true,
  initialCenter,
  initialZoom,
  attributionBottomClass = 'bottom-3',
  controlsBottomClass = 'top-[68px]',
  className = '',
}: InteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const propertyMarkersRef = useRef<
    Map<string, { marker: Marker; button: HTMLButtonElement }>
  >(new Map());
  const hotspotMarkersRef = useRef<Marker[]>([]);
  const activePopupRef = useRef<Popup | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [usingFallback, setUsingFallback] = useState(!hasConfiguredVectorStyle());
  const [mapError, setMapError] = useState<string | null>(null);
  const [hotspotFilter, setHotspotFilter] = useState<HotspotFilterValue>('all');

  const effectiveCenter = useMemo<[number, number]>(() => {
    if (initialCenter) return initialCenter;
    if (mode === 'detail' && properties[0]) {
      return [properties[0].longitude, properties[0].latitude];
    }
    return MAP_CONFIG.defaultCenter;
  }, [initialCenter, mode, properties]);

  const effectiveZoom = useMemo(() => {
    if (initialZoom !== undefined) return initialZoom;
    return mode === 'detail' ? 14.4 : MAP_CONFIG.defaultZoom;
  }, [initialZoom, mode]);

  const activeProperty = useMemo(() => {
    if (selectedPropertyId) {
      return properties.find((p) => p.id === selectedPropertyId) ?? null;
    }
    if (mode === 'detail') {
      return properties[0] ?? null;
    }
    return null;
  }, [mode, properties, selectedPropertyId]);

  const visibleHotspots = useMemo(() => {
    if (hotspotFilter === 'all') return hotspots;
    return hotspots.filter((hs) => hs.category === hotspotFilter);
  }, [hotspotFilter, hotspots]);

  const ensurePrivacyLayers = useCallback((map: MapLibreMap) => {
    if (!map.isStyleLoaded()) return;

    if (!map.getSource(PRIVACY_SOURCE_ID)) {
      map.addSource(PRIVACY_SOURCE_ID, {
        type: 'geojson',
        data: EMPTY_GEOJSON,
      });
    }

    if (!map.getLayer(PRIVACY_FILL_LAYER_ID)) {
      map.addLayer({
        id: PRIVACY_FILL_LAYER_ID,
        type: 'fill',
        source: PRIVACY_SOURCE_ID,
        paint: {
          'fill-color': '#1F1C18',
          'fill-opacity': 0.12,
        },
      });
    }

    if (!map.getLayer(PRIVACY_LINE_LAYER_ID)) {
      map.addLayer({
        id: PRIVACY_LINE_LAYER_ID,
        type: 'line',
        source: PRIVACY_SOURCE_ID,
        paint: {
          'line-color': '#1F1C18',
          'line-width': 2,
          'line-opacity': 0.72,
        },
      });
    }
  }, []);

  // 1. Inisialisasi MapLibre GL JS v6 dengan ESM Worker statis di public/maplibre/
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    configureMapLibreWorker();

    const vectorConfigured = hasConfiguredVectorStyle();
    let fallbackApplied = !vectorConfigured;
    setUsingFallback(fallbackApplied);

    const map = new MapLibreMap({
      container: containerRef.current,
      style: vectorConfigured ? MAP_CONFIG.styleUrl : FALLBACK_LIGHT_RASTER_STYLE,
      center: effectiveCenter,
      zoom: effectiveZoom,
      minZoom: MAP_CONFIG.minZoom,
      maxZoom: MAP_CONFIG.maxZoom,
      attributionControl: false,
    });

    map.on('load', () => {
      ensurePrivacyLayers(map);
      setMapReady(true);
      setMapError(null);
    });

    map.on('style.load', () => {
      ensurePrivacyLayers(map);
    });

    map.on('error', (event) => {
      const errObj = event.error as { status?: number; message?: string } | undefined;
      const status = errObj?.status;
      const message = errObj?.message ?? '';

      const isStyleOrAuthFailure =
        status === 401 ||
        status === 403 ||
        status === 404 ||
        message.toLowerCase().includes('style') ||
        message.toLowerCase().includes('failed to fetch');

      if (!fallbackApplied && isStyleOrAuthFailure) {
        fallbackApplied = true;
        setUsingFallback(true);
        map.setStyle(FALLBACK_LIGHT_RASTER_STYLE, { diff: false });
        return;
      }

      if (message.toLowerCase().includes('worker')) {
        setMapError(
          'Worker peta belum tersalin ke public/maplibre/maplibre-gl-worker.mjs. Jalankan perintah salin worker di terminal.',
        );
      }
    });

    mapRef.current = map;

    return () => {
      activePopupRef.current?.remove();
      activePopupRef.current = null;
      for (const entry of propertyMarkersRef.current.values()) {
        entry.marker.remove();
      }
      propertyMarkersRef.current.clear();
      for (const marker of hotspotMarkersRef.current) {
        marker.remove();
      }
      hotspotMarkersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [effectiveCenter, effectiveZoom, ensurePrivacyLayers]);

  // 2. Render Custom Price Pins (HTML Marker)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    for (const entry of propertyMarkersRef.current.values()) {
      entry.marker.remove();
    }
    propertyMarkersRef.current.clear();

    for (const prop of properties) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'oxnb-price-pin';
      button.textContent = formatRupiahShort(prop.price);
      button.setAttribute(
        'aria-label',
        `${prop.title} — ${formatRupiahHuman(prop.price)} di ${prop.area}`,
      );

      button.addEventListener('mouseenter', () => {
        onHoverProperty?.(prop.id);
      });
      button.addEventListener('mouseleave', () => {
        onHoverProperty?.(null);
      });
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        onSelectProperty?.(prop.id);
      });

      const marker = new Marker({
        element: button,
        anchor: 'center',
      })
        .setLngLat([prop.longitude, prop.latitude])
        .addTo(map);

      propertyMarkersRef.current.set(prop.id, { marker, button });
    }
  }, [mapReady, onHoverProperty, onSelectProperty, properties]);

  // 3. Sinkronisasi state active / hover pin, Popup Kartu Unit, dan Layer Privasi ±200m
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    for (const [id, entry] of propertyMarkersRef.current.entries()) {
      const isSelected = activeProperty?.id === id;
      const isHovered = hoveredPropertyId === id;

      entry.button.classList.toggle('is-active', isSelected);
      entry.button.classList.toggle('is-hovered', isHovered && !isSelected);
      entry.marker.getElement().style.zIndex = isSelected
        ? '30'
        : isHovered
          ? '20'
          : '10';
    }

    ensurePrivacyLayers(map);
    const privacySource = map.getSource(PRIVACY_SOURCE_ID) as
      | GeoJSONSource
      | undefined;

    if (activeProperty) {
      const circleData = createPrivacyCircleGeoJSON(
        activeProperty.longitude,
        activeProperty.latitude,
        MAP_CONFIG.privacyRadiusMeters,
      );
      privacySource?.setData(circleData);

      map.flyTo({
        center: [activeProperty.longitude, activeProperty.latitude],
        zoom: Math.max(map.getZoom(), mode === 'detail' ? 14.4 : 13.8),
        duration: 550,
        essential: true,
      });

      if (mode === 'explorer') {
        activePopupRef.current?.remove();
        const popupEl = buildPropertyPopupElement(activeProperty);
        const popup = new Popup({
          offset: 24,
          closeButton: true,
          closeOnClick: false,
          className: 'oxnb-map-popup',
        })
          .setLngLat([activeProperty.longitude, activeProperty.latitude])
          .setDOMContent(popupEl)
          .addTo(map);

        popup.on('close', () => {
          onSelectProperty?.(null);
        });

        activePopupRef.current = popup;
      }
    } else {
      privacySource?.setData(EMPTY_GEOJSON);
      activePopupRef.current?.remove();
      activePopupRef.current = null;
    }
  }, [
    activeProperty,
    ensurePrivacyLayers,
    hoveredPropertyId,
    mapReady,
    mode,
    onSelectProperty,
  ]);

  // 4. Render Marker Hotspot Database (Kotak Putih Berikon Warm Teak)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    for (const marker of hotspotMarkersRef.current) {
      marker.remove();
    }
    hotspotMarkersRef.current = [];

    for (const hs of visibleHotspots) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'oxnb-hotspot-marker';
      button.setAttribute(
        'aria-label',
        `${hs.name} (${hs.category}, ${hs.area})`,
      );
      button.innerHTML = getHotspotSvgMarkup(hs.category);

      const tooltip = document.createElement('span');
      tooltip.className = 'oxnb-hotspot-tooltip';
      tooltip.textContent = `${hs.name} • ${hs.category}`;
      button.appendChild(tooltip);

      button.addEventListener('click', (event) => {
        event.stopPropagation();
        map.flyTo({
          center: [hs.longitude, hs.latitude],
          zoom: Math.max(map.getZoom(), 14),
          duration: 450,
        });
      });

      const marker = new Marker({
        element: button,
        anchor: 'center',
      })
        .setLngLat([hs.longitude, hs.latitude])
        .addTo(map);

      hotspotMarkersRef.current.push(marker);
    }
  }, [mapReady, visibleHotspots]);

  const handleZoomIn = () => {
    mapRef.current?.zoomIn({ duration: 250 });
  };

  const handleZoomOut = () => {
    mapRef.current?.zoomOut({ duration: 250 });
  };

  const handleResetView = () => {
    mapRef.current?.flyTo({
      center: effectiveCenter,
      zoom: effectiveZoom,
      duration: 500,
    });
  };

  return (
    <div
      className={`relative w-full h-full bg-surface-subtle overflow-hidden ${className}`}
    >
      {/* Kanvas MapLibre GL JS */}
      <div
        ref={containerRef}
        aria-label="Peta Interaktif Properti PIK 1 dan PIK 2"
        className="w-full h-full"
      />

      {/* Bar Filter Hotspot Database (Atas Peta) */}
      {showHotspotFilters ? (
        <div className="absolute top-3 left-3 right-3 z-20 pointer-events-none">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pointer-events-auto">
            {HOTSPOT_FILTER_PILLS.map((pill) => {
              const active = hotspotFilter === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setHotspotFilter(pill.value)}
                  className={`min-h-[44px] px-3.5 rounded-pill border text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 shadow-card transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary ${
                    active
                      ? 'bg-brand-secondary border-brand-secondary text-white'
                      : 'bg-surface/95 backdrop-blur-sm border-line-subtle text-ink-primary hover:border-brand-secondary'
                  }`}
                >
                  <AppIcon name={pill.icon} size={18} />
                  <span>{pill.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Catatan Privasi Radius ±200m (muncul saat unit aktif) */}
      {activeProperty ? (
        <div
          role="note"
          className={`absolute ${
            showHotspotFilters ? 'top-[64px]' : 'top-3'
          } left-3 z-20 max-w-[330px] sm:max-w-[380px] rounded-xl bg-surface/95 backdrop-blur-sm border border-line-subtle shadow-card px-3 py-2 flex items-start gap-2`}
        >
          <AppIcon
            name="shield-check"
            size={18}
            className="text-brand-secondary-text mt-0.5"
          />
          <p className="text-[12px] font-medium text-ink-secondary leading-snug">
            Estimasi radius area ±{MAP_CONFIG.privacyRadiusMeters}m untuk melindungi privasi alamat pemilik sebelum survei resmi.
          </p>
        </div>
      ) : null}

      {/* Peringatan jika worker/peta bermasalah */}
      {mapError ? (
        <div
          role="status"
          className="absolute top-[120px] left-3 z-20 max-w-sm rounded-xl bg-surface border border-brand-secondary px-3 py-2 text-[12px] font-medium text-ink-secondary shadow-card"
        >
          {mapError}
        </div>
      ) : null}

      {/* Kontrol Peta Ramah Senior (48x48px: Zoom In, Zoom Out, Reset PIK) */}
      <div
        aria-label="Kontrol Navigasi Peta"
        className={`absolute right-3 z-20 flex flex-col gap-2 ${controlsBottomClass}`}
      >
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label="Perbesar peta"
          title="Perbesar peta"
          className="w-12 h-12 rounded-xl bg-surface hover:bg-surface-subtle text-ink-primary border-[1.5px] border-line-strong shadow-card flex items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
        >
          <AppIcon name="plus" size={20} />
        </button>

        <button
          type="button"
          onClick={handleZoomOut}
          aria-label="Perkecil peta"
          title="Perkecil peta"
          className="w-12 h-12 rounded-xl bg-surface hover:bg-surface-subtle text-ink-primary border-[1.5px] border-line-strong shadow-card flex items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
        >
          <AppIcon name="minus" size={20} />
        </button>

        <button
          type="button"
          onClick={handleResetView}
          aria-label="Reset posisi peta ke PIK 1 & PIK 2"
          title="Reset Posisi PIK 1/2"
          className="w-12 h-12 rounded-xl bg-surface hover:bg-brand-secondary-soft text-brand-secondary-text border-[1.5px] border-line-strong shadow-card flex items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary"
        >
          <AppIcon name="compass" size={20} />
        </button>
      </div>

      {/* Atribusi Wajib Geoapify & OpenStreetMap (Posisi aman bebas overlap) */}
      <div
        className={`absolute left-3 z-20 px-2.5 py-1 rounded-lg bg-surface/92 backdrop-blur-sm border border-line-subtle text-[11px] font-semibold text-ink-muted shadow-sm pointer-events-none ${attributionBottomClass}`}
      >
        {usingFallback
          ? '© OpenStreetMap contributors'
          : MAP_CONFIG.attributionText}
      </div>
    </div>
  );
}
