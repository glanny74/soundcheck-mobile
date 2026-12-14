/*
  Pool de titres d'une partie — chargement + préchargement (porté du web).
  ----------------------------------------------------------------------------
  Deezer met parfois plusieurs secondes à répondre. Pour que la partie se
  lance vite, l'écran du choix du mode appelle prefetchTrackPool() dès que les
  réglages sont complets : le pool se charge pendant que les joueurs finissent
  de choisir. L'écran de jeu appelle ensuite takeTrackPool(), qui réutilise ce
  chargement (déjà fini ou en cours) au lieu de tout recommencer.

  Un pool préchargé n'est utilisé qu'une fois et expire au bout de 5 minutes :
  les URL d'extraits Deezer sont temporaires.

  Pas de mode Otaku ici : il est masqué sur mobile comme sur le web.
*/

import {
  getArtistTopTracks,
  getMultiArtistsTracks,
  getRandomTracks,
  getTracksByGenre,
} from './deezerApi'

const MAX_AGE_MS = 5 * 60 * 1000

// clé de config → { promise, at }
const prefetched = new Map()

function poolKey(config) {
  return JSON.stringify([
    config.mode,
    (config.artists || []).map((a) => a.id),
    config.genre,
    config.language,
  ])
}

async function fetchTrackPool(config) {
  let tracks = []
  if (config.mode === 'artist') {
    tracks = await getArtistTopTracks(config.artists[0].id)
  } else if (config.mode === 'multi') {
    tracks = await getMultiArtistsTracks(config.artists.map((a) => a.id))
  } else if (config.mode === 'genre') {
    tracks = await getTracksByGenre(config.genre, config.language)
  } else if (config.mode === 'random') {
    tracks = await getRandomTracks()
  }
  // Un même titre peut revenir plusieurs fois (multi-artistes, genres).
  return Array.from(new Map(tracks.map((t) => [t.id, t])).values())
}

/** Lance le chargement en arrière-plan (sans effet si déjà en cours). */
export function prefetchTrackPool(config) {
  const key = poolKey(config)
  const hit = prefetched.get(key)
  if (hit && Date.now() - hit.at < MAX_AGE_MS) return
  // Une erreur de préchargement est ignorée : takeTrackPool réessaiera.
  const promise = fetchTrackPool(config).catch(() => null)
  prefetched.set(key, { promise, at: Date.now() })
}

/** Renvoie le pool de la partie, préchargé si possible. */
export async function takeTrackPool(config) {
  const key = poolKey(config)
  const hit = prefetched.get(key)
  prefetched.delete(key)
  if (hit && Date.now() - hit.at < MAX_AGE_MS) {
    const tracks = await hit.promise
    if (tracks) return tracks
  }
  return fetchTrackPool(config)
}
