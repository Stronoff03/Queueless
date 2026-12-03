export const primitives = {
  coral: {
    50: '#FFF0EC',
    100: '#FFE0D8',
    400: '#FF6B4F',
    500: '#FF4D2E',
    600: '#E53D1F',
    700: '#C42E14',
  },
  stone: {
    0: '#FFFFFF',
    50: '#FAF8F5',
    100: '#F3F0EB',
    200: '#E8E3DC',
    300: '#D6CFC6',
    400: '#A8A096',
    500: '#8C857D',
    600: '#6B655E',
    700: '#57534E',
    800: '#2A2522',
    850: '#201C1A',
    900: '#171412',
    950: '#120F0E',
  },
  pastel: {
    bakery: '#FFF3E6',
    barber: '#F2ECFF',
    clinic: '#E8F8F2',
    cafe: '#FFEBE8',
    restaurant: '#FFF1E6',
    repair: '#EEF4FF',
    vet: '#F1F8E9',
    dentist: '#E8F4FA',
    pharmacy: '#FEF2F2',
    other: '#F3F0EB',
  },
  status: {
    waitingFg: '#B45309',
    waitingBg: '#FFFBEB',
    calledFg: '#C42E14',
    calledBg: '#FFF0EC',
    servingFg: '#0369A1',
    servingBg: '#E0F2FE',
    completedFg: '#047857',
    completedBg: '#ECFDF5',
    vipFg: '#6D28D9',
    vipBg: '#F3E8FF',
    pausedFg: '#C2410C',
    pausedBg: '#FFF7ED',
    cancelledFg: '#B91C1C',
    cancelledBg: '#FEF2F2',
    live: '#10B981',
    liveBg: '#ECFDF5',
  },
} as const;

export const semanticColors = {
  light: {
    bgCanvas: primitives.stone[50],
    bgSurface: primitives.stone[0],
    bgSubtle: primitives.stone[100],
    borderSubtle: primitives.stone[200],
    borderStrong: primitives.stone[300],
    textPrimary: primitives.stone[900],
    textSecondary: primitives.stone[700],
    textMuted: primitives.stone[500],
    accentPrimary: primitives.coral[500],
    accentHover: primitives.coral[600],
    accentSoft: primitives.coral[50],
    onAccent: primitives.stone[0],
    inkAction: primitives.stone[900],
    inkActionHover: '#2B2623',
    live: primitives.status.live,
    liveSoft: primitives.status.liveBg,
  },
  dark: {
    bgCanvas: primitives.stone[950],
    bgSurface: primitives.stone[850],
    bgSubtle: primitives.stone[800],
    borderSubtle: '#302A27',
    borderStrong: '#443C38',
    textPrimary: '#FAF8F5',
    textSecondary: '#C8C1B8',
    textMuted: '#9A9288',
    accentPrimary: primitives.coral[500],
    accentHover: primitives.coral[400],
    accentSoft: '#2E1915',
    onAccent: '#FFFFFF',
    inkAction: '#FAF8F5',
    inkActionHover: '#E8E3DC',
    live: '#34D399',
    liveSoft: '#0E2920',
  },
} as const;

export const typography = {
  fontDisplay: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
  fontBody: '"Inter", system-ui, -apple-system, sans-serif',
  fontMono: '"JetBrains Mono", ui-monospace, monospace',
} as const;

export const radii = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  full: 9999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
} as const;

export const motionTokens = {
  /** Tight, zero-overshoot spring for sliding category underlines & floating nav pills (~170ms) */
  microTab: {
    type: 'spring' as const,
    stiffness: 520,
    damping: 38,
    mass: 0.7,
  },
  /** Subtle tactile button hover/press curve */
  microEase: [0.22, 1, 0.36, 1] as const,
  tapScale: 0.985,
  hoverDurationMs: 140,
  stepDurationMs: 220,
} as const;
