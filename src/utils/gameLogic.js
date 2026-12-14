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
  // On évite de repiocher un titre déjà utilisé comme bonne réponse.
  const available = pool.filter((t) => !usedIds.includes(t.id))
  if (available.length === 0) return null

  const correct = available[Math.floor(Math.random() * available.length)]

  // Les leurres, eux, peuvent venir de TOUT le pool (y compris des titres déjà
  // passés) : un pool de N titres donne ainsi N manches au lieu de N-3, ce qui
  // compte pour les parties longues (20 ou 30 manches). On exclut aussi les
  // doublons de label (live/remix du même titre).
  const correctLabel = formatLabel(correct)
  const remaining = pool.filter((t) => t.id !== correct.id && formatLabel(t) !== correctLabel)
  if (remaining.length < 3) return null // 1 correct + 3 leurres minimum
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
