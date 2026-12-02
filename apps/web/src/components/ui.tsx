'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { formatCurrency, formatWaitDuration } from '@/lib/api';
import { LivePulseDot, SNAPPY_SPRING, SplitFlapCode } from '@/components/motion-primitives';

type BadgeTone = 'waiting' | 'called' | 'serving' | 'completed' | 'vip' | 'paused' | 'cancelled' | 'neutral';

const TONE_STYLES: Record<BadgeTone, { bg: string; fg: string }> = {
  waiting: { bg: 'var(--ql-status-waiting-bg)', fg: 'var(--ql-status-waiting-fg)' },
  called: { bg: 'var(--ql-status-called-bg)', fg: 'var(--ql-status-called-fg)' },
  serving: { bg: 'var(--ql-status-serving-bg)', fg: 'var(--ql-status-serving-fg)' },
  completed: { bg: 'var(--ql-status-completed-bg)', fg: 'var(--ql-status-completed-fg)' },
  vip: { bg: 'var(--ql-status-vip-bg)', fg: 'var(--ql-status-vip-fg)' },
  paused: { bg: 'var(--ql-status-paused-bg)', fg: 'var(--ql-status-paused-fg)' },
  cancelled: { bg: 'var(--ql-status-cancelled-bg)', fg: 'var(--ql-status-cancelled-fg)' },
  neutral: { bg: 'var(--ql-bg-subtle)', fg: 'var(--ql-text-secondary)' },
};

export function StatusBadge({ tone = 'neutral', children }: { tone?: BadgeTone; children: React.ReactNode }) {
  const s = TONE_STYLES[tone];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium"
      style={{ backgroundColor: s.bg, color: s.fg }}
    >
      {children}
    </span>
  );
}

/**
 * Physical boarding-pass inspired Live Queue Ticket with semicircular
 * perforation notches, mechanical SplitFlapCode digits, and spring progress steps.
 */
export function LiveTicketCard({
  businessName,
  ticketCode,
  status,
  aheadCount,
  estimatedWaitSeconds,
  counterName,
  itemSummary,
  totalPrice,
  arrivalConfirmed,
  onConfirmArrival,
  onCancel,
  busy,
}: {
  businessName: string;
  ticketCode: string;
  status: string;
  aheadCount: number;
  estimatedWaitSeconds: number;
  counterName?: string | null;
  itemSummary?: string | null;
  totalPrice?: number;
  arrivalConfirmed?: boolean;
  onConfirmArrival?: () => void;
  onCancel?: () => void;
  busy?: boolean;
}) {
  const isCalledOrServing = status === 'CALLED' || status === 'SERVING';
  const stepIndex = isCalledOrServing ? 2 : aheadCount <= 2 ? 1 : 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SNAPPY_SPRING}
      className="relative overflow-hidden rounded-xl border"
      style={{
        backgroundColor: 'var(--ql-bg-surface)',
        borderColor: isCalledOrServing ? 'var(--ql-accent-primary)' : 'var(--ql-border-strong)',
        borderLeftWidth: isCalledOrServing ? '4px' : '1px',
      }}
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <LivePulseDot active={status === 'WAITING' || isCalledOrServing} />
              <p className="text-sm font-medium" style={{ color: 'var(--ql-text-secondary)' }}>
                {businessName}
              </p>
            </div>
            <SplitFlapCode code={ticketCode} size="lg" />
          </div>

          <StatusBadge tone={isCalledOrServing ? 'called' : status === 'CANCELLED' ? 'cancelled' : 'waiting'}>
            {isCalledOrServing
              ? counterName
                ? `${counterName} — Sıra sizde`
                : 'Sıra sizde'
              : status === 'COMPLETED'
                ? 'Tamamlandı'
                : status === 'CANCELLED'
                  ? 'İptal edildi'
                  : aheadCount === 0
                    ? 'Sıradaki sizsiniz'
                    : `Önünüzde ${aheadCount} kişi`}
          </StatusBadge>
        </div>

        <p className="mt-4 text-sm" style={{ color: 'var(--ql-text-secondary)' }}>
          {isCalledOrServing
            ? 'Lütfen servis noktasına yaklaşınız.'
            : `Tahmini bekleme süresi: ${formatWaitDuration(estimatedWaitSeconds)}`}
        </p>

        {/* Spring-animated 3-step wayfinding progress bar */}
        <div className="mt-5 grid grid-cols-3 gap-2 text-xs">
          {['Sıraya katıldınız', 'Yaklaşıyor', 'Sıra sizde'].map((label, idx) => {
            const active = idx <= stepIndex;
            return (
              <div key={label} className="space-y-1.5">
                <div
                  className="h-1.5 overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--ql-border-subtle)' }}
                >
                  <motion.div
                    initial={false}
                    animate={{ width: active ? '100%' : '0%' }}
                    transition={SNAPPY_SPRING}
                    className="h-full rounded-full"
                    style={{ backgroundColor: 'var(--ql-accent-primary)' }}
                  />
                </div>
                <span
                  style={{
                    color: active ? 'var(--ql-text-primary)' : 'var(--ql-text-muted)',
                    fontWeight: active ? 500 : 400,
                  }}
                >
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Physical perforated divider with semicircular left/right boarding-pass notches */}
      <div className="relative flex items-center">
        <span
          aria-hidden
          className="absolute -left-2.5 h-5 w-5 rounded-full border"
          style={{
            backgroundColor: 'var(--ql-bg-canvas)',
            borderColor: isCalledOrServing ? 'var(--ql-accent-primary)' : 'var(--ql-border-strong)',
          }}
        />
        <div
          className="mx-3 w-full border-t border-dashed"
          style={{ borderColor: 'var(--ql-border-strong)' }}
        />
        <span
          aria-hidden
          className="absolute -right-2.5 h-5 w-5 rounded-full border"
          style={{
            backgroundColor: 'var(--ql-bg-canvas)',
            borderColor: 'var(--ql-border-strong)',
          }}
        />
      </div>

      <div className="space-y-4 p-6">
        {(itemSummary || (totalPrice ?? 0) > 0) && (
          <div className="flex items-center justify-between gap-4 text-sm">
            <span style={{ color: 'var(--ql-text-secondary)' }}>
              {itemSummary || 'Genel sıra kaydı'}
            </span>
            {(totalPrice ?? 0) > 0 && (
              <span className="font-mono-tabular font-bold">
                {formatCurrency(totalPrice ?? 0)}
              </span>
            )}
          </div>
        )}

        {(status === 'WAITING' || status === 'CALLED' || status === 'SERVING') && (
          <div className="flex flex-col gap-2 sm:flex-row">
            {onConfirmArrival && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.975 }}
                transition={SNAPPY_SPRING}
                disabled={busy || arrivalConfirmed}
                onClick={onConfirmArrival}
                className="ql-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 px-4 py-2.5 text-sm"
              >
                {arrivalConfirmed && <Check className="h-4 w-4" strokeWidth={2} />}
                {arrivalConfirmed ? 'İşletmede olduğunuz onaylandı' : 'Geldiğimi onayla'}
              </motion.button>
            )}
            {onCancel && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.975 }}
                transition={SNAPPY_SPRING}
                disabled={busy}
                onClick={onCancel}
                className="ql-btn-secondary px-4 py-2.5 text-sm"
              >
                Sıradan ayrıl
              </motion.button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
