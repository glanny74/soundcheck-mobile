/*
  Écran « Mon historique. » (route « /history ») — porté de History.jsx (web).
  ---------------------------------------------------------------------------
  Liste paginée des parties (10 par 10, « Voir plus »). Toucher une partie
  déplie son détail : durée, joueurs, réglages du mode et tableau des scores.
*/

import { useState } from 'react'
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native'
import { router } from 'expo-router'
import { colors, fonts, spacing, radii, type } from '../src/theme'
import { useAuth } from '../src/contexts/AuthContext'
import { useGameHistory } from '../src/hooks/useGameHistory'
import { toDate } from '../src/services/db'
import { getMode } from '../src/utils/gameRules'
import { BackButton, HeroTitle, Label, Screen, Serif } from '../src/components/ui'
import { LogoSymbol } from '../src/components/ui/Logo'

function Detail({ label, value }) {
  return (
    <View style={styles.detail}>
      <Label style={{ marginBottom: 4 }}>{label}</Label>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  )
}

function GameCard({ game, index }) {
  const [expanded, setExpanded] = useState(false)
  const mode = getMode(game.mode)
  const playedDate = toDate(game.playedAt)
  const dateStr = playedDate
    ? playedDate.toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'
  const host = game.players?.find((p) => p.isHost) || game.players?.[0]
  const userScore = host?.score || 0
  const userWon = game.winner === host?.name
  const durationMin = Math.floor((game.duration || 0) / 60)
  const durationSec = (game.duration || 0) % 60
  const params = game.modeParams || {}

  return (
    <View style={[styles.card, expanded && { borderColor: colors.borderStrong }]}>
      <Pressable onPress={() => setExpanded((e) => !e)} accessibilityRole="button" accessibilityState={{ expanded }}>
        <View style={styles.cardTop}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.cardMeta}>
              <Serif color={mode?.color ?? colors.textSecondary} style={{ fontSize: 15 }}>
                {String(index + 1).padStart(2, '0')}
              </Serif>
              <Label style={{ flexShrink: 1 }}>{dateStr}</Label>
            </View>
            <Text style={styles.cardTitle}>
              {mode?.label ?? game.mode}{' '}
              <Serif color={colors.textTertiary} style={{ fontSize: 16 }}>
                — {game.rounds} manches
              </Serif>
            </Text>
            <Text style={[type.small, { marginTop: spacing.sm }]}>
              Gagnant :{' '}
              <Text style={{ fontFamily: fonts.sans500, color: userWon ? colors.green : colors.text }}>
                {game.winner}
              </Text>
              {userWon ? (
                <Serif color={colors.green} style={{ fontSize: 14 }}>
                  {'  toi'}
                </Serif>
              ) : null}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Label style={{ marginBottom: 4 }}>Ton score</Label>
            <Text style={[styles.cardScore, { color: userWon ? colors.green : colors.text }]}>{userScore}</Text>
          </View>
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.expanded}>
          <View style={styles.details}>
            <Detail label="Durée" value={`${durationMin}m ${durationSec}s`} />
            <Detail label="Joueurs" value={game.players?.length || 0} />
            {params.genre ? <Detail label="Genre" value={params.genre} /> : null}
            {params.language && params.language !== 'all' ? (
              <Detail label="Langue" value={params.language === 'fr' ? 'Français' : 'Anglais'} />
            ) : null}
            {params.artists?.length > 0 ? (
              <Detail label={params.artists.length > 1 ? 'Artistes' : 'Artiste'} value={params.artists.join(', ')} />
            ) : null}
          </View>

          <Text style={[type.label, { marginTop: spacing.lg, marginBottom: spacing.sm }]}>
            Tableau des <Serif color={colors.textSecondary} style={{ fontSize: 15 }}>scores</Serif>
          </Text>
          {[...(game.players || [])]
            .sort((a, b) => b.score - a.score)
            .map((p, i) => (
              <View key={i} style={[styles.scoreRow, i > 0 && styles.scoreDivider]}>
                <Serif color={colors.textTertiary} style={{ fontSize: 15, width: 26 }}>
                  {String(i + 1).padStart(2, '0')}
                </Serif>
                <Text style={styles.scoreName} numberOfLines={1}>
                  {p.name}
                  {p.isHost ? (
                    <Serif color={colors.green} style={{ fontSize: 14 }}>
                      {'  toi'}
                    </Serif>
                  ) : null}
                </Text>
                <Text style={styles.scoreValue}>{p.score}</Text>
              </View>
            ))}
        </View>
      ) : null}
    </View>
  )
}

