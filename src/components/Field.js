/*
  Champ de formulaire réutilisable (label + TextInput), pour les écrans d'auth.
  Style ligne tracée (underline), cohérent avec la charte editorial.
*/

import { View, Text, TextInput, StyleSheet } from 'react-native'
import { colors, spacing, typography } from '../theme'

export default function Field({ label, accent = colors.green, style, ...inputProps }) {
  return (
    <View style={[styles.wrap, style]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        placeholderTextColor={colors.textTertiary}
        selectionColor={accent}
        {...inputProps}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 2,
    color: colors.textTertiary,
    marginBottom: spacing.sm,
  },
  input: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '500',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
})
