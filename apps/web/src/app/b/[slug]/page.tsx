'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MapPin, Star, Clock, Calendar, Plus, Minus, QrCode, Monitor } from 'lucide-react';
import { TopNav } from '@/components/shell';
import { StatusBadge } from '@/components/ui';
import { api, formatCurrency } from '@/lib/api';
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
  category: { nameTr: string };
  queue: { isOpen: boolean; isPaused: boolean } | null;
  settings: { kioskEnabled: boolean; preorderEnabled: boolean; chatEnabled: boolean } | null;
  products: Product[];
  ratings: Array<{ id: string; rating: number; comment: string | null; ownerReply: string | null; customer: { name: string } }>;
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

  const handleJoinQueue = async () => {
    if (!business) return;
    if (!user) {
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

  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {!business ? (
          <div className="ql-surface rounded-xl p-8 text-center text-sm" style={{ color: 'var(--ql-text-muted)' }}>
            {error || 'İşletme bilgileri yükleniyor...'}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left Main Content */}
            <div className="space-y-6 lg:col-span-2">
              <section className="ql-surface rounded-xl p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="font-display text-2xl font-bold">{business.name}</h1>
                      <StatusBadge tone="neutral">{business.category.nameTr}</StatusBadge>
                    </div>
                    {business.description && (
                      <p className="mt-2 text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
                        {business.description}
                      </p>
                    )}
                  </div>
                  <StatusBadge tone={business.queue?.isOpen ? 'called' : 'cancelled'}>
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {business.queue?.isOpen ? `${business.waitingCount} kişi bekliyor` : 'Sıra kapalı'}
                  </StatusBadge>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-4 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                  {business.address && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {business.address}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 font-mono-tabular">
                    <Star className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {business.ratingAverage.toFixed(1)} ({business.ratingCount} değerlendirme)
                  </span>
                </div>

                <div className="mt-5 flex flex-wrap gap-2 border-t pt-4" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                  {business.serviceMode !== 'APPOINTMENT' && (
                    <Link href={`/q/${business.slug}`} className="ql-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                      <QrCode className="h-3.5 w-3.5" strokeWidth={1.5} />
                      QR misafir sırası
                    </Link>
                  )}
                  {business.serviceMode !== 'QUEUE' && (
                    <Link href={`/a/${business.slug}`} className="ql-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                      <Calendar className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Randevu al
                    </Link>
                  )}
                  {business.settings?.kioskEnabled && (
                    <Link href={`/kiosk/${business.slug}/tv`} className="ql-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                      <Monitor className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Canlı TV ekranı
                    </Link>
                  )}
                </div>
              </section>

              {/* Products / Services */}
              <section className="ql-surface overflow-hidden rounded-xl">
                <div className="border-b px-5 py-3.5" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                  <h2 className="font-display text-base font-semibold">Ürün ve hizmet kataloğu</h2>
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                  {business.products.map((prod) => {
                    const qty = cart[prod.id] ?? 0;
                    const outOfStock = prod.trackStock && (prod.stockQuantity ?? 0) <= 0;
                    return (
                      <div key={prod.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                        <div>
                          <p className="text-sm font-medium">{prod.name}</p>
                          {prod.description && (
                            <p className="text-xs" style={{ color: 'var(--ql-text-muted)' }}>
                              {prod.description}
                            </p>
                          )}
                          <div className="mt-1 flex items-center gap-3 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                            <span className="font-mono-tabular font-semibold">
                              {formatCurrency(Number(prod.price))}
                            </span>
                            <span>{prod.durationMinutes} dk</span>
                            {prod.trackStock && <span>Stok: {prod.stockQuantity ?? 0}</span>}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {outOfStock ? (
                            <StatusBadge tone="cancelled">Tükendi</StatusBadge>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => updateQty(prod.id, -1)}
                                disabled={qty === 0}
                                className="ql-btn-secondary flex h-7 w-7 items-center justify-center"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-6 text-center font-mono-tabular text-sm font-semibold">{qty}</span>
                              <button
                                type="button"
                                onClick={() => updateQty(prod.id, 1)}
                                className="ql-btn-secondary flex h-7 w-7 items-center justify-center"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Reviews */}
              {business.ratings.length > 0 && (
                <section className="ql-surface overflow-hidden rounded-xl">
                  <div className="border-b px-5 py-3.5" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                    <h2 className="font-display text-base font-semibold">Müşteri değerlendirmeleri</h2>
                  </div>
                  <div className="divide-y" style={{ borderColor: 'var(--ql-border-subtle)' }}>
                    {business.ratings.map((r) => (
                      <div key={r.id} className="px-5 py-3.5 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{r.customer.name}</span>
                          <span className="font-mono-tabular text-xs font-semibold">{r.rating} / 5</span>
                        </div>
                        {r.comment && (
                          <p className="mt-1 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                            {r.comment}
                          </p>
                        )}
                        {r.ownerReply && (
                          <p
                            className="mt-2 rounded-md p-2 text-xs"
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

            {/* Right Sticky Action Rail */}
            <aside className="space-y-4">
              <div className="ql-surface sticky top-20 rounded-xl p-5">
                <h2 className="font-display text-base font-semibold">Sıraya katıl</h2>
                <p className="mt-1 text-xs" style={{ color: 'var(--ql-text-secondary)' }}>
                  Ürün/hizmet seçerek veya doğrudan boş olarak canlı sıraya girebilirsiniz.
                </p>

                {error && (
                  <div
                    className="mt-3 rounded-md p-2.5 text-xs"
                    style={{
                      backgroundColor: 'var(--ql-status-cancelled-bg)',
                      color: 'var(--ql-status-cancelled-fg)',
                    }}
                  >
                    {error}
                  </div>
                )}

                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span style={{ color: 'var(--ql-text-secondary)' }}>Sepet toplamı</span>
                    <span className="font-mono-tabular font-bold">{formatCurrency(cartTotal)}</span>
                  </div>

                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="Kupon kodu (ör. HOSGELDIN15)"
                    className="ql-input w-full px-3 py-2 text-xs"
                  />

                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    {([
                      { id: 'PAY_AT_STORE', label: 'Kasada öde' },
                      { id: 'PREPAID', label: 'Ön ödeme' },
                    ] as const).map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className="rounded-md border px-2.5 py-1.5 font-medium"
                        style={{
                          backgroundColor: paymentMethod === pm.id ? 'var(--ql-accent-soft)' : 'var(--ql-bg-surface)',
                          borderColor: paymentMethod === pm.id ? 'var(--ql-accent-primary)' : 'var(--ql-border-strong)',
                          color: paymentMethod === pm.id ? 'var(--ql-accent-primary)' : 'var(--ql-text-secondary)',
                        }}
                      >
                        {pm.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={joining || !business.queue?.isOpen}
                    onClick={handleJoinQueue}
                    className="ql-btn-primary w-full py-2.5 text-sm"
                  >
                    {joining
                      ? 'Sıraya katılınıyor...'
                      : user
                        ? 'Canlı sıraya katıl'
                        : 'Misafir olarak sıraya katıl'}
                  </button>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
