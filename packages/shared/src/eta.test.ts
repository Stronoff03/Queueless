import { describe, expect, it } from 'vitest';
import {
  calculateDynamicEta,
  computeEmaServiceSeconds,
  formatTicketCode,
  haversineDistanceMeters,
} from './eta.js';

describe('Dynamic ETA & Wayfinding Utilities', () => {
  it('returns zero wait when no entries are ahead', () => {
    const res = calculateDynamicEta([], {
      defaultServiceSeconds: 300,
      historicalDurationsSeconds: [],
      activeCounterCount: 1,
      isPaused: false,
    });
    expect(res.estimatedWaitSeconds).toBe(0);
    expect(res.minMinutes).toBe(0);
  });

  it('divides wait workload across multiple active counters', () => {
    const entries = [
      { id: '1', status: 'WAITING' as const, priority: 'NORMAL' as const, estimatedDurationMinutes: 10 },
      { id: '2', status: 'WAITING' as const, priority: 'NORMAL' as const, estimatedDurationMinutes: 10 },
    ];
    const single = calculateDynamicEta(entries, {
      defaultServiceSeconds: 600,
      historicalDurationsSeconds: [],
      activeCounterCount: 1,
      isPaused: false,
    });
    const dual = calculateDynamicEta(entries, {
      defaultServiceSeconds: 600,
      historicalDurationsSeconds: [],
      activeCounterCount: 2,
      isPaused: false,
    });
    expect(single.estimatedWaitSeconds).toBe(1200);
    expect(dual.estimatedWaitSeconds).toBe(600);
  });

  it('weights recent service durations higher via EMA', () => {
    const ema = computeEmaServiceSeconds([180, 180, 180, 180, 480], 300);
    expect(ema).toBeGreaterThan(220);
    expect(ema).toBeLessThan(350);
  });

  it('calculates Haversine geofence distance accurately', () => {
    // Same point -> 0m
    expect(haversineDistanceMeters(38.4558, 27.1028, 38.4558, 27.1028)).toBe(0);
    // ~111m north (0.001 deg lat)
    const dist = haversineDistanceMeters(38.4558, 27.1028, 38.4568, 27.1028);
    expect(dist).toBeGreaterThan(100);
    expect(dist).toBeLessThan(125);
  });

  it('formats sequential ticket codes with zero padding', () => {
    expect(formatTicketCode(1)).toBe('A-001');
    expect(formatTicketCode(14)).toBe('A-014');
    expect(formatTicketCode(105, 'V')).toBe('V-105');
  });
});
