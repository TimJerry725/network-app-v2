export type ThemeName = 'light' | 'dark';
type GradientColors = readonly [string, string, ...string[]];

export type AppTheme = {
  primary: string;
  primaryStrong: string;
  primarySoft: string;
  secondary: string;
  secondarySoft: string;
  tertiary: string;
  tertiarySoft: string;
  accent: string;
  background: string;
  backgroundAlt: string;
  surface: string;
  surfaceMuted: string;
  card: string;
  inputBackground: string;
  border: string;
  cardBorder: string;
  cardHighlight: string;
  neon: string;
  gold: string;
  obsidian: string;
  onyx: string;
  overlay: string;
  text: string;
  textMuted: string;
  textSoft: string;
  icon: string;
  tint: string;
  tabIconDefault: string;
  tabIconSelected: string;
  tabBar: string;
  tabBarBorder: string;
  success: string;
  warning: string;
  error: string;
  shadow: string;
  heroGradient: GradientColors;
  primaryGradient: GradientColors;
  rewardGradient: GradientColors;

  // Legacy accent slots (kept so every existing screen keeps working)
  iceBlue: string;
  iceBlueLight: string;
  iceBlueDark: string;
  coral: string;
  coralLight: string;
  coralDark: string;
  mint: string;
  mintLight: string;
  mintDark: string;
  lavender: string;
  lavenderLight: string;
  lavenderDark: string;
  amber: string;
  amberLight: string;
  amberDark: string;
  pillWhite: string;
  pillDark: string;

  // Pulse style: playful payment-app palette
  lime: string; // "Go" colour: start, pay, success moments (always black text on it)
  onLime: string;
  violet: string; // Brand / primary
  pink: string; // Rewards, delight
  sun: string; // Warnings, holds, pending
  sky: string; // Info, live data
  ink: string; // Always-dark surface (pass cards, dock)
  inkSoft: string;
  paper: string; // Always-light surface (car garage card, receipts)
  passGradient: GradientColors;
  limeGradient: GradientColors;
};

/**
 * Hydra Charging brand palette (Cobalt + EV Green) paired with neutral Bento surfaces.
 *  Primary   Hydra Cobalt   #273A92  → hero blocks, primary CTAs, brand highlights (11:1 w/ #FFFFFF)
 *  Secondary Hydra Green    #6FBE44  → EV charging actions, bolt accent, active status (8.7:1 w/ #0B0B0F)
 *  Neutral   Cool alabaster #F3F5F9 / crisp #FFFFFF cards (light), midnight navy #0B0E1A / #15192B (dark)
 */
const PRIMARY = '#273A92';
const PRIMARY_DEEP = '#1C2B6E';
const PRIMARY_DARK_TEXT = '#6B84FF';
const SECONDARY = '#6FBE44';
const SECONDARY_TEXT = '#3D8218';
const INDIGO = '#3D52B5';
const ORANGE = '#F4C144';
const RED = '#E53935';
const CYAN = '#4EA8DE';

