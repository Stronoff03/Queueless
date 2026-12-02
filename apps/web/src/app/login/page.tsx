'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TopNav } from '@/components/shell';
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
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto flex max-w-md flex-col px-4 py-14">
        <div className="ql-surface rounded-xl p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold">Hesabınıza giriş yapın</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
            Müşteri, işletme sahibi veya yönetici hesabınızla devam edin.
          </p>

          {error && (
            <div
              className="mt-4 rounded-md px-3 py-2 text-sm"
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
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--ql-text-secondary)' }}>
                E-posta
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@queueless.app"
                className="ql-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--ql-text-secondary)' }}>
                Parola
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="ql-input w-full px-3 py-2 text-sm"
              />
            </div>

            <button type="submit" disabled={loading} className="ql-btn-primary w-full py-2.5 text-sm">
              {loading ? 'Giriş yapılıyor...' : 'Giriş yap'}
            </button>
          </form>

          <div className="mt-6 border-t pt-4 text-xs" style={{ borderColor: 'var(--ql-border-subtle)', color: 'var(--ql-text-muted)' }}>
            <p className="font-medium" style={{ color: 'var(--ql-text-secondary)' }}>Demo hesapları (parola: 123456):</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[
                { label: 'Müşteri', mail: 'customer@test.com' },
                { label: 'İşletme (Hafize)', mail: 'hafize@test.com' },
                { label: 'Admin', mail: 'admin@queueless.app' },
              ].map((d) => (
                <button
                  key={d.mail}
                  type="button"
                  onClick={() => {
                    setEmail(d.mail);
                    setPassword('123456');
                  }}
                  className="ql-btn-secondary px-2 py-1 text-xs"
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-5 text-center text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
            Hesabınız yok mu?{' '}
            <Link href="/register" className="font-medium underline" style={{ color: 'var(--ql-accent-primary)' }}>
              Kayıt ol
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
