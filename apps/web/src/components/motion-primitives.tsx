'use client';

import React from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';

export const SNAPPY_SPRING = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 36,
  mass: 0.75,
};

export const FLAP_SPRING = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 30,
  mass: 0.85,
};

export function MotionRoot({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/**
 * Mechanical Swiss departure-board style Split-Flap ticket code display.
 * Each character sits in a physical tile with a subtle horizontal hinge line
 * and flips with crisp 3D spring physics whenever the code updates.
 */
export function SplitFlapCode({
  code,
  size = 'md',
  surface = 'auto',
}: {
  code: string;
  size?: 'sm' | 'md' | 'lg' | 'tv';
  surface?: 'auto' | 'dark';
}) {
  const chars = code.split('');

  const sizeClasses: Record<typeof size, string> = {
    sm: 'h-8 min-w-6 px-1.5 text-sm rounded-[5px]',
    md: 'h-12 min-w-9 px-2 text-2xl rounded-[7px]',
    lg: 'h-16 min-w-11 px-2.5 text-4xl rounded-[8px]',
    tv: 'h-24 min-w-16 px-3.5 text-6xl xl:h-28 xl:min-w-20 xl:text-7xl rounded-[10px]',
  };

  const isDarkTile = surface === 'dark';

  return (
    <div className="inline-flex items-center gap-1" aria-label={code}>
      {chars.map((char, index) => {
        if (char === '-') {
          return (
            <span
              key={`sep-${index}`}
              className="px-0.5 font-mono-tabular font-bold"
              style={{
                color: isDarkTile ? '#64748B' : 'var(--ql-text-muted)',
                fontSize: size === 'tv' ? '2.5rem' : size === 'lg' ? '1.75rem' : '1.125rem',
              }}
            >
              –
            </span>
          );
        }

        return (
          <div
            key={`slot-${index}`}
            className={`relative inline-flex items-center justify-center overflow-hidden border font-mono-tabular font-bold select-none ${sizeClasses[size]}`}
            style={{
              backgroundColor: isDarkTile ? '#0E1116' : 'var(--ql-bg-subtle)',
              borderColor: isDarkTile ? '#2E3643' : 'var(--ql-border-strong)',
              color: isDarkTile ? '#F8FAFC' : 'var(--ql-text-primary)',
              boxShadow: isDarkTile
                ? 'inset 0 1px 0 rgba(255,255,255,0.06), inset 0 -1px 0 rgba(0,0,0,0.45)'
                : 'inset 0 1px 0 rgba(255,255,255,0.7), inset 0 -1px 0 rgba(16,24,40,0.08)',
              perspective: 360,
            }}
          >
            {/* Mechanical center hinge hairline */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-px -translate-y-1/2"
              style={{
                backgroundColor: isDarkTile ? 'rgba(0,0,0,0.45)' : 'rgba(16,24,40,0.08)',
              }}
            />

            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={`${index}-${char}`}
                initial={{ rotateX: -72, y: -6, opacity: 0 }}
                animate={{ rotateX: 0, y: 0, opacity: 1 }}
                exit={{ rotateX: 72, y: 6, opacity: 0 }}
                transition={{ ...FLAP_SPRING, delay: index * 0.025 }}
                style={{ transformOrigin: '50% 50%' }}
                className="inline-block"
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Quiet, purposeful live pulse dot (no gaudy neon halo).
 */
export function LivePulseDot({ active = true, color = '#0F766E' }: { active?: boolean; color?: string }) {
  return (
    <span className="relative inline-flex h-2 w-2 items-center justify-center">
      {active && (
        <motion.span
          aria-hidden
          className="absolute inline-flex h-full w-full rounded-full"
          style={{ backgroundColor: color }}
          animate={{ scale: [1, 2.1], opacity: [0.55, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
        />
      )}
      <span
        className="relative inline-flex h-2 w-2 rounded-full"
        style={{ backgroundColor: active ? color : '#98A2B3' }}
      />
    </span>
  );
}

/**
 * Tactile spring button with physical press detent.
 */
export function TactileButton({
  variant = 'primary',
  className = '',
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof motion.button> & {
  variant?: 'primary' | 'secondary';
}) {
  const base = variant === 'primary' ? 'ql-btn-primary' : 'ql-btn-secondary';
  return (
    <motion.button
      whileTap={{ scale: 0.975 }}
      transition={SNAPPY_SPRING}
      className={`${base} ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}
