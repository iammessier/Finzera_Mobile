/** Gen-Z money app tokens — dark canvas, mint/coral, HIG-sized type */
export const colors = {
  bg: '#070A0F',
  bgElevated: '#10151C',
  surface: '#161C25',
  surface2: '#1C2430',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.14)',
  text: '#F4F7FA',
  textSecondary: '#9AA6B2',
  textMuted: '#6B7785',
  mint: '#3DFFB0',
  mintDim: 'rgba(61,255,176,0.14)',
  coral: '#FF6B6B',
  coralDim: 'rgba(255,107,107,0.14)',
  amber: '#FFC857',
  white: '#FFFFFF',
  danger: '#FF5C5C',
  overlay: 'rgba(7,10,15,0.72)',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, full: 999 } as const;
export const hit = 48;

export const type = {
  hero: { fontSize: 34, fontWeight: '700' as const, letterSpacing: -0.8, lineHeight: 40 },
  title: { fontSize: 28, fontWeight: '700' as const, letterSpacing: -0.5, lineHeight: 34 },
  title2: { fontSize: 22, fontWeight: '600' as const, letterSpacing: -0.3, lineHeight: 28 },
  body: { fontSize: 17, fontWeight: '400' as const, lineHeight: 24 },
  bodyEm: { fontSize: 17, fontWeight: '600' as const, lineHeight: 24 },
  callout: { fontSize: 16, fontWeight: '500' as const, lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: '500' as const, lineHeight: 18 },
  micro: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 0.8, lineHeight: 14 },
};
