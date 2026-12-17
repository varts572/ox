'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppIcon, type AppIconName } from '@/components/AppIcon';
import { buildCrmWaTemplate } from '@/lib/crm-activities';
import {
  CRM_LEAD_SOURCES,
  CRM_LOST_REASONS,
  CRM_STAGES,
  type CrmLeadSource,
  type CrmStage,
} from '@/lib/crm-validators';
import {
  formatRupiahHuman,
  formatRupiahShort,
} from '@/lib/format';

export interface CrmLeadItem {
  id: string;
  customerName: string;
  customerPhone: string;
  propertyId: string | null;
  agentId: string | null;
  source: string;
  topic: string | null;
  notes: string | null;
  stage: string;
  lostReason?: string | null;
  dealValue?: number | null;
  stageUpdatedAt?: string;
  createdAt: string;
  updatedAt: string;
  property: {
    id: string;
    title: string;
    slug: string;
    area: string;
    category: string;
    price: number;
  } | null;
  agent: {
    id: string;
    name: string;
  } | null;
}

export interface CrmPropertyOption {
  id: string;
  title: string;
  area: string;
  category: string;
}

export interface CrmAgentOption {
  id: string;
  name: string;
}

interface LeadActivityRow {
  id: string;
  leadId: string;
  type: string;
  content: string;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    role: string;
  } | null;
}

function getActivityMeta(type: string): {
  label: string;
  icon: AppIconName;
  badgeClass: string;
} {
  switch (type) {
    case 'stage_change':
      return {
        label: 'Pindah Tahap',
        icon: 'kanban',
        badgeClass: 'bg-brand-secondary-soft text-brand-secondary-text',
      };
    case 'wa_sent':
      return {
        label: 'WA Terkirim',
        icon: 'whatsapp',
        badgeClass: 'bg-wa-soft text-[var(--status-available-text)]',
      };
    case 'survey_created':
      return {
        label: 'Jadwal Survei',
        icon: 'calendar',
        badgeClass:
          'bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-text)]',
      };
    default:
      return {
        label: 'Catatan',
        icon: 'chat',
        badgeClass: 'bg-brand-primary-soft text-brand-primary',
      };
  }
}

function formatActivityDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

export interface CrmKanbanClientProps {
  panel: 'admin' | 'agen';
  initialLeads: CrmLeadItem[];
  properties: CrmPropertyOption[];
  agents: CrmAgentOption[];
}

function getStageBadgeClass(stage: CrmStage): string {
  switch (stage) {
    case 'Closed':
      return 'bg-[var(--status-available-bg)] text-[var(--status-available-text)]';
    case 'Lost':
      return 'bg-[var(--status-cancelled-bg)] text-[var(--status-cancelled-text)]';
    case 'Survey Scheduled':
    case 'Negotiation':
      return 'bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-text)]';
    case 'New Lead':
      return 'bg-brand-secondary-soft text-brand-secondary-text';
    default:
      return 'bg-surface-subtle text-ink-primary';
  }
}

