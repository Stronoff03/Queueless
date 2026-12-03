'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import { createQueueLessSocket } from '@queueless/api-client';
import type { QueueSnapshotPayload } from '@queueless/shared';
import {
  Activity,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Monitor,
  Package,
  Pause,
  Play,
  Plus,
  QrCode,
  Settings,
  Tag,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  UserX,
  Wallet,
} from 'lucide-react';
import { motion } from 'motion/react';
import { TopNav } from '@/components/shell';
import { StatusBadge, translateStatus } from '@/components/ui';
import { DrawOnIcon, LivePulseDot, MICRO_TAB_SPRING, SoftSelect } from '@/components/motion-primitives';
import { api, API_URL, formatCurrency, formatWaitDuration, getStoredAccessToken, WS_URL } from '@/lib/api';
import { useAuth } from '@/providers/auth-provider';

interface BusinessSettings {
  kioskEnabled: boolean;
  kioskCheckinEnabled: boolean;
  kioskVoiceEnabled: boolean;
  kioskShowQr: boolean;
  kioskShowEta: boolean;
  kioskTheme: 'dark' | 'light' | 'high-contrast';
  kioskCustomBanner: string | null;
  preorderEnabled: boolean;
  chatEnabled: boolean;
  vipLaneEnabled: boolean;
  geofenceCheckinEnabled: boolean;
  geofenceRadiusMeters: number;
  defaultServiceMinutes: number;
}

interface OwnerBusiness {
  id: string;
  slug: string;
  name: string;
  serviceMode: string;
  approvalStatus: string;
  settings: BusinessSettings | null;
  counters: Array<{ id: string; name: string; staffName: string | null; isActive: boolean }>;
}

interface KioskDevice {
  id: string;
  label: string;
  mode: 'TV_DISPLAY' | 'SELF_CHECKIN';
  pairingCode: string | null;
  pairedAt: string | null;
  lastSeenAt: string | null;
}

interface AnalyticsData {
  summary: {
    totalQueueEntries: number;
    completedCount: number;
    noShowRate: number;
    avgServiceSeconds: number;
    totalRevenue: number;
    totalCost: number;
    netProfit: number;
  };
  hourlyHeatmap: Array<{ hour: number; count: number }>;
  topProducts: Array<{ name: string; quantity: number; revenue: number; profit: number }>;
}

type SectionTab = 'queue' | 'products' | 'appointments' | 'discounts' | 'analytics' | 'kiosk' | 'qr' | 'settings';

