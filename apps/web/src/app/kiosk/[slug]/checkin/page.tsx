'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import { BrandLogo, MICRO_TAB_SPRING } from '@/components/motion-primitives';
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
  const [paired, setPaired] = useState<boolean>(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const token = window.localStorage.getItem(`ql_kiosk_token_${slug}`);
    setPaired(Boolean(token));
    api
      .get<{ name: string; kioskEnabled: boolean; kioskCheckinEnabled: boolean }>(
        `/api/kiosk/public/${slug}/status`,
        { skipAuth: true },
      )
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
        <div className="ql-surface max-w-md space-y-4 rounded-3xl p-8 text-center">
          <div className="flex justify-center">
            <BrandLogo size={44} />
          </div>
          <h1 className="font-display text-xl font-extrabold">{businessName}</h1>
          <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
            Self-check-in tablet modu bu işletme için kapalı.
          </p>
          <Link href={`/q/${slug}`} className="ql-btn-primary inline-block px-5 py-2.5 text-sm">
            Telefonla sıraya katıl
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="ql-surface w-full max-w-xl rounded-3xl p-8 sm:p-10">
        <div className="flex items-center gap-3">
          <BrandLogo size={40} />
          <div>
            <h1 className="font-display text-2xl font-extrabold">{businessName}</h1>
            <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
              Hızlı self-check-in sıra alma ekranı
            </p>
          </div>
        </div>

        {error && (
          <div
            className="mt-5 rounded-2xl px-4 py-3 text-sm font-medium"
            style={{ backgroundColor: 'var(--ql-status-cancelled-bg)', color: 'var(--ql-status-cancelled-fg)' }}
          >
            {error}
          </div>
        )}

        {!paired ? (
          <div
            className="mt-6 space-y-4 rounded-3xl border p-6 text-center"
            style={{ backgroundColor: 'var(--ql-bg-subtle)', borderColor: 'var(--ql-border-subtle)' }}
          >
            <p className="font-display text-base font-bold">Bu tablet henüz eşleştirilmemiş</p>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ql-text-secondary)' }}>
              Self-check-in ekranını kullanmak için işletme panelindeki <strong>Kiosk / TV modu</strong> sekmesinden bir eşleştirme kodu üretip bu cihazı bağlayın.
            </p>
            <Link href="/kiosk/pair" className="ql-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm">
              <span>Cihazı Eşleştir</span>
              <ArrowRight className="ql-arrow-glide h-4 w-4" />
            </Link>
          </div>
        ) : issuedTicket ? (
          <div
            className="mt-8 space-y-3 rounded-3xl border p-8 text-center"
            style={{ borderColor: 'var(--ql-accent-primary)', backgroundColor: 'var(--ql-accent-soft)' }}
          >
            <p className="text-sm font-bold" style={{ color: 'var(--ql-accent-primary)' }}>
              Sıra numaranız hazır
            </p>
            <div className="font-mono-tabular text-6xl font-extrabold">{issuedTicket}</div>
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
              placeholder="Adınız Soyadınız"
              className="ql-input w-full px-4 py-3.5 text-lg"
            />

            {products.length > 0 && (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {products.map((p) => {
                  const active = (selected[p.id] ?? 0) > 0;
                  return (
                    <motion.button
                      key={p.id}
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      transition={MICRO_TAB_SPRING}
                      onClick={() => setSelected((prev) => ({ ...prev, [p.id]: prev[p.id] ? 0 : 1 }))}
                      className="flex cursor-pointer items-center justify-between rounded-2xl border p-4 text-left transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--ql-accent-soft)' : 'var(--ql-bg-surface)',
                        borderColor: active ? 'var(--ql-accent-primary)' : 'var(--ql-border-subtle)',
                      }}
                    >
                      <div>
                        <p className="font-semibold">{p.name}</p>
                        <p className="mt-0.5 font-mono-tabular text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                          {formatCurrency(Number(p.price))}
                        </p>
                      </div>
                      {active && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FF4D2E] text-white">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="ql-btn-primary inline-flex w-full items-center justify-center gap-2 py-4 text-base"
            >
              <span>{busy ? 'Bilet üretiliyor...' : 'Sıra Numarası Al'}</span>
              <ArrowRight className="ql-arrow-glide h-5 w-5" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
