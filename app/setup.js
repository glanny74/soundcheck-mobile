/*
  Écran de configuration des joueurs (route « /setup »).
  ---------------------------------------------------------------------------
  Étape 01 du flux. L'utilisateur :
   - choisit le nombre de joueurs (1 à 5) via un sélecteur circulaire tactile,
   - saisit le nom de chacun,
   - choisit le nombre de manches (5, 10 ou 15).

  À la validation, on enregistre tout dans le GameContext puis on passe à la
  sélection du mode. Règles de validation reprises du web : noms non vides et
  tous différents (insensible à la casse).

  Choix mobiles :
   - ScrollView + KeyboardAvoidingView pour que le clavier ne masque jamais le
     champ en cours de saisie,
   - cibles tactiles larges (>= 44 px) conformes aux normes iOS/Android.
*/

import { useState } from 'react'
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { colors, spacing, radii, typography } from '../src/theme'
import { useGame, ROUNDS_OPTIONS } from '../src/contexts/GameContext'

const MAX_PLAYERS = 5
const ACCENT = colors.blue // couleur dominante de l'écran Setup

export default function SetupScreen() {
  const insets = useSafeAreaInsets()
  const { configurePlayers, rounds, setRounds } = useGame()

  const [playerCount, setPlayerCount] = useState(2)
  const [names, setNames] = useState(['', '', '', '', ''])
  const [error, setError] = useState('')

  const handleNameChange = (index, value) => {
    setNames((prev) => {
      const next = [...prev]
      next[index] = value
      return next
    })
    if (error) setError('')
  }

  const handleContinue = () => {
    const activeNames = names.slice(0, playerCount).map((n) => n.trim())

    if (activeNames.some((n) => n.length === 0)) {
      setError('Merci de renseigner le nom de chaque joueur.')
      return
    }
    const unique = new Set(activeNames.map((n) => n.toLowerCase()))
    if (unique.size !== activeNames.length) {
      setError('Deux joueurs ne peuvent pas avoir le même nom.')
      return
    }

    configurePlayers(activeNames)
    router.push('/mode')
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top + spacing.md }]}>
        {/* En-tête : retour + indicateur d'étape */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.backLabel}>‹ Retour</Text>
          </Pressable>
          <StepIndicator current={1} total={3} accent={ACCENT} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: spacing.xxl }}
        >
          {/* Titre */}
          <Text style={styles.kicker}>ÉTAPE 01 SUR 03</Text>
          <Text style={styles.title}>
            Les <Text style={{ color: ACCENT }}>joueurs.</Text>
          </Text>
          <Text style={styles.subtitle}>
            De un à cinq participants. Chacun buzzera au doigt pendant la partie.
          </Text>

          {/* Nombre de joueurs */}
          <Text style={styles.sectionLabel}>NOMBRE DE JOUEURS</Text>
          <PlayerCountStepper value={playerCount} onChange={setPlayerCount} max={MAX_PLAYERS} accent={ACCENT} />

          {/* Noms des participants */}
          <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>NOMS DES PARTICIPANTS</Text>
          <View style={styles.inputs}>
            {Array.from({ length: playerCount }).map((_, i) => (
              <View key={i} style={styles.inputRow}>
                <Text style={[styles.inputPrefix, { color: ACCENT }]}>
                  P.{String(i + 1).padStart(2, '0')}
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder={`Joueur ${i + 1}`}
                  placeholderTextColor={colors.textTertiary}
                  value={names[i]}
                  onChangeText={(v) => handleNameChange(i, v)}
                  maxLength={20}
                  autoCapitalize="words"
                  autoCorrect={false}
                  selectionColor={ACCENT}
                  returnKeyType="done"
                />
              </View>
            ))}
          </View>

          {/* Nombre de manches */}
          <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>NOMBRE DE MANCHES</Text>
          <View style={styles.roundsRow}>
            {ROUNDS_OPTIONS.map((opt) => {
              const active = rounds === opt
              return (
                <Pressable
                  key={opt}
                  onPress={() => setRounds(opt)}
                  style={[
                    styles.roundChip,
                    active && { backgroundColor: ACCENT, borderColor: ACCENT },
                  ]}
                >
                  <Text style={[styles.roundChipLabel, active && { color: colors.bg }]}>{opt}</Text>
                </Pressable>
              )
            })}
          </View>

          {/* Erreur de validation */}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>

        {/* Action principale, ancrée en bas */}
        <Pressable
          style={({ pressed }) => [
            styles.cta,
            { backgroundColor: ACCENT, marginBottom: insets.bottom + spacing.md },
            pressed && styles.ctaPressed,
          ]}
          onPress={handleContinue}
        >
          <Text style={styles.ctaLabel}>Continuer</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  )
}

/* ----- Indicateur d'étape : 01 — 02 — 03 ----- */
function StepIndicator({ current, total, accent }) {
  return (
    <View style={styles.stepIndicator}>
      {Array.from({ length: total }).map((_, i) => {
        const n = i + 1
        const active = n === current
        return (
          <View key={n} style={styles.stepItem}>
            <Text
              style={[
                styles.stepNumber,
                active ? { color: accent } : { color: colors.textTertiary },
              ]}
            >
              {String(n).padStart(2, '0')}
            </Text>
            {n < total && <Text style={styles.stepDash}>—</Text>}
          </View>
        )
      })}
    </View>
  )
}

/* ----- Sélecteur circulaire du nombre de joueurs (1 à 5) ----- */
function PlayerCountStepper({ value, onChange, max, accent }) {
  return (
    <View style={styles.stepperRow}>
      {Array.from({ length: max }).map((_, i) => {
        const n = i + 1
        const filled = n <= value
        return (
          <Pressable
            key={n}
            onPress={() => onChange(n)}
            style={[
              styles.stepperDot,
              filled ? { backgroundColor: accent, borderColor: accent } : { borderColor: colors.border },
            ]}
          >
            <Text style={[styles.stepperNum, filled ? { color: colors.bg } : { color: colors.textTertiary }]}>
              {n}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  backLabel: {
    ...typography.label,
    color: colors.textSecondary,
  },
  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepNumber: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  stepDash: {
    color: colors.textTertiary,
    marginHorizontal: spacing.sm,
    fontSize: 12,
  },
  kicker: {
    ...typography.kicker,
    color: colors.textTertiary,
    marginBottom: spacing.md,
  },
  title: {
    ...typography.title,
    fontSize: 48,
    lineHeight: 50,
    color: colors.text,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
    lineHeight: 24,
    maxWidth: 320,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 3,
    color: colors.textTertiary,
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  stepperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stepperDot: {
    width: 52,
    height: 52,
    borderRadius: radii.full,
    borderWidth: 2,
    backgroundColor: colors.elevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperNum: {
    fontSize: 17,
    fontWeight: '700',
  },
  inputs: {
    gap: spacing.xs,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: spacing.sm,
  },
  inputPrefix: {
    fontSize: 16,
    fontStyle: 'italic',
    fontWeight: '600',
    width: 44,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 18,
    fontWeight: '500',
    paddingVertical: spacing.sm,
  },
  roundsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  roundChip: {
    flex: 1,
    height: 56,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundChipLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  error: {
    color: colors.pink,
    fontSize: 14,
    marginTop: spacing.lg,
  },
  cta: {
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
})
