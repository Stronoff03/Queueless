'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import {
  MapPin,
  Star,
  Clock,
  Calendar,
  Plus,
  Minus,
  QrCode,
  Monitor,
  BadgeCheck,
  ArrowRight,
  ChevronLeft,
  Share2,
  Check,
} from 'lucide-react';
import { TopNav } from '@/components/shell';
import { StatusBadge } from '@/components/ui';
import { AnimatedTabs, LivePulseDot, MICRO_TAB_SPRING } from '@/components/motion-primitives';
import { api, formatCurrency } from '@/lib/api';
import { getVenuePhoto } from '@/lib/venues';
import { useAuth } from '@/providers/auth-provider';

interface Product {
  id: string;
  name: string;
  description: string | null;
  price: string;
  durationMinutes: number;
  trackStock: boolean;
  stockQuantity: number | null;
}

interface BusinessDetail {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  serviceMode: 'QUEUE' | 'APPOINTMENT' | 'BOTH';
  address: string | null;
  phone: string | null;
  ratingAverage: number;
  ratingCount: number;
  waitingCount: number;
  category: { slug?: string; nameTr: string };
  queue: { isOpen: boolean; isPaused: boolean } | null;
  settings: { kioskEnabled: boolean; preorderEnabled: boolean; chatEnabled: boolean } | null;
  products: Product[];
  ratings: Array<{
    id: string;
    rating: number;
    comment: string | null;
    ownerReply: string | null;
    customer: { name: string };
  }>;
}

