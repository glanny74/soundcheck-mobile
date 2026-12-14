/*
  Bouton « Continuer avec Google ».
  ---------------------------------------------------------------------------
  Déclenche le flux OAuth navigateur (compatible Expo Go). En cas de succès, la
  session est créée et on revient à l'accueil. Les erreurs sont remontées au
  parent via onError pour s'afficher au même endroit que les autres messages.
*/

import { useState } from 'react'
import { Pressable, Text, StyleSheet, ActivityIndicator } from 'react-native'
import { router } from 'expo-router'
import { colors, fonts, spacing, radii } from '../theme'
import { signInWithGoogle, traduireErreur } from '../services/auth'
import GoogleLogo from './GoogleLogo'

export default function GoogleButton({ onError, disabled }) {
  const [loading, setLoading] = useState(false)

  const handlePress = async () => {
    onError?.('')
    setLoading(true)
    try {
      const session = await signInWithGoogle()
      if (session) router.dismissAll() // connecté → retour à l'accueil
    } catch (err) {
      onError?.(traduireErreur(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.button, pressed && { backgroundColor: '#2e2e2e' }, (disabled || loading) && { opacity: 0.4 }]}
      onPress={handlePress}
      disabled={disabled || loading}
      accessibilityRole="button"
    >
      {loading ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <>
          <GoogleLogo size={18} />
          <Text style={styles.label}>Continuer avec Google</Text>
        </>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    gap: 12,
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.elevated,
    borderRadius: radii.full,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontFamily: fonts.sans500, fontSize: 16, color: colors.text },
})
