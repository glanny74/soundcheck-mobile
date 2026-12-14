/*
  Boucle de jeu EN LIGNE — chacun sur son téléphone (route « /online/game »).
  ---------------------------------------------------------------------------
  Porté de OnlineGame.jsx (web), adapté à React Native + expo-audio. Le web et
  le mobile partagent le même back-end Supabase et le MÊME protocole temps réel :
  un joueur web et un joueur mobile peuvent jouer dans le même salon.

  Tous les signaux live viennent de la table `rooms` (manche en cours, manche
  révélée, statut), lue en temps réel. Le scoring est tranché côté serveur.

  Lecture SYNCHRONISÉE (comme le web) :
   - chaque joueur cale son horloge sur celle de l'hôte (ping / pong) ;
   - à l'arrivée d'une manche, l'extrait est chargé et chacun annonce « prêt » ;
   - le premier qui appuie sur « Lancer l'extrait » attend que tous soient prêts
     (8 s max), puis annonce un départ commun `startAt` (heure de l'hôte) un peu
     plus tard, selon la lenteur du réseau ;
   - chacun démarre l'extrait à cet instant ; le chrono part quand le son SORT
     sur l'appareil (un extrait encore en chargement ne coûte pas de temps).
  Différence mobile : en natif, pas de restriction d'autoplay, donc pas
  d'étape « Activer le son ».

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

const SAMPLE_S = 8
const SAMPLE_MS = SAMPLE_S * 1000
const QUESTION_S = 15
// Mêmes réglages que le web (OnlineGame.jsx) : délai entre l'appui et le
// départ commun, adapté au réseau mesuré, dans ces bornes.
const LEAD_MIN_MS = 600
const LEAD_MAX_MS = 2500
// Attente maximale que l'extrait soit prêt chez tous avant le départ.
const READY_TIMEOUT_MS = 8000
// Au-delà de ce retard sur le départ commun, on joue l'extrait en entier
// (décalé) plutôt que d'en perdre le début.
const LATE_RESTART_MS = 1500
// Écart toléré entre la lecture de l'appareil et la position commune.
const DRIFT_TOLERANCE_S = 0.25
// Calage d'horloge : rafale à la connexion puis une mesure régulière.
const CLOCK_PINGS = 6
const CLOCK_PING_INTERVAL_MS = 5000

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
  const [waitingOthers, setWaitingOthers] = useState(false) // départ en attente des autres
  // Son de la manche : 'idle' | 'loading' | 'ready' (départ imminent) | 'live'
  const [soundStatus, setSoundStatus] = useState('idle')
  const [timeLeft, setTimeLeft] = useState(QUESTION_S)
  const [prepError, setPrepError] = useState('')

  const playerId = user?.id ?? null
  const isHost = !!playerId && !!room && room.host_id === playerId

  // Refs « valeur la plus récente » pour les handlers asynchrones / Realtime.
  const roomRef = useRef(room)
  const playersRef = useRef(players)
  roomRef.current = room
  playersRef.current = players

  const roundRef = useRef(null) // manche chargée (géré à la main, comme le web)
  const hasPlayedRef = useRef(false)
  const sampleTimerRef = useRef(null)
  const startTimerRef = useRef(null)
  const alignTimerRef = useRef(null)
  const countdownRef = useRef(null)
  const preparedRef = useRef(false)
  const savedRef = useRef(false)
  const gameStartedRef = useRef(false)
  const navigatedRef = useRef(false)
  const sendPlayRef = useRef(null)
  const sendClockRef = useRef(null)
  const onPlayRef = useRef(() => {})
  const onClockRef = useRef(() => {})
  const onReadyRef = useRef(() => {})
  const loadRoundRef = useRef(() => {})
  const deadlineRef = useRef(0) // fin du chrono (timestamp local), 0 = pas lancé
  const lastTickRef = useRef(QUESTION_S)
  const answeredRef = useRef(false)
  const playbackRef = useRef(null) // départ programmé : { round, startAt (heure hôte) }
  const pendingPlayRef = useRef(null) // dernier départ annoncé par un autre joueur
  const waitingRef = useRef(false)
  const loadedUrlRef = useRef(null) // extrait chargé dans le lecteur
  const soundStartRef = useRef(0) // instant local où l'extrait démarre ici
  const audioPlanRef = useRef(null) // (hôte) fichiers audio de la partie, pour le web
  // Écart entre l'horloge de l'hôte et la nôtre (ms), et trajet de la mesure retenue.
  const clockOffsetRef = useRef(0)
  const clockRoundTripRef = useRef(Infinity)
  const roundTripsRef = useRef([])
  // Joueurs dont l'extrait est prêt : Map(round → Map(userId → aller-retour))
  const readyRef = useRef(new Map())

  const hostNow = () => Date.now() + clockOffsetRef.current
  const toLocalTime = (hostTime) => hostTime - clockOffsetRef.current

  function myRoundTrip() {
    const samples = [...roundTripsRef.current].sort((a, b) => a - b)
    return samples.length ? samples[samples.length >> 1] : null
  }

  function clearTimers() {
    clearTimeout(sampleTimerRef.current)
    clearTimeout(startTimerRef.current)
    clearInterval(alignTimerRef.current)
    clearInterval(countdownRef.current)
  }

  function stopSample() {
    clearTimeout(startTimerRef.current)
    clearInterval(alignTimerRef.current)
    try {
      player.pause()
    } catch {}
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

    const { unsubscribe, sendPlay, sendClock } = subscribeToRoom(roomId, {
      onRoom: (r) => {
        setRoom(r)
        setCtxRoom(r)
      },
      onPlayers: setPlayers,
      onPlay: (payload) => onPlayRef.current(payload),
      onClock: (payload) => onClockRef.current(payload),
      onReady: () => onReadyRef.current(),
    })
    sendPlayRef.current = sendPlay
    sendClockRef.current = sendClock

    // Filet de sécurité : resync si un événement Realtime est manqué (veille
    // d'écran, réseau mobile instable…). Sans effet quand tout est déjà à jour.
    const pollId = setInterval(() => {
      fetchRoom(roomId)
        .then((r) => {
          if (!r) return
          setRoom(r)
          // Manche en cours pas (ou mal) chargée ici : on retente.
          if (
            r.status === 'playing' &&
            !r.round_revealed &&
            roundRef.current?.round_number !== r.current_round
          ) {
            loadRoundRef.current(r.current_round)
          }
          // Chrono écoulé mais manche toujours ouverte : on redemande la
          // clôture (le serveur refuse tant que le temps n'est pas écoulé).
          if (
            r.status === 'playing' &&
            !r.round_revealed &&
            deadlineRef.current &&
            Date.now() > deadlineRef.current
          ) {
            endRoundTimeout(roomId).catch(() => {})
          }
        })
        .catch(() => {})
      fetchPlayers(roomId).then(setPlayers).catch(() => {})
    }, 4000)

    // Calage d'horloge continu (les joueurs, pas l'hôte : il est la référence).
    const clockId = setInterval(() => onReadyRef.current(1), CLOCK_PING_INTERVAL_MS)

    // L'hôte qui arrive avec une config construit les questions et lance.
    if (hostConfig && !preparedRef.current) {
      preparedRef.current = true
      ;(async () => {
        try {
          const questions = await buildOnlineQuestions(hostConfig)
          await startGame(roomId, hostConfig, questions)
          setHostConfig(null) // config consommée
          // Les joueurs web téléchargent les extraits à l'avance avec cette liste.
          audioPlanRef.current = questions.map((q) => q.audio)
          sendAudioPlan()
        } catch (err) {
          setPrepError(err.message || 'Impossible de lancer la partie.')
        }
      })()
    }

    return () => {
      unsubscribe()
      clearInterval(pollId)
      clearInterval(clockId)
      clearTimers()
      stopSample()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // --- Réagit aux changements d'état du salon ---
  useEffect(() => {
    if (!room) return

    if (room.status === 'finished') {
      clearTimers()
      stopSample()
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
        stopSample()
        router.replace('/online/lobby')
      }
      return
    }

    if (room.status !== 'playing') return
    gameStartedRef.current = true

    if (room.round_revealed) {
      // Reveal : stop audio/chrono + bonne réponse + gagnant + scores.
      clearTimers()
      deadlineRef.current = 0
      stopSample()
      getRoundResult(room.id)
        .then((res) => {
          if (!res) return
          setResult(res)
          if (res.winner_user_id === playerId) playCorrect()
          else if (!res.winner_user_id) playWrong()
        })
        .catch(() => {})
    } else {
      // Nouvelle manche : on oublie l'ancienne (extrait compris) AVANT de
      // charger la nouvelle, pour ne jamais relancer l'ancien son.
      clearTimers()
      stopSample()
      deadlineRef.current = 0
      playbackRef.current = null
      answeredRef.current = false
      hasPlayedRef.current = false
      lastTickRef.current = QUESTION_S
      roundRef.current = null
      setRound(null)
      setResult(null)
      setMyAnswer(null)
      setHasPlayed(false)
      setSoundStatus('idle')
      setTimeLeft(QUESTION_S)
      loadRound(room.current_round)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.status, room?.current_round, room?.round_revealed])

  // Charge la manche (choix + audio) puis annonce « prêt » une fois l'extrait
  // chargé dans le lecteur. En cas d'échec, le poll de 4 s retente.
  function loadRound(roundNumber) {
    const roomId = roomRef.current?.id
    if (!roomId) return
    getRound(roomId)
      .then((r) => {
        if (!r || r.round_number !== roundNumber) return
        if (roundRef.current?.round_number === roundNumber) return
        roundRef.current = r
        setRound(r)
        if (r.audio) {
          loadedUrlRef.current = r.audio
          try {
            player.replace(r.audio)
          } catch {}
          // Prêt (ou en échec : inutile de faire attendre les autres).
          waitLoaded(r.audio).then(() => announceReady(roundNumber))
        } else {
          announceReady(roundNumber)
        }
        // Un joueur a lancé l'extrait pendant qu'on chargeait : on le rejoint.
        const pending = pendingPlayRef.current
        if (pending && pending.round === roundNumber) schedulePlayback(pending.startAt)
      })
      .catch(() => {})
  }
  loadRoundRef.current = loadRound

  // Résout à true quand l'extrait `url` est chargé dans le lecteur, à false
  // au bout du délai ou si un autre extrait l'a remplacé.
  function waitLoaded(url, timeoutMs = READY_TIMEOUT_MS) {
    return new Promise((resolve) => {
      const deadline = Date.now() + timeoutMs
      const check = () => {
        if (loadedUrlRef.current !== url) return resolve(false)
        let loaded = false
        try {
          loaded = player.isLoaded
        } catch {}
        if (loaded) resolve(true)
        else if (Date.now() > deadline) resolve(false)
        else setTimeout(check, 100)
      }
      check()
    })
  }

  // (Hôte) diffuse la liste des fichiers audio de la partie.
  function sendAudioPlan() {
    if (!audioPlanRef.current || !sendClockRef.current) return
    if (roomRef.current?.host_id !== playerId) return
    sendClockRef.current({ type: 'plan', audios: audioPlanRef.current })
  }

  // Chrono recalculé depuis une ÉCHÉANCE absolue (départ du son + 15 s) :
  // un timer ralenti (appli en arrière-plan) ne le fait pas dériver.
  function beginCountdown(deadline) {
    clearInterval(countdownRef.current)
    deadlineRef.current = deadline
    lastTickRef.current = QUESTION_S
    countdownRef.current = setInterval(() => {
      const left = Math.min(
        QUESTION_S,
        Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000))
      )
      // Le tic-tac s'arrête dès qu'on a répondu.
      if (left > 0 && left !== lastTickRef.current && !answeredRef.current) {
        playTick(left <= 5)
      }
      lastTickRef.current = left
      setTimeLeft(left)
      if (left === 0) {
        clearInterval(countdownRef.current)
        // N'importe quel joueur peut clore la manche (le serveur vérifie).
        if (roomRef.current) endRoundTimeout(roomRef.current.id).catch(() => {})
      }
    }, 250)
  }

  // Programme le départ commun `startAt` (heure de l'hôte) sur cet appareil.
  function schedulePlayback(startAt) {
    const r = roundRef.current
    if (!r || roomRef.current?.round_revealed) return
    // Deux joueurs ont appuyé presque en même temps : le départ le plus tôt gagne.
    const current = playbackRef.current
    if (current && current.round === r.round_number && current.startAt <= startAt) return
    const playback = { round: r.round_number, startAt }
    playbackRef.current = playback
    hasPlayedRef.current = true
    setHasPlayed(true)
    setSoundStatus('loading')
    playCurrent(playback)
  }

  // Instant local où l'extrait démarre : le départ commun, ou tout de suite
  // s'il est déjà trop loin (extrait arrivé en retard).
  function soundStartFor(playback) {
    const commonStart = toLocalTime(playback.startAt)
    return Date.now() - commonStart > LATE_RESTART_MS ? Date.now() + 100 : commonStart
  }

  // Le chrono et la fin de l'extrait partent du moment où le son SORT ici.
  async function playCurrent(playback) {
    const r = roundRef.current
    if (!r || playback.round !== r.round_number) return
    if (r.audio) await waitLoaded(r.audio) // en retard : on tente quand même
    if (playbackRef.current !== playback) return // départ remplacé entre-temps

    const soundStart = soundStartFor(playback)
    soundStartRef.current = soundStart
    setSoundStatus('ready')

    clearTimeout(startTimerRef.current)
    startTimerRef.current = setTimeout(() => {
      if (playbackRef.current !== playback) return
      if (r.audio) {
        try {
          // Léger retard (minuterie, chargement) : on rattrape la position commune.
          const offset = (Date.now() - soundStart) / 1000
          if (offset > DRIFT_TOLERANCE_S) player.seekTo(offset)
          player.play()
        } catch {}
        startAlign(playback)
      }
      setSoundStatus('live')
      beginCountdown(soundStart + QUESTION_S * 1000)
    }, Math.max(0, soundStart - Date.now()))

    clearTimeout(sampleTimerRef.current)
    sampleTimerRef.current = setTimeout(
      stopSample,
      Math.max(0, soundStart + SAMPLE_MS - Date.now())
    )
  }

  // Recale la lecture si elle s'écarte de la position commune.
  function startAlign(playback) {
    clearInterval(alignTimerRef.current)
    alignTimerRef.current = setInterval(() => {
      if (playbackRef.current !== playback) return clearInterval(alignTimerRef.current)
      const expected = (Date.now() - soundStartRef.current) / 1000
      if (expected >= SAMPLE_S) return clearInterval(alignTimerRef.current)
      try {
        if (!player.playing) return
        if (Math.abs(player.currentTime - expected) > DRIFT_TOLERANCE_S) {
          player.seekTo(expected)
        }
      } catch {}
    }, 500)
  }

  // Tap local sur « Lancer l'extrait » → départ commun annoncé à tous.
  async function handlePlayClick() {
    const r = roundRef.current
    if (!r || playbackRef.current || waitingRef.current) return
    // Quelqu'un a déjà lancé cette manche : on rejoint son départ.
    const pending = pendingPlayRef.current
    if (pending && pending.round === r.round_number) {
      schedulePlayback(pending.startAt)
      return
    }

    // On attend que l'extrait soit prêt chez tout le monde (réseau lent)…
    waitingRef.current = true
    setWaitingOthers(true)
    await waitForPlayersReady(r.round_number)
    waitingRef.current = false
    setWaitingOthers(false)
    // … pendant ce temps, un autre joueur a pu lancer, ou la manche changer.
    if (playbackRef.current || roundRef.current !== r) return

    const startAt = hostNow() + computeLead(r.round_number)
    schedulePlayback(startAt)
    if (sendPlayRef.current) sendPlayRef.current({ round: r.round_number, startAt })
  }

  // Signale aux autres que l'extrait est prêt ici, avec l'aller-retour mesuré.
  function announceReady(roundNumber) {
    markReady(roundNumber, playerId, myRoundTrip())
    if (sendClockRef.current && playerId) {
      sendClockRef.current({ type: 'ready', round: roundNumber, from: playerId, rtt: myRoundTrip() })
    }
  }

  function markReady(roundNumber, userId, roundTrip) {
    if (!userId) return
    if (!readyRef.current.has(roundNumber)) readyRef.current.set(roundNumber, new Map())
    readyRef.current.get(roundNumber).set(userId, roundTrip ?? null)
    for (const key of readyRef.current.keys()) {
      if (key < roundNumber - 1) readyRef.current.delete(key)
    }
  }

  // Résout quand tous les joueurs ont l'extrait prêt, ou au bout du délai.
  function waitForPlayersReady(roundNumber) {
    if (sendClockRef.current) sendClockRef.current({ type: 'ready?', round: roundNumber })
    const allReady = () => {
      const ready = readyRef.current.get(roundNumber)
      return playersRef.current.every((p) => ready?.has(p.user_id))
    }
    return new Promise((resolve) => {
      const deadline = Date.now() + READY_TIMEOUT_MS
      const check = () => {
        if (allReady() || Date.now() > deadline) resolve()
        else setTimeout(check, 100)
      }
      check()
    })
  }

  // Délai avant le départ commun, selon le joueur le plus lent du salon.
  function computeLead(roundNumber) {
    const reported = [...(readyRef.current.get(roundNumber)?.values() ?? [])]
    const roundTrips = [...reported, myRoundTrip()].filter((v) => typeof v === 'number')
    const slowest = roundTrips.length ? Math.max(...roundTrips) : 0
    return Math.min(LEAD_MAX_MS, Math.max(LEAD_MIN_MS, Math.round(slowest * 1.2 + 300)))
  }

  // Signal « départ » d'un autre joueur (réassigné à chaque rendu).
  onPlayRef.current = (payload) => {
    if (!payload || typeof payload.startAt !== 'number') return
    const known = pendingPlayRef.current
    if (!known || known.round !== payload.round || payload.startAt < known.startAt) {
      pendingPlayRef.current = { round: payload.round, startAt: payload.startAt }
    }
    // Manche pas encore chargée ici : loadRound la rejoindra à l'arrivée.
    if (!roundRef.current || roundRef.current.round_number !== payload.round) return
    if (roomRef.current?.round_revealed) return
    schedulePlayback(payload.startAt)
  }

  // Calage d'horloge : l'hôte répond aux « ping » avec son heure ; chaque
  // joueur garde la mesure au trajet le plus court (la plus fiable).
  onClockRef.current = (payload) => {
    if (!payload) return
    if (payload.type === 'ping' && isHost && sendClockRef.current) {
      sendClockRef.current({ type: 'pong', to: payload.from, t0: payload.t0, hostTime: Date.now() })
    } else if (payload.type === 'pong' && payload.to === playerId) {
      const t1 = Date.now()
      const roundTrip = t1 - payload.t0
      roundTripsRef.current = [...roundTripsRef.current.slice(-9), roundTrip]
      if (roundTrip < clockRoundTripRef.current) {
        clockRoundTripRef.current = roundTrip
        clockOffsetRef.current = payload.hostTime - (payload.t0 + t1) / 2
      }
    } else if (payload.type === 'ready') {
      markReady(payload.round, payload.from, payload.rtt)
    } else if (payload.type === 'ready?') {
      // Un joueur va lancer : on lui redit si notre extrait est prêt.
      if (readyRef.current.get(payload.round)?.has(playerId)) announceReady(payload.round)
    } else if (payload.type === 'plan?') {
      // Un joueur web arrivé en cours de route redemande la liste des extraits.
      sendAudioPlan()
    }
    // 'plan' : sert au préchargement côté web ; le mobile charge manche par manche.
  }

  // Mesures d'horloge : une rafale à la connexion, puis une par intervalle.
  onReadyRef.current = (count = CLOCK_PINGS) => {
    if (isHost || !playerId || !sendClockRef.current) return
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        sendClockRef.current?.({ type: 'ping', from: playerId, t0: Date.now() })
      }, i * 300)
    }
  }

  async function handleBuzz(choice) {
    if (myAnswer || room?.round_revealed) return
    setMyAnswer('pending')
    answeredRef.current = true
    try {
      const res = await submitAnswer(room.id, choice.id)
      setMyAnswer(res.is_correct ? 'correct' : 'wrong')
      if (!res.is_correct) playWrong()
    } catch {
      setMyAnswer(null) // ex : « déjà répondu » / « trop tard » — on relâche
      answeredRef.current = false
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
                  disabled={waitingOthers}
                  accessibilityLabel="Lancer l'extrait"
                >
                  {waitingOthers ? (
                    <ActivityIndicator color={colors.bg} size="large" />
                  ) : (
                    <View style={styles.playTriangle} />
                  )}
                </Pressable>
                <Text style={styles.playHint}>
                  {waitingOthers ? 'CHARGEMENT…' : "LANCER L'EXTRAIT"}
                </Text>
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
                  {soundStatus !== 'live' && !myAnswer
                    ? 'Ça arrive…'
                    : myAnswer === 'wrong'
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
