'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, CheckCircle2 } from 'lucide-react';
import { api, formatCurrency } from '@/lib/api';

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

export default function GuestQrAppointmentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [business, setBusiness] = useState<{ id: string; name: string; products: Product[] } | null>(null);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [booked, setBooked] = useState<{ id: string; dateTime: string; serviceName: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get<{ business: { id: string; name: string; products: Product[] } }>(`/api/businesses/${slug}`, { skipAuth: true })
      .then((res) => {
        setBusiness(res.business);
        return api.get<{ slots: TimeSlot[] }>(`/api/appointments/business/${res.business.id}/slots`, { skipAuth: true });
      })
      .then((res) => setSlots(res.slots.filter((s) => !s.isBooked)))
      .catch(() => setError('İşletme veya randevu saatleri yüklenemedi'));
  }, [slug]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business || !selectedSlot) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.post<{ appointment: { id: string; dateTime: string; serviceName: string } }>(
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

  return (
    <div className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-md space-y-5">
        <header>
          <Link href="/" className="text-xs font-medium" style={{ color: 'var(--ql-text-muted)' }}>
            QueueLess
          </Link>
          <h1 className="font-display text-lg font-bold">{business?.name ?? 'Randevu'}</h1>
        </header>

        {error && (
          <div className="rounded-lg px-3.5 py-2.5 text-sm" style={{ backgroundColor: 'var(--ql-status-cancelled-bg)', color: 'var(--ql-status-cancelled-fg)' }}>
            {error}
          </div>
        )}

        {booked ? (
          <div className="ql-surface space-y-3 rounded-xl p-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10" style={{ color: 'var(--ql-accent-primary)' }} strokeWidth={1.5} />
            <h2 className="font-display text-xl font-bold">Randevunuz oluşturuldu</h2>
            <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
              {booked.serviceName} — {new Date(booked.dateTime).toLocaleString('tr-TR')}
            </p>
            <Link href="/" className="ql-btn-secondary inline-block px-4 py-2 text-xs">
              Ana sayfaya dön
            </Link>
          </div>
        ) : (
          <form onSubmit={handleBook} className="ql-surface space-y-4 rounded-xl p-6">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold">
              <Calendar className="h-4 w-4" strokeWidth={1.5} />
              Randevu saati seçin
            </h2>

            <input
              type="text"
              required
              minLength={2}
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Adınız Soyadınız"
              className="ql-input w-full px-3 py-2 text-sm"
            />
            <input
              type="tel"
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              placeholder="Telefon (isteğe bağlı)"
              className="ql-input w-full px-3 py-2 text-sm"
            />

            {business && business.products.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium" style={{ color: 'var(--ql-text-secondary)' }}>
                  Hizmet
                </label>
                <select
                  value={selectedProduct}
                  onChange={(e) => setSelectedProduct(e.target.value)}
                  className="ql-input w-full px-3 py-2 text-sm"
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

            <div className="space-y-2">
              <label className="text-xs font-medium" style={{ color: 'var(--ql-text-secondary)' }}>
                Müsait saatler ({slots.length})
              </label>
              <div className="grid grid-cols-3 gap-2">
                {slots.map((s) => {
                  const active = selectedSlot === s.id;
                  const dt = new Date(s.startTime);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSlot(s.id)}
                      className="rounded-md border px-2 py-2 font-mono-tabular text-xs font-medium"
                      style={{
                        backgroundColor: active ? 'var(--ql-accent-soft)' : 'var(--ql-bg-surface)',
                        borderColor: active ? 'var(--ql-accent-primary)' : 'var(--ql-border-strong)',
                        color: active ? 'var(--ql-accent-primary)' : 'var(--ql-text-primary)',
                      }}
                    >
                      {dt.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                    </button>
                  );
                })}
              </div>
            </div>

            <button type="submit" disabled={busy || !selectedSlot} className="ql-btn-primary w-full py-2.5 text-sm">
              {busy ? 'Kaydediliyor...' : 'Randevuyu onayla'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
