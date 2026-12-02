'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { Search, MapPin, Star, Clock, QrCode, Monitor, ChevronRight } from 'lucide-react';
import { TopNav } from '@/components/shell';
import { StatusBadge } from '@/components/ui';
import { LivePulseDot, SNAPPY_SPRING, SplitFlapCode } from '@/components/motion-primitives';
import { api } from '@/lib/api';
import { useAuth } from '@/providers/auth-provider';

interface CategoryItem {
  id: string;
  slug: string;
  nameTr: string;
}

interface DiscoveryBusiness {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  serviceMode: 'QUEUE' | 'APPOINTMENT' | 'BOTH';
  address: string | null;
  ratingAverage: number;
  ratingCount: number;
  category: CategoryItem;
  isQueueOpen: boolean;
  isQueuePaused: boolean;
  waitingCount: number;
  estimatedWaitMinutes: number;
  distanceMeters: number | null;
  kioskEnabled: boolean;
}

interface ActiveTicketSummary {
  id: string;
  ticketCode: string;
  status: string;
  aheadCount: number;
  estimatedWaitSeconds: number;
  business: { slug: string; name: string };
}

export default function HomePage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [businesses, setBusinesses] = useState<DiscoveryBusiness[]>([]);
  const [activeTickets, setActiveTickets] = useState<ActiveTicketSummary[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [query, setQuery] = useState('');
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [apiOffline, setApiOffline] = useState(false);

  useEffect(() => {
    api
      .get<{ categories: CategoryItem[] }>('/api/businesses/categories', { skipAuth: true })
      .then((res) => setCategories(res.categories))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedCategory) params.set('category', selectedCategory);
    if (query.trim()) params.set('q', query.trim());

    api
      .get<{ businesses: DiscoveryBusiness[] }>(`/api/businesses?${params.toString()}`, { skipAuth: true })
      .then((res) => {
        setBusinesses(res.businesses);
        setSpotlightIndex(0);
        setApiOffline(false);
      })
      .catch(() => {
        setApiOffline(true);
      })
      .finally(() => setLoading(false));
  }, [selectedCategory, query]);

  useEffect(() => {
    if (!user) {
      setActiveTickets([]);
      return;
    }
    api
      .get<{ entries: ActiveTicketSummary[] }>('/api/queues/mine/active')
      .then((res) => setActiveTickets(res.entries))
      .catch(() => {});
  }, [user]);

  const spotlightBiz = businesses[spotlightIndex] ?? businesses[0] ?? null;
  const previewCode = spotlightBiz
    ? `A-${String(Math.max(1, spotlightBiz.waitingCount + 1)).padStart(3, '0')}`
    : 'A-001';

  return (
    <div className="min-h-screen">
      <TopNav />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Asymmetric Architectural Hero: Editorial Copy + Interactive Mechanical Wayfinding Board */}
        <section
          className="grid gap-8 border-b pb-8 lg:grid-cols-12 lg:items-center"
          style={{ borderColor: 'var(--ql-border-subtle)' }}
        >
          <div className="space-y-5 lg:col-span-7">
            <h1 className="font-display text-3xl font-bold leading-[1.12] sm:text-4xl">
              Sıra beklemeyi bitirin, zamanınızı geri alın.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed sm:text-base" style={{ color: 'var(--ql-text-secondary)' }}>
              Yakındaki fırın, berber, klinik ve servislerin anlık yoğunluğunu görün; uygulama indirmeden QR ile sıraya katılın ve sıranız geldiğinde anında bildirim alın.
            </p>

            {/* Primary Search Bar */}
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--ql-text-muted)' }}
                  strokeWidth={1.5}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="İşletme, semt veya hizmet ara..."
                  className="ql-input w-full py-2.5 pl-10 pr-4 text-sm"
                />
              </div>
              <Link
                href="/business"
                className="ql-btn-secondary inline-flex items-center justify-center px-4 py-2.5 text-sm"
              >
                İşletme paneli
              </Link>
              <Link
                href="/register"
                className="ql-btn-primary inline-flex items-center justify-center px-4 py-2.5 text-sm"
              >
                İşletmeni ekle
              </Link>
            </div>
          </div>

          {/* Interactive Live Mechanical Wayfinding Board (The ONE Focal Centerpiece) */}
          <div className="lg:col-span-5">
            <div
              className="overflow-hidden rounded-xl border bg-[#0E1116] text-[#F3F4F6]"
              style={{ borderColor: '#262C36' }}
            >
              <div className="flex items-center justify-between border-b border-[#262C36] bg-[#161B22] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <LivePulseDot active color="#14B8A6" />
                  <span className="text-xs font-medium text-[#CBD5E1]">Canlı sıra panosu</span>
                </div>
                {businesses.length > 1 && (
                  <div className="flex items-center gap-1">
                    {businesses.slice(0, 3).map((b, i) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSpotlightIndex(i)}
                        className="cursor-pointer rounded px-2 py-0.5 text-[11px] font-medium transition-colors"
                        style={{
                          backgroundColor: i === spotlightIndex ? '#14B8A6' : 'transparent',
                          color: i === spotlightIndex ? '#071716' : '#8B95A5',
                        }}
                      >
                        {b.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4 p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-base font-semibold text-white">
                      {spotlightBiz?.name ?? 'Hafize Fırın'}
                    </p>
                    <p className="text-xs text-[#8B95A5]">
                      {spotlightBiz?.category.nameTr ?? 'Canlı kuyruk'}
                    </p>
                  </div>
                  <span className="rounded-md bg-[#0D2927] px-2.5 py-1 font-mono-tabular text-xs font-medium text-[#2DD4BF]">
                    {spotlightBiz
                      ? spotlightBiz.waitingCount === 0
                        ? 'Hemen sıra sizde'
                        : `${spotlightBiz.waitingCount} kişi • ~${spotlightBiz.estimatedWaitMinutes} dk`
                      : 'Canlı'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-lg border border-[#262C36] bg-[#161B22] px-4 py-3.5">
                  <div>
                    <p className="text-[11px] text-[#8B95A5]">Sonraki tahmini bilet</p>
                    <div className="mt-1.5">
                      <SplitFlapCode code={previewCode} size="md" surface="dark" />
                    </div>
                  </div>
                  {spotlightBiz && (
                    <div className="flex flex-col gap-1.5">
                      <Link
                        href={`/q/${spotlightBiz.slug}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#14B8A6] px-3 py-1.5 text-xs font-semibold text-[#071716] transition-transform active:scale-95"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        Sıraya katıl
                      </Link>
                      {spotlightBiz.kioskEnabled && (
                        <Link
                          href={`/kiosk/${spotlightBiz.slug}/tv`}
                          className="inline-flex items-center justify-center gap-1 rounded-md border border-[#2E3643] px-3 py-1 text-[11px] text-[#CBD5E1] hover:bg-[#1D232D]"
                        >
                          <Monitor className="h-3 w-3" />
                          TV ekranı
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Active Live Queue Strip (for logged-in customer with an open ticket) */}
        {activeTickets.length > 0 && (
          <section className="mt-6 space-y-2">
            {activeTickets.map((ticket) => (
              <Link
                key={ticket.id}
                href="/customer"
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 transition-colors"
                style={{
                  backgroundColor: 'var(--ql-bg-surface)',
                  borderColor: 'var(--ql-border-subtle)',
                  borderLeft: '4px solid var(--ql-accent-primary)',
                }}
              >
                <div className="flex items-center gap-4">
                  <SplitFlapCode code={ticket.ticketCode} size="sm" />
                  <div>
                    <p className="font-display font-semibold">{ticket.business.name}</p>
                    <p className="text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                      {ticket.status === 'SERVING' || ticket.status === 'CALLED'
                        ? 'Sıra sizde — lütfen servise yaklaşın'
                        : `Önünüzde ${ticket.aheadCount} kişi, tahmini ${Math.max(1, Math.round(ticket.estimatedWaitSeconds / 60))} dk`}
                    </p>
                  </div>
                </div>
                <StatusBadge tone={ticket.status === 'SERVING' ? 'called' : 'waiting'}>
                  <LivePulseDot active />
                  Canlı takip
                </StatusBadge>
              </Link>
            ))}
          </section>
        )}

        {/* Sliding-Pill Category Filter Bar (Rauno Freiberg layoutId craft) */}
        <section className="mt-6">
          <div className="flex flex-wrap items-center gap-1.5">
            {[{ id: 'all', slug: '', nameTr: 'Tümü' }, ...categories].map((cat) => {
              const active = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.slug)}
                  className="relative cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
                  style={{
                    color: active ? 'var(--ql-bg-surface)' : 'var(--ql-text-secondary)',
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="ql-cat-pill"
                      transition={SNAPPY_SPRING}
                      className="absolute inset-0 -z-10 rounded-md"
                      style={{ backgroundColor: 'var(--ql-text-primary)' }}
                    />
                  )}
                  {!active && (
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-0 -z-20 rounded-md border"
                      style={{
                        backgroundColor: 'var(--ql-bg-surface)',
                        borderColor: 'var(--ql-border-subtle)',
                      }}
                    />
                  )}
                  {cat.nameTr}
                </button>
              );
            })}
          </div>
        </section>

        {/* Hairline Architectural Directory */}
        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">
              Aktif işletmeler ({businesses.length})
            </h2>
            {apiOffline && (
              <span className="text-xs" style={{ color: 'var(--ql-status-paused-fg)' }}>
                API bağlantısı bekleniyor
              </span>
            )}
          </div>

          <div className="ql-surface overflow-hidden rounded-xl">
            {loading ? (
              <div className="p-8 text-center text-sm" style={{ color: 'var(--ql-text-muted)' }}>
                İşletmeler yükleniyor...
              </div>
            ) : businesses.length === 0 ? (
              <div className="p-8 text-center text-sm" style={{ color: 'var(--ql-text-muted)' }}>
                Aramanızla eşleşen onaylı işletme bulunamadı.
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                {businesses.map((biz) => (
                  <div
                    key={biz.id}
                    className="ql-directory-row flex flex-col justify-between gap-4 px-4 py-4 sm:flex-row sm:items-center sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/b/${biz.slug}`}
                          className="font-display text-base font-semibold hover:underline"
                        >
                          {biz.name}
                        </Link>
                        <StatusBadge tone="neutral">{biz.category.nameTr}</StatusBadge>
                        {biz.kioskEnabled && <StatusBadge tone="called">TV Kiosk</StatusBadge>}
                      </div>

                      <div
                        className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs"
                        style={{ color: 'var(--ql-text-secondary)' }}
                      >
                        {biz.address && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" strokeWidth={1.5} />
                            {biz.address}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 font-mono-tabular">
                          <Star className="h-3.5 w-3.5" strokeWidth={1.5} />
                          {biz.ratingAverage.toFixed(1)} ({biz.ratingCount})
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {biz.serviceMode !== 'APPOINTMENT' && (
                        <StatusBadge
                          tone={
                            !biz.isQueueOpen
                              ? 'cancelled'
                              : biz.isQueuePaused
                                ? 'paused'
                                : biz.waitingCount === 0
                                  ? 'completed'
                                  : 'waiting'
                          }
                        >
                          <Clock className="h-3 w-3" strokeWidth={1.75} />
                          {!biz.isQueueOpen
                            ? 'Sıra kapalı'
                            : biz.isQueuePaused
                              ? 'Duraklatıldı'
                              : biz.waitingCount === 0
                                ? 'Sıra yok'
                                : `${biz.waitingCount} kişi, ~${biz.estimatedWaitMinutes} dk`}
                        </StatusBadge>
                      )}

                      {biz.serviceMode !== 'APPOINTMENT' && (
                        <Link
                          href={`/q/${biz.slug}`}
                          className="ql-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                        >
                          <QrCode className="h-3.5 w-3.5" strokeWidth={1.75} />
                          Hızlı sıra
                        </Link>
                      )}

                      <Link
                        href={`/b/${biz.slug}`}
                        className="ql-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                      >
                        Detay
                        <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
