/*
  Lobby — salle d'attente d'un salon en ligne (route « /online/lobby »).
  ---------------------------------------------------------------------------
  Porté de Lobby.jsx (web), adapté en React Native.
  Affiche le code à partager et la liste des joueurs, mise à jour EN TEMPS RÉEL
  via Realtime (arrivées/départs). L'hôte peut configurer + lancer la partie dès
  qu'il y a au moins 2 joueurs. Les autres attendent.

  Navigation (Expo Router) : on utilise router.replace pour passer lobby →
  config (hôte) ou lobby → game (invités, au démarrage de la partie), afin de
  garder une pile à plat et d'éviter des abonnements Realtime en double.

  Si l'hôte quitte, le salon passe en « abandoned » côté serveur : on prévient
  les joueurs et on les ramène à l'accueil en ligne.
*/

import { useEffect, useRef, useState } from 'react'
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { colors, spacing, radii, typography } from '../../src/theme'
import { useAuth } from '../../src/contexts/AuthContext'
import { useOnline } from '../../src/contexts/OnlineContext'
import { fetchPlayers, leaveRoom, subscribeToRoom } from '../../src/realtime/roomService'

const MIN_PLAYERS = 2

export default function LobbyScreen() {
  const insets = useSafeAreaInsets()
  const { user } = useAuth()
  const { room: ctxRoom, setRoom: setCtxRoom, resetOnline } = useOnline()

  const [room, setRoom] = useState(ctxRoom)
  const [players, setPlayers] = useState([])
  const [notice, setNotice] = useState('')
  const navigatedRef = useRef(false)

  const isHost = user && room && room.host_id === user.id

  // Abonnement temps réel : joueurs + état du salon.
  useEffect(() => {
    if (!room) {
      // Sécurité : si on arrive ici sans salon (rechargement à chaud), on rentre.
      router.replace('/online')
      return
    }
    const roomId = room.id

    fetchPlayers(roomId).then(setPlayers).catch(() => {})

    const { unsubscribe } = subscribeToRoom(roomId, {
      onPlayers: setPlayers,
      onRoom: (r) => {
        setRoom(r)
        setCtxRoom(r)
        if (navigatedRef.current) return

        // L'hôte a quitté / salon abandonné → on prévient et on sort.
        if (r.status === 'abandoned' && r.host_id !== user?.id) {
          navigatedRef.current = true
          setNotice("L'hôte a quitté le salon.")
          setTimeout(() => {
            resetOnline()
            router.replace('/online')
          }, 1800)
          return
        }

        // La partie démarre → tout le monde bascule sur l'écran de jeu.
        if (r.status === 'playing') {
          navigatedRef.current = true
          router.replace('/online/game')
        }
      },
    })

    return unsubscribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleLeave() {
    try {
      await leaveRoom(room.id)
    } catch {
      // on sort quand même côté UI
    }
    resetOnline()
    router.replace('/online')
  }

  function handleConfigure() {
    navigatedRef.current = true
    router.replace('/online/config')
  }

  if (!room) return null

  const canStart = isHost && players.length >= MIN_PLAYERS

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}>
      {/* En-tête */}
      <View style={styles.header}>
        <Pressable onPress={handleLeave} hitSlop={12}>
          <Text style={styles.backLabel}>‹ Quitter</Text>
        </Pressable>
        <Text style={styles.kicker}>SALON D'ATTENTE</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.xl }}>
        {/* Code à partager */}
        <Text style={styles.codeLabel}>CODE DU SALON</Text>
        <Text style={styles.code}>{room.code}</Text>
        <Text style={styles.codeHint}>
          Partage ce code. Les autres le saisissent dans « Jouer en ligne » pour
          rejoindre.
        </Text>

        {/* Joueurs connectés */}
        <Text style={styles.playersLabel}>
          JOUEURS <Text style={styles.playersCount}>({players.length}/{room.max_players})</Text>
        </Text>
        <View style={styles.playerList}>
          {players.map((p, i) => (
            <View key={p.id} style={styles.playerRow}>
              <Text style={styles.playerIndex}>{String(i + 1).padStart(2, '0')}</Text>
              <Text style={styles.playerName} numberOfLines={1}>{p.username}</Text>
              {p.is_host && <Text style={styles.hostTag}>HÔTE</Text>}
              {user && p.user_id === user.id && <Text style={styles.youTag}>TOI</Text>}
            </View>
          ))}
        </View>

        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      </ScrollView>

      {/* Action en bas */}
      <View style={styles.footer}>
        {isHost ? (
          <>
            <Pressable
              style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed, !canStart && styles.disabled]}
              onPress={handleConfigure}
              disabled={!canStart}
            >
              <Text style={styles.ctaLabel}>Configurer la partie</Text>
            </Pressable>
            {!canStart && (
              <Text style={styles.waitHint}>Il faut au moins {MIN_PLAYERS} joueurs pour lancer.</Text>
            )}
          </>
        ) : (
          <Text style={styles.waitHint}>En attente — l'hôte va lancer la partie…</Text>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xl },
  backLabel: { ...typography.label, color: colors.textSecondary },
  kicker: { ...typography.kicker, color: colors.textTertiary },

  codeLabel: { fontSize: 10, letterSpacing: 3, color: colors.textTertiary, fontWeight: '600', marginBottom: spacing.sm },
  code: { ...typography.display, fontSize: 80, lineHeight: 84, color: colors.green, letterSpacing: 6 },
  codeHint: { ...typography.body, fontSize: 14, color: colors.textSecondary, marginTop: spacing.md, maxWidth: 320, lineHeight: 20 },

  playersLabel: { fontSize: 10, letterSpacing: 3, color: colors.textTertiary, fontWeight: '600', marginTop: spacing.xxl, marginBottom: spacing.md },
  playersCount: { color: colors.textSecondary },
  playerList: { gap: spacing.sm },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: spacing.md,
  },
  playerIndex: { fontStyle: 'italic', color: colors.purple, fontSize: 16, width: 28 },
  playerName: { ...typography.heading, fontSize: 18, color: colors.text, flex: 1 },
  hostTag: { fontSize: 10, letterSpacing: 2, color: colors.green, fontWeight: '700' },
  youTag: { fontSize: 10, letterSpacing: 2, color: colors.textTertiary, fontWeight: '700' },

  notice: { color: colors.pink, fontSize: 14, marginTop: spacing.lg },

  footer: { gap: spacing.sm },
  cta: { backgroundColor: colors.green, borderRadius: radii.full, paddingVertical: spacing.md + 2, alignItems: 'center' },
  ctaPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.4 },
  ctaLabel: { ...typography.label, fontSize: 16, color: colors.bg },
  waitHint: { fontSize: 13, color: colors.textTertiary, textAlign: 'center' },
})
