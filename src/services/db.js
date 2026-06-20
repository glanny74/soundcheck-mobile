/*
  Accès aux données SoundCheck via Supabase (PostgreSQL) — version mobile.
  ---------------------------------------------------------------------------
  Porté de la version web (src/supabase/db.js). Même base, même schéma, mêmes
  conventions : PostgreSQL est en snake_case, l'app en camelCase, la traduction
  se fait ici (mapProfile).

  Pour l'instant on n'expose que ce dont l'auth a besoin (profil + unicité du
  pseudo). La sauvegarde des parties (saveGame / record_game) et l'historique
  seront ajoutés quand on branchera la persistance des parties sur mobile.
*/

import { supabase } from './supabase'

// Traduit une ligne SQL (snake_case) en objet camelCase utilisé par l'app.
function mapProfile(row) {
  if (!row) return null
  return {
    id: row.id,
    email: row.email,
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
