/*
  Écran d'accueil (route « / »).
  ---------------------------------------------------------------------------
  Première impression de l'app. On reprend l'ADN editorial de SoundCheck
  (typographie démesurée, noir maîtrisé, accent vert) mais pensé pour le mobile :
  un grand titre, une accroche, et un appel à l'action large et facile à
  atteindre au pouce.

  Le bouton « Nouvelle partie » navigue vers l'écran de configuration des
  joueurs via le router. Avec Expo Router, on déclenche la navigation avec
  `router.push('/chemin')` — le chemin correspond au nom du fichier dans `app/`.
*/

import { useEffect, useState } from 'react'
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { colors, spacing, radii, typography } from '../src/theme'
import { supabase } from '../src/services/supabase'
import { useAuth } from '../src/contexts/AuthContext'
import { signOutUser } from '../src/services/auth'

export default function HomeScreen() {
  // insets = tailles des zones « sûres » (encoche en haut, barre gestuelle en bas)
  const insets = useSafeAreaInsets()
  // État d'authentification (le pseudo vient du profil étendu).
  const { isAuthenticated, profile } = useAuth()

  // Petit contrôle de santé du backend, conservé pendant le développement :
  // prouve que le client Supabase joint bien le projet depuis le téléphone.
  const [backend, setBackend] = useState('checking') // 'checking' | 'ok' | 'error'

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ error }) => setBackend(error ? 'error' : 'ok'))
      .catch(() => setBackend('error'))
  }, [])

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.lg },
      ]}
    >
      {/* Barre du haut : statut d'authentification */}
      <View style={styles.topBar}>
        <Text style={styles.kicker}>BLIND TEST MUSICAL</Text>
        {isAuthenticated ? (
          <Pressable onPress={() => signOutUser().catch(() => {})} hitSlop={8}>
            <Text style={styles.authName} numberOfLines={1}>
              {profile?.username || 'Mon compte'} <Text style={styles.authAction}>· Quitter</Text>
            </Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => router.push('/login')} hitSlop={8}>
            <Text style={styles.authLink}>Se connecter</Text>
          </Pressable>
        )}
      </View>

      {/* Titre display, occupe l'espace central */}
      <View style={styles.hero}>
        <Text style={styles.title}>Sound</Text>
        <Text style={styles.title}>
          Check<Text style={styles.accent}>.</Text>
        </Text>
        <Text style={styles.subtitle}>
          Devine le titre avant les autres. Le premier qui buzze sur la bonne
          réponse rafle la mise.
        </Text>
      </View>

      {/* Zone d'actions, ancrée en bas pour le pouce */}
      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
          onPress={() => router.push('/setup')}
        >
          <Text style={styles.ctaLabel}>Nouvelle partie</Text>
        </Pressable>

        {/* Témoin de connexion backend (discret, utile en dev) */}
        <View style={styles.statusRow}>
          {backend === 'checking' && (
            <>
              <ActivityIndicator size="small" color={colors.textTertiary} />
              <Text style={styles.statusText}>Connexion…</Text>
            </>
          )}
          {backend === 'ok' && (
            <Text style={[styles.statusText, { color: colors.green }]}>Supabase connecté</Text>
          )}
          {backend === 'error' && (
            <Text style={[styles.statusText, { color: colors.pink }]}>Backend injoignable</Text>
          )}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  kicker: {
    ...typography.kicker,
    color: colors.textTertiary,
  },
  authLink: {
    ...typography.label,
    color: colors.green,
  },
  authName: {
    ...typography.label,
    color: colors.textSecondary,
    maxWidth: 200,
  },
  authAction: {
    color: colors.textTertiary,
    fontWeight: '400',
  },
  hero: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    ...typography.display,
    color: colors.text,
  },
  accent: {
    color: colors.green,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.lg,
    maxWidth: 320,
    lineHeight: 24,
  },
  actions: {
    gap: spacing.md,
  },
  cta: {
    backgroundColor: colors.green,
    borderRadius: radii.full,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
  },
  ctaPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  ctaLabel: {
    ...typography.label,
    fontSize: 16,
    color: colors.bg,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 20,
  },
  statusText: {
    fontSize: 12,
    color: colors.textTertiary,
  },
})
