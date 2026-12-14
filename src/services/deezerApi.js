/*
  Service d'accès à l'API Deezer — version mobile (React Native / Expo).
  ---------------------------------------------------------------------------
  Différence MAJEURE avec le web : une application native n'a PAS de restriction
  CORS. On peut donc appeler directement `https://api.deezer.com/...` sans le
  proxy Vite (dev) ni la fonction serverless Vercel (prod) qu'on devait utiliser
  côté navigateur. C'est plus simple et plus rapide.

  Toutes les fonctions renvoient des tableaux de « tracks » filtrés pour ne
  garder que les titres ayant un champ `preview` (URL MP3 de 30 s, exploitable
  par expo-audio).
*/

import AsyncStorage from '@react-native-async-storage/async-storage'

const API_BASE = 'https://api.deezer.com'

// Appel HTTP + parse JSON + gestion d'erreur.
async function fetchJson(endpoint) {
  const response = await fetch(`${API_BASE}${endpoint}`)
  if (!response.ok) {
    throw new Error(`Erreur Deezer (${response.status}) sur ${endpoint}`)
  }
  return response.json()
}

// Ne garde que les titres jouables (preview disponible).
function filterPlayable(tracks) {
  return (tracks || []).filter((t) => t && t.preview && t.title && t.artist)
}

/**
 * Recherche un artiste par nom. Renvoie une liste d'artistes (id, name, picture…).
 */
export async function searchArtist(query) {
  if (!query || !query.trim()) return []
  const data = await fetchJson(`/search/artist?q=${encodeURIComponent(query)}&limit=8`)
  return data.data || []
}

/**
 * Top titres d'un artiste (par son id Deezer). 50 par défaut pour un pool large.
 */
export async function getArtistTopTracks(artistId, limit = 50) {
  const data = await fetchJson(`/artist/${artistId}/top?limit=${limit}`)
  return filterPlayable(data.data)
}

/**
 * Top titres de plusieurs artistes, fusionnés. Pour le mode « Multi-artistes ».
 */
export async function getMultiArtistsTracks(artistIds, limitPerArtist = 20) {
  const results = await Promise.all(
    artistIds.map((id) => getArtistTopTracks(id, limitPerArtist))
  )
  return results.flat()
}

/*
  GENRES — via « seed artists ».
  Le filtre genre de Deezer est trop permissif ; on choisit donc une poignée
  d'artistes représentatifs par genre × langue, puis on fusionne leurs top
  titres pour former le pool. On contrôle ainsi exactement ce qui est joué.
*/
const GENRE_SEEDS = {
  rap: {
    fr: ['Booba', 'Ninho', 'Damso', 'PNL', 'Orelsan', 'SCH', 'Jul', 'Nekfeu', 'Kaaris', 'Bigflo & Oli'],
    en: ['Drake', 'Eminem', 'Kendrick Lamar', 'J. Cole', 'Travis Scott', 'Kanye West', '50 Cent', 'Future', 'Jay-Z', 'Lil Wayne'],
  },
  pop: {
    fr: ['Aya Nakamura', 'Stromae', 'Angèle', 'Indila', 'Vianney', 'Louane', 'Clara Luciani', 'Vitaa', 'M. Pokora', 'Slimane'],
    en: ['Taylor Swift', 'Ed Sheeran', 'Dua Lipa', 'Adele', 'Billie Eilish', 'The Weeknd', 'Ariana Grande', 'Bruno Mars', 'Harry Styles', 'Olivia Rodrigo'],
  },
  'r&b': {
    fr: ['Tayc', 'Dadju', 'Ronisia', 'Maître Gims', 'Hatik', 'Wejdene', 'Joé Dwèt Filé', 'Aya Nakamura', 'KeBlack'],
    en: ['The Weeknd', 'SZA', 'Bryson Tiller', 'H.E.R.', 'Khalid', 'Frank Ocean', 'Daniel Caesar', 'Summer Walker', 'Chris Brown', 'Usher'],
  },
  afrobeat: {
    fr: ['Aya Nakamura', 'Dadju', 'Fally Ipupa', 'Tayc', 'Naza', 'Singuila', "Innoss'B", 'KeBlack', 'Vegedream'],
    en: ['Burna Boy', 'Wizkid', 'Davido', 'Rema', 'Tems', 'Ayra Starr', 'Tiwa Savage', 'Asake', 'CKay', 'Omah Lay'],
  },
  rock: {
    fr: ['Indochine', 'Téléphone', 'Noir Désir', 'Kyo', 'Mylène Farmer', 'Superbus', 'Louise Attaque', 'Trust'],
    en: ['Queen', 'Linkin Park', 'Imagine Dragons', 'Coldplay', 'Arctic Monkeys', 'Red Hot Chili Peppers', 'Foo Fighters', 'Muse', 'Green Day'],
  },
  electro: {
    fr: ['Daft Punk', 'David Guetta', 'DJ Snake', 'Madeon', 'Petit Biscuit', 'M83', 'Justice', 'Bob Sinclar'],
    en: ['Calvin Harris', 'Avicii', 'Marshmello', 'The Chainsmokers', 'Skrillex', 'Major Lazer', 'Martin Garrix', 'Tiësto'],
  },
}

