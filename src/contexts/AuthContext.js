/*
  AuthContext — état d'authentification partagé dans toute l'app mobile.
  ---------------------------------------------------------------------------
  Unique entorse à la règle « pas de Context » (comme sur le web) : l'auth doit
  être accessible partout. Porté de la version web, avec EN PLUS la gestion du
  deep link spécifique au mobile.

  Deep link : quand l'utilisateur clique le lien de confirmation (ou de reset)
  reçu par email, le système rouvre l'app avec une URL contenant les tokens.
  On capte cette URL (useURL), on en extrait access_token / refresh_token, et on
  ouvre la session via setSession — c'est le pattern recommandé par Supabase pour
  Expo. Ensuite onAuthStateChange prend le relais et met `user` à jour.

  Le Context expose :
   - user            : objet User Supabase (ou null)
   - profile         : profil étendu PostgreSQL (username, stats…)
   - loading         : true tant que le check de session initial n'est pas fini
   - isAuthenticated : raccourci booléen
   - passwordRecovery: true si l'utilisateur arrive d'un lien « mot de passe oublié »
   - refreshProfile / clearPasswordRecovery
*/

import { createContext, useContext, useEffect, useState } from 'react'
import { useURL } from 'expo-linking'
import { supabase } from '../services/supabase'
import { getUserProfile } from '../services/db'
import { createSessionFromUrl } from '../services/auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [passwordRecovery, setPasswordRecovery] = useState(false)

  // URL de deep link courante (initiale + mises à jour). null si aucune.
  const url = useURL()

  // 1) Session initiale + abonnement aux changements (login, logout, refresh…).
  useEffect(() => {
    let active = true

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return
      setUser(session?.user ?? null)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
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
    createSessionFromUrl(url).catch((err) =>
      console.warn('Deep link auth ignoré :', err.message)
    )
  }, [url])

  // 3) Chargement du profil étendu à chaque changement d'utilisateur.
  useEffect(() => {
    if (!user) {
      setProfile(null)
      return
    }
    let active = true
    getUserProfile(user.id)
      .then((prof) => active && setProfile(prof))
      .catch((err) => {
        console.error('Erreur chargement profil :', err)
        if (active) setProfile(null)
      })
    return () => {
      active = false
    }
  }, [user])

  async function refreshProfile() {
    if (!user) return
    setProfile(await getUserProfile(user.id))
  }

  const value = {
    user,
    profile,
    loading,
    isAuthenticated: !!user,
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
