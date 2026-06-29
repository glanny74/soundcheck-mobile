/*
  OnlineContext — état du multijoueur EN LIGNE partagé entre les écrans.
  ---------------------------------------------------------------------------
  Pourquoi un Context (3e entorse à la règle « pas de Context », après Auth et
  Game) ?
  Le flux en ligne traverse plusieurs écrans Expo Router :
    /online  →  /online/lobby  →  /online/config (hôte)  →  /online/game
  et tous ont besoin de la MÊME ligne `rooms` courante (le salon rejoint/créé),
  plus, pour l'hôte, de la config choisie pour lancer la partie. Comme avec
  Expo Router il n'y a pas de composant parent qui passerait ces objets en
  props, on les centralise ici plutôt que de les sérialiser dans les params
  d'URL (les objets `room` ne sont pas de simples chaînes).

  Le Context expose :
   - room / setRoom         : le salon courant (null hors ligne)
   - hostConfig / setHostConfig : config choisie par l'hôte (mode + manches),
                              passée à l'écran de jeu pour construire la partie
   - resetOnline            : nettoyage en sortie de salon
*/

import { createContext, useContext, useState, useCallback } from 'react'

const OnlineContext = createContext(null)

export function OnlineProvider({ children }) {
  // Salon courant : la ligne `rooms` (avec code, statut, etc.) ou null.
  const [room, setRoom] = useState(null)
  // Config de l'hôte pour lancer une partie : { mode, artists, genre, language, totalRounds }.
  const [hostConfig, setHostConfig] = useState(null)

  // Remet l'état en ligne à zéro (quand on quitte définitivement un salon).
  const resetOnline = useCallback(() => {
    setRoom(null)
    setHostConfig(null)
  }, [])

  const value = { room, setRoom, hostConfig, setHostConfig, resetOnline }

  return <OnlineContext.Provider value={value}>{children}</OnlineContext.Provider>
}

// Hook d'accès pratique : useOnline() au lieu de useContext(OnlineContext).
export function useOnline() {
  const ctx = useContext(OnlineContext)
  if (!ctx) {
    throw new Error('useOnline doit être utilisé à l’intérieur de <OnlineProvider>')
  }
  return ctx
}
