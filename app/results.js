/*
  Écran de résultats (route « /results ») — porté de Results.jsx (web).
  ---------------------------------------------------------------------------
  « {gagnant} l'emporte. », podium (2e · 1er · 3e), stats globales, classement
  complet au-delà de 3 joueurs, confettis aux couleurs de l'interface.
   - Rejouer        : mêmes joueurs et mêmes réglages (pré-sélectionnés au
                      choix du mode)
   - Nouvelle partie : retour à l'accueil
*/

import { useEffect, useMemo, useRef } from 'react'
import { View, Text, StyleSheet, Animated, Easing, useWindowDimensions } from 'react-native'
import { router } from 'expo-router'
import { colors, fonts, spacing, radii, type } from '../src/theme'
import { useGame } from '../src/contexts/GameContext'
import { POINTS_PER_CORRECT } from '../src/utils/gameRules'
import { Button, Label, Screen, Serif } from '../src/components/ui'
import * as haptics from '../src/utils/haptics'

const CONFETTI_COLORS = [colors.green, '#FFFFFF', colors.greenHover]

// Confettis légers : des petits rectangles qui tombent en tournant.
function Confetti() {
  const { width, height } = useWindowDimensions()
  const pieces = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => ({
        x: Math.random() * width,
        drift: (Math.random() - 0.5) * 120,
        delay: Math.random() * 900,
        duration: 2200 + Math.random() * 1600,
        size: 6 + Math.random() * 6,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
      })),
    [width]
  )
  const progress = useRef(pieces.map(() => new Animated.Value(0))).current

  useEffect(() => {
    const anims = progress.map((v, i) =>
      Animated.timing(v, {
        toValue: 1,
        duration: pieces[i].duration,
        delay: pieces[i].delay,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      })
    )
    Animated.parallel(anims).start()
    return () => anims.forEach((a) => a.stop())
  }, [progress, pieces])

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: p.x,
            top: -20,
            width: p.size,
            height: p.size * 0.5,
            backgroundColor: p.color,
            borderRadius: 1,
            opacity: progress[i].interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: progress[i].interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.9] }) },
              { translateX: progress[i].interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
              { rotate: progress[i].interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  )
}

function PodiumCard({ player, rank }) {
  const isFirst = rank === 1
  const size = isFirst ? 96 : 64
  const circle = [
    styles.circle,
    { width: size, height: size, borderRadius: size / 2 },
    isFirst ? { backgroundColor: colors.green } : styles.circleOther,
  ]
  if (!player) {
    return (
      <View style={[styles.podiumCol, { opacity: 0.3 }]}>
        <View style={circle} />
        <Text style={[type.small, { marginTop: spacing.sm }]}>—</Text>
      </View>
    )
  }
  return (
    <View style={styles.podiumCol}>
      <View style={circle}>
        <Serif color={isFirst ? colors.bg : colors.textSecondary} style={{ fontSize: isFirst ? 56 : 32, lineHeight: isFirst ? 62 : 38 }}>
          {rank}
        </Serif>
      </View>
      <Text style={[styles.podiumName, { fontSize: isFirst ? 20 : 16 }]} numberOfLines={1}>
        {player.name}
      </Text>
      <Text style={[styles.podiumScore, { fontSize: isFirst ? 36 : 24 }]}>
        {player.score}
        <Serif color={colors.textTertiary} style={{ fontSize: 15 }}>
          {' '}
          pts
        </Serif>
      </Text>
    </View>
  )
}

function StatCard({ label, value }) {
  return (
    <View style={styles.stat}>
      <Label style={{ marginBottom: spacing.sm, fontSize: 10, lineHeight: 14 }}>{label}</Label>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  )
}

// Taille du nom du gagnant selon sa longueur (un pseudo long ne déborde pas).
function winnerNameSize(name = '') {
  if (name.length > 14) return 36
  if (name.length > 9) return 44
  return 56
}