export default function BusinessDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const [business, setBusiness] = useState<BusinessDetail | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [couponCode, setCouponCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'PAY_AT_STORE' | 'PREPAID'>('PAY_AT_STORE');
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleShare = async () => {
    try {
      const url = window.location.href;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  useEffect(() => {
    api
      .get<{ business: BusinessDetail }>(`/api/businesses/${slug}`, { skipAuth: true })
      .then((res) => setBusiness(res.business))
      .catch((e) => setError(e instanceof Error ? e.message : 'İşletme yüklenemedi'));
  }, [slug]);

  const updateQty = (id: string, delta: number) => {
    setCart((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  const cartTotal = (business?.products ?? []).reduce(
    (sum, p) => sum + Number(p.price) * (cart[p.id] ?? 0),
    0,
  );
  const cartCount = Object.values(cart).reduce((a, b) => a + b, 0);

  const handleJoinQueue = async () => {
    if (!business) return;
    if (!user) {
      try {
        window.sessionStorage.setItem(
          `ql_draft_order_${business.slug}`,
          JSON.stringify({
            items: cart,
            couponCode: couponCode.trim().toUpperCase(),
            paymentMethod,
          }),
        );
      } catch {
        // ignore storage errors
      }
      router.push(`/q/${business.slug}`);
      return;
    }
    setError('');
    setJoining(true);
    try {
      const items = Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity }));
      await api.post(`/api/queues/${business.id}/join`, {
        items,
        paymentMethod,
        ...(couponCode.trim() ? { discountCode: couponCode.trim().toUpperCase() } : {}),
      });
      router.push('/customer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sıraya katılınamadı');
    } finally {
      setJoining(false);
    }
  };

  const photo = getVenuePhoto(business?.slug ?? slug, business?.category?.slug);

  return (
    <div className="min-h-screen pb-24 md:pb-12">
      <TopNav />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <Link
          href="/"
          className="mb-4 inline-flex items-center gap-1 text-xs font-semibold transition-colors hover:underline"
          style={{ color: 'var(--ql-text-secondary)' }}
        >
          <ChevronLeft className="h-4 w-4" />
          Tüm mekanlara dön
        </Link>

        {!business ? (
          <div className="ql-surface rounded-3xl p-10 text-center text-sm" style={{ color: 'var(--ql-text-muted)' }}>
            {error || 'İşletme bilgileri yükleniyor...'}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Fresha-inspired Full-Bleed Editorial Venue Hero */}
            <div className="relative overflow-hidden rounded-3xl border" style={{ borderColor: 'var(--ql-border-subtle)' }}>
              <div className="relative h-56 w-full sm:h-72">
                <img src={photo} alt={business.name} className="h-full w-full object-cover" />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(to top, rgba(23,20,18,0.58) 0%, rgba(23,20,18,0.08) 55%, rgba(23,20,18,0) 100%)',
                  }}
                />
                <div className="absolute inset-x-5 bottom-5 flex flex-wrap items-end justify-between gap-4 text-white sm:inset-x-7 sm:bottom-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
                        {business.category.nameTr}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 font-mono-tabular text-xs font-bold text-[#171412]">
                        <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                        {business.ratingAverage.toFixed(1)} ({business.ratingCount})
                      </span>
                    </div>
                    <h1 className="mt-2.5 flex items-center gap-2 font-display text-2xl font-extrabold sm:text-4xl">
                      <span>{business.name}</span>
                      <BadgeCheck className="h-6 w-6 shrink-0 text-[#FF4D2E] fill-white" />
                    </h1>
                    {business.address && (
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-white/90 sm:text-sm">
                        <MapPin className="h-4 w-4 shrink-0" />
                        {business.address}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-xs font-bold text-[#171412] shadow-sm">
                    <LivePulseDot
                      active={Boolean(business.queue?.isOpen && !business.queue?.isPaused)}
                      color={business.queue?.isOpen ? '#10B981' : '#DC2626'}
                    />
                    {business.queue?.isOpen
                      ? business.waitingCount === 0
                        ? 'Hemen müsait · Sıra yok'
                        : `${business.waitingCount} kişi sırada`
                      : 'Sıra şu an kapalı'}
                  </div>
                </div>
              </div>

              {/* Action Strip Under Photo */}
              <div
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-7"
                style={{ backgroundColor: 'var(--ql-bg-surface)' }}
              >
                <p className="max-w-2xl text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
                  {business.description || 'Canlı sıra ve hızlı randevu desteği aktif.'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {business.serviceMode !== 'APPOINTMENT' && (
                    <Link href={`/q/${business.slug}`} className="ql-btn-soft inline-flex items-center gap-1.5 px-4 py-2 text-xs">
                      <QrCode className="h-3.5 w-3.5" />
                      QR Misafir Sırası
                    </Link>
                  )}
                  {business.serviceMode !== 'QUEUE' && (
                    <Link href={`/a/${business.slug}`} className="ql-btn-ink inline-flex items-center gap-1.5 px-4 py-2 text-xs">
                      <Calendar className="h-3.5 w-3.5" />
                      Randevu Al
                    </Link>
                  )}
                  {business.settings?.kioskEnabled && (
                    <Link href={`/kiosk/${business.slug}/tv`} className="ql-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs">
                      <Monitor className="h-3.5 w-3.5" />
                      Canlı TV
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleShare()}
                    className="ql-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Share2 className="h-3.5 w-3.5" />}
                    {copiedLink ? 'Kopyalandı' : 'Paylaş'}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              {/* Left: Services / Products & Reviews */}
              <div className="space-y-6 lg:col-span-2">
                <section className="ql-surface overflow-hidden rounded-3xl">
                  <div
                    className="flex items-center justify-between border-b px-6 py-4"
                    style={{ borderColor: 'var(--ql-border-subtle)' }}
                  >
                    <div>
                      <h2 className="font-display text-lg font-bold">Menü & Hizmetler</h2>
                      <p className="text-xs" style={{ color: 'var(--ql-text-muted)' }}>
                        İstersen ön sipariş ekle, istersen doğrudan sıraya gir
                      </p>
                    </div>
                    <span
                      className="rounded-full px-3 py-1 font-mono-tabular text-xs font-semibold"
                      style={{ backgroundColor: 'var(--ql-bg-subtle)', color: 'var(--ql-text-secondary)' }}
                    >
                      {business.products.length} seçenek
                    </span>
                  </div>

                  <div className="divide-y" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                    {business.products.map((prod) => {
                      const qty = cart[prod.id] ?? 0;
                      const outOfStock = prod.trackStock && (prod.stockQuantity ?? 0) <= 0;
                      return (
                        <div
                          key={prod.id}
                          className="flex items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-[var(--ql-bg-canvas)]"
                        >
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold">{prod.name}</p>
                            {prod.description && (
                              <p className="mt-0.5 text-xs" style={{ color: 'var(--ql-text-muted)' }}>
                                {prod.description}
                              </p>
                            )}
                            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                              <span className="font-mono-tabular font-bold" style={{ color: 'var(--ql-text-primary)' }}>
                                {formatCurrency(Number(prod.price))}
                              </span>
                              <span
                                className="inline-flex items-center gap-1"
                                style={{ color: 'var(--ql-text-muted)' }}
                              >
                                <Clock className="h-3 w-3" />
                                {prod.durationMinutes} dk
                              </span>
                              {prod.trackStock && (
                                <span style={{ color: 'var(--ql-text-muted)' }}>
                                  Stok: {prod.stockQuantity ?? 0}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {outOfStock ? (
                              <StatusBadge tone="cancelled">Tükendi</StatusBadge>
                            ) : qty === 0 ? (
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.96 }}
                                transition={MICRO_TAB_SPRING}
                                onClick={() => updateQty(prod.id, 1)}
                                className="ql-btn-secondary inline-flex items-center gap-1 px-3.5 py-1.5 text-xs"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Ekle
                              </motion.button>
                            ) : (
                              <div
                                className="inline-flex items-center gap-1.5 rounded-full border p-1"
                                style={{
                                  borderColor: 'var(--ql-accent-primary)',
                                  backgroundColor: 'var(--ql-accent-soft)',
                                }}
                              >
                                <motion.button
                                  type="button"
                                  whileTap={{ scale: 0.92 }}
                                  onClick={() => updateQty(prod.id, -1)}
                                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white text-[#171412]"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </motion.button>
                                <span
                                  className="w-5 text-center font-mono-tabular text-xs font-bold"
                                  style={{ color: 'var(--ql-accent-primary)' }}
                                >
                                  {qty}
                                </span>
                                <motion.button
                                  type="button"
                                  whileTap={{ scale: 0.92 }}
                                  onClick={() => updateQty(prod.id, 1)}
                                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[#FF4D2E] text-white"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </motion.button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {business.ratings.length > 0 && (
                  <section className="ql-surface overflow-hidden rounded-3xl">
                    <div className="border-b px-6 py-4" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                      <h2 className="font-display text-lg font-bold">Müşteri değerlendirmeleri</h2>
                    </div>
                    <div className="divide-y" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                      {business.ratings.map((r) => (
                        <div key={r.id} className="px-6 py-4 text-sm">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold">{r.customer.name}</span>
                            <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-bold">
                              <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                              {r.rating}.0
                            </span>
                          </div>
                          {r.comment && (
                            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--ql-text-secondary)' }}>
                              {r.comment}
                            </p>
                          )}
                          {r.ownerReply && (
                            <p
                              className="mt-2.5 rounded-2xl px-3.5 py-2.5 text-xs"
                              style={{ backgroundColor: 'var(--ql-bg-subtle)', color: 'var(--ql-text-secondary)' }}
                            >
                              İşletme yanıtı: {r.ownerReply}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              {/* Right Sticky Checkout / Queue Rail */}
              <aside>
                <div className="ql-surface sticky top-20 space-y-4 rounded-3xl p-6">
                  <div>
                    <h2 className="font-display text-lg font-bold">Canlı sıraya katıl</h2>
                    <p className="mt-1 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                      Seçili {cartCount > 0 ? `${cartCount} ürünle` : 'hizmet seçmeden de'} anında sıraya girebilirsin.
                    </p>
                  </div>

                  {error && (
                    <div
                      className="rounded-2xl px-3.5 py-2.5 text-xs font-medium"
                      style={{
                        backgroundColor: 'var(--ql-status-cancelled-bg)',
                        color: 'var(--ql-status-cancelled-fg)',
                      }}
                    >
                      {error}
                    </div>
                  )}

                  <div
                    className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm"
                    style={{ backgroundColor: 'var(--ql-bg-subtle)' }}
                  >
                    <span style={{ color: 'var(--ql-text-secondary)' }}>Toplam</span>
                    <span className="font-mono-tabular text-base font-bold">
                      {formatCurrency(cartTotal)}
                    </span>
                  </div>

                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="Kupon kodu (ör. HOSGELDIN15)"
                    className="ql-input w-full px-3.5 py-2.5 text-xs"
                  />

                  <AnimatedTabs<'PAY_AT_STORE' | 'PREPAID'>
                    layoutId="ql-pay-method"
                    variant="pill"
                    value={paymentMethod}
                    onChange={setPaymentMethod}
                    className="w-full justify-between"
                    items={[
                      { value: 'PAY_AT_STORE', label: 'Kasada öde' },
                      { value: 'PREPAID', label: 'Ön ödeme' },
                    ]}
                  />

                  <button
                    type="button"
                    disabled={joining || !business.queue?.isOpen}
                    onClick={handleJoinQueue}
                    className="ql-btn-primary inline-flex w-full items-center justify-center gap-2 py-3 text-sm"
                  >
                    <span>
                      {joining
                        ? 'Sıraya katılınıyor...'
                        : user
                          ? 'Hemen Sıraya Gir'
                          : 'Misafir Olarak Sıraya Gir'}
                    </span>
                    <ArrowRight className="ql-arrow-glide h-4 w-4" />
                  </button>

                  {business.serviceMode !== 'QUEUE' && (
                    <Link
                      href={`/a/${business.slug}`}
                      className="ql-btn-ink inline-flex w-full items-center justify-center gap-2 py-3 text-sm"
                    >
                      <Calendar className="h-4 w-4" />
                      İleri Tarihli Randevu Al
                    </Link>
                  )}
                </div>
              </aside>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
