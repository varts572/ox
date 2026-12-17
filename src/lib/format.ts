const decimalFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const integerFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

function toSafeNumber(amount: bigint | number): number {
  const num = typeof amount === 'bigint' ? Number(amount) : amount;
  return Number.isFinite(num) ? num : 0;
}

export function formatRupiahHuman(amount: bigint | number): string {
  const value = toSafeNumber(amount);
  const abs = Math.abs(value);
  const prefix = value < 0 ? '-Rp ' : 'Rp ';

  if (abs >= 1_000_000_000) {
    return `${prefix}${decimalFormatter.format(abs / 1_000_000_000)} Miliar`;
  }
  if (abs >= 1_000_000) {
    return `${prefix}${decimalFormatter.format(abs / 1_000_000)} Juta`;
  }
  return `${prefix}${integerFormatter.format(abs)}`;
}

export function formatRupiahShort(amount: bigint | number): string {
  const value = toSafeNumber(amount);
  const abs = Math.abs(value);
  const prefix = value < 0 ? '-Rp ' : 'Rp ';

  if (abs >= 1_000_000_000) {
    return `${prefix}${decimalFormatter.format(abs / 1_000_000_000)} M`;
  }
  if (abs >= 1_000_000) {
    return `${prefix}${decimalFormatter.format(abs / 1_000_000)} Jt`;
  }
  return `${prefix}${integerFormatter.format(abs)}`;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

export interface PropertyExtraSpecs {
  ceilingHeight?: string;
  accessRoad?: string;
  dimensions?: string;
  facing?: string;
  shape?: string;
}

export function parseExtraSpecs(value: unknown): PropertyExtraSpecs | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const result: PropertyExtraSpecs = {};
  if (typeof record.ceilingHeight === 'string' && record.ceilingHeight.trim()) {
    result.ceilingHeight = record.ceilingHeight.trim();
  }
  if (typeof record.accessRoad === 'string' && record.accessRoad.trim()) {
    result.accessRoad = record.accessRoad.trim();
  }
  if (typeof record.dimensions === 'string' && record.dimensions.trim()) {
    result.dimensions = record.dimensions.trim();
  }
  if (typeof record.facing === 'string' && record.facing.trim()) {
    result.facing = record.facing.trim();
  }
  if (typeof record.shape === 'string' && record.shape.trim()) {
    result.shape = record.shape.trim();
  }
  return Object.keys(result).length > 0 ? result : null;
}

export type SerializedProperty<T extends { price: bigint | number }> = Omit<
  T,
  'price' | 'facilities' | 'images' | 'extraSpecs'
> & {
  price: number;
  facilities: string[];
  images: string[];
  extraSpecs: PropertyExtraSpecs | null;
};

export function serializeProperty<
  T extends {
    price: bigint | number;
    facilities?: unknown;
    images?: unknown;
    extraSpecs?: unknown;
  },
>(property: T): SerializedProperty<T> {
  return {
    ...property,
    price: toSafeNumber(property.price),
    facilities: toStringArray(property.facilities),
    images: toStringArray(property.images),
    extraSpecs: parseExtraSpecs(property.extraSpecs),
  };
}

export function normalizeIndonesianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string, message?: string): string {
  const normalized = normalizeIndonesianPhone(phone);
  const baseUrl = `https://wa.me/${normalized}`;
  if (!message?.trim()) {
    return baseUrl;
  }
  return `${baseUrl}?text=${encodeURIComponent(message.trim())}`;
}
