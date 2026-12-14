/*
  Briques du choix du mode (portées de ModeSelect.jsx, web), partagées par le
  jeu local (app/mode.js) et la configuration en ligne (app/online/config.js) :
   - ModeCard      : carte d'un mode (pastille de couleur + nom + description)
   - ArtistPicker  : recherche + sélection d'artistes (modes artist / multi)
   - GenrePicker   : langue + genre (mode genre)
   - useArtistSearch : recherche Deezer avec un délai de 350 ms
   - configError   : message si les réglages sont incomplets
*/

import { useEffect, useState } from 'react'
import { View, Text, TextInput, Pressable, Image, StyleSheet, ActivityIndicator } from 'react-native'
import { colors, fonts, spacing, radii, type } from '../theme'
import { AVAILABLE_GENRES, AVAILABLE_LANGUAGES, searchArtist } from '../services/deezerApi'
import { Label, Pill, SegmentedControl, Serif } from './ui'
import * as haptics from '../utils/haptics'

export function configError({ mode, artists, genre }) {
  if (!mode) return 'Choisis un mode de jeu.'
  if (mode === 'artist' && artists.length !== 1) return 'Choisis un artiste pour ce mode.'
  if (mode === 'multi' && artists.length < 2) return 'Sélectionne au moins 2 artistes.'
  if (mode === 'genre' && !genre) return 'Choisis un genre.'
  return null
}

export function useArtistSearch(query, enabled) {
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (!enabled || !query.trim()) {
      setResults([])
      setSearching(false)
      return
    }
    setSearching(true)
    const timer = setTimeout(async () => {
      try {
        setResults(await searchArtist(query))
      } catch (err) {
        console.error('Erreur recherche artiste :', err)
        setResults([])
      } finally {
        setSearching(false)
      }
    }, 350)
    return () => clearTimeout(timer)
  }, [query, enabled])

  return { results, searching, clear: () => setResults([]) }
}

export function ModeCard({ mode, selected, onPress }) {
  return (
    <Pressable
      onPress={() => {
        if (!selected) haptics.select()
        onPress?.()
      }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.card,
        selected ? styles.cardSelected : styles.cardIdle,
        pressed && { transform: [{ scale: 0.98 }] },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: mode.color }]}>
        <Serif color={colors.bg} style={{ fontSize: 20 }}>
          {Number(mode.number)}
        </Serif>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.cardTitle}>{mode.label}</Text>
        <Text style={styles.cardDescription}>{mode.description}</Text>
      </View>
    </Pressable>
  )
}

// Petit titre de bloc : « Un artiste unique. » avec un mot en italique.
function BlockTitle({ before, italic, after = '.' }) {
  return (
    <Text style={styles.blockTitle}>
      {before ? `${before} ` : ''}
      <Serif color={colors.textSecondary} style={{ fontSize: 26 }}>
        {italic}
      </Serif>
      {after}
    </Text>
  )
}

