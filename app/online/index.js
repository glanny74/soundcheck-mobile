/*
  Écran d'entrée du multijoueur EN LIGNE (route « /online »).
  ---------------------------------------------------------------------------
  Porté de OnlineHome.jsx (web), adapté en React Native.
  Deux actions : créer un salon (on devient l'hôte) ou en rejoindre un via son
  code à 5 chiffres. Réservé aux connectés (le gating est fait en amont sur
  l'accueil ; ici on suppose une session valide — les RPC l'exigent de toute
  façon).
*/

import { useState } from 'react'
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { colors, spacing, radii, typography } from '../../src/theme'
import { createRoom, joinRoom } from '../../src/realtime/roomService'
import { useOnline } from '../../src/contexts/OnlineContext'

export default function OnlineHomeScreen() {
  const insets = useSafeAreaInsets()
  const { setRoom } = useOnline()

  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState('') // '' | 'create' | 'join'

  async function handleCreate() {
    setError('')
    setLoading('create')
    try {
      const room = await createRoom()
      setRoom(room)
      router.push('/online/lobby')
    } catch (err) {
      setError(traduireErreur(err))
      setLoading('')
    }
  }

  async function handleJoin() {
    setError('')
    const clean = code.trim()
    if (!/^\d{5}$/.test(clean)) {
      setError('Le code doit faire 5 chiffres.')
      return
    }
    setLoading('join')
    try {
      const room = await joinRoom(clean)
      setRoom(room)
      router.push('/online/lobby')
    } catch (err) {
      setError(traduireErreur(err))
      setLoading('')
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}>
        {/* En-tête */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.backLabel}>‹ Retour</Text>
          </Pressable>
        </View>

        <View style={styles.hero}>
          <Text style={styles.kicker}>MULTIJOUEUR EN LIGNE</Text>
          <Text style={styles.title}>
            Jouez <Text style={styles.accent}>ensemble.</Text>
          </Text>
          <Text style={styles.subtitle}>
            Chacun sur son écran. Crée un salon et partage le code, ou rejoins
            une partie existante.
          </Text>

          {/* Créer un salon */}
          <Pressable
            style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed, !!loading && styles.disabled]}
            onPress={handleCreate}
            disabled={!!loading}
          >
            {loading === 'create' ? (
              <ActivityIndicator color={colors.bg} />
            ) : (
              <Text style={styles.ctaLabel}>Créer un salon</Text>
            )}
          </Pressable>

          {/* Séparateur */}
          <View style={styles.separator}>
            <View style={styles.line} />
            <Text style={styles.or}>OU</Text>
            <View style={styles.line} />
          </View>

          {/* Rejoindre avec un code */}
          <Text style={styles.fieldLabel}>REJOINDRE AVEC UN CODE</Text>
          <View style={styles.joinRow}>
            <TextInput
              style={styles.codeInput}
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 5))}
              placeholder="• • • • •"
              placeholderTextColor={colors.textTertiary}
              keyboardType="number-pad"
              maxLength={5}
              selectionColor={colors.green}
            />
            <Pressable
              style={({ pressed }) => [styles.joinBtn, pressed && styles.ctaPressed, !!loading && styles.disabled]}
              onPress={handleJoin}
              disabled={!!loading}
            >
              {loading === 'join' ? (
                <ActivityIndicator color={colors.bg} />
              ) : (
                <Text style={styles.ctaLabel}>Rejoindre</Text>
              )}
            </Pressable>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      </View>
    </KeyboardAvoidingView>
  )
}

// Traduit les erreurs serveur courantes en messages clairs.
function traduireErreur(err) {
  const msg = err?.message || 'Une erreur est survenue.'
  if (/introuvable/i.test(msg)) return 'Aucun salon avec ce code.'
  if (/déjà commencé/i.test(msg)) return 'Cette partie a déjà commencé.'
  if (/complet/i.test(msg)) return 'Ce salon est complet.'
  if (/connexion requise/i.test(msg) || /JWT|auth/i.test(msg)) return 'Tu dois être connecté pour jouer en ligne.'
  return msg
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
  backLabel: { ...typography.label, color: colors.textSecondary },

  hero: { flex: 1, justifyContent: 'center' },
  kicker: { ...typography.kicker, color: colors.textTertiary, marginBottom: spacing.md },
  title: { ...typography.title, fontSize: 52, lineHeight: 54, color: colors.text },
  accent: { color: colors.green },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing.lg, maxWidth: 320, lineHeight: 22 },

  cta: {
    marginTop: spacing.xl,
    backgroundColor: colors.green,
    borderRadius: radii.full,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
  },
  ctaPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.5 },
  ctaLabel: { ...typography.label, fontSize: 16, color: colors.bg },

  separator: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.xl },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  or: { fontSize: 11, letterSpacing: 3, color: colors.textTertiary, fontWeight: '600' },

  fieldLabel: { fontSize: 10, letterSpacing: 3, color: colors.textTertiary, fontWeight: '600', marginBottom: spacing.md },
  joinRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  codeInput: {
    flex: 1,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    color: colors.text,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 8,
    paddingVertical: spacing.sm,
  },
  joinBtn: {
    backgroundColor: colors.green,
    borderRadius: radii.full,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
  },

  error: { color: colors.pink, fontSize: 14, marginTop: spacing.lg },
})
