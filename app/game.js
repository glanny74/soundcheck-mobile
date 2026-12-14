/*
  Écran de jeu (route « /game ») — boucle de jeu LOCALE (un seul téléphone).
  ---------------------------------------------------------------------------
  Porté de Game.jsx (web), même flux « V3 » :
    1) ready/buffering : gros bouton play. Au tap, l'extrait se lance.
    2) playing         : l'extrait joue 8 s, les 4 propositions sont tapables,
                         un chrono de 15 s tourne (cercle + barres du logo).
    3) attributing     : « Qui a donné cette réponse ? » → on tape le joueur.
                         Le chrono est figé (« Temps figé »).
    4) reveal          : +10 si correct, pochette + titre. Puis manche suivante.

  Comme le web :
   - le pool de titres vient de services/trackPool (préchargé dès le choix du
     mode), avec un écran de chargement en 2 étapes ;
   - le 1er extrait est préchargé pendant ce chargement, et l'extrait de la
     manche suivante pendant la manche en cours (expo-audio `preload`) ;
   - mode d'emploi affiché à la toute première partie ;
   - en fin de partie, sauvegarde dans l'historique si un compte est connecté.
*/

import { useEffect, useRef, useState } from 'react'
import { View, Text, Image, Pressable, StyleSheet, ScrollView, ActivityIndicator, Animated } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import AsyncStorage from '@react-native-async-storage/async-storage'
import Svg, { Circle } from 'react-native-svg'
import { useAudioPlayer, setAudioModeAsync, preload } from 'expo-audio'
import { colors, fonts, spacing, radii, type } from '../src/theme'
import { useGame } from '../src/contexts/GameContext'
import { useAuth } from '../src/contexts/AuthContext'
import { takeTrackPool } from '../src/services/trackPool'
import { saveGame } from '../src/services/db'
import { buildQuestion, rankPlayers } from '../src/utils/gameLogic'
import { playTick, playCorrect, playWrong } from '../src/utils/sounds'
import * as haptics from '../src/utils/haptics'
import { PLAYER_COLORS, POINTS_PER_CORRECT, QUESTION_TIME_S, SAMPLE_DURATION_S } from '../src/utils/gameRules'
import { BackButton, Button, Label, Serif } from '../src/components/ui'
import { LogoSymbol } from '../src/components/ui/Logo'
import SoundBars from '../src/components/ui/SoundBars'
import { GameOnboarding } from '../src/components/ui/Sheets'

const ONBOARDING_STORAGE_KEY = 'sc_game_onboarded'

// Précharge un extrait, sans jamais bloquer plus de maxWaitMs.
function preloadAudio(src, maxWaitMs = 5000) {
  if (!src) return Promise.resolve()
  return Promise.race([
    preload(src).catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, maxWaitMs)),
  ])
}