export function ArtistPicker({ mode, query, onQueryChange, results, searching, selected, onSelect, onRemove }) {
  const multi = mode === 'multi'
  const [focused, setFocused] = useState(false)
  return (
    <View>
      {multi ? (
        <BlockTitle before="Choisis tes" italic="artistes" />
      ) : (
        <BlockTitle before="Un" italic="artiste" after=" unique." />
      )}
      <Text style={[type.body, { fontSize: 16, lineHeight: 23, marginTop: spacing.sm, marginBottom: spacing.lg }]}>
        {multi
          ? 'Sélectionne au moins 2 artistes pour mélanger leurs catalogues.'
          : 'Tous les morceaux de la partie viendront de cet artiste.'}
      </Text>

      <View style={[styles.searchRow, focused && { borderBottomColor: colors.green }]}>
        <Serif color={colors.textTertiary} style={{ fontSize: 20 }}>
          recherche
        </Serif>
        <TextInput
          value={query}
          onChangeText={onQueryChange}
          placeholder="Tape un nom d'artiste…"
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.green}
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.searchInput}
        />
      </View>

      {searching ? (
        <View style={styles.searching}>
          <ActivityIndicator color={colors.textTertiary} size="small" />
          <Serif color={colors.textTertiary} style={{ fontSize: 16 }}>
            Recherche…
          </Serif>
        </View>
      ) : null}

      {!searching && results.length > 0 ? (
        <View style={{ marginTop: spacing.md }}>
          {results.map((a) => (
            <Pressable
              key={a.id}
              onPress={() => {
                haptics.select()
                onSelect(a)
              }}
              style={({ pressed }) => [styles.result, pressed && { backgroundColor: 'rgba(255,255,255,0.04)' }]}
            >
              <Image source={{ uri: a.picture_medium || a.picture }} style={styles.resultPicture} />
              <Text style={styles.resultName} numberOfLines={1}>
                {a.name}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {selected.length > 0 ? (
        <View style={{ marginTop: spacing.xl }}>
          <Text style={[type.label, { marginBottom: spacing.md }]}>
            Sélectionnés <Serif style={{ fontSize: 15 }}>({selected.length})</Serif>
          </Text>
          <View style={styles.chips}>
            {selected.map((a) => (
              <Pressable
                key={a.id}
                onPress={() => onRemove(a.id)}
                accessibilityLabel={`Retirer ${a.name}`}
                style={({ pressed }) => [styles.chip, pressed && { borderColor: colors.danger }]}
              >
                <Image source={{ uri: a.picture_small || a.picture }} style={styles.chipPicture} />
                <Text style={styles.chipName} numberOfLines={1}>
                  {a.name}
                </Text>
                <Text style={styles.chipRemove}>×</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  )
}

export function GenrePicker({ selectedGenre, onSelectGenre, selectedLanguage, onSelectLanguage }) {
  return (
    <View style={{ gap: spacing.xl }}>
      <View>
        <BlockTitle before="Langue des" italic="morceaux" />
        <Text style={[type.body, { fontSize: 16, lineHeight: 23, marginTop: spacing.sm, marginBottom: spacing.md }]}>
          Filtre les titres selon la langue principale.
        </Text>
        <SegmentedControl
          options={AVAILABLE_LANGUAGES.map((l) => l.id)}
          value={selectedLanguage}
          onChange={onSelectLanguage}
          renderLabel={(id) => AVAILABLE_LANGUAGES.find((l) => l.id === id)?.label}
        />
      </View>
      <View>
        <BlockTitle before="Un" italic="genre" />
        <Text style={[type.body, { fontSize: 16, lineHeight: 23, marginTop: spacing.sm, marginBottom: spacing.md }]}>
          Les titres seront piochés dans ce style musical.
        </Text>
        <View style={styles.chips}>
          {AVAILABLE_GENRES.map((g) => (
            <Pill
              key={g}
              label={g.charAt(0).toUpperCase() + g.slice(1)}
              active={selectedGenre === g}
              onPress={() => onSelectGenre(g)}
            />
          ))}
        </View>
      </View>
    </View>
  )
}

export function RoundsPicker({ options, value, onChange }) {
  return (
    <View>
      <Label style={{ marginBottom: spacing.md }}>Nombre de manches</Label>
      <SegmentedControl options={options} value={value} onChange={onChange} big />
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radii.lg,
    padding: spacing.md,
    minHeight: 76,
    borderWidth: 1,
  },
  cardIdle: { backgroundColor: colors.card, borderColor: colors.borderSoft },
  cardSelected: { backgroundColor: colors.greenSoft, borderColor: colors.green },
  dot: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: fonts.display700, fontSize: 20, color: colors.text },
  cardDescription: { fontFamily: fonts.sans400, fontSize: 14, lineHeight: 19, color: colors.textSecondary, marginTop: 2 },
  blockTitle: { fontFamily: fonts.display700, fontSize: 24, color: colors.text },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: spacing.xs,
  },
  searchInput: { flex: 1, color: colors.text, fontFamily: fonts.sans500, fontSize: 19, paddingVertical: spacing.sm },
  searching: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  result: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, borderRadius: radii.sm },
  resultPicture: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.elevated },
  resultName: { flex: 1, fontFamily: fonts.sans500, fontSize: 18, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: 4,
    paddingRight: 12,
    minHeight: 44,
    borderRadius: radii.full,
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
    maxWidth: '100%',
  },
  chipPicture: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.card },
  chipName: { fontFamily: fonts.sans500, fontSize: 16, color: colors.text, flexShrink: 1 },
  chipRemove: { color: colors.textTertiary, fontSize: 16 },
})
