import { describe, expect, it } from 'vitest';
import { createPrivacyCircleGeoJSON, MAP_CONFIG } from '@/lib/map-config';

describe('createPrivacyCircleGeoJSON', () => {
  it('menghasilkan polygon lingkaran tertutup dengan radius default 200m', () => {
    const geojson = createPrivacyCircleGeoJSON(106.724, -6.074);
    expect(geojson.type).toBe('FeatureCollection');
    expect(geojson.features).toHaveLength(1);

    const feature = geojson.features[0];
    expect(feature.properties.radiusMeters).toBe(MAP_CONFIG.privacyRadiusMeters);
    expect(feature.geometry.type).toBe('Polygon');

    const ring = feature.geometry.coordinates[0];
    expect(ring.length).toBe(65);
    expect(ring[0]).toEqual(ring[ring.length - 1]);

    // Jarak titik utara (~200m) sekitar 0.0018 derajat lintang
    const latDiff = Math.abs(ring[16][1] - -6.074);
    expect(latDiff).toBeGreaterThan(0.0015);
    expect(latDiff).toBeLessThan(0.0021);
  });
});
