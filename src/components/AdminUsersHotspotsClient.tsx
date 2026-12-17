'use client';

import { useMemo, useState } from 'react';
import { AppIcon } from '@/components/AppIcon';
import {
  HOTSPOT_CATEGORIES,
  type HotspotCategory,
} from '@/lib/crm-validators';
import { buildWhatsAppUrl } from '@/lib/format';
import { PROPERTY_AREAS, type PropertyArea } from '@/lib/properties';

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  promoOptIn: boolean;
  createdAt: string;
  surveyCount: number;
  favoriteCount: number;
}

export interface AdminHotspotItem {
  id: string;
  name: string;
  category: string;
  area: string;
  latitude: number;
  longitude: number;
  propertyCount: number;
}

export interface AdminUsersHotspotsClientProps {
  currentUserId: string;
  initialUsers: AdminUserItem[];
  initialHotspots: AdminHotspotItem[];
}

export function AdminUsersHotspotsClient({
  currentUserId,
  initialUsers,
  initialHotspots,
}: AdminUsersHotspotsClientProps) {
  const [activeTab, setActiveTab] = useState<'users' | 'hotspots'>('users');
  const [users, setUsers] = useState<AdminUserItem[]>(initialUsers);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [onlyOptIn, setOnlyOptIn] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userNotice, setUserNotice] = useState<string | null>(null);
  const [userError, setUserError] = useState<string | null>(null);

  // Modal Tambah / Edit Agen
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AdminUserItem | null>(null);
  const [agentName, setAgentName] = useState('');
  const [agentEmail, setAgentEmail] = useState('');
  const [agentPhone, setAgentPhone] = useState('');
  const [agentPassword, setAgentPassword] = useState('');
  const [showAgentPassword, setShowAgentPassword] = useState(false);
  const [savingAgent, setSavingAgent] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Modal Reset Sandi oleh Admin (sandi sementara ditampilkan 1x saja)
  const [resetTarget, setResetTarget] = useState<AdminUserItem | null>(null);
  const [customResetPassword, setCustomResetPassword] = useState('');
  const [resettingPw, setResettingPw] = useState(false);
  const [resetResult, setResetResult] = useState<{
    userName: string;
    userEmail: string;
    temporaryPassword: string;
  } | null>(null);
  const [copiedTempPw, setCopiedTempPw] = useState(false);

  // State Hotspot
  const [hotspots, setHotspots] = useState<AdminHotspotItem[]>(initialHotspots);
  const [hsName, setHsName] = useState('');
  const [hsCategory, setHsCategory] =
    useState<HotspotCategory>('Mal & Kuliner');
  const [hsArea, setHsArea] = useState<PropertyArea>('PIK 2');
  const [hsLat, setHsLat] = useState('-6.0540');
  const [hsLng, setHsLng] = useState('106.7050');
  const [hsSaving, setHsSaving] = useState(false);
  const [hsError, setHsError] = useState<string | null>(null);
  const [hsNotice, setHsNotice] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (onlyOptIn && !u.promoOptIn) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone?.includes(q) ?? false)
      );
    });
  }, [onlyOptIn, roleFilter, userSearch, users]);

  const optInCount = useMemo(
    () => users.filter((u) => u.promoOptIn).length,
    [users],
  );

  const openCreateAgentModal = () => {
    setEditingAgent(null);
    setAgentName('');
    setAgentEmail('');
    setAgentPhone('');
    setAgentPassword('');
    setShowAgentPassword(false);
    setUserError(null);
    setAgentModalOpen(true);
  };

  const openEditAgentModal = (user: AdminUserItem) => {
    setEditingAgent(user);
    setAgentName(user.name);
    setAgentEmail(user.email);
    setAgentPhone(user.phone ?? '');
    setAgentPassword('');
    setShowAgentPassword(false);
    setUserError(null);
    setAgentModalOpen(true);
  };

  const handleSaveAgent = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingAgent) return;

    setSavingAgent(true);
    setUserError(null);
    setUserNotice(null);

    try {
      const endpoint = editingAgent
        ? `/api/admin/users/${editingAgent.id}`
        : '/api/admin/users';
      const method = editingAgent ? 'PATCH' : 'POST';

      const payload = editingAgent
        ? {
            name: agentName,
            phone: agentPhone,
            password: agentPassword || undefined,
          }
        : {
            name: agentName,
            email: agentEmail,
            phone: agentPhone,
            password: agentPassword,
          };

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await res.json();

      if (!res.ok) {
        setUserError(result?.error || 'Gagal menyimpan data akun agen.');
        return;
      }

      const saved = result.data as AdminUserItem;
      setUsers((prev) =>
        editingAgent
          ? prev.map((item) => (item.id === editingAgent.id ? saved : item))
          : [saved, ...prev],
      );
      setAgentModalOpen(false);
      setUserNotice(result.message || 'Data akun berhasil disimpan.');
    } catch {
      setUserError('Gangguan koneksi saat menyimpan akun agen.');
    } finally {
      setSavingAgent(false);
    }
  };

  const openResetPasswordModal = (target: AdminUserItem) => {
    setResetTarget(target);
    setCustomResetPassword('');
    setResetResult(null);
    setCopiedTempPw(false);
    setUserError(null);
  };

  const handleConfirmAdminResetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!resetTarget || resettingPw) return;

    setResettingPw(true);
    setUserError(null);

    try {
      const res = await fetch(`/api/admin/users/${resetTarget.id}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: customResetPassword.trim() || undefined,
        }),
      });
      const payload = await res.json();

      if (!res.ok || !payload?.data?.temporaryPassword) {
        setUserError(payload?.error || 'Gagal mereset kata sandi pengguna.');
        return;
      }

      setResetResult({
        userName: payload.data.userName,
        userEmail: payload.data.userEmail,
        temporaryPassword: payload.data.temporaryPassword,
      });
      setUserNotice(
        payload.message || `Kata sandi "${resetTarget.name}" berhasil direset.`,
      );
    } catch {
      setUserError('Gangguan koneksi saat mereset kata sandi.');
    } finally {
      setResettingPw(false);
    }
  };

  const handleCopyTempPassword = async () => {
    if (!resetResult) return;
    try {
      await navigator.clipboard.writeText(resetResult.temporaryPassword);
      setCopiedTempPw(true);
    } catch {
      setCopiedTempPw(false);
    }
  };

  const handleDeleteUser = async (target: AdminUserItem) => {
    if (busyUserId || target.id === currentUserId) return;
    if (
      !window.confirm(
        `Hapus akun ${target.role} "${target.name}" (${target.email})? Unit & prospek yang terhubung tetap aman (PIC menjadi kosong).`,
      )
    ) {
      return;
    }

    setBusyUserId(target.id);
    setUserError(null);
    try {
      const res = await fetch(`/api/admin/users/${target.id}`, {
        method: 'DELETE',
      });
      const result = await res.json();
      if (!res.ok) {
        setUserError(result?.error || 'Gagal menghapus akun.');
        return;
      }
      setUsers((prev) => prev.filter((item) => item.id !== target.id));
      setUserNotice(result.message || `Akun "${target.name}" telah dihapus.`);
    } catch {
      setUserError('Gangguan koneksi saat menghapus akun.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCreateHotspot = async (event: React.FormEvent) => {
    event.preventDefault();
    if (hsSaving) return;

    setHsSaving(true);
    setHsError(null);
    setHsNotice(null);

    try {
      const res = await fetch('/api/admin/hotspots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: hsName,
          category: hsCategory,
          area: hsArea,
          latitude: Number(hsLat),
          longitude: Number(hsLng),
        }),
      });
      const result = await res.json();
      if (!res.ok) {
        setHsError(result?.error || 'Gagal menambahkan hotspot.');
        return;
      }

      setHotspots((prev) => [...prev, result.data as AdminHotspotItem]);
      setHsName('');
      setHsNotice(result.message || 'Hotspot baru berhasil ditambahkan.');
    } catch {
      setHsError('Gangguan koneksi saat menyimpan hotspot.');
    } finally {
      setHsSaving(false);
    }
  };

  const handleDeleteHotspot = async (hs: AdminHotspotItem) => {
    if (!window.confirm(`Hapus hotspot "${hs.name}" (${hs.area})?`)) return;

    const res = await fetch(`/api/admin/hotspots/${hs.id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setHotspots((prev) => prev.filter((item) => item.id !== hs.id));
      setHsNotice(`Hotspot "${hs.name}" telah dihapus.`);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-brand-secondary-text">
            Data Master, Akun Agen &amp; Kepatuhan Promosi
          </p>
          <h1 className="mt-1 text-[26px] sm:text-[32px] font-extrabold text-ink-primary leading-tight">
            Pengguna, Agen &amp; Hotspot Terverifikasi
          </h1>
          <p className="mt-1 text-[16px] text-ink-secondary">
            Kelola akun agen properti, unduh kontak opt-in promosi, serta atur titik fasilitas publik peta PIK 1 &amp; PIK 2.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/api/admin/users/export-promo"
            className="min-h-[48px] px-5 rounded-pill border-[1.5px] border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
          >
            <AppIcon name="download" size={18} />
            <span>Unduh CSV Kontak Promo (Opt-In)</span>
          </a>

          <button
            type="button"
            onClick={openCreateAgentModal}
            className="min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
          >
            <AppIcon name="plus" size={20} />
            <span>Tambah Agen</span>
          </button>
        </div>
      </header>

      {/* Tab Switcher */}
      <div
        role="tablist"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'users'}
          onClick={() => setActiveTab('users')}
          className={`min-h-[54px] px-5 rounded-2xl border-[1.5px] text-[15px] font-bold flex items-center justify-between gap-2 transition-colors duration-150 ${
            activeTab === 'users'
              ? 'bg-brand-primary border-brand-primary text-ink-inverse shadow-card'
              : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <AppIcon name="users" size={20} />
            <span>Pengguna &amp; Agen ({optInCount} Opt-In)</span>
          </span>
          <span className="tabular-nums text-[13px] opacity-85">
            {users.length} total
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'hotspots'}
          onClick={() => setActiveTab('hotspots')}
          className={`min-h-[54px] px-5 rounded-2xl border-[1.5px] text-[15px] font-bold flex items-center justify-between gap-2 transition-colors duration-150 ${
            activeTab === 'hotspots'
              ? 'bg-brand-primary border-brand-primary text-ink-inverse shadow-card'
              : 'bg-surface border-line-strong text-ink-primary hover:border-brand-secondary'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <AppIcon name="map-pin" size={20} />
            <span>Hotspot Peta Terverifikasi</span>
          </span>
          <span className="tabular-nums text-[13px] opacity-85">
            {hotspots.length} titik
          </span>
        </button>
      </div>

      {/* TAB 1: PENGGUNA, AGEN & OPT-IN PROMOSI */}
      {activeTab === 'users' ? (
        <div className="space-y-4">
          <div className="bg-surface rounded-[20px] border border-line-subtle shadow-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <AppIcon
                  name="search"
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
                />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari nama, email, atau nomor WA..."
                  className="w-full min-h-[48px] pl-10 pr-4 rounded-sm bg-canvas border border-line-strong text-[16px]"
                />
              </div>

              <div className="inline-flex items-center gap-1.5">
                {(['all', 'agen', 'customer', 'admin'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`min-h-[48px] px-4 rounded-pill border text-[14px] font-semibold capitalize ${
                      roleFilter === r
                        ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                        : 'bg-surface border-line-subtle text-ink-secondary hover:border-brand-secondary'
                    }`}
                  >
                    {r === 'all' ? 'Semua Role' : r}
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-pressed={onlyOptIn}
                onClick={() => setOnlyOptIn((prev) => !prev)}
                className={`min-h-[48px] px-4 rounded-pill border-[1.5px] text-[14px] font-bold inline-flex items-center gap-1.5 ${
                  onlyOptIn
                    ? 'bg-brand-secondary border-brand-secondary text-white'
                    : 'bg-surface border-line-strong text-ink-primary'
                }`}
              >
                <AppIcon name="check-circle" size={16} />
                <span>Hanya Opt-In Promosi ({optInCount})</span>
              </button>
            </div>
          </div>

          {userNotice ? (
            <div
              role="status"
              className="rounded-xl bg-wa-soft border border-wa/35 text-[var(--status-available-text)] px-4 py-3 text-[14px] font-semibold flex items-center justify-between gap-3"
            >
              <span>{userNotice}</span>
              <button
                type="button"
                onClick={() => setUserNotice(null)}
                aria-label="Tutup pesan"
                className="min-w-[36px] min-h-[36px] rounded-full hover:bg-wa/15 flex items-center justify-center"
              >
                <AppIcon name="close" size={16} />
              </button>
            </div>
          ) : null}

          {userError && !agentModalOpen ? (
            <p
              role="alert"
              className="rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[var(--danger-primary)] px-4 py-3 text-[14px] font-semibold"
            >
              {userError}
            </p>
          ) : null}

          <section className="bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left border-collapse">
                <thead>
                  <tr className="bg-surface-subtle border-b border-line-subtle text-[13px] font-extrabold uppercase tracking-[0.05em] text-ink-secondary">
                    <th className="p-4">Nama &amp; Email</th>
                    <th className="p-4">Role</th>
                    <th className="p-4">Izin Promosi (Opt-In)</th>
                    <th className="p-4">Aktivitas</th>
                    <th className="p-4 text-right">Aksi &amp; Kontak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle text-[14px]">
                  {filteredUsers.map((u) => {
                    const isSelf = u.id === currentUserId;
                    return (
                      <tr key={u.id} className="hover:bg-canvas/60">
                        <td className="p-4">
                          <p className="font-bold text-ink-primary">
                            {u.name}
                            {isSelf ? (
                              <span className="ml-2 px-2 py-0.5 rounded-sm bg-brand-primary-soft text-brand-primary text-[11px] font-bold">
                                Anda
                              </span>
                            ) : null}
                          </p>
                          <p className="text-[13px] text-ink-muted">{u.email}</p>
                        </td>
                        <td className="p-4 capitalize font-semibold text-ink-secondary">
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-sm text-[12px] font-bold ${
                              u.role === 'admin'
                                ? 'bg-brand-primary text-ink-inverse'
                                : u.role === 'agen'
                                  ? 'bg-brand-secondary-soft text-brand-secondary-text'
                                  : 'bg-surface-subtle text-ink-secondary'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="p-4">
                          {u.promoOptIn ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-sm bg-[var(--status-available-bg)] text-[var(--status-available-text)] text-[12px] font-bold">
                              <AppIcon name="check-circle" size={14} />
                              <span>Setuju Promo</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-sm bg-surface-subtle text-ink-muted text-[12px] font-bold">
                              <span>Tidak Opt-In</span>
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-[13px] text-ink-secondary tabular-nums">
                          {u.favoriteCount} favorit • {u.surveyCount} survei
                        </td>
                        <td className="p-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {u.phone ? (
                              <a
                                href={buildWhatsAppUrl(u.phone)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[44px] px-3.5 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[13px] font-semibold inline-flex items-center gap-1.5 tabular-nums"
                              >
                                <AppIcon name="whatsapp" size={16} />
                                <span>WA</span>
                              </a>
                            ) : null}

                            {!isSelf ? (
                              <button
                                type="button"
                                onClick={() => openResetPasswordModal(u)}
                                className="min-h-[44px] px-3.5 rounded-pill border border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[13px] font-semibold inline-flex items-center gap-1.5"
                              >
                                <AppIcon name="shield-check" size={15} />
                                <span>Reset Sandi</span>
                              </button>
                            ) : null}

                            {u.role === 'agen' ? (
                              <button
                                type="button"
                                onClick={() => openEditAgentModal(u)}
                                className="min-h-[44px] px-3.5 rounded-pill border border-line-strong bg-surface hover:border-brand-secondary text-ink-primary text-[13px] font-semibold inline-flex items-center gap-1.5"
                              >
                                <AppIcon name="edit" size={15} />
                                <span>Edit</span>
                              </button>
                            ) : null}

                            {u.role === 'agen' && !isSelf ? (
                              <button
                                type="button"
                                disabled={busyUserId === u.id}
                                onClick={() => void handleDeleteUser(u)}
                                className="min-h-[44px] px-3.5 rounded-pill border border-line-strong hover:border-[var(--danger-primary)] hover:text-[var(--danger-primary)] text-ink-secondary text-[13px] font-semibold inline-flex items-center gap-1.5"
                              >
                                <AppIcon name="trash" size={15} />
                                <span>Hapus</span>
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        /* TAB 2: MANAJEMEN HOTSPOT TERVERIFIKASI */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateHotspot}
            className="xl:col-span-5 bg-surface rounded-[24px] border border-line-subtle shadow-card p-5 sm:p-6 space-y-4"
          >
            <h2 className="text-[20px] font-bold text-ink-primary">
              Tambah Hotspot Peta Baru
            </h2>

            {hsError ? (
              <p
                role="alert"
                className="p-3 rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[13px] font-semibold text-[var(--danger-primary)]"
              >
                {hsError}
              </p>
            ) : null}

            {hsNotice ? (
              <p
                role="status"
                className="p-3 rounded-xl bg-wa-soft text-[var(--status-available-text)] text-[13px] font-semibold"
              >
                {hsNotice}
              </p>
            ) : null}

            <div>
              <label
                htmlFor="hs-name"
                className="block text-[15px] font-semibold text-ink-primary mb-1"
              >
                Nama Lokasi / Fasilitas
              </label>
              <input
                id="hs-name"
                type="text"
                required
                value={hsName}
                onChange={(e) => setHsName(e.target.value)}
                placeholder="Contoh: Pantjoran PIK / Sekolah Bina Bangsa"
                className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="hs-cat"
                  className="block text-[15px] font-semibold text-ink-primary mb-1"
                >
                  Kategori
                </label>
                <select
                  id="hs-cat"
                  value={hsCategory}
                  onChange={(e) =>
                    setHsCategory(e.target.value as HotspotCategory)
                  }
                  className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px]"
                >
                  {HOTSPOT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="hs-area"
                  className="block text-[15px] font-semibold text-ink-primary mb-1"
                >
                  Kawasan
                </label>
                <select
                  id="hs-area"
                  value={hsArea}
                  onChange={(e) => setHsArea(e.target.value as PropertyArea)}
                  className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px]"
                >
                  {PROPERTY_AREAS.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="hs-lat"
                  className="block text-[15px] font-semibold text-ink-primary mb-1"
                >
                  Latitude
                </label>
                <input
                  id="hs-lat"
                  type="text"
                  required
                  value={hsLat}
                  onChange={(e) => setHsLat(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px] tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="hs-lng"
                  className="block text-[15px] font-semibold text-ink-primary mb-1"
                >
                  Longitude
                </label>
                <input
                  id="hs-lng"
                  type="text"
                  required
                  value={hsLng}
                  onChange={(e) => setHsLng(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px] tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={hsSaving}
              className="w-full min-h-[50px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <AppIcon name="plus" size={18} />
              <span>{hsSaving ? 'Menyimpan...' : 'Simpan Hotspot'}</span>
            </button>
          </form>

          <section className="xl:col-span-7 bg-surface rounded-[24px] border border-line-subtle shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left border-collapse">
                <thead>
                  <tr className="bg-surface-subtle border-b border-line-subtle text-[13px] font-extrabold uppercase tracking-[0.05em] text-ink-secondary">
                    <th className="p-4">Hotspot</th>
                    <th className="p-4">Kategori &amp; Area</th>
                    <th className="p-4">Koordinat</th>
                    <th className="p-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle text-[14px]">
                  {hotspots.map((hs) => (
                    <tr key={hs.id} className="hover:bg-canvas/60">
                      <td className="p-4">
                        <p className="font-bold text-ink-primary">{hs.name}</p>
                        <p className="text-[12px] text-ink-muted tabular-nums">
                          Terhubung ke {hs.propertyCount} unit
                        </p>
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        <span className="font-semibold text-brand-secondary-text">
                          {hs.category}
                        </span>
                        <span className="block text-[12px] font-bold text-ink-primary">
                          {hs.area}
                        </span>
                      </td>
                      <td className="p-4 text-[12px] font-mono text-ink-muted whitespace-nowrap">
                        {hs.latitude.toFixed(4)}, {hs.longitude.toFixed(4)}
                      </td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteHotspot(hs)}
                          className="min-h-[44px] px-3.5 rounded-pill border border-line-strong hover:border-[var(--danger-primary)] hover:text-[var(--danger-primary)] text-ink-secondary text-[13px] font-semibold inline-flex items-center gap-1"
                        >
                          <AppIcon name="trash" size={15} />
                          <span>Hapus</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Modal Tambah / Edit Akun Agen */}
      {agentModalOpen ? (
        <div className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <button
            type="button"
            aria-label="Tutup form akun agen"
            onClick={() => setAgentModalOpen(false)}
            className="fixed inset-0 bg-[#171512]/55 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleSaveAgent}
            role="dialog"
            aria-modal="true"
            aria-label={editingAgent ? 'Edit Akun Agen' : 'Tambah Akun Agen'}
            className="relative z-10 w-full sm:max-w-lg bg-surface rounded-t-[24px] sm:rounded-[24px] shadow-floating p-5 sm:p-6 space-y-4 pb-[calc(20px+env(safe-area-inset-bottom))]"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-line-subtle">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text">
                  {editingAgent ? 'Perbarui Akun Agen' : 'Akun Tim Penjualan Baru'}
                </p>
                <h2 className="text-[20px] font-bold text-ink-primary">
                  {editingAgent ? editingAgent.name : 'Tambah Akun Agen'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAgentModalOpen(false)}
                className="min-h-[44px] px-4 rounded-pill border border-line-strong text-[14px] font-semibold"
              >
                Tutup
              </button>
            </div>

            {userError ? (
              <p
                role="alert"
                className="p-3 rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[14px] font-semibold text-[var(--danger-primary)]"
              >
                {userError}
              </p>
            ) : null}

            <div>
              <label
                htmlFor="agent-name"
                className="block text-[15px] font-semibold text-ink-primary mb-1"
              >
                Nama Lengkap Agen
              </label>
              <input
                id="agent-name"
                type="text"
                required
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                placeholder="Contoh: Reza Pratama"
                className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px]"
              />
            </div>

            <div>
              <label
                htmlFor="agent-email"
                className="block text-[15px] font-semibold text-ink-primary mb-1"
              >
                Email Login Agen
              </label>
              <input
                id="agent-email"
                type="email"
                required
                disabled={Boolean(editingAgent)}
                value={agentEmail}
                onChange={(e) => setAgentEmail(e.target.value)}
                placeholder="agen@oxanoble.id"
                className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong disabled:bg-surface-subtle disabled:text-ink-muted text-[16px]"
              />
            </div>

            <div>
              <label
                htmlFor="agent-phone"
                className="block text-[15px] font-semibold text-ink-primary mb-1"
              >
                Nomor WhatsApp Agen
              </label>
              <input
                id="agent-phone"
                type="tel"
                value={agentPhone}
                onChange={(e) => setAgentPhone(e.target.value)}
                placeholder="Contoh: 08118880203"
                className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="agent-password"
                className="block text-[15px] font-semibold text-ink-primary mb-1"
              >
                {editingAgent
                  ? 'Kata Sandi Baru (Kosongkan jika tidak diubah)'
                  : 'Kata Sandi Awal (Minimal 8 karakter)'}
              </label>
              <div className="relative">
                <input
                  id="agent-password"
                  type={showAgentPassword ? 'text' : 'password'}
                  required={!editingAgent}
                  value={agentPassword}
                  onChange={(e) => setAgentPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full min-h-[48px] pl-4 pr-[132px] rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px]"
                />
                <button
                  type="button"
                  onClick={() => setShowAgentPassword((prev) => !prev)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] px-2.5 rounded-lg hover:bg-brand-secondary-soft text-[13px] font-semibold text-brand-secondary-text inline-flex items-center gap-1"
                >
                  <AppIcon
                    name={showAgentPassword ? 'eye-off' : 'eye'}
                    size={16}
                  />
                  <span>{showAgentPassword ? 'Sembunyikan' : 'Tampilkan'}</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingAgent}
              className="w-full min-h-[52px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover disabled:bg-surface-subtle disabled:text-ink-muted text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <AppIcon name="check" size={18} />
              <span>
                {savingAgent
                  ? 'Menyimpan...'
                  : editingAgent
                    ? 'Simpan Perubahan Agen'
                    : 'Buat Akun Agen'}
              </span>
            </button>
          </form>
        </div>
      ) : null}

      {/* Modal Reset Kata Sandi oleh Admin (Sandi sementara hanya tampil 1x) */}
      {resetTarget ? (
        <div className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <button
            type="button"
            aria-label="Tutup modal reset sandi"
            onClick={() => setResetTarget(null)}
            className="fixed inset-0 bg-[#171512]/55 backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reset Kata Sandi Pengguna"
            className="relative z-10 w-full sm:max-w-lg bg-surface rounded-t-[24px] sm:rounded-[24px] shadow-floating p-5 sm:p-6 space-y-4 pb-[calc(20px+env(safe-area-inset-bottom))]"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-line-subtle">
              <div className="min-w-0">
                <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-brand-secondary-text">
                  Keamanan Akun &amp; Revokasi Sesi
                </p>
                <h2 className="text-[20px] font-bold text-ink-primary truncate">
                  Reset Sandi: {resetTarget.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="min-h-[44px] px-4 rounded-pill border border-line-strong text-[14px] font-semibold shrink-0"
              >
                Tutup
              </button>
            </div>

            {resetResult ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-brand-secondary-soft border border-brand-secondary/40 space-y-2">
                  <p className="text-[14px] font-bold text-brand-secondary-text">
                    Sandi Sementara (Hanya Ditampilkan Satu Kali)
                  </p>
                  <p className="text-[22px] font-mono font-extrabold text-ink-primary tracking-wider break-all select-all">
                    {resetResult.temporaryPassword}
                  </p>
                  <p className="text-[13px] text-ink-secondary">
                    Sandi ini tidak disimpan dalam bentuk teks biasa. Salin dan kirimkan secara privat kepada <strong>{resetResult.userName}</strong> ({resetResult.userEmail}). Seluruh sesi lama akun ini telah dicabut.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyTempPassword()}
                    className="flex-1 min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <AppIcon name={copiedTempPw ? 'check' : 'shield-check'} size={18} />
                    <span>{copiedTempPw ? 'Tersalin ke Clipboard' : 'Salin Sandi Sementara'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="min-h-[48px] px-5 rounded-pill border-[1.5px] border-line-strong bg-surface text-ink-primary text-[15px] font-semibold"
                  >
                    Selesai
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConfirmAdminResetPassword} className="space-y-4">
                {userError ? (
                  <p
                    role="alert"
                    className="p-3 rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[14px] font-semibold text-[var(--danger-primary)]"
                  >
                    {userError}
                  </p>
                ) : null}

                <p className="text-[15px] text-ink-secondary leading-relaxed">
                  Tindakan ini akan mengganti kata sandi <strong>{resetTarget.email}</strong>, mencabut seluruh sesi login aktif akun tersebut, dan tercatat di Riwayat Audit Keamanan.
                </p>

                <div>
                  <label
                    htmlFor="admin-temp-pw"
                    className="block text-[15px] font-semibold text-ink-primary mb-1.5"
                  >
                    Sandi Sementara Kustom{' '}
                    <span className="font-normal text-ink-muted">(Kosongkan untuk generate otomatis aman)</span>
                  </label>
                  <input
                    id="admin-temp-pw"
                    type="text"
                    value={customResetPassword}
                    onChange={(e) => setCustomResetPassword(e.target.value)}
                    placeholder="Kosongkan agar sistem membuat sandi acak 12 karakter"
                    className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={resettingPw}
                  className="w-full min-h-[52px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover disabled:bg-surface-subtle disabled:text-ink-muted text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2"
                >
                  <AppIcon name="shield-check" size={18} />
                  <span>
                    {resettingPw
                      ? 'Mereset Kata Sandi...'
                      : 'Reset Kata Sandi & Cabut Sesi'}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
