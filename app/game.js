/*
  Écran de jeu (route « /game ») — boucle de jeu LOCALE (un seul téléphone).
  ---------------------------------------------------------------------------
  Reprend le flux « V3 » du web, naturellement tactile :

    1) ready/buffering : un gros bouton play. Au tap, l'extrait se charge.
    2) playing         : l'extrait joue 8 s, les 4 propositions sont tapables.
                         Un chrono de 15 s tourne.
    3) attributing     : « Qui a donné cette réponse ? » → on tape le joueur.
                         Le chrono est figé (plus de pression).
    4) reveal          : on évalue, on attribue les points (+10 si correct),
                         on montre la pochette + le titre. Puis manche suivante.

  L'audio passe par expo-audio. Le mode Otaku n'est pas encore porté (service
  AnimeThemes + lecture OGG à traiter à part) : on affiche un message dédié.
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
import { colors, spacing, radii, typography } from '../src/theme'
import { useGame } from '../src/contexts/GameContext'
import {
  getArtistTopTracks,
  getMultiArtistsTracks,
  getTracksByGenre,
  getRandomTracks,
} from '../src/services/deezerApi'
import { buildQuestion, rankPlayers } from '../src/utils/gameLogic'
import { playTick, playCorrect, playWrong } from '../src/utils/sounds'

const SAMPLE_DURATION_MS = 8000
const QUESTION_TIME_MS = 15000
const QUESTION_TIME_S = QUESTION_TIME_MS / 1000
const POINTS_PER_CORRECT = 10

export default function GameScreen() {
  const insets = useSafeAreaInsets()
  const { players, rounds, mode, modeParams, recordResults } = useGame()

  // Lecteur audio unique, réutilisé d'une manche à l'autre via player.replace().
  const player = useAudioPlayer()

  // ----- état principal -----
  const [phase, setPhase] = useState('loading') // loading | error | ready | buffering | playing | attributing | reveal
  const [errorMsg, setErrorMsg] = useState('')
  const [questions, setQuestions] = useState([])
  const [roundIndex, setRoundIndex] = useState(0)
  const [question, setQuestion] = useState(null)
  const [scoreboard, setScoreboard] = useState(players)
  const [selectedAnswer, setSelectedAnswer] = useState(null)
  const [attributedPlayer, setAttributedPlayer] = useState(null)
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_S)
  const [lastResult, setLastResult] = useState(null) // correct | wrong | timeout

  // ----- refs (timers + garde-fous) -----
  const sampleTimerRef = useRef(null)
  const questionTimerRef = useRef(null)
  const tickTimerRef = useRef(null)
  const bufferFallbackRef = useRef(null)
  const timersStartedRef = useRef(false)

  // Configure l'audio pour jouer même si le téléphone est en mode silencieux (iOS).
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {})
  }, [])

  // 1) Chargement du pool de titres + pré-génération des questions.
  useEffect(() => {
    let cancelled = false

    async function loadPool() {
      try {
        // Le mode Otaku n'est pas encore disponible sur mobile.
        if (mode === 'otaku') {
          setErrorMsg('Le mode Otaku arrive bientôt sur mobile.')
          setPhase('error')
          return
        }

        let tracks = []
        if (mode === 'artist') tracks = await getArtistTopTracks(modeParams.artists[0].id)
        else if (mode === 'multi') tracks = await getMultiArtistsTracks(modeParams.artists.map((a) => a.id))
        else if (mode === 'genre') tracks = await getTracksByGenre(modeParams.genre, modeParams.language)
        else if (mode === 'random') tracks = await getRandomTracks()

        // Dédoublonnage par id.
        const unique = Array.from(new Map(tracks.map((t) => [t.id, t])).values())
        if (cancelled) return

        if (unique.length < 4) {
          setErrorMsg('Pas assez de titres pour cette partie. Essaie un autre artiste ou genre.')
          setPhase('error')
          return
        }

        // Pré-génération de toutes les questions (sans répéter les titres).
        const built = []
        const used = []
        for (let i = 0; i < rounds; i++) {
          const q = buildQuestion(unique, used)
          if (!q) break
          built.push(q)
          used.push(q.correct.id)
        }
        if (cancelled) return

        if (built.length === 0) {
          setErrorMsg('Impossible de générer des questions pour cette partie.')
          setPhase('error')
          return
        }

        setQuestions(built)
        setPhase('ready')
      } catch (err) {
        console.error(err)
        if (!cancelled) {
          setErrorMsg('Impossible de charger les titres. Vérifie ta connexion.')
          setPhase('error')
        }
      }
    }

    loadPool()
    return () => {
      cancelled = true
    }
  }, [mode, modeParams, rounds])

  // 2) Prépare la question courante dès qu'on (re)passe en phase ready.
  useEffect(() => {
    if (phase !== 'ready') return
    const q = questions[roundIndex]
    if (!q) {
      finishGame()
      return
    }
    setQuestion(q)
    setSelectedAnswer(null)
    setAttributedPlayer(null)
    setTimeLeft(QUESTION_TIME_S)
    setLastResult(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundIndex, questions])

  // 3) Détecte le démarrage réel de la lecture pour lancer les chronos pile au
  //    bon moment (sinon on rognerait l'extrait avec le temps de chargement).
  useEffect(() => {
    const sub = player.addListener('playbackStatusUpdate', (status) => {
      if (status.playing && !timersStartedRef.current) beginPlayingTimers()
    })
    return () => sub.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player])

  // 4) Tick du chrono pendant la phase playing uniquement.
  useEffect(() => {
    if (phase !== 'playing') return
    tickTimerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        const next = Math.max(0, t - 1)
        // Tic sonore à chaque seconde restante (plus urgent sous les 5 s).
        if (next > 0) playTick(next <= 5)
        return next
      })
    }, 1000)
    return () => clearInterval(tickTimerRef.current)
  }, [phase])

  // 5) Nettoyage au démontage.
  useEffect(() => {
    return () => {
      clearAllTimers()
      try {
        player.pause()
      } catch {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function clearAllTimers() {
    clearTimeout(sampleTimerRef.current)
    clearTimeout(questionTimerRef.current)
    clearInterval(tickTimerRef.current)
    clearTimeout(bufferFallbackRef.current)
  }

  // Tap sur play : on charge et lance l'extrait. Les chronos démarreront quand
  // la lecture commence vraiment (ou via un filet de sécurité de 5 s).
  function startSample() {
    if (!question) return
    timersStartedRef.current = false
    try {
      player.replace(question.correct.preview)
      player.seekTo(0)
      player.play()
    } catch (err) {
      console.warn('Lecture audio impossible :', err)
    }
    setPhase('buffering')
    clearTimeout(bufferFallbackRef.current)
    bufferFallbackRef.current = setTimeout(beginPlayingTimers, 5000)
  }

  // Démarre les chronos (extrait 8 s + question 15 s). Idempotent.
  function beginPlayingTimers() {
    if (timersStartedRef.current) return
    timersStartedRef.current = true
    clearTimeout(bufferFallbackRef.current)
    setPhase('playing')
    sampleTimerRef.current = setTimeout(() => {
      try {
        player.pause()
      } catch {}
    }, SAMPLE_DURATION_MS)
    questionTimerRef.current = setTimeout(handleTimeout, QUESTION_TIME_MS)
  }

  // Phase playing → attributing : on a tapé une proposition.
  function handleAnswerSelect(track) {
    if (phase !== 'playing' || !track) return
    try {
      player.pause()
    } catch {}
    clearAllTimers()
    setSelectedAnswer(track)
    setPhase('attributing')
  }

  // Phase attributing → reveal : on a désigné le joueur.
  function handlePlayerAttribute(playerObj) {
    if (phase !== 'attributing' || !selectedAnswer || !question) return
    const isCorrect = selectedAnswer.id === question.correct.id
    setAttributedPlayer(playerObj)
    if (isCorrect) {
      setScoreboard((prev) =>
        prev.map((p) => (p.id === playerObj.id ? { ...p, score: p.score + POINTS_PER_CORRECT } : p))
      )
      setLastResult('correct')
      playCorrect()
    } else {
      setLastResult('wrong')
      playWrong()
    }
    revealQuestion()
  }

  function handleTimeout() {
    if (phase === 'reveal') return
    setLastResult('timeout')
    playWrong()
    revealQuestion()
  }

  function revealQuestion() {
    clearAllTimers()
    try {
      player.pause()
    } catch {}
    setPhase('reveal')
  }

  function advanceToNext() {
    const next = roundIndex + 1
    if (next >= questions.length) {
      finishGame()
    } else {
      setRoundIndex(next)
      setPhase('ready')
    }
  }

  // Fin de partie : on classe les joueurs, on enregistre dans le contexte, on
  // va aux résultats. (La sauvegarde Supabase viendra avec l'auth mobile.)
  function finishGame() {
    clearAllTimers()
    try {
      player.pause()
    } catch {}
    const ranked = rankPlayers(scoreboard)
    recordResults(ranked)
    router.replace('/results')
  }

  // =========================== RENDU ===========================

  if (phase === 'loading') {
    return <CenteredMessage title="Chargement" subtitle="On prépare ta playlist." />
  }
  if (phase === 'error') {
    return (
      <CenteredMessage
        title="Oups"
        subtitle={errorMsg}
        action={
          <Pressable style={styles.secondaryBtn} onPress={() => router.back()}>
            <Text style={styles.secondaryBtnLabel}>Retour</Text>
          </Pressable>
        }
      />
    )
  }
  if (!question) return null

  const isLastRound = roundIndex + 1 >= questions.length
  const danger = timeLeft <= 5
  // Masque l'artiste pendant les propositions / l'attribution (Otaku + Multi-artistes) ;
  // il est révélé au reveal. En multi, sinon reconnaître la voix rend la manche trop facile.
  const hideSubtitle = mode === 'otaku' || mode === 'multi'

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md }]}>
      {/* En-tête : manche + scoreboard compact */}
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>MANCHE</Text>
          <Text style={styles.roundNumber}>
            {String(roundIndex + 1).padStart(2, '0')}
            <Text style={styles.roundTotal}> / {String(questions.length).padStart(2, '0')}</Text>
          </Text>
        </View>
        <CompactScoreboard players={scoreboard} highlightId={attributedPlayer?.id} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
        {/* Chrono (sauf en reveal) */}
        {phase !== 'reveal' && (
          <View style={styles.timerWrap}>
            {phase === 'attributing' ? (
              <Text style={styles.timerFrozen}>Temps figé</Text>
            ) : (
              <Text style={[styles.timerNumber, danger && { color: colors.pink }]}>{timeLeft}</Text>
            )}
            {/* Barre de progression */}
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${(timeLeft / QUESTION_TIME_S) * 100}%`,
                    backgroundColor: phase === 'attributing' ? colors.textTertiary : danger ? colors.pink : colors.green,
                  },
                ]}
              />
            </View>
          </View>
        )}

        {/* ----- Phase ready / buffering : bouton play ----- */}
        {(phase === 'ready' || phase === 'buffering') && (
          <View style={styles.center}>
            <Pressable
              style={({ pressed }) => [styles.playButton, pressed && { transform: [{ scale: 0.97 }] }]}
              onPress={startSample}
              disabled={phase === 'buffering'}
            >
              {phase === 'buffering' ? (
                <ActivityIndicator color={colors.bg} size="large" />
              ) : (
                <View style={styles.playTriangle} />
              )}
            </Pressable>
            <Text style={styles.playHint}>{phase === 'buffering' ? 'CHARGEMENT…' : 'TAP TO PLAY'}</Text>
          </View>
        )}

        {/* ----- Phase playing : propositions ----- */}
        {phase === 'playing' && (
          <View>
            <Text style={styles.instruction}>Tape la bonne proposition</Text>
            <View style={styles.choices}>
              {question.choices.map((track, i) => (
                <Pressable
                  key={`${track.id}-${i}`}
                  style={({ pressed }) => [styles.choiceCard, pressed && styles.cardPressed]}
                  onPress={() => handleAnswerSelect(track)}
                >
                  <Text style={styles.choiceNumber}>{String(i + 1).padStart(2, '0')}</Text>
                  <Text style={styles.choiceTitle} numberOfLines={2}>{track.title}</Text>
                  {!hideSubtitle && <Text style={styles.choiceArtist} numberOfLines={1}>{track.artist.name}</Text>}
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {/* ----- Phase attributing : choix du joueur ----- */}
        {phase === 'attributing' && selectedAnswer && (
          <View>
            <Text style={styles.answerKicker}>RÉPONSE CHOISIE</Text>
            <Text style={styles.answerTitle}>{selectedAnswer.title}</Text>
            {!hideSubtitle && <Text style={styles.answerArtist}>— {selectedAnswer.artist.name}</Text>}
            <Text style={styles.instruction}>Qui a donné cette réponse ?</Text>
            <View style={styles.players}>
              {players.map((p, i) => (
                <Pressable
                  key={p.id}
                  style={({ pressed }) => [styles.playerCard, pressed && styles.cardPressed]}
                  onPress={() => handlePlayerAttribute(p)}
                >
                  <Text style={styles.playerCardTag}>P.{String(i + 1).padStart(2, '0')}</Text>
                  <Text style={styles.playerCardName} numberOfLines={1}>{p.name}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {/* ----- Phase reveal ----- */}
        {phase === 'reveal' && (
          <RevealLayout
            track={question.correct}
            result={lastResult}
            attributedPlayer={attributedPlayer}
            isLastRound={isLastRound}
            onNext={advanceToNext}
          />
        )}
      </ScrollView>
    </View>
  )
}

/* ----- Message centré (loading / error) ----- */
function CenteredMessage({ title, subtitle, action }) {
  return (
    <View style={styles.centeredScreen}>
      <Text style={styles.kicker}>SOUNDCHECK</Text>
      <Text style={styles.centeredTitle}>
        {title}
        <Text style={{ color: colors.purple }}>.</Text>
      </Text>
      <Text style={styles.centeredSubtitle}>{subtitle}</Text>
      {action}
    </View>
  )
}

/* ----- Scoreboard compact (en-tête) ----- */
function CompactScoreboard({ players, highlightId }) {
  return (
    <View style={styles.compactBoard}>
      {players.map((p) => {
        const active = p.id === highlightId
        return (
          <View key={p.id} style={[styles.compactItem, active && styles.compactItemActive]}>
            <Text style={styles.compactName} numberOfLines={1}>{p.name}</Text>
            <Text style={styles.compactScore}>{p.score}</Text>
          </View>
        )
      })}
    </View>
  )
}

/* ----- Layout de révélation ----- */
function RevealLayout({ track, result, attributedPlayer, isLastRound, onNext }) {
  const headlines = {
    correct: { label: 'Bonne réponse', color: colors.green },
    wrong: { label: 'Mauvaise réponse', color: colors.pink },
    timeout: { label: 'Temps écoulé', color: colors.pink },
  }
  const h = headlines[result] || headlines.timeout
  const cover = track.album?.cover_big || track.album?.cover_medium

  return (
    <View style={styles.reveal}>
      {cover ? <Image source={{ uri: cover }} style={styles.cover} /> : null}
      <Text style={[styles.revealLabel, { color: h.color }]}>{h.label}</Text>
      <Text style={styles.revealTitle}>{track.title}</Text>
      <Text style={styles.revealArtist}>par {track.artist.name}</Text>
      {attributedPlayer && result !== 'timeout' && (
        <Text style={styles.revealAttributed}>
          {attributedPlayer.name}
          {result === 'correct' && <Text style={{ color: colors.green, fontWeight: '700' }}>  +10</Text>}
        </Text>
      )}
      <Pressable style={({ pressed }) => [styles.cta, pressed && styles.cardPressed]} onPress={onNext}>
        <Text style={styles.ctaLabel}>{isLastRound ? 'Voir les résultats' : 'Manche suivante'}</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.lg },
  scrollBody: { paddingBottom: spacing.xl, flexGrow: 1 },

  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: spacing.lg },
  kicker: { ...typography.kicker, color: colors.textTertiary },
  roundNumber: { ...typography.title, fontSize: 36, color: colors.text, marginTop: spacing.xs },
  roundTotal: { color: colors.textTertiary, fontSize: 20 },

  compactBoard: { alignItems: 'flex-end', gap: spacing.xs, maxWidth: 160 },
  compactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.sm,
  },
  compactItemActive: { backgroundColor: colors.green + '26' },
  compactName: { color: colors.textSecondary, fontSize: 13, maxWidth: 90 },
  compactScore: { color: colors.text, fontWeight: '700', fontSize: 15, minWidth: 22, textAlign: 'right' },

  timerWrap: { alignItems: 'center', marginBottom: spacing.xl },
  timerNumber: { fontSize: 72, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  timerFrozen: { fontSize: 18, color: colors.textTertiary, fontStyle: 'italic', height: 72, textAlignVertical: 'center', lineHeight: 72 },
  progressTrack: { width: '100%', height: 4, borderRadius: radii.full, backgroundColor: colors.elevated, marginTop: spacing.md, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radii.full },

  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xl },
  playButton: {
    width: 150,
    height: 150,
    borderRadius: radii.full,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playTriangle: {
    marginLeft: 8,
    width: 0,
    height: 0,
    borderTopWidth: 22,
    borderBottomWidth: 22,
    borderLeftWidth: 36,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: colors.bg,
  },
  playHint: { ...typography.kicker, color: colors.textTertiary, marginTop: spacing.lg },

  instruction: { ...typography.heading, fontSize: 22, color: colors.text, textAlign: 'center', marginBottom: spacing.lg },

  choices: { gap: spacing.md },
  choiceCard: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    minHeight: 80,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  choiceNumber: { position: 'absolute', right: spacing.md, bottom: -10, fontSize: 64, fontStyle: 'italic', color: 'rgba(255,255,255,0.05)', fontWeight: '700' },
  choiceTitle: { ...typography.heading, fontSize: 18, color: colors.text },
  choiceArtist: { ...typography.body, fontSize: 14, color: colors.textSecondary, marginTop: 2 },
  cardPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },

  answerKicker: { ...typography.kicker, color: colors.purple, textAlign: 'center' },
  answerTitle: { ...typography.heading, fontSize: 22, color: colors.text, textAlign: 'center', marginTop: spacing.sm },
  answerArtist: { ...typography.body, color: colors.textTertiary, textAlign: 'center', marginBottom: spacing.lg },

  players: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, justifyContent: 'center' },
  playerCard: {
    width: '47%',
    minHeight: 90,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.md,
  },
  playerCardTag: { fontStyle: 'italic', color: colors.green, fontSize: 13 },
  playerCardName: { ...typography.heading, fontSize: 18, color: colors.text },

  reveal: { alignItems: 'center', paddingTop: spacing.md },
  cover: { width: 200, height: 200, borderRadius: radii.lg, marginBottom: spacing.lg, backgroundColor: colors.elevated },
  revealLabel: { ...typography.kicker },
  revealTitle: { ...typography.title, fontSize: 30, color: colors.text, textAlign: 'center', marginTop: spacing.sm },
  revealArtist: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
  revealAttributed: { ...typography.body, color: colors.text, marginTop: spacing.md },

  cta: { backgroundColor: colors.green, borderRadius: radii.full, paddingVertical: spacing.md + 2, paddingHorizontal: spacing.xxl, alignItems: 'center', marginTop: spacing.xl },
  ctaLabel: { ...typography.label, fontSize: 16, color: colors.bg },

  centeredScreen: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  centeredTitle: { ...typography.title, fontSize: 48, color: colors.text, marginTop: spacing.sm },
  centeredSubtitle: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.md, marginBottom: spacing.lg, maxWidth: 320, lineHeight: 22 },
  secondaryBtn: { borderWidth: 1, borderColor: colors.border, borderRadius: radii.full, paddingVertical: spacing.md, paddingHorizontal: spacing.xl },
  secondaryBtnLabel: { ...typography.label, color: colors.text },
})
