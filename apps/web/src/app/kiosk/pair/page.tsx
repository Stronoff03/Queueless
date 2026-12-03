'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Monitor, ArrowRight } from 'lucide-react';
import { TopNav } from '@/components/shell';
import { api } from '@/lib/api';

export default function KioskPairPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post<{
        kioskToken: string;
        mode: 'TV_DISPLAY' | 'SELF_CHECKIN';
        business: { slug: string; name: string };
      }>('/api/kiosk/pair', { pairingCode: code.trim().toUpperCase() }, { skipAuth: true });

      window.localStorage.setItem(`ql_kiosk_token_${res.business.slug}`, res.kioskToken);
      const target =
        res.mode === 'SELF_CHECKIN'
          ? `/kiosk/${res.business.slug}/checkin`
          : `/kiosk/${res.business.slug}/tv`;
      router.push(target);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eşleştirme başarısız');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pb-24">
      <TopNav />
      <main className="mx-auto max-w-md px-4 py-14">
        <div className="ql-surface space-y-5 rounded-3xl p-7 sm:p-9">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--ql-accent-soft)', color: 'var(--ql-accent-primary)' }}
          >
            <Monitor className="h-6 w-6" strokeWidth={1.8} />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold">TV veya Kiosk eşleştir</h1>
            <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--ql-text-secondary)' }}>
              İşletme panelindeki <strong>Kiosk / TV modu</strong> sekmesinden ürettiğiniz 6 karakterli kodu girin. Bu özellik tamamen isteğe bağlıdır.
            </p>
          </div>

          {error && (
            <div
              className="rounded-2xl px-4 py-3 text-sm font-medium"
              style={{ backgroundColor: 'var(--ql-status-cancelled-bg)', color: 'var(--ql-status-cancelled-fg)' }}
            >
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <input
              type="text"
              required
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="K7M9P2"
              className="ql-input w-full px-4 py-3.5 text-center font-mono-tabular text-2xl font-bold tracking-[0.25em]"
            />
            <button
              type="submit"
              disabled={loading || code.trim().length < 6}
              className="ql-btn-primary inline-flex w-full items-center justify-center gap-2 py-3 text-sm"
            >
              <span>{loading ? 'Eşleştiriliyor...' : 'Cihazı Bağla'}</span>
              <ArrowRight className="ql-arrow-glide h-4 w-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