export const AVAILABLE_GENRES = Object.keys(GENRE_SEEDS)
export const AVAILABLE_LANGUAGES = [
  { id: 'fr', label: 'Français' },
  { id: 'en', label: 'Anglais' },
  { id: 'all', label: 'Tous' },
]

/*
  Cache nom d'artiste → id Deezer (comme le web). Les id ne changent pas : les
  garder (en mémoire et sur le téléphone) évite une recherche par artiste à
  chaque partie, soit la moitié des requêtes du mode Genre.
*/
const ARTIST_IDS_STORAGE_KEY = 'sc_artist_ids'
let artistIdsPromise = null

function loadArtistIds() {
  if (!artistIdsPromise) {
    artistIdsPromise = AsyncStorage.getItem(ARTIST_IDS_STORAGE_KEY)
      .then((raw) => JSON.parse(raw) || {})
      .catch(() => ({}))
  }
  return artistIdsPromise
}

async function getArtistIdByName(name) {
  const ids = await loadArtistIds()
  if (ids[name]) return ids[name]
  const results = await searchArtist(name)
  if (!results.length) return null
  // On prend le premier résultat (le plus pertinent selon Deezer)
  ids[name] = results[0].id
  AsyncStorage.setItem(ARTIST_IDS_STORAGE_KEY, JSON.stringify(ids)).catch(() => {})
  return ids[name]
}

// Top titres d'un artiste à partir de son nom (id en cache, puis top tracks).
async function getTopTracksByArtistName(name, limit = 15) {
  try {
    const artistId = await getArtistIdByName(name)
    if (!artistId) return []
    return await getArtistTopTracks(artistId, limit)
  } catch (err) {
    console.warn(`Impossible de récupérer les tracks pour ${name} :`, err)
    return []
  }
}

/**
 * Pool de titres pour un genre + une langue ('fr' | 'en' | 'all').
 */
export async function getTracksByGenre(genre, language = 'all') {
  const seeds = GENRE_SEEDS[genre]
  if (!seeds) return []

  let artistNames = []
  if (language === 'fr') artistNames = seeds.fr
  else if (language === 'en') artistNames = seeds.en
  else artistNames = [...seeds.fr.slice(0, 6), ...seeds.en.slice(0, 6)]

  artistNames = artistNames.slice(0, 8) // plafond pour limiter la charge réseau

  const results = await Promise.all(
    artistNames.map((name) => getTopTracksByArtistName(name, 15))
  )
  return filterPlayable(results.flat())
}

/**
 * Pool « aléatoire » : Deezer n'a pas d'endpoint random, on simule en
 * mélangeant quelques recherches génériques.
 */
export async function getRandomTracks() {
  const seeds = ['love', 'night', 'party', 'summer', 'feel', 'dance']
  const picks = seeds.sort(() => Math.random() - 0.5).slice(0, 3)
  const results = await Promise.all(
    picks.map((seed) =>
      fetchJson(`/search?q=${encodeURIComponent(seed)}&limit=40`).then((d) =>
        filterPlayable(d.data)
      )
    )
  )
  return results.flat()
}
