/**
 * DishFilm visual language — "Liquid Glass Studio".
 *
 * A warm, near-black cinema surface keeps food photography glowing. Frosted
 * glass layers sit on top with a hairline light edge, the way Apple's system
 * materials read: translucent, quiet, and clearly above the content.
 *
 * Every screen imports these tokens, so changing a value here restyles the
 * whole app consistently.
 */

export const colors = {
  // Surfaces — warm cinema black, so food photography and ember light stay warm
  bg: '#070606',
  bgElevated: '#0E0C0A',
  panel: '#0B0A09',
  panelHigh: '#13100D',
  card: '#14100D',
  cardHigh: '#1D1814',
  soft: '#251F19',
  paper: '#070606', // legacy alias

  // Flat hairlines for the Wink-style primary screens
  hairline: 'rgba(255,255,255,0.07)',
  hairlineStrong: 'rgba(255,255,255,0.14)',

  // Frosted glass surfaces — warm translucent tints, never blue-grey
  glass: 'rgba(38,32,26,0.38)',
  glassStrong: 'rgba(58,48,40,0.52)',
  glassDeep: 'rgba(16,13,11,0.66)',
  glassLine: 'rgba(255,240,226,0.22)',
  glassLineSoft: 'rgba(255,255,255,0.07)',
  glassHighlight: 'rgba(255,255,255,0.09)',

  // Text
  ink: '#FBF7F1',
  inkDim: '#E3DACD',
  muted: '#A89C8E',
  faint: '#8F857A',

  // Lines
  line: '#2A231D',
  lineStrong: '#3D342B',

  // Brand
  accent: '#FF7A45',
  accentDark: '#D9522A',
  accentSoft: 'rgba(255,122,69,0.16)',
  gold: '#F5C77E',
  goldSoft: 'rgba(245,199,126,0.14)',
  sage: '#B4C096',
  sageSoft: 'rgba(180,192,150,0.13)',

  // States
  good: '#63D9A0',
  warn: '#F5C15E',
  bad: '#FF7A6B',

  // Misc
  white: '#FFFFFF',
  overlay: 'rgba(4,3,3,0.78)',
  scrim: 'rgba(4,3,3,0.45)',
};

/** Linear gradients used on CTAs, hero scrims and artwork covers. */
export const gradients = {
  ember: ['#FFA574', '#F0662F'] as const,
  emberDeep: ['#FF8A55', '#C2431D'] as const,
  emberGlow: ['rgba(255,122,69,0.55)', 'rgba(255,122,69,0)'] as const,
  dusk: ['#2B221B', '#070606'] as const,
  surface: ['#241E18', '#100D0B'] as const,
  mint: ['#7BE7B4', '#2E9E75'] as const,
  night: ['#14110E', '#070606'] as const,
  gold: ['#F7D79B', '#C99448'] as const,
  sheen: ['rgba(255,238,218,0.22)', 'rgba(255,255,255,0.04)', 'rgba(255,168,120,0.07)'] as const,
  glassEdge: ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0.05)'] as const,
};

export const radius = { xs: 8, sm: 12, md: 18, lg: 24, xl: 30, xxl: 36, media: 17, card: 12, pill: 999 };

/**
 * Phone-first screens stay readable on iPad by capping the content column and
 * centring it, like a magazine edition rather than a stretched phone.
 */
export const layout = { maxContentWidth: 880, phoneWidth: 560 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };

/** Type scale (size / lineHeight / weight / optional tracking). */
export const type = {
  display: { fontSize: 36, lineHeight: 41, fontWeight: '800' as const, letterSpacing: -1.1 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '800' as const, letterSpacing: -0.7 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const, letterSpacing: -0.25 },
  subheading: { fontSize: 17, lineHeight: 23, fontWeight: '700' as const, letterSpacing: -0.1 },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const },
  small: { fontSize: 13, lineHeight: 19, fontWeight: '400' as const },
  smallStrong: { fontSize: 13, lineHeight: 19, fontWeight: '600' as const },
  tiny: { fontSize: 11, lineHeight: 15, fontWeight: '600' as const },
  kicker: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700' as const,
    letterSpacing: 1.8,
    textTransform: 'uppercase' as const,
  },
  numeric: { fontSize: 26, lineHeight: 30, fontWeight: '700' as const, letterSpacing: -0.6 },
};

/**
 * Apple-style material presets. `system*MaterialDark` maps to the real iOS
 * system materials, which is what gives the app its native frosted feel.
 */
export const glass = {
  ultraThin: { intensity: 42, tint: 'systemUltraThinMaterialDark' as const },
  thin: { intensity: 56, tint: 'systemThinMaterialDark' as const },
  regular: { intensity: 66, tint: 'systemMaterialDark' as const },
  thick: { intensity: 78, tint: 'systemThickMaterialDark' as const },
  chrome: { intensity: 72, tint: 'systemChromeMaterialDark' as const },
};

export const shadow = {
  card: {
    shadowColor: '#000000',
    shadowOpacity: 0.42,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
  floating: {
    shadowColor: '#000000',
    shadowOpacity: 0.55,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 18 },
    elevation: 14,
  },
  glow: {
    shadowColor: '#FF7A45',
    shadowOpacity: 0.45,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
};

export const motion = {
  fast: 160,
  base: 240,
  slow: 420,
};
