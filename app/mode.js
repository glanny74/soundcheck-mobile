/*
  Écran de sélection du mode (route « /mode »).
  ---------------------------------------------------------------------------
  Étape 02 du flux. L'utilisateur choisit l'un des cinq modes, puis configure
  les paramètres propres à ce mode :
   - Artiste solo  : recherche + sélection d'UN artiste (Deezer)
   - Multi-artistes: recherche + sélection d'AU MOINS DEUX artistes
   - Par genre     : choix d'un genre + d'une langue
   - Aléatoire     : aucun paramètre
   - Otaku         : choix d'une difficulté

  À la validation, on enregistre le mode + ses paramètres dans le GameContext,
  puis on lance la partie.

  Adaptation mobile : la grille asymétrique du web devient une liste verticale
  de cartes (plus naturelle au pouce), et la recherche d'artiste utilise des
  <Image> + une liste tactile. Le nombre de manches a déjà été choisi à l'étape
  précédente (écran Setup).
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
import { colors, spacing, radii, typography } from '../src/theme'
import { useGame } from '../src/contexts/GameContext'
import { searchArtist, AVAILABLE_GENRES, AVAILABLE_LANGUAGES } from '../src/services/deezerApi'

// Définition des cinq modes, avec leur couleur dominante (depuis le thème).
const MODES = [
  { id: 'artist', number: '01', label: 'Artiste solo', description: "Tous les titres d'un seul artiste.", accent: colors.purple },
  { id: 'multi', number: '02', label: 'Multi-artistes', description: 'Mélange plusieurs catalogues.', accent: colors.blue },
  { id: 'genre', number: '03', label: 'Par genre', description: 'Un style musical, une langue.', accent: colors.pink },
  { id: 'random', number: '04', label: 'Aléatoire', description: 'Surprise totale.', accent: colors.green },
  { id: 'otaku', number: '05', label: 'Otaku', description: "Openings d'anime — devine la série.", accent: colors.otaku },
]

// Difficultés du mode Otaku (réservoir d'animes de plus en plus large).
const OTAKU_DIFFICULTIES = [
  { id: 'easy', label: 'Facile', hint: 'Les animes les plus connus de tous.' },
  { id: 'medium', label: 'Intermédiaire', hint: "Élargi à beaucoup d'animes populaires." },
  { id: 'hard', label: 'Difficile', hint: 'Tout le catalogue, y compris des animes obscurs.' },
]

export default function ModeScreen() {
  const insets = useSafeAreaInsets()
  const { configureMode } = useGame()

  const [mode, setMode] = useState(null)

  // Paramètres de configuration (réinitialisés à chaque changement de mode).
  const [query, setQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [selectedArtists, setSelectedArtists] = useState([])
  const [selectedGenre, setSelectedGenre] = useState(null)
  const [selectedLanguage, setSelectedLanguage] = useState('all')
  const [selectedDifficulty, setSelectedDifficulty] = useState('easy')
  const [error, setError] = useState('')

  const current = MODES.find((m) => m.id === mode)
  const accent = current?.accent ?? colors.green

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
    setSelectedDifficulty('easy')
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

    configureMode(mode, {
      artists: selectedArtists,
      genre: selectedGenre,
      language: selectedLanguage,
      difficulty: selectedDifficulty,
    })
    router.push('/game')
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.container, { paddingTop: insets.top + spacing.md }]}>
        {/* En-tête */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.backLabel}>‹ Retour</Text>
          </Pressable>
          <StepIndicator current={2} total={3} accent={colors.pink} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: spacing.xxl }}
        >
          <Text style={styles.kicker}>ÉTAPE 02 SUR 03</Text>
          <Text style={styles.title}>
            Choisis un <Text style={{ color: colors.pink }}>mode.</Text>
          </Text>

          {/* Liste verticale des modes */}
          <View style={styles.modeList}>
            {MODES.map((m) => (
              <ModeCard key={m.id} mode={m} selected={mode === m.id} onPress={() => handleModeChange(m.id)} />
            ))}
          </View>

          {/* Bloc de configuration du mode sélectionné */}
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

              {mode === 'otaku' && (
                <View>
                  <Text style={styles.configTitle}>Devine l'anime</Text>
                  <Text style={styles.helper}>
                    On te fait écouter un opening : retrouve la série dont il provient.
                    Choisis ta difficulté.
                  </Text>
                  <View style={styles.chipsWrap}>
                    {OTAKU_DIFFICULTIES.map((d) => (
                      <Chip
                        key={d.id}
                        label={d.label}
                        active={selectedDifficulty === d.id}
                        accent={accent}
                        onPress={() => setSelectedDifficulty(d.id)}
                      />
                    ))}
                  </View>
                  <Text style={styles.hint}>
                    {OTAKU_DIFFICULTIES.find((d) => d.id === selectedDifficulty)?.hint}
                  </Text>
                </View>
              )}
            </View>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>

        {/* Bouton démarrer */}
        <Pressable
          style={({ pressed }) => [
            styles.cta,
            { backgroundColor: accent, marginBottom: insets.bottom + spacing.md },
            pressed && styles.ctaPressed,
          ]}
          onPress={handleStart}
        >
          <Text style={styles.ctaLabel}>Démarrer la partie</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  )
}