export default function HistoryScreen() {
  const { user } = useAuth()
  const { games, loading, loadingMore, error, hasMore, loadMore } = useGameHistory(user?.id)

  return (
    <Screen>
      <BackButton label="Retour à l'accueil" onPress={() => router.back()} />

      <View style={styles.signature}>
        <LogoSymbol size={30} />
        <Serif color={colors.textSecondary} style={{ fontSize: 16 }}>
          archives
        </Serif>
      </View>
      <HeroTitle first="Mon" italic="historique." size={52} style={{ marginTop: spacing.lg }} />

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.textTertiary} />
          <Text style={[type.body, { marginTop: spacing.sm }]}>Chargement de tes parties…</Text>
        </View>
      ) : null}

      {error && !loading ? (
        <Text style={[type.body, { color: colors.danger, textAlign: 'center', marginTop: spacing.xxl }]}>
          <Serif>erreur — </Serif>Impossible de charger ton historique. Réessaie plus tard.
        </Text>
      ) : null}

      {!loading && !error && games.length === 0 ? (
        <View style={{ marginTop: spacing.xxl }}>
          <Text style={styles.emptyTitle}>
            Aucune partie.
            <Serif color={colors.textTertiary} style={{ fontSize: 28 }}>
              {' '}
              pour l'instant.
            </Serif>
          </Text>
          <Text style={[type.body, { fontSize: 15, marginTop: spacing.sm }]}>
            Joue ta première partie pour commencer à construire ton historique.
          </Text>
        </View>
      ) : null}

      {!loading && !error && games.length > 0 ? (
        <>
          <Text style={[type.label, { marginTop: spacing.xl, marginBottom: spacing.md }]}>
            {games.length}{' '}
            <Serif color={colors.textSecondary} style={{ fontSize: 15 }}>
              partie{games.length > 1 ? 's' : ''} jouée{games.length > 1 ? 's' : ''}
            </Serif>
          </Text>
          <View style={{ gap: 12 }}>
            {games.map((game, index) => (
              <GameCard key={game.id} game={game} index={index} />
            ))}
          </View>
          {hasMore ? (
            <Pressable onPress={loadMore} disabled={loadingMore} style={styles.more} accessibilityRole="button">
              <Text style={styles.moreLabel}>{loadingMore ? 'Chargement…' : 'Voir plus'}</Text>
              <Text style={{ color: colors.green, fontSize: 22 }}>↓</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  signature: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: spacing.xl },
  centered: { alignItems: 'center', marginTop: spacing.xxl },
  emptyTitle: { fontFamily: fonts.display700, fontSize: 28, color: colors.text },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  cardTop: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  cardMeta: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, marginBottom: spacing.sm },
  cardTitle: { fontFamily: fonts.display700, fontSize: 20, lineHeight: 24, color: colors.text },
  cardScore: { fontFamily: fonts.display700, fontSize: 32, lineHeight: 34, fontVariant: ['tabular-nums'] },
  expanded: { marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSoft },
  details: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  detail: { width: '50%', paddingRight: spacing.sm },
  detailValue: { fontFamily: fonts.display600, fontSize: 15, color: colors.text, textTransform: 'capitalize' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 10 },
  scoreDivider: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  scoreName: { flex: 1, fontFamily: fonts.sans500, fontSize: 16, color: colors.text },
  scoreValue: { fontFamily: fonts.display700, fontSize: 20, color: colors.text, fontVariant: ['tabular-nums'] },
  more: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.xl,
  },
  moreLabel: { fontFamily: fonts.display600, fontSize: 18, color: colors.text },
})
