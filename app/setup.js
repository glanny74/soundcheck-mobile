/*
  Écran « Les joueurs » (route « /setup ») — porté de PlayerSetup.jsx (web).
  ---------------------------------------------------------------------------
  Étape 1 sur 3 : nombre de joueurs (stepper 1 → 5) et leurs noms. Le nombre
  de manches se choisit désormais avec le mode (étape 2), comme sur le web.
  Les noms de la dernière partie sont pré-remplis (AsyncStorage).
*/

import { useEffect, useState } from 'react'
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native'
import { router } from 'expo-router'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { colors, fonts, spacing, type } from '../src/theme'
import { useGame } from '../src/contexts/GameContext'
import { MAX_PLAYERS } from '../src/utils/gameRules'
import * as haptics from '../src/utils/haptics'
import { Button, ErrorText, HeroTitle, Label, Screen, ScreenHeader, Serif } from '../src/components/ui'

const LAST_PLAYERS_STORAGE_KEY = 'sc_last_players'

function PlayerCountStepper({ value, onChange, max }) {
  const progress = (value - 1) / (max - 1)
  return (
    <View>
      <View style={styles.stepper}>
        <View style={styles.track}>
          <View style={[styles.trackFill, { width: `${progress * 100}%` }]} />
        </View>
        <View style={styles.dots}>
          {Array.from({ length: max }).map((_, i) => {
            const n = i + 1
            const active = value === n
            const passed = n <= value
            return (
              <Pressable
                key={n}
                onPress={() => {
                  if (!active) haptics.select()
                  onChange(n)
                }}
                accessibilityRole="button"
                accessibilityLabel={`${n} joueur${n > 1 ? 's' : ''}`}
                accessibilityState={{ selected: active }}
                style={styles.dotHit}
              >
                <View
                  style={[
                    styles.dot,
                    passed ? styles.dotPassed : styles.dotIdle,
                    !active && { transform: [{ scale: 0.85 }] },
                    active && styles.dotActive,
                  ]}
                >
                  <Text style={[styles.dotLabel, { color: passed ? colors.bg : colors.textTertiary }]}>{n}</Text>
                </View>
              </Pressable>
            )
          })}
        </View>
      </View>
      <Text style={[type.small, { fontSize: 16, marginTop: spacing.md }]}>
        {value} joueur{value > 1 ? 's' : ''}
      </Text>
    </View>
  )
}

export default function SetupScreen() {
  const { configurePlayers } = useGame()
  const [playerCount, setPlayerCount] = useState(2)
  const [names, setNames] = useState(() => Array.from({ length: MAX_PLAYERS }, () => ''))
  const [error, setError] = useState('')

  // Pré-remplissage avec les joueurs de la dernière partie.
  useEffect(() => {
    AsyncStorage.getItem(LAST_PLAYERS_STORAGE_KEY)
      .then((raw) => {
        const saved = JSON.parse(raw)
        if (!Array.isArray(saved) || saved.length === 0) return
        const last = saved.slice(0, MAX_PLAYERS)
        setPlayerCount(last.length)
        setNames(Array.from({ length: MAX_PLAYERS }, (_, i) => last[i] ?? ''))
      })
      .catch(() => {})
  }, [])

  const handleNameChange = (index, value) => {
    setNames((prev) => {
      const next = [...prev]
      next[index] = value
      return next
    })
    if (error) setError('')
  }

  const handleSubmit = () => {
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
    AsyncStorage.setItem(LAST_PLAYERS_STORAGE_KEY, JSON.stringify(activeNames)).catch(() => {})
    configurePlayers(activeNames)
    router.push('/mode')
  }

  return (
    <Screen keyboard footer={<Button label="Continuer" onPress={handleSubmit} />}>
      <ScreenHeader onBack={() => router.back()} right="Étape 1 sur 3" />

      <HeroTitle first="Les" italic="joueurs." style={{ marginTop: spacing.xl }} />
      <Text style={[type.body, { marginTop: spacing.lg }]}>
        De 1 à {MAX_PLAYERS} joueurs sur le même téléphone. Après chaque réponse, on indique qui a trouvé.
      </Text>

      <Label style={{ marginTop: spacing.xl, marginBottom: spacing.md }}>Nombre de joueurs</Label>
      <PlayerCountStepper value={playerCount} onChange={setPlayerCount} max={MAX_PLAYERS} />

      <Label style={{ marginTop: spacing.xl, marginBottom: spacing.sm }}>Noms des participants</Label>
      {Array.from({ length: playerCount }).map((_, i) => (
        <View key={i} style={styles.nameRow}>
          <Serif color={colors.green} style={styles.nameIndex}>
            P.{String(i + 1).padStart(2, '0')}
          </Serif>
          <TextInput
            value={names[i]}
            onChangeText={(v) => handleNameChange(i, v)}
            placeholder={`Joueur ${i + 1}`}
            placeholderTextColor={colors.textTertiary}
            selectionColor={colors.green}
            maxLength={20}
            autoCorrect={false}
            returnKeyType={i === playerCount - 1 ? 'done' : 'next'}
            style={styles.nameInput}
          />
        </View>
      ))}

      <ErrorText style={{ marginTop: spacing.md }}>{error}</ErrorText>
    </Screen>
  )
}

const DOT = 48

const styles = StyleSheet.create({
  stepper: { justifyContent: 'center', paddingVertical: spacing.xs },
  track: {
    position: 'absolute',
    left: DOT / 2,
    right: DOT / 2,
    height: 1,
    backgroundColor: colors.border,
  },
  trackFill: { height: 1, backgroundColor: colors.green },
  dots: { flexDirection: 'row', justifyContent: 'space-between' },
  dotHit: { width: DOT, height: DOT, alignItems: 'center', justifyContent: 'center' },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotPassed: { backgroundColor: colors.green, borderColor: colors.green },
  dotIdle: { backgroundColor: colors.elevated, borderColor: 'rgba(255,255,255,0.2)' },
  dotActive: { shadowColor: colors.green, shadowOpacity: 0.6, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 4 },
  dotLabel: { fontFamily: fonts.display700, fontSize: 17, fontVariant: ['tabular-nums'] },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: spacing.sm,
  },
  nameIndex: { fontSize: 22, width: 48 },
  nameInput: { flex: 1, color: colors.text, fontFamily: fonts.sans500, fontSize: 20, paddingVertical: spacing.sm },
})
