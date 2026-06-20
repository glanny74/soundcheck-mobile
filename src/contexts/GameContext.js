/*
  GameContext — état de la session de jeu en cours.
  ---------------------------------------------------------------------------
  Pourquoi un Context ici ?
  Avec Expo Router (routing par fichiers), il n'y a pas de composant parent
  unique qui détiendrait l'état et le passerait en props à chaque écran, comme
  on le faisait sur le web avec `App.jsx`. Pour faire circuler les données du
  jeu (joueurs, nombre de manches, plus tard le mode et les scores) à travers
  les écrans Accueil → Setup → Mode → Jeu → Résultats, on centralise tout dans
  un Context dédié.

  On reste volontairement minimal : un seul Context pour TOUTE la session de
  jeu (à ne pas confondre avec l'auth, qui aura son propre AuthContext).
*/

import { createContext, useContext, useState, useCallback } from 'react'

// Options de manches autorisées (cf. règles du jeu).
export const ROUNDS_OPTIONS = [5, 10, 15]

const GameContext = createContext(null)

export function GameProvider({ children }) {
  // Liste des joueurs : objets { id, name, score }. Le score servira pendant la partie.
  const [players, setPlayers] = useState([])
  // Nombre de manches choisi pour la partie (défaut 10).
  const [rounds, setRounds] = useState(10)
  // Mode de jeu sélectionné : 'artist' | 'multi' | 'genre' | 'random' | 'otaku' | null
  const [mode, setMode] = useState(null)
  // Paramètres propres au mode (artistes choisis, genre, langue, difficulté Otaku).
  const [modeParams, setModeParams] = useState({
    artists: [],
    genre: null,
    language: 'all',
    difficulty: 'easy',
  })
  // Classement final de la dernière partie (rempli en fin de jeu, lu par Results).
  const [results, setResults] = useState([])

  /*
    Enregistre la configuration des joueurs validée sur l'écran Setup.
    `names` est un tableau de chaînes déjà nettoyées (trim) et validées.
    On transforme chaque nom en objet joueur prêt pour la partie.
  */
  const configurePlayers = useCallback((names) => {
    setPlayers(
      names.map((name, index) => ({
        id: index + 1,
        name,
        score: 0,
      }))
    )
  }, [])

  /*
    Enregistre le mode choisi et ses paramètres, validés sur l'écran Mode.
    Appelé juste avant de lancer la partie.
  */
  const configureMode = useCallback((chosenMode, params) => {
    setMode(chosenMode)
    setModeParams({
      artists: params.artists ?? [],
      genre: params.genre ?? null,
      language: params.language ?? 'all',
      difficulty: params.difficulty ?? 'easy',
    })
  }, [])

  // Enregistre le classement final d'une partie (appelé en fin de jeu).
  const recordResults = useCallback((ranked) => {
    setResults(ranked)
  }, [])

  // Remet la session à zéro (utilisé en fin de partie / retour à l'accueil).
  const resetGame = useCallback(() => {
    setPlayers([])
    setRounds(10)
    setMode(null)
    setModeParams({ artists: [], genre: null, language: 'all', difficulty: 'easy' })
    setResults([])
  }, [])

  const value = {
    players,
    rounds,
    setRounds,
    configurePlayers,
    mode,
    modeParams,
    configureMode,
    results,
    recordResults,
    resetGame,
  }

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>
}

// Hook d'accès pratique : useGame() au lieu de useContext(GameContext).
export function useGame() {
  const ctx = useContext(GameContext)
  if (!ctx) {
    throw new Error('useGame doit être utilisé à l’intérieur de <GameProvider>')
  }
  return ctx
}
