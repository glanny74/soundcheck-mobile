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
import { colors, spacing, radii, typography } from '../theme'
import { signInWithGoogle, traduireErreur } from '../services/auth'
import GoogleLogo from './GoogleLogo'

export default function GoogleButton({ onError }) {
  const [loading, setLoading] = useState(false)

  const handlePress = async () => {
    onError?.('')
    setLoading(true)
    try {
      const session = await signInWithGoogle()
      if (session) router.replace('/') // connecté → retour accueil
    } catch (err) {
      onError?.(traduireErreur(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      onPress={handlePress}
      disabled={loading}
    >
      {loading ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <>
          <GoogleLogo size={20} />
          <Text style={styles.label}>Continuer avec Google</Text>
        </>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.elevated,
    borderRadius: radii.full,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  label: { ...typography.label, fontSize: 16, color: colors.text },
})
