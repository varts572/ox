'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { InteractiveMap } from '@/components/InteractiveMap';
import { StatusBadge } from '@/components/StatusBadge';
import { slugifyText } from '@/lib/admin-validators';
import { formatRupiahHuman, formatRupiahShort, type PropertyExtraSpecs } from '@/lib/format';
import type { MapHotspotItem } from '@/lib/map-config';
import {
  PROPERTY_AREAS,
  PROPERTY_CATEGORIES,
  PROPERTY_STATUSES,
  type PropertyArea,
  type PropertyCategory,
  type PropertyStatus,
} from '@/lib/properties';

export interface AdminPropertyRow {
  id: string;
  title: string;
  slug: string;
  area: string;
  clusterName: string;
  category: string;
  status: string;
  price: number;
  landArea: number;
  buildingArea: number | null;
  floors: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  condition: string;
  description: string;
  metaTitle?: string | null;
  metaDescription?: string | null;
  extraSpecs?: PropertyExtraSpecs | null;
  facilities: string[];
  images: string[];
  latitude: number;
  longitude: number;
  agentId: string | null;
  agent: { id: string; name: string; email: string } | null;
  hotspotIds: string[];
  leadCount: number;
  surveyCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AgentOption {
  id: string;
  name: string;
  email: string;
}

interface MatchedProspectRow {
  key: string;
  name: string;
  phone: string;
  sources: string[];
  matchScore: number;
  matchReasons: string[];
  waHref: string;
}

export interface AdminPropertiesClientProps {
  initialProperties: AdminPropertyRow[];
  agents: AgentOption[];
  hotspots: MapHotspotItem[];
  initialEditId?: string;
}

type FormTabId =
  | 'basic'
  | 'pricing'
  | 'specs'
  | 'gallery'
  | 'location'
  | 'facilities';

const FORM_TABS: Array<{ id: FormTabId; label: string; icon: AppIconName }> = [
  { id: 'basic', label: '1. Info Dasar', icon: 'home' },
  { id: 'pricing', label: '2. Harga & Status', icon: 'award' },
  { id: 'specs', label: '3. Spesifikasi', icon: 'ruler' },
  { id: 'gallery', label: '4. Galeri Foto', icon: 'upload' },
  { id: 'location', label: '5. Lokasi & Hotspot', icon: 'map-pin' },
  { id: 'facilities', label: '6. Fasilitas', icon: 'check-circle' },
];

const SUGGESTED_FACILITIES = [
  'Keamanan 24 Jam & One Gate System',
  'Kamar Tidur Lantai 1',
  'Clubhouse & Kolam Renang',
  'Carport 2 Mobil',
  'Lift Penumpang Internal',
  'Bebas Banjir',
  'Plafon 9m',
  'Kontainer 40ft',
  'Sertifikat Hak Milik (SHM)',
  'Hadap Boulevard Utama',
  'Row Jalan Lebar 10 Meter',
  'Balkon Panorama Laut',
];

interface PropertyFormState {
  title: string;
  slug: string;
  area: PropertyArea;
  clusterName: string;
  category: PropertyCategory;
  status: PropertyStatus;
  price: string;
  landArea: string;
  buildingArea: string;
  floors: string;
  bedrooms: string;
  bathrooms: string;
  condition: string;
  description: string;
  metaTitle: string;
  metaDescription: string;
  ceilingHeight: string;
  accessRoad: string;
  dimensions: string;
  facing: string;
  shape: string;
  facilities: string[];
  images: string[];
  latitude: string;
  longitude: string;
  agentId: string;
  hotspotIds: string[];
}

function createEmptyFormState(defaultAgentId = ''): PropertyFormState {
  return {
    title: '',
    slug: '',
    area: 'PIK 2',
    clusterName: '',
    category: 'Rumah',
    status: 'Tersedia',
    price: '',
    landArea: '',
    buildingArea: '',
    floors: '2',
    bedrooms: '3',
    bathrooms: '3',
    condition: 'Baru — Unfurnished',
    description: '',
    metaTitle: '',
    metaDescription: '',
    ceilingHeight: '',
    accessRoad: '',
    dimensions: '',
    facing: '',
    shape: '',
    facilities: [],
    images: [],
    latitude: '-6.0532',
    longitude: '106.7068',
    agentId: defaultAgentId,
    hotspotIds: [],
  };
}

function propertyToFormState(row: AdminPropertyRow): PropertyFormState {
  return {
    title: row.title,
    slug: row.slug,
    area: (row.area === 'PIK 1' ? 'PIK 1' : 'PIK 2') as PropertyArea,
    clusterName: row.clusterName,
    category: row.category as PropertyCategory,
    status: (row.status === 'Terjual' ? 'Terjual' : 'Tersedia') as PropertyStatus,
    price: String(row.price),
    landArea: String(row.landArea),
    buildingArea: row.buildingArea !== null ? String(row.buildingArea) : '',
    floors: row.floors !== null ? String(row.floors) : '',
    bedrooms: row.bedrooms !== null ? String(row.bedrooms) : '',
    bathrooms: row.bathrooms !== null ? String(row.bathrooms) : '',
    condition: row.condition,
    description: row.description,
    metaTitle: row.metaTitle ?? '',
    metaDescription: row.metaDescription ?? '',
    ceilingHeight: row.extraSpecs?.ceilingHeight ?? '',
    accessRoad: row.extraSpecs?.accessRoad ?? '',
    dimensions: row.extraSpecs?.dimensions ?? '',
    facing: row.extraSpecs?.facing ?? '',
    shape: row.extraSpecs?.shape ?? '',
    facilities: [...row.facilities],
    images: [...row.images],
    latitude: String(row.latitude),
    longitude: String(row.longitude),
    agentId: row.agentId ?? '',
    hotspotIds: [...row.hotspotIds],
  };
}

export function AdminPropertiesClient({
  initialProperties,
  agents,
  hotspots,
  initialEditId,
}: AdminPropertiesClientProps) {
  const [properties, setProperties] =
    useState<AdminPropertyRow[]>(initialProperties);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [recentCreatedProperty, setRecentCreatedProperty] =
    useState<AdminPropertyRow | null>(null);

  // State Asisten Penulis Deskripsi & Meta SEO (AI)
  const [draftingAi, setDraftingAi] = useState(false);
  const [aiDraftMessage, setAiDraftMessage] = useState<string | null>(null);

  // State Modal Auto-Matching Prospek Cocok
  const [matchModalProperty, setMatchModalProperty] =
    useState<AdminPropertyRow | null>(null);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [matchesError, setMatchesError] = useState<string | null>(null);
  const [matchedProspects, setMatchedProspects] = useState<
    MatchedProspectRow[]
  >([]);

  // State Modal / Form 6-Tab
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FormTabId>('basic');
  const [form, setForm] = useState<PropertyFormState>(() =>
    createEmptyFormState(agents[0]?.id ?? ''),
  );
  const [customFacility, setCustomFacility] = useState('');

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Buka otomatis form edit bila datang dari tautan ?edit=<propertyId> (misal dari Audit SEO)
  useEffect(() => {
    if (!initialEditId) return;
    const target = initialProperties.find((item) => item.id === initialEditId);
    if (!target) return;
    setEditingId(target.id);
    setForm(propertyToFormState(target));
    setActiveTab('basic');
    setFormError(null);
    setFieldErrors({});
    setUploadError(null);
    setEditorOpen(true);
  }, [initialEditId, initialProperties]);

  const filteredProperties = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return properties.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.clusterName.toLowerCase().includes(q) ||
        item.area.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, properties, searchTerm]);

  const numericPrice = useMemo(() => {
    const digits = form.price.replace(/\D/g, '');
    if (!digits) return 0;
    const val = Number(digits);
    return Number.isFinite(val) ? val : 0;
  }, [form.price]);

  const hideBedrooms =
    form.category === 'Gudang' ||
    form.category === 'Kavling' ||
    form.category === 'Ruko' ||
    form.category === 'Rukan';
  const hideBathrooms =
    form.category === 'Gudang' || form.category === 'Kavling';
  const hideBuildingAndFloors = form.category === 'Kavling';

  const handleOpenMatches = async (row: AdminPropertyRow) => {
    setMatchModalProperty(row);
    setMatchesLoading(true);
    setMatchesError(null);
    setMatchedProspects([]);

    try {
      const res = await fetch(`/api/admin/properties/${row.id}/matches`, {
        cache: 'no-store',
      });
      const payload = await res.json();
      if (!res.ok || !payload?.data) {
        setMatchesError(
          payload?.error || 'Gagal memuat daftar prospek cocok.',
        );
        return;
      }
      setMatchedProspects(
        Array.isArray(payload.data.matches) ? payload.data.matches : [],
      );
    } catch {
      setMatchesError('Gangguan koneksi saat mencari prospek cocok.');
    } finally {
      setMatchesLoading(false);
    }
  };

  const handleGenerateAiDraft = async () => {
    if (draftingAi) return;
    setDraftingAi(true);
    setAiDraftMessage(null);
    setFormError(null);

    const selectedHotspotNames = hotspots
      .filter((h) => form.hotspotIds.includes(h.id))
      .map((h) => h.name);

    try {
      const res = await fetch('/api/admin/properties/ai-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title,
          area: form.area,
          clusterName: form.clusterName,
          category: form.category,
          price: numericPrice,
          landArea: Number(form.landArea || 0),
          buildingArea: hideBuildingAndFloors
            ? null
            : form.buildingArea
              ? Number(form.buildingArea)
              : null,
          floors: hideBuildingAndFloors
            ? null
            : form.floors
              ? Number(form.floors)
              : null,
          bedrooms: hideBedrooms
            ? null
            : form.bedrooms
              ? Number(form.bedrooms)
              : null,
          bathrooms: hideBathrooms
            ? null
            : form.bathrooms
              ? Number(form.bathrooms)
              : null,
          condition: form.condition,
          extraSpecs:
            form.category === 'Gudang'
              ? {
                  ceilingHeight: form.ceilingHeight.trim() || undefined,
                  accessRoad: form.accessRoad.trim() || undefined,
                }
              : form.category === 'Kavling'
                ? {
                    dimensions: form.dimensions.trim() || undefined,
                    facing: form.facing.trim() || undefined,
                    shape: form.shape.trim() || undefined,
                  }
                : null,
          facilities: form.facilities,
          hotspotNames: selectedHotspotNames,
        }),
      });

      const payload = await res.json();
      if (!res.ok || !payload?.data) {
        setFormError(
          payload?.error ||
            'Lengkapi judul, cluster, dan luas tanah terlebih dahulu sebelum membuat draft AI.',
        );
        return;
      }

      setForm((prev) => ({
        ...prev,
        description: payload.data.description,
        metaTitle: payload.data.metaTitle,
        metaDescription: payload.data.metaDescription,
      }));
      setAiDraftMessage(
        payload.data.source === 'ai'
          ? 'Draft deskripsi & Meta SEO berhasil disusun oleh AI. Silakan tinjau atau sesuaikan sebelum menyimpan.'
          : 'Draft deskripsi & Meta SEO berhasil disusun dari data unit (fallback terstruktur). Silakan tinjau sebelum menyimpan.',
      );
    } catch {
      setFormError('Gagal menghubungi asisten penulis AI.');
    } finally {
      setDraftingAi(false);
    }
  };

  const openCreateForm = () => {
    setEditingId(null);
    setForm(createEmptyFormState(agents[0]?.id ?? ''));
    setActiveTab('basic');
    setFormError(null);
    setFieldErrors({});
    setUploadError(null);
    setEditorOpen(true);
  };

  const openEditForm = (row: AdminPropertyRow) => {
    setEditingId(row.id);
    setForm(propertyToFormState(row));
    setActiveTab('basic');
    setFormError(null);
    setFieldErrors({});
    setUploadError(null);
    setEditorOpen(true);
  };

  const handleCategorySelect = (nextCategory: PropertyCategory) => {
    setForm((prev) => ({
      ...prev,
      category: nextCategory,
      bedrooms:
        nextCategory === 'Gudang' ||
        nextCategory === 'Kavling' ||
        nextCategory === 'Ruko' ||
        nextCategory === 'Rukan'
          ? ''
          : prev.bedrooms,
      bathrooms:
        nextCategory === 'Gudang' || nextCategory === 'Kavling'
          ? ''
          : prev.bathrooms,
      buildingArea: nextCategory === 'Kavling' ? '' : prev.buildingArea,
      floors: nextCategory === 'Kavling' ? '' : prev.floors,
    }));
  };

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setUploadError(null);

    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('folder', 'properties');

        const response = await fetch('/api/admin/upload', {
          method: 'POST',
          body: fd,
        });
        const payload = await response.json();

        if (!response.ok || !payload?.data?.url) {
          throw new Error(payload?.error || `Gagal mengunggah ${file.name}.`);
        }

        uploadedUrls.push(payload.data.url as string);
      }

      setForm((prev) => ({
        ...prev,
        images: [...prev.images, ...uploadedUrls].slice(0, 15),
      }));
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : 'Gagal mengunggah gambar properti.',
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const setAsCoverImage = (index: number) => {
    if (index <= 0) return;
    setForm((prev) => {
      const next = [...prev.images];
      const [chosen] = next.splice(index, 1);
      return { ...prev, images: [chosen, ...next] };
    });
  };

  const removeImage = (index: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== index),
    }));
  };

  const toggleFacility = (label: string) => {
    setForm((prev) => {
      const exists = prev.facilities.includes(label);
      return {
        ...prev,
        facilities: exists
          ? prev.facilities.filter((f) => f !== label)
          : [...prev.facilities, label],
      };
    });
  };

  const addCustomFacility = () => {
    const cleaned = customFacility.trim();
    if (!cleaned) return;
    if (!form.facilities.includes(cleaned)) {
      setForm((prev) => ({
        ...prev,
        facilities: [...prev.facilities, cleaned],
      }));
    }
    setCustomFacility('');
  };

  const toggleHotspot = (hotspotId: string) => {
    setForm((prev) => {
      const exists = prev.hotspotIds.includes(hotspotId);
      return {
        ...prev,
        hotspotIds: exists
          ? prev.hotspotIds.filter((id) => id !== hotspotId)
          : [...prev.hotspotIds, hotspotId],
      };
    });
  };

  const handleSaveProperty = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    const payload = {
      title: form.title,
      slug: form.slug || slugifyText(`${form.title}-${form.area}`),
      area: form.area,
      clusterName: form.clusterName,
      category: form.category,
      status: form.status,
      price: numericPrice,
      landArea: Number(form.landArea || 0),
      buildingArea: hideBuildingAndFloors
        ? null
        : form.buildingArea
          ? Number(form.buildingArea)
          : null,
      floors: hideBuildingAndFloors
        ? null
        : form.floors
          ? Number(form.floors)
          : null,
      bedrooms: hideBedrooms
        ? null
        : form.bedrooms
          ? Number(form.bedrooms)
          : null,
      bathrooms: hideBathrooms
        ? null
        : form.bathrooms
          ? Number(form.bathrooms)
          : null,
      condition: form.condition,
      description: form.description,
      metaTitle: form.metaTitle.trim() || null,
      metaDescription: form.metaDescription.trim() || null,
      extraSpecs:
        form.category === 'Gudang'
          ? {
              ceilingHeight: form.ceilingHeight.trim() || undefined,
              accessRoad: form.accessRoad.trim() || undefined,
            }
          : form.category === 'Kavling'
            ? {
                dimensions: form.dimensions.trim() || undefined,
                facing: form.facing.trim() || undefined,
                shape: form.shape.trim() || undefined,
              }
            : null,
      facilities: form.facilities,
      images: form.images,
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      agentId: form.agentId || null,
      hotspotIds: form.hotspotIds,
    };

    try {
      const endpoint = editingId
        ? `/api/admin/properties/${editingId}`
        : '/api/admin/properties';
      const method = editingId ? 'PATCH' : 'POST';

      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();

      if (!response.ok) {
        if (result?.fieldErrors && typeof result.fieldErrors === 'object') {
          setFieldErrors(result.fieldErrors);
        }
        setFormError(
          result?.error || 'Periksa kembali isian formulir di semua tab.',
        );
        return;
      }

      const savedRow = result.data as AdminPropertyRow;
      setProperties((prev) =>
        editingId
          ? prev.map((item) => (item.id === editingId ? savedRow : item))
          : [savedRow, ...prev],
      );
      setBannerMessage(
        result.message || 'Data properti berhasil disimpan ke database.',
      );
      if (!editingId && savedRow.status === 'Tersedia') {
        setRecentCreatedProperty(savedRow);
      } else {
        setRecentCreatedProperty(null);
      }
      setAiDraftMessage(null);
      setEditorOpen(false);
    } catch {
      setFormError('Terjadi gangguan jaringan saat menyimpan properti.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProperty = async (row: AdminPropertyRow) => {
    if (deletingId) return;
    const confirmed = window.confirm(
      `Hapus permanen unit "${row.title}"? Riwayat survei dan favorit pada unit ini juga akan terhapus.`,
    );
    if (!confirmed) return;

    setDeletingId(row.id);
    try {
      const res = await fetch(`/api/admin/properties/${row.id}`, {
        method: 'DELETE',
      });
      const payload = await res.json();
      if (!res.ok) {
        setBannerMessage(payload?.error || 'Gagal menghapus properti.');
        return;
      }
      setProperties((prev) => prev.filter((item) => item.id !== row.id));
      setBannerMessage(`Unit "${row.title}" telah dihapus.`);
    } finally {
      setDeletingId(null);
    }
  };

  const previewLat = Number(form.latitude);
  const previewLng = Number(form.longitude);
  const hasValidPreviewCoords =
    Number.isFinite(previewLat) &&
    Number.isFinite(previewLng) &&
    previewLat < -5.9 &&
    previewLat > -6.35 &&
    previewLng > 106.55 &&
    previewLng < 106.95;

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-brand-secondary-text">
            Manajemen Inventaris
          </p>
          <h1 className="mt-1 text-[26px] sm:text-[32px] font-extrabold text-ink-primary leading-tight">
            Kelola Properti PIK 1 &amp; PIK 2 ({properties.length})
          </h1>
          <p className="mt-1 text-[16px] text-ink-secondary">
            Tambah, ubah spesifikasi, unggah foto cloud, atau perbarui ketersediaan unit secara terpusat.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150"
        >
          <AppIcon name="plus" size={20} />
          <span>Tambah Properti Baru</span>
        </button>
      </header>

      {bannerMessage ? (
        <div
          role="status"
          className="rounded-2xl bg-wa-soft border border-wa/35 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[15px] font-semibold text-[var(--status-available-text)]"
        >
          <span className="flex items-center gap-2">
            <AppIcon name="check-circle" size={20} />
            <span>{bannerMessage}</span>
          </span>
          <div className="flex items-center gap-2">
            {recentCreatedProperty ? (
              <button
                type="button"
                onClick={() => void handleOpenMatches(recentCreatedProperty)}
                className="min-h-[44px] px-4 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[13px] font-semibold inline-flex items-center gap-1.5"
              >
                <AppIcon name="users" size={16} />
                <span>Cari Prospek Cocok</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setBannerMessage(null);
                setRecentCreatedProperty(null);
              }}
              aria-label="Tutup pesan"
              className="min-w-[40px] min-h-[40px] rounded-full hover:bg-wa/15 flex items-center justify-center"
            >
              <AppIcon name="close" size={18} />
            </button>
          </div>
        </div>
      ) : null}

      {/* =========================================================
          FORM MULTI-TAB 6 LANGKAH (Tampil saat Tambah / Edit)
         ========================================================= */}
      {editorOpen ? (
        <section
          aria-label={editingId ? 'Edit Properti' : 'Tambah Properti Baru'}
          className="bg-surface rounded-[24px] border border-brand-secondary/45 shadow-floating overflow-hidden"
        >
          <div className="px-5 sm:px-7 py-4 bg-brand-primary text-ink-inverse flex items-center justify-between gap-3">
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#E3C19C]">
                {editingId ? 'Mode Edit Unit' : 'Unit Properti Baru'}
              </p>
              <h2 className="text-[20px] font-bold leading-snug">
                {form.title || 'Formulir Properti 6 Tab'}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="min-h-[44px] px-4 rounded-pill bg-white/14 hover:bg-white/22 text-white text-[14px] font-semibold inline-flex items-center gap-1.5"
            >
              <AppIcon name="close" size={18} />
              <span>Batal</span>
            </button>
          </div>

          {/* Bar 6 Tab */}
          <div
            role="tablist"
            aria-label="Tab Formulir Properti"
            className="px-5 pt-4 pb-2 border-b border-line-subtle bg-canvas/60 flex items-center gap-2 overflow-x-auto"
          >
            {FORM_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[46px] px-4 rounded-pill border text-[14px] font-semibold inline-flex items-center gap-2 shrink-0 transition-colors duration-150 ${
                    active
                      ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                      : 'bg-surface border-line-subtle text-ink-primary hover:border-brand-secondary'
                  }`}
                >
                  <AppIcon name={tab.icon} size={18} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSaveProperty} className="p-5 sm:p-7 space-y-6" noValidate>
            {formError ? (
              <div
                role="alert"
                className="p-4 rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[var(--danger-primary)] text-[14px] font-semibold flex items-start gap-2"
              >
                <AppIcon name="alert-circle" size={18} className="mt-0.5" />
                <span>{formError}</span>
              </div>
            ) : null}

            {/* TAB 1: INFORMASI DASAR */}
            {activeTab === 'basic' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="prop-title"
                      className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                    >
                      Judul Properti
                    </label>
                    <input
                      id="prop-title"
                      type="text"
                      required
                      value={form.title}
                      onChange={(e) => {
                        const nextTitle = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          title: nextTitle,
                          slug: editingId
                            ? prev.slug
                            : slugifyText(`${nextTitle}-${prev.area}`),
                        }));
                      }}
                      placeholder="Contoh: Rumah 2 Lantai Pasir Putih Hadap Utara"
                      className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                    />
                    {fieldErrors.title ? (
                      <p className="mt-1 text-[13px] font-semibold text-[var(--danger-primary)]">
                        {fieldErrors.title}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="prop-slug"
                      className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                    >
                      Slug URL (SEO &amp; Share WhatsApp)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="prop-slug"
                        type="text"
                        value={form.slug}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, slug: e.target.value }))
                        }
                        placeholder="otomatis-dari-judul"
                        className="flex-1 min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            slug: slugifyText(`${prev.title}-${prev.area}`),
                          }))
                        }
                        className="min-h-[48px] px-3.5 rounded-sm border border-line-strong bg-surface-subtle text-[13px] font-bold text-ink-primary shrink-0"
                      >
                        Buat Slug
                      </button>
                    </div>
                    {fieldErrors.slug ? (
                      <p className="mt-1 text-[13px] font-semibold text-[var(--danger-primary)]">
                        {fieldErrors.slug}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-[15px] font-semibold text-ink-primary mb-1.5">
                      Kawasan
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {PROPERTY_AREAS.map((area) => {
                        const active = form.area === area;
                        return (
                          <button
                            key={area}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setForm((prev) => ({ ...prev, area }))
                            }
                            className={`min-h-[48px] rounded-xl border-[1.5px] text-[15px] font-bold transition-colors duration-150 ${
                              active
                                ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                                : 'bg-surface border-line-strong text-ink-primary'
                            }`}
                          >
                            {area}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="prop-cluster"
                      className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                    >
                      Nama Cluster / Gedung
                    </label>
                    <input
                      id="prop-cluster"
                      type="text"
                      required
                      value={form.clusterName}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          clusterName: e.target.value,
                        }))
                      }
                      placeholder="Contoh: Pasir Putih Residences"
                      className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prop-agent"
                      className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                    >
                      Agen PIC
                    </label>
                    <select
                      id="prop-agent"
                      value={form.agentId}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, agentId: e.target.value }))
                      }
                      className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                    >
                      <option value="">Belum ditetapkan</option>
                      {agents.map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.name} ({ag.email})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 6 Kategori Terkunci (Tanpa Jual/Sewa) */}
                <div>
                  <p className="text-[15px] font-semibold text-ink-primary mb-2">
                    Kategori Properti (6 Tipe Resmi — Tanpa Jual/Sewa)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                    {PROPERTY_CATEGORIES.map((cat) => {
                      const active = form.category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleCategorySelect(cat)}
                          className={`min-h-[48px] px-3 rounded-xl border-[1.5px] text-[14px] font-bold transition-colors duration-150 ${
                            active
                              ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                              : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bagian SEO Meta Singkat dengan Penghitung Karakter & Asisten Penulis AI */}
                <div className="pt-4 border-t border-line-subtle space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-[15px] font-bold text-ink-primary">
                        Optimasi SEO Google &amp; Pratinjau WhatsApp (Opsional)
                      </p>
                      <p className="text-[13px] text-ink-muted">
                        Ideal: Meta Title 40–62 karakter, Meta Description 125–155 karakter.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={draftingAi}
                      onClick={() => void handleGenerateAiDraft()}
                      className="min-h-[48px] px-4 rounded-pill bg-brand-secondary-soft hover:bg-brand-secondary/20 border border-brand-secondary/40 text-brand-secondary-text text-[14px] font-bold inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150"
                    >
                      <AppIcon name="sparkles" size={18} />
                      <span>
                        {draftingAi
                          ? 'Menyusun Draft...'
                          : 'Buat Draft Deskripsi & SEO (AI)'}
                      </span>
                    </button>
                  </div>

                  {aiDraftMessage ? (
                    <p
                      role="status"
                      className="p-3 rounded-xl bg-wa-soft text-[var(--status-available-text)] text-[13px] font-semibold flex items-center gap-2"
                    >
                      <AppIcon name="check-circle" size={16} />
                      <span>{aiDraftMessage}</span>
                    </p>
                  ) : null}

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label
                          htmlFor="prop-meta-title"
                          className="text-[15px] font-semibold text-ink-primary"
                        >
                          Meta Title SEO
                        </label>
                        <span
                          className={`text-[12px] font-bold tabular-nums ${
                            form.metaTitle.trim().length >= 30 &&
                            form.metaTitle.trim().length <= 65
                              ? 'text-[var(--status-available-text)]'
                              : form.metaTitle.trim().length > 65
                                ? 'text-[var(--danger-primary)]'
                                : 'text-ink-muted'
                          }`}
                        >
                          {form.metaTitle.trim().length} / 65 karakter
                        </span>
                      </div>
                      <input
                        id="prop-meta-title"
                        type="text"
                        maxLength={120}
                        value={form.metaTitle}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            metaTitle: e.target.value,
                          }))
                        }
                        placeholder="Contoh: Rumah Mewah 3 Lantai Bukit Golf PIK 1 | Oxa Noble"
                        className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label
                          htmlFor="prop-meta-desc"
                          className="text-[15px] font-semibold text-ink-primary"
                        >
                          Meta Description SEO
                        </label>
                        <span
                          className={`text-[12px] font-bold tabular-nums ${
                            form.metaDescription.trim().length >= 110 &&
                            form.metaDescription.trim().length <= 160
                              ? 'text-[var(--status-available-text)]'
                              : form.metaDescription.trim().length > 160
                                ? 'text-[var(--danger-primary)]'
                                : 'text-ink-muted'
                          }`}
                        >
                          {form.metaDescription.trim().length} / 160 karakter
                        </span>
                      </div>
                      <textarea
                        id="prop-meta-desc"
                        rows={2}
                        maxLength={320}
                        value={form.metaDescription}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            metaDescription: e.target.value,
                          }))
                        }
                        placeholder="Ringkasan daya tarik unit, luas tanah, fasilitas utama, dan koridor PIK..."
                        className="w-full px-4 py-2.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {/* TAB 2: HARGA & STATUS (LIVE PREVIEW RUPIAH MANUSIAWI) */}
            {activeTab === 'pricing' ? (
              <div className="space-y-5 max-w-2xl">
                <div>
                  <label
                    htmlFor="prop-price"
                    className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                  >
                    Harga Properti (Rupiah Penuh)
                  </label>
                  <input
                    id="prop-price"
                    type="text"
                    inputMode="numeric"
                    required
                    value={form.price}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        price: e.target.value.replace(/\D/g, ''),
                      }))
                    }
                    placeholder="Contoh: 6800000000"
                    className="w-full min-h-[52px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[18px] font-bold tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                  />
                  {fieldErrors.price ? (
                    <p className="mt-1 text-[13px] font-semibold text-[var(--danger-primary)]">
                      {fieldErrors.price}
                    </p>
                  ) : null}

                  {/* Live Preview Format Rupiah Manusiawi & Pin Peta */}
                  <div className="mt-3 p-4 rounded-2xl bg-brand-secondary-soft border border-brand-secondary/35 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-brand-secondary-text">
                        Live Preview Tampilan Publik
                      </p>
                      <p className="mt-0.5 text-[24px] font-extrabold text-ink-primary tabular-nums">
                        {numericPrice > 0
                          ? formatRupiahHuman(numericPrice)
                          : 'Rp 0'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[12px] font-semibold text-ink-muted">
                        Pin Peta Ringkas
                      </p>
                      <span className="mt-1 inline-flex px-3.5 py-1.5 rounded-pill bg-brand-primary text-ink-inverse text-[14px] font-bold tabular-nums">
                        {numericPrice > 0
                          ? formatRupiahShort(numericPrice)
                          : 'Rp 0'}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <p className="text-[15px] font-semibold text-ink-primary mb-2">
                    Status Ketersediaan
                  </p>
                  <div className="grid grid-cols-2 gap-3 max-w-md">
                    {PROPERTY_STATUSES.map((st) => {
                      const active = form.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setForm((prev) => ({ ...prev, status: st }))
                          }
                          className={`min-h-[52px] px-4 rounded-xl border-[1.5px] text-[15px] font-bold flex items-center justify-center gap-2 transition-colors duration-150 ${
                            active
                              ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                              : 'bg-surface border-line-strong text-ink-primary'
                          }`}
                        >
                          <AppIcon
                            name={st === 'Tersedia' ? 'check-circle' : 'shield-check'}
                            size={18}
                          />
                          <span>{st}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {/* TAB 3: SPESIFIKASI KONDISIONAL */}
            {activeTab === 'specs' ? (
              <div className="space-y-5">
                {hideBedrooms || hideBathrooms || hideBuildingAndFloors ? (
                  <div className="p-3.5 rounded-xl bg-brand-secondary-soft text-brand-secondary-text text-[14px] font-semibold flex items-center gap-2">
                    <AppIcon name="shield-check" size={18} />
                    <span>
                      Aturan kondisional aktif untuk <strong>{form.category}</strong>:{' '}
                      {form.category === 'Kavling'
                        ? 'KT, KM, LB, dan Jumlah Lantai otomatis disembunyikan.'
                        : form.category === 'Gudang'
                          ? 'Kamar Tidur (KT) dan Kamar Mandi (KM) otomatis disembunyikan.'
                          : 'Kamar Tidur (KT) otomatis disembunyikan untuk unit komersial.'}
                    </span>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label
                      htmlFor="prop-land"
                      className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                    >
                      Luas Tanah (m²)
                    </label>
                    <input
                      id="prop-land"
                      type="number"
                      min={10}
                      required
                      value={form.landArea}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, landArea: e.target.value }))
                      }
                      className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                    />
                  </div>

                  {!hideBuildingAndFloors ? (
                    <div>
                      <label
                        htmlFor="prop-building"
                        className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                      >
                        Luas Bangunan (m²)
                      </label>
                      <input
                        id="prop-building"
                        type="number"
                        min={0}
                        value={form.buildingArea}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            buildingArea: e.target.value,
                          }))
                        }
                        className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>
                  ) : null}

                  {!hideBuildingAndFloors ? (
                    <div>
                      <label
                        htmlFor="prop-floors"
                        className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                      >
                        Jumlah Lantai
                      </label>
                      <input
                        id="prop-floors"
                        type="number"
                        min={1}
                        max={50}
                        value={form.floors}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, floors: e.target.value }))
                        }
                        className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>
                  ) : null}

                  {!hideBedrooms ? (
                    <div>
                      <label
                        htmlFor="prop-bedrooms"
                        className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                      >
                        Kamar Tidur (KT)
                      </label>
                      <input
                        id="prop-bedrooms"
                        type="number"
                        min={0}
                        max={20}
                        value={form.bedrooms}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            bedrooms: e.target.value,
                          }))
                        }
                        className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>
                  ) : null}

                  {!hideBathrooms ? (
                    <div>
                      <label
                        htmlFor="prop-bathrooms"
                        className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                      >
                        Kamar Mandi (KM)
                      </label>
                      <input
                        id="prop-bathrooms"
                        type="number"
                        min={0}
                        max={20}
                        value={form.bathrooms}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            bathrooms: e.target.value,
                          }))
                        }
                        className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>
                  ) : null}

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="prop-condition"
                      className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                    >
                      Kondisi Unit
                    </label>
                    <input
                      id="prop-condition"
                      type="text"
                      required
                      value={form.condition}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          condition: e.target.value,
                        }))
                      }
                      placeholder="Contoh: Siap Huni — Semi Furnished"
                      className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                    />
                  </div>
                </div>

                {/* Spesifikasi Khusus Gudang */}
                {form.category === 'Gudang' ? (
                  <div className="p-4 rounded-2xl bg-canvas border border-line-subtle grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="prop-ceiling-height"
                        className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                      >
                        Tinggi Plafon Gudang
                      </label>
                      <input
                        id="prop-ceiling-height"
                        type="text"
                        value={form.ceilingHeight}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            ceilingHeight: e.target.value,
                          }))
                        }
                        placeholder="Contoh: 9m"
                        className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="prop-access-road"
                        className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                      >
                        Akses Kontainer / Jalan
                      </label>
                      <input
                        id="prop-access-road"
                        type="text"
                        value={form.accessRoad}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            accessRoad: e.target.value,
                          }))
                        }
                        placeholder="Contoh: Kontainer 40ft (Row 18m)"
                        className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>
                  </div>
                ) : null}

                {/* Spesifikasi Khusus Kavling */}
                {form.category === 'Kavling' ? (
                  <div className="p-4 rounded-2xl bg-canvas border border-line-subtle grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="prop-dimensions"
                        className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                      >
                        Dimensi Tanah
                      </label>
                      <input
                        id="prop-dimensions"
                        type="text"
                        value={form.dimensions}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            dimensions: e.target.value,
                          }))
                        }
                        placeholder="Contoh: 15×30m"
                        className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="prop-facing"
                        className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                      >
                        Arah Hadap
                      </label>
                      <input
                        id="prop-facing"
                        type="text"
                        value={form.facing}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            facing: e.target.value,
                          }))
                        }
                        placeholder="Contoh: Utara-Timur"
                        className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="prop-shape"
                        className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                      >
                        Bentuk Tanah
                      </label>
                      <input
                        id="prop-shape"
                        type="text"
                        value={form.shape}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            shape: e.target.value,
                          }))
                        }
                        placeholder="Contoh: Kotak Hook"
                        className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                      />
                    </div>
                  </div>
                ) : null}

                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                    <label
                      htmlFor="prop-description"
                      className="block text-[15px] font-semibold text-ink-primary"
                    >
                      Deskripsi Lengkap Unit
                    </label>
                    <button
                      type="button"
                      disabled={draftingAi}
                      onClick={() => void handleGenerateAiDraft()}
                      className="min-h-[44px] px-4 rounded-pill bg-brand-secondary-soft hover:bg-brand-secondary/20 border border-brand-secondary/40 text-brand-secondary-text text-[13px] font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors duration-150"
                    >
                      <AppIcon name="sparkles" size={16} />
                      <span>
                        {draftingAi
                          ? 'Menyusun Draft...'
                          : 'Buat Draft Deskripsi & SEO (AI)'}
                      </span>
                    </button>
                  </div>
                  {aiDraftMessage ? (
                    <p
                      role="status"
                      className="mb-2 p-3 rounded-xl bg-wa-soft text-[var(--status-available-text)] text-[13px] font-semibold flex items-center gap-2"
                    >
                      <AppIcon name="check-circle" size={16} />
                      <span>{aiDraftMessage}</span>
                    </p>
                  ) : null}
                  <textarea
                    id="prop-description"
                    rows={5}
                    required
                    value={form.description}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    placeholder="Jelaskan keunggulan tata ruang, arah hadap, akses jalan, dan kenyamanan lingkungan sekitar..."
                    className="w-full px-4 py-3 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                  />
                  {fieldErrors.description ? (
                    <p className="mt-1 text-[13px] font-semibold text-[var(--danger-primary)]">
                      {fieldErrors.description}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* TAB 4: GALERI FOTO CLOUD (SUPABASE STORAGE) */}
            {activeTab === 'gallery' ? (
              <div className="space-y-4">
                <div className="p-5 rounded-2xl border-2 border-dashed border-line-strong bg-canvas flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-[16px] font-bold text-ink-primary">
                      Unggah Foto Properti ke Cloud Storage
                    </p>
                    <p className="text-[14px] text-ink-muted mt-0.5">
                      Format JPG, PNG, atau WebP (maksimal 5MB per foto). Foto pertama otomatis menjadi Cover utama.
                    </p>
                  </div>

                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handleFileUpload}
                      className="sr-only"
                      id="admin-property-file-upload"
                    />
                    <label
                      htmlFor="admin-property-file-upload"
                      className={`min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors duration-150 ${
                        uploading ? 'opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      <AppIcon name="upload" size={18} />
                      <span>{uploading ? 'Mengunggah...' : 'Pilih & Unggah Foto'}</span>
                    </label>
                  </div>
                </div>

                {uploadError ? (
                  <p
                    role="alert"
                    className="text-[14px] font-semibold text-[var(--danger-primary)] flex items-center gap-1.5"
                  >
                    <AppIcon name="alert-circle" size={16} />
                    <span>{uploadError}</span>
                  </p>
                ) : null}

                {form.images.length === 0 ? (
                  <p className="py-6 text-center text-[15px] text-ink-muted">
                    Belum ada foto diunggah untuk unit ini.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {form.images.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="rounded-2xl border border-line-subtle bg-surface overflow-hidden shadow-card"
                      >
                        <div className="relative aspect-[16/10] bg-surface-subtle">
                          <Image
                            src={url}
                            alt={`Foto properti ${idx + 1}`}
                            fill
                            sizes="320px"
                            className="object-cover"
                          />
                          {idx === 0 ? (
                            <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-pill bg-brand-secondary text-white text-[12px] font-bold">
                              Foto Utama (Cover)
                            </span>
                          ) : null}
                        </div>

                        <div className="p-3 flex items-center justify-between gap-2">
                          {idx > 0 ? (
                            <button
                              type="button"
                              onClick={() => setAsCoverImage(idx)}
                              className="min-h-[40px] px-3 rounded-pill bg-brand-secondary-soft text-brand-secondary-text text-[13px] font-bold"
                            >
                              Jadikan Cover
                            </button>
                          ) : (
                            <span className="text-[13px] font-semibold text-ink-muted">
                              Tampil di Katalog &amp; OG
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            className="min-h-[40px] px-3 rounded-pill border border-line-strong text-ink-secondary hover:border-[var(--danger-primary)] hover:text-[var(--danger-primary)] text-[13px] font-semibold inline-flex items-center gap-1"
                          >
                            <AppIcon name="trash" size={15} />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            {/* TAB 5: KOORDINAT + PREVIEW RADIUS 200M + HOTSPOT TERVERIFIKASI */}
            {activeTab === 'location' ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                  <div>
                    <label
                      htmlFor="prop-lat"
                      className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                    >
                      Latitude
                    </label>
                    <input
                      id="prop-lat"
                      type="text"
                      required
                      value={form.latitude}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, latitude: e.target.value }))
                      }
                      className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prop-lng"
                      className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                    >
                      Longitude
                    </label>
                    <input
                      id="prop-lng"
                      type="text"
                      required
                      value={form.longitude}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          longitude: e.target.value,
                        }))
                      }
                      className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums text-ink-primary focus:border-brand-secondary focus:outline-none"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          latitude: '-6.1072',
                          longitude: '106.7421',
                        }))
                      }
                      className="flex-1 min-h-[48px] px-3 rounded-xl border border-line-strong bg-surface-subtle text-[13px] font-bold text-ink-primary"
                    >
                      Preset PIK 1
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          latitude: '-6.0558',
                          longitude: '106.7064',
                        }))
                      }
                      className="flex-1 min-h-[48px] px-3 rounded-xl border border-line-strong bg-surface-subtle text-[13px] font-bold text-ink-primary"
                    >
                      Preset PIK 2
                    </button>
                  </div>
                </div>

                {/* Preview Peta Radius Privasi ±200m */}
                {hasValidPreviewCoords ? (
                  <div className="h-[280px] rounded-2xl overflow-hidden border border-line-subtle">
                    <InteractiveMap
                      properties={[
                        {
                          id: 'preview-unit',
                          title: form.title || 'Preview Lokasi Unit',
                          slug: form.slug || 'preview',
                          area: form.area,
                          clusterName: form.clusterName || form.area,
                          category: form.category,
                          status: form.status,
                          price: numericPrice || 5_000_000_000,
                          images: form.images,
                          latitude: previewLat,
                          longitude: previewLng,
                        },
                      ]}
                      hotspots={hotspots.filter((h) =>
                        form.hotspotIds.includes(h.id),
                      )}
                      selectedPropertyId="preview-unit"
                      mode="detail"
                      showHotspotFilters={false}
                      initialCenter={[previewLng, previewLat]}
                      initialZoom={14}
                      attributionBottomClass="bottom-2"
                      controlsBottomClass="top-2"
                    />
                  </div>
                ) : null}

                {/* Pilih Hotspot Terverifikasi */}
                <div>
                  <p className="text-[15px] font-semibold text-ink-primary mb-2">
                    Hubungkan Hotspot Terdekat Terverifikasi (Jarak &amp; Waktu Dihitung Otomatis)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {hotspots.map((hs) => {
                      const checked = form.hotspotIds.includes(hs.id);
                      return (
                        <button
                          key={hs.id}
                          type="button"
                          aria-pressed={checked}
                          onClick={() => toggleHotspot(hs.id)}
                          className={`min-h-[52px] px-4 py-2.5 rounded-xl border-[1.5px] text-left flex items-center justify-between gap-2 transition-colors duration-150 ${
                            checked
                              ? 'bg-brand-primary-soft border-brand-primary'
                              : 'bg-surface border-line-subtle hover:border-brand-secondary'
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block text-[14px] font-bold text-ink-primary truncate">
                              {hs.name}
                            </span>
                            <span className="block text-[12px] text-ink-muted">
                              {hs.category} • {hs.area}
                            </span>
                          </span>
                          <AppIcon
                            name={checked ? 'check-circle' : 'plus'}
                            size={18}
                            className={
                              checked
                                ? 'text-brand-primary'
                                : 'text-ink-muted'
                            }
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {/* TAB 6: FASILITAS */}
            {activeTab === 'facilities' ? (
              <div className="space-y-4">
                <p className="text-[15px] font-semibold text-ink-primary">
                  Pilih Fasilitas &amp; Spesifikasi Tambahan (Untuk Gudang/Kavling tambahkan misal Plafon 9m, Dimensi 12×25m, Hadap Utara)
                </p>

                <div className="flex flex-wrap gap-2">
                  {SUGGESTED_FACILITIES.map((fac) => {
                    const active = form.facilities.includes(fac);
                    return (
                      <button
                        key={fac}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleFacility(fac)}
                        className={`min-h-[44px] px-3.5 rounded-pill border text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors duration-150 ${
                          active
                            ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                            : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
                        }`}
                      >
                        <AppIcon name={active ? 'check' : 'plus'} size={16} />
                        <span>{fac}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 max-w-xl pt-2">
                  <input
                    type="text"
                    value={customFacility}
                    onChange={(e) => setCustomFacility(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomFacility();
                      }
                    }}
                    placeholder="Tambah fasilitas kustom, misal: Dimensi 15×30m"
                    className="flex-1 min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addCustomFacility}
                    className="min-h-[48px] px-5 rounded-pill border-[1.5px] border-line-strong bg-surface-subtle hover:border-brand-secondary text-ink-primary text-[14px] font-bold shrink-0"
                  >
                    + Tambah
                  </button>
                </div>

                {form.facilities.length > 0 ? (
                  <div className="pt-2">
                    <p className="text-[13px] font-bold text-ink-muted uppercase tracking-[0.06em] mb-2">
                      Fasilitas Terpilih ({form.facilities.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {form.facilities.map((fac) => (
                        <span
                          key={fac}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-brand-secondary-soft text-brand-secondary-text text-[13px] font-bold"
                        >
                          <span>{fac}</span>
                          <button
                            type="button"
                            onClick={() => toggleFacility(fac)}
                            aria-label={`Hapus ${fac}`}
                            className="hover:text-ink-primary"
                          >
                            <AppIcon name="close" size={14} />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Footer Aksi Formulir */}
            <div className="pt-5 border-t border-line-subtle flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {activeTab !== 'basic' ? (
                  <button
                    type="button"
                    onClick={() => {
                      const idx = FORM_TABS.findIndex((t) => t.id === activeTab);
                      if (idx > 0) setActiveTab(FORM_TABS[idx - 1].id);
                    }}
                    className="min-h-[48px] px-4 rounded-pill border border-line-strong bg-surface text-ink-primary text-[14px] font-semibold inline-flex items-center gap-1.5"
                  >
                    <AppIcon name="arrow-left" size={16} />
                    <span>Tab Sebelumnya</span>
                  </button>
                ) : null}

                {activeTab !== 'facilities' ? (
                  <button
                    type="button"
                    onClick={() => {
                      const idx = FORM_TABS.findIndex((t) => t.id === activeTab);
                      if (idx < FORM_TABS.length - 1) {
                        setActiveTab(FORM_TABS[idx + 1].id);
                      }
                    }}
                    className="min-h-[48px] px-4 rounded-pill border border-line-strong bg-surface text-ink-primary text-[14px] font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Tab Berikutnya</span>
                    <AppIcon name="arrow-right" size={16} />
                  </button>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="min-h-[52px] px-7 rounded-pill bg-brand-primary hover:bg-brand-primary-hover disabled:bg-surface-subtle disabled:text-ink-muted text-ink-inverse text-[16px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
              >
                <AppIcon name="check" size={20} />
                <span>
                  {saving
                    ? 'Menyimpan Properti...'
                    : editingId
                      ? 'Simpan Perubahan Unit'
                      : 'Terbitkan Properti'}
                </span>
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {/* Filter & Pencarian Tabel Inventaris */}
      <div className="bg-surface rounded-[22px] border border-line-subtle shadow-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <AppIcon
            name="search"
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari judul, cluster, atau area..."
            className="w-full min-h-[46px] pl-10 pr-4 rounded-sm bg-canvas border border-line-strong text-[15px] text-ink-primary focus:bg-surface focus:border-brand-secondary focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {['all', ...PROPERTY_CATEGORIES].map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[42px] px-3.5 rounded-pill border text-[13px] font-semibold shrink-0 ${
                  active
                    ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                    : 'bg-surface border-line-subtle text-ink-secondary hover:border-brand-secondary'
                }`}
              >
                {cat === 'all' ? 'Semua' : cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tabel Daftar Properti */}
      <section className="bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left border-collapse">
            <thead>
              <tr className="bg-surface-subtle border-b border-line-subtle text-[13px] font-extrabold uppercase tracking-[0.05em] text-ink-secondary">
                <th className="p-4">Unit Properti</th>
                <th className="p-4">Area &amp; Kategori</th>
                <th className="p-4">Harga</th>
                <th className="p-4">Status</th>
                <th className="p-4">PIC &amp; Aktivitas</th>
                <th className="p-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle text-[14px]">
              {filteredProperties.map((row) => (
                <tr key={row.id} className="hover:bg-canvas/60 transition-colors duration-150">
                  <td className="p-4">
                    <div className="flex items-center gap-3 min-w-[260px]">
                      <div className="relative w-16 h-12 rounded-lg overflow-hidden bg-surface-subtle shrink-0">
                        {row.images[0] ? (
                          <Image
                            src={row.images[0]}
                            alt={row.title}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-ink-muted">
                            <AppIcon name="home" size={18} />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[15px] font-bold text-ink-primary line-clamp-1">
                          {row.title}
                        </p>
                        <p className="text-[12px] text-ink-muted truncate">
                          {row.clusterName} • LT {row.landArea} m²
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="p-4 whitespace-nowrap">
                    <span className="font-bold text-ink-primary">{row.area}</span>
                    <span className="block text-[12px] font-semibold text-brand-secondary-text">
                      {row.category}
                    </span>
                  </td>

                  <td className="p-4 whitespace-nowrap font-bold text-ink-primary tabular-nums">
                    {formatRupiahHuman(row.price)}
                  </td>

                  <td className="p-4 whitespace-nowrap">
                    <StatusBadge status={row.status} />
                  </td>

                  <td className="p-4 whitespace-nowrap">
                    <p className="font-semibold text-ink-primary">
                      {row.agent?.name ?? '—'}
                    </p>
                    <p className="text-[12px] text-ink-muted tabular-nums">
                      {row.leadCount} lead • {row.surveyCount} survei
                    </p>
                  </td>

                  <td className="p-4 whitespace-nowrap text-right">
                    <div className="inline-flex items-center gap-2">
                      {row.status === 'Tersedia' ? (
                        <button
                          type="button"
                          onClick={() => void handleOpenMatches(row)}
                          className="min-h-[44px] px-3.5 rounded-pill bg-brand-secondary-soft hover:bg-brand-secondary/20 border border-brand-secondary/35 text-brand-secondary-text text-[13px] font-bold inline-flex items-center gap-1.5 transition-colors duration-150"
                        >
                          <AppIcon name="users" size={15} />
                          <span>Cari Prospek Cocok</span>
                        </button>
                      ) : null}

                      <Link
                        href={`/properti/${row.slug}`}
                        target="_blank"
                        aria-label={`Lihat ${row.title} di web publik`}
                        className="min-h-[44px] px-3 rounded-pill border border-line-subtle bg-surface hover:border-brand-secondary text-ink-secondary text-[13px] font-semibold inline-flex items-center gap-1"
                      >
                        <AppIcon name="eye" size={15} />
                        <span>Lihat</span>
                      </Link>

                      <button
                        type="button"
                        onClick={() => openEditForm(row)}
                        className="min-h-[40px] px-3.5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[13px] font-semibold inline-flex items-center gap-1"
                      >
                        <AppIcon name="sliders" size={15} />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        disabled={deletingId === row.id}
                        onClick={() => void handleDeleteProperty(row)}
                        className="min-h-[40px] px-3 rounded-pill border border-line-strong hover:border-[var(--danger-primary)] hover:text-[var(--danger-primary)] text-ink-secondary text-[13px] font-semibold inline-flex items-center gap-1"
                      >
                        <AppIcon name="trash" size={15} />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Auto-Matching Prospek Cocok */}
      {matchModalProperty ? (
        <div className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <button
            type="button"
            aria-label="Tutup daftar prospek cocok"
            onClick={() => setMatchModalProperty(null)}
            className="fixed inset-0 bg-[#171512]/55 backdrop-blur-[2px]"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Prospek Cocok untuk ${matchModalProperty.title}`}
            className="relative z-10 w-full sm:max-w-2xl max-h-[90dvh] bg-surface rounded-t-[24px] sm:rounded-[24px] shadow-floating flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 bg-brand-primary text-ink-inverse flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#E3C19C]">
                  Auto-Matching Listing &rarr; Prospek Lama
                </p>
                <h2 className="mt-1 text-[20px] font-extrabold leading-snug truncate">
                  {matchModalProperty.title}
                </h2>
                <p className="text-[13px] text-white/80 tabular-nums">
                  {matchModalProperty.area} • {matchModalProperty.category} •{' '}
                  {formatRupiahHuman(matchModalProperty.price)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMatchModalProperty(null)}
                className="min-h-[44px] px-3.5 rounded-pill bg-white/15 hover:bg-white/25 text-white text-[14px] font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <AppIcon name="close" size={16} />
                <span>Tutup</span>
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 pb-[calc(20px+env(safe-area-inset-bottom))]">
              <p className="p-3.5 rounded-xl bg-surface-subtle text-[13px] text-ink-secondary flex items-start gap-2">
                <AppIcon
                  name="shield-check"
                  size={18}
                  className="text-brand-secondary-text mt-0.5 shrink-0"
                />
                <span>
                  Hanya menampilkan kontak <strong>Filter Tersimpan</strong> &amp; <strong>Favorit Unit Terjual</strong> yang telah menyetujui izin promosi (<code>promoOptIn = true</code>), serta <strong>Lead CRM Aktif</strong>.
                </span>
              </p>

              {matchesError ? (
                <p
                  role="alert"
                  className="p-4 rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[14px] font-semibold text-[var(--danger-primary)]"
                >
                  {matchesError}
                </p>
              ) : matchesLoading ? (
                <div className="space-y-3">
                  <div className="h-24 rounded-2xl bg-surface-subtle animate-pulse" />
                  <div className="h-24 rounded-2xl bg-surface-subtle animate-pulse" />
                </div>
              ) : matchedProspects.length === 0 ? (
                <div className="p-8 rounded-2xl bg-canvas border border-dashed border-line-strong text-center space-y-2">
                  <p className="text-[17px] font-bold text-ink-primary">
                    Belum Ada Prospek Lama yang Cocok
                  </p>
                  <p className="text-[14px] text-ink-muted max-w-md mx-auto">
                    Belum ditemukan filter tersimpan (opt-in), favorit unit terjual serupa (opt-in), atau lead CRM aktif yang sesuai kriteria area, kategori, dan budget &plusmn;15% unit ini.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-[14px] font-bold text-ink-primary tabular-nums">
                    Ditemukan {matchedProspects.length} Prospek Siap Disapa:
                  </p>

                  {matchedProspects.map((prospect) => (
                    <article
                      key={prospect.key}
                      className="p-4 rounded-2xl bg-canvas border border-line-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[17px] font-bold text-ink-primary">
                            {prospect.name}
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-pill bg-brand-primary text-ink-inverse text-[12px] font-bold tabular-nums">
                            Skor {prospect.matchScore}%
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {prospect.sources.map((src) => (
                            <span
                              key={src}
                              className="px-2.5 py-1 rounded-sm bg-brand-secondary-soft text-brand-secondary-text text-[12px] font-bold"
                            >
                              {src}
                            </span>
                          ))}
                        </div>

                        <ul className="space-y-1 text-[13px] text-ink-secondary">
                          {prospect.matchReasons.map((reason, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <AppIcon
                                name="check"
                                size={15}
                                className="text-[var(--status-available-text)] mt-0.5 shrink-0"
                              />
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <a
                        href={prospect.waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[48px] px-5 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[14px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150"
                      >
                        <AppIcon name="whatsapp" size={18} />
                        <span>Sapa via WhatsApp</span>
                      </a>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
