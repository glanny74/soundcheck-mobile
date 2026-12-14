/*
  Règles du jeu et liste des modes — source unique (portée du web).
  ----------------------------------------------------------------------------
  L'accueil, les règles (HowToPlay), le choix du mode et l'historique lisent
  tous ces valeurs : changer une règle ici met à jour tous les textes.

  Couleurs : l'app n'a qu'un accent (vert). Chaque mode garde sa propre
  couleur uniquement en « petite touche » (pastille, numéro).
*/

import { colors } from '../theme'

export const SAMPLE_DURATION_S = 8
export const QUESTION_TIME_S = 15
export const POINTS_PER_CORRECT = 10
export const ROUNDS_OPTIONS = [10, 20, 30]
export const MAX_PLAYERS = 5

export const GAME_MODES = [
  {
    id: 'artist',
    number: '01',
    label: 'Artiste solo',
    description: "Tous les titres viennent d'un seul artiste.",
    color: colors.purple,
  },
  {
    id: 'multi',
    number: '02',
    label: 'Multi-artistes',
    description: 'Plusieurs artistes, leurs catalogues mélangés.',
    color: colors.blue,
  },
  {
    id: 'genre',
    number: '03',
    label: 'Par genre',
    description: 'Un style musical, une langue.',
    color: colors.pink,
  },
  {
    id: 'random',
    number: '04',
    label: 'Aléatoire',
    description: 'Surprise totale parmi des titres populaires.',
    color: colors.green,
  },
  {
    id: 'otaku',
    number: '05',
    label: 'Otaku',
    description: "Des openings d'anime : retrouve la série.",
    color: colors.otaku,
    // Masqué pour les joueurs, comme sur le web : l'audio AnimeThemes (OGG)
    // ne se lit pas sur téléphone. getMode le garde pour l'historique.
    hidden: true,
  },
]

// Modes proposés aux joueurs (choix du mode, règles, textes qui les comptent).
export const PLAYABLE_MODES = GAME_MODES.filter((m) => !m.hidden)

export const getMode = (id) => GAME_MODES.find((m) => m.id === id)

const NUMBER_WORDS = ['Zéro', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix']

/** « Quatre », « Cinq »… — pour les textes qui comptent les modes. */
export const modesCountLabel = () =>
  NUMBER_WORDS[PLAYABLE_MODES.length] ?? String(PLAYABLE_MODES.length)

/** « 10 · 20 · 30 » */
export const roundsLabel = () => ROUNDS_OPTIONS.join(' · ')

/*
  Couleurs des joueurs (attribution, tableau des scores) : elles servent à les
  distinguer, pas à décorer, donc elles restent multiples.
*/
export const PLAYER_COLORS = [colors.green, colors.purple, colors.pink, colors.blue, colors.otaku]
