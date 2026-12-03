'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import {
  Search,
  MapPin,
  Star,
  Clock,
  ArrowRight,
  Monitor,
  Croissant,
  Scissors,
  Stethoscope,
  Coffee,
  Utensils,
  Wrench,
  PawPrint,
  Smile,
  Pill,
  Store,
  Calendar,
} from 'lucide-react';
import { TopNav } from '@/components/shell';
import {
  AnimatedTabs,
  RiseInWords,
  InkBleedText,
  LivePulseDot,
  MICRO_TAB_SPRING,
  RollingNumber,
  SplitFlapCode,
} from '@/components/motion-primitives';
import { api } from '@/lib/api';
import { getCategoryVisual, getVenuePhoto } from '@/lib/venues';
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

type ModeFilter = 'ALL' | 'QUEUE' | 'APPOINTMENT';

/**
 * "Tümü" glyph: four tiles, one of them round, standing for every kind of place at once.
 * Drawn on the same 24px grid and stroke as the Lucide icons beside it.
 */
function AllPlacesGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="h-5 w-5"
    >
      <rect className="ql-glyph-tile" x="3.5" y="3.5" width="7" height="7" rx="2" />
      <circle className="ql-glyph-tile" cx="17" cy="7" r="3.5" style={{ animationDelay: '60ms' }} />
      <rect className="ql-glyph-tile" x="3.5" y="13.5" width="7" height="7" rx="2" style={{ animationDelay: '120ms' }} />
      <rect className="ql-glyph-tile" x="13.5" y="13.5" width="7" height="7" rx="2" style={{ animationDelay: '180ms' }} />
    </svg>
  );
}

const GLYPH_GESTURES = new Set(['bakery', 'barber', 'clinic', 'cafe', 'restaurant', 'repair', 'vet', 'dentist', 'pharmacy']);

/**
 * Category chip icon. When `play` turns true it makes one small, category-specific gesture
 * (CSS keyframes in globals.css, `.ql-glyph`): it moves in place and is never redrawn.
 */
function CategoryGlyph({ slug, color, play = false }: { slug: string; color: string; play?: boolean }) {
  const props = { className: 'h-5 w-5', strokeWidth: 1.85 };
  let icon: React.ReactNode;
  switch (slug) {
    case '':
      icon = <AllPlacesGlyph />;
      break;
    case 'bakery':
      icon = <Croissant {...props} />;
      break;
    case 'barber':
      icon = <Scissors {...props} />;
      break;
    case 'clinic':
      icon = <Stethoscope {...props} />;
      break;
    case 'cafe':
      icon = <Coffee {...props} />;
      break;
    case 'restaurant':
      icon = <Utensils {...props} />;
      break;
    case 'repair':
      icon = <Wrench {...props} />;
      break;
    case 'vet':
      icon = <PawPrint {...props} />;
      break;
    case 'dentist':
      icon = <Smile {...props} />;
      break;
    case 'pharmacy':
      icon = <Pill {...props} />;
      break;
    default:
      icon = <Store {...props} />;
  }
  const gesture = slug === '' ? 'all' : GLYPH_GESTURES.has(slug) ? slug : 'default';
  return (
    <span className="ql-glyph" data-gesture={gesture} data-active={play} style={{ color }}>
      {icon}
    </span>
  );
}

