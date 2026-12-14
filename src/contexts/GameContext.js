/*
  GameContext — état de la partie LOCALE en cours.
  ---------------------------------------------------------------------------
  Avec Expo Router (routing par fichiers), il n'y a pas de composant parent qui
  détiendrait l'état comme App.jsx sur le web. On centralise donc ici ce qui
  circule entre Accueil → Joueurs → Mode → Jeu → Résultats :
   - players : [{ id, name, score }]
   - config  : { mode, totalRounds, artists, genre, language, difficulty }
               (le nombre de manches se choisit avec le mode, comme le web)
   - results : joueurs avec leur score final (lu par l'écran Résultats)

  « Rejouer » (comme le web) : mêmes joueurs, scores remis à zéro, retour au
  choix du mode avec la config précédente pré-sélectionnée (config conservée).
*/

import { createContext, useContext, useState, useCallback } from 'react'

const GameContext = createContext(null)

export function GameProvider({ children }) {
  const [players, setPlayers] = useState([])
  const [config, setConfig] = useState(null)
  const [results, setResults] = useState([])

  // Joueurs validés sur l'écran « Les joueurs » (noms déjà nettoyés).
  const configurePlayers = useCallback((names) => {
    setPlayers(names.map((name, index) => ({ id: index + 1, name, score: 0 })))
  }, [])

  // Config de partie validée sur l'écran du choix du mode.
  const startWithConfig = useCallback((newConfig) => {
    setConfig(newConfig)
  }, [])

  // Scores finaux d'une partie (appelé en fin de jeu).
  const recordResults = useCallback((finalPlayers) => {
    setResults(finalPlayers)
  }, [])

  // « Rejouer » : mêmes joueurs, scores à zéro, config gardée pour pré-remplir.
  const prepareReplay = useCallback(() => {
    setPlayers((prev) => prev.map((p) => ({ ...p, score: 0 })))
    setResults([])
  }, [])

  // « Nouvelle partie » : on repart de zéro.
  const resetGame = useCallback(() => {
    setPlayers([])
    setConfig(null)
    setResults([])
  }, [])

  const value = {
    players,
    configurePlayers,
    config,
    startWithConfig,
    results,
    recordResults,
    prepareReplay,
    resetGame,
  }

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>
}

export function useGame() {
  const ctx = useContext(GameContext)
  if (!ctx) throw new Error('useGame doit être utilisé à l’intérieur de <GameProvider>')
  return ctx
}
