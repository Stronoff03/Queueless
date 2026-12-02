export interface EtaQueueItem {
  id: string;
  status: 'WAITING' | 'CALLED' | 'SERVING' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED';
  priority: 'NORMAL' | 'VIP' | 'URGENT';
  estimatedDurationMinutes: number;
  startedAt?: string | Date | null;
}

export interface EtaConfig {
  defaultServiceSeconds: number;
  historicalDurationsSeconds: number[];
  activeCounterCount: number;
  isPaused: boolean;
}

export interface EtaResult {
  estimatedWaitSeconds: number;
  minMinutes: number;
  maxMinutes: number;
  averageServiceSeconds: number;
}

/**
 * Computes an Exponential Moving Average (EMA) of recent real service durations.
 * Falls back cleanly to defaultServiceSeconds when history is sparse.
 */
export function computeEmaServiceSeconds(
  historicalDurationsSeconds: number[],
  defaultServiceSeconds: number,
  alpha = 0.35,
): number {
  const valid = historicalDurationsSeconds.filter((s) => Number.isFinite(s) && s >= 30 && s <= 14_400);
  if (valid.length === 0) {
    return Math.max(60, Math.round(defaultServiceSeconds));
  }
  let ema = valid[0]!;
  for (let i = 1; i < valid.length; i++) {
    ema = alpha * valid[i]! + (1 - alpha) * ema;
  }
  // Blend with default when fewer than 5 samples exist
  if (valid.length < 5) {
    const weight = valid.length / 5;
    ema = weight * ema + (1 - weight) * defaultServiceSeconds;
  }
  return Math.max(60, Math.round(ema));
}

/**
 * Estimates wait time for a specific position ahead of a customer,
 * accounting for active multi-counter parallelism and current serving remaining time.
 */
export function calculateDynamicEta(
  entriesAhead: EtaQueueItem[],
  config: EtaConfig,
  now: Date = new Date(),
): EtaResult {
  const counters = Math.max(1, config.activeCounterCount);
  const avgSec = computeEmaServiceSeconds(
    config.historicalDurationsSeconds,
    config.defaultServiceSeconds,
  );

  if (entriesAhead.length === 0) {
    return {
      estimatedWaitSeconds: 0,
      minMinutes: 0,
      maxMinutes: 0,
      averageServiceSeconds: avgSec,
    };
  }

  let totalWorkSeconds = 0;

  for (const entry of entriesAhead) {
    const baseSec =
      entry.estimatedDurationMinutes > 0
        ? entry.estimatedDurationMinutes * 60
        : avgSec;

    if (entry.status === 'SERVING' && entry.startedAt) {
      const elapsedSec = Math.max(0, (now.getTime() - new Date(entry.startedAt).getTime()) / 1000);
      totalWorkSeconds += Math.max(30, baseSec - elapsedSec);
    } else if (entry.status === 'WAITING' || entry.status === 'CALLED') {
      totalWorkSeconds += baseSec;
    }
  }

  // Parallel counter throughput division
  let estimatedWaitSeconds = Math.round(totalWorkSeconds / counters);
  if (config.isPaused) {
    // Paused queue adds conservative buffer
    estimatedWaitSeconds += Math.round(avgSec * 0.5);
  }

  const baseMin = Math.max(1, Math.round(estimatedWaitSeconds / 60));
  const spread = Math.max(1, Math.round(baseMin * 0.2));

  return {
    estimatedWaitSeconds,
    minMinutes: Math.max(1, baseMin - spread),
    maxMinutes: baseMin + spread,
    averageServiceSeconds: avgSec,
  };
}

/**
 * Haversine distance in meters between two WGS84 coordinates (for geofence check-in).
 */
export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Formats a sequential daily ticket code, e.g. prefix "A", seq 14 -> "A-014"
 */
export function formatTicketCode(sequence: number, prefix = 'A'): string {
  return `${prefix}-${String(Math.max(1, sequence)).padStart(3, '0')}`;
}
