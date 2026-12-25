/** MOAFANS FANS visual system: warm editorial neutrals with one clay accent. */
export const colors = {
  paper: '#F8F5F1',
  surface: '#FFFFFF',
  surfaceAlt: '#F1ECE7',
  ink: '#2B231F',
  muted: '#81766F',
  line: '#E8E0D9',
  brand: '#49352D',
  brandSoft: '#F1E8E2',
  accent: '#C96F59',
  accentSoft: '#F6E5DF',
  danger: '#B64945',
  success: '#55745C',

};

/** Shared hierarchy; font family stays on each platform's native sans-serif. */
export const typeScale = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: '800' as const, letterSpacing: -1.2 },
  pageTitle: { fontSize: 30, lineHeight: 36, fontWeight: '800' as const, letterSpacing: -0.8 },
  sectionTitle: { fontSize: 17, lineHeight: 23, fontWeight: '800' as const },
  body: { fontSize: 14, lineHeight: 21 },
  label: { fontSize: 12, lineHeight: 17, fontWeight: '700' as const },
  caption: { fontSize: 11, lineHeight: 16 },
};
