/*
  Initialisation du client Supabase pour l'appli mobile (React Native / Expo).
  ---------------------------------------------------------------------------
  Réutilise le MÊME projet Supabase que l'appli web (même base, même auth).

  Spécificités React Native (vs web) :
   - `react-native-url-polyfill/auto` : React Native n'a pas l'API URL native
     dont supabase-js a besoin — ce polyfill la fournit. À importer EN PREMIER.
   - `AsyncStorage` : c'est le stockage persistant de React Native. On le passe
     à supabase-js pour qu'il y garde la session (équivalent du localStorage
     du web), sinon l'utilisateur serait déconnecté à chaque ouverture.
   - `detectSessionInUrl: false` : il n'y a pas d'URL de navigateur en mobile,
     on désactive donc la détection de session dans l'URL.
*/

import 'react-native-url-polyfill/auto'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Variables Supabase manquantes : vérifie EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY dans .env'
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
})
