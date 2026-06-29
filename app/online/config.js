/*
  Configuration de la partie EN LIGNE par l'HÔTE (route « /online/config »).
  ---------------------------------------------------------------------------
  Équivalent mobile du « ModeSelect en contexte en ligne » du web. L'hôte choisit
  le nombre de manches PUIS le mode (et ses paramètres). À la validation, on
  enregistre la config dans OnlineContext et on bascule sur l'écran de jeu, qui
  construira les questions (Deezer) et appellera start_game.

  Différence avec l'écran /mode local : ici les manches sont choisies ICI (pas
  d'étape setup en ligne), et le mode Otaku est ABSENT (audio OGG non lu par iOS,
  cf. limites du projet) — on ne propose que artist / multi / genre / random.
*/

import { useEffect, useState } from 'react'
import {
  View,
  Text,
  TextInput,
  Image,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { colors, spacing, radii, typography } from '../../src/theme'
import { useOnline } from '../../src/contexts/OnlineContext'
import { searchArtist, AVAILABLE_GENRES, AVAILABLE_LANGUAGES } from '../../src/services/deezerApi'

// Quatre modes en ligne (Otaku exclu sur mobile).
const MODES = [
  { id: 'artist', number: '01', label: 'Artiste solo', description: "Tous les titres d'un seul artiste.", accent: colors.purple },
  { id: 'multi', number: '02', label: 'Multi-artistes', description: 'Mélange plusieurs catalogues.', accent: colors.blue },
  { id: 'genre', number: '03', label: 'Par genre', description: 'Un style musical, une langue.', accent: colors.pink },
  { id: 'random', number: '04', label: 'Aléatoire', description: 'Surprise totale.', accent: colors.green },
]

const ROUNDS_OPTIONS = [5, 10, 15]

export default function OnlineConfigScreen() {
  const insets = useSafeAreaInsets()
  const { room, setHostConfig } = useOnline()

  const [rounds, setRounds] = useState(10)
  const [mode, setMode] = useState(null)
  const [query, setQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [selectedArtists, setSelectedArtists] = useState([])
  const [selectedGenre, setSelectedGenre] = useState(null)
  const [selectedLanguage, setSelectedLanguage] = useState('all')
  const [error, setError] = useState('')

  const current = MODES.find((m) => m.id === mode)
  const accent = current?.accent ?? colors.green

  // Sécurité : sans salon (rechargement à chaud), on rentre.
  useEffect(() => {
    if (!room) router.replace('/online')
  }, [room])

  // Recherche d'artiste avec debounce de 350 ms (modes artist et multi).
  useEffect(() => {
    if (mode !== 'artist' && mode !== 'multi') return
    if (!query.trim()) {
      setSearchResults([])
      return
    }
    setSearching(true)
    const timer = setTimeout(async () => {
      try {
        setSearchResults(await searchArtist(query))
      } catch (err) {
        console.error('Erreur recherche artiste :', err)
        setSearchResults([])
      } finally {
        setSearching(false)
      }
    }, 350)
    return () => clearTimeout(timer)
  }, [query, mode])

  const handleModeChange = (newMode) => {
    setMode(newMode)
    setQuery('')
    setSearchResults([])
    setSelectedArtists([])
    setSelectedGenre(null)
    setSelectedLanguage('all')
    setError('')
  }

  const handleSelectArtist = (artist) => {
    setQuery('')
    setSearchResults([])
    if (mode === 'artist') {
      setSelectedArtists([artist])
    } else if (mode === 'multi') {
      if (selectedArtists.some((a) => a.id === artist.id)) return
      setSelectedArtists((prev) => [...prev, artist])
    }
  }

  const handleRemoveArtist = (id) => {
    setSelectedArtists((prev) => prev.filter((a) => a.id !== id))
  }

  const handleStart = () => {
    if (!mode) return setError('Choisis un mode de jeu.')
    if (mode === 'artist' && selectedArtists.length !== 1) return setError('Choisis un artiste pour ce mode.')
    if (mode === 'multi' && selectedArtists.length < 2) return setError('Sélectionne au moins 2 artistes.')
    if (mode === 'genre' && !selectedGenre) return setError('Choisis un genre.')

    // La config part dans OnlineContext ; l'écran de jeu construit la partie.
    setHostConfig({
      mode,
      artists: selectedArtists,
      genre: selectedGenre,
      language: selectedLanguage,
      totalRounds: rounds,
    })
    router.replace('/online/game')
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.container, { paddingTop: insets.top + spacing.md }]}>
        {/* En-tête */}
        <View style={styles.header}>
          <Pressable onPress={() => router.replace('/online/lobby')} hitSlop={12}>
            <Text style={styles.backLabel}>‹ Lobby</Text>
          </Pressable>
          <Text style={styles.kicker}>PARTIE EN LIGNE</Text>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: spacing.xxl }}
        >
          <Text style={styles.title}>
            Configure la <Text style={{ color: colors.green }}>partie.</Text>
          </Text>

          {/* Nombre de manches */}
          <Text style={styles.sectionLabel}>NOMBRE DE MANCHES</Text>
          <View style={styles.chipsWrap}>
            {ROUNDS_OPTIONS.map((r) => (
              <Chip key={r} label={`${r}`} active={rounds === r} accent={colors.green} onPress={() => setRounds(r)} />
            ))}
          </View>

          {/* Modes */}
          <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>MODE DE JEU</Text>
          <View style={styles.modeList}>
            {MODES.map((m) => (
              <ModeCard key={m.id} mode={m} selected={mode === m.id} onPress={() => handleModeChange(m.id)} />
            ))}
          </View>

          {/* Configuration du mode sélectionné */}
          {mode ? (
            <View style={[styles.configBlock, { borderTopColor: accent }]}>
              {(mode === 'artist' || mode === 'multi') && (
                <ArtistPicker
                  multi={mode === 'multi'}
                  query={query}
                  onQueryChange={setQuery}
                  results={searchResults}
                  searching={searching}
                  selected={selectedArtists}
                  onSelect={handleSelectArtist}
                  onRemove={handleRemoveArtist}
                  accent={accent}
                />
              )}

              {mode === 'genre' && (
                <GenrePicker
                  selectedGenre={selectedGenre}
                  onSelectGenre={setSelectedGenre}
                  selectedLanguage={selectedLanguage}
                  onSelectLanguage={setSelectedLanguage}
                  accent={accent}
                />
              )}

              {mode === 'random' && (
                <Text style={styles.helper}>
                  Aucun paramètre. On pioche dans un large éventail de titres populaires.
                </Text>
              )}
            </View>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>

        {/* Bouton lancer */}
        <Pressable
          style={({ pressed }) => [
            styles.cta,
            { backgroundColor: accent, marginBottom: insets.bottom + spacing.md },
            pressed && styles.ctaPressed,
          ]}
          onPress={handleStart}
        >
          <Text style={styles.ctaLabel}>Lancer la partie</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  )
}