export default function BusinessConsolePage() {
  const { user, loading: authLoading } = useAuth();
  const [businesses, setBusinesses] = useState<OwnerBusiness[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [section, setSection] = useState<SectionTab>('queue');
  const [snapshot, setSnapshot] = useState<QueueSnapshotPayload | null>(null);
  const [products, setProducts] = useState<Array<{ id: string; name: string; price: string; cost: string; durationMinutes: number; trackStock: boolean; stockQuantity: number | null; isOffSale: boolean }>>([]);
  const [kioskDevices, setKioskDevices] = useState<KioskDevice[]>([]);
  const [lastPairingCode, setLastPairingCode] = useState<{ code: string; label: string; mode: string } | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [discounts, setDiscounts] = useState<Array<{ id: string; code: string; type: string; value: string; usedCount: number; maxUsageCount: number }>>([]);
  const [appointments, setAppointments] = useState<Array<{ id: string; dateTime: string; serviceName: string; status: string; guestName: string | null; customer: { name: string } | null }>>([]);

  // Quick forms
  const [newProdName, setNewProdName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('120');
  const [newProdCost, setNewProdCost] = useState('40');
  const [newProdDuration, setNewProdDuration] = useState('5');
  const [newProdTrackStock, setNewProdTrackStock] = useState(false);
  const [newProdStock, setNewProdStock] = useState('20');
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponVal, setNewCouponVal] = useState('10');
  const [slotDate, setSlotDate] = useState(() => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [exportingCsv, setExportingCsv] = useState(false);

  const changeSection = (next: SectionTab) => {
    setNotice('');
    setErrorMsg('');
    setSection(next);
  };

  const runAction = async (fn: () => Promise<void>, successMessage?: string) => {
    setNotice('');
    setErrorMsg('');
    try {
      await fn();
      if (successMessage) setNotice(successMessage);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'İşlem tamamlanamadı');
    }
  };

  const downloadCsv = async () => {
    if (!currentBiz) return;
    setNotice('');
    setErrorMsg('');
    setExportingCsv(true);
    try {
      const token = getStoredAccessToken();
      const res = await fetch(`${API_URL}/api/analytics/business/${currentBiz.id}/export.csv`, {
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!res.ok) {
        const text = await res.text();
        let message = `CSV indirilemedi (HTTP ${res.status})`;
        try {
          const parsed = JSON.parse(text) as { error?: string; message?: string };
          message = parsed.error ?? parsed.message ?? message;
        } catch {
          // ignore non-json
        }
        throw new Error(message);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `queueless-${currentBiz.slug}-analitik.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice('Analitik raporu CSV olarak indirildi.');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'CSV indirilemedi');
    } finally {
      setExportingCsv(false);
    }
  };

  const currentBiz = businesses.find((b) => b.id === selectedId) ?? businesses[0] ?? null;

  const loadBusinesses = useCallback(async () => {
    if (!user || (user.role !== 'BUSINESS_OWNER' && user.role !== 'ADMIN')) return;
    const res = await api.get<{ businesses: OwnerBusiness[] }>('/api/businesses/mine');
    setBusinesses(res.businesses);
    if (!selectedId && res.businesses[0]) {
      setSelectedId(res.businesses[0].id);
    }
  }, [user, selectedId]);

  const loadOperationalData = useCallback(async (bizId: string) => {
    const [snapRes, prodRes, kioskRes, discRes, apptRes, anaRes] = await Promise.all([
      api.get<{ snapshot: QueueSnapshotPayload }>(`/api/queues/${bizId}/snapshot`),
      api.get<{ products: typeof products }>(`/api/products/business/${bizId}?all=true`),
      api.get<{ devices: KioskDevice[] }>(`/api/kiosk/${bizId}/devices`),
      api.get<{ discounts: typeof discounts }>(`/api/discounts/business/${bizId}`),
      api.get<{ appointments: typeof appointments }>(`/api/appointments/business/${bizId}`),
      api.get<AnalyticsData>(`/api/analytics/business/${bizId}?days=30`),
    ]);
    setSnapshot(snapRes.snapshot);
    setProducts(prodRes.products);
    setKioskDevices(kioskRes.devices);
    setDiscounts(discRes.discounts);
    setAppointments(apptRes.appointments);
    setAnalytics(anaRes);
  }, []);

  useEffect(() => {
    void loadBusinesses();
  }, [loadBusinesses]);

  useEffect(() => {
    if (!currentBiz) return;
    void loadOperationalData(currentBiz.id);
    const token = getStoredAccessToken();
    const socket = createQueueLessSocket(WS_URL, token ? { accessToken: token } : {});
    socket.emit('join:business', currentBiz.id);
    socket.on('queue:snapshot', (snap) => {
      if (snap.businessId === currentBiz.id) setSnapshot(snap);
    });
    return () => {
      socket.disconnect();
    };
  }, [currentBiz?.id, loadOperationalData]);

  const updateSettings = async (patch: Partial<BusinessSettings>) => {
    if (!currentBiz) return;
    await runAction(async () => {
      const res = await api.patch<{ settings: BusinessSettings }>(`/api/businesses/${currentBiz.id}/settings`, patch);
      setBusinesses((prev) =>
        prev.map((b) => (b.id === currentBiz.id ? { ...b, settings: res.settings } : b)),
      );
    }, 'İşletme ayarları kaydedildi.');
  };

  const callNext = async (counterId?: string, entryId?: string) => {
    if (!currentBiz) return;
    await runAction(async () => {
      const res = await api.post<{ snapshot: QueueSnapshotPayload }>(`/api/queues/${currentBiz.id}/call-next`, {
        ...(counterId ? { counterId } : {}),
        ...(entryId ? { entryId } : {}),
      });
      setSnapshot(res.snapshot);
    });
  };

  const togglePause = async () => {
    if (!currentBiz || !snapshot) return;
    await runAction(async () => {
      const res = await api.patch<{ snapshot: QueueSnapshotPayload }>(`/api/queues/${currentBiz.id}/state`, {
        isPaused: !snapshot.isPaused,
      });
      setSnapshot(res.snapshot);
    }, snapshot.isPaused ? 'Sıra devam ettirildi.' : 'Sıra duraklatıldı.');
  };

  const toggleOpen = async () => {
    if (!currentBiz || !snapshot) return;
    await runAction(async () => {
      const res = await api.patch<{ snapshot: QueueSnapshotPayload }>(`/api/queues/${currentBiz.id}/state`, {
        isOpen: !snapshot.isOpen,
      });
      setSnapshot(res.snapshot);
    }, snapshot.isOpen ? 'Sıra kapatıldı.' : 'Sıra açıldı.');
  };

  const createPairing = async (mode: 'TV_DISPLAY' | 'SELF_CHECKIN') => {
    if (!currentBiz) return;
    await runAction(async () => {
      const res = await api.post<{ pairingCode: string; label: string; mode: string }>(
        `/api/kiosk/${currentBiz.id}/pairings`,
        {
          label: mode === 'TV_DISPLAY' ? 'Bekleme Salonu TV' : 'Giriş Check-in Tableti',
          mode,
        },
      );
      setLastPairingCode({ code: res.pairingCode, label: res.label, mode: res.mode });
      await loadOperationalData(currentBiz.id);
    }, 'Yeni eşleştirme kodu üretildi.');
  };

  if (authLoading) return null;

  if (!user || (user.role !== 'BUSINESS_OWNER' && user.role !== 'ADMIN')) {
    return (
      <div className="min-h-screen">
        <TopNav align="sidebar" />
        <div className="mx-auto max-w-md px-4 py-16 text-center">
          <div className="ql-surface space-y-4 rounded-xl p-8">
            <h1 className="font-display text-xl font-bold">İşletme sahibi paneli</h1>
            <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
              Bu alana erişmek için işletme sahibi hesabınızla giriş yapmalısınız.
            </p>
            <Link href="/login" className="ql-btn-primary inline-block px-5 py-2.5 text-sm">
              Giriş yap
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const servingEntries = (snapshot?.entries ?? []).filter((e) => e.status === 'SERVING' || e.status === 'CALLED');
  const waitingEntries = (snapshot?.entries ?? []).filter((e) => e.status === 'WAITING');
  const nextTicket = waitingEntries[0];
  const kioskEnabled = currentBiz?.settings?.kioskEnabled ?? false;

  const navItems: Array<{ id: SectionTab; label: string; Icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }> = [
    { id: 'queue', label: 'Canlı sıra', Icon: Activity },
    { id: 'appointments', label: 'Randevular', Icon: Calendar },
    { id: 'products', label: 'Ürünler ve stok', Icon: Package },
    { id: 'discounts', label: 'Kuponlar', Icon: Tag },
    { id: 'analytics', label: 'Analitik', Icon: BarChart3 },
    { id: 'kiosk', label: 'Kiosk / TV modu', Icon: Monitor },
    { id: 'qr', label: 'QR afişi', Icon: QrCode },
    { id: 'settings', label: 'Ayarlar', Icon: Settings },
  ];

  const appOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  return (
    <div className="min-h-screen">
      <TopNav align="sidebar" />

      <div className="mx-auto flex max-w-7xl flex-col pb-24 lg:flex-row lg:pb-0">
        {/* Square-inspired Calm Warm Sidebar with Sliding Active Pill */}
        <aside
          className="border-b p-4 lg:min-h-[calc(100vh-4rem)] lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r"
          style={{ backgroundColor: 'var(--ql-bg-surface)', borderColor: 'var(--ql-border-subtle)' }}
        >
          {businesses.length > 1 && (
            <SoftSelect
              ariaLabel="İşletme seç"
              value={currentBiz?.id ?? ''}
              onChange={setSelectedId}
              options={businesses.map((b) => ({ value: b.id, label: b.name }))}
              className="mb-4 w-full"
            />
          )}

          <nav className="flex flex-wrap gap-1 lg:flex-col">
            {navItems.map(({ id, label, Icon }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => changeSection(id)}
                  className="relative flex cursor-pointer items-center justify-between gap-2 rounded-full px-3.5 py-2.5 text-left text-sm font-semibold transition-colors"
                  style={{
                    color: active ? 'var(--ql-accent-primary)' : 'var(--ql-text-secondary)',
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="ql-biz-sidebar-pill"
                      transition={MICRO_TAB_SPRING}
                      className="absolute inset-0 -z-10 rounded-full"
                      style={{ backgroundColor: 'var(--ql-accent-soft)' }}
                    />
                  )}
                  <span className="flex items-center gap-2.5">
                    <DrawOnIcon icon={Icon} play={active} className="h-4 w-4" strokeWidth={active ? 2 : 1.65} />
                    {label}
                  </span>
                  {id === 'kiosk' && (
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: kioskEnabled ? '#10B981' : 'var(--ql-border-strong)' }}
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Operations Workspace */}
        <main className="flex-1 p-4 sm:p-6">
          {!currentBiz ? (
            <div className="ql-surface rounded-xl p-8 text-center text-sm" style={{ color: 'var(--ql-text-muted)' }}>
              Henüz kayıtlı işletmeniz yok.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Top Operational Strip */}
              <div
                className="flex flex-wrap items-center justify-between gap-4 border-b pb-4"
                style={{ borderColor: 'var(--ql-border-subtle)' }}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="font-display text-2xl font-extrabold">{currentBiz.name}</h1>
                    <StatusBadge
                      withDot
                      tone={snapshot?.isOpen ? (snapshot.isPaused ? 'paused' : 'completed') : 'cancelled'}
                    >
                      {snapshot?.isOpen ? (snapshot.isPaused ? 'Duraklatıldı' : 'Sıra Açık') : 'Sıra Kapalı'}
                    </StatusBadge>
                    <button
                      type="button"
                      onClick={() => changeSection('kiosk')}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors"
                      style={{
                        backgroundColor: kioskEnabled ? 'var(--ql-accent-soft)' : 'var(--ql-bg-surface)',
                        borderColor: kioskEnabled ? 'var(--ql-accent-primary)' : 'var(--ql-border-subtle)',
                        color: kioskEnabled ? 'var(--ql-accent-primary)' : 'var(--ql-text-muted)',
                      }}
                    >
                      <LivePulseDot active={kioskEnabled} color="#FF4D2E" />
                      TV Kiosk: {kioskEnabled ? 'Aktif' : 'Kapalı (İsteğe bağlı)'}
                    </button>
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                    {servingEntries.length} aktif servis • {waitingEntries.length} kişi bekliyor • Ort. servis{' '}
                    {Math.max(1, Math.round((snapshot?.avgServiceSeconds ?? 300) / 60))} dk
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={togglePause} className="ql-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs">
                    {snapshot?.isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                    {snapshot?.isPaused ? 'Devam ettir' : 'Duraklat'}
                  </button>
                  <button type="button" onClick={toggleOpen} className="ql-btn-secondary px-3 py-2 text-xs">
                    {snapshot?.isOpen ? 'Sırayı kapat' : 'Sırayı aç'}
                  </button>
                  <button
                    type="button"
                    disabled={!nextTicket}
                    onClick={() => void callNext()}
                    className="ql-btn-primary px-4 py-2 text-sm"
                  >
                    {nextTicket ? `Sıradakini çağır (${nextTicket.ticketCode})` : 'Bekleyen yok'}
                  </button>
                </div>
              </div>

              {notice && (
                <div
                  className="rounded-xl border px-4 py-2.5 text-sm font-medium"
                  style={{
                    backgroundColor: 'var(--ql-status-completed-bg)',
                    borderColor: 'var(--ql-status-completed-fg)',
                    color: 'var(--ql-status-completed-fg)',
                  }}
                >
                  {notice}
                </div>
              )}

              {errorMsg && (
                <div
                  className="rounded-xl border px-4 py-2.5 text-sm font-medium"
                  style={{
                    backgroundColor: 'var(--ql-status-cancelled-bg)',
                    borderColor: 'var(--ql-status-cancelled-fg)',
                    color: 'var(--ql-status-cancelled-fg)',
                  }}
                >
                  {errorMsg}
                </div>
              )}

              {/* LIVE QUEUE SECTION */}
              {section === 'queue' && (
                <div className="grid gap-6 xl:grid-cols-3">
                  <div className="space-y-5 xl:col-span-2">
                    {/* Active Serving Counters */}
                    <div className="grid gap-3 sm:grid-cols-2">
                      {servingEntries.length === 0 ? (
                        <div className="ql-surface col-span-2 rounded-xl p-6 text-center text-sm" style={{ color: 'var(--ql-text-muted)' }}>
                          Şu an servis edilen bilet yok. Sıradaki müşteriyi çağırmak için üstteki butonu kullanın.
                        </div>
                      ) : (
                        servingEntries.map((entry) => (
                          <div
                            key={entry.id}
                            className="ql-surface rounded-xl p-4"
                            style={{ borderLeft: '4px solid var(--ql-accent-primary)' }}
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium" style={{ color: 'var(--ql-text-secondary)' }}>
                                {entry.counterName ?? 'Ana gişe'}
                              </span>
                              <StatusBadge tone="called">Hizmet veriliyor</StatusBadge>
                            </div>
                            <div className="mt-2 flex items-baseline gap-2.5">
                              <span className="font-mono-tabular text-2xl font-bold">{entry.ticketCode}</span>
                              <span className="text-sm font-medium">{entry.customerName}</span>
                            </div>
                            {entry.itemSummary && (
                              <p className="mt-1 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                                {entry.itemSummary} ({formatCurrency(entry.totalPrice)})
                              </p>
                            )}
                            <div className="mt-4 flex gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void runAction(async () => {
                                    const res = await api.post<{ snapshot: QueueSnapshotPayload }>(`/api/queues/entries/${entry.id}/complete`, {});
                                    setSnapshot(res.snapshot);
                                  }, `${entry.ticketCode} tamamlandı.`)
                                }
                                className="ql-btn-primary flex-1 py-1.5 text-xs"
                              >
                                Tamamla
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void runAction(async () => {
                                    const res = await api.post<{ snapshot: QueueSnapshotPayload }>(`/api/queues/entries/${entry.id}/no-show`, {});
                                    setSnapshot(res.snapshot);
                                  }, `${entry.ticketCode} gelmedi olarak işaretlendi.`)
                                }
                                className="ql-btn-secondary px-3 py-1.5 text-xs"
                              >
                                Gelmedi
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Waiting Queue Table */}
                    <div className="ql-surface overflow-hidden rounded-xl">
                      <div className="border-b px-4 py-3" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                        <h2 className="font-display text-sm font-semibold">Bekleyen sıra listesi ({waitingEntries.length})</h2>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead>
                            <tr
                              className="border-b text-xs"
                              style={{
                                backgroundColor: 'var(--ql-bg-subtle)',
                                borderColor: 'var(--ql-border-subtle)',
                                color: 'var(--ql-text-secondary)',
                              }}
                            >
                              <th className="px-4 py-2.5 font-medium">Bilet</th>
                              <th className="px-4 py-2.5 font-medium">Müşteri</th>
                              <th className="px-4 py-2.5 font-medium">Sipariş</th>
                              <th className="px-4 py-2.5 font-medium">Durum</th>
                              <th className="px-4 py-2.5 font-medium">Tahmini</th>
                              <th className="px-4 py-2.5 text-right font-medium">İşlemler</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                            {waitingEntries.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="px-4 py-8 text-center text-xs" style={{ color: 'var(--ql-text-muted)' }}>
                                  Bekleyen müşteri bulunmuyor.
                                </td>
                              </tr>
                            ) : (
                              waitingEntries.map((entry) => (
                                <tr key={entry.id}>
                                  <td className="px-4 py-3">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono-tabular font-semibold">{entry.ticketCode}</span>
                                      {entry.priority !== 'NORMAL' && <StatusBadge tone="vip">{entry.priority}</StatusBadge>}
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 font-medium">{entry.customerName}</td>
                                  <td className="px-4 py-3 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                                    {entry.itemSummary ?? '—'}
                                  </td>
                                  <td className="px-4 py-3 text-xs">
                                    {entry.arrivalConfirmedAt ? (
                                      <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--ql-status-completed-fg)' }}>
                                        <UserCheck className="h-3.5 w-3.5" />
                                        İşletmede
                                      </span>
                                    ) : (
                                      <span style={{ color: 'var(--ql-text-muted)' }}>Bekliyor</span>
                                    )}
                                  </td>
                                  <td className="px-4 py-3 font-mono-tabular text-xs">
                                    {formatWaitDuration(entry.estimatedWaitSeconds)}
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => void callNext(undefined, entry.id)}
                                        className="ql-btn-secondary px-2 py-1 text-xs"
                                      >
                                        Çağır
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const nextP = entry.priority === 'VIP' ? 'NORMAL' : 'VIP';
                                          void runAction(async () => {
                                            const res = await api.patch<{ snapshot: QueueSnapshotPayload }>(
                                              `/api/queues/entries/${entry.id}/priority`,
                                              { priority: nextP },
                                            );
                                            setSnapshot(res.snapshot);
                                          }, `${entry.ticketCode} önceliği ${translateStatus(nextP)} olarak güncellendi.`);
                                        }}
                                        className="ql-btn-secondary px-2 py-1 text-xs"
                                      >
                                        {entry.priority === 'VIP' ? 'Normal' : 'VIP'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void runAction(async () => {
                                            const res = await api.post<{ snapshot: QueueSnapshotPayload }>(`/api/queues/entries/${entry.id}/cancel`, {});
                                            setSnapshot(res.snapshot);
                                          }, `${entry.ticketCode} iptal edildi.`)
                                        }
                                        className="ql-btn-secondary px-2 py-1 text-xs"
                                      >
                                        İptal
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {/* Compact Right Summary Rail */}
                  <div className="space-y-4">
                    <div className="ql-surface divide-y rounded-xl" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                      <div className="flex items-start justify-between gap-3 p-4">
                        <div>
                          <p className="text-xs font-medium" style={{ color: 'var(--ql-text-muted)' }}>Bekleyen sıra</p>
                          <p className="mt-1 font-mono-tabular text-2xl font-bold">{waitingEntries.length} kişi</p>
                        </div>
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: 'var(--ql-accent-soft)', color: 'var(--ql-accent-primary)' }}
                        >
                          <Users className="h-4.5 w-4.5" strokeWidth={1.85} />
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-3 p-4">
                        <div>
                          <p className="text-xs font-medium" style={{ color: 'var(--ql-text-muted)' }}>Ortalama servis süresi</p>
                          <p className="mt-1 font-mono-tabular text-2xl font-bold">
                            {((snapshot?.avgServiceSeconds ?? 300) / 60).toFixed(1)} dk
                          </p>
                        </div>
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: 'var(--ql-status-waiting-bg)', color: 'var(--ql-status-waiting-fg)' }}
                        >
                          <Clock className="h-4.5 w-4.5" strokeWidth={1.85} />
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-3 p-4">
                        <div>
                          <p className="text-xs font-medium" style={{ color: 'var(--ql-text-muted)' }}>30 günlük ciro / net kâr</p>
                          <p className="mt-1 font-mono-tabular text-lg font-bold">
                            {formatCurrency(analytics?.summary.totalRevenue ?? 0)}
                          </p>
                          <p className="text-xs" style={{ color: 'var(--ql-status-completed-fg)' }}>
                            Net kâr: {formatCurrency(analytics?.summary.netProfit ?? 0)}
                          </p>
                        </div>
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: 'var(--ql-status-completed-bg)', color: 'var(--ql-status-completed-fg)' }}
                        >
                          <Wallet className="h-4.5 w-4.5" strokeWidth={1.85} />
                        </span>
                      </div>
                    </div>

                    {kioskEnabled && (
                      <Link
                        href={`/kiosk/${currentBiz.slug}/tv`}
                        target="_blank"
                        className="ql-btn-secondary flex w-full items-center justify-center gap-2 py-2.5 text-xs"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        TV Kiosk ekranını aç
                      </Link>
                    )}
                  </div>
                </div>
              )}

              {/* OPTIONAL KIOSK / TV MODE SECTION */}
              {section === 'kiosk' && (
                <div className="max-w-3xl space-y-5">
                  <div className="ql-surface space-y-4 rounded-xl p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="font-display text-lg font-bold">İsteğe bağlı TV / Kiosk ekran modu</h2>
                        <p className="mt-1 text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
                          İşletmenizde bekleme salonu TV ekranı veya giriş tableti varsa bu özelliği açabilirsiniz. İhtiyacınız yoksa kapalı kalır ve hiçbir ek arayüz gösterilmez.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void updateSettings({ kioskEnabled: !kioskEnabled })}
                        className={kioskEnabled ? 'ql-btn-primary px-4 py-2 text-xs' : 'ql-btn-secondary px-4 py-2 text-xs'}
                      >
                        {kioskEnabled ? 'Etkin (Kapat)' : 'Kapalı (Etkinleştir)'}
                      </button>
                    </div>

                    {kioskEnabled && (
                      <div className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                        <label className="flex items-center justify-between text-sm">
                          <span>Tablet self-check-in modu (müşteri giriş tabletinden bilet alabilsin)</span>
                          <input
                            type="checkbox"
                            checked={currentBiz.settings?.kioskCheckinEnabled ?? false}
                            onChange={(e) => void updateSettings({ kioskCheckinEnabled: e.target.checked })}
                          />
                        </label>
                        <label className="flex items-center justify-between text-sm">
                          <span>Çağrılan numarayı Türkçe sesli anons et (TTS + zil sesi)</span>
                          <input
                            type="checkbox"
                            checked={currentBiz.settings?.kioskVoiceEnabled ?? true}
                            onChange={(e) => void updateSettings({ kioskVoiceEnabled: e.target.checked })}
                          />
                        </label>
                        <label className="flex items-center justify-between text-sm">
                          <span>TV ekranı köşesinde QR kod göster</span>
                          <input
                            type="checkbox"
                            checked={currentBiz.settings?.kioskShowQr ?? true}
                            onChange={(e) => void updateSettings({ kioskShowQr: e.target.checked })}
                          />
                        </label>

                        <div className="flex flex-wrap gap-2 pt-3">
                          <button type="button" onClick={() => void createPairing('TV_DISPLAY')} className="ql-btn-primary px-3.5 py-2 text-xs">
                            TV ekranı eşleştirme kodu üret
                          </button>
                          {currentBiz.settings?.kioskCheckinEnabled && (
                            <button type="button" onClick={() => void createPairing('SELF_CHECKIN')} className="ql-btn-secondary px-3.5 py-2 text-xs">
                              Check-in tableti kodu üret
                            </button>
                          )}
                          <Link
                            href={`/kiosk/${currentBiz.slug}/tv`}
                            target="_blank"
                            className="ql-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            TV ekranı önizleme
                          </Link>
                        </div>

                        {lastPairingCode && (
                          <div
                            className="rounded-lg border p-4"
                            style={{ backgroundColor: 'var(--ql-accent-soft)', borderColor: 'var(--ql-accent-primary)' }}
                          >
                            <p className="text-xs font-medium" style={{ color: 'var(--ql-accent-primary)' }}>
                              {lastPairingCode.label} için 15 dakika geçerli eşleştirme kodu:
                            </p>
                            <p className="mt-1 font-mono-tabular text-3xl font-bold tracking-widest">
                              {lastPairingCode.code}
                            </p>
                            <p className="mt-1 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                              TV veya tablet tarayıcısında <strong>/kiosk/pair</strong> adresini açıp bu kodu girin.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {kioskEnabled && (
                    <div className="ql-surface overflow-hidden rounded-xl">
                      <div className="border-b px-5 py-3" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                        <h3 className="font-display text-sm font-semibold">Eşleştirilmiş cihazlar ({kioskDevices.length})</h3>
                      </div>
                      <div className="divide-y" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                        {kioskDevices.length === 0 ? (
                          <div className="p-6 text-center text-xs" style={{ color: 'var(--ql-text-muted)' }}>
                            Henüz eşleştirilmiş TV veya tablet yok.
                          </div>
                        ) : (
                          kioskDevices.map((d) => (
                            <div key={d.id} className="flex items-center justify-between px-5 py-3 text-sm">
                              <div>
                                <p className="font-medium">{d.label}</p>
                                <p className="font-mono-tabular text-xs" style={{ color: 'var(--ql-text-muted)' }}>
                                  {d.mode} {d.pairingCode ? `• Kod: ${d.pairingCode}` : '• Eşleştirildi'}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  void runAction(async () => {
                                    await api.delete(`/api/kiosk/${currentBiz.id}/devices/${d.id}`);
                                    await loadOperationalData(currentBiz.id);
                                  }, 'Cihaz kaldırıldı.')
                                }
                                className="ql-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Kaldır
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* PRODUCTS & STOCK SECTION */}
              {section === 'products' && (
                <div className="space-y-5">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void runAction(async () => {
                        await api.post(`/api/products/business/${currentBiz.id}`, {
                          name: newProdName,
                          price: Number(newProdPrice),
                          cost: Number(newProdCost),
                          durationMinutes: Number(newProdDuration),
                          trackStock: newProdTrackStock,
                          stockQuantity: newProdTrackStock ? Number(newProdStock) : null,
                        });
                        setNewProdName('');
                        await loadOperationalData(currentBiz.id);
                      }, 'Ürün / hizmet eklendi.');
                    }}
                    className="ql-surface grid gap-3 rounded-xl p-4 sm:grid-cols-6"
                  >
                    <input value={newProdName} onChange={(e) => setNewProdName(e.target.value)} required placeholder="Ürün / hizmet adı" className="ql-input px-3 py-2 text-sm sm:col-span-2" />
                    <input type="number" step="0.01" value={newProdPrice} onChange={(e) => setNewProdPrice(e.target.value)} placeholder="Fiyat" className="ql-input px-3 py-2 text-sm" />
                    <input type="number" step="0.01" value={newProdCost} onChange={(e) => setNewProdCost(e.target.value)} placeholder="Maliyet" className="ql-input px-3 py-2 text-sm" />
                    <input type="number" value={newProdDuration} onChange={(e) => setNewProdDuration(e.target.value)} placeholder="Süre (dk)" className="ql-input px-3 py-2 text-sm" />
                    <button type="submit" className="ql-btn-primary inline-flex items-center justify-center gap-1 text-sm">
                      <Plus className="h-4 w-4" />
                      Ekle
                    </button>
                    <label className="flex items-center gap-2 text-xs sm:col-span-3" style={{ color: 'var(--ql-text-secondary)' }}>
                      <input type="checkbox" checked={newProdTrackStock} onChange={(e) => setNewProdTrackStock(e.target.checked)} />
                      Stok takibi yap
                      {newProdTrackStock && (
                        <input type="number" value={newProdStock} onChange={(e) => setNewProdStock(e.target.value)} className="ql-input ml-2 w-20 px-2 py-1 text-xs" />
                      )}
                    </label>
                  </form>

                  <div className="ql-surface divide-y rounded-xl" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                    {products.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{p.name}</p>
                            {p.isOffSale && <StatusBadge tone="cancelled">Satış dışı</StatusBadge>}
                          </div>
                          <p className="font-mono-tabular text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                            Satış: {formatCurrency(Number(p.price))} • Maliyet: {formatCurrency(Number(p.cost))} • {p.durationMinutes} dk •{' '}
                            {p.trackStock ? `Stok: ${p.stockQuantity ?? 0}` : 'Sınırsız hizmet'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void runAction(async () => {
                                await api.patch(`/api/products/${p.id}`, { isOffSale: !p.isOffSale });
                                await loadOperationalData(currentBiz.id);
                              }, p.isOffSale ? 'Ürün tekrar satışa açıldı.' : 'Ürün satış dışı bırakıldı.')
                            }
                            className="ql-btn-secondary px-2.5 py-1 text-xs"
                          >
                            {p.isOffSale ? 'Satışa aç' : 'Satış dışı bırak'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void runAction(async () => {
                                await api.delete(`/api/products/${p.id}`);
                                await loadOperationalData(currentBiz.id);
                              }, 'Ürün silindi.')
                            }
                            className="ql-btn-secondary px-2 py-1 text-xs"
                          >
                            Sil
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* APPOINTMENTS SECTION */}
              {section === 'appointments' && (
                <div className="space-y-5">
                  <div className="ql-surface flex flex-wrap items-end gap-3 rounded-xl p-4">
                    <div>
                      <label className="mb-1 block text-xs" style={{ color: 'var(--ql-text-secondary)' }}>Tarih</label>
                      <input type="date" value={slotDate} onChange={(e) => setSlotDate(e.target.value)} className="ql-input px-3 py-1.5 text-sm" />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(async () => {
                          const res = await api.post<{ createdCount: number }>(`/api/appointments/business/${currentBiz.id}/slots/generate`, {
                            date: slotDate,
                            startHour: 9,
                            endHour: 18,
                            slotMinutes: 30,
                          });
                          setNotice(`${res.createdCount} adet 30 dk randevu slotu açıldı.`);
                        })
                      }
                      className="ql-btn-primary px-4 py-2 text-xs"
                    >
                      09:00–18:00 slotları üret (30 dk)
                    </button>
                  </div>

                  <div className="ql-surface divide-y rounded-xl" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                    {appointments.length === 0 ? (
                      <div className="p-8 text-center text-xs" style={{ color: 'var(--ql-text-muted)' }}>Henüz randevu yok.</div>
                    ) : (
                      appointments.map((a) => (
                        <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                          <div>
                            <p className="font-medium">{a.customer?.name ?? a.guestName ?? 'Misafir'} — {a.serviceName}</p>
                            <p className="font-mono-tabular text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                              {new Date(a.dateTime).toLocaleString('tr-TR')}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge
                              withDot
                              tone={
                                a.status === 'CONFIRMED' || a.status === 'COMPLETED'
                                  ? 'completed'
                                  : a.status === 'PENDING'
                                    ? 'waiting'
                                    : 'cancelled'
                              }
                            >
                              {translateStatus(a.status)}
                            </StatusBadge>
                            {a.status === 'PENDING' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void runAction(async () => {
                                    await api.patch(`/api/appointments/${a.id}/status`, { status: 'CONFIRMED' });
                                    await loadOperationalData(currentBiz.id);
                                  }, 'Randevu onaylandı.')
                                }
                                className="ql-btn-primary inline-flex items-center gap-1 px-2.5 py-1 text-xs"
                              >
                                <Check className="h-3 w-3" />
                                Onayla
                              </button>
                            )}
                            {a.status === 'CONFIRMED' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void runAction(async () => {
                                    await api.patch(`/api/appointments/${a.id}/status`, { status: 'COMPLETED' });
                                    await loadOperationalData(currentBiz.id);
                                  }, 'Randevu tamamlandı.')
                                }
                                className="ql-btn-primary px-2.5 py-1 text-xs"
                              >
                                Tamamla
                              </button>
                            )}
                            {(a.status === 'PENDING' || a.status === 'CONFIRMED') && (
                              <button
                                type="button"
                                onClick={() =>
                                  void runAction(async () => {
                                    await api.patch(`/api/appointments/${a.id}/status`, { status: 'CANCELLED' });
                                    await loadOperationalData(currentBiz.id);
                                  }, 'Randevu iptal edildi.')
                                }
                                className="ql-btn-secondary px-2.5 py-1 text-xs"
                              >
                                İptal
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* DISCOUNTS SECTION */}
              {section === 'discounts' && (
                <div className="space-y-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void runAction(async () => {
                        await api.post(`/api/discounts/business/${currentBiz.id}`, {
                          code: newCouponCode.trim().toUpperCase(),
                          type: 'PERCENTAGE',
                          value: Number(newCouponVal),
                          maxUsageCount: 100,
                        });
                        setNewCouponCode('');
                        await loadOperationalData(currentBiz.id);
                      }, 'Kupon oluşturuldu.');
                    }}
                    className="ql-surface flex flex-wrap gap-3 rounded-xl p-4"
                  >
                    <input value={newCouponCode} onChange={(e) => setNewCouponCode(e.target.value)} required placeholder="Kupon kodu (ör. YAZ20)" className="ql-input px-3 py-2 text-sm" />
                    <input type="number" value={newCouponVal} onChange={(e) => setNewCouponVal(e.target.value)} placeholder="İndirim %" className="ql-input w-28 px-3 py-2 text-sm" />
                    <button type="submit" className="ql-btn-primary px-4 py-2 text-xs">Kupon oluştur</button>
                  </form>

                  <div className="ql-surface divide-y rounded-xl" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                    {discounts.map((d) => (
                      <div key={d.id} className="flex items-center justify-between px-5 py-3 text-sm">
                        <div>
                          <span className="font-mono-tabular font-bold">{d.code}</span>
                          <span className="ml-2 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                            {d.type === 'PERCENTAGE' ? `%${d.value}` : `₺ ${d.value}`} • Kullanım: {d.usedCount}/{d.maxUsageCount}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(async () => {
                              await api.delete(`/api/discounts/${d.id}`);
                              await loadOperationalData(currentBiz.id);
                            }, 'Kupon silindi.')
                          }
                          className="ql-btn-secondary px-2.5 py-1 text-xs"
                        >
                          Sil
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ANALYTICS SECTION */}
              {section === 'analytics' && analytics && (
                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      {
                        label: 'Tamamlanan bilet',
                        value: String(analytics.summary.completedCount),
                        Icon: CheckCircle2,
                        iconBg: 'var(--ql-status-completed-bg)',
                        iconColor: 'var(--ql-status-completed-fg)',
                      },
                      {
                        label: 'No-show oranı',
                        value: `%${analytics.summary.noShowRate}`,
                        Icon: UserX,
                        iconBg: 'var(--ql-status-waiting-bg)',
                        iconColor: 'var(--ql-status-waiting-fg)',
                      },
                      {
                        label: 'Toplam ciro',
                        value: formatCurrency(analytics.summary.totalRevenue),
                        Icon: Wallet,
                        iconBg: 'var(--ql-accent-soft)',
                        iconColor: 'var(--ql-accent-primary)',
                      },
                      {
                        label: 'Net kâr',
                        value: formatCurrency(analytics.summary.netProfit),
                        Icon: TrendingUp,
                        iconBg: 'var(--ql-pastel-repair)',
                        iconColor: '#3B82F6',
                      },
                    ].map(({ label, value, Icon, iconBg, iconColor }) => (
                      <div key={label} className="ql-surface flex items-start justify-between gap-3 rounded-xl p-4">
                        <div className="min-w-0">
                          <p className="text-xs font-medium" style={{ color: 'var(--ql-text-muted)' }}>{label}</p>
                          <p className="mt-1.5 font-mono-tabular text-xl font-bold">{value}</p>
                        </div>
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: iconBg, color: iconColor }}
                        >
                          <Icon className="h-4.5 w-4.5" strokeWidth={1.85} />
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="ql-surface rounded-xl p-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm font-semibold">Saatlik yoğunluk dağılımı</h3>
                      <button
                        type="button"
                        disabled={exportingCsv}
                        onClick={() => void downloadCsv()}
                        className="ql-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {exportingCsv ? 'İndiriliyor...' : 'CSV indir'}
                      </button>
                    </div>
                    <div className="mt-4 flex h-32 items-end gap-1">
                      {analytics.hourlyHeatmap.map((h) => {
                        const max = Math.max(1, ...analytics.hourlyHeatmap.map((x) => x.count));
                        const pct = Math.max(4, Math.round((h.count / max) * 100));
                        return (
                          <div key={h.hour} className="flex flex-1 flex-col items-center gap-1">
                            <div
                              className="w-full rounded-t-sm"
                              style={{
                                height: `${pct}%`,
                                backgroundColor: h.count > 0 ? 'var(--ql-accent-primary)' : 'var(--ql-border-subtle)',
                              }}
                              title={`${h.hour}:00 — ${h.count} giriş`}
                            />
                            <span className="font-mono-tabular text-[10px]" style={{ color: 'var(--ql-text-muted)' }}>
                              {h.hour % 3 === 0 ? h.hour : ''}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* PRINTABLE QR POSTER SECTION */}
              {section === 'qr' && (
                <div className="ql-surface max-w-md space-y-4 rounded-xl p-6 text-center">
                  <h2 className="font-display text-lg font-bold">{currentBiz.name} — QR Sıra Afişi</h2>
                  <p className="text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                    Müşteriler bu QR kodu okutarak uygulama indirmeden anında sıraya katılabilir.
                  </p>
                  <div className="mx-auto inline-block rounded-xl border bg-white p-5" style={{ borderColor: 'var(--ql-border-strong)' }}>
                    <QRCodeSVG value={`${appOrigin}/q/${currentBiz.slug}`} size={200} />
                  </div>
                  <p className="font-mono-tabular text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                    {appOrigin}/q/{currentBiz.slug}
                  </p>
                </div>
              )}

              {/* GENERAL SETTINGS SECTION */}
              {section === 'settings' && currentBiz.settings && (
                <div className="ql-surface max-w-2xl space-y-4 rounded-xl p-6">
                  <h2 className="font-display text-lg font-bold">Operasyonel özellik anahtarları</h2>
                  {([
                    { key: 'preorderEnabled', label: 'Ön sipariş ve sepet aktif' },
                    { key: 'chatEnabled', label: 'Müşteri canlı sohbeti aktif' },
                    { key: 'vipLaneEnabled', label: 'VIP / Acil öncelik şeridi aktif' },
                    { key: 'geofenceCheckinEnabled', label: 'Konum doğrulamalı (Geofence) "Geldim" kontrolü' },
                    { key: 'kioskEnabled', label: 'İsteğe bağlı TV / Kiosk bekleme ekranı modu' },
                  ] as const).map((item) => (
                    <label key={item.key} className="flex items-center justify-between border-b py-2.5 text-sm" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                      <span>{item.label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(currentBiz.settings?.[item.key])}
                        onChange={(e) => void updateSettings({ [item.key]: e.target.checked })}
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