export function CrmKanbanClient({
  panel,
  initialLeads,
  properties,
  agents,
}: CrmKanbanClientProps) {
  const isAdmin = panel === 'admin';

  const [leads, setLeads] = useState<CrmLeadItem[]>(initialLeads);
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [busyLeadId, setBusyLeadId] = useState<string | null>(null);
  const [draggingLeadId, setDraggingLeadId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal Tambah Lead Manual
  const [createOpen, setCreateOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [agentId, setAgentId] = useState(agents[0]?.id ?? '');
  const [source, setSource] = useState<CrmLeadSource>('Manual');
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [creating, setCreating] = useState(false);

  // Modal transisi Lost (alasan) & Closed (dealValue opsional)
  const [lostModalLead, setLostModalLead] = useState<CrmLeadItem | null>(null);
  const [lostReasonInput, setLostReasonInput] = useState<string>(CRM_LOST_REASONS[0]);
  const [closedModalLead, setClosedModalLead] = useState<CrmLeadItem | null>(null);
  const [dealValueInput, setDealValueInput] = useState('');

  // Slide-Over Detail Lead + Timeline Aktivitas Follow-Up
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [activities, setActivities] = useState<LeadActivityRow[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [newNoteContent, setNewNoteContent] = useState('');
  const [savingActivity, setSavingActivity] = useState(false);

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId],
  );

  const loadActivities = useCallback(async (leadId: string) => {
    setLoadingActivities(true);
    setActivityError(null);
    try {
      const res = await fetch(`/api/crm/leads/${leadId}/activities`, {
        cache: 'no-store',
      });
      const payload = await res.json();
      if (!res.ok) {
        setActivityError(payload?.error || 'Gagal memuat riwayat aktivitas.');
        setActivities([]);
        return;
      }
      setActivities(Array.isArray(payload.data) ? payload.data : []);
    } catch {
      setActivityError('Gangguan jaringan saat memuat aktivitas.');
    } finally {
      setLoadingActivities(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedLeadId) return;
    void loadActivities(selectedLeadId);
  }, [loadActivities, selectedLeadId]);

  const handleAddFollowUpNote = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedLead || !newNoteContent.trim() || savingActivity) return;

    setSavingActivity(true);
    setActivityError(null);
    try {
      const res = await fetch(`/api/crm/leads/${selectedLead.id}/activities`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'note',
          content: newNoteContent.trim(),
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.data) {
        setActivityError(payload?.error || 'Gagal menyimpan catatan.');
        return;
      }
      setActivities((prev) => [payload.data as LeadActivityRow, ...prev]);
      setNewNoteContent('');
    } catch {
      setActivityError('Gangguan koneksi saat menyimpan catatan.');
    } finally {
      setSavingActivity(false);
    }
  };

  const handleOneClickWaTemplate = async (lead: CrmLeadItem) => {
    const tpl = buildCrmWaTemplate({
      customerName: lead.customerName,
      customerPhone: lead.customerPhone,
      stage: lead.stage,
      propertyTitle: lead.property?.title,
      propertyArea: lead.property?.area,
      propertyPrice: lead.property?.price,
    });

    window.open(tpl.waUrl, '_blank', 'noopener,noreferrer');

    try {
      const res = await fetch(`/api/crm/leads/${lead.id}/activities`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'wa_sent',
          content: `${tpl.summaryText}: "${tpl.message.slice(0, 220)}"`,
        }),
      });
      const payload = await res.json();
      if (res.ok && payload?.data && selectedLeadId === lead.id) {
        setActivities((prev) => [payload.data as LeadActivityRow, ...prev]);
      }
    } catch {
      // Abaikan kegagalan pencatatan latar agar alur WA tetap lancar
    }
  };

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (sourceFilter !== 'all' && lead.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        lead.customerName.toLowerCase().includes(q) ||
        lead.customerPhone.includes(q) ||
        (lead.property?.title.toLowerCase().includes(q) ?? false) ||
        (lead.topic?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [leads, search, sourceFilter]);

  const leadsByStage = useMemo(() => {
    const map = new Map<CrmStage, CrmLeadItem[]>();
    for (const st of CRM_STAGES) {
      map.set(st, []);
    }
    for (const lead of filteredLeads) {
      const targetStage = CRM_STAGES.includes(lead.stage as CrmStage)
        ? (lead.stage as CrmStage)
        : 'New Lead';
      map.get(targetStage)!.push(lead);
    }
    return map;
  }, [filteredLeads]);

  const patchLead = async (
    leadId: string,
    payload: {
      stage?: CrmStage;
      agentId?: string | null;
      lostReason?: string | null;
      dealValue?: number | null;
    },
  ) => {
    setBusyLeadId(leadId);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/crm/leads/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!res.ok) {
        setErrorMsg(result?.error || 'Gagal memperbarui tahap prospek.');
        return;
      }

      const updated = result.data as CrmLeadItem;
      setLeads((prev) =>
        prev.map((item) => (item.id === leadId ? updated : item)),
      );
      if (payload.stage) {
        setNotice(`"${updated.customerName}" dipindahkan ke tahap ${updated.stage}.`);
        if (selectedLeadId === leadId) {
          void loadActivities(leadId);
        }
      } else {
        setNotice(`Agen PIC "${updated.customerName}" diperbarui.`);
      }
    } catch {
      setErrorMsg('Gangguan koneksi saat memperbarui prospek.');
    } finally {
      setBusyLeadId(null);
    }
  };

  const requestStageMove = (lead: CrmLeadItem, targetStage: CrmStage) => {
    if (lead.stage === targetStage) return;
    if (targetStage === 'Lost') {
      setLostReasonInput(lead.lostReason || CRM_LOST_REASONS[0]);
      setLostModalLead(lead);
      return;
    }
    if (targetStage === 'Closed') {
      const defaultVal = lead.dealValue ?? lead.property?.price ?? null;
      setDealValueInput(defaultVal ? String(defaultVal) : '');
      setClosedModalLead(lead);
      return;
    }
    void patchLead(lead.id, { stage: targetStage });
  };

  const handleConfirmLost = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!lostModalLead) return;
    const target = lostModalLead;
    setLostModalLead(null);
    await patchLead(target.id, { stage: 'Lost', lostReason: lostReasonInput });
  };

  const handleConfirmClosed = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!closedModalLead) return;
    const target = closedModalLead;
    const digits = dealValueInput.replace(/\D/g, '');
    const parsedVal = digits ? Number(digits) : null;
    setClosedModalLead(null);
    await patchLead(target.id, { stage: 'Closed', dealValue: parsedVal });
  };

  const handleCreateLead = async (event: React.FormEvent) => {
    event.preventDefault();
    if (creating) return;

    setCreating(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/crm/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          propertyId: propertyId || null,
          agentId: isAdmin ? agentId || null : null,
          source,
          topic: topic || null,
          notes: notes || null,
          stage: 'New Lead',
        }),
      });
      const result = await res.json();
      if (!res.ok) {
        setErrorMsg(result?.error || 'Gagal menambahkan prospek baru.');
        return;
      }

      setLeads((prev) => [result.data as CrmLeadItem, ...prev]);
      setCustomerName('');
      setCustomerPhone('');
      setPropertyId('');
      setTopic('');
      setNotes('');
      setCreateOpen(false);
      setNotice('Prospek baru berhasil ditambahkan ke tahap New Lead.');
    } catch {
      setErrorMsg('Gagal menghubungi server CRM.');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteLead = async (lead: CrmLeadItem) => {
    if (!isAdmin) return;
    if (!window.confirm(`Hapus prospek "${lead.customerName}" dari CRM?`)) return;

    setBusyLeadId(lead.id);
    try {
      const res = await fetch(`/api/crm/leads/${lead.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setLeads((prev) => prev.filter((item) => item.id !== lead.id));
        setNotice(`Prospek "${lead.customerName}" telah dihapus.`);
      }
    } finally {
      setBusyLeadId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-brand-secondary-text">
            Pipeline Penjualan 7 Tahap
          </p>
          <h1 className="mt-1 text-[26px] sm:text-[32px] font-extrabold text-ink-primary leading-tight">
            Kanban CRM {isAdmin ? 'Seluruh Tim' : 'Prospek Saya'} ({leads.length})
          </h1>
          <p className="mt-1 text-[16px] text-ink-secondary">
            Geser kartu antar kolom di Desktop atau gunakan pemilih tahap langsung pada tiap kartu prospek.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setCreateOpen(true);
          }}
          className="min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors duration-150"
        >
          <AppIcon name="plus" size={20} />
          <span>Tambah Prospek Manual</span>
        </button>
      </header>

      {/* Toolbar Filter */}
      <div className="bg-surface rounded-[20px] border border-line-subtle shadow-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <AppIcon
            name="search"
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, nomor WA, atau unit..."
            className="w-full min-h-[46px] pl-10 pr-4 rounded-sm bg-canvas border border-line-strong text-[15px] text-ink-primary focus:bg-surface focus:border-brand-secondary focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {['all', ...CRM_LEAD_SOURCES].map((src) => {
            const active = sourceFilter === src;
            return (
              <button
                key={src}
                type="button"
                onClick={() => setSourceFilter(src)}
                className={`min-h-[42px] px-3.5 rounded-pill border text-[13px] font-semibold shrink-0 ${
                  active
                    ? 'bg-brand-primary border-brand-primary text-ink-inverse'
                    : 'bg-surface border-line-subtle text-ink-secondary hover:border-brand-secondary'
                }`}
              >
                {src === 'all' ? 'Semua Sumber' : src}
              </button>
            );
          })}
        </div>
      </div>

      {notice ? (
        <div
          role="status"
          className="rounded-xl bg-wa-soft border border-wa/35 px-4 py-3 flex items-center justify-between gap-3 text-[14px] font-semibold text-[var(--status-available-text)]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Tutup pesan"
            className="min-w-[36px] min-h-[36px] rounded-full hover:bg-wa/15 flex items-center justify-center"
          >
            <AppIcon name="close" size={16} />
          </button>
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] px-4 py-3 text-[14px] font-semibold text-[var(--danger-primary)]"
        >
          {errorMsg}
        </div>
      ) : null}

      {/* Modal Tambah Prospek Manual */}
      {createOpen ? (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <button
            type="button"
            aria-label="Tutup form prospek"
            onClick={() => setCreateOpen(false)}
            className="fixed inset-0 bg-[#171512]/55 backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Tambah Prospek Manual"
            className="relative z-10 w-full sm:max-w-lg max-h-[90dvh] bg-surface rounded-t-[24px] sm:rounded-[24px] shadow-floating flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-line-subtle flex items-center justify-between">
              <h2 className="text-[20px] font-bold text-ink-primary">
                Tambah Prospek CRM
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="min-h-[44px] px-3.5 rounded-pill border border-line-strong text-[14px] font-semibold"
              >
                Tutup
              </button>
            </div>

            <form
              onSubmit={handleCreateLead}
              className="p-5 overflow-y-auto space-y-4 pb-[calc(20px+env(safe-area-inset-bottom))]"
            >
              <div>
                <label
                  htmlFor="crm-name"
                  className="block text-[15px] font-semibold text-ink-primary mb-1"
                >
                  Nama Pelanggan
                </label>
                <input
                  id="crm-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Contoh: Bapak Suryadi"
                  className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px]"
                />
              </div>

              <div>
                <label
                  htmlFor="crm-phone"
                  className="block text-[15px] font-semibold text-ink-primary mb-1"
                >
                  Nomor WhatsApp
                </label>
                <input
                  id="crm-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="081234567890"
                  className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="crm-property"
                  className="block text-[15px] font-semibold text-ink-primary mb-1"
                >
                  Unit Minat (Opsional)
                </label>
                <select
                  id="crm-property"
                  value={propertyId}
                  onChange={(e) => setPropertyId(e.target.value)}
                  className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px]"
                >
                  <option value="">Umum / Belum memilih unit spesifik</option>
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.area} • {p.category})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="crm-source"
                    className="block text-[15px] font-semibold text-ink-primary mb-1"
                  >
                    Sumber Prospek
                  </label>
                  <select
                    id="crm-source"
                    value={source}
                    onChange={(e) => setSource(e.target.value as CrmLeadSource)}
                    className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px]"
                  >
                    {CRM_LEAD_SOURCES.map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                  </select>
                </div>

                {isAdmin ? (
                  <div>
                    <label
                      htmlFor="crm-agent"
                      className="block text-[15px] font-semibold text-ink-primary mb-1"
                    >
                      Agen PIC
                    </label>
                    <select
                      id="crm-agent"
                      value={agentId}
                      onChange={(e) => setAgentId(e.target.value)}
                      className="w-full min-h-[48px] px-3.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px]"
                    >
                      <option value="">Belum ditugaskan</option>
                      {agents.map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="crm-topic"
                  className="block text-[15px] font-semibold text-ink-primary mb-1"
                >
                  Topik / Kebutuhan
                </label>
                <input
                  id="crm-topic"
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Misal: Tanya Harga Net / Minta Brosur"
                  className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px]"
                />
              </div>

              <div>
                <label
                  htmlFor="crm-notes"
                  className="block text-[15px] font-semibold text-ink-primary mb-1"
                >
                  Catatan Internal
                </label>
                <textarea
                  id="crm-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ringkasan percakapan atau preferensi pembeli..."
                  className="w-full px-4 py-3 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px]"
                />
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full min-h-[50px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2"
              >
                <AppIcon name="check" size={18} />
                <span>{creating ? 'Menyimpan...' : 'Simpan ke New Lead'}</span>
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {/* Papan Kanban 7 Tahap */}
      <section
        aria-label="Papan Kanban 7 Tahap"
        className="flex gap-4 overflow-x-auto pb-4 items-start"
      >
        {CRM_STAGES.map((stage, stageIndex) => {
          const stageLeads = leadsByStage.get(stage) ?? [];
          return (
            <div
              key={stage}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!draggingLeadId) return;
                const dragged = leads.find((l) => l.id === draggingLeadId);
                setDraggingLeadId(null);
                if (dragged && dragged.stage !== stage) {
                  requestStageMove(dragged, stage);
                }
              }}
              className="w-[310px] shrink-0 rounded-[22px] bg-surface-subtle/75 border border-line-subtle p-3.5 flex flex-col gap-3 min-h-[420px]"
            >
              {/* Header Kolom */}
              <div className="flex items-center justify-between gap-2 px-1">
                <span
                  className={`px-3 py-1.5 rounded-pill text-[13px] font-extrabold ${getStageBadgeClass(stage)}`}
                >
                  {stage}
                </span>
                <span className="min-w-[28px] h-[28px] px-2 rounded-full bg-surface text-ink-primary border border-line-subtle text-[13px] font-extrabold tabular-nums inline-flex items-center justify-center">
                  {stageLeads.length}
                </span>
              </div>

              {/* Kartu Prospek */}
              {stageLeads.length === 0 ? (
                <div className="flex-1 rounded-2xl border border-dashed border-line-strong/70 p-4 flex items-center justify-center text-center text-[13px] font-medium text-ink-muted">
                  Belum ada prospek di tahap ini
                </div>
              ) : (
                <div className="space-y-3">
                  {stageLeads.map((lead) => {
                    const isBusy = busyLeadId === lead.id;
                    const prevStage =
                      stageIndex > 0 ? CRM_STAGES[stageIndex - 1] : null;
                    const nextStage =
                      stageIndex < CRM_STAGES.length - 1
                        ? CRM_STAGES[stageIndex + 1]
                        : null;

                    const waTemplate = buildCrmWaTemplate({
                      customerName: lead.customerName,
                      customerPhone: lead.customerPhone,
                      stage: lead.stage,
                      propertyTitle: lead.property?.title,
                      propertyArea: lead.property?.area,
                      propertyPrice: lead.property?.price,
                    });

                    return (
                      <article
                        key={lead.id}
                        draggable
                        onDragStart={() => setDraggingLeadId(lead.id)}
                        onDragEnd={() => setDraggingLeadId(null)}
                        className={`rounded-2xl bg-surface border border-line-subtle shadow-card p-3.5 space-y-2.5 cursor-grab active:cursor-grabbing ${
                          isBusy ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedLeadId(lead.id)}
                            className="min-w-0 flex-1 text-left group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-secondary rounded-lg"
                          >
                            <p className="text-[16px] font-bold text-ink-primary group-hover:text-brand-secondary-text leading-snug break-words transition-colors duration-150">
                              {lead.customerName}
                            </p>
                            <span className="mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-brand-secondary-soft text-brand-secondary-text text-[11px] font-bold">
                              <span>{lead.source}</span>
                              <span>•</span>
                              <span>Timeline &amp; WA</span>
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleOneClickWaTemplate(lead)}
                            aria-label={`${waTemplate.buttonLabel} untuk ${lead.customerName}`}
                            title={waTemplate.buttonLabel}
                            className="w-10 h-10 rounded-full bg-wa hover:bg-wa-hover text-ink-inverse flex items-center justify-center shrink-0 transition-colors duration-150"
                          >
                            <AppIcon name="whatsapp" size={18} />
                          </button>
                        </div>

                        {lead.property ? (
                          <Link
                            href={`/properti/${lead.property.slug}`}
                            target="_blank"
                            className="block p-2.5 rounded-xl bg-canvas border border-line-subtle hover:border-brand-secondary transition-colors duration-150"
                          >
                            <p className="text-[13px] font-bold text-ink-primary line-clamp-2 leading-snug">
                              {lead.property.title}
                            </p>
                            <p className="mt-0.5 text-[12px] font-semibold text-brand-secondary-text tabular-nums">
                              {lead.property.area} • {formatRupiahShort(lead.property.price)}
                            </p>
                          </Link>
                        ) : null}

                        {lead.topic ? (
                          <p className="text-[13px] font-semibold text-ink-secondary">
                            Topik: {lead.topic}
                          </p>
                        ) : null}

                        {lead.stage === 'Closed' && lead.dealValue ? (
                          <p className="px-2.5 py-1.5 rounded-lg bg-[var(--status-available-bg)] text-[var(--status-available-text)] text-[12px] font-bold tabular-nums">
                            Deal: {formatRupiahHuman(lead.dealValue)}
                          </p>
                        ) : null}

                        {lead.stage === 'Lost' && lead.lostReason ? (
                          <p className="px-2.5 py-1.5 rounded-lg bg-[var(--status-cancelled-bg)] text-[var(--status-cancelled-text)] text-[12px] font-semibold">
                            Alasan: {lead.lostReason}
                          </p>
                        ) : null}

                        {lead.notes ? (
                          <p className="text-[12px] text-ink-muted line-clamp-3 whitespace-pre-line">
                            {lead.notes}
                          </p>
                        ) : null}

                        {/* Agen PIC */}
                        <div className="pt-2 border-t border-line-subtle space-y-2">
                          {isAdmin ? (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12px] font-semibold text-ink-muted shrink-0">
                                PIC:
                              </span>
                              <select
                                aria-label={`Ubah Agen PIC untuk ${lead.customerName}`}
                                disabled={isBusy}
                                value={lead.agentId ?? ''}
                                onChange={(e) =>
                                  void patchLead(lead.id, {
                                    agentId: e.target.value || null,
                                  })
                                }
                                className="flex-1 min-h-[36px] px-2 rounded-lg bg-canvas border border-line-strong text-[12px] font-semibold text-ink-primary"
                              >
                                <option value="">Belum ditugaskan</option>
                                {agents.map((ag) => (
                                  <option key={ag.id} value={ag.id}>
                                    {ag.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <p className="text-[12px] font-semibold text-ink-muted">
                              PIC: <strong className="text-ink-primary">{lead.agent?.name ?? 'Anda'}</strong>
                            </p>
                          )}

                          {/* Kontrol Pindah Tahap yang Mulus (Select + Tombol Panah) */}
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={!prevStage || isBusy}
                              onClick={() =>
                                prevStage && requestStageMove(lead, prevStage)
                              }
                              aria-label={`Mundurkan tahap ${lead.customerName}`}
                              title={prevStage ? `Pindah ke ${prevStage}` : 'Tahap pertama'}
                              className="w-9 h-9 rounded-lg border border-line-strong bg-surface hover:border-brand-secondary disabled:opacity-35 flex items-center justify-center shrink-0"
                            >
                              <AppIcon name="chevron-left" size={16} />
                            </button>

                            <select
                              aria-label={`Pilih tahap CRM untuk ${lead.customerName}`}
                              disabled={isBusy}
                              value={lead.stage}
                              onChange={(e) =>
                                requestStageMove(lead, e.target.value as CrmStage)
                              }
                              className="flex-1 min-h-[36px] px-2 rounded-lg bg-surface-subtle border border-line-strong text-[12px] font-bold text-ink-primary"
                            >
                              {CRM_STAGES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              disabled={!nextStage || isBusy}
                              onClick={() =>
                                nextStage && requestStageMove(lead, nextStage)
                              }
                              aria-label={`Majukan tahap ${lead.customerName}`}
                              title={nextStage ? `Pindah ke ${nextStage}` : 'Tahap terakhir'}
                              className="w-9 h-9 rounded-lg border border-line-strong bg-brand-primary text-ink-inverse hover:bg-brand-primary-hover disabled:opacity-35 flex items-center justify-center shrink-0"
                            >
                              <AppIcon name="chevron-right" size={16} />
                            </button>

                            {isAdmin ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteLead(lead)}
                                aria-label={`Hapus lead ${lead.customerName}`}
                                className="w-9 h-9 rounded-lg border border-line-subtle hover:border-[var(--danger-primary)] text-ink-muted hover:text-[var(--danger-primary)] flex items-center justify-center shrink-0"
                              >
                                <AppIcon name="trash" size={15} />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Modal Alasan Lost */}
      {lostModalLead ? (
        <div className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <button
            type="button"
            aria-label="Tutup modal alasan Lost"
            onClick={() => setLostModalLead(null)}
            className="fixed inset-0 bg-[#171512]/55 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleConfirmLost}
            role="dialog"
            aria-modal="true"
            aria-label="Pilih Alasan Lost"
            className="relative z-10 w-full sm:max-w-md bg-surface rounded-t-[24px] sm:rounded-[24px] shadow-floating p-5 sm:p-6 space-y-4 pb-[calc(20px+env(safe-area-inset-bottom))]"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--danger-primary)]">
                  Catat Alasan Batal / Lost
                </p>
                <h2 className="text-[19px] font-bold text-ink-primary">
                  {lostModalLead.customerName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLostModalLead(null)}
                className="min-h-[44px] px-3 rounded-pill border border-line-strong text-[13px] font-semibold"
              >
                Batal
              </button>
            </div>

            <div className="space-y-2">
              {CRM_LOST_REASONS.map((reason) => {
                const active = lostReasonInput === reason;
                return (
                  <button
                    key={reason}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLostReasonInput(reason)}
                    className={`w-full min-h-[48px] px-4 rounded-xl border-[1.5px] text-left text-[15px] font-semibold flex items-center justify-between gap-2 transition-colors duration-150 ${
                      active
                        ? 'bg-brand-primary-soft border-brand-primary text-brand-primary'
                        : 'bg-surface border-line-subtle text-ink-primary hover:border-brand-secondary'
                    }`}
                  >
                    <span>{reason}</span>
                    {active ? <AppIcon name="check" size={18} /> : null}
                  </button>
                );
              })}
            </div>

            <button
              type="submit"
              className="w-full min-h-[50px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <AppIcon name="check" size={18} />
              <span>Simpan ke Tahap Lost</span>
            </button>
          </form>
        </div>
      ) : null}

      {/* Modal Konfirmasi Nilai Transaksi Closed */}
      {closedModalLead ? (
        <div className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <button
            type="button"
            aria-label="Tutup modal konfirmasi Closed"
            onClick={() => setClosedModalLead(null)}
            className="fixed inset-0 bg-[#171512]/55 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleConfirmClosed}
            role="dialog"
            aria-modal="true"
            aria-label="Catat Nilai Transaksi Closed"
            className="relative z-10 w-full sm:max-w-md bg-surface rounded-t-[24px] sm:rounded-[24px] shadow-floating p-5 sm:p-6 space-y-4 pb-[calc(20px+env(safe-area-inset-bottom))]"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--status-available-text)]">
                  Konfirmasi Closing Transaksi
                </p>
                <h2 className="text-[19px] font-bold text-ink-primary">
                  {closedModalLead.customerName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setClosedModalLead(null)}
                className="min-h-[44px] px-3 rounded-pill border border-line-strong text-[13px] font-semibold"
              >
                Batal
              </button>
            </div>

            <div>
              <label
                htmlFor="crm-deal-value"
                className="block text-[15px] font-semibold text-ink-primary mb-1.5"
              >
                Nilai Deal Akhir (Rupiah — Opsional)
              </label>
              <input
                id="crm-deal-value"
                type="text"
                inputMode="numeric"
                value={dealValueInput}
                onChange={(e) =>
                  setDealValueInput(e.target.value.replace(/\D/g, ''))
                }
                placeholder="Kosongkan untuk pakai harga katalog unit"
                className="w-full min-h-[48px] px-4 rounded-sm bg-surface border-[1.5px] border-line-strong text-[16px] font-bold tabular-nums"
              />
              {dealValueInput ? (
                <p className="mt-1.5 text-[14px] font-bold text-brand-secondary-text tabular-nums">
                  Pratinjau: {formatRupiahHuman(Number(dealValueInput))}
                </p>
              ) : (
                <p className="mt-1.5 text-[13px] text-ink-muted">
                  Jika dikosongkan, otomatis memakai harga unit terkait.
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full min-h-[50px] px-5 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[16px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <AppIcon name="award" size={18} />
              <span>Tandai Closed &amp; Simpan Nilai</span>
            </button>
          </form>
        </div>
      ) : null}

      {selectedLead ? (
        <div className="fixed inset-0 z-[82] flex justify-end">
          <button
            type="button"
            aria-label="Tutup panel detail prospek"
            onClick={() => setSelectedLeadId(null)}
            className="fixed inset-0 bg-[#171512]/55 backdrop-blur-[2px]"
          />

          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`Detail & Timeline ${selectedLead.customerName}`}
            className="relative z-10 w-full max-w-[520px] h-full bg-surface shadow-floating flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 bg-brand-primary text-ink-inverse flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <span className="inline-flex px-2.5 py-1 rounded-sm bg-white/15 text-[#E3C19C] text-[12px] font-bold">
                  {selectedLead.stage} • {selectedLead.source}
                </span>
                <h2 className="mt-2 text-[22px] font-extrabold leading-tight truncate">
                  {selectedLead.customerName}
                </h2>
                <p className="mt-0.5 text-[14px] text-white/80 tabular-nums">
                  WA: {selectedLead.customerPhone} • PIC:{' '}
                  {selectedLead.agent?.name ?? 'Belum ditugaskan'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedLeadId(null)}
                className="min-h-[44px] px-3.5 rounded-pill bg-white/15 hover:bg-white/25 text-white text-[14px] font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <AppIcon name="close" size={16} />
                <span>Tutup</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 pb-[calc(24px+env(safe-area-inset-bottom))]">
              {selectedLead.property ? (
                <Link
                  href={`/properti/${selectedLead.property.slug}`}
                  target="_blank"
                  className="block p-4 rounded-2xl bg-canvas border border-line-subtle hover:border-brand-secondary transition-colors duration-150"
                >
                  <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-brand-secondary-text">
                    Unit Properti Diminati
                  </p>
                  <p className="mt-1 text-[16px] font-bold text-ink-primary">
                    {selectedLead.property.title}
                  </p>
                  <p className="mt-0.5 text-[14px] font-semibold text-ink-secondary tabular-nums">
                    {selectedLead.property.area} • {selectedLead.property.category} •{' '}
                    {formatRupiahHuman(selectedLead.property.price)}
                  </p>
                </Link>
              ) : null}

              {(() => {
                const tpl = buildCrmWaTemplate({
                  customerName: selectedLead.customerName,
                  customerPhone: selectedLead.customerPhone,
                  stage: selectedLead.stage,
                  propertyTitle: selectedLead.property?.title,
                  propertyArea: selectedLead.property?.area,
                  propertyPrice: selectedLead.property?.price,
                });
                return (
                  <div className="p-4 rounded-2xl bg-wa-soft border border-wa/35 space-y-3">
                    <div>
                      <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-[var(--status-available-text)]">
                        Template WhatsApp Tahap {selectedLead.stage}
                      </p>
                      <p className="mt-1 text-[14px] text-ink-secondary leading-relaxed whitespace-pre-line">
                        {tpl.message}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleOneClickWaTemplate(selectedLead)}
                      className="w-full min-h-[50px] px-5 rounded-pill bg-wa hover:bg-wa-hover text-ink-inverse text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
                    >
                      <AppIcon name="whatsapp" size={20} />
                      <span>{tpl.buttonLabel}</span>
                    </button>
                  </div>
                );
              })()}

              <form
                onSubmit={handleAddFollowUpNote}
                className="p-4 rounded-2xl bg-canvas border border-line-subtle space-y-3"
              >
                <label
                  htmlFor="lead-activity-note"
                  className="block text-[15px] font-bold text-ink-primary"
                >
                  Tambah Catatan Follow-Up
                </label>
                <textarea
                  id="lead-activity-note"
                  rows={3}
                  required
                  value={newNoteContent}
                  onChange={(e) => setNewNoteContent(e.target.value)}
                  placeholder="Contoh: Pembeli minta dikirimkan denah lantai 1, rencananya survei hari Sabtu pagi."
                  className="w-full px-3.5 py-2.5 rounded-sm bg-surface border-[1.5px] border-line-strong text-[15px] text-ink-primary focus:border-brand-secondary focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={savingActivity || !newNoteContent.trim()}
                  className="min-h-[48px] px-5 rounded-pill bg-brand-primary hover:bg-brand-primary-hover disabled:bg-surface-subtle disabled:text-ink-muted text-ink-inverse text-[14px] font-semibold inline-flex items-center gap-2 transition-colors duration-150"
                >
                  <AppIcon name="plus" size={18} />
                  <span>
                    {savingActivity ? 'Menyimpan...' : 'Simpan Catatan'}
                  </span>
                </button>
              </form>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[17px] font-extrabold text-ink-primary">
                    Timeline Aktivitas ({activities.length})
                  </h3>
                  <button
                    type="button"
                    disabled={loadingActivities}
                    onClick={() => void loadActivities(selectedLead.id)}
                    className="text-[13px] font-bold text-brand-secondary-text hover:underline"
                  >
                    {loadingActivities ? 'Memuat...' : 'Segarkan'}
                  </button>
                </div>

                {activityError ? (
                  <p
                    role="alert"
                    className="p-3 rounded-xl bg-[var(--danger-soft)]/50 border border-[var(--danger-primary)] text-[14px] font-semibold text-[var(--danger-primary)]"
                  >
                    {activityError}
                  </p>
                ) : loadingActivities ? (
                  <div className="space-y-2.5">
                    <div className="h-20 rounded-xl bg-surface-subtle animate-pulse" />
                    <div className="h-20 rounded-xl bg-surface-subtle animate-pulse" />
                  </div>
                ) : activities.length === 0 ? (
                  <p className="p-5 rounded-2xl bg-canvas border border-dashed border-line-strong text-center text-[14px] text-ink-muted">
                    Belum ada catatan aktivitas. Gunakan form di atas atau klik tombol Template WA untuk mulai mencatat.
                  </p>
                ) : (
                  <ol className="space-y-3">
                    {activities.map((act) => {
                      const meta = getActivityMeta(act.type);
                      return (
                        <li
                          key={act.id}
                          className="p-3.5 rounded-2xl bg-surface border border-line-subtle shadow-card space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[12px] font-bold ${meta.badgeClass}`}
                            >
                              <AppIcon name={meta.icon} size={14} />
                              <span>{meta.label}</span>
                            </span>
                            <span className="text-[12px] font-semibold text-ink-muted tabular-nums">
                              {formatActivityDateTime(act.createdAt)} WIB
                            </span>
                          </div>
                          <p className="text-[14px] text-ink-primary leading-relaxed whitespace-pre-line">
                            {act.content}
                          </p>
                          <p className="text-[12px] text-ink-muted">
                            Oleh: <strong>{act.actor?.name ?? 'Sistem'}</strong>
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
