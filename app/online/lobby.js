/*
  Lobby — salle d'attente d'un salon en ligne (route « /online/lobby »).
  ---------------------------------------------------------------------------
  Porté de Lobby.jsx (web), adapté en React Native.
  Affiche le code à partager et la liste des joueurs, mise à jour EN TEMPS RÉEL
  via Realtime (arrivées/départs). L'hôte peut configurer + lancer la partie dès
  qu'il y a au moins 2 joueurs. Les autres attendent.

  Filet de sécurité (comme le web) : on relit le salon toutes les 3 s, au cas
  où un signal temps réel serait perdu (réseau instable, écran en veille).

  Navigation (Expo Router) : router.replace pour passer lobby → config (hôte)
  ou lobby → game (au démarrage de la partie) : pile à plat, pas
  d'abonnements Realtime en double.
  Si l'hôte quitte, le salon passe en « abandoned » côté serveur : on prévient
  les joueurs et on les ramène à l'accueil en ligne.
*/

import { useEffect, useRef, useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { router } from 'expo-router'
import { colors, fonts, spacing, type } from '../../src/theme'
import { useAuth } from '../../src/contexts/AuthContext'
import { useOnline } from '../../src/contexts/OnlineContext'
import { fetchPlayers, fetchRoom, leaveRoom, subscribeToRoom } from '../../src/realtime/roomService'
import { Button, Label, Screen, ScreenHeader, Serif } from '../../src/components/ui'
import * as haptics from '../../src/utils/haptics'

const MIN_PLAYERS = 2

export default function LobbyScreen() {
  const { playerId } = useAuth()
  const { room: ctxRoom, setRoom: setCtxRoom, resetOnline } = useOnline()
  const [room, setRoom] = useState(ctxRoom)
  const [players, setPlayers] = useState([])
  const [notice, setNotice] = useState('')
  const navigatedRef = useRef(false)
  const playerCountRef = useRef(null)

  const isHost = !!playerId && !!room && room.host_id === playerId

  useEffect(() => {
    if (!room) {
      // Sécurité : sans salon (rechargement à chaud), on rentre.
      router.replace('/online')
      return
    }
    const roomId = room.id

    function handleRoom(r) {
      setRoom(r)
      setCtxRoom(r)
      if (navigatedRef.current) return
      // L'hôte a quitté / salon abandonné → on prévient et on sort.
      if (r.status === 'abandoned' && r.host_id !== playerId) {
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
        haptics.press()
        router.replace('/online/game')
      }
    }

    fetchPlayers(roomId).then(setPlayers).catch(() => {})
    const { unsubscribe } = subscribeToRoom(roomId, { onPlayers: setPlayers, onRoom: handleRoom })
    const pollId = setInterval(() => {
      fetchRoom(roomId)
        .then((r) => r && handleRoom(r))
        .catch(() => {})
      fetchPlayers(roomId).then(setPlayers).catch(() => {})
    }, 3000)

    return () => {
      unsubscribe()
      clearInterval(pollId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Petit tic quand un joueur arrive dans le salon (pas au premier affichage).
  useEffect(() => {
    const count = players.length
    if (playerCountRef.current !== null && count > playerCountRef.current) haptics.select()
    if (count > 0) playerCountRef.current = count
  }, [players.length])

  async function handleLeave() {
    navigatedRef.current = true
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
    <Screen
      footer={
        isHost ? (
          <>
            <Button label="Lancer la partie" onPress={handleConfigure} disabled={!canStart} />
            {!canStart ? (
              <Text style={[type.small, { textAlign: 'center', fontSize: 13 }]}>
                Il faut au moins {MIN_PLAYERS} joueurs pour lancer.
              </Text>
            ) : null}
          </>
        ) : (
          <Text style={styles.waitHint}>
            <Serif style={{ fontSize: 17 }}>en attente —</Serif> l'hôte va lancer la partie…
          </Text>
        )
      }
    >
      <ScreenHeader
        onBack={handleLeave}
        backLabel="Quitter"
        right={
          <Text style={type.label}>
            Salon <Serif color={colors.textSecondary} style={{ fontSize: 15 }}>d'attente</Serif>
          </Text>
        }
      />

      <Label style={{ marginTop: spacing.xxl, marginBottom: spacing.sm }}>Code du salon</Label>
      <Text style={styles.code} selectable>
        {room.code}
      </Text>
      <Text style={[type.body, { fontSize: 15, lineHeight: 22, marginTop: spacing.md }]}>
        Partage ce code. Les joueurs le saisissent dans{' '}
        <Serif color={colors.text} style={{ fontSize: 17 }}>Jouer en ligne</Serif> pour rejoindre.
      </Text>

      <Text style={[type.label, { marginTop: spacing.xxl, marginBottom: spacing.md }]}>
        Joueurs{' '}
        <Serif color={colors.textSecondary} style={{ fontSize: 15 }}>
          ({players.length}/{room.max_players})
        </Serif>
      </Text>
      {players.map((p, i) => (
        <View key={p.id} style={styles.playerRow}>
          <Serif color={colors.green} style={{ fontSize: 19, width: 32 }}>
            {String(i + 1).padStart(2, '0')}
          </Serif>
          <Text style={styles.playerName} numberOfLines={1}>
            {p.username}
          </Text>
          {p.is_host ? <Label color={colors.green}>hôte</Label> : null}
          {playerId && p.user_id === playerId ? <Label>toi</Label> : null}
        </View>
      ))}

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  code: {
    fontFamily: fonts.display800,
    fontSize: 72,
    lineHeight: 76,
    color: colors.green,
    letterSpacing: 7,
    fontVariant: ['tabular-nums'],
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    paddingVertical: 14,
  },
  playerName: { flex: 1, fontFamily: fonts.sans500, fontSize: 18, color: colors.text },
  notice: { fontFamily: fonts.sans400, color: colors.danger, fontSize: 15, marginTop: spacing.lg },
  waitHint: { fontFamily: fonts.sans400, fontSize: 15, color: colors.textTertiary, textAlign: 'center', paddingVertical: spacing.sm },
})
