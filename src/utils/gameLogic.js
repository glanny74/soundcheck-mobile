/*
  Logique pure du jeu — séparée des composants pour la lisibilité et pour
  pouvoir être testée indépendamment de React. Identique à la version web :
  ce sont des fonctions JavaScript pures, donc portables telles quelles.
*/

/**
 * Mélange un tableau aléatoirement (Fisher-Yates). Retourne un NOUVEAU tableau.
 */
export function shuffle(array) {
  const arr = [...array]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/**
 * Construit une question : un titre correct + 3 leurres, le tout mélangé.
 * @param {Array} pool     - liste complète de titres disponibles
 * @param {Array} usedIds  - ids déjà utilisés (pour ne pas répéter)
 * @returns {Object|null}  - { correct, choices } ou null si pool insuffisant
 */
export function buildQuestion(pool, usedIds = []) {
  const available = pool.filter((t) => !usedIds.includes(t.id))
  if (available.length < 4) return null // 1 correct + 3 leurres minimum

  const correctIndex = Math.floor(Math.random() * available.length)
  const correct = available[correctIndex]

  // On exclut le correct ET les doublons de label (live/remix du même titre).
  const correctLabel = formatLabel(correct)
  const remaining = available.filter(
    (t, i) => i !== correctIndex && formatLabel(t) !== correctLabel
  )
  const decoys = shuffle(remaining).slice(0, 3)

  return { correct, choices: shuffle([correct, ...decoys]) }
}

/**
 * Libellé d'affichage d'un titre : "Titre — Artiste".
 */
export function formatLabel(track) {
  return `${track.title} — ${track.artist.name}`
}

/**
 * Trie les joueurs par score décroissant (sans mutation).
 */
export function rankPlayers(players) {
  return [...players].sort((a, b) => b.score - a.score)
}
