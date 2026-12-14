/*
  AuthContext — état d'authentification partagé dans toute l'app mobile.
  ---------------------------------------------------------------------------
  Porté de la version web, avec EN PLUS la gestion du deep link mobile.

  Deep link : quand l'utilisateur clique le lien de confirmation (ou de reset)
  reçu par email, le système rouvre l'app avec une URL contenant les tokens.
  On capte cette URL (useURL), on ouvre la session via setSession, puis
  onAuthStateChange prend le relais. Un lien de reset (type=recovery) lève le
  drapeau passwordRecovery : l'app affiche alors l'écran « nouveau mot de passe ».

  Invités (comme le web) :
   - isGuest : l'utilisateur a choisi « Jouer sans compte » sur l'accueil.
   - pour jouer EN LIGNE, un invité ouvre une session Supabase ANONYME. Cette
     session n'est PAS un compte : `user` reste null pour elle, si bien que tout
     ce qui est réservé aux comptes (profil, historique, sauvegarde) ignore
     l'invité. Pour le jeu en ligne, on expose `playerId` = l'identifiant de la
     session courante (compte OU invité).

  Le Context expose : user, playerId, profile, loading, isAuthenticated,
  isGuest / enterGuestMode / leaveGuestMode, passwordRecovery /
  clearPasswordRecovery, refreshProfile.
*/

import { createContext, useContext, useEffect, useState } from 'react'
import { useURL } from 'expo-linking'
import { supabase } from '../services/supabase'
import { getUserProfile } from '../services/db'
import { createSessionFromUrl, signOutUser } from '../services/auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  // Utilisateur de la session Supabase, anonyme compris
  const [sessionUser, setSessionUser] = useState(null)
  // Vrai compte uniquement (null pour une session invité anonyme)
  const user = sessionUser && !sessionUser.is_anonymous ? sessionUser : null

  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isGuest, setIsGuest] = useState(false)
  const [passwordRecovery, setPasswordRecovery] = useState(false)

  // URL de deep link courante (initiale + mises à jour). null si aucune.
  const url = useURL()

  // 1) Session initiale + abonnement aux changements (login, logout, refresh…).
  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return
      setSessionUser(session?.user ?? null)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSessionUser(session?.user ?? null)
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  // 2) Traitement du deep link de retour d'email (confirmation / reset).
  useEffect(() => {
    if (!url) return
    createSessionFromUrl(url)
      .then((res) => {
        if (res?.type === 'recovery') setPasswordRecovery(true)
      })
      .catch((err) => console.warn('Deep link auth ignoré :', err.message))
  }, [url])

  // 3) Chargement du profil étendu à chaque changement de compte.
  const userId = user?.id ?? null
  useEffect(() => {
    if (!userId) {
      setProfile(null)
      return
    }
    let active = true
    getUserProfile(userId)
      .then((prof) => active && setProfile(prof))
      .catch((err) => {
        console.error('Erreur chargement profil :', err)
        if (active) setProfile(null)
      })
    return () => {
      active = false
    }
  }, [userId])

  // Un compte connecté n'est plus un invité.
  useEffect(() => {
    if (userId) setIsGuest(false)
  }, [userId])

  async function refreshProfile() {
    if (!userId) return
    setProfile(await getUserProfile(userId))
  }

  // Sortie du mode invité : on ferme aussi l'éventuelle session anonyme
  // ouverte pour le jeu en ligne.
  async function leaveGuestMode() {
    setIsGuest(false)
    if (sessionUser?.is_anonymous) await signOutUser().catch(() => {})
  }

  const value = {
    user,
    // Identifiant utilisé en jeu en ligne (compte ou session invité anonyme)
    playerId: sessionUser?.id ?? null,
    profile,
    loading,
    isAuthenticated: !!user,
    isGuest,
    enterGuestMode: () => setIsGuest(true),
    leaveGuestMode,
    refreshProfile,
    passwordRecovery,
    clearPasswordRecovery: () => setPasswordRecovery(false),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth() doit être utilisé dans un <AuthProvider>')
  return ctx
}
