'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, Check, ChevronLeft, Users } from 'lucide-react';
import { createQueueLessSocket } from '@queueless/api-client';
import type { QueueSnapshotPayload } from '@queueless/shared';
import { LiveTicketCard, StatusBadge } from '@/components/ui';
import { BrandLogo, LivePulseDot, MICRO_TAB_SPRING } from '@/components/motion-primitives';
import { api, formatCurrency, WS_URL } from '@/lib/api';
import { getVenuePhoto } from '@/lib/venues';
import { useAuth } from '@/providers/auth-provider';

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
  serviceMode: 'QUEUE' | 'APPOINTMENT' | 'BOTH';
  address: string | null;
  waitingCount: number;
  category?: { slug?: string; nameTr?: string };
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
  const { user } = useAuth();
  const storageKey = `ql_guest_ticket_${slug}`;
  const draftOrderKey = `ql_draft_order_${slug}`;

  const [business, setBusiness] = useState<BusinessPublic | null>(null);
  const [loadingBiz, setLoadingBiz] = useState(true);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [selectedItems, setSelectedItems] = useState<Record<string, number>>({});
  const [couponCode, setCouponCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'PAY_AT_STORE' | 'PREPAID'>('PAY_AT_STORE');
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [ticket, setTicket] = useState<GuestTicketState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Prefill logged-in customer info if inputs are empty
  useEffect(() => {
    if (!user) return;
    setGuestName((prev) => prev || user.name || '');
    setGuestPhone((prev) => prev || user.phone || '');
  }, [user]);

  const clearTicket = useCallback(() => {
    window.localStorage.removeItem(storageKey);
    setGuestToken(null);
    setTicket(null);
  }, [storageKey]);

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
    setLoadingBiz(true);
    api
      .get<{ business: BusinessPublic }>(`/api/businesses/${slug}`, { skipAuth: true })
      .then((res) => setBusiness(res.business))
      .catch(() => setError('İşletme bulunamadı'))
      .finally(() => setLoadingBiz(false));

    // Hydrate any cart/coupon carried over from /b/[slug]
    try {
      const rawDraft = window.sessionStorage.getItem(draftOrderKey);
      if (rawDraft) {
        const draft = JSON.parse(rawDraft) as {
          items?: Record<string, number>;
          couponCode?: string;
          paymentMethod?: 'PAY_AT_STORE' | 'PREPAID';
        };
        if (draft.items) setSelectedItems(draft.items);
        if (draft.couponCode) setCouponCode(draft.couponCode);
        if (draft.paymentMethod) setPaymentMethod(draft.paymentMethod);
        window.sessionStorage.removeItem(draftOrderKey);
      }
    } catch {
      // ignore storage errors
    }

    const saved = window.localStorage.getItem(storageKey);
    if (saved) {
      setGuestToken(saved);
      void loadGuestStatus(saved);
    }
  }, [slug, storageKey, draftOrderKey, loadGuestStatus]);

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
          ? {
              ...prev,
              status: 'SERVING',
              counterName: payload.counterName,
              aheadCount: 0,
              estimatedWaitSeconds: 0,
            }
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
        {
          guestName,
          guestPhone: guestPhone || undefined,
          items,
          paymentMethod,
          ...(couponCode.trim() ? { discountCode: couponCode.trim().toUpperCase() } : {}),
        },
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
      await api.post(
        `/api/queues/entries/${ticket.id}/cancel`,
        {},
        {
          skipAuth: true,
          extraHeaders: { 'x-guest-token': guestToken },
        },
      );
      clearTicket();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İptal edilemedi');
    } finally {
      setBusy(false);
    }
  };

  const photo = getVenuePhoto(business?.slug ?? slug, business?.category?.slug);

  return (
    <div className="min-h-screen px-4 py-6 pb-24 sm:py-10">
      <div className="mx-auto max-w-md space-y-5">
        <header className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandLogo size={32} />
            <div className="leading-tight">
              <p className="text-[11px] font-medium" style={{ color: 'var(--ql-text-muted)' }}>
                QueueLess Hızlı Sıra
              </p>
              <p className="font-display text-base font-extrabold">
                {business?.name ?? (loadingBiz ? 'Yükleniyor...' : 'İşletme bulunamadı')}
              </p>
            </div>
          </Link>
          {business && (
            <StatusBadge tone="completed" withDot>
              Canlı
            </StatusBadge>
          )}
        </header>

        {error && (
          <div
            className="rounded-2xl px-4 py-3 text-sm font-medium"
            style={{
              backgroundColor: 'var(--ql-status-cancelled-bg)',
              color: 'var(--ql-status-cancelled-fg)',
            }}
          >
            {error}
          </div>
        )}

        {ticket ? (
          <div className="space-y-4">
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
              onNewTicket={clearTicket}
              busy={busy}
            />
            <Link
              href={`/b/${slug}`}
              className="inline-flex items-center gap-1 text-xs font-semibold"
              style={{ color: 'var(--ql-text-secondary)' }}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              İşletme sayfasına dön
            </Link>
          </div>
        ) : business ? (
          <form onSubmit={handleJoin} className="ql-surface overflow-hidden rounded-3xl">
            <div className="relative h-36 w-full">
              <img src={photo} alt={business.name} className="h-full w-full object-cover" />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(to top, rgba(23,20,18,0.62), rgba(23,20,18,0.08))',
                }}
              />
              <div className="absolute inset-x-5 bottom-4 flex items-center justify-between text-white">
                <p className="font-display text-lg font-extrabold">{business.name}</p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-[#171412]">
                  <LivePulseDot active={Boolean(business.queue?.isOpen)} color="#10B981" />
                  <Users className="h-3.5 w-3.5" />
                  {business.waitingCount} kişi
                </span>
              </div>
            </div>

            <div className="space-y-5 p-6">
              <div>
                <h1 className="font-display text-xl font-extrabold">Uygulamasız hızlı sıra al</h1>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ql-text-secondary)' }}>
                  Adını yaz, anında canlı bilet numaranı oluştur ve sıran geldiğinde ekranından takip et.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--ql-text-secondary)' }}>
                    Adınız
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Adınız Soyadınız"
                    className="ql-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--ql-text-secondary)' }}>
                    Telefon (isteğe bağlı)
                  </label>
                  <input
                    type="tel"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="05xx xxx xx xx"
                    className="ql-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              {business.products.length > 0 && (
                <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                  <p className="text-xs font-semibold" style={{ color: 'var(--ql-text-secondary)' }}>
                    Ön seçim (isteğe bağlı)
                  </p>
                  {business.products.map((p) => {
                    const qty = selectedItems[p.id] ?? 0;
                    const active = qty > 0;
                    return (
                      <motion.button
                        key={p.id}
                        type="button"
                        whileTap={{ scale: 0.985 }}
                        transition={MICRO_TAB_SPRING}
                        onClick={() =>
                          setSelectedItems((prev) => ({ ...prev, [p.id]: prev[p.id] ? 0 : 1 }))
                        }
                        className="flex w-full cursor-pointer items-center justify-between rounded-2xl border px-3.5 py-3 text-left text-sm transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--ql-accent-soft)' : 'var(--ql-bg-surface)',
                          borderColor: active ? 'var(--ql-accent-primary)' : 'var(--ql-border-subtle)',
                        }}
                      >
                        <span className="inline-flex items-center gap-2 font-medium">
                          <span
                            className="flex h-5 w-5 items-center justify-center rounded-full border"
                            style={{
                              backgroundColor: active ? '#FF4D2E' : 'transparent',
                              borderColor: active ? '#FF4D2E' : 'var(--ql-border-strong)',
                              color: '#FFFFFF',
                            }}
                          >
                            {active && <Check className="h-3 w-3" strokeWidth={2.5} />}
                          </span>
                          {qty > 1 ? `${qty}x ${p.name}` : p.name}
                        </span>
                        <span className="font-mono-tabular text-xs font-bold">
                          {formatCurrency(Number(p.price) * Math.max(1, qty))}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {couponCode && (
                <div
                  className="flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs"
                  style={{ backgroundColor: 'var(--ql-bg-subtle)' }}
                >
                  <span style={{ color: 'var(--ql-text-secondary)' }}>
                    Kupon kodu: <strong className="font-mono-tabular">{couponCode}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setCouponCode('')}
                    className="font-semibold underline"
                    style={{ color: 'var(--ql-text-muted)' }}
                  >
                    Kaldır
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !business.queue?.isOpen}
                className="ql-btn-primary inline-flex w-full items-center justify-center gap-2 py-3 text-sm"
              >
                <span>{busy ? 'Bilet oluşturuluyor...' : 'Hemen Sıraya Gir'}</span>
                <ArrowRight className="ql-arrow-glide h-4 w-4" />
              </button>
            </div>
          </form>
        ) : !loadingBiz ? (
          <div className="ql-surface space-y-4 rounded-3xl p-8 text-center">
            <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
              Aradığınız işletme bulunamadı.
            </p>
            <Link href="/" className="ql-btn-ink inline-flex items-center gap-1.5 px-5 py-2.5 text-xs">
              Mekanları Keşfet
              <ArrowRight className="ql-arrow-glide h-3.5 w-3.5" />
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}