/* ----- Indicateur d'étape ----- */
function StepIndicator({ current, total, accent }) {
  return (
    <View style={styles.stepIndicator}>
      {Array.from({ length: total }).map((_, i) => {
        const n = i + 1
        const active = n === current
        return (
          <View key={n} style={styles.stepItem}>
            <Text style={[styles.stepNumber, { color: active ? accent : colors.textTertiary }]}>
              {String(n).padStart(2, '0')}
            </Text>
            {n < total && <Text style={styles.stepDash}>—</Text>}
          </View>
        )
      })}
    </View>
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
          ? { borderColor: mode.accent, backgroundColor: mode.accent + '14' } // +14 = ~8% d'opacité
          : { borderColor: colors.border, backgroundColor: colors.card },
      ]}
    >
      {/* Grand numéro en filigrane */}
      <Text style={[styles.modeNumber, { color: selected ? mode.accent + '4D' : 'rgba(255,255,255,0.05)' }]}>
        {mode.number}
      </Text>
      <View style={styles.modeContent}>
        <Text style={[styles.modeKicker, { color: selected ? mode.accent : colors.textTertiary }]}>
          MODE N°{mode.number}
        </Text>
        <Text style={styles.modeLabel}>{mode.label}</Text>
        <Text style={styles.modeDescription}>{mode.description}</Text>
      </View>
    </Pressable>
  )
}

/* ----- Petite pastille sélectionnable (genre, langue, difficulté) ----- */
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

/* ----- Sélecteur d'artistes (modes artist + multi) ----- */
function ArtistPicker({ multi, query, onQueryChange, results, searching, selected, onSelect, onRemove, accent }) {
  return (
    <View>
      <Text style={styles.configTitle}>{multi ? 'Choisis tes artistes' : 'Un artiste unique'}</Text>
      <Text style={styles.helper}>
        {multi
          ? 'Sélectionne au moins 2 artistes pour mélanger leurs catalogues.'
          : 'Tous les morceaux viendront de cet artiste.'}
      </Text>

      {/* Champ de recherche */}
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

      {/* Résultats de recherche */}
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

      {/* Artistes sélectionnés */}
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
            <Chip
              key={l.id}
              label={l.label}
              active={selectedLanguage === l.id}
              accent={accent}
              onPress={() => onSelectLanguage(l.id)}
            />
          ))}
        </View>
      </View>
      <View>
        <Text style={styles.configTitle}>Un genre</Text>
        <View style={styles.chipsWrap}>
          {AVAILABLE_GENRES.map((g) => (
            <Chip
              key={g}
              label={g}
              active={selectedGenre === g}
              accent={accent}
              onPress={() => onSelectGenre(g)}
            />
          ))}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.lg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  backLabel: { ...typography.label, color: colors.textSecondary },
  stepIndicator: { flexDirection: 'row', alignItems: 'center' },
  stepItem: { flexDirection: 'row', alignItems: 'center' },
  stepNumber: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  stepDash: { color: colors.textTertiary, marginHorizontal: spacing.sm, fontSize: 12 },
  kicker: { ...typography.kicker, color: colors.textTertiary, marginBottom: spacing.md },
  title: { ...typography.title, fontSize: 44, lineHeight: 46, color: colors.text },

  modeList: { marginTop: spacing.xl, gap: spacing.md },
  modeCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.lg,
    overflow: 'hidden',
  },
  modeNumber: {
    position: 'absolute',
    right: -8,
    bottom: -28,
    fontSize: 120,
    fontStyle: 'italic',
    fontWeight: '700',
  },
  modeContent: {},
  modeKicker: { fontSize: 10, fontWeight: '600', letterSpacing: 3, marginBottom: spacing.sm },
  modeLabel: { ...typography.heading, fontSize: 26, color: colors.text },
  modeDescription: { ...typography.body, fontSize: 14, color: colors.textSecondary, marginTop: spacing.xs, maxWidth: 280 },

  configBlock: {
    marginTop: spacing.xl,
    borderTopWidth: 2,
    paddingTop: spacing.lg,
  },
  configTitle: { ...typography.heading, fontSize: 22, color: colors.text, marginBottom: spacing.sm },
  helper: { ...typography.body, fontSize: 14, color: colors.textSecondary, marginBottom: spacing.md, lineHeight: 20 },
  hint: { fontSize: 12, color: colors.textTertiary, marginTop: spacing.sm },

  sectionLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 3, color: colors.textTertiary, marginBottom: spacing.md },

  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 18, fontWeight: '500', paddingVertical: spacing.sm },

  results: { marginTop: spacing.md, gap: spacing.xs },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  resultAvatar: { width: 48, height: 48, borderRadius: radii.full, backgroundColor: colors.elevated },
  resultName: { fontSize: 16, fontWeight: '500', color: colors.text },

  selectedWrap: { marginTop: spacing.lg },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.xs,
    paddingRight: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.elevated,
  },
  selectedAvatar: { width: 28, height: 28, borderRadius: radii.full, backgroundColor: colors.card },
  selectedName: { fontSize: 14, fontWeight: '500', color: colors.text },
  selectedRemove: { fontSize: 16, color: colors.textTertiary },

  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  chipLabel: { fontSize: 14, fontWeight: '600', textTransform: 'capitalize' },

  error: { color: colors.pink, fontSize: 14, marginTop: spacing.lg },

  cta: { borderRadius: radii.full, paddingVertical: spacing.md + 2, alignItems: 'center' },
  ctaPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  ctaLabel: { ...typography.label, fontSize: 16, color: colors.bg },
})
