/*
  Écran de résultats (route « /results »).
  ---------------------------------------------------------------------------
  Affiche le classement final de la partie (lu dans le GameContext). Le premier
  est mis en avant. Un bouton « Rejouer » réinitialise la session et revient à
  l'accueil.

  À venir : confettis pour le gagnant, et sauvegarde de la partie en base pour
  les utilisateurs connectés (quand l'auth mobile sera en place).
*/

import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { colors, spacing, radii, typography } from '../src/theme'
import { useGame } from '../src/contexts/GameContext'

export default function ResultsScreen() {
  const insets = useSafeAreaInsets()
  const { results, resetGame } = useGame()

  const winner = results[0]

  const handleReplay = () => {
    resetGame()
    router.dismissAll() // revient à l'accueil (racine de la pile)
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.md }]}>
      <Text style={styles.kicker}>RÉSULTATS</Text>
      <Text style={styles.title}>
        Le <Text style={{ color: colors.pink }}>podium.</Text>
      </Text>

      {winner ? (
        <Text style={styles.winnerLine}>
          Vainqueur : <Text style={styles.winnerName}>{winner.name}</Text>
        </Text>
      ) : (
        <Text style={styles.winnerLine}>Aucune partie à afficher.</Text>
      )}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: spacing.xl, paddingBottom: spacing.xl }}>
        {results.map((p, i) => {
          const isWinner = i === 0
          return (
            <View key={p.id ?? i} style={[styles.row, isWinner && styles.rowWinner]}>
              <Text style={[styles.rank, isWinner && { color: colors.pink }]}>{String(i + 1).padStart(2, '0')}</Text>
              <Text style={[styles.name, isWinner && { color: colors.text, fontWeight: '700' }]} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={[styles.score, isWinner && { color: colors.pink }]}>{p.score} pts</Text>
            </View>
          )
        })}
      </ScrollView>

      <Pressable style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]} onPress={handleReplay}>
        <Text style={styles.ctaLabel}>Rejouer</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.lg },
  kicker: { ...typography.kicker, color: colors.textTertiary, marginBottom: spacing.md },
  title: { ...typography.title, fontSize: 52, color: colors.text },
  winnerLine: { ...typography.body, color: colors.textSecondary, marginTop: spacing.md },
  winnerName: { color: colors.text, fontWeight: '700' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowWinner: { backgroundColor: colors.pink + '14', borderBottomColor: 'transparent' },
  rank: { fontSize: 16, fontWeight: '700', color: colors.textTertiary, width: 40, fontStyle: 'italic' },
  name: { flex: 1, fontSize: 18, color: colors.textSecondary },
  score: { fontSize: 16, fontWeight: '700', color: colors.text },

  cta: { backgroundColor: colors.pink, borderRadius: radii.full, paddingVertical: spacing.md + 2, alignItems: 'center' },
  ctaPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  ctaLabel: { ...typography.label, fontSize: 16, color: colors.bg },
})