export default function GameScreen() {
  const insets = useSafeAreaInsets()
  const { user } = useAuth()
  const { players, config, recordResults } = useGame()

  // Lecteur audio unique, réutilisé d'une manche à l'autre via player.replace().
  const player = useAudioPlayer()

  // ----- état principal -----
  const [phase, setPhase] = useState('loading') // loading | error | ready | buffering | playing | attributing | reveal | finished
  const [loadStep, setLoadStep] = useState(0) // 0 = titres, 1 = 1er extrait
  const [errorMsg, setErrorMsg] = useState('')
  const [questions, setQuestions] = useState([])
  const [roundIndex, setRoundIndex] = useState(0)
  const [question, setQuestion] = useState(null)
  const [scoreboard, setScoreboard] = useState(players)
  const [selectedAnswer, setSelectedAnswer] = useState(null)
  const [attributedPlayer, setAttributedPlayer] = useState(null)
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_S)
  const [lastResult, setLastResult] = useState(null) // correct | wrong | timeout
  const [showOnboarding, setShowOnboarding] = useState(false)

  // ----- refs (timers + garde-fous) -----
  const sampleTimerRef = useRef(null)
  const questionTimerRef = useRef(null)
  const tickTimerRef = useRef(null)
  const bufferFallbackRef = useRef(null)
  const timersStartedRef = useRef(false)
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const startTimeRef = useRef(Date.now())

  // Joue même en mode silencieux (iOS).
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {})
  }, [])

  // Mode d'emploi au tout premier passage.
  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_STORAGE_KEY)
      .then((v) => setShowOnboarding(v !== 'true'))
      .catch(() => {})
  }, [])

  function dismissOnboarding() {
    setShowOnboarding(false)
    AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, 'true').catch(() => {})
  }

  // 1) Pool de titres (préchargé si possible) + toutes les questions.
  useEffect(() => {
    if (!config) {
      router.replace('/')
      return
    }
    let cancelled = false
    async function loadPool() {
      try {
        const pool = await takeTrackPool(config)
        if (cancelled) return
        if (pool.length < 4) {
          setErrorMsg('Pas assez de titres trouvés pour générer une partie. Essaie un autre artiste ou genre.')
          setPhase('error')
          return
        }
        const built = []
        const used = []
        for (let i = 0; i < config.totalRounds; i++) {
          const q = buildQuestion(pool, used)
          if (!q) break
          built.push(q)
          used.push(q.correct.id)
        }
        if (built.length === 0) {
          setErrorMsg('Impossible de générer des questions pour cette partie.')
          setPhase('error')
          return
        }
        setQuestions(built)
        setLoadStep(1)
        // 1er extrait préchargé pendant l'écran de chargement.
        await preloadAudio(built[0]?.correct?.preview)
        if (cancelled) return
        startTimeRef.current = Date.now()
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
  }, [config])

  // 2) Question courante dès qu'on (re)passe en phase ready.
  useEffect(() => {
    if (phase !== 'ready') return
    const q = questions[roundIndex]
    if (!q) {
      finishGame(scoreboard)
      return
    }
    setQuestion(q)
    setSelectedAnswer(null)
    setAttributedPlayer(null)
    setTimeLeft(QUESTION_TIME_S)
    setLastResult(null)
    // Préchargement de l'extrait de la manche suivante.
    preloadAudio(questions[roundIndex + 1]?.correct?.preview)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundIndex, questions])

  // 3) Démarrage réel de la lecture → chronos (sans rogner l'extrait).
  useEffect(() => {
    const sub = player.addListener('playbackStatusUpdate', (status) => {
      if (status.playing && !timersStartedRef.current && phaseRef.current === 'buffering') beginPlayingTimers()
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
        if (next > 0) playTick(next <= 5)
        if (next > 0 && next <= 5) haptics.tick()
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

  function startSample() {
    if (!question) return
    haptics.press()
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
    // Filet de sécurité si la lecture ne démarre jamais.
    bufferFallbackRef.current = setTimeout(beginPlayingTimers, 5000)
  }

  // Chronos : extrait 8 s + question 15 s. Idempotent.
  function beginPlayingTimers() {
    if (timersStartedRef.current) return
    timersStartedRef.current = true
    clearTimeout(bufferFallbackRef.current)
    setPhase('playing')
    sampleTimerRef.current = setTimeout(() => {
      try {
        player.pause()
      } catch {}
    }, SAMPLE_DURATION_S * 1000)
    questionTimerRef.current = setTimeout(handleTimeout, QUESTION_TIME_S * 1000)
  }

  function handleAnswerSelect(track) {
    if (phaseRef.current !== 'playing' || !track) return
    haptics.tap()
    try {
      player.pause()
    } catch {}
    clearAllTimers()
    setSelectedAnswer(track)
    setPhase('attributing')
  }

  function handlePlayerAttribute(p) {
    if (phaseRef.current !== 'attributing' || !selectedAnswer || !question) return
    const isCorrect = selectedAnswer.id === question.correct.id
    setAttributedPlayer(p)
    if (isCorrect) {
      setScoreboard((prev) => prev.map((x) => (x.id === p.id ? { ...x, score: x.score + POINTS_PER_CORRECT } : x)))
      setLastResult('correct')
      playCorrect()
      haptics.success()
    } else {
      setLastResult('wrong')
      playWrong()
      haptics.error()
    }
    revealQuestion()
  }

  function handleTimeout() {
    if (phaseRef.current !== 'playing') return
    setLastResult('timeout')
    playWrong()
    haptics.error()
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
      finishGame(scoreboard)
    } else {
      setRoundIndex(next)
      setPhase('ready')
    }
  }

  // Fin de partie : classement, sauvegarde (comptes uniquement, non
  // bloquante), puis écran des résultats.
  async function finishGame(finalPlayers) {
    if (phaseRef.current === 'finished') return
    setPhase('finished')
    clearAllTimers()
    try {
      player.pause()
    } catch {}

    const ranked = rankPlayers(finalPlayers)
    const winner = ranked[0]?.name || ''
    const duration = Math.round((Date.now() - startTimeRef.current) / 1000)

    if (user) {
      try {
        await saveGame({
          mode: config.mode,
          modeParams: {
            // Uniquement les noms, pour rester léger et indépendant de Deezer
            artists: config.artists?.map((a) => a.name) || null,
            genre: config.genre || null,
            language: config.language || null,
            difficulty: config.difficulty || null,
          },
          rounds: config.totalRounds,
          // Convention : le 1er joueur saisi est le compte connecté.
          players: finalPlayers.map((p, i) => ({ name: p.name, score: p.score, isHost: i === 0 })),
          winner,
          duration,
        })
      } catch (err) {
        console.error('Erreur sauvegarde partie :', err)
      }
    }

    recordResults(ranked)
    router.replace('/results')
  }

  function quitGame() {
    clearAllTimers()
    try {
      player.pause()
    } catch {}
    router.back()
  }

  // =========================== RENDU ===========================

  if (phase === 'loading' || phase === 'finished') {
    return <LoadingScreen step={phase === 'finished' ? 2 : loadStep} />
  }

  if (phase === 'error') {
    return (
      <CenteredMessage
        title="Oups"
        subtitle={errorMsg}
        action={<Button variant="secondary" label="Retour" onPress={() => router.back()} />}
      />
    )
  }

  if (!question) return null

  const isLastRound = roundIndex + 1 >= questions.length
  const hideArtist = config.mode === 'otaku' || config.mode === 'multi'

  return (
    <View style={styles.screen}>
      <GameOnboarding visible={showOnboarding} onDismiss={dismissOnboarding} />

      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.md,
          paddingBottom: insets.bottom + spacing.xl,
          paddingHorizontal: spacing.md,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* En-tête : manche + quitter + logo */}
        <View style={styles.header}>
          <View>
            <Label>Manche</Label>
            <Text style={styles.round}>
              {String(roundIndex + 1).padStart(2, '0')}
              <Serif color={colors.textTertiary} style={{ fontSize: 24 }}>
                {'  /  '}
              </Serif>
              <Text style={{ color: colors.textTertiary }}>{String(questions.length).padStart(2, '0')}</Text>
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <BackButton label="Quitter" icon="close" onPress={quitGame} />
            <LogoSymbol size={30} />
          </View>
        </View>

        {/* Chrono circulaire */}
        <View style={{ alignItems: 'center', marginTop: spacing.lg }}>
          <CircularTimer
            seconds={timeLeft}
            total={QUESTION_TIME_S}
            danger={timeLeft <= 5}
            playing={phase === 'playing'}
            frozen={phase === 'attributing'}
          />
        </View>

        {/* Zone centrale variable */}
        <View style={styles.middle}>
          {(phase === 'ready' || phase === 'buffering') && (
            <View style={{ alignItems: 'center' }}>
              <PlayButton onPress={startSample} loading={phase === 'buffering'} />
              <Label style={{ marginTop: spacing.lg }}>
                {phase === 'buffering' ? 'Chargement…' : 'Appuie pour écouter'}
              </Label>
            </View>
          )}

          {phase === 'playing' && (
            <View style={{ alignItems: 'center' }}>
              <Label style={{ marginBottom: spacing.sm }}>À l'écoute</Label>
              <Text style={styles.prompt}>
                Tape la bonne{' '}
                <Serif color={colors.textSecondary} style={{ fontSize: 28 }}>
                  proposition
                </Serif>
                .
              </Text>
            </View>
          )}

          {phase === 'attributing' && selectedAnswer && (
            <View style={{ alignItems: 'center' }}>
              <Label color={colors.green} style={{ marginBottom: spacing.sm }}>
                Réponse choisie
              </Label>
              <Text style={styles.chosen}>
                {selectedAnswer.title}
                {!hideArtist ? (
                  <Serif color={colors.textTertiary} style={{ fontSize: 22 }}>
                    {' '}
                    — {selectedAnswer.artist.name}
                  </Serif>
                ) : null}
              </Text>
              <Text style={[type.body, { fontSize: 16, marginTop: spacing.md, textAlign: 'center' }]}>
                Qui a <Serif color={colors.text} style={{ fontSize: 18 }}>donné</Serif> cette réponse ?
              </Text>
            </View>
          )}

          {phase === 'reveal' && (
            <RevealLayout track={question.correct} result={lastResult} attributedPlayer={attributedPlayer} />
          )}
        </View>

        {/* Propositions (phase playing) */}
        {phase === 'playing' && (
          <View style={{ gap: 12, marginTop: spacing.lg }}>
            {question.choices.map((track, i) => (
              <ChoiceCard
                key={`${track.id}-${i}`}
                index={i + 1}
                track={track}
                hideSubtitle={hideArtist}
                onPress={() => handleAnswerSelect(track)}
              />
            ))}
          </View>
        )}

        {/* Joueurs (phase attributing) */}
        {phase === 'attributing' && (
          <View style={{ marginTop: spacing.lg }}>
            <Text style={[type.label, { textAlign: 'center', marginBottom: spacing.md }]}>
              Tape sur le <Serif color={colors.textSecondary} style={{ fontSize: 15 }}>joueur</Serif>
            </Text>
            <View style={styles.playersGrid}>
              {players.map((p, i) => (
                <PlayerAttributeCard
                  key={p.id}
                  index={i + 1}
                  player={p}
                  wide={players.length === 1 || (players.length % 2 === 1 && i === players.length - 1)}
                  onPress={() => handlePlayerAttribute(p)}
                />
              ))}
            </View>
          </View>
        )}

        {/* Manche suivante (phase reveal) */}
        {phase === 'reveal' && (
          <Button
            label={isLastRound ? 'Voir les résultats' : 'Manche suivante'}
            onPress={advanceToNext}
            style={{ marginTop: spacing.xl }}
          />
        )}

        <Scoreboard players={scoreboard} attributedId={attributedPlayer?.id} />
      </ScrollView>
    </View>
  )
}

/* ============================================================ */
/* SOUS-COMPOSANTS                                               */
/* ============================================================ */

function CenteredMessage({ title, subtitle, action }) {
  return (
    <View style={styles.centered}>
      <LogoSymbol size={32} />
      <Text style={[type.hero, { fontSize: 44, marginTop: spacing.md, marginBottom: spacing.sm }]}>
        {title}
        <Serif color={colors.green} style={{ fontSize: 44 }}>
          .
        </Serif>
      </Text>
      <Text style={[type.body, { textAlign: 'center', marginBottom: spacing.lg }]}>{subtitle}</Text>
      {action}
    </View>
  )
}

const LOADING_STEPS = ['Recherche des titres', 'Préparation du premier extrait']

function LoadingScreen({ step }) {
  const progress = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(progress, {
      toValue: step === 0 ? 0.45 : step === 1 ? 0.85 : 1,
      duration: 600,
      useNativeDriver: false,
    }).start()
  }, [step, progress])

  return (
    <View style={styles.centered}>
      <LogoSymbol size={40} />
      <Text style={[type.hero, { fontSize: 40, lineHeight: 44, marginTop: spacing.lg, marginBottom: spacing.xl }]}>
        Chargement
        <Serif color={colors.green} style={{ fontSize: 40 }}>
          .
        </Serif>
      </Text>
      <View style={styles.progressTrack}>
        <Animated.View
          style={[
            styles.progressFill,
            { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
          ]}
        />
      </View>
      <View style={{ marginTop: spacing.lg, gap: spacing.sm }}>
        {LOADING_STEPS.map((label, i) => (
          <View key={label} style={styles.loadingStep}>
            <Text style={{ width: 16, color: colors.green, fontSize: 15 }}>{i < step ? '✓' : ''}</Text>
            <Text
              style={{
                fontFamily: fonts.sans400,
                fontSize: 16,
                color: i < step ? colors.textTertiary : i === step ? colors.text : colors.textMuted,
              }}
            >
              {label}
              {i === step ? '…' : ''}
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
}

// Chrono circulaire (cercle SVG, rayon 84) + barres du logo pendant l'écoute.
function CircularTimer({ seconds, total, danger, playing, frozen }) {
  const R = 84
  const C = 2 * Math.PI * R
  const offset = C * (1 - seconds / total)
  const color = frozen ? colors.textTertiary : danger ? colors.danger : colors.green
  const size = 168

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 200 200" style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx="100" cy="100" r={R} stroke="rgba(255,255,255,0.08)" strokeWidth="3" fill="none" />
        <Circle
          cx="100"
          cy="100"
          r={R}
          stroke={color}
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={offset}
        />
      </Svg>
      <View style={styles.timerCenter}>
        {playing ? (
          <SoundBars active height={52} barWidth={8} gap={5} />
        ) : frozen ? (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Serif color={colors.textTertiary} style={{ fontSize: 30, lineHeight: 32 }}>
              ∞
            </Serif>
            <Text style={type.label}>
              Temps <Serif color={colors.textSecondary} style={{ fontSize: 15 }}>figé</Serif>
            </Text>
          </View>
        ) : (
          <Text style={[styles.timerValue, { color: danger ? colors.danger : colors.text }]}>{seconds}</Text>
        )}
      </View>
    </View>
  )
}

function PlayButton({ onPress, loading }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel={loading ? "Chargement de l'extrait" : "Lancer l'extrait"}
      style={({ pressed }) => [styles.playButton, pressed && { transform: [{ scale: 0.96 }] }]}
    >
      {loading ? <ActivityIndicator size="large" color={colors.bg} /> : <View style={styles.playTriangle} />}
    </Pressable>
  )
}

const HEADLINES = {
  correct: { label: 'Bonne réponse', color: colors.green, ending: 'bravo.' },
  wrong: { label: 'Mauvaise réponse', color: colors.danger, ending: 'dommage.' },
  timeout: { label: 'Temps écoulé', color: colors.danger, ending: 'trop tard.' },
}

function RevealLayout({ track, result, attributedPlayer }) {
  const h = HEADLINES[result] || HEADLINES.timeout
  const cover = track.album?.cover_big || track.album?.cover_medium
  return (
    <View style={{ alignItems: 'center', width: '100%' }}>
      {cover ? <Image source={{ uri: cover }} style={styles.cover} /> : null}
      <Text style={[type.label, { color: h.color, marginTop: spacing.lg, marginBottom: spacing.sm }]}>
        {h.label} <Serif style={{ fontSize: 15 }}>{h.ending}</Serif>
      </Text>
      <Text style={styles.revealTitle}>{track.title}</Text>
      <Text style={[type.body, { marginTop: spacing.sm, textAlign: 'center' }]}>
        <Serif style={{ fontSize: 19 }}>par</Serif> {track.artist.name}
      </Text>
      {attributedPlayer && result !== 'timeout' ? (
        <Text style={[type.small, { marginTop: spacing.md }]}>
          <Serif style={{ fontSize: 16 }}>attribuée à</Serif>{' '}
          <Text style={{ fontFamily: fonts.sans500, color: colors.text }}>{attributedPlayer.name}</Text>
          {result === 'correct' ? (
            <Text style={{ fontFamily: fonts.sans600, color: colors.green }}>{`  +${POINTS_PER_CORRECT}`}</Text>
          ) : null}
        </Text>
      ) : null}
    </View>
  )
}

function ChoiceCard({ index, track, onPress, hideSubtitle }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.choice,
        pressed && { borderColor: colors.green, transform: [{ scale: 0.98 }] },
      ]}
    >
      <Text style={[type.label, { marginBottom: 6 }]}>
        Proposition <Serif style={{ fontSize: 15 }}>n°{index}</Serif>
      </Text>
      <Text style={styles.choiceTitle}>{track.title}</Text>
      {!hideSubtitle ? (
        <Text style={styles.choiceArtist} numberOfLines={1}>
          {track.artist.name}
        </Text>
      ) : null}
    </Pressable>
  )
}

function PlayerAttributeCard({ index, player, onPress, wide }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.playerCard,
        wide && { width: '100%' },
        pressed && { backgroundColor: colors.elevated, transform: [{ scale: 0.96 }] },
      ]}
    >
      <Serif color={PLAYER_COLORS[index - 1]} style={{ fontSize: 15 }}>
        P.{String(index).padStart(2, '0')}
      </Serif>
      <Text style={styles.playerName} numberOfLines={2}>
        {player.name}
      </Text>
    </Pressable>
  )
}