export const Colors: Record<ThemeName, AppTheme> = {
  light: {
    primary: PRIMARY,
    primaryStrong: PRIMARY_DEEP,
    primarySoft: 'rgba(39, 58, 146, 0.12)',
    secondary: SECONDARY,
    secondarySoft: 'rgba(111, 190, 68, 0.14)',
    tertiary: SECONDARY,
    tertiarySoft: 'rgba(111, 190, 68, 0.14)',
    accent: SECONDARY,
    background: '#F3F5F9',
    backgroundAlt: '#E7EBF3',
    surface: '#FFFFFF',
    surfaceMuted: '#ECEFF5',
    card: '#FFFFFF',
    inputBackground: '#FFFFFF',
    border: 'rgba(19, 27, 65, 0.12)',
    cardBorder: 'rgba(19, 27, 65, 0.10)',
    cardHighlight: 'rgba(255, 255, 255, 0.92)',
    neon: SECONDARY,
    gold: ORANGE,
    obsidian: '#0B0B0F',
    onyx: '#131B42',
    overlay: 'rgba(11, 14, 26, 0.45)',
    text: '#0D132B',
    textMuted: '#5A6178',
    textSoft: '#7B8298',
    icon: '#2E354D',
    tint: PRIMARY,
    tabIconDefault: '#2E354D',
    tabIconSelected: PRIMARY,
    tabBar: 'rgba(255, 255, 255, 0.86)',
    tabBarBorder: 'rgba(19, 27, 65, 0.12)',
    success: SECONDARY_TEXT,
    warning: '#D97706',
    error: RED,
    shadow: 'rgba(19, 27, 65, 0.10)',
    heroGradient: ['#FFFFFF', '#F3F5F9', '#E7EBF3'],
    primaryGradient: ['#3249B0', PRIMARY],
    rewardGradient: [PRIMARY, '#3249B0'],

    iceBlue: PRIMARY,
    iceBlueLight: '#E8ECFB',
    iceBlueDark: PRIMARY_DEEP,
    coral: INDIGO,
    coralLight: '#EAEEFB',
    coralDark: PRIMARY_DEEP,
    mint: SECONDARY,
    mintLight: '#EAF6E2',
    mintDark: SECONDARY_TEXT,
    lavender: '#8B9AE6',
    lavenderLight: '#E8ECFB',
    lavenderDark: PRIMARY_DEEP,
    amber: ORANGE,
    amberLight: '#FFF4D6',
    amberDark: '#9A6B00',
    pillWhite: '#FFFFFF',
    pillDark: '#ECEFF5',

    lime: SECONDARY,
    onLime: '#0B0B0F',
    violet: PRIMARY,
    pink: INDIGO,
    sun: ORANGE,
    sky: CYAN,
    ink: '#131B42',
    inkSoft: '#1E2859',
    paper: '#FFFFFF',
    passGradient: ['#3249B0', PRIMARY, PRIMARY_DEEP],
    limeGradient: [SECONDARY, '#5CA934'],
  },

  dark: {
    primary: PRIMARY_DARK_TEXT,
    primaryStrong: PRIMARY,
    primarySoft: 'rgba(107, 132, 255, 0.18)',
    secondary: SECONDARY,
    secondarySoft: 'rgba(111, 190, 68, 0.18)',
    tertiary: SECONDARY,
    tertiarySoft: 'rgba(111, 190, 68, 0.18)',
    accent: SECONDARY,
    background: '#0B0E1A',
    backgroundAlt: '#060811',
    surface: '#15192B',
    surfaceMuted: '#20263F',
    card: '#15192B',
    inputBackground: '#15192B',
    border: 'rgba(255, 255, 255, 0.12)',
    cardBorder: 'rgba(255, 255, 255, 0.08)',
    cardHighlight: 'rgba(255, 255, 255, 0.16)',
    neon: SECONDARY,
    gold: '#F59E0B',
    obsidian: '#000000',
    onyx: '#15192B',
    overlay: 'rgba(0, 0, 0, 0.65)',
    text: '#FFFFFF',
    textMuted: '#A4ABC2',
    textSoft: '#737B94',
    icon: '#E5E7F0',
    tint: PRIMARY_DARK_TEXT,
    tabIconDefault: '#C4C9DB',
    tabIconSelected: PRIMARY_DARK_TEXT,
    tabBar: 'rgba(21, 25, 43, 0.86)',
    tabBarBorder: 'rgba(255, 255, 255, 0.10)',
    success: SECONDARY,
    warning: '#FBBF24',
    error: '#FF5A52',
    shadow: 'rgba(0, 0, 0, 0.5)',
    heroGradient: ['#060811', '#15192B', '#0B0E1A'],
    primaryGradient: ['#3249B0', PRIMARY],
    rewardGradient: [PRIMARY, '#3249B0'],

    iceBlue: PRIMARY_DARK_TEXT,
    iceBlueLight: '#8CA1FF',
    iceBlueDark: 'rgba(107, 132, 255, 0.22)',
    coral: '#596FE0',
    coralLight: '#7D8FFF',
    coralDark: 'rgba(89, 111, 224, 0.22)',
    mint: SECONDARY,
    mintLight: '#8AD063',
    mintDark: 'rgba(111, 190, 68, 0.22)',
    lavender: '#7D8FFF',
    lavenderLight: '#A5B2FF',
    lavenderDark: 'rgba(125, 143, 255, 0.22)',
    amber: '#F59E0B',
    amberLight: '#FBBF24',
    amberDark: 'rgba(245, 158, 11, 0.22)',
    pillWhite: '#FFFFFF',
    pillDark: '#20263F',

    lime: SECONDARY,
    onLime: '#0B0B0F',
    violet: PRIMARY_DARK_TEXT,
    pink: '#7D8FFF',
    sun: '#F59E0B',
    sky: '#64D2FF',
    ink: '#060811',
    inkSoft: '#15192B',
    paper: '#15192B',
    passGradient: ['#3249B0', PRIMARY, PRIMARY_DEEP],
    limeGradient: [SECONDARY, '#5CA934'],
  },
};

