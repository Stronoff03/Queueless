'use client';

import React, { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { Calendar, CheckCircle2, ArrowRight, ChevronLeft } from 'lucide-react';
import { AnimatedPendingClock, BrandLogo, MICRO_TAB_SPRING } from '@/components/motion-primitives';
import { api, formatCurrency } from '@/lib/api';
import { getVenuePhoto } from '@/lib/venues';
import { useAuth } from '@/providers/auth-provider';

interface Product {
  id: string;
  name: string;
  price: string;
  durationMinutes: number;
}

interface TimeSlot {
  id: string;
  startTime: string;
  endTime: string;
  isBooked: boolean;
}

interface BusinessAppointmentInfo {
  id: string;
  slug?: string;
  name: string;
  serviceMode: 'QUEUE' | 'APPOINTMENT' | 'BOTH';
  category?: { slug?: string };
  products: Product[];
}

export default function GuestQrAppointmentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { user } = useAuth();
  const [business, setBusiness] = useState<BusinessAppointmentInfo | null>(null);
  const [loadingBiz, setLoadingBiz] = useState(true);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [booked, setBooked] = useState<{
    id: string;
    dateTime: string;
    serviceName: string;
    status: string;
  } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setGuestName((prev) => prev || user.name || '');
    setGuestPhone((prev) => prev || user.phone || '');
  }, [user]);

  useEffect(() => {
    setLoadingBiz(true);
    api
      .get<{ business: BusinessAppointmentInfo }>(`/api/businesses/${slug}`, { skipAuth: true })
      .then((res) => {
        setBusiness(res.business);
        if (res.business.serviceMode === 'QUEUE') {
          return { slots: [] as TimeSlot[] };
        }
        return api.get<{ slots: TimeSlot[] }>(`/api/appointments/business/${res.business.id}/slots`, { skipAuth: true });
      })
      .then((res) => setSlots(res.slots.filter((s) => !s.isBooked)))
      .catch(() => setError('İşletme veya randevu saatleri yüklenemedi'))
      .finally(() => setLoadingBiz(false));
  }, [slug]);

  const groupedSlots = useMemo(() => {
    const groups = new Map<string, { label: string; items: TimeSlot[] }>();
    for (const slot of slots) {
      const dt = new Date(slot.startTime);
      const key = dt.toLocaleDateString('sv-SE'); // YYYY-MM-DD local
      const label = dt.toLocaleDateString('tr-TR', {
        weekday: 'short',
        day: '2-digit',
        month: 'long',
      });
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(slot);
      } else {
        groups.set(key, { label, items: [slot] });
      }
    }
    return Array.from(groups.values());
  }, [slots]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business || !selectedSlot) return;
    setBusy(true);
    setError('');
    try {
      const res = user
        ? await api.post<{ appointment: { id: string; dateTime: string; serviceName: string; status: string } }>(
            '/api/appointments',
            {
              businessId: business.id,
              slotId: selectedSlot,
              productId: selectedProduct || undefined,
            },
          )
        : await api.post<{ appointment: { id: string; dateTime: string; serviceName: string; status: string } }>(
            '/api/appointments/guest',
            {
              businessId: business.id,
              slotId: selectedSlot,
              productId: selectedProduct || undefined,
              guestName,
              guestPhone: guestPhone || undefined,
            },
            { skipAuth: true },
          );
      setBooked(res.appointment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Randevu oluşturulamadı');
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
                QueueLess Randevu
              </p>
              <p className="font-display text-base font-extrabold">
                {business?.name ?? (loadingBiz ? 'Yükleniyor...' : 'İşletme bulunamadı')}
              </p>
            </div>
          </Link>
          <Link
            href={business ? `/b/${slug}` : '/'}
            className="inline-flex items-center gap-1 text-xs font-semibold"
            style={{ color: 'var(--ql-text-secondary)' }}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            {business ? 'Mekan' : 'Keşfet'}
          </Link>
        </header>

        {error && (
          <div
            className="rounded-2xl px-4 py-3 text-sm font-medium"
            style={{ backgroundColor: 'var(--ql-status-cancelled-bg)', color: 'var(--ql-status-cancelled-fg)' }}
          >
            {error}
          </div>
        )}

        {booked ? (
          <div className="ql-surface space-y-4 rounded-3xl p-8 text-center">
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
              style={{
                backgroundColor:
                  booked.status === 'CONFIRMED' ? 'var(--ql-status-completed-bg)' : 'var(--ql-status-waiting-bg)',
                color:
                  booked.status === 'CONFIRMED' ? 'var(--ql-status-completed-fg)' : 'var(--ql-status-waiting-fg)',
              }}
            >
              {booked.status === 'CONFIRMED' ? (
                <CheckCircle2 className="h-8 w-8" strokeWidth={1.8} />
              ) : (
                <AnimatedPendingClock size={34} />
              )}
            </div>
            <h1 className="font-display text-2xl font-extrabold">
              {booked.status === 'CONFIRMED' ? 'Randevunuz onaylandı' : 'Randevu talebiniz alındı'}
            </h1>
            <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
              {booked.serviceName} ·{' '}
              <span className="font-mono-tabular font-semibold">
                {new Date(booked.dateTime).toLocaleString('tr-TR')}
              </span>
            </p>
            {booked.status === 'PENDING' && (
              <p className="text-xs" style={{ color: 'var(--ql-text-muted)' }}>
                İşletme onayladığında durum güncellenecektir.
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {user && (
                <Link href="/customer" className="ql-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-xs">
                  Randevularımı Gör
                  <ArrowRight className="ql-arrow-glide h-3.5 w-3.5" />
                </Link>
              )}
              <Link href="/" className="ql-btn-ink inline-flex items-center gap-1.5 px-5 py-2.5 text-xs">
                Ana sayfaya dön
                <ArrowRight className="ql-arrow-glide h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        ) : business && business.serviceMode === 'QUEUE' ? (
          <div className="ql-surface space-y-4 rounded-3xl p-8 text-center">
            <h1 className="font-display text-xl font-extrabold">{business.name}</h1>
            <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
              Bu işletme yalnızca anlık canlı sıra ile hizmet veriyor; ileri tarihli randevu kabul etmiyor.
            </p>
            <Link href={`/q/${business.slug}`} className="ql-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm">
              Canlı Sıraya Gir
              <ArrowRight className="ql-arrow-glide h-4 w-4" />
            </Link>
          </div>
        ) : business ? (
          <form onSubmit={handleBook} className="ql-surface overflow-hidden rounded-3xl">
            <div className="relative h-32 w-full">
              <img src={photo} alt={business.name} className="h-full w-full object-cover" />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: 'linear-gradient(to top, rgba(23,20,18,0.58), rgba(23,20,18,0.06))',
                }}
              />
              <div className="absolute bottom-3.5 left-5 flex items-center gap-2 text-white">
                <Calendar className="h-4 w-4 text-[#FF4D2E]" />
                <h1 className="font-display text-lg font-extrabold">Randevu saati seç</h1>
              </div>
            </div>

            <div className="space-y-4 p-6">
              {user ? (
                <div
                  className="rounded-2xl px-4 py-3 text-xs"
                  style={{ backgroundColor: 'var(--ql-bg-subtle)', color: 'var(--ql-text-secondary)' }}
                >
                  Randevu <strong>{user.name}</strong> hesabınıza kaydedilecek ve <strong>Biletlerim → Randevular</strong> sekmesinde görünecektir.
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Adınız Soyadınız"
                    className="ql-input w-full px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="tel"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="Telefon (isteğe bağlı)"
                    className="ql-input w-full px-3.5 py-2.5 text-sm"
                  />
                </>
              )}

              {business.products.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold" style={{ color: 'var(--ql-text-secondary)' }}>
                    Hizmet seçimi
                  </label>
                  <select
                    value={selectedProduct}
                    onChange={(e) => setSelectedProduct(e.target.value)}
                    className="ql-input w-full px-3.5 py-2.5 text-sm"
                  >
                    <option value="">Genel randevu</option>
                    {business.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatCurrency(Number(p.price))})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-3">
                <label className="text-xs font-semibold" style={{ color: 'var(--ql-text-secondary)' }}>
                  Müsait saatler ({slots.length})
                </label>
                {slots.length === 0 ? (
                  <div
                    className="rounded-2xl border p-4 text-center text-xs"
                    style={{
                      backgroundColor: 'var(--ql-bg-subtle)',
                      borderColor: 'var(--ql-border-subtle)',
                      color: 'var(--ql-text-secondary)',
                    }}
                  >
                    Şu an açılmış müsait randevu saati bulunmuyor.
                    {business.serviceMode === 'BOTH' && (
                      <div className="mt-3">
                        <Link href={`/q/${business.slug}`} className="ql-btn-soft inline-flex px-4 py-1.5 text-xs">
                          Bunun yerine canlı sıraya gir
                        </Link>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {groupedSlots.map((group) => (
                      <div key={group.label} className="space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--ql-text-muted)' }}>
                          {group.label}
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {group.items.map((s) => {
                            const active = selectedSlot === s.id;
                            const dt = new Date(s.startTime);
                            return (
                              <motion.button
                                key={s.id}
                                type="button"
                                whileTap={{ scale: 0.96 }}
                                transition={MICRO_TAB_SPRING}
                                onClick={() => setSelectedSlot(s.id)}
                                className="cursor-pointer rounded-full border px-3 py-2 font-mono-tabular text-xs font-bold transition-colors"
                                style={{
                                  backgroundColor: active ? '#FF4D2E' : 'var(--ql-bg-surface)',
                                  borderColor: active ? '#FF4D2E' : 'var(--ql-border-subtle)',
                                  color: active ? '#FFFFFF' : 'var(--ql-text-primary)',
                                }}
                              >
                                {dt.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                              </motion.button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={busy || !selectedSlot}
                className="ql-btn-primary inline-flex w-full items-center justify-center gap-2 py-3 text-sm"
              >
                <span>{busy ? 'Kaydediliyor...' : 'Randevuyu Onayla'}</span>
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
