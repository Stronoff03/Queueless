'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { TopNav } from '@/components/shell';
import { StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/providers/auth-provider';

interface AdminDashboard {
  kpis: {
    usersCount: number;
    businessesCount: number;
    pendingBusinesses: number;
    activeQueueEntries: number;
    openTickets: number;
  };
}

interface AdminBusinessRow {
  id: string;
  name: string;
  slug: string;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  owner: { name: string; email: string };
  category: { nameTr: string };
  settings: { kioskEnabled: boolean } | null;
}

export default function AdminConsolePage() {
  const { user, loading: authLoading } = useAuth();
  const [kpis, setKpis] = useState<AdminDashboard['kpis'] | null>(null);
  const [businesses, setBusinesses] = useState<AdminBusinessRow[]>([]);
  const [newCatSlug, setNewCatSlug] = useState('');
  const [newCatTr, setNewCatTr] = useState('');
  const [newCatEn, setNewCatEn] = useState('');

  const load = useCallback(async () => {
    if (!user || user.role !== 'ADMIN') return;
    const [dash, biz] = await Promise.all([
      api.get<AdminDashboard>('/api/admin/dashboard'),
      api.get<{ businesses: AdminBusinessRow[] }>('/api/admin/businesses'),
    ]);
    setKpis(dash.kpis);
    setBusinesses(biz.businesses);
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  if (authLoading) return null;

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen">
        <TopNav />
        <div className="mx-auto max-w-md px-4 py-16 text-center">
          <div className="ql-surface space-y-4 rounded-xl p-8">
            <h1 className="font-display text-xl font-bold">Platform Yönetim Paneli</h1>
            <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
              Bu alana yalnızca yönetici hesapları erişebilir.
            </p>
            <Link href="/login" className="ql-btn-primary inline-block px-5 py-2 text-sm">
              Yönetici girişi
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <h1 className="font-display text-2xl font-bold">Platform Yönetimi</h1>

        {kpis && (
          <div className="grid gap-4 sm:grid-cols-5">
            {[
              { label: 'Toplam kullanıcı', val: kpis.usersCount },
              { label: 'Toplam işletme', val: kpis.businessesCount },
              { label: 'Onay bekleyen', val: kpis.pendingBusinesses },
              { label: 'Aktif sıradakiler', val: kpis.activeQueueEntries },
              { label: 'Açık destek talebi', val: kpis.openTickets },
            ].map((c) => (
              <div key={c.label} className="ql-surface rounded-xl p-4">
                <p className="text-xs" style={{ color: 'var(--ql-text-muted)' }}>{c.label}</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold">{c.val}</p>
              </div>
            ))}
          </div>
        )}

        <section className="ql-surface overflow-hidden rounded-xl">
          <div className="border-b px-5 py-3.5" style={{ borderColor: 'var(--ql-border-subtle)' }}>
            <h2 className="font-display text-base font-semibold">İşletme onay ve moderasyon listesi</h2>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--ql-border-subtle)' }}>
            {businesses.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                <div>
                  <p className="font-semibold">
                    {b.name} <span className="font-normal" style={{ color: 'var(--ql-text-muted)' }}>({b.category.nameTr})</span>
                  </p>
                  <p className="text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                    Sahibi: {b.owner.name} ({b.owner.email}) • Kiosk: {b.settings?.kioskEnabled ? 'Açık' : 'Kapalı'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    tone={
                      b.approvalStatus === 'APPROVED'
                        ? 'completed'
                        : b.approvalStatus === 'PENDING'
                          ? 'waiting'
                          : 'cancelled'
                    }
                  >
                    {b.approvalStatus}
                  </StatusBadge>
                  {b.approvalStatus !== 'APPROVED' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.patch(`/api/admin/businesses/${b.id}/approval`, { approvalStatus: 'APPROVED' });
                        await load();
                      }}
                      className="ql-btn-primary px-2.5 py-1 text-xs"
                    >
                      Onayla
                    </button>
                  )}
                  {b.approvalStatus !== 'SUSPENDED' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.patch(`/api/admin/businesses/${b.id}/approval`, { approvalStatus: 'SUSPENDED' });
                        await load();
                      }}
                      className="ql-btn-secondary px-2.5 py-1 text-xs"
                    >
                      Askıya al
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="ql-surface rounded-xl p-5">
          <h2 className="font-display text-base font-semibold">Yeni kategori ekle</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.post('/api/admin/categories', {
                slug: newCatSlug.toLowerCase(),
                nameTr: newCatTr,
                nameEn: newCatEn,
              });
              setNewCatSlug('');
              setNewCatTr('');
              setNewCatEn('');
            }}
            className="mt-3 grid gap-3 sm:grid-cols-4"
          >
            <input value={newCatSlug} onChange={(e) => setNewCatSlug(e.target.value)} required placeholder="slug (ör. spa)" className="ql-input px-3 py-2 text-sm" />
            <input value={newCatTr} onChange={(e) => setNewCatTr(e.target.value)} required placeholder="Türkçe ad" className="ql-input px-3 py-2 text-sm" />
            <input value={newCatEn} onChange={(e) => setNewCatEn(e.target.value)} required placeholder="İngilizce ad" className="ql-input px-3 py-2 text-sm" />
            <button type="submit" className="ql-btn-primary px-4 py-2 text-sm">Kategori ekle</button>
          </form>
        </section>
      </main>
    </div>
  );
}
