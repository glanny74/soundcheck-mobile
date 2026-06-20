/*
  Thème centralisé de l'application mobile.
  ---------------------------------------------------------------------------
  But : un seul endroit qui décrit l'identité visuelle (couleurs, espacements,
  rayons, échelle typographique). Tous les écrans piochent ici plutôt que de
  coder des valeurs « en dur » — on garde ainsi une cohérence totale et on
  peut faire évoluer le design global en touchant un seul fichier.

  La palette reprend la charte editorial de SoundCheck (cf. CLAUDE.md du web)
  mais sera affinée pour le mobile au fil du projet.
*/

// Palette de couleurs. Chaque écran a une couleur dominante différente
// (vert = accueil, bleu = setup, violet = modes, etc.).
export const colors = {
  // Fonds, du plus profond au plus clair
  bg: '#0A0A0A',
  card: '#181818',
  elevated: '#232323',

  // Accents (un par univers d'écran)
  green: '#1DB954', // accueil / validation
  purple: '#A855F7', // sélection des modes
  pink: '#EC4899', // résultats
  blue: '#3B82F6', // configuration joueurs
  otaku: '#DC2626', // mode Otaku

  // Textes, par ordre d'importance décroissante
  text: '#FFFFFF',
  textSecondary: '#B3B3B3',
  textTertiary: '#6B6B6B',

  // Bordures discrètes
  border: 'rgba(255, 255, 255, 0.08)',
}

// Échelle d'espacement basée sur un pas de 4 px.
// On l'utilise pour les marges, paddings et gaps afin d'avoir un rythme régulier.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
}

// Rayons d'arrondi (8–24 px selon la charte).
export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999, // pour les éléments parfaitement ronds (pastilles, boutons pleins)
}

// Échelle typographique. Pour l'instant on s'appuie sur les polices système ;
// on branchera Bricolage Grotesque / Space Grotesk via @expo-google-fonts plus tard,
// en gardant exactement ces tailles/poids.
export const typography = {
  // Très gros titres « display » (style magazine)
  display: { fontSize: 56, fontWeight: '800', letterSpacing: -2, lineHeight: 56 },
  title: { fontSize: 34, fontWeight: '800', letterSpacing: -1 },
  heading: { fontSize: 22, fontWeight: '700', letterSpacing: -0.5 },
  body: { fontSize: 16, fontWeight: '400' },
  label: { fontSize: 14, fontWeight: '600' },
  // Petit label en capitales espacées (les « kickers » editorial)
  kicker: { fontSize: 12, fontWeight: '600', letterSpacing: 4 },
}

// Export groupé pratique : import { theme } from '...'
export const theme = { colors, spacing, radii, typography }
export default theme
