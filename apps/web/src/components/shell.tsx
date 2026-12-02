'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { Moon, Sun, LogOut, Ticket, LayoutDashboard, ShieldCheck, Monitor } from 'lucide-react';
import { useTheme } from '@/providers/theme-provider';
import { useAuth } from '@/providers/auth-provider';
import { SNAPPY_SPRING } from '@/components/motion-primitives';

export function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  return (
    <header
      className="sticky top-0 z-40 border-b"
      style={{
        backgroundColor: 'var(--ql-bg-surface)',
        borderColor: 'var(--ql-border-subtle)',
      }}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="group flex items-center gap-2.5">
            <motion.span
              whileHover={{ rotate: -4 }}
              whileTap={{ scale: 0.94 }}
              transition={SNAPPY_SPRING}
              className="flex h-7 w-7 items-center justify-center rounded-md font-mono-tabular text-xs font-bold"
              style={{
                backgroundColor: 'var(--ql-accent-primary)',
                color: 'var(--ql-on-accent)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22)',
              }}
            >
              QL
            </motion.span>
            <span className="font-display text-base font-bold tracking-tight">QueueLess</span>
          </Link>

          <nav className="hidden items-center gap-0.5 md:flex">
            <NavLink href="/" active={pathname === '/'}>
              Keşfet
            </NavLink>
            {user?.role === 'CUSTOMER' && (
              <NavLink href="/customer" active={pathname.startsWith('/customer')}>
                <Ticket className="h-3.5 w-3.5" strokeWidth={1.75} />
                Biletlerim
              </NavLink>
            )}
            {(user?.role === 'BUSINESS_OWNER' || user?.role === 'ADMIN') && (
              <NavLink href="/business" active={pathname.startsWith('/business')}>
                <LayoutDashboard className="h-3.5 w-3.5" strokeWidth={1.75} />
                İşletme paneli
              </NavLink>
            )}
            {user?.role === 'ADMIN' && (
              <NavLink href="/admin" active={pathname.startsWith('/admin')}>
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                Yönetim
              </NavLink>
            )}
            <NavLink href="/kiosk/pair" active={pathname.startsWith('/kiosk')}>
              <Monitor className="h-3.5 w-3.5" strokeWidth={1.75} />
              Kiosk eşleştir
            </NavLink>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92, rotate: theme === 'light' ? -18 : 18 }}
            transition={SNAPPY_SPRING}
            onClick={toggleTheme}
            aria-label="Tema değiştir"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border transition-colors"
            style={{ borderColor: 'var(--ql-border-subtle)', color: 'var(--ql-text-secondary)' }}
          >
            {theme === 'light' ? <Moon className="h-4 w-4" strokeWidth={1.5} /> : <Sun className="h-4 w-4" strokeWidth={1.5} />}
          </motion.button>

          {user ? (
            <div className="flex items-center gap-2">
              <span
                className="hidden text-sm font-medium sm:inline"
                style={{ color: 'var(--ql-text-secondary)' }}
              >
                {user.name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="ql-btn-secondary flex items-center gap-1.5 px-3 py-1.5 text-xs"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
                Çıkış
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login" className="ql-btn-secondary px-3 py-1.5 text-xs">
                Giriş yap
              </Link>
              <Link href="/register" className="ql-btn-primary px-3 py-1.5 text-xs">
                Kayıt ol
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function NavLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="relative flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors"
      style={{
        color: active ? 'var(--ql-accent-primary)' : 'var(--ql-text-secondary)',
      }}
    >
      {active && (
        <motion.span
          layoutId="ql-nav-pill"
          transition={SNAPPY_SPRING}
          className="absolute inset-0 -z-10 rounded-md"
          style={{ backgroundColor: 'var(--ql-accent-soft)' }}
        />
      )}
      {children}
    </Link>
  );
}
