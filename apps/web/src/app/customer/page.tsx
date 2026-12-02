'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createQueueLessSocket } from '@queueless/api-client';
import { Bell, Calendar, History, Ticket, Check } from 'lucide-react';
import { TopNav } from '@/components/shell';
import { LiveTicketCard, StatusBadge } from '@/components/ui';
import { api, formatCurrency, getStoredAccessToken, WS_URL } from '@/lib/api';
import { useAuth } from '@/providers/auth-provider';

interface ActiveEntry {
  id: string;
  businessId: string;
  ticketCode: string;
  status: string;
  aheadCount: number;
  estimatedWaitSeconds: number;
  totalPrice: number;
  arrivalConfirmedAt: string | null;
  business: { slug: string; name: string };
  counter: { name: string } | null;
  items: Array<{ productNameSnapshot: string; quantity: number }>;
}

interface AppointmentRow {
  id: string;
  dateTime: string;
  serviceName: string;
  status: string;
  finalPrice: number;
  business: { name: string; slug: string };
}

interface NotificationRow {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export default function CustomerPortalPage() {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<'tickets' | 'appointments' | 'history' | 'notifications'>('tickets');
  const [activeEntries, setActiveEntries] = useState<ActiveEntry[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [historyEntries, setHistoryEntries] = useState<Array<{ id: string; ticketCode: string; status: string; totalPrice: number; joinedAt: string; business: { id: string; name: string }; rating: { rating: number } | null }>>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const loadAll = useCallback(async () => {
    if (!user) return;
    try {
      const [activeRes, apptRes, histRes, notifRes] = await Promise.all([
        api.get<{ entries: ActiveEntry[] }>('/api/queues/mine/active'),
        api.get<{ appointments: AppointmentRow[] }>('/api/appointments/mine'),
        api.get<{ queueHistory: typeof historyEntries }>('/api/history/mine'),
        api.get<{ notifications: NotificationRow[] }>('/api/notifications'),
      ]);
      setActiveEntries(activeRes.entries);
      setAppointments(apptRes.appointments);
      setHistoryEntries(histRes.queueHistory);
      setNotifications(notifRes.notifications);
    } catch {
      // Ignore transient errors
    }
  }, [user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!user) return;
    const token = getStoredAccessToken();
    if (!token) return;
    const socket = createQueueLessSocket(WS_URL, { accessToken: token });
    activeEntries.forEach((e) => socket.emit('join:business', e.businessId));

    socket.on('queue:snapshot', () => void loadAll());
    socket.on('queue:called', (p) => {
      setFeedback(`Sıra sizde! ${p.businessName} — Bilet ${p.ticketCode}${p.counterName ? ` (${p.counterName})` : ''}`);
      void loadAll();
    });
    socket.on('notification:new', () => void loadAll());

    return () => {
      socket.disconnect();
    };
  }, [user, activeEntries.length, loadAll]);

