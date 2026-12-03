'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Check, Clock, Sparkles } from 'lucide-react';
import { formatCurrency, formatWaitDuration } from '@/lib/api';
import { LivePulseDot, MICRO_TAB_SPRING, SplitFlapCode } from '@/components/motion-primitives';

type BadgeTone = 'waiting' | 'called' | 'serving' | 'completed' | 'vip' | 'paused' | 'cancelled' | 'neutral';

const STATUS_LABELS_TR: Record<string, string> = {
  WAITING: 'Bekliyor',
  CALLED: 'Çağrıldı',
  SERVING: 'Hizmette',
  COMPLETED: 'Tamamlandı',
  CANCELLED: 'İptal edildi',
  NO_SHOW: 'Gelmedi',
  PENDING: 'Onay bekliyor',
  CONFIRMED: 'Onaylandı',
  APPROVED: 'Onaylı',
  REJECTED: 'Reddedildi',
  SUSPENDED: 'Askıda',
  VIP: 'VIP',
  URGENT: 'Acil',
  NORMAL: 'Normal',
};

export function translateStatus(status: string): string {
  return STATUS_LABELS_TR[status] ?? status;
}

const TONE_STYLES: Record<BadgeTone, { bg: string; fg: string; dot?: string }> = {
  waiting: { bg: 'var(--ql-status-waiting-bg)', fg: 'var(--ql-status-waiting-fg)', dot: '#F59E0B' },
  called: { bg: 'var(--ql-status-called-bg)', fg: 'var(--ql-status-called-fg)', dot: '#FF4D2E' },
  serving: { bg: 'var(--ql-status-serving-bg)', fg: 'var(--ql-status-serving-fg)', dot: '#0284C7' },
  completed: { bg: 'var(--ql-status-completed-bg)', fg: 'var(--ql-status-completed-fg)', dot: '#10B981' },
  vip: { bg: 'var(--ql-status-vip-bg)', fg: 'var(--ql-status-vip-fg)', dot: '#7C3AED' },
  paused: { bg: 'var(--ql-status-paused-bg)', fg: 'var(--ql-status-paused-fg)', dot: '#EA580C' },
  cancelled: { bg: 'var(--ql-status-cancelled-bg)', fg: 'var(--ql-status-cancelled-fg)', dot: '#DC2626' },
  neutral: { bg: 'var(--ql-bg-subtle)', fg: 'var(--ql-text-secondary)' },
};

export function StatusBadge({
  tone = 'neutral',
  withDot = false,
  children,
}: {
  tone?: BadgeTone;
  withDot?: boolean;
  children: React.ReactNode;
}) {
  const s = TONE_STYLES[tone];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
      style={{ backgroundColor: s.bg, color: s.fg }}
    >
      {withDot && s.dot && (
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: s.dot }} />
      )}
      {children}
    </span>
  );
}

