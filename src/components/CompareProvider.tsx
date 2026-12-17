'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export const MAX_COMPARE_ITEMS = 3;
const STORAGE_KEY = 'oxnb_compare_ids';

interface CompareContextValue {
  compareIds: string[];
  count: number;
  isSelected: (propertyId: string) => boolean;
  toggleCompare: (propertyId: string) => void;
  removeCompare: (propertyId: string) => void;
  clearCompare: () => void;
  notice: string | null;
  dismissNotice: () => void;
  hasCustomSlotA: boolean;
  setHasCustomSlotA: (active: boolean) => void;
}

const CompareContext = createContext<CompareContextValue | null>(null);

export function CompareProvider({ children }: { children: ReactNode }) {
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [hasCustomSlotA, setHasCustomSlotA] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const valid = parsed
            .filter((item): item is string => typeof item === 'string')
            .slice(0, MAX_COMPARE_ITEMS);
          setCompareIds(valid);
        }
      }
    } catch {
      // Abaikan jika localStorage diblokir mode privat browser
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compareIds));
    } catch {
      // Abaikan kegagalan penyimpanan lokal
    }
  }, [compareIds, hydrated]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const isSelected = useCallback(
    (propertyId: string) => compareIds.includes(propertyId),
    [compareIds],
  );

  const toggleCompare = useCallback((propertyId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(propertyId)) {
        setNotice(null);
        return prev.filter((id) => id !== propertyId);
      }
      if (prev.length >= MAX_COMPARE_ITEMS) {
        setNotice('Maksimal 3 properti dapat dibandingkan sekaligus.');
        return prev;
      }
      setNotice(null);
      return [...prev, propertyId];
    });
  }, []);

  const removeCompare = useCallback((propertyId: string) => {
    setNotice(null);
    setCompareIds((prev) => prev.filter((id) => id !== propertyId));
  }, []);

  const clearCompare = useCallback(() => {
    setNotice(null);
    setCompareIds([]);
  }, []);

  const dismissNotice = useCallback(() => setNotice(null), []);

  const value = useMemo<CompareContextValue>(
    () => ({
      compareIds,
      count: compareIds.length,
      isSelected,
      toggleCompare,
      removeCompare,
      clearCompare,
      notice,
      dismissNotice,
      hasCustomSlotA,
      setHasCustomSlotA,
    }),
    [
      compareIds,
      isSelected,
      toggleCompare,
      removeCompare,
      clearCompare,
      notice,
      dismissNotice,
      hasCustomSlotA,
    ],
  );

  return (
    <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
  );
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error('useCompare harus digunakan di dalam <CompareProvider>.');
  }
  return ctx;
}
