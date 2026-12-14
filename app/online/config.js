/*
  Configuration de la partie EN LIGNE par l'HÔTE (route « /online/config »).
  ---------------------------------------------------------------------------
  Comme sur le web, c'est le même écran de choix du mode que le jeu local
  (mêmes cartes, mêmes réglages, manches 10 / 20 / 30, Otaku masqué). À la
  validation, la config part dans OnlineContext et on bascule sur l'écran de
  jeu, qui construit les questions et appelle start_game.
  Les titres se préchargent dès que les réglages sont complets.
*/

import { useEffect, useRef, useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { router } from 'expo-router'
import { colors, spacing, type } from '../../src/theme'
import { useOnline } from '../../src/contexts/OnlineContext'
import { prefetchTrackPool } from '../../src/services/trackPool'
import { PLAYABLE_MODES, ROUNDS_OPTIONS } from '../../src/utils/gameRules'
import { Button, ErrorText, Screen, ScreenHeader, Serif } from '../../src/components/ui'
import {
  ArtistPicker,
  GenrePicker,
  ModeCard,
  RoundsPicker,
  configError,
  useArtistSearch,
} from '../../src/components/ModeConfig'

export default function OnlineConfigScreen() {
  const { room, hostConfig, setHostConfig } = useOnline()
  // « Rejouer » en ligne : la config précédente est pré-sélectionnée.
  const initial = PLAYABLE_MODES.some((m) => m.id === hostConfig?.mode) ? hostConfig : null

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

  // Sécurité : sans salon (rechargement à chaud), on rentre.
  useEffect(() => {
    if (!room) router.replace('/online')
  }, [room])

  const config = {
    mode,
    totalRounds: rounds,
    artists: selectedArtists,
    genre: selectedGenre,
    language: selectedLanguage,
  }
  const incomplete = configError(config)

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
    setHostConfig(config)
    router.replace('/online/game')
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
      <ScreenHeader
        onBack={() => router.replace('/online/lobby')}
        backLabel="Salon"
        right={
          <Text style={type.label}>
            Salon <Serif color={colors.green} style={{ fontSize: 15 }}>{room?.code}</Serif>
          </Text>
        }
      />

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