/**
 * Neo-bento tiles derived from Hydra Cobalt (#273A92) & EV Green (#6FBE44).
 * Every tile pairs high-contrast foreground text with accessible contrast ratios.
 */
export const BENTO = {
  light: {
    page: '#F3F5F9',
    white: { bg: '#FFFFFF', fg: '#0D132B', sub: '#5A6178', chip: 'rgba(39,58,146,0.07)' },
    blue: { bg: '#273A92', fg: '#FFFFFF', sub: 'rgba(255,255,255,0.78)', chip: 'rgba(255,255,255,0.16)' },
    coral: { bg: '#3D52B5', fg: '#FFFFFF', sub: 'rgba(255,255,255,0.82)', chip: 'rgba(255,255,255,0.20)' },
    mint: { bg: '#6FBE44', fg: '#0B0B0F', sub: 'rgba(11,11,15,0.70)', chip: 'rgba(11,11,15,0.12)' },
    sun: { bg: '#F4C144', fg: '#0B0B0F', sub: 'rgba(11,11,15,0.68)', chip: 'rgba(11,11,15,0.12)' },
    lilac: { bg: '#D9E1FA', fg: '#131C4A', sub: 'rgba(19,28,74,0.68)', chip: 'rgba(39,58,146,0.12)' },
    ink: { bg: '#131B42', fg: '#FFFFFF', sub: 'rgba(255,255,255,0.72)', chip: 'rgba(255,255,255,0.14)' },
  },
  dark: {
    page: '#0B0E1A',
    white: { bg: '#15192B', fg: '#FFFFFF', sub: '#A4ABC2', chip: 'rgba(255,255,255,0.10)' },
    blue: { bg: '#273A92', fg: '#FFFFFF', sub: 'rgba(255,255,255,0.78)', chip: 'rgba(255,255,255,0.16)' },
    coral: { bg: '#33469E', fg: '#FFFFFF', sub: 'rgba(255,255,255,0.82)', chip: 'rgba(255,255,255,0.20)' },
    mint: { bg: '#6FBE44', fg: '#0B0B0F', sub: 'rgba(11,11,15,0.70)', chip: 'rgba(11,11,15,0.12)' },
    sun: { bg: '#D9A93A', fg: '#0B0B0F', sub: 'rgba(11,11,15,0.68)', chip: 'rgba(11,11,15,0.12)' },
    lilac: { bg: '#2B366D', fg: '#FFFFFF', sub: 'rgba(255,255,255,0.78)', chip: 'rgba(255,255,255,0.16)' },
    ink: { bg: '#1E2547', fg: '#FFFFFF', sub: 'rgba(255,255,255,0.72)', chip: 'rgba(255,255,255,0.14)' },
  },
} as const;
export type BentoTone = 'white' | 'blue' | 'coral' | 'mint' | 'sun' | 'lilac' | 'ink';
