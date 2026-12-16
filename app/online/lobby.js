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
import AsyncStorage from '@react-native-async-storage/async-storage'
import { View, Text, StyleSheet } from 'react-native'
import { router } from 'expo-router'
import { colors, fonts, spacing, type } from '../../src/theme'
import { useAuth } from '../../src/contexts/AuthContext'
import { useOnline } from '../../src/contexts/OnlineContext'
import {
  fetchPlayers,
  fetchRoom,
  joinRoom,
  leaveRoom,
  removeRoomPlayer,
  subscribeToRoom,
} from '../../src/realtime/roomService'
import { Button, Label, Screen, ScreenHeader, Serif } from '../../src/components/ui'
import * as haptics from '../../src/utils/haptics'

const MIN_PLAYERS = 2
// Un joueur déconnecté (app fermée…) est retiré du salon par l'hôte après ce
// délai (même règle que sur le web). Assez long pour un passage en
// arrière-plan ou une coupure réseau courte.
const ABSENT_GRACE_MS = 20000

export default function LobbyScreen() {
  const { user, playerId } = useAuth()
  const { room: ctxRoom, setRoom: setCtxRoom, resetOnline } = useOnline()
  const [room, setRoom] = useState(ctxRoom)
  const [players, setPlayers] = useState([])
  const [notice, setNotice] = useState('')
  const navigatedRef = useRef(false)
  const playerCountRef = useRef(null)
  // Joueurs connectés en ce moment (null tant que la présence n'est pas connue).
  const [online, setOnline] = useState(null)
  const absentTimersRef = useRef(new Map()) // userId -> timer de retrait
  const rejoiningRef = useRef(false)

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
    const { unsubscribe } = subscribeToRoom(roomId, {
      onPlayers: setPlayers,
      onRoom: handleRoom,
      presenceKey: playerId || undefined,
      onPresence: setOnline,
    })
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

  // Seuls les joueurs connectés s'affichent : un joueur qui ferme l'app
  // disparaît tout de suite, et réapparaît s'il revient.
  const visiblePlayers = online
    ? players.filter((p) => p.user_id === playerId || online.has(p.user_id))
    : players

  // Hôte : retire les joueurs absents depuis ABSENT_GRACE_MS.
  useEffect(() => {
    const timers = absentTimersRef.current
    if (!isHost || !online || !room || room.status !== 'lobby') return
    for (const p of players) {
      if (p.user_id === playerId) continue
      if (online.has(p.user_id)) {
        clearTimeout(timers.get(p.user_id))
        timers.delete(p.user_id)
      } else if (!timers.has(p.user_id)) {
        timers.set(
          p.user_id,
          setTimeout(() => {
            timers.delete(p.user_id)
            removeRoomPlayer(room.id, p.user_id).catch(() => {})
          }, ABSENT_GRACE_MS)
        )
      }
    }
  }, [isHost, online, players, playerId, room])

  useEffect(() => {
    const timers = absentTimersRef.current
    return () => timers.forEach((t) => clearTimeout(t))
  }, [])

  // Retiré par l'hôte alors qu'on est toujours là (app en arrière-plan trop
  // longtemps…) : on revient discrètement dans le salon.
  useEffect(() => {
    if (!room || !playerId || !players.length || room.status !== 'lobby') return
    if (rejoiningRef.current || navigatedRef.current) return
    if (players.some((p) => p.user_id === playerId)) return
    // Petit délai : si on vient d'appuyer sur « Quitter », l'écran se ferme
    // entre-temps et ce retour est annulé.
    const timer = setTimeout(async () => {
      if (navigatedRef.current) return
      rejoiningRef.current = true
      try {
        const name = user ? undefined : (await AsyncStorage.getItem('sc_guest_name')) || undefined
        await joinRoom(room.code, name)
        setPlayers(await fetchPlayers(room.id))
      } catch {
        // Salon fermé ou complet : rien à faire ici.
      } finally {
        rejoiningRef.current = false
      }
    }, 1500)
    return () => clearTimeout(timer)
  }, [players, playerId, room, user])

  // Petit tic quand un joueur arrive dans le salon (pas au premier affichage).
  useEffect(() => {
    const count = visiblePlayers.length
    if (playerCountRef.current !== null && count > playerCountRef.current) haptics.select()
    if (count > 0) playerCountRef.current = count
  }, [visiblePlayers.length])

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
  const canStart = isHost && visiblePlayers.length >= MIN_PLAYERS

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
          ({visiblePlayers.length}/{room.max_players})
        </Serif>
      </Text>
      {visiblePlayers.map((p, i) => (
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
