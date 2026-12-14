/*
  Accès aux données SoundCheck via Supabase (PostgreSQL) — version mobile.
  ---------------------------------------------------------------------------
  Porté de la version web (src/supabase/db.js). Même base, même schéma, mêmes
  conventions : PostgreSQL est en snake_case, l'app en camelCase, la traduction
  se fait ici (mapProfile).

  Deux ressources :
   - profiles : profil + stats agrégées de chaque utilisateur
   - games    : historique des parties (sauvegarde via la RPC record_game)
*/

import { supabase } from './supabase'

// Traduit une ligne SQL (snake_case) en objet camelCase utilisé par l'app.
function mapProfile(row) {
  if (!row) return null
  return {
    id: row.id,
    username: row.username,
    photoURL: row.photo_url,
    provider: row.provider,
    totalScore: row.total_score,
    gamesPlayed: row.games_played,
    gamesWon: row.games_won,
    createdAt: row.created_at,
  }
}

/**
 * Récupère le profil d'un utilisateur. Renvoie null s'il n'existe pas encore
 * (le profil est créé automatiquement à l'inscription par un trigger SQL).
 */
export async function getUserProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw error
  return mapProfile(data)
}

/**
 * Vérifie si un pseudo est déjà pris (lecture publique autorisée par RLS).
 * Utilisé à l'inscription pour afficher une erreur claire avant le signUp.
 */
export async function isUsernameTaken(username) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', username)
    .limit(1)

  if (error) throw error
  return data.length > 0
}

// =========================================================================
// GAMES
// =========================================================================

function mapGame(row) {
  return {
    id: row.id,
    mode: row.mode,
    modeParams: row.mode_params,
    rounds: row.rounds,
    players: row.players,
    winner: row.winner,
    duration: row.duration,
    playedAt: row.played_at,
  }
}

/**
 * Enregistre une partie terminée + met à jour les stats du joueur, en une
 * seule transaction côté serveur (RPC record_game). L'identité du joueur
 * (auth.uid()) est déterminée par le serveur : impossible d'écrire pour un autre.
 *
 * @param {object} payload - { mode, modeParams, rounds, players, winner, duration }
 */
export async function saveGame({ mode, modeParams, rounds, players, winner, duration }) {
  // Convention : le 1er joueur saisi (isHost) correspond au compte connecté.
  const host = players.find((p) => p.isHost) || players[0]
  const userScore = host?.score || 0
  const userWon = winner === host?.name

  const { data, error } = await supabase.rpc('record_game', {
    p_mode: mode,
    p_mode_params: modeParams,
    p_rounds: rounds,
    p_players: players,
    p_winner: winner,
    p_duration: duration,
    p_user_score: userScore,
    p_user_won: userWon,
  })
  if (error) throw error
  return data // uuid de la partie créée
}

/**
 * Historique paginé des parties d'un utilisateur (pagination par offset).
 * RLS garantit qu'un user ne lit QUE ses propres parties.
 */
export async function getUserGames(userId, pageSize = 10, offset = 0) {
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('user_id', userId)
    .order('played_at', { ascending: false })
    .range(offset, offset + pageSize - 1)

  if (error) throw error
  return {
    games: data.map(mapGame),
    hasMore: data.length === pageSize,
    nextOffset: offset + data.length,
  }
}

/** Convertit une date Supabase (chaîne ISO 8601) en Date JS. */
export function toDate(value) {
  if (!value) return null
  return new Date(value)
}
