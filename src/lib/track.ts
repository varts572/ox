'use client';

import type { AnalyticsEventType } from '@/lib/analytics-tracking';

const UTM_STORAGE_KEY = 'oxanoble_utm';

export interface StoredUtmData {
  utmSource?: string;
  utmCampaign?: string;
}

export interface ClientTrackPayload {
  eventType: AnalyticsEventType;
  path?: string;
  propertyId?: string;
  metadata?: Record<string, string | number | boolean | null | string[]>;
}

function sanitizeUtmValue(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().slice(0, 80);
  return cleaned.length > 0 ? cleaned : undefined;
}

function deriveSourceFromExternalReferrer(
  referrer: string,
  currentHost: string,
): string | undefined {
  if (!referrer) return undefined;
  try {
    const parsed = new URL(referrer);
    const host = parsed.hostname.toLowerCase();
    if (!host || host === currentHost.toLowerCase() || host === 'localhost') {
      return undefined;
    }
    if (host.includes('google.')) return 'google';
    if (host.includes('bing.com') || host.includes('yahoo.')) return 'search';
    if (host.includes('instagram.')) return 'instagram';
    if (host.includes('facebook.') || host.includes('fb.com')) return 'facebook';
    if (host.includes('tiktok.')) return 'tiktok';
    if (host.includes('youtube.')) return 'youtube';
    return host.replace(/^www\./, '').slice(0, 80);
  } catch {
    return undefined;
  }
}

export function getStoredUtm(): StoredUtmData {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(UTM_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      utmSource:
        typeof parsed.utmSource === 'string'
          ? sanitizeUtmValue(parsed.utmSource)
          : undefined,
      utmCampaign:
        typeof parsed.utmCampaign === 'string'
          ? sanitizeUtmValue(parsed.utmCampaign)
          : undefined,
    };
  } catch {
    return {};
  }
}

export function captureUtmFromWindow(): StoredUtmData {
  if (typeof window === 'undefined') return {};
  try {
    const existing = getStoredUtm();
    const search = new URLSearchParams(window.location.search);
    const urlSource = sanitizeUtmValue(search.get('utm_source'));
    const urlCampaign = sanitizeUtmValue(search.get('utm_campaign'));

    if (urlSource || urlCampaign) {
      const next: StoredUtmData = {
        utmSource: urlSource ?? existing.utmSource,
        utmCampaign: urlCampaign ?? existing.utmCampaign,
      };
      window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(next));
      return next;
    }

    if (existing.utmSource || existing.utmCampaign) {
      return existing;
    }

    const refSource = deriveSourceFromExternalReferrer(
      document.referrer,
      window.location.hostname,
    );
    if (refSource) {
      const next: StoredUtmData = { utmSource: refSource };
      window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(next));
      return next;
    }

    return {};
  } catch {
    return {};
  }
}

export function trackEvent(payload: ClientTrackPayload): void {
  if (typeof window === 'undefined') return;

  try {
    const stored = captureUtmFromWindow();
    const currentPath = payload.path || window.location.pathname || '/';
    const search = new URLSearchParams(window.location.search);
    const utmSource =
      sanitizeUtmValue(search.get('utm_source')) || stored.utmSource;
    const utmMedium = sanitizeUtmValue(search.get('utm_medium'));
    const utmCampaign =
      sanitizeUtmValue(search.get('utm_campaign')) || stored.utmCampaign;
    const referrer = document.referrer || undefined;

    const body = JSON.stringify({
      eventType: payload.eventType,
      path: currentPath,
      propertyId: payload.propertyId,
      referrer,
      utmSource,
      utmMedium,
      utmCampaign,
      metadata: payload.metadata,
    });

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.sendBeacon === 'function'
    ) {
      const blob = new Blob([body], { type: 'application/json' });
      const queued = navigator.sendBeacon('/api/analytics/track', blob);
      if (queued) return;
    }

    void fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Jangan pernah lempar error dari helper analitik klien
  }
}
