/*
  Fonctions d'authentification Supabase — version mobile (Expo).
  ---------------------------------------------------------------------------
  Portées du web (src/supabase/auth.js). La SEULE différence : les URLs de
  redirection. Sur le web on utilisait window.location.origin ; sur mobile, il
  n'y a pas d'URL de navigateur — on génère un « deep link » qui rouvre l'app.

  `makeRedirectUri()` (expo-auth-session) renvoie la bonne URL selon le contexte :
   - en Expo Go : une URL exp://… (indispensable, le scheme custom ne marche pas
     dans Expo Go),
   - en build natif : soundcheck://…

  Important : cette URL de redirection doit être ajoutée dans la liste blanche
  « Redirect URLs » du dashboard Supabase (Authentication → URL Configuration).

  Toutes les fonctions throw en cas d'erreur — c'est aux écrans de les attraper.
*/

import { makeRedirectUri } from 'expo-auth-session'
import * as WebBrowser from 'expo-web-browser'
import { supabase } from './supabase'
import { isUsernameTaken } from './db'

// Finalise une éventuelle session d'auth web restée ouverte (recommandé Expo).
WebBrowser.maybeCompleteAuthSession()

// URL de retour dans l'app après clic sur un lien email (confirmation / reset)
// ou après le flux OAuth Google.
function redirectUrl() {
  return makeRedirectUri()
}

// Lit les paramètres d'une URL de retour : query (?a=b) et fragment (#a=b),
// où Supabase place les tokens. Reprend getQueryParams d'expo-auth-session,
// qui n'expose plus ce module interne depuis le SDK 58.
function getQueryParams(input) {
  const url = new URL(input, 'https://phony.example')
  const errorCode = url.searchParams.get('errorCode')
  url.searchParams.delete('errorCode')
  const params = Object.fromEntries(url.searchParams)
  if (url.hash) {
    new URLSearchParams(url.hash.replace(/^#/, '')).forEach((value, key) => {
      params[key] = value
    })
  }
  return { errorCode, params }
}

/**
 * Ouvre une session à partir d'une URL de retour (deep link email ou OAuth).
 * On en extrait les tokens (flux implicite) et on appelle setSession.
 * Exporté pour être réutilisé par l'AuthContext (liens email) et par Google.
 */
export async function createSessionFromUrl(url) {
  const { params, errorCode } = getQueryParams(url)
  if (errorCode) throw new Error(errorCode)

  const { access_token, refresh_token } = params
  if (!access_token) return null // l'URL n'est pas un retour d'auth, on ignore

  const { data, error } = await supabase.auth.setSession({ access_token, refresh_token })
  if (error) throw error
  return data.session
}

/**
 * Connexion / inscription via Google (flux OAuth navigateur, compatible Expo Go).
 * On demande l'URL d'autorisation à Supabase (skipBrowserRedirect pour la gérer
 * nous-mêmes), on ouvre le navigateur d'auth, puis on ouvre la session à partir
 * de l'URL de retour. Le profil est créé par le trigger SQL au premier login.
 */
export async function signInWithGoogle() {
  const redirectTo = redirectUrl()
  // [TEMPORAIRE] Affiche l'URL de retour exacte à ajouter dans les Redirect URLs
  // du dashboard Supabase (Authentication -> URL Configuration). À retirer ensuite.
  console.log('REDIRECT URI =', redirectTo)

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  })
  if (error) throw error

  const result = await WebBrowser.openAuthSessionAsync(data?.url ?? '', redirectTo)
  if (result.type === 'success') {
    return await createSessionFromUrl(result.url)
  }
  // type 'cancel'/'dismiss' = l'utilisateur a fermé le navigateur.
  return null
}

/**
 * Inscription par email + mot de passe.
 * Le pseudo part dans les métadonnées : un trigger SQL crée la ligne `profiles`.
 * @returns {boolean} needsConfirmation - true si un mail de confirmation a été
 *   envoyé et qu'aucune session n'est encore ouverte (cas standard).
 */
export async function signUpWithEmail({ email, password, username }) {
  if (await isUsernameTaken(username)) {
    throw new Error("Ce nom d'utilisateur est déjà pris.")
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { username }, // lu par le trigger handle_new_user -> profiles.username
      emailRedirectTo: redirectUrl(),
    },
  })
  if (error) throw error

  return !data.session // pas de session = confirmation requise
}

/** Connexion par email + mot de passe. */
export async function signInWithEmail({ email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data.user
}

/** Déconnexion. */
export async function signOutUser() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

/** Renvoie le mail de confirmation (si l'utilisateur l'a manqué). */
export async function resendConfirmationEmail(email) {
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo: redirectUrl() },
  })
  if (error) throw error
}

/** Envoi d'un email de réinitialisation de mot de passe. */
export async function resetPassword(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: redirectUrl(),
  })
  if (error) throw error
}

/** Définit un nouveau mot de passe pour l'utilisateur courant (session valide requise). */
export async function updatePassword(newPassword) {
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) throw error
}

/** Traduit les erreurs Supabase courantes en messages clairs pour l'UI. */
export function traduireErreur(err) {
  const msg = err?.message || ''
  if (/Invalid login credentials/i.test(msg)) return 'Email ou mot de passe incorrect.'
  if (/Email not confirmed/i.test(msg)) return 'Confirme ton email avant de te connecter (vérifie ta boîte mail).'
  if (/already registered/i.test(msg)) return 'Un compte existe déjà avec cet email.'
  if (/rate limit/i.test(msg)) return 'Trop de tentatives. Réessaie dans un instant.'
  return msg || 'Une erreur est survenue. Réessaie.'
}
