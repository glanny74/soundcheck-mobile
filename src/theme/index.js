/*
  Thème centralisé de l'application mobile.
  ---------------------------------------------------------------------------
  Reprend la refonte d'interface du web (src/index.css) : un seul accent (vert),
  pas de halos ni de dégradés, style magazine allégé. Chaque mode garde sa
  couleur uniquement en « petite touche » (pastille), la sélection est en vert.

  Polices (comme le web), chargées dans app/_layout.js :
   - Bricolage Grotesque : titres « display »
   - Space Grotesk       : texte courant
   - Instrument Serif    : italique d'accent éditorial (« joueurs. », « 01 »…)
  En React Native, une police personnalisée = une famille PAR graisse : on
  choisit donc la graisse via la famille (fonts.display800…), pas fontWeight.
*/

export const colors = {
  // Fonds, du plus profond au plus clair
  bg: '#0A0A0A',
  card: '#181818',
  elevated: '#232323',

  // Accent unique de l'interface
  green: '#1DB954',
  greenHover: '#1ED760',

  // Couleurs des modes / joueurs (petites touches uniquement)
  purple: '#A855F7',
  pink: '#EC4899',
  blue: '#3B82F6',
  otaku: '#DC2626',

  // Textes, par ordre d'importance décroissante (contraste ≥ 4.5:1 sur noir)
  text: '#FFFFFF',
  textSecondary: '#B7B7BD',
  textTertiary: '#9A9AA2',
  textMuted: '#6B7280',

  // Erreur, distincte de l'accent rose
  danger: '#FB7185',

  // Bordures (blanc à faible opacité, comme border-white/5…/15 du web)
  border: 'rgba(255, 255, 255, 0.10)',
  borderSoft: 'rgba(255, 255, 255, 0.05)',
  borderStrong: 'rgba(255, 255, 255, 0.15)',
  greenSoft: 'rgba(29, 185, 84, 0.10)',
  greenSofter: 'rgba(29, 185, 84, 0.15)',
}

export const fonts = {
  display600: 'BricolageGrotesque_600SemiBold',
  display700: 'BricolageGrotesque_700Bold',
  display800: 'BricolageGrotesque_800ExtraBold',
  sans400: 'SpaceGrotesk_400Regular',
  sans500: 'SpaceGrotesk_500Medium',
  sans600: 'SpaceGrotesk_600SemiBold',
  serifItalic: 'InstrumentSerif_400Regular_Italic',
}

// Échelle d'espacement basée sur un pas de 4 px.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
}

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
}

/*
  Presets typographiques (équivalents des classes du web).
   - label  : petites capitales espacées (.label)
   - serif  : italique éditorial (.serif-italic)
   - body   : texte courant
   - hero   : grand titre d'écran (font-display extrabold, interlignage serré)
*/
export const type = {
  label: {
    fontFamily: fonts.sans500,
    fontSize: 12,
    lineHeight: 17,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: colors.textTertiary,
  },
  serif: {
    fontFamily: fonts.serifItalic,
    fontWeight: '400',
    textTransform: 'none',
    letterSpacing: 0,
  },
  body: {
    fontFamily: fonts.sans400,
    fontSize: 17,
    lineHeight: 26,
    color: colors.textSecondary,
  },
  small: {
    fontFamily: fonts.sans400,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textTertiary,
  },
  hero: {
    fontFamily: fonts.display800,
    fontSize: 48,
    lineHeight: 46,
    letterSpacing: -1.4,
    color: colors.text,
  },
  heading: {
    fontFamily: fonts.display700,
    fontSize: 24,
    lineHeight: 28,
    color: colors.text,
  },
}

export const theme = { colors, fonts, spacing, radii, type }
export default theme
