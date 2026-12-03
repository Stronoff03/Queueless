'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { TopNav } from '@/components/shell';
import { AnimatedTabs, BrandLogo } from '@/components/motion-primitives';
import { useAuth } from '@/providers/auth-provider';

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'CUSTOMER' | 'BUSINESS_OWNER'>('CUSTOMER');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await register({ name, email, phone: phone || undefined, password, role });
      router.push(user.role === 'BUSINESS_OWNER' ? '/business' : '/customer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kayıt tamamlanamadı');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pb-28 md:pb-12">
      <TopNav />
      <main className="mx-auto flex max-w-md flex-col px-4 py-10">
        <div className="ql-surface rounded-3xl p-7 sm:p-9">
          <BrandLogo size={42} />
          <h1 className="mt-4 font-display text-2xl font-extrabold">Hesap oluştur</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
            Sıraya katılmak veya işletmeni eklemek için rolünü seç.
          </p>

          {error && (
            <div
              className="mt-4 rounded-2xl px-4 py-2.5 text-sm font-medium"
              style={{
                backgroundColor: 'var(--ql-status-cancelled-bg)',
                color: 'var(--ql-status-cancelled-fg)',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            <AnimatedTabs<'CUSTOMER' | 'BUSINESS_OWNER'>
              layoutId="ql-register-role"
              variant="pill"
              value={role}
              onChange={setRole}
              className="w-full justify-between"
              items={[
                { value: 'CUSTOMER', label: 'Müşteri' },
                { value: 'BUSINESS_OWNER', label: 'İşletme Sahibi' },
              ]}
            />

            <div>
              <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--ql-text-secondary)' }}>
                Ad Soyad
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="ql-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--ql-text-secondary)' }}>
                E-posta
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="ql-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--ql-text-secondary)' }}>
                Telefon (isteğe bağlı)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+90 5xx xxx xx xx"
                className="ql-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--ql-text-secondary)' }}>
                Parola
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="ql-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="ql-btn-primary inline-flex w-full items-center justify-center gap-2 py-3 text-sm"
            >
              <span>{loading ? 'Kaydediliyor...' : 'Hesap Oluştur'}</span>
              <ArrowRight className="ql-arrow-glide h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
            Zaten hesabın var mı?{' '}
            <Link href="/login" className="font-semibold hover:underline" style={{ color: 'var(--ql-accent-primary)' }}>
              Giriş yap
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