export default function HomePage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [businesses, setBusinesses] = useState<DiscoveryBusiness[]>([]);
  const [activeTickets, setActiveTickets] = useState<ActiveTicketSummary[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  // Chip icons only gesture after the visitor picks one, not on first paint.
  const [chipTouched, setChipTouched] = useState(false);
  const [modeFilter, setModeFilter] = useState<ModeFilter>('ALL');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [apiOffline, setApiOffline] = useState(false);
  const [tearingId, setTearingId] = useState<string | null>(null);
  const router = useRouter();

  /** Tear the ticket stub off and let it fall, then navigate. Plain links for modifier clicks and reduced motion. */
  const tearStubAndGo = (e: React.MouseEvent<HTMLAnchorElement>, bizId: string, href: string) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (tearingId) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      router.push(href);
      return;
    }
    router.prefetch(href);
    setTearingId(bizId);
    window.setTimeout(() => router.push(href), 720);
  };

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
        setApiOffline(false);
      })
      .catch(() => {
        setApiOffline(true);
      })
      .finally(() => setLoading(false));

    // Quietly refresh live wait numbers while the tab is visible (no skeleton flash).
    const refresh = window.setInterval(() => {
      if (document.hidden) return;
      api
        .get<{ businesses: DiscoveryBusiness[] }>(`/api/businesses?${params.toString()}`, { skipAuth: true })
        .then((res) => setBusinesses(res.businesses))
        .catch(() => {});
    }, 30_000);
    return () => window.clearInterval(refresh);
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

  const visibleBusinesses = useMemo(() => {
    if (modeFilter === 'ALL') return businesses;
    if (modeFilter === 'QUEUE') {
      return businesses.filter((b) => b.serviceMode === 'QUEUE' || b.serviceMode === 'BOTH');
    }
    return businesses.filter((b) => b.serviceMode === 'APPOINTMENT' || b.serviceMode === 'BOTH');
  }, [businesses, modeFilter]);

  const railCategories = useMemo(
    () => [{ id: 'all', slug: '', nameTr: 'Tümü' }, ...categories.slice(0, 8)],
    [categories],
  );

  return (
    <div className="min-h-screen pb-24 md:pb-14">
      <TopNav />

      {/* Warm Daylight Consumer Hero (Airbnb + Fresha inspired) */}
      <section
        className="border-b"
        style={{
          backgroundColor: 'var(--ql-bg-surface)',
          borderColor: 'var(--ql-border-subtle)',
        }}
      >
        <div className="mx-auto max-w-6xl px-4 pb-6 pt-8 sm:px-6 sm:pt-12">
          <div className="mx-auto max-w-3xl text-center">
            <RiseInWords
              className="font-display text-3xl font-extrabold leading-[1.08] sm:text-5xl"
              words={[
                { text: 'Sırada' },
                { text: 'bekleme,' },
                { text: 'sıranı', style: { color: 'var(--ql-accent-primary)' } },
                { text: 'cebinden', style: { color: 'var(--ql-accent-primary)' } },
                { text: 'takip' },
                { text: 'et.' },
              ]}
            />

            <p
              className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed sm:text-base"
              style={{ color: 'var(--ql-text-secondary)' }}
            >
              Fırın, berber, kafe, klinik ve servislerde gerçek bekleme süresini anlık gör; tek dokunuşla sıraya gir veya saatini ayırt.
            </p>

            {/* Centered Airbnb/Fresha-style Pill Search Bar */}
            <div
              className="mx-auto mt-7 flex max-w-2xl items-center gap-2 rounded-full border p-1.5 pl-4 transition-shadow focus-within:ring-2 focus-within:ring-[#FF4D2E]/20"
              style={{
                backgroundColor: 'var(--ql-bg-surface)',
                borderColor: 'var(--ql-border-strong)',
                boxShadow: 'var(--ql-shadow-sm)',
              }}
            >
              <Search
                className="h-4.5 w-4.5 shrink-0"
                style={{ color: 'var(--ql-text-muted)' }}
                strokeWidth={1.85}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Fırın, berber, semt veya hizmet ara..."
                className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-[#8C857D]"
                style={{ color: 'var(--ql-text-primary)' }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium"
                  style={{ color: 'var(--ql-text-muted)' }}
                >
                  Temizle
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  document.getElementById('venues-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="ql-btn-primary inline-flex shrink-0 items-center gap-1.5 px-5 py-2.5 text-sm select-none"
              >
                Keşfet
                <ArrowRight className="ql-arrow-glide h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </div>

          {/* Wolt + Airbnb Pastel Category Tiles with Subtle Gliding Coral Underline */}
          <div className="ql-no-scrollbar mt-9 flex items-center gap-2 overflow-x-auto pb-1 sm:justify-center">
            {railCategories.map((cat) => {
              const active = selectedCategory === cat.slug;
              const vis = getCategoryVisual(cat.slug);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setChipTouched(true);
                    setSelectedCategory(cat.slug);
                  }}
                  className="group relative flex shrink-0 cursor-pointer flex-col items-center gap-2 px-3 pb-3 pt-1 transition-colors"
                >
                  <motion.span
                    whileTap={{ scale: 0.94 }}
                    transition={MICRO_TAB_SPRING}
                    className="flex h-12 w-12 items-center justify-center rounded-2xl border transition-transform duration-150 group-hover:-translate-y-0.5"
                    style={{
                      backgroundColor: active ? 'var(--ql-accent-soft)' : vis.pastelBg,
                      borderColor: active ? 'var(--ql-accent-primary)' : 'transparent',
                    }}
                  >
                    <CategoryGlyph
                      slug={cat.slug}
                      color={active ? '#FF4D2E' : vis.iconColor}
                      play={active && chipTouched}
                    />
                  </motion.span>
                  <span
                    className="whitespace-nowrap text-xs font-semibold transition-colors"
                    style={{
                      color: active ? 'var(--ql-accent-primary)' : 'var(--ql-text-secondary)',
                    }}
                  >
                    {cat.slug === '' ? 'Tümü' : vis.shortLabel || cat.nameTr}
                  </span>
                  {active && (
                    <motion.span
                      layoutId="ql-cat-underline"
                      transition={MICRO_TAB_SPRING}
                      className="absolute inset-x-3 bottom-0 h-[2.5px] rounded-full"
                      style={{ backgroundColor: 'var(--ql-accent-primary)' }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 pt-7 sm:px-6">
        {/* Active Live Queue Banner (when signed-in user has an open ticket) */}
        {activeTickets.length > 0 && (
          <section className="mb-7 space-y-2.5">
            {activeTickets.map((ticket) => (
              <Link
                key={ticket.id}
                href="/customer"
                className="group flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4 transition-shadow hover:shadow-sm"
                style={{
                  backgroundColor: 'var(--ql-bg-surface)',
                  borderColor: 'var(--ql-accent-primary)',
                }}
              >
                <div className="flex items-center gap-4">
                  <SplitFlapCode code={ticket.ticketCode} size="sm" />
                  <div>
                    <div className="flex items-center gap-2">
                      <LivePulseDot active color="#FF4D2E" />
                      <p className="font-display text-sm font-bold">{ticket.business.name}</p>
                    </div>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                      {ticket.status === 'SERVING' || ticket.status === 'CALLED'
                        ? 'Sıra sizde — lütfen servis noktasına yaklaşın'
                        : `Önünüzde ${ticket.aheadCount} kişi • Tahmini ${Math.max(1, Math.round(ticket.estimatedWaitSeconds / 60))} dk`}
                    </p>
                  </div>
                </div>
                <span className="ql-btn-soft inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs">
                  Bileti aç
                  <ArrowRight className="ql-arrow-glide h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </section>
        )}

        {/* Section Header + Gliding Mode Filter Pills */}
        <div id="venues-section" className="mb-6 flex flex-wrap items-center justify-between gap-4 scroll-mt-20">
          <div>
            <h2 className="font-display text-xl font-bold sm:text-2xl">
              {selectedCategory
                ? categories.find((c) => c.slug === selectedCategory)?.nameTr ?? 'Seçili kategori'
                : 'Şu an açık mekanlar'}
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--ql-text-muted)' }}>
              {visibleBusinesses.length} doğrulanmış işletme anlık sıra verisiyle listeleniyor
              {apiOffline && ' · API bağlantısı bekleniyor'}
            </p>
          </div>

          <AnimatedTabs<ModeFilter>
            layoutId="ql-mode-pill"
            variant="pill"
            value={modeFilter}
            onChange={setModeFilter}
            items={[
              { value: 'ALL', label: 'Tümü', badge: businesses.length },
              { value: 'QUEUE', label: 'Canlı Sıra' },
              { value: 'APPOINTMENT', label: 'Randevulu' },
            ]}
          />
        </div>

        {/* Photo-First Consumer Venue Grid (Airbnb + Fresha + OpenTable caliber) */}
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="overflow-hidden rounded-[14px] border"
                style={{
                  backgroundColor: 'var(--ql-bg-surface)',
                  borderColor: 'var(--ql-border-subtle)',
                }}
              >
                <div className="aspect-[16/10] animate-pulse" style={{ backgroundColor: 'var(--ql-bg-subtle)' }} />
                <div className="space-y-3 p-5">
                  <div className="h-5 w-2/3 animate-pulse rounded-full" style={{ backgroundColor: 'var(--ql-bg-subtle)' }} />
                  <div className="h-3.5 w-1/2 animate-pulse rounded-full" style={{ backgroundColor: 'var(--ql-bg-subtle)' }} />
                </div>
              </div>
            ))}
          </div>
        ) : visibleBusinesses.length === 0 ? (
          <div
            className="rounded-3xl border px-6 py-14 text-center"
            style={{
              backgroundColor: 'var(--ql-bg-surface)',
              borderColor: 'var(--ql-border-subtle)',
            }}
          >
            <p className="font-display text-lg font-bold">Aramanızla eşleşen mekan bulunamadı</p>
            <p className="mt-1.5 text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
              Farklı bir kategori seçebilir veya aramayı temizleyebilirsiniz.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('');
                setModeFilter('ALL');
                setQuery('');
              }}
              className="ql-btn-soft mt-5 px-5 py-2.5 text-xs"
            >
              Tüm mekanları göster
            </button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleBusinesses.map((biz, index) => {
              const photo = getVenuePhoto(biz.slug, biz.category.slug);
              const acceptsQueue = biz.serviceMode !== 'APPOINTMENT';
              const queueLive = biz.isQueueOpen && !biz.isQueuePaused;
              const statusColor = !biz.isQueueOpen
                ? '#DC2626'
                : biz.isQueuePaused
                  ? '#EA580C'
                  : biz.waitingCount === 0
                    ? '#10B981'
                    : '#F59E0B';

              return (
                <motion.article
                  key={biz.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1], delay: Math.min(index, 8) * 0.05 }}
                  className="ql-venue-card flex flex-col"
                >
                  <div className="ql-venue-card-main flex flex-1 flex-col">
                    <Link href={`/b/${biz.slug}`} className="ql-venue-photo-frame relative block aspect-[16/10]">
                      <img
                        src={photo}
                        alt={biz.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </Link>

                    {/* Venue info */}
                    <div className="flex flex-1 flex-col px-5 pb-4 pt-4">
                      <div className="flex items-baseline justify-between gap-3">
                        <Link
                          href={`/b/${biz.slug}`}
                          className="min-w-0 font-display text-[17px] font-bold leading-snug hover:underline"
                        >
                          {biz.name}
                        </Link>
                        <span
                          className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold tabular-nums"
                          title={`${biz.ratingCount} değerlendirme`}
                        >
                          <Star className="h-3.5 w-3.5 translate-y-[1px] fill-[#F59E0B] text-[#F59E0B]" />
                          {biz.ratingAverage.toFixed(1)}
                          <span className="font-normal" style={{ color: 'var(--ql-text-muted)' }}>
                            ({biz.ratingCount})
                          </span>
                        </span>
                      </div>

                      <div className="mt-1 flex items-center gap-2 text-xs" style={{ color: 'var(--ql-text-muted)' }}>
                        <span className="font-medium">{biz.category.nameTr}</span>
                        {biz.kioskEnabled && (
                          <Link
                            href={`/kiosk/${biz.slug}/tv`}
                            title="Bu işletmede sıra ekranı (TV) var"
                            className="ql-venue-tag inline-flex items-center gap-1"
                          >
                            <Monitor className="h-3 w-3" strokeWidth={1.9} />
                            TV ekranı
                          </Link>
                        )}
                      </div>

                      {biz.description && (
                        <p
                          className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed"
                          style={{ color: 'var(--ql-text-secondary)' }}
                        >
                          {biz.description}
                        </p>
                      )}

                      {biz.address && (
                        <p
                          className="mt-2.5 flex items-center gap-1.5 text-xs"
                          style={{ color: 'var(--ql-text-muted)' }}
                        >
                          <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                          <span className="truncate">{biz.address}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Ticket stub: live wait + action. The perforation is drawn on the seam (globals.css). */}
                  <motion.div
                    className="ql-venue-card-stub relative flex items-center justify-between gap-3 px-5 py-4"
                    style={{ transformOrigin: '100% 0%', zIndex: tearingId === biz.id ? 20 : undefined }}
                    initial={false}
                    animate={
                      tearingId === biz.id
                        ? { x: [0, 0, -3, -24], y: [0, 3, 9, 340], rotate: [0, 0, -6, -17], opacity: [1, 1, 1, 0] }
                        : { x: 0, y: 0, rotate: 0, opacity: 1 }
                    }
                    transition={
                      tearingId === biz.id
                        ? { duration: 0.82, times: [0, 0.14, 0.4, 1], ease: ['easeOut', 'easeOut', [0.55, 0, 0.9, 0.4]] }
                        : { duration: 0 }
                    }
                  >
                    <div className="min-w-0">
                      {!acceptsQueue ? (
                        <>
                          <p className="flex items-center gap-1.5 text-sm font-bold">
                            <Calendar className="h-3.5 w-3.5" style={{ color: 'var(--ql-accent-primary)' }} />
                            Randevulu
                          </p>
                          <p className="mt-0.5 truncate text-xs" style={{ color: 'var(--ql-text-muted)' }}>
                            Uygun saati sen seç
                          </p>
                        </>
                      ) : !queueLive || biz.waitingCount === 0 ? (
                        <>
                          <p className="flex items-center gap-2 text-sm font-bold">
                            <LivePulseDot active={queueLive} color={statusColor} />
                            {!biz.isQueueOpen ? 'Kapalı' : biz.isQueuePaused ? 'Duraklatıldı' : 'Sıra boş'}
                          </p>
                          <p className="mt-0.5 truncate text-xs" style={{ color: 'var(--ql-text-muted)' }}>
                            {!biz.isQueueOpen
                              ? 'Şu an sıra alınmıyor'
                              : biz.isQueuePaused
                                ? 'Sıra geçici olarak durdu'
                                : 'Bekleme yok'}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="flex items-center gap-2 font-display text-lg font-extrabold leading-none">
                            <LivePulseDot active color={statusColor} />
                            <span>
                              ~<RollingNumber value={biz.estimatedWaitMinutes} /> dk
                            </span>
                          </p>
                          <p className="mt-1 truncate text-xs" style={{ color: 'var(--ql-text-muted)' }}>
                            Önünüzde <RollingNumber value={biz.waitingCount} /> kişi
                          </p>
                        </>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {biz.serviceMode === 'BOTH' && (
                        <Link
                          href={`/a/${biz.slug}`}
                          onClick={(e) => tearStubAndGo(e, biz.id, `/a/${biz.slug}`)}
                          className="ql-btn-secondary inline-flex items-center justify-center px-3.5 py-2.5 text-xs"
                        >
                          Randevu
                        </Link>
                      )}
                      <Link
                        href={acceptsQueue ? `/q/${biz.slug}` : `/a/${biz.slug}`}
                        onClick={(e) => tearStubAndGo(e, biz.id, acceptsQueue ? `/q/${biz.slug}` : `/a/${biz.slug}`)}
                        className="ql-btn-primary inline-flex items-center justify-center px-4 py-2.5 text-xs"
                      >
                        {acceptsQueue ? 'Sıraya gir' : 'Randevu al'}
                      </Link>
                    </div>
                  </motion.div>
                </motion.article>
              );
            })}
          </div>
        )}

        {/* Clean Merchant Onboarding Strip */}
        <section
          className="mt-12 flex flex-col items-start justify-between gap-5 rounded-3xl border p-6 sm:flex-row sm:items-center sm:p-8"
          style={{
            backgroundColor: 'var(--ql-bg-surface)',
            borderColor: 'var(--ql-border-subtle)',
            boxShadow: 'var(--ql-shadow-xs)',
          }}
        >
          <div className="space-y-2">
            <InkBleedText as="h3" className="ql-ink-heading text-[30px] leading-[1.08] sm:text-[38px]">
              Müşterilerinizi kapıda bekletmeyin, memnuniyeti artırın.
            </InkBleedText>
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 1.5 }}
              className="ql-ink-body max-w-xl text-[19px] leading-snug"
              style={{ color: 'var(--ql-text-secondary)' }}
            >
              Dakikalar içinde QR sıranızı açın, isteğe bağlı TV Kiosk ekranını aktif edin ve randevularınızı tek panelden yönetin.
            </motion.p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/business" className="ql-btn-secondary px-5 py-3 text-sm">
              İşletme Paneli
            </Link>
            <Link href="/register" className="ql-btn-ink inline-flex items-center gap-1.5 px-5 py-3 text-sm">
              İşletmeni Ekle
              <ArrowRight className="ql-arrow-glide h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
