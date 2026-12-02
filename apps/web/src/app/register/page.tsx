'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TopNav } from '@/components/shell';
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
    <div className="min-h-screen">
      <TopNav />
      <main className="mx-auto flex max-w-md flex-col px-4 py-12">
        <div className="ql-surface rounded-xl p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold">Yeni hesap oluştur</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
            Sıraya katılmak veya işletmenizi yönetmek için hesap türünüzü seçin.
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

          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {([
                { value: 'CUSTOMER', label: 'Müşteri' },
                { value: 'BUSINESS_OWNER', label: 'İşletme sahibi' },
              ] as const).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRole(opt.value)}
                  className="rounded-md border px-3 py-2 text-sm font-medium transition-colors"
                  style={{
                    backgroundColor: role === opt.value ? 'var(--ql-accent-soft)' : 'var(--ql-bg-surface)',
                    borderColor: role === opt.value ? 'var(--ql-accent-primary)' : 'var(--ql-border-strong)',
                    color: role === opt.value ? 'var(--ql-accent-primary)' : 'var(--ql-text-secondary)',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--ql-text-secondary)' }}>
                Ad Soyad
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="ql-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--ql-text-secondary)' }}>
                E-posta
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="ql-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--ql-text-secondary)' }}>
                Telefon (isteğe bağlı)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+90 5xx xxx xx xx"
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
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="ql-input w-full px-3 py-2 text-sm"
              />
            </div>

            <button type="submit" disabled={loading} className="ql-btn-primary w-full py-2.5 text-sm">
              {loading ? 'Kaydediliyor...' : 'Hesap oluştur'}
            </button>
          </form>

          <p className="mt-5 text-center text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
            Zaten hesabınız var mı?{' '}
            <Link href="/login" className="font-medium underline" style={{ color: 'var(--ql-accent-primary)' }}>
              Giriş yap
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
