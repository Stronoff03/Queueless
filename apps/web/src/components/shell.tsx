'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import {
  Moon,
  Sun,
  LogOut,
  Ticket,
  LayoutDashboard,
  ShieldCheck,
  Monitor,
  Compass,
  User as UserIcon,
} from 'lucide-react';
import { useTheme } from '@/providers/theme-provider';
import { useAuth } from '@/providers/auth-provider';
import { BrandLogo, MICRO_TAB_SPRING } from '@/components/motion-primitives';

/**
 * `align="sidebar"` is for pages with a left sidebar in a max-w-7xl layout (business
 * panel): the logo then lines up with the sidebar's content (its 16px inset), not a narrower column.
 */
export function TopNav({ align = 'default' }: { align?: 'default' | 'sidebar' } = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  return (
    <>
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--ql-bg-surface) 92%, transparent)',
          borderColor: 'var(--ql-border-subtle)',
        }}
      >
        <div
          className={`mx-auto flex h-16 items-center justify-between gap-4 ${
            align === 'sidebar' ? 'max-w-7xl pl-4 pr-4 sm:pr-6' : 'max-w-6xl px-4 sm:px-6'
          }`}
        >
          <div className="flex items-center gap-7">
            <Link href="/" className="group flex items-center gap-2.5">
              <BrandLogo size={34} />
              <span className="ql-wordmark font-display text-[19px] font-extrabold leading-none tracking-tight">
                <span className="ql-wordmark-queue">Queue</span>
                <span className="ql-wordmark-less">Less</span>
              </span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
              <NavLink href="/" active={pathname === '/'}>
                Keşfet
              </NavLink>
              {user?.role === 'CUSTOMER' && (
                <NavLink href="/customer" active={pathname.startsWith('/customer')}>
                  <Ticket className="h-3.5 w-3.5" strokeWidth={1.8} />
                  Biletlerim
                </NavLink>
              )}
              {(user?.role === 'BUSINESS_OWNER' || user?.role === 'ADMIN') && (
                <NavLink href="/business" active={pathname.startsWith('/business')}>
                  <LayoutDashboard className="h-3.5 w-3.5" strokeWidth={1.8} />
                  İşletme Paneli
                </NavLink>
              )}
              {user?.role === 'ADMIN' && (
                <NavLink href="/admin" active={pathname.startsWith('/admin')}>
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
                  Yönetim
                </NavLink>
              )}
              <NavLink href="/kiosk/pair" active={pathname.startsWith('/kiosk')}>
                <Monitor className="h-3.5 w-3.5" strokeWidth={1.8} />
                Kiosk & TV
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92, rotate: theme === 'light' ? -16 : 16 }}
              transition={MICRO_TAB_SPRING}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                toggleTheme({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
              }}
              aria-label="Tema değiştir"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors hover:opacity-90"
              style={{
                backgroundColor: 'var(--ql-bg-surface)',
                borderColor: 'var(--ql-border-subtle)',
                color: 'var(--ql-text-secondary)',
              }}
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" strokeWidth={1.7} />
              ) : (
                <Sun className="h-4 w-4" strokeWidth={1.7} />
              )}
            </motion.button>

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  href={user.role === 'BUSINESS_OWNER' ? '/business' : user.role === 'ADMIN' ? '/admin' : '/customer'}
                  className="hidden items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors sm:inline-flex"
                  style={{
                    backgroundColor: 'var(--ql-bg-subtle)',
                    borderColor: 'var(--ql-border-subtle)',
                    color: 'var(--ql-text-primary)',
                  }}
                >
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold"
                    style={{
                      backgroundColor: 'var(--ql-accent-soft)',
                      color: 'var(--ql-accent-primary)',
                    }}
                  >
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                  {user.name}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="ql-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.7} />
                  Çıkış
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login" className="ql-btn-secondary px-4 py-2 text-xs">
                  Giriş yap
                </Link>
                <Link href="/register" className="ql-btn-primary px-4 py-2 text-xs">
                  Başla
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* OpenTable-inspired Floating Pill Bottom Navigation on Mobile */}
      <MobileFloatingBottomNav pathname={pathname} role={user?.role} />
    </>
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
      className="relative flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors"
      style={{
        color: active ? 'var(--ql-accent-primary)' : 'var(--ql-text-secondary)',
      }}
    >
      {active && (
        <motion.span
          layoutId="ql-nav-pill"
          transition={MICRO_TAB_SPRING}
          className="absolute inset-0 -z-10 rounded-full"
          style={{ backgroundColor: 'var(--ql-accent-soft)' }}
        />
      )}
      {children}
    </Link>
  );
}

function MobileFloatingBottomNav({
  pathname,
  role,
}: {
  pathname: string;
  role?: string;
}) {
  // Hide floating nav on dedicated full-screen kiosk displays
  if (pathname.includes('/kiosk/') && (pathname.endsWith('/tv') || pathname.endsWith('/checkin'))) {
    return null;
  }

  const tabs = [
    { href: '/', label: 'Keşfet', icon: Compass, active: pathname === '/' },
    {
      href: role === 'BUSINESS_OWNER' || role === 'ADMIN' ? '/business' : '/customer',
      label: role === 'BUSINESS_OWNER' || role === 'ADMIN' ? 'Panel' : 'Biletlerim',
      icon: role === 'BUSINESS_OWNER' || role === 'ADMIN' ? LayoutDashboard : Ticket,
      active: pathname.startsWith('/customer') || pathname.startsWith('/business'),
    },
    {
      href: '/kiosk/pair',
      label: 'Kiosk',
      icon: Monitor,
      active: pathname.startsWith('/kiosk'),
    },
    {
      href: role ? (role === 'ADMIN' ? '/admin' : '/customer') : '/login',
      label: role ? 'Hesap' : 'Giriş',
      icon: UserIcon,
      active: pathname === '/login' || pathname === '/register' || pathname === '/admin',
    },
  ];

  return (
    <nav
      aria-label="Mobil alt gezinme"
      className="pointer-events-none fixed inset-x-0 bottom-3.5 z-40 flex justify-center px-4 md:hidden"
    >
      <div
        className="pointer-events-auto flex items-center gap-1 rounded-full border p-1.5"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--ql-bg-surface) 96%, transparent)',
          borderColor: 'var(--ql-border-subtle)',
          boxShadow: 'var(--ql-shadow-float)',
        }}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.label}
              href={tab.href}
              className="relative flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors"
              style={{
                color: tab.active ? 'var(--ql-accent-primary)' : 'var(--ql-text-secondary)',
              }}
            >
              {tab.active && (
                <motion.span
                  layoutId="ql-mobile-floating-pill"
                  transition={MICRO_TAB_SPRING}
                  className="absolute inset-0 -z-10 rounded-full"
                  style={{ backgroundColor: 'var(--ql-accent-soft)' }}
                />
              )}
              <Icon className="h-4 w-4" strokeWidth={tab.active ? 2.2 : 1.75} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
