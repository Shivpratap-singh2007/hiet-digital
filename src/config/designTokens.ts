/**
 * Canonical Shared Design Tokens — HIET Digital Campus
 * Single source of truth for palette, contrast, radii, fonts, and motion.
 */
export const DESIGN_TOKENS = Object.freeze({
  color: {
    navyPrimary: '#0A192F',
    navyInteractive: '#172A46',
    navyHover: '#1D3B66',
    richBlack: '#090D16',
    inkSecondary: '#334155', // High sunlight contrast (WCAG AA+ >= 7:1 on white)
    inkMuted: '#475569',
    pureWhite: '#FFFFFF',
    canvas: '#F8FAFC',
    border: '#E2E8F0',
    safe: '#059669',
    pending: '#D97706',
    critical: '#DC2626',
  },
  darkColor: {
    canvas: '#090D16',
    surface: '#0F1B2E',
    border: '#1E2D45',
    inkPrimary: '#F8FAFC',
    inkSecondary: '#94A3B8',
  },
  typography: {
    sans: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
  },
  radius: {
    sm: '0.5rem',
    md: '0.75rem',
    lg: '1rem',
    xl: '1.5rem',
    full: '9999px',
  },
  motion: {
    fastMs: 150,
    normalMs: 220,
    sheetMs: 260,
  },
});
