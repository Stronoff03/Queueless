'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { TopNav } from '@/components/shell';
import { BrandLogo } from '@/components/motion-primitives';
import { useAuth } from '@/providers/auth-provider';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      if (user.role === 'ADMIN') router.push('/admin');
      else if (user.role === 'BUSINESS_OWNER') router.push('/business');
      else router.push('/customer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş yapılamadı');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pb-28 md:pb-12">
      <TopNav />
      <main className="mx-auto flex max-w-md flex-col px-4 py-12">
        <div className="ql-surface rounded-3xl p-7 sm:p-9">
          <BrandLogo size={42} />
          <h1 className="mt-4 font-display text-2xl font-extrabold">Tekrar hoş geldin</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
            Müşteri, işletme veya yönetici hesabınla devam et.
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

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--ql-text-secondary)' }}>
                E-posta
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@queueless.app"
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="ql-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="ql-btn-primary inline-flex w-full items-center justify-center gap-2 py-3 text-sm"
            >
              <span>{loading ? 'Giriş yapılıyor...' : 'Giriş yap'}</span>
              <ArrowRight className="ql-arrow-glide h-4 w-4" />
            </button>
          </form>

          <div
            className="mt-6 border-t pt-5 text-xs"
            style={{ borderColor: 'var(--ql-border-subtle)', color: 'var(--ql-text-muted)' }}
          >
            <p className="font-semibold" style={{ color: 'var(--ql-text-secondary)' }}>
              Hızlı demo hesapları (parola: 123456)
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {[
                { label: 'Müşteri', mail: 'customer@test.com' },
                { label: 'Hafize Fırın', mail: 'hafize@test.com' },
                { label: 'Admin', mail: 'admin@queueless.app' },
              ].map((d) => (
                <button
                  key={d.mail}
                  type="button"
                  onClick={() => {
                    setEmail(d.mail);
                    setPassword('123456');
                  }}
                  className="ql-btn-secondary px-3 py-1.5 text-xs"
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
            Hesabın yok mu?{' '}
            <Link href="/register" className="font-semibold hover:underline" style={{ color: 'var(--ql-accent-primary)' }}>
              Kayıt ol
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
