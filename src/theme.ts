/**
 * DesiFuel design tokens: "Steel thali".
 * Ground is brushed kitchen steel, action is haldi, data wears ingredient pigments.
 * Rationale and usage rules: DESIGN.md
 */
import { Easing } from 'react-native';

export const colors = {
  // Steel (neutrals, cool)
  bg: '#E8ECEE',
  surface: '#FFFFFF',
  surfaceAlt: '#F3F5F6',
  sunk: '#DAE0E3',
  line: '#D2D9DD',
  lineStrong: '#A3AFB5',

  // Kajal (text)
  ink: '#12181B',
  inkMuted: '#48545A',
  inkSubtle: '#5B676D',
  onInk: '#FFFFFF',
  onInkMuted: '#B4BFC4',

  // Haldi (the only action colour). Always carries ink text, never white.
  haldi: '#FFBF1F',
  haldiPressed: '#F0AC00',
  haldiSoft: '#FFF1CC',
  haldiText: '#7D4C00', // haldi as text or icon on a light surface

  // Ingredient pigments: data only
  protein: '#12784A', // palak
  proteinSoft: '#DDF0E6',
  carbs: '#D9650B', // tadka
  carbsSoft: '#FCE8D8',
  carbsText: '#A84A00',
  fat: '#A81E5B', // chukandar
  fatSoft: '#F8E0EB',
  water: '#2B4FD0', // neel
  waterSoft: '#E0E6FA',

  // Status
  danger: '#B82517', // mirchi
  dangerSoft: '#FBE4E1',
  success: '#12784A',
  successSoft: '#DDF0E6',
} as const;

export const fonts = {
  regular: 'AnekLatin_400Regular',
  medium: 'AnekLatin_500Medium',
  semi: 'AnekLatin_600SemiBold',
  bold: 'AnekLatin_700Bold',
  black: 'AnekLatin_800ExtraBold',
  hindi: 'AnekDevanagari_600SemiBold',
} as const;

const tnum = { fontVariant: ['tabular-nums' as const] };

export const type = {
  display: { fontFamily: fonts.black, fontSize: 40, lineHeight: 42, letterSpacing: -1, color: colors.ink },
  title: { fontFamily: fonts.black, fontSize: 30, lineHeight: 34, letterSpacing: -0.6, color: colors.ink },
  heading: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 25, letterSpacing: -0.2, color: colors.ink },
  subheading: { fontFamily: fonts.semi, fontSize: 16, lineHeight: 21, color: colors.ink },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: colors.ink },
  bodyStrong: { fontFamily: fonts.semi, fontSize: 16, lineHeight: 23, color: colors.ink },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: colors.inkMuted },
  smallStrong: { fontFamily: fonts.semi, fontSize: 14, lineHeight: 19, color: colors.ink },
  caption: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17, color: colors.inkMuted },
  hindi: { fontFamily: fonts.hindi, fontSize: 14, lineHeight: 22, color: colors.inkMuted },
  // Numbers: tabular so they do not jitter while counting
  numberHero: { fontFamily: fonts.black, fontSize: 62, lineHeight: 62, letterSpacing: -2, color: colors.ink, ...tnum },
  numberLg: { fontFamily: fonts.black, fontSize: 36, lineHeight: 38, letterSpacing: -0.8, color: colors.ink, ...tnum },
  numberMd: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 26, letterSpacing: -0.3, color: colors.ink, ...tnum },
  numberSm: { fontFamily: fonts.semi, fontSize: 15, lineHeight: 20, color: colors.ink, ...tnum },
};

/** 4px base. */
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 16: 64 } as const;

export const radius = { sm: 8, md: 12, lg: 18, xl: 28, pill: 999 } as const;

const lift = (y: number, blur: number, opacity: number, elevation: number) => ({
  shadowColor: '#1B2A31',
  shadowOffset: { width: 0, height: y },
  shadowOpacity: opacity,
  shadowRadius: blur,
  elevation,
});

/** Surfaces sit flat on steel. Shadow is only for things that genuinely float. */
export const shadows = {
  raised: lift(2, 6, 0.08, 2),
  floating: lift(8, 20, 0.16, 8),
} as const;

export const motion = {
  fast: 160,
  base: 280,
  slow: 700,
  stagger: 45,
  out: Easing.bezier(0.22, 1, 0.36, 1),
} as const;

/** At or above this width the tab bar becomes a side rail and screens go two-column. */
export const WIDE = 900;