/**
 * Keeta + talabat + DICE inspired Live Queue Pass:
 * Warm status banner, prominent tabular ETA, 4-step smooth horizontal progress stepper,
 * perforated receipt divider, and crisp tactile actions.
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
  onNewTicket,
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
  onNewTicket?: () => void;
  busy?: boolean;
}) {
  const isCalledOrServing = status === 'CALLED' || status === 'SERVING';
  const isCompleted = status === 'COMPLETED';
  const isCancelled = status === 'CANCELLED' || status === 'NO_SHOW';

  const stepIndex = isCompleted
    ? 3
    : isCalledOrServing
      ? 2
      : aheadCount <= 2
        ? 1
        : 0;

  const bannerBg = isCalledOrServing
    ? '#10B981'
    : isCancelled
      ? '#6B655E'
      : isCompleted
        ? '#171412'
        : '#FF4D2E';

  const steps = ['Sıraya Girdi', 'Yaklaşıyor', 'Çağrıldı', 'Tamamlandı'];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={MICRO_TAB_SPRING}
      className="relative overflow-hidden rounded-3xl border"
      style={{
        backgroundColor: 'var(--ql-bg-surface)',
        borderColor: 'var(--ql-border-subtle)',
        boxShadow: 'var(--ql-shadow-sm)',
      }}
    >
      {/* Warm Consumer Status Banner (talabat / Blinkit / Keeta style) */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-white"
        style={{ backgroundColor: bannerBg }}
      >
        <div className="flex items-center gap-2.5">
          <LivePulseDot
            active={status === 'WAITING' || isCalledOrServing}
            color="#FFFFFF"
          />
          <div>
            <p className="text-xs font-medium text-white/85">{businessName}</p>
            <p className="font-display text-base font-bold leading-tight">
              {isCalledOrServing
                ? counterName
                  ? `Sıra sizde — ${counterName}`
                  : 'Sıra sizde, lütfen yaklaşın'
                : isCompleted
                  ? 'Hizmet tamamlandı'
                  : isCancelled
                    ? 'Sıra iptal edildi'
                    : aheadCount === 0
                      ? 'Sıradaki sizsiniz!'
                      : `Önünüzde ${aheadCount} kişi var`}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1 font-mono-tabular text-xs font-bold backdrop-blur-xs">
          {isCalledOrServing ? (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              Şimdi
            </>
          ) : (
            <>
              <Clock className="h-3.5 w-3.5" />
              {isCompleted || isCancelled ? translateStatus(status) : formatWaitDuration(estimatedWaitSeconds)}
            </>
          )}
        </span>
      </div>

      {/* Main Ticket Readout + 4-Step Progress Bar */}
      <div className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium" style={{ color: 'var(--ql-text-muted)' }}>
              Bilet numaranız
            </p>
            <SplitFlapCode code={ticketCode} size="lg" />
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs font-medium" style={{ color: 'var(--ql-text-muted)' }}>
              Tahmini süre
            </p>
            <p className="font-display text-2xl font-extrabold">
              {isCalledOrServing
                ? 'Hemen şimdi'
                : isCompleted || isCancelled
                  ? '—'
                  : formatWaitDuration(estimatedWaitSeconds)}
            </p>
          </div>
        </div>

        {/* 4-Step Animated Progress Stepper */}
        <div className="mt-6 grid grid-cols-4 gap-2 text-[11px]">
          {steps.map((label, idx) => {
            const active = !isCancelled && idx <= stepIndex;
            const fillColor = isCalledOrServing || isCompleted ? '#10B981' : '#FF4D2E';
            return (
              <div key={label} className="space-y-1.5">
                <div
                  className="h-1.5 overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--ql-border-subtle)' }}
                >
                  <motion.div
                    initial={false}
                    animate={{ width: active ? '100%' : '0%' }}
                    transition={MICRO_TAB_SPRING}
                    className="h-full rounded-full"
                    style={{ backgroundColor: fillColor }}
                  />
                </div>
                <span
                  className="block truncate"
                  style={{
                    color: active ? 'var(--ql-text-primary)' : 'var(--ql-text-muted)',
                    fontWeight: active ? 600 : 400,
                  }}
                >
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Crisp Perforated Receipt Divider (Keeta / Boarding Pass Feel) */}
      <div className="relative flex items-center">
        <span
          aria-hidden
          className="absolute -left-3 h-6 w-6 rounded-full border"
          style={{
            backgroundColor: 'var(--ql-bg-canvas)',
            borderColor: 'var(--ql-border-subtle)',
          }}
        />
        <div aria-hidden className="ql-perf-line mx-4 w-full" />
        <span
          aria-hidden
          className="absolute -right-3 h-6 w-6 rounded-full border"
          style={{
            backgroundColor: 'var(--ql-bg-canvas)',
            borderColor: 'var(--ql-border-subtle)',
          }}
        />
      </div>

      {/* Receipt Summary & Actions */}
      <div className="space-y-4 p-6">
        {(itemSummary || (totalPrice ?? 0) > 0) && (
          <div
            className="flex items-center justify-between gap-4 rounded-2xl px-4 py-3 text-sm"
            style={{ backgroundColor: 'var(--ql-bg-subtle)' }}
          >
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
          <div className="flex flex-col gap-2.5 sm:flex-row">
            {onConfirmArrival && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                transition={MICRO_TAB_SPRING}
                disabled={busy || arrivalConfirmed}
                onClick={onConfirmArrival}
                className="ql-btn-primary inline-flex flex-1 items-center justify-center gap-2 px-5 py-3 text-sm"
              >
                {arrivalConfirmed && <Check className="h-4 w-4" strokeWidth={2.2} />}
                {arrivalConfirmed ? 'İşletmede olduğunuz onaylandı' : 'Geldiğimi onayla'}
              </motion.button>
            )}
            {onCancel && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                transition={MICRO_TAB_SPRING}
                disabled={busy}
                onClick={onCancel}
                className="ql-btn-secondary px-5 py-3 text-sm"
              >
                Sıradan ayrıl
              </motion.button>
            )}
          </div>
        )}

        {(isCompleted || isCancelled) && onNewTicket && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.985 }}
            transition={MICRO_TAB_SPRING}
            onClick={onNewTicket}
            className="ql-btn-primary w-full px-5 py-3 text-sm"
          >
            Yeni Sıra Numarası Al
          </motion.button>
        )}
      </div>
    </motion.div>
  );
}
