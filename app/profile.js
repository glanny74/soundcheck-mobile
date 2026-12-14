/*
  Écran « Mon profil. » (route « /profile ») — porté de Profile.jsx (web).
  ---------------------------------------------------------------------------
  Avatar, pseudo, email, 4 cartes de stats (parties, score total, victoires,
  taux de victoire), date d'inscription et méthode. Réservé aux comptes (le
  menu ne propose pas cette entrée aux invités).
  Les stats sont rechargées à chaque affichage (elles changent après une
  partie).
*/

import { useCallback } from 'react'
import { View, Text, Image, StyleSheet } from 'react-native'
import { router, useFocusEffect } from 'expo-router'
import { colors, fonts, spacing, radii, type } from '../src/theme'
import { useAuth } from '../src/contexts/AuthContext'
import { useGame } from '../src/contexts/GameContext'
import { toDate } from '../src/services/db'
import { BackButton, Button, HeroTitle, Label, Screen, Serif } from '../src/components/ui'
import { LogoSymbol } from '../src/components/ui/Logo'

function StatCard({ number, label, value }) {
  return (
    <View style={styles.stat}>
      <Serif color={colors.green} style={{ fontSize: 24, marginBottom: spacing.sm }}>
        {number}
      </Serif>
      <Label style={{ marginBottom: spacing.xs }}>{label}</Label>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  )
}

function Meta({ label, value }) {
  return (
    <View style={styles.meta}>
      <Label style={{ marginBottom: 4 }}>{label}</Label>
      <Text style={styles.metaValue}>{value}</Text>
    </View>
  )
}

export default function ProfileScreen() {
  const { user, profile, refreshProfile } = useAuth()
  const { resetGame } = useGame()

  useFocusEffect(
    useCallback(() => {
      refreshProfile().catch(() => {})
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  )

  if (!user || !profile) {
    return (
      <Screen>
        <BackButton label="Retour à l'accueil" onPress={() => router.back()} />
        <Text style={[type.body, { marginTop: spacing.xl }]}>Profil indisponible.</Text>
      </Screen>
    )
  }

  const displayName = profile.username || user.user_metadata?.full_name || 'Joueur'
  const initial = displayName.charAt(0).toUpperCase()
  const photoURL = profile.photoURL || user.user_metadata?.avatar_url
  const winRate = profile.gamesPlayed > 0 ? Math.round((profile.gamesWon / profile.gamesPlayed) * 100) : 0
  const createdAt = toDate(profile.createdAt)

  function startFirstGame() {
    resetGame()
    router.replace('/setup')
  }

  return (
    <Screen>
      <BackButton label="Retour à l'accueil" onPress={() => router.back()} />

      <View style={styles.signature}>
        <LogoSymbol size={30} />
        <Serif color={colors.textSecondary} style={{ fontSize: 16 }}>
          fiche personnelle
        </Serif>
      </View>
      <HeroTitle first="Mon" italic="profil." size={52} style={{ marginTop: spacing.lg }} />

      <View style={styles.identity}>
        {photoURL ? (
          <Image source={{ uri: photoURL }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: colors.green }]}>
            <Text style={styles.avatarInitial}>{initial}</Text>
          </View>
        )}
        <Label style={{ marginTop: spacing.lg, marginBottom: spacing.xs }}>Pseudo</Label>
        <Text style={styles.name}>{displayName}</Text>
        {user.email ? (
          <Text style={[type.small, { marginTop: 4, textAlign: 'center' }]}>
            <Serif style={{ fontSize: 16 }}>via</Serif> {user.email}
          </Text>
        ) : null}
      </View>

      {(profile.gamesPlayed || 0) === 0 ? (
        <View style={styles.empty}>
          <Text style={[type.label, { marginBottom: spacing.sm }]}>
            Première partie <Serif color={colors.green} style={{ fontSize: 15 }}>à venir</Serif>
          </Text>
          <Text style={styles.emptyTitle}>
            Pas encore de stats —{' '}
            <Serif color={colors.textTertiary} style={{ fontSize: 24 }}>
              c'est normal.
            </Serif>
          </Text>
          <Text style={[type.body, { fontSize: 15, lineHeight: 22, marginTop: spacing.sm, marginBottom: spacing.lg }]}>
            Tes parties jouées, scores et victoires viendront se loger dans les cartes ci-dessous dès que tu auras
            lancé ta première manche.
          </Text>
          <Button label="Démarrer ma première partie" onPress={startFirstGame} />
        </View>
      ) : null}

      <View style={styles.stats}>
        <StatCard number="01" label="Parties jouées" value={profile.gamesPlayed || 0} />
        <StatCard number="02" label="Score total" value={profile.totalScore || 0} />
        <StatCard number="03" label="Victoires" value={profile.gamesWon || 0} />
        <StatCard number="04" label="Taux de victoire" value={`${winRate}%`} />
      </View>

      <View style={{ marginTop: spacing.xl, gap: spacing.md }}>
        <Meta
          label="Inscrit depuis"
          value={
            createdAt ? createdAt.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'
          }
        />
        <Meta label="Méthode d'inscription" value={profile.provider === 'google' ? 'Compte Google' : 'Email'} />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  signature: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: spacing.xl },
  identity: { alignItems: 'center', marginTop: spacing.xl },
  avatar: { width: 128, height: 128, borderRadius: 64, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { fontFamily: fonts.display800, fontSize: 56, color: 'rgba(0,0,0,0.7)' },
  name: { fontFamily: fonts.display700, fontSize: 32, color: colors.text, textAlign: 'center' },
  empty: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  emptyTitle: { fontFamily: fonts.display700, fontSize: 24, color: colors.text, lineHeight: 28 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: spacing.xl },
  stat: {
    width: '47.5%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  statValue: { fontFamily: fonts.display700, fontSize: 30, color: colors.text, fontVariant: ['tabular-nums'] },
  meta: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12 },
  metaValue: { fontFamily: fonts.display600, fontSize: 16, color: colors.text },
})
