import type {
  CatalogProperty,
  PropertyArea,
  PropertyCategory,
} from '@/lib/properties';

export type BudgetPresetId =
  | 'any'
  | 'under_3b'
  | '3b_7b'
  | '7b_12b'
  | 'over_12b';

export interface SmartFinderCriteria {
  area: PropertyArea | 'all';
  category: PropertyCategory | 'all';
  budgetPreset: BudgetPresetId;
  minBedrooms: number;
  minBathrooms: number;
  minFloors: number;
  condition: string;
  minLand: number;
  minBuilding: number;
  facilities: string[];
}

export interface SmartFinderCriterionMatch {
  id: string;
  label: string;
  matched: boolean;
  detail: string;
}

export interface SmartFinderRecommendation {
  property: CatalogProperty;
  matchedCount: number;
  totalCriteria: number;
  scorePercent: number;
  criteria: SmartFinderCriterionMatch[];
}

export const DEFAULT_SMART_FINDER_CRITERIA: SmartFinderCriteria = {
  area: 'all',
  category: 'all',
  budgetPreset: 'any',
  minBedrooms: 0,
  minBathrooms: 0,
  minFloors: 0,
  condition: 'all',
  minLand: 0,
  minBuilding: 0,
  facilities: [],
};

export const BUDGET_PRESETS: Array<{
  id: BudgetPresetId;
  label: string;
  description: string;
  minPrice?: number;
  maxPrice?: number;
}> = [
  {
    id: 'any',
    label: 'Fleksibel / Semua Budget',
    description: 'Tampilkan seluruh kisaran harga terbaik',
  },
  {
    id: 'under_3b',
    label: 'Di bawah Rp 3 Miliar',
    description: 'Cocok untuk apartemen & unit investasi awal',
    maxPrice: 3_000_000_000,
  },
  {
    id: '3b_7b',
    label: 'Rp 3 – 7 Miliar',
    description: 'Rumah keluarga, ruko kanal, rukan, dan kavling danau',
    minPrice: 3_000_000_000,
    maxPrice: 7_000_000_000,
  },
  {
    id: '7b_12b',
    label: 'Rp 7 – 12 Miliar',
    description: 'Ruko boulevard, rukan lift, gudang logistik, rumah besar',
    minPrice: 7_000_000_000,
    maxPrice: 12_000_000_000,
  },
  {
    id: 'over_12b',
    label: 'Di atas Rp 12 Miliar',
    description: 'Hunian flagship Bukit Golf & kavling hook premium',
    minPrice: 12_000_000_000,
  },
];

export function shouldHideBedrooms(category: PropertyCategory | 'all'): boolean {
  return (
    category === 'Gudang' ||
    category === 'Kavling' ||
    category === 'Ruko' ||
    category === 'Rukan'
  );
}

export function shouldHideBathrooms(category: PropertyCategory | 'all'): boolean {
  return category === 'Gudang' || category === 'Kavling';
}

export function shouldHideBuildingAndFloors(
  category: PropertyCategory | 'all',
): boolean {
  return category === 'Kavling';
}

export function shouldSkipStep4(category: PropertyCategory | 'all'): boolean {
  return category === 'Kavling';
}

export function getBudgetBounds(presetId: BudgetPresetId): {
  minPrice?: number;
  maxPrice?: number;
} {
  const preset = BUDGET_PRESETS.find((item) => item.id === presetId);
  return {
    minPrice: preset?.minPrice,
    maxPrice: preset?.maxPrice,
  };
}