export default function ResultsScreen() {
  const { results, prepareReplay, resetGame } = useGame()
  const ranked = results
  const [first, second, third, ...rest] = ranked
  const totalPoints = ranked.reduce((sum, p) => sum + p.score, 0)
  const totalCorrect = totalPoints / POINTS_PER_CORRECT
  const gap = first && ranked.length > 1 ? first.score - ranked[ranked.length - 1].score : 0
  const nameSize = winnerNameSize(first?.name)

  // Arrivée sur le podium : vibration « succès », avec les confettis.
  useEffect(() => {
    haptics.success()
  }, [])

  function handleReplay() {
    prepareReplay()
    // On revient au choix du mode (déjà dans la pile : accueil → joueurs → mode).
    router.dismissTo('/mode')
  }

  function handleNewGame() {
    resetGame()
    router.dismissAll()
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <Label style={{ textAlign: 'center', marginTop: spacing.lg }}>Fin de la partie</Label>
        <Text style={[type.hero, { textAlign: 'center', fontSize: nameSize, lineHeight: nameSize, marginTop: spacing.lg }]}>
          {first ? first.name : '—'}
        </Text>
        <Text style={{ textAlign: 'center', marginTop: spacing.sm }}>
          <Serif color={colors.textSecondary} style={{ fontSize: 30 }}>
            l'emporte.
          </Serif>
        </Text>

        <View style={styles.podium}>
          <PodiumCard player={second} rank={2} />
          <PodiumCard player={first} rank={1} />
          <PodiumCard player={third} rank={3} />
        </View>

        <View style={styles.stats}>
          <StatCard label="Bonnes réponses" value={totalCorrect} />
          <StatCard label="Points" value={totalPoints} />
          <StatCard label="Écart 1er — dernier" value={gap} />
        </View>

        {rest.length > 0 ? (
          <View style={{ marginTop: spacing.xxl }}>
            <View style={styles.rankHeader}>
              <Label>Classement complet</Label>
            </View>
            {ranked.map((p, i) => (
              <View key={p.id} style={[styles.rankRow, i > 0 && styles.rankDivider]}>
                <Serif color={colors.textTertiary} style={{ fontSize: 17, width: 24 }}>
                  {i + 1}
                </Serif>
                <Text style={styles.rankName} numberOfLines={1}>
                  {p.name}
                </Text>
                <Text style={styles.rankScore}>{p.score}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ marginTop: spacing.xxl, gap: 12 }}>
          <Button label="Rejouer" onPress={handleReplay} />
          <Button variant="secondary" label="Nouvelle partie" onPress={handleNewGame} />
        </View>
        <Text style={[type.small, { textAlign: 'center', marginTop: spacing.md }]}>
          Rejouer garde les joueurs et les réglages. Nouvelle partie repart de l'accueil.
        </Text>
      </Screen>
      <Confetti />
    </View>
  )
}

const styles = StyleSheet.create({
  podium: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: spacing.xxl,
  },
  podiumCol: { flex: 1, alignItems: 'center', minWidth: 0 },
  circle: { alignItems: 'center', justifyContent: 'center' },
  circleOther: { backgroundColor: colors.elevated, borderWidth: 1, borderColor: colors.borderStrong },
  podiumName: { fontFamily: fonts.display700, color: colors.text, marginTop: spacing.sm, maxWidth: '100%' },
  podiumScore: { fontFamily: fonts.display800, color: colors.text, marginTop: 2, fontVariant: ['tabular-nums'] },
  stats: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xxl },
  stat: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radii.lg,
    padding: 12,
  },
  statValue: { fontFamily: fonts.display700, fontSize: 28, color: colors.text, fontVariant: ['tabular-nums'] },
  rankHeader: { borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 12 },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12 },
  rankDivider: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  rankName: { flex: 1, fontFamily: fonts.sans500, fontSize: 18, color: colors.text },
  rankScore: { fontFamily: fonts.display700, fontSize: 24, color: colors.text, fontVariant: ['tabular-nums'] },
})
