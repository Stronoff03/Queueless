'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, Clock, LifeBuoy, Store, Users } from 'lucide-react';
import { TopNav } from '@/components/shell';
import { StatusBadge, translateStatus } from '@/components/ui';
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

interface CategoryRow {
  id: string;
  slug: string;
  nameTr: string;
  nameEn: string;
}

export default function AdminConsolePage() {
  const { user, loading: authLoading } = useAuth();
  const [kpis, setKpis] = useState<AdminDashboard['kpis'] | null>(null);
  const [businesses, setBusinesses] = useState<AdminBusinessRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [newCatSlug, setNewCatSlug] = useState('');
  const [newCatTr, setNewCatTr] = useState('');
  const [newCatEn, setNewCatEn] = useState('');
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const load = useCallback(async () => {
    if (!user || user.role !== 'ADMIN') return;
    try {
      const [dash, biz, cats] = await Promise.all([
        api.get<AdminDashboard>('/api/admin/dashboard'),
        api.get<{ businesses: AdminBusinessRow[] }>('/api/admin/businesses'),
        api.get<{ categories: CategoryRow[] }>('/api/businesses/categories', { skipAuth: true }),
      ]);
      setKpis(dash.kpis);
      setBusinesses(biz.businesses);
      setCategories(cats.categories);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Yönetim verileri yüklenemedi');
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateApproval = async (id: string, approvalStatus: 'APPROVED' | 'SUSPENDED') => {
    setNotice('');
    setErrorMsg('');
    try {
      await api.patch(`/api/admin/businesses/${id}/approval`, { approvalStatus });
      setNotice(approvalStatus === 'APPROVED' ? 'İşletme onaylandı.' : 'İşletme askıya alındı.');
      await load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'İşletme durumu güncellenemedi');
    }
  };

  if (authLoading) return null;

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen pb-28 md:pb-12">
        <TopNav />
        <div className="mx-auto max-w-md px-4 py-16 text-center">
          <div className="ql-surface space-y-4 rounded-3xl p-8">
            <h1 className="font-display text-xl font-extrabold">Platform Yönetim Paneli</h1>
            <p className="text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
              Bu alana yalnızca yönetici hesapları erişebilir.
            </p>
            <Link href="/login" className="ql-btn-primary inline-block px-6 py-2.5 text-sm">
              Yönetici girişi
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-28 md:pb-12">
      <TopNav />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Platform Yönetimi</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
            İşletme onayları, kategori yönetimi ve anlık sistem özeti.
          </p>
        </div>

        {notice && (
          <div
            className="rounded-2xl border px-4 py-3 text-sm font-medium"
            style={{
              backgroundColor: 'var(--ql-status-completed-bg)',
              borderColor: 'var(--ql-status-completed-fg)',
              color: 'var(--ql-status-completed-fg)',
            }}
          >
            {notice}
          </div>
        )}

        {errorMsg && (
          <div
            className="rounded-2xl border px-4 py-3 text-sm font-medium"
            style={{
              backgroundColor: 'var(--ql-status-cancelled-bg)',
              borderColor: 'var(--ql-status-cancelled-fg)',
              color: 'var(--ql-status-cancelled-fg)',
            }}
          >
            {errorMsg}
          </div>
        )}

        {kpis && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                label: 'Toplam kullanıcı',
                val: kpis.usersCount,
                Icon: Users,
                iconBg: 'var(--ql-pastel-repair)',
                iconColor: '#3B82F6',
              },
              {
                label: 'Toplam işletme',
                val: kpis.businessesCount,
                Icon: Store,
                iconBg: 'var(--ql-accent-soft)',
                iconColor: 'var(--ql-accent-primary)',
              },
              {
                label: 'Onay bekleyen',
                val: kpis.pendingBusinesses,
                Icon: Clock,
                iconBg: 'var(--ql-status-waiting-bg)',
                iconColor: 'var(--ql-status-waiting-fg)',
              },
              {
                label: 'Aktif sıradakiler',
                val: kpis.activeQueueEntries,
                Icon: Activity,
                iconBg: 'var(--ql-status-completed-bg)',
                iconColor: 'var(--ql-status-completed-fg)',
              },
              {
                label: 'Açık destek talebi',
                val: kpis.openTickets,
                Icon: LifeBuoy,
                iconBg: 'var(--ql-status-vip-bg)',
                iconColor: 'var(--ql-status-vip-fg)',
              },
            ].map(({ label, val, Icon, iconBg, iconColor }) => (
              <div key={label} className="ql-surface flex items-start justify-between gap-3 rounded-2xl p-5">
                <div className="min-w-0">
                  <p className="text-xs font-medium" style={{ color: 'var(--ql-text-muted)' }}>
                    {label}
                  </p>
                  <p className="mt-2 font-mono-tabular text-2xl font-extrabold">{val}</p>
                </div>
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: iconBg, color: iconColor }}
                >
                  <Icon className="h-5 w-5" strokeWidth={1.85} />
                </span>
              </div>
            ))}
          </div>
        )}

        <section className="ql-surface overflow-hidden rounded-3xl">
          <div className="border-b px-6 py-4" style={{ borderColor: 'var(--ql-border-subtle)' }}>
            <h2 className="font-display text-base font-bold">İşletme onay ve moderasyon listesi</h2>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--ql-border-subtle)' }}>
            {businesses.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-sm">
                <div>
                  <p className="font-display font-bold">
                    {b.name}{' '}
                    <span className="font-sans text-xs font-normal" style={{ color: 'var(--ql-text-muted)' }}>
                      ({b.category.nameTr})
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                    Sahibi: {b.owner.name} ({b.owner.email}) · Kiosk: {b.settings?.kioskEnabled ? 'Açık' : 'Kapalı'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    withDot
                    tone={
                      b.approvalStatus === 'APPROVED'
                        ? 'completed'
                        : b.approvalStatus === 'PENDING'
                          ? 'waiting'
                          : 'cancelled'
                    }
                  >
                    {translateStatus(b.approvalStatus)}
                  </StatusBadge>
                  {b.approvalStatus !== 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() => void updateApproval(b.id, 'APPROVED')}
                      className="ql-btn-primary px-3.5 py-1.5 text-xs"
                    >
                      Onayla
                    </button>
                  )}
                  {b.approvalStatus !== 'SUSPENDED' && (
                    <button
                      type="button"
                      onClick={() => void updateApproval(b.id, 'SUSPENDED')}
                      className="ql-btn-secondary px-3.5 py-1.5 text-xs"
                    >
                      Askıya al
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="ql-surface space-y-5 rounded-3xl p-6">
          <div>
            <h2 className="font-display text-base font-bold">Kategori yönetimi</h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
              Mevcut kategoriler ({categories.length}) keşfet ekranında anlık olarak listelenir.
            </p>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setNotice('');
              setErrorMsg('');
              try {
                await api.post('/api/admin/categories', {
                  slug: newCatSlug.trim().toLowerCase(),
                  nameTr: newCatTr.trim(),
                  nameEn: newCatEn.trim(),
                });
                setNewCatSlug('');
                setNewCatTr('');
                setNewCatEn('');
                setNotice('Yeni kategori eklendi.');
                await load();
              } catch (err) {
                setErrorMsg(err instanceof Error ? err.message : 'Kategori eklenemedi');
              }
            }}
            className="grid gap-3 sm:grid-cols-4"
          >
            <input
              value={newCatSlug}
              onChange={(e) => setNewCatSlug(e.target.value)}
              required
              placeholder="slug (ör. spa)"
              className="ql-input px-3.5 py-2.5 text-sm"
            />
            <input
              value={newCatTr}
              onChange={(e) => setNewCatTr(e.target.value)}
              required
              placeholder="Türkçe ad"
              className="ql-input px-3.5 py-2.5 text-sm"
            />
            <input
              value={newCatEn}
              onChange={(e) => setNewCatEn(e.target.value)}
              required
              placeholder="İngilizce ad"
              className="ql-input px-3.5 py-2.5 text-sm"
            />
            <button type="submit" className="ql-btn-primary px-4 py-2.5 text-sm">
              Kategori Ekle
            </button>
          </form>

          {categories.length > 0 && (
            <div className="flex flex-wrap gap-2 border-t pt-4" style={{ borderColor: 'var(--ql-border-subtle)' }}>
              {categories.map((cat) => (
                <span
                  key={cat.id}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--ql-bg-subtle)',
                    borderColor: 'var(--ql-border-subtle)',
                    color: 'var(--ql-text-primary)',
                  }}
                >
                  <span>{cat.nameTr}</span>
                  <span className="font-mono-tabular text-[10px]" style={{ color: 'var(--ql-text-muted)' }}>
                    /{cat.slug}
                  </span>
                </span>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
