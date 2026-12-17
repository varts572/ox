export interface MapHotspotItem {
  id: string;
  name: string;
  category: string;
  area: string;
  latitude: number;
  longitude: number;
}

export interface PrivacyCircleFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: {
      radiusMeters: number;
    };
    geometry: {
      type: 'Polygon';
      coordinates: number[][][];
    };
  }>;
}

const geoapifyKey = process.env.NEXT_PUBLIC_GEOAPIFY_KEY?.trim() ?? '';
const customStyleUrl = process.env.NEXT_PUBLIC_MAP_STYLE_URL?.trim() ?? '';

export const MAP_CONFIG = {
  provider: process.env.NEXT_PUBLIC_MAP_PROVIDER || 'geoapify',
  styleUrl:
    customStyleUrl ||
    `https://maps.geoapify.com/v1/styles/positron/style.json?apiKey=${geoapifyKey}`,
  defaultCenter: [106.724, -6.074] as [number, number],
  defaultZoom: 12.2,
  minZoom: 11,
  maxZoom: 17,
  privacyRadiusMeters: 200,
  attributionText: '© Geoapify • OpenStreetMap',
};

export function hasConfiguredVectorStyle(): boolean {
  if (customStyleUrl.length > 0) return true;
  return geoapifyKey.length > 0 && !geoapifyKey.includes('ganti_dengan');
}

// Fallback raster OpenStreetMap tanpa API key jika Geoapify belum dikonfigurasi
export const FALLBACK_LIGHT_RASTER_STYLE = {
  version: 8 as const,
  sources: {
    'osm-raster': {
      type: 'raster' as const,
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-raster-layer',
      type: 'raster' as const,
      source: 'osm-raster',
      minzoom: 0,
      maxzoom: 19,
      paint: {
        'raster-saturation': -0.35,
        'raster-brightness-min': 0.08,
        'raster-contrast': -0.05,
      },
    },
  ],
};

export function createPrivacyCircleGeoJSON(
  longitude: number,
  latitude: number,
  radiusMeters = MAP_CONFIG.privacyRadiusMeters,
  points = 64,
): PrivacyCircleFeatureCollection {
  const safePoints = Math.max(16, Math.min(128, Math.floor(points)));
  const safeRadius = Math.max(10, radiusMeters);
  const earthRadiusMeters = 6_378_137;
  const latRad = (latitude * Math.PI) / 180;

  const deltaLat = (safeRadius / earthRadiusMeters) * (180 / Math.PI);
  const cosLat = Math.max(0.01, Math.cos(latRad));
  const deltaLng = (safeRadius / (earthRadiusMeters * cosLat)) * (180 / Math.PI);

  const ring: number[][] = [];
  for (let i = 0; i <= safePoints; i += 1) {
    const theta = (i / safePoints) * Math.PI * 2;
    const lng = longitude + deltaLng * Math.cos(theta);
    const lat = latitude + deltaLat * Math.sin(theta);
    ring.push([Number(lng.toFixed(6)), Number(lat.toFixed(6))]);
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          radiusMeters: safeRadius,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      },
    ],
  };
}
