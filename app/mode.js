/*
  Écran « Choisis un mode. » (route « /mode ») — porté de ModeSelect.jsx (web).
  ---------------------------------------------------------------------------
  Étape 2 sur 3 :
   - les modes jouables (Otaku masqué, comme le web : son audio ne se lit pas
     sur téléphone) ;
   - les réglages du mode (artistes, genre + langue) ;
   - le nombre de manches (10 / 20 / 30) ;
   - bouton « Démarrer la partie » collé en bas.
  Dès que les réglages sont complets, les titres se préchargent
  (services/trackPool) pour que la partie démarre sans attente.
  Après « Rejouer », la config précédente est pré-sélectionnée.
*/

import { useEffect, useRef, useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { router } from 'expo-router'
import { colors, spacing, type } from '../src/theme'
import { useGame } from '../src/contexts/GameContext'
import { prefetchTrackPool } from '../src/services/trackPool'
import { PLAYABLE_MODES, ROUNDS_OPTIONS } from '../src/utils/gameRules'
import { Button, ErrorText, Screen, ScreenHeader, Serif } from '../src/components/ui'
import {
  ArtistPicker,
  GenrePicker,
  ModeCard,
  RoundsPicker,
  configError,
  useArtistSearch,
} from '../src/components/ModeConfig'

export default function ModeScreen() {
  const { players, config: initialConfig, startWithConfig } = useGame()
  // (sans joueurs — rechargement à chaud — « Démarrer » renvoie à l'étape 1)
  const initial = PLAYABLE_MODES.some((m) => m.id === initialConfig?.mode) ? initialConfig : null

  const [mode, setMode] = useState(initial?.mode ?? null)
  const [rounds, setRounds] = useState(
    ROUNDS_OPTIONS.includes(initial?.totalRounds) ? initial.totalRounds : ROUNDS_OPTIONS[0]
  )
  const [query, setQuery] = useState('')
  const [selectedArtists, setSelectedArtists] = useState(initial?.artists ?? [])
  const [selectedGenre, setSelectedGenre] = useState(initial?.genre ?? null)
  const [selectedLanguage, setSelectedLanguage] = useState(initial?.language ?? 'all')
  const [error, setError] = useState('')
  const scrollRef = useRef(null)
  const configY = useRef(0)

  const { results, searching, clear } = useArtistSearch(query, mode === 'artist' || mode === 'multi')

  const config = {
    mode,
    totalRounds: rounds,
    artists: selectedArtists,
    genre: selectedGenre,
    language: selectedLanguage,
  }
  const incomplete = configError(config)

  // Préchargement des titres dès que les réglages sont complets (après une
  // courte pause, pour ne pas charger chaque artiste tapé en passant).
  const configKey = JSON.stringify([mode, selectedArtists.map((a) => a.id), selectedGenre, selectedLanguage])
  useEffect(() => {
    if (incomplete) return
    const timer = setTimeout(() => prefetchTrackPool(config), 400)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configKey, incomplete])

  const handleModeChange = (newMode) => {
    if (newMode === mode) return
    setMode(newMode)
    setQuery('')
    clear()
    setSelectedArtists([])
    setSelectedGenre(null)
    setSelectedLanguage('all')
    setError('')
    // On fait défiler jusqu'aux réglages du mode choisi.
    setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, configY.current - spacing.md), animated: true }), 150)
  }

  const handleSelectArtist = (artist) => {
    setQuery('')
    clear()
    if (mode === 'artist') setSelectedArtists([artist])
    else if (!selectedArtists.some((a) => a.id === artist.id)) setSelectedArtists((prev) => [...prev, artist])
  }

  const handleStart = () => {
    if (incomplete) {
      setError(incomplete)
      return
    }
    if (players.length === 0) {
      router.replace('/setup')
      return
    }
    startWithConfig(config)
    router.push('/game')
  }

  return (
    <Screen
      keyboard
      scrollRef={scrollRef}
      footer={
        <>
          {error && incomplete ? <ErrorText>{incomplete}</ErrorText> : null}
          <Button label="Démarrer la partie" onPress={handleStart} />
        </>
      }
    >
      <ScreenHeader onBack={() => router.back()} right="Étape 2 sur 3" />

      <Text style={[type.hero, { fontSize: 46, lineHeight: 46, marginTop: spacing.xl }]}>
        <Serif color={colors.green} style={{ fontSize: 48 }}>
          Choisis
        </Serif>{' '}
        un mode.
      </Text>

      <View style={{ gap: 12, marginTop: spacing.xl }}>
        {PLAYABLE_MODES.map((m) => (
          <ModeCard key={m.id} mode={m} selected={mode === m.id} onPress={() => handleModeChange(m.id)} />
        ))}
      </View>

      {mode ? (
        <View style={styles.config} onLayout={(e) => (configY.current = e.nativeEvent.layout.y)}>
          {(mode === 'artist' || mode === 'multi') && (
            <ArtistPicker
              mode={mode}
              query={query}
              onQueryChange={setQuery}
              results={results}
              searching={searching}
              selected={selectedArtists}
              onSelect={handleSelectArtist}
              onRemove={(id) => setSelectedArtists((prev) => prev.filter((a) => a.id !== id))}
            />
          )}
          {mode === 'genre' && (
            <GenrePicker
              selectedGenre={selectedGenre}
              onSelectGenre={setSelectedGenre}
              selectedLanguage={selectedLanguage}
              onSelectLanguage={setSelectedLanguage}
            />
          )}
          {mode === 'random' && (
            <Text style={[type.body, { fontSize: 16 }]}>
              Aucun réglage : on pioche dans un large éventail de titres populaires.
            </Text>
          )}
        </View>
      ) : null}

      <View style={{ marginTop: spacing.xl }}>
        <RoundsPicker options={ROUNDS_OPTIONS} value={rounds} onChange={setRounds} />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  config: {
    marginTop: spacing.xl,
    paddingTop: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
})
