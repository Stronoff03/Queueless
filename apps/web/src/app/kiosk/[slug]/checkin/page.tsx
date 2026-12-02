'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, formatCurrency } from '@/lib/api';

interface Product {
  id: string;
  name: string;
  price: string;
}

export default function KioskSelfCheckinPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [businessName, setBusinessName] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [guestName, setGuestName] = useState('');
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [issuedTicket, setIssuedTicket] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const token = window.localStorage.getItem(`ql_kiosk_token_${slug}`);
    api
      .get<{ name: string; kioskEnabled: boolean; kioskCheckinEnabled: boolean }>(`/api/kiosk/public/${slug}/status`, { skipAuth: true })
      .then(async (st) => {
        setBusinessName(st.name);
        setEnabled(st.kioskEnabled && st.kioskCheckinEnabled);
        if (st.kioskEnabled && st.kioskCheckinEnabled && token) {
          const res = await api.get<{ products: Product[] }>('/api/kiosk/display', {
            skipAuth: true,
            extraHeaders: { 'x-kiosk-token': token },
          });
          setProducts(res.products);
        }
      })
      .catch(() => setError('Kiosk yapılandırması okunamadı'));
  }, [slug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = window.localStorage.getItem(`ql_kiosk_token_${slug}`);
    if (!token) {
      setError('Bu tablet henüz eşleştirilmemiş. Lütfen /kiosk/pair sayfasından eşleştirin.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const items = Object.entries(selected)
        .filter(([, q]) => q > 0)
        .map(([productId, quantity]) => ({ productId, quantity }));
      const res = await api.post<{ entry: { ticketCode: string } }>(
        '/api/kiosk/checkin',
        { guestName, items },
        { skipAuth: true, extraHeaders: { 'x-kiosk-token': token } },
      );
      setIssuedTicket(res.entry.ticketCode);
      setGuestName('');
      setSelected({});
      setTimeout(() => setIssuedTicket(null), 7000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bilet oluşturulamadı');
    } finally {
      setBusy(false);
    }
  };

  if (enabled === false) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="ql-surface max-w-md space-y-4 rounded-xl p-8 text-center">
          <h1 className="font-display text-xl font-bold">{businessName}</h1>
          <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
            Self-check-in tablet modu bu işletme için kapalı.
          </p>
          <Link href={`/q/${slug}`} className="ql-btn-primary inline-block px-4 py-2 text-sm">
            Telefonla sıraya katıl
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="ql-surface w-full max-w-xl rounded-xl p-8">
        <h1 className="font-display text-2xl font-bold">{businessName} — Hızlı Sıra Alma</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
          Adınızı girip işleminizi seçerek anında sıra numaranızı alın.
        </p>

        {error && (
          <div className="mt-4 rounded-lg px-3.5 py-2.5 text-sm" style={{ backgroundColor: 'var(--ql-status-cancelled-bg)', color: 'var(--ql-status-cancelled-fg)' }}>
            {error}
          </div>
        )}

        {issuedTicket ? (
          <div className="mt-8 space-y-3 rounded-xl border p-8 text-center" style={{ borderColor: 'var(--ql-accent-primary)', backgroundColor: 'var(--ql-accent-soft)' }}>
            <p className="text-sm font-medium" style={{ color: 'var(--ql-accent-primary)' }}>Sıra numaranız hazır</p>
            <div className="font-mono-tabular text-6xl font-bold">{issuedTicket}</div>
            <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
              Numaranızı bekleme ekranından takip edebilirsiniz.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <input
              type="text"
              required
              minLength={2}
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Adınız"
              className="ql-input w-full px-4 py-3 text-lg"
            />

            {products.length > 0 && (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {products.map((p) => {
                  const active = (selected[p.id] ?? 0) > 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelected((prev) => ({ ...prev, [p.id]: prev[p.id] ? 0 : 1 }))}
                      className="rounded-lg border p-3.5 text-left transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--ql-accent-soft)' : 'var(--ql-bg-surface)',
                        borderColor: active ? 'var(--ql-accent-primary)' : 'var(--ql-border-strong)',
                      }}
                    >
                      <p className="font-medium">{p.name}</p>
                      <p className="mt-1 font-mono-tabular text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                        {formatCurrency(Number(p.price))}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            <button type="submit" disabled={busy} className="ql-btn-primary w-full py-3.5 text-base">
              {busy ? 'Bilet üretiliyor...' : 'Sıra numarası al'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
