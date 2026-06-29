/*
  Boucle de jeu EN LIGNE — chacun sur son téléphone (route « /online/game »).
  ---------------------------------------------------------------------------
  Porté de OnlineGame.jsx (web), adapté à React Native + expo-audio.

  Tous les signaux live viennent de la table `rooms` (manche en cours, manche
  révélée, statut), lue en temps réel. Le scoring est tranché côté serveur
  (modèle hôte-autoritaire).

  Différence mobile vs web : en natif, il n'y a PAS de restriction d'autoplay
  des navigateurs. On supprime donc l'étape « Activer le son » : le premier
  joueur qui appuie sur « Lancer l'extrait » déclenche la lecture chez TOUS via
  un message Broadcast. Chaque appareil lance ensuite son propre chrono de 15 s ;
  quand il atteint zéro, l'HÔTE signale la fin de manche au serveur.

  Phases (déduites de l'état serveur) :
   - preparing : l'HÔTE construit les questions (Deezer) puis lance la partie
   - playing   : « Lancer l'extrait » → audio 8 s + 4 propositions ; on buzz
   - reveal    : bonne réponse + gagnant + scores ; l'hôte enchaîne
   - finished  : podium
*/

import { useEffect, useRef, useState } from 'react'
import {
  View,
  Text,
  Image,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { useAudioPlayer, setAudioModeAsync } from 'expo-audio'
import { colors, spacing, radii, typography } from '../../src/theme'
import { useAuth } from '../../src/contexts/AuthContext'
import { useOnline } from '../../src/contexts/OnlineContext'
import {
  fetchPlayers,
  fetchRoom,
  leaveRoom,
  subscribeToRoom,
} from '../../src/realtime/roomService'
import {
  buildOnlineQuestions,
  startGame,
  getRound,
  submitAnswer,
  endRoundTimeout,
  getRoundResult,
  nextRound,
  replayGame,
  saveMyOnlineGame,
} from '../../src/realtime/onlineGameService'
import { playTick, playCorrect, playWrong } from '../../src/utils/sounds'

const SAMPLE_MS = 8000
const QUESTION_S = 15

export default function OnlineGameScreen() {
  const insets = useSafeAreaInsets()
  const { user } = useAuth()
  const { room: ctxRoom, hostConfig, setRoom: setCtxRoom, setHostConfig, resetOnline } = useOnline()

  const player = useAudioPlayer()

  const [room, setRoom] = useState(ctxRoom)
  const [players, setPlayers] = useState([])
  const [round, setRound] = useState(null) // { round_number, total, choices, audio }
  const [result, setResult] = useState(null) // reveal
  const [myAnswer, setMyAnswer] = useState(null) // null | 'pending' | 'correct' | 'wrong'
  const [hasPlayed, setHasPlayed] = useState(false)
  const [timeLeft, setTimeLeft] = useState(QUESTION_S)
  const [prepError, setPrepError] = useState('')

  const isHost = user && room && room.host_id === user.id

  // Refs « valeur la plus récente » pour les handlers asynchrones / Realtime.
  const roomRef = useRef(room)
  const roundRef = useRef(null)
  const isHostRef = useRef(isHost)
  const hasPlayedRef = useRef(false)
  roomRef.current = room
  roundRef.current = round
  isHostRef.current = isHost

  const sampleTimerRef = useRef(null)
  const countdownRef = useRef(null)
  const preparedRef = useRef(false)
  const savedRef = useRef(false)
  const gameStartedRef = useRef(false)
  const sendPlayRef = useRef(null)
  const navigatedRef = useRef(false)

  function clearTimers() {
    clearTimeout(sampleTimerRef.current)
    clearInterval(countdownRef.current)
  }

  // Audio jouable même en mode silencieux (iOS).
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {})
  }, [])

  // --- Abonnement live + sync initiale + préparation hôte ---
  useEffect(() => {
    if (!ctxRoom) {
      router.replace('/online')
      return
    }
    const roomId = ctxRoom.id

    fetchRoom(roomId).then((r) => r && setRoom(r)).catch(() => {})
    fetchPlayers(roomId).then(setPlayers).catch(() => {})

    const { unsubscribe, sendPlay } = subscribeToRoom(roomId, {
      onRoom: (r) => {
        setRoom(r)
        setCtxRoom(r)
      },
      onPlayers: setPlayers,
      // Un joueur a lancé l'extrait → on déclenche la lecture ici aussi.
      onPlay: (payload) => {
        if (!payload || !roundRef.current) return
        if (payload.round !== roundRef.current.round_number) return
        if (hasPlayedRef.current || roomRef.current?.round_revealed) return
        startSample({ fromRemote: true })
      },
    })
    sendPlayRef.current = sendPlay

    // Filet de sécurité : resync si un événement Realtime est manqué (veille
    // d'écran, réseau mobile instable…). Sans effet quand tout est déjà à jour.
    const pollId = setInterval(() => {
      fetchRoom(roomId).then((r) => r && setRoom(r)).catch(() => {})
      fetchPlayers(roomId).then(setPlayers).catch(() => {})
    }, 4000)

    // L'hôte qui arrive avec une config construit les questions et lance.
    if (hostConfig && !preparedRef.current) {
      preparedRef.current = true
      ;(async () => {
        try {
          const questions = await buildOnlineQuestions(hostConfig)
          await startGame(roomId, hostConfig, questions)
          setHostConfig(null) // config consommée
        } catch (err) {
          setPrepError(err.message || 'Impossible de lancer la partie.')
        }
      })()
    }

    return () => {
      unsubscribe()
      clearInterval(pollId)
      clearTimers()
      try {
        player.pause()
      } catch {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // --- Réagit aux changements d'état du salon ---
  useEffect(() => {
    if (!room) return

    if (room.status === 'finished') {
      clearTimers()
      try {
        player.pause()
      } catch {}
      if (!savedRef.current) {
        savedRef.current = true
        saveMyOnlineGame({ room, players, userId: user?.id })
      }
      return
    }

    // Retour en lobby APRÈS une partie = l'hôte a relancé (« Rejouer »).
    if (room.status === 'lobby') {
      if (gameStartedRef.current && !navigatedRef.current) {
        navigatedRef.current = true
        clearTimers()
        try {
          player.pause()
        } catch {}
        router.replace('/online/lobby')
      }
      return
    }

    if (room.status !== 'playing') return
    gameStartedRef.current = true

    if (room.round_revealed) {
      // Reveal : stop audio/chrono + bonne réponse + gagnant + scores.
      clearTimers()
      try {
        player.pause()
      } catch {}
      getRoundResult(room.id)
        .then((res) => {
          if (!res) return
          setResult(res)
          if (res.winner_user_id === user?.id) playCorrect()
          else if (!res.winner_user_id) playWrong()
        })
        .catch(() => {})
    } else {
      // Nouvelle manche : on réinitialise et on précharge l'audio (sans le jouer).
      clearTimers()
      setResult(null)
      setMyAnswer(null)
      setHasPlayed(false)
      hasPlayedRef.current = false
      setTimeLeft(QUESTION_S)
      getRound(room.id)
        .then((r) => {
          if (!r) return
          setRound(r)
          roundRef.current = r
          if (r.audio) {
            try {
              player.replace(r.audio)
            } catch {}
          }
        })
        .catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.status, room?.current_round, room?.round_revealed])

  // Chrono local (chaque appareil) ; à zéro, l'hôte clôt la manche.
  function beginCountdown() {
    clearInterval(countdownRef.current)
    setTimeLeft(QUESTION_S)
    countdownRef.current = setInterval(() => {
      setTimeLeft((t) => {
        const next = Math.max(0, t - 1)
        if (next > 0) playTick(next <= 5)
        if (next === 0) {
          clearInterval(countdownRef.current)
          if (isHostRef.current && roomRef.current) {
            endRoundTimeout(roomRef.current.id).catch(() => {})
          }
        }
        return next
      })
    }, 1000)
  }

  // Démarre l'extrait : audio 8 s + chrono. fromRemote = déclenché par un autre joueur.
  function startSample({ fromRemote = false } = {}) {
    if (hasPlayedRef.current || !roundRef.current) return
    hasPlayedRef.current = true
    setHasPlayed(true)
    try {
      player.seekTo(0)
      player.play()
    } catch {}
    clearTimeout(sampleTimerRef.current)
    sampleTimerRef.current = setTimeout(() => {
      try {
        player.pause()
      } catch {}
    }, SAMPLE_MS)
    beginCountdown()
  }

  // Tap local : on joue ici ET on prévient les autres joueurs.
  function handlePlayClick() {
    startSample({ fromRemote: false })
    if (sendPlayRef.current && roundRef.current) {
      sendPlayRef.current({ round: roundRef.current.round_number })
    }
  }

  async function handleBuzz(choice) {
    if (myAnswer || room?.round_revealed) return
    setMyAnswer('pending')
    try {
      const res = await submitAnswer(room.id, choice.id)
      setMyAnswer(res.is_correct ? 'correct' : 'wrong')
      if (!res.is_correct) playWrong()
    } catch {
      setMyAnswer(null) // ex : « déjà répondu » / « trop tard » — on relâche
    }
  }

  async function handleNext() {
    try {
      await nextRound(room.id)
    } catch {}
  }

  async function handleReplay() {
    try {
      await replayGame(room.id)
    } catch {}
  }

  async function handleExit() {
    navigatedRef.current = true
    try {
      await leaveRoom(room.id)
    } catch {}
    resetOnline()
    router.replace('/')
  }

  if (!room) return null

  const ranked = [...players].sort((a, b) => b.score - a.score)
  const answerLocked = !!myAnswer || room.round_revealed
  // Masque l'artiste pendant les propositions (Otaku + Multi-artistes) ; révélé au reveal.
  const hideSubtitle = room.mode === 'otaku' || room.mode === 'multi'

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md }]}>
      {/* En-tête : manche + quitter */}
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>MANCHE</Text>
          <Text style={styles.roundNumber}>
            {String(round?.round_number || room.current_round || 1).padStart(2, '0')}
            <Text style={styles.roundTotal}> / {String(round?.total || room.rounds || 0).padStart(2, '0')}</Text>
          </Text>
        </View>
        <Pressable onPress={handleExit} hitSlop={12}>
          <Text style={styles.backLabel}>Quitter ✕</Text>
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
        {/* Préparation / chargement de la 1re manche */}
        {room.status !== 'finished' && !round && !result && (
          <CenteredBlock
            title={prepError ? 'Oups' : 'Préparation'}
            subtitle={prepError || 'On construit la partie…'}
          />
        )}

        {/* PHASE PLAYING */}
        {room.status === 'playing' && !room.round_revealed && round && (
          <View>
            {!hasPlayed ? (
              <View style={styles.center}>
                <Pressable
                  style={({ pressed }) => [styles.playButton, pressed && { transform: [{ scale: 0.97 }] }]}
                  onPress={handlePlayClick}
                >
                  <View style={styles.playTriangle} />
                </Pressable>
                <Text style={styles.playHint}>LANCER L'EXTRAIT</Text>
              </View>
            ) : (
              <View>
                {/* Chrono */}
                <View style={styles.timerWrap}>
                  <Text style={[styles.timerNumber, timeLeft <= 5 && { color: colors.pink }]}>{timeLeft}</Text>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${(timeLeft / QUESTION_S) * 100}%`,
                          backgroundColor: timeLeft <= 5 ? colors.pink : colors.green,
                        },
                      ]}
                    />
                  </View>
                </View>

                <Text style={styles.instruction}>
                  {myAnswer === 'wrong'
                    ? 'Raté — attends la révélation'
                    : myAnswer === 'correct'
                      ? 'Bonne réponse !'
                      : 'Tape la bonne proposition'}
                </Text>

                <View style={styles.choices}>
                  {round.choices.map((choice, i) => (
                    <Pressable
                      key={`${choice.id}-${i}`}
                      style={({ pressed }) => [styles.choiceCard, answerLocked && styles.choiceLocked, pressed && styles.cardPressed]}
                      onPress={() => handleBuzz(choice)}
                      disabled={answerLocked}
                    >
                      <Text style={styles.choiceNumber}>{String(i + 1).padStart(2, '0')}</Text>
                      <Text style={styles.choiceTitle} numberOfLines={2}>{choice.title}</Text>
                      {!hideSubtitle && <Text style={styles.choiceArtist} numberOfLines={1}>{choice.artist?.name}</Text>}
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </View>
        )}

        {/* PHASE REVEAL */}
        {room.status === 'playing' && room.round_revealed && result && (
          <View>
            <RevealBlock result={result} />
            <View style={{ marginTop: spacing.xl }}>
              {isHost ? (
                <Pressable style={({ pressed }) => [styles.cta, pressed && styles.cardPressed]} onPress={handleNext}>
                  <Text style={styles.ctaLabel}>{result.is_last ? 'Voir le classement' : 'Manche suivante'}</Text>
                </Pressable>
              ) : (
                <Text style={styles.waitHint}>En attente — l'hôte continue…</Text>
              )}
            </View>
          </View>
        )}

        {/* PHASE FINISHED — podium */}
        {room.status === 'finished' && (
          <View>
            <Text style={[styles.kicker, { color: colors.green, marginBottom: spacing.sm }]}>PARTIE TERMINÉE</Text>
            <Text style={styles.podiumTitle}>
              Le <Text style={{ color: colors.green }}>podium.</Text>
            </Text>
            <View style={styles.podiumList}>
              {ranked.map((p, i) => (
                <View key={p.id} style={styles.podiumRow}>
                  <Text style={[styles.podiumRank, i === 0 && { color: colors.green }]}>{i + 1}</Text>
                  <Text style={[styles.podiumName, i === 0 && { color: colors.green }]} numberOfLines={1}>{p.username}</Text>
                  <Text style={[styles.podiumScore, i === 0 && { color: colors.green }]}>{p.score}</Text>
                </View>
              ))}
            </View>
            <View style={{ marginTop: spacing.xl, gap: spacing.md }}>
              {isHost ? (
                <Pressable style={({ pressed }) => [styles.cta, pressed && styles.cardPressed]} onPress={handleReplay}>
                  <Text style={styles.ctaLabel}>Rejouer</Text>
                </Pressable>
              ) : (
                <Text style={styles.waitHint}>En attente — l'hôte peut relancer une partie…</Text>
              )}
              <Pressable onPress={handleExit} hitSlop={8}>
                <Text style={styles.leaveLink}>Quitter le salon</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Scoreboard live (sauf en fin de partie où le podium suffit) */}
        {room.status !== 'finished' && players.length > 0 && (
          <View style={styles.scoreboard}>
            <Text style={styles.scoreboardLabel}>SCORES EN DIRECT</Text>
            {ranked.map((p, i) => (
              <View key={p.id} style={[styles.scoreRow, user && p.user_id === user.id && styles.scoreRowMe]}>
                <Text style={styles.scoreRank}>{i + 1}</Text>
                <Text style={styles.scoreName} numberOfLines={1}>{p.username}</Text>
                <Text style={styles.scoreValue}>{p.score}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  )
}

/* ----- Bloc centré (préparation / erreur) ----- */
function CenteredBlock({ title, subtitle }) {
  return (
    <View style={styles.centered}>
      <ActivityIndicator color={colors.purple} size="large" />
      <Text style={styles.centeredTitle}>
        {title}
        <Text style={{ color: colors.purple }}>.</Text>
      </Text>
      <Text style={styles.centeredSubtitle}>{subtitle}</Text>
    </View>
  )
}

/* ----- Bloc de révélation ----- */
function RevealBlock({ result }) {
  const track = result.correct || {}
  const cover = track.album?.cover_big || track.album?.cover_medium
  return (
    <View style={styles.reveal}>
      {cover ? <Image source={{ uri: cover }} style={styles.cover} /> : null}
      <Text style={[styles.revealLabel, { color: result.winner_username ? colors.green : colors.pink }]}>
        {result.winner_username ? `Trouvé par ${result.winner_username}` : "Personne n'a trouvé"}
      </Text>
      <Text style={styles.revealTitle}>{track.title}</Text>
      <Text style={styles.revealArtist}>par {track.artist?.name}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.lg },
  scrollBody: { paddingBottom: spacing.xl, flexGrow: 1 },

  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: spacing.lg },
  kicker: { ...typography.kicker, color: colors.textTertiary },
  backLabel: { ...typography.label, color: colors.textSecondary },
  roundNumber: { ...typography.title, fontSize: 36, color: colors.text, marginTop: spacing.xs },
  roundTotal: { color: colors.textTertiary, fontSize: 20 },

  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xxl },
  playButton: { width: 150, height: 150, borderRadius: radii.full, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  playTriangle: {
    marginLeft: 8, width: 0, height: 0,
    borderTopWidth: 22, borderBottomWidth: 22, borderLeftWidth: 36,
    borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: colors.bg,
  },
  playHint: { ...typography.kicker, color: colors.textTertiary, marginTop: spacing.lg },

  timerWrap: { alignItems: 'center', marginBottom: spacing.xl },
  timerNumber: { fontSize: 72, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  progressTrack: { width: '100%', height: 4, borderRadius: radii.full, backgroundColor: colors.elevated, marginTop: spacing.md, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radii.full },

  instruction: { ...typography.heading, fontSize: 20, color: colors.text, textAlign: 'center', marginBottom: spacing.lg },
  choices: { gap: spacing.md },
  choiceCard: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, borderRadius: radii.lg, padding: spacing.lg, minHeight: 80, justifyContent: 'center', overflow: 'hidden' },
  choiceLocked: { opacity: 0.5 },
  choiceNumber: { position: 'absolute', right: spacing.md, bottom: -10, fontSize: 64, fontStyle: 'italic', color: 'rgba(255,255,255,0.05)', fontWeight: '700' },
  choiceTitle: { ...typography.heading, fontSize: 18, color: colors.text },
  choiceArtist: { ...typography.body, fontSize: 14, color: colors.textSecondary, marginTop: 2 },
  cardPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },

  reveal: { alignItems: 'center', paddingTop: spacing.md },
  cover: { width: 200, height: 200, borderRadius: radii.lg, marginBottom: spacing.lg, backgroundColor: colors.elevated },
  revealLabel: { ...typography.kicker },
  revealTitle: { ...typography.title, fontSize: 30, color: colors.text, textAlign: 'center', marginTop: spacing.sm },
  revealArtist: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },

  podiumTitle: { ...typography.title, fontSize: 44, color: colors.text, marginBottom: spacing.lg },
  podiumList: { gap: spacing.sm },
  podiumRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: spacing.md },
  podiumRank: { fontStyle: 'italic', fontSize: 22, color: colors.text, width: 32 },
  podiumName: { ...typography.heading, fontSize: 20, color: colors.text, flex: 1 },
  podiumScore: { ...typography.heading, fontSize: 20, color: colors.text, fontVariant: ['tabular-nums'] },

  cta: { backgroundColor: colors.green, borderRadius: radii.full, paddingVertical: spacing.md + 2, alignItems: 'center' },
  ctaLabel: { ...typography.label, fontSize: 16, color: colors.bg },
  waitHint: { fontSize: 13, color: colors.textTertiary, textAlign: 'center' },
  leaveLink: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', textDecorationLine: 'underline' },

  scoreboard: { marginTop: spacing.xxl, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.lg },
  scoreboardLabel: { fontSize: 10, letterSpacing: 3, color: colors.textTertiary, fontWeight: '600', marginBottom: spacing.md },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radii.sm },
  scoreRowMe: { backgroundColor: 'rgba(255,255,255,0.04)' },
  scoreRank: { fontStyle: 'italic', color: colors.purple, fontSize: 14, width: 20 },
  scoreName: { flex: 1, color: colors.text, fontWeight: '500' },
  scoreValue: { color: colors.text, fontWeight: '700', fontVariant: ['tabular-nums'] },

  centered: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xxxl, gap: spacing.md },
  centeredTitle: { ...typography.title, fontSize: 36, color: colors.text, marginTop: spacing.md },
  centeredSubtitle: { ...typography.body, color: colors.textSecondary, textAlign: 'center', maxWidth: 300, lineHeight: 22 },
})
