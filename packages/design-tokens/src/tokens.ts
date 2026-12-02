export const primitives = {
  teal: {
    50: '#F0FDFA',
    100: '#CCFBF1',
    500: '#14B8A6',
    600: '#0D9488',
    700: '#0F766E',
    800: '#115E59',
  },
  neutral: {
    0: '#FFFFFF',
    50: '#F7F8FA',
    100: '#F2F4F7',
    200: '#E4E7EC',
    300: '#D0D5DD',
    400: '#98A2B3',
    500: '#667085',
    600: '#475467',
    700: '#344054',
    800: '#1D2939',
    850: '#161B22',
    900: '#101828',
    950: '#0E1116',
  },
  status: {
    waitingFg: '#B45309',
    waitingBg: '#FEF3C7',
    calledFg: '#0F766E',
    calledBg: '#CCFBF1',
    servingFg: '#0369A1',
    servingBg: '#E0F2FE',
    completedFg: '#047857',
    completedBg: '#D1FAE5',
    vipFg: '#4338CA',
    vipBg: '#E0E7FF',
    pausedFg: '#C2410C',
    pausedBg: '#FFEDD5',
    cancelledFg: '#B91C1C',
    cancelledBg: '#FEE2E2',
  },
} as const;

export const semanticColors = {
  light: {
    bgCanvas: primitives.neutral[50],
    bgSurface: primitives.neutral[0],
    bgSubtle: primitives.neutral[100],
    borderSubtle: primitives.neutral[200],
    borderStrong: primitives.neutral[300],
    textPrimary: primitives.neutral[900],
    textSecondary: primitives.neutral[600],
    textMuted: primitives.neutral[500],
    accentPrimary: primitives.teal[700],
    accentHover: primitives.teal[800],
    accentSoft: primitives.teal[50],
    onAccent: primitives.neutral[0],
  },
  dark: {
    bgCanvas: primitives.neutral[950],
    bgSurface: primitives.neutral[850],
    bgSubtle: '#1D232D',
    borderSubtle: '#262C36',
    borderStrong: '#343D4B',
    textPrimary: '#F3F4F6',
    textSecondary: '#B5BDC9',
    textMuted: '#8B95A5',
    accentPrimary: primitives.teal[500],
    accentHover: primitives.teal[600],
    accentSoft: '#0D2927',
    onAccent: '#071716',
  },
} as const;

export const typography = {
  fontDisplay: '"Hanken Grotesk", system-ui, -apple-system, sans-serif',
  fontBody: '"IBM Plex Sans", system-ui, -apple-system, sans-serif',
  fontMono: '"JetBrains Mono", ui-monospace, monospace',
} as const;

export const radii = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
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