export function scorePropertyAgainstCriteria(
  property: CatalogProperty,
  criteria: SmartFinderCriteria,
): SmartFinderRecommendation {
  const checks: SmartFinderCriterionMatch[] = [];

  // 1. Lokasi
  const areaMatched =
    criteria.area === 'all' || property.area === criteria.area;
  checks.push({
    id: 'area',
    label: 'Lokasi',
    matched: areaMatched,
    detail:
      criteria.area === 'all'
        ? `Berada di ${property.area}`
        : areaMatched
          ? `Sesuai di ${property.area}`
          : `Berada di ${property.area} (pilihan ${criteria.area})`,
  });

  // 2. Kategori
  const categoryMatched =
    criteria.category === 'all' || property.category === criteria.category;
  checks.push({
    id: 'category',
    label: 'Kategori',
    matched: categoryMatched,
    detail:
      criteria.category === 'all'
        ? `Kategori ${property.category}`
        : categoryMatched
          ? `Sesuai kategori ${property.category}`
          : `Kategori ${property.category}`,
  });

  // 3. Budget
  const { minPrice, maxPrice } = getBudgetBounds(criteria.budgetPreset);
  const budgetMatched =
    (minPrice === undefined || property.price >= minPrice) &&
    (maxPrice === undefined || property.price <= maxPrice);
  checks.push({
    id: 'budget',
    label: 'Budget',
    matched: budgetMatched,
    detail:
      criteria.budgetPreset === 'any'
        ? 'Sesuai anggaran fleksibel'
        : budgetMatched
          ? 'Masuk dalam rentang budget'
          : 'Di luar rentang budget pilihan',
  });

  // 4. Ruang & Lantai (adaptif per kategori)
  const hideBed = shouldHideBedrooms(criteria.category);
  const hideBath = shouldHideBathrooms(criteria.category);
  const hideFloors = shouldHideBuildingAndFloors(criteria.category);

  const bedReq = hideBed ? 0 : criteria.minBedrooms;
  const bathReq = hideBath ? 0 : criteria.minBathrooms;
  const floorReq = hideFloors ? 0 : criteria.minFloors;

  const bedOk = bedReq === 0 || (property.bedrooms ?? 0) >= bedReq;
  const bathOk = bathReq === 0 || (property.bathrooms ?? 0) >= bathReq;
  const floorOk = floorReq === 0 || (property.floors ?? 0) >= floorReq;
  const roomsMatched = bedOk && bathOk && floorOk;

  checks.push({
    id: 'rooms',
    label: hideFloors ? 'Tata Ruang' : 'KT / KM / Lantai',
    matched: roomsMatched,
    detail:
      bedReq === 0 && bathReq === 0 && floorReq === 0
        ? 'Spesifikasi ruang sesuai'
        : roomsMatched
          ? 'Memenuhi kebutuhan ruang & lantai'
          : 'Jumlah ruang/lantai di bawah target',
  });

  // 5. Kondisi & Luas
  const condOk =
    criteria.condition === 'all' ||
    property.condition.toLowerCase().includes(criteria.condition.toLowerCase());
  const landOk = criteria.minLand === 0 || property.landArea >= criteria.minLand;
  const bldgReq = hideFloors ? 0 : criteria.minBuilding;
  const bldgOk = bldgReq === 0 || (property.buildingArea ?? 0) >= bldgReq;
  const conditionAreaMatched = condOk && landOk && bldgOk;

  checks.push({
    id: 'condition_area',
    label: 'Kondisi & Luas',
    matched: conditionAreaMatched,
    detail: conditionAreaMatched
      ? `LT ${property.landArea} m² • ${property.condition}`
      : `LT ${property.landArea} m² (belum memenuhi target luas/kondisi)`,
  });

  // 6. Fasilitas Prioritas
  const normalizedFacs = property.facilities.map((f) => f.toLowerCase());
  const matchedFacilities = criteria.facilities.filter((target) =>
    normalizedFacs.some((item) => item.includes(target.toLowerCase())),
  );
  const facilitiesMatched =
    criteria.facilities.length === 0 ||
    matchedFacilities.length === criteria.facilities.length;

  checks.push({
    id: 'facilities',
    label: 'Fasilitas',
    matched: facilitiesMatched,
    detail:
      criteria.facilities.length === 0
        ? `${property.facilities.length} fasilitas tersedia`
        : facilitiesMatched
          ? `Cocok semua (${matchedFacilities.length}/${criteria.facilities.length}) fasilitas`
          : `Cocok ${matchedFacilities.length} dari ${criteria.facilities.length} fasilitas`,
  });

  const matchedCount = checks.filter((c) => c.matched).length;
  const totalCriteria = checks.length;
  const scorePercent = Math.round((matchedCount / totalCriteria) * 100);

  return {
    property,
    matchedCount,
    totalCriteria,
    scorePercent,
    criteria: checks,
  };
}

export function rankSmartFinderProperties(
  properties: CatalogProperty[],
  criteria: SmartFinderCriteria,
): SmartFinderRecommendation[] {
  return properties
    .map((prop) => scorePropertyAgainstCriteria(prop, criteria))
    .sort((a, b) => {
      // Prioritaskan unit Tersedia, lalu jumlah kriteria cocok, lalu harga termurah
      const aAvail = a.property.status === 'Tersedia' ? 1 : 0;
      const bAvail = b.property.status === 'Tersedia' ? 1 : 0;
      if (aAvail !== bAvail) return bAvail - aAvail;
      if (a.matchedCount !== b.matchedCount) {
        return b.matchedCount - a.matchedCount;
      }
      return a.property.price - b.property.price;
    });
}
