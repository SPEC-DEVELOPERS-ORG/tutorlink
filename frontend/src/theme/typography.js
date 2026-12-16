import { tokens } from './tokens';

export const typography = {
  h1: { fontSize: 24, fontWeight: '700', color: tokens.colors.textPrimary },
  h2: { fontSize: 20, fontWeight: '700', color: tokens.colors.textPrimary },
  h3: { fontSize: 17, fontWeight: '700', color: tokens.colors.textPrimary },
  body: { fontSize: 15, color: tokens.colors.textSecondary, lineHeight: 22 },
  caption: { fontSize: 12, color: tokens.colors.textMuted },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
};
