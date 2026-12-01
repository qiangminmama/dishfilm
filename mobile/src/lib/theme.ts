/**
 * DishFilm visual language: a dark, media-first studio inspired by premium
 * consumer video apps. Warm near-black surfaces keep food photography glowing,
 * and the ember accent carries the brand from the original prototype.
 */
export const colors = {
  // Surfaces
  bg: '#0B0A09',
  bgElevated: '#12100E',
  card: '#17130F',
  cardHigh: '#211B16',
  paper: '#0B0A09', // legacy alias
  soft: '#26201A',

  // Frosted glass surfaces
  glass: 'rgba(32,26,21,0.58)',
  glassStrong: 'rgba(42,35,28,0.66)',
  glassLine: 'rgba(255,255,255,0.10)',
  glassHighlight: 'rgba(255,255,255,0.06)',

  // Text
  ink: '#F8F3EC',
  inkDim: '#DDD4C8',
  muted: '#A2978A',
  faint: '#6D6358',

  // Lines
  line: '#2A241E',
  lineStrong: '#3A322A',

  // Brand
  accent: '#FF7A45',
  accentDark: '#E4572E',
  accentSoft: 'rgba(255,122,69,0.14)',
  gold: '#F3C27A',
  sage: '#A9B78B',

  // States
  good: '#5BD39A',
  warn: '#F3BE5E',
  bad: '#FF6F61',

  // Misc
  white: '#FFFFFF',
  overlay: 'rgba(7,6,5,0.72)',
  scrim: 'rgba(7,6,5,0.4)',
};

/** Linear gradients used on CTAs, hero scrims and artwork covers. */
export const gradients = {
  ember: ['#FFA06B', '#E4572E'] as const,
  emberDeep: ['#FF7A45', '#B93A1D'] as const,
  dusk: ['#2B221B', '#0B0A09'] as const,
  surface: ['#241E18', '#14110E'] as const,
  mint: ['#6FE0AC', '#2E9E75'] as const,
  night: ['#14110E', '#0B0A09'] as const,
};

export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };

/**
 * Phone-first screens stay readable on iPad by capping the content column and
 * centring it, like a magazine edition rather than a stretched phone.
 */
export const layout = { maxContentWidth: 760 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };

/** Type scale (size / lineHeight / weight / optional tracking). */
export const type = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: '800' as const, letterSpacing: -0.8 },
  title: { fontSize: 27, lineHeight: 33, fontWeight: '800' as const, letterSpacing: -0.5 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const, letterSpacing: -0.2 },
  subheading: { fontSize: 17, lineHeight: 23, fontWeight: '700' as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const },
  small: { fontSize: 13, lineHeight: 19, fontWeight: '400' as const },
  smallStrong: { fontSize: 13, lineHeight: 19, fontWeight: '600' as const },
  tiny: { fontSize: 11, lineHeight: 15, fontWeight: '600' as const },
  kicker: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700' as const,
    letterSpacing: 1.6,
    textTransform: 'uppercase' as const,
  },
};

export const shadow = {
  card: {
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  floating: {
    shadowColor: '#000000',
    shadowOpacity: 0.5,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
};
