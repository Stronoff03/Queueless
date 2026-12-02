'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createQueueLessSocket } from '@queueless/api-client';
import type { QueueSnapshotPayload } from '@queueless/shared';
import { LiveTicketCard, StatusBadge } from '@/components/ui';
import { api, formatCurrency, WS_URL } from '@/lib/api';

interface Product {
  id: string;
  name: string;
  price: string;
  durationMinutes: number;
}

interface BusinessPublic {
  id: string;
  slug: string;
  name: string;
  address: string | null;
  waitingCount: number;
  queue: { isOpen: boolean; isPaused: boolean } | null;
  products: Product[];
}

interface GuestTicketState {
  id: string;
  ticketCode: string;
  status: string;
  aheadCount: number;
  estimatedWaitSeconds: number;
  counterName: string | null;
  totalPrice: number;
  arrivalConfirmedAt: string | null;
  itemSummary: string | null;
}

export default function GuestQrQueuePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const storageKey = `ql_guest_ticket_${slug}`;

  const [business, setBusiness] = useState<BusinessPublic | null>(null);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [selectedItems, setSelectedItems] = useState<Record<string, number>>({});
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [ticket, setTicket] = useState<GuestTicketState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadGuestStatus = useCallback(async (token: string) => {
    try {
      const res = await api.get<{
        entry: {
          id: string;
          ticketCode: string;
          status: string;
          aheadCount: number;
          estimatedWaitSeconds: number;
          counter: { name: string } | null;
          totalPrice: number;
          arrivalConfirmedAt: string | null;
          items: Array<{ productNameSnapshot: string; quantity: number }>;
        };
      }>('/api/queues/guest/me', {
        skipAuth: true,
        extraHeaders: { 'x-guest-token': token },
      });
      setTicket({
        id: res.entry.id,
        ticketCode: res.entry.ticketCode,
        status: res.entry.status,
        aheadCount: res.entry.aheadCount,
        estimatedWaitSeconds: res.entry.estimatedWaitSeconds,
        counterName: res.entry.counter?.name ?? null,
        totalPrice: res.entry.totalPrice,
        arrivalConfirmedAt: res.entry.arrivalConfirmedAt,
        itemSummary:
          res.entry.items.length > 0
            ? res.entry.items.map((i) => `${i.quantity}x ${i.productNameSnapshot}`).join(', ')
            : null,
      });
    } catch {
      window.localStorage.removeItem(storageKey);
      setGuestToken(null);
      setTicket(null);
    }
  }, [storageKey]);

  useEffect(() => {
    api
      .get<{ business: BusinessPublic }>(`/api/businesses/${slug}`, { skipAuth: true })
      .then((res) => setBusiness(res.business))
      .catch(() => setError('İşletme bulunamadı'));

    const saved = window.localStorage.getItem(storageKey);
    if (saved) {
      setGuestToken(saved);
      void loadGuestStatus(saved);
    }
  }, [slug, storageKey, loadGuestStatus]);

  // Live Socket.IO updates for active guest ticket
  useEffect(() => {
    if (!guestToken || !business) return;
    const socket = createQueueLessSocket(WS_URL, { guestToken });
    socket.emit('join:business', business.id);

    socket.on('queue:snapshot', (snap: QueueSnapshotPayload) => {
      setTicket((prev) => {
        if (!prev) return prev;
        const idx = snap.entries.findIndex((e) => e.id === prev.id);
        if (idx === -1) return prev;
        const match = snap.entries[idx]!;
        return {
          ...prev,
          status: match.status,
          aheadCount: idx,
          estimatedWaitSeconds: match.estimatedWaitSeconds,
          counterName: match.counterName,
          arrivalConfirmedAt: match.arrivalConfirmedAt,
        };
      });
    });

    socket.on('queue:called', (payload) => {
      setTicket((prev) =>
        prev && prev.id === payload.entryId
          ? { ...prev, status: 'SERVING', counterName: payload.counterName, aheadCount: 0, estimatedWaitSeconds: 0 }
          : prev,
      );
    });

    return () => {
      socket.disconnect();
    };
  }, [guestToken, business]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    setError('');
    setBusy(true);
    try {
      const items = Object.entries(selectedItems)
        .filter(([, q]) => q > 0)
        .map(([productId, quantity]) => ({ productId, quantity }));
      const res = await api.post<{ guestToken: string }>(
        `/api/queues/${business.id}/guest-join`,
        { guestName, guestPhone: guestPhone || undefined, items, paymentMethod: 'PAY_AT_STORE' },
        { skipAuth: true },
      );
      window.localStorage.setItem(storageKey, res.guestToken);
      setGuestToken(res.guestToken);
      await loadGuestStatus(res.guestToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sıraya katılınamadı');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmArrival = async () => {
    if (!ticket || !guestToken) return;
    setBusy(true);
    setError('');
    try {
      const coords = await new Promise<{ latitude?: number; longitude?: number }>((resolve) => {
        if (!navigator.geolocation) return resolve({});
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
          () => resolve({}),
          { timeout: 4000 },
        );
      });
      await api.post(`/api/queues/entries/${ticket.id}/arrival`, coords, {
        skipAuth: true,
        extraHeaders: { 'x-guest-token': guestToken },
      });
      await loadGuestStatus(guestToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Varış onaylanamadı');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!ticket || !guestToken) return;
    setBusy(true);
    try {
      await api.post(`/api/queues/entries/${ticket.id}/cancel`, {}, {
        skipAuth: true,
        extraHeaders: { 'x-guest-token': guestToken },
      });
      window.localStorage.removeItem(storageKey);
      setGuestToken(null);
      setTicket(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İptal edilemedi');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-md space-y-5">
        <header className="flex items-center justify-between">
          <div>
            <Link href="/" className="text-xs font-medium" style={{ color: 'var(--ql-text-muted)' }}>
              QueueLess
            </Link>
            <h1 className="font-display text-lg font-bold">{business?.name ?? 'Yükleniyor...'}</h1>
          </div>
          <StatusBadge tone="called">Canlı</StatusBadge>
        </header>

        {error && (
          <div
            className="rounded-lg px-3.5 py-2.5 text-sm"
            style={{
              backgroundColor: 'var(--ql-status-cancelled-bg)',
              color: 'var(--ql-status-cancelled-fg)',
            }}
          >
            {error}
          </div>
        )}

        {ticket ? (
          <LiveTicketCard
            businessName={business?.name ?? ''}
            ticketCode={ticket.ticketCode}
            status={ticket.status}
            aheadCount={ticket.aheadCount}
            estimatedWaitSeconds={ticket.estimatedWaitSeconds}
            counterName={ticket.counterName}
            itemSummary={ticket.itemSummary}
            totalPrice={ticket.totalPrice}
            arrivalConfirmed={Boolean(ticket.arrivalConfirmedAt)}
            onConfirmArrival={handleConfirmArrival}
            onCancel={handleCancel}
            busy={busy}
          />
        ) : business ? (
          <form onSubmit={handleJoin} className="ql-surface space-y-5 rounded-xl p-6">
            <div>
              <h2 className="font-display text-lg font-semibold">Uygulamasız hızlı sıra al</h2>
              <p className="mt-1 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                Şu an {business.waitingCount} kişi bekliyor. Adınızı yazarak anında bilet numarası alın.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--ql-text-secondary)' }}>
                  Adınız
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Adınız Soyadınız"
                  className="ql-input w-full px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--ql-text-secondary)' }}>
                  Telefon (isteğe bağlı)
                </label>
                <input
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="05xx xxx xx xx"
                  className="ql-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            {business.products.length > 0 && (
              <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                <p className="text-xs font-medium" style={{ color: 'var(--ql-text-secondary)' }}>
                  Ürün veya hizmet seçin (isteğe bağlı)
                </p>
                {business.products.map((p) => {
                  const active = (selectedItems[p.id] ?? 0) > 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setSelectedItems((prev) => ({ ...prev, [p.id]: prev[p.id] ? 0 : 1 }))
                      }
                      className="flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--ql-accent-soft)' : 'var(--ql-bg-surface)',
                        borderColor: active ? 'var(--ql-accent-primary)' : 'var(--ql-border-subtle)',
                      }}
                    >
                      <span className="font-medium">{p.name}</span>
                      <span className="font-mono-tabular text-xs font-semibold">
                        {formatCurrency(Number(p.price))}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !business.queue?.isOpen}
              className="ql-btn-primary w-full py-2.5 text-sm"
            >
              {busy ? 'Bilet oluşturuluyor...' : 'Sıraya katıl'}
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