/* ----- Carte de mode ----- */
function ModeCard({ mode, selected, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.modeCard,
        selected
          ? { borderColor: mode.accent, backgroundColor: mode.accent + '14' }
          : { borderColor: colors.border, backgroundColor: colors.card },
      ]}
    >
      <Text style={[styles.modeNumber, { color: selected ? mode.accent + '4D' : 'rgba(255,255,255,0.05)' }]}>
        {mode.number}
      </Text>
      <View>
        <Text style={[styles.modeKicker, { color: selected ? mode.accent : colors.textTertiary }]}>
          MODE N°{mode.number}
        </Text>
        <Text style={styles.modeLabel}>{mode.label}</Text>
        <Text style={styles.modeDescription}>{mode.description}</Text>
      </View>
    </Pressable>
  )
}

/* ----- Pastille sélectionnable ----- */
function Chip({ label, active, accent, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        active ? { backgroundColor: accent, borderColor: accent } : { borderColor: colors.border, backgroundColor: colors.elevated },
      ]}
    >
      <Text style={[styles.chipLabel, { color: active ? colors.bg : colors.textSecondary }]}>{label}</Text>
    </Pressable>
  )
}

/* ----- Sélecteur d'artistes ----- */
function ArtistPicker({ multi, query, onQueryChange, results, searching, selected, onSelect, onRemove, accent }) {
  return (
    <View>
      <Text style={styles.configTitle}>{multi ? 'Choisis tes artistes' : 'Un artiste unique'}</Text>
      <Text style={styles.helper}>
        {multi
          ? 'Sélectionne au moins 2 artistes pour mélanger leurs catalogues.'
          : 'Tous les morceaux viendront de cet artiste.'}
      </Text>

      <View style={[styles.searchRow, { borderBottomColor: accent }]}>
        <TextInput
          style={styles.searchInput}
          placeholder="Tape un nom d'artiste…"
          placeholderTextColor={colors.textTertiary}
          value={query}
          onChangeText={onQueryChange}
          autoCorrect={false}
          selectionColor={accent}
        />
        {searching && <ActivityIndicator size="small" color={colors.textTertiary} />}
      </View>

      {results.length > 0 && (
        <View style={styles.results}>
          {results.map((a) => (
            <Pressable key={a.id} onPress={() => onSelect(a)} style={styles.resultRow}>
              <Image source={{ uri: a.picture_medium || a.picture }} style={styles.resultAvatar} />
              <Text style={styles.resultName}>{a.name}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {selected.length > 0 && (
        <View style={styles.selectedWrap}>
          <Text style={styles.sectionLabel}>SÉLECTIONNÉS ({selected.length})</Text>
          <View style={styles.chipsWrap}>
            {selected.map((a) => (
              <Pressable key={a.id} onPress={() => onRemove(a.id)} style={styles.selectedChip}>
                <Image source={{ uri: a.picture_small || a.picture }} style={styles.selectedAvatar} />
                <Text style={styles.selectedName}>{a.name}</Text>
                <Text style={styles.selectedRemove}>×</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  )
}

/* ----- Sélecteur genre + langue ----- */
function GenrePicker({ selectedGenre, onSelectGenre, selectedLanguage, onSelectLanguage, accent }) {
  return (
    <View style={{ gap: spacing.lg }}>
      <View>
        <Text style={styles.configTitle}>Langue des morceaux</Text>
        <View style={styles.chipsWrap}>
          {AVAILABLE_LANGUAGES.map((l) => (
            <Chip key={l.id} label={l.label} active={selectedLanguage === l.id} accent={accent} onPress={() => onSelectLanguage(l.id)} />
          ))}
        </View>
      </View>
      <View>
        <Text style={styles.configTitle}>Un genre</Text>
        <View style={styles.chipsWrap}>
          {AVAILABLE_GENRES.map((g) => (
            <Chip key={g} label={g} active={selectedGenre === g} accent={accent} onPress={() => onSelectGenre(g)} />
          ))}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg },
  backLabel: { ...typography.label, color: colors.textSecondary },
  kicker: { ...typography.kicker, color: colors.textTertiary },
  title: { ...typography.title, fontSize: 40, lineHeight: 44, color: colors.text, marginBottom: spacing.xl },

  sectionLabel: { fontSize: 10, letterSpacing: 3, color: colors.textTertiary, fontWeight: '600', marginBottom: spacing.md },

  modeList: { gap: spacing.md },
  modeCard: { borderWidth: 1, borderRadius: radii.lg, padding: spacing.lg, overflow: 'hidden' },
  modeNumber: { position: 'absolute', right: -8, bottom: -28, fontSize: 120, fontStyle: 'italic', fontWeight: '700' },
  modeKicker: { fontSize: 10, fontWeight: '600', letterSpacing: 3, marginBottom: spacing.sm },
  modeLabel: { ...typography.heading, fontSize: 26, color: colors.text },
  modeDescription: { ...typography.body, fontSize: 14, color: colors.textSecondary, marginTop: spacing.xs, maxWidth: 280 },

  configBlock: { marginTop: spacing.xl, borderTopWidth: 2, paddingTop: spacing.lg },
  configTitle: { ...typography.heading, fontSize: 22, color: colors.text, marginBottom: spacing.sm },
  helper: { ...typography.body, fontSize: 14, color: colors.textSecondary, marginBottom: spacing.md, lineHeight: 20 },

  searchRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, paddingBottom: spacing.sm, gap: spacing.sm },
  searchInput: { flex: 1, color: colors.text, fontSize: 18, fontWeight: '500', paddingVertical: spacing.sm },
  results: { marginTop: spacing.md, gap: spacing.xs },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  resultAvatar: { width: 48, height: 48, borderRadius: radii.full, backgroundColor: colors.elevated },
  resultName: { fontSize: 16, fontWeight: '500', color: colors.text },

  selectedWrap: { marginTop: spacing.lg },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  selectedChip: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingLeft: spacing.xs, paddingRight: spacing.md, paddingVertical: spacing.xs,
    borderRadius: radii.full, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.elevated,
  },
  selectedAvatar: { width: 28, height: 28, borderRadius: radii.full, backgroundColor: colors.card },
  selectedName: { fontSize: 14, fontWeight: '500', color: colors.text },
  selectedRemove: { fontSize: 16, color: colors.textTertiary },

  chip: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radii.full, borderWidth: 1 },
  chipLabel: { fontSize: 14, fontWeight: '600', textTransform: 'capitalize' },

  error: { color: colors.pink, fontSize: 14, marginTop: spacing.lg },
  cta: { borderRadius: radii.full, paddingVertical: spacing.md + 2, alignItems: 'center' },
  ctaPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  ctaLabel: { ...typography.label, fontSize: 16, color: colors.bg },
})