  const confirmArrival = async (entryId: string) => {
    setBusyId(entryId);
    setFeedback('');
    try {
      const coords = await new Promise<{ latitude?: number; longitude?: number }>((resolve) => {
        if (!navigator.geolocation) return resolve({});
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
          () => resolve({}),
          { timeout: 4000 },
        );
      });
      await api.post(`/api/queues/entries/${entryId}/arrival`, coords);
      await loadAll();
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : 'Konum doğrulanamadı');
    } finally {
      setBusyId(null);
    }
  };

  const cancelEntry = async (entryId: string) => {
    setBusyId(entryId);
    try {
      await api.post(`/api/queues/entries/${entryId}/cancel`, {});
      await loadAll();
    } finally {
      setBusyId(null);
    }
  };

  const rateEntry = async (businessId: string, queueEntryId: string, rating: number) => {
    await api.post('/api/history/ratings', { businessId, queueEntryId, rating });
    await loadAll();
  };

  if (authLoading) return null;

  if (!user) {
    return (
      <div className="min-h-screen">
        <TopNav />
        <div className="mx-auto max-w-md px-4 py-16 text-center">
          <div className="ql-surface space-y-4 rounded-xl p-8">
            <h1 className="font-display text-xl font-bold">Müşteri paneli</h1>
            <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
              Aktif biletlerinizi, randevularınızı ve geçmişinizi görmek için giriş yapın.
            </p>
            <Link href="/login" className="ql-btn-primary inline-block px-5 py-2.5 text-sm">
              Giriş yap
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--ql-border-subtle)' }}>
          <div>
            <h1 className="font-display text-2xl font-bold">Merhaba, {user.name}</h1>
            <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
              Aktif sıralarınızı ve randevularınızı canlı takip edin.
            </p>
          </div>
          <Link href="/" className="ql-btn-primary px-4 py-2 text-sm">
            Yeni sıraya katıl
          </Link>
        </div>

        {feedback && (
          <div
            className="mt-4 rounded-lg border px-4 py-3 text-sm font-medium"
            style={{
              backgroundColor: 'var(--ql-accent-soft)',
              borderColor: 'var(--ql-accent-primary)',
              color: 'var(--ql-accent-primary)',
            }}
          >
            {feedback}
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-1.5 border-b pb-3" style={{ borderColor: 'var(--ql-border-subtle)' }}>
          {([
            { id: 'tickets', label: `Aktif biletler (${activeEntries.length})`, Icon: Ticket },
            { id: 'appointments', label: `Randevular (${appointments.length})`, Icon: Calendar },
            { id: 'history', label: 'Geçmiş', Icon: History },
            { id: 'notifications', label: `Bildirimler (${notifications.filter((n) => !n.isRead).length})`, Icon: Bell },
          ] as const).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors"
              style={{
                backgroundColor: tab === id ? 'var(--ql-accent-soft)' : 'transparent',
                color: tab === id ? 'var(--ql-accent-primary)' : 'var(--ql-text-secondary)',
              }}
            >
              <Icon className="h-4 w-4" strokeWidth={1.5} />
              {label}
            </button>
          ))}
        </div>

        <section className="mt-6">
          {tab === 'tickets' && (
            activeEntries.length === 0 ? (
              <div className="ql-surface rounded-xl p-10 text-center text-sm" style={{ color: 'var(--ql-text-muted)' }}>
                Şu an aktif bir sıranız yok. Keşfet sayfasından bir işletmeye katılabilirsiniz.
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {activeEntries.map((entry) => (
                  <LiveTicketCard
                    key={entry.id}
                    businessName={entry.business.name}
                    ticketCode={entry.ticketCode}
                    status={entry.status}
                    aheadCount={entry.aheadCount}
                    estimatedWaitSeconds={entry.estimatedWaitSeconds}
                    counterName={entry.counter?.name}
                    itemSummary={
                      entry.items.length > 0
                        ? entry.items.map((i) => `${i.quantity}x ${i.productNameSnapshot}`).join(', ')
                        : null
                    }
                    totalPrice={entry.totalPrice}
                    arrivalConfirmed={Boolean(entry.arrivalConfirmedAt)}
                    onConfirmArrival={() => void confirmArrival(entry.id)}
                    onCancel={() => void cancelEntry(entry.id)}
                    busy={busyId === entry.id}
                  />
                ))}
              </div>
            )
          )}

          {tab === 'appointments' && (
            <div className="ql-surface divide-y rounded-xl" style={{ borderColor: 'var(--ql-border-subtle)' }}>
              {appointments.length === 0 ? (
                <div className="p-8 text-center text-sm" style={{ color: 'var(--ql-text-muted)' }}>
                  Henüz randevunuz bulunmuyor.
                </div>
              ) : (
                appointments.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
                    <div>
                      <p className="font-semibold">{a.business.name} — {a.serviceName}</p>
                      <p className="font-mono-tabular text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                        {new Date(a.dateTime).toLocaleString('tr-TR')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {a.finalPrice > 0 && <span className="font-mono-tabular font-semibold">{formatCurrency(a.finalPrice)}</span>}
                      <StatusBadge tone={a.status === 'CONFIRMED' ? 'called' : a.status === 'CANCELLED' ? 'cancelled' : 'neutral'}>
                        {a.status}
                      </StatusBadge>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="ql-surface divide-y rounded-xl" style={{ borderColor: 'var(--ql-border-subtle)' }}>
              {historyEntries.length === 0 ? (
                <div className="p-8 text-center text-sm" style={{ color: 'var(--ql-text-muted)' }}>
                  Henüz geçmiş sıra kaydınız yok.
                </div>
              ) : (
                historyEntries.map((h) => (
                  <div key={h.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
                    <div>
                      <span className="mr-2 font-mono-tabular font-bold">{h.ticketCode}</span>
                      <span className="font-medium">{h.business.name}</span>
                      <p className="text-xs" style={{ color: 'var(--ql-text-muted)' }}>
                        {new Date(h.joinedAt).toLocaleString('tr-TR')} • {formatCurrency(h.totalPrice)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge tone={h.status === 'COMPLETED' ? 'completed' : 'neutral'}>{h.status}</StatusBadge>
                      {h.status === 'COMPLETED' && !h.rating && (
                        <div className="flex items-center gap-1">
                          {[3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => void rateEntry(h.business.id, h.id, star)}
                              className="ql-btn-secondary px-2 py-0.5 text-xs"
                            >
                              {star}★
                            </button>
                          ))}
                        </div>
                      )}
                      {h.rating && <StatusBadge tone="called">{h.rating.rating}★ verildi</StatusBadge>}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={async () => {
                    await api.post('/api/notifications/read-all', {});
                    await loadAll();
                  }}
                  className="ql-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                >
                  <Check className="h-3.5 w-3.5" />
                  Tümünü okundu işaretle
                </button>
              </div>
              <div className="ql-surface divide-y rounded-xl" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                {notifications.length === 0 ? (
                  <div className="p-8 text-center text-sm" style={{ color: 'var(--ql-text-muted)' }}>
                    Bildiriminiz yok.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className="flex items-start justify-between gap-4 px-5 py-3.5 text-sm">
                      <div>
                        <p className={n.isRead ? 'font-normal' : 'font-semibold'}>{n.title}</p>
                        <p className="text-xs" style={{ color: 'var(--ql-text-secondary)' }}>{n.body}</p>
                      </div>
                      <span className="shrink-0 font-mono-tabular text-xs" style={{ color: 'var(--ql-text-muted)' }}>
                        {new Date(n.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
