/*
  Squelette d'écran réutilisable (temporaire).
  ---------------------------------------------------------------------------
  Sert pour l'instant de « jalon » à chaque étape du flux de jeu, le temps de
  porter les vrais écrans depuis le web. Il fournit la structure commune :
   - une zone sûre (encoche / barre du bas),
   - un en-tête avec bouton retour + un « kicker » indiquant l'étape,
   - un grand titre coloré selon l'écran,
   - un bouton d'action principal en bas.

  Chaque écran réel remplacera progressivement ce composant par son vrai contenu.
*/

import { View, Text, Pressable, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { colors, spacing, radii, typography } from '../theme'

export default function StepScaffold({
  kicker, // petit label d'étape (« ÉTAPE 01 — JOUEURS »)
  title, // grand titre de l'écran
  accent = colors.green, // couleur dominante de l'écran
  description, // texte explicatif optionnel
  actionLabel, // libellé du bouton principal
  onAction, // action du bouton principal
  canGoBack = true, // affiche le bouton retour
}) {
  const insets = useSafeAreaInsets()

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg },
      ]}
    >
      {/* En-tête : retour + étape */}
      <View style={styles.header}>
        {canGoBack && (
          <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back}>
            <Text style={styles.backLabel}>‹ Retour</Text>
          </Pressable>
        )}
        {kicker ? <Text style={[styles.kicker, { color: accent }]}>{kicker}</Text> : null}
      </View>

      {/* Corps */}
      <View style={styles.body}>
        <Text style={styles.title}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>

      {/* Action principale */}
      {actionLabel ? (
        <Pressable
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: accent },
            pressed && styles.actionPressed,
          ]}
          onPress={onAction}
        >
          <Text style={styles.actionLabel}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.lg,
  },
  header: {
    gap: spacing.md,
  },
  back: {
    alignSelf: 'flex-start',
  },
  backLabel: {
    ...typography.label,
    color: colors.textSecondary,
  },
  kicker: {
    ...typography.kicker,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    ...typography.title,
    fontSize: 44,
    lineHeight: 46,
    color: colors.text,
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
    lineHeight: 24,
    maxWidth: 320,
  },
  action: {
    borderRadius: radii.full,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
  },
  actionPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  actionLabel: {
    ...typography.label,
    fontSize: 16,
    color: colors.bg,
  },
})
