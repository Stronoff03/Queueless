'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Monitor } from 'lucide-react';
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
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="ql-surface space-y-5 rounded-xl p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <Monitor className="h-5 w-5" style={{ color: 'var(--ql-accent-primary)' }} strokeWidth={1.5} />
            <h1 className="font-display text-xl font-bold">TV veya Kiosk cihazını eşleştir</h1>
          </div>
          <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
            İşletme panelinde <strong>Kiosk / TV modu</strong> sekmesinden oluşturduğunuz 6 karakterli eşleştirme kodunu girin. Bu özellik isteğe bağlıdır ve yalnızca Kiosk modu açık işletmelerde çalışır.
          </p>

          {error && (
            <div className="rounded-md px-3 py-2 text-sm" style={{ backgroundColor: 'var(--ql-status-cancelled-bg)', color: 'var(--ql-status-cancelled-fg)' }}>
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
              placeholder="Ör. K7M9P2"
              className="ql-input w-full px-4 py-3 text-center font-mono-tabular text-2xl font-bold tracking-[0.25em]"
            />
            <button type="submit" disabled={loading || code.trim().length < 6} className="ql-btn-primary w-full py-2.5 text-sm">
              {loading ? 'Eşleştiriliyor...' : 'Cihazı bağla'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