// Score qui « compte » jusqu'à sa nouvelle valeur.
function AnimatedNumber({ value }) {
  const [shown, setShown] = useState(value)
  const fromRef = useRef(value)
  useEffect(() => {
    const from = fromRef.current
    if (from === value) return
    const start = Date.now()
    const duration = 600
    let raf
    const frame = () => {
      const t = Math.min(1, (Date.now() - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setShown(Math.round(from + (value - from) * eased))
      if (t < 1) raf = requestAnimationFrame(frame)
      else fromRef.current = value
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <Text>{shown}</Text>
}

function Scoreboard({ players, attributedId }) {
  return (
    <View style={{ marginTop: spacing.xxl }}>
      <View style={styles.scoreHeader}>
        <Text style={type.label}>
          Tableau <Serif color={colors.textSecondary} style={{ fontSize: 15 }}>des scores</Serif>
        </Text>
      </View>
      {players.map((p, i) => {
        const highlighted = p.id === attributedId
        return (
          <View key={p.id} style={[styles.scoreRow, highlighted && styles.scoreRowHighlighted]}>
            <Serif color={colors.green} style={{ fontSize: 15, width: 40 }}>
              P.{String(i + 1).padStart(2, '0')}
            </Serif>
            <Text style={styles.scoreName} numberOfLines={1}>
              {p.name}
            </Text>
            <Text style={styles.scoreValue}>
              <AnimatedNumber value={p.score} />
            </Text>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  centered: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  round: {
    fontFamily: fonts.display700,
    fontSize: 34,
    lineHeight: 38,
    color: colors.text,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  middle: { minHeight: 200, alignItems: 'center', justifyContent: 'center', marginTop: spacing.lg },
  prompt: { fontFamily: fonts.display700, fontSize: 26, color: colors.text, textAlign: 'center' },
  chosen: { fontFamily: fonts.display700, fontSize: 22, color: colors.text, textAlign: 'center' },
  timerCenter: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  timerValue: { fontFamily: fonts.display700, fontSize: 52, fontVariant: ['tabular-nums'] },
  playButton: {
    width: 148,
    height: 148,
    borderRadius: 74,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.green,
    shadowOpacity: 0.45,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  playTriangle: {
    marginLeft: 10,
    width: 0,
    height: 0,
    borderTopWidth: 22,
    borderBottomWidth: 22,
    borderLeftWidth: 34,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: colors.bg,
  },
  cover: { width: 168, height: 168, borderRadius: radii.md, backgroundColor: colors.card },
  revealTitle: {
    fontFamily: fonts.display700,
    fontSize: 32,
    lineHeight: 32,
    letterSpacing: -0.5,
    color: colors.text,
    textAlign: 'center',
  },
  choice: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 18,
    minHeight: 88,
  },
  choiceTitle: { fontFamily: fonts.display600, fontSize: 18, lineHeight: 22, color: colors.text },
  choiceArtist: { fontFamily: fonts.sans400, fontSize: 14, color: colors.textSecondary, marginTop: 4 },
  playersGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  playerCard: {
    width: '47.5%',
    flexGrow: 1,
    minHeight: 104,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: spacing.md,
  },
  playerName: { fontFamily: fonts.display700, fontSize: 20, color: colors.text, textAlign: 'center' },
  scoreHeader: { borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 12, marginBottom: spacing.sm },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  scoreRowHighlighted: { backgroundColor: colors.greenSofter, borderColor: 'rgba(29,185,84,0.5)' },
  scoreName: { flex: 1, fontFamily: fonts.sans500, fontSize: 16, color: colors.text },
  scoreValue: { fontFamily: fonts.display700, fontSize: 20, color: colors.text, fontVariant: ['tabular-nums'] },
  progressTrack: { width: 260, height: 6, borderRadius: 3, backgroundColor: colors.elevated, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3, backgroundColor: colors.green },
  loadingStep: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
})
