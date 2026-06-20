/*
  Écran « mot de passe oublié » (route « /forgot »).
  Envoie un email de réinitialisation via Supabase. Le lien rouvrira l'app ;
  AuthContext détecte alors l'événement PASSWORD_RECOVERY (la saisie du nouveau
  mot de passe sera ajoutée ensuite).
*/

import { useState } from 'react'
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { colors, spacing, radii, typography } from '../src/theme'
import Field from '../src/components/Field'
import { resetPassword, traduireErreur } from '../src/services/auth'

const ACCENT = colors.blue

export default function ForgotScreen() {
  const insets = useSafeAreaInsets()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleReset = async () => {
    if (!email.trim()) return setError('Renseigne ton email.')
    setError('')
    setLoading(true)
    try {
      await resetPassword(email.trim())
      setSent(true)
    } catch (err) {
      setError(traduireErreur(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.backLabel}>‹ Retour</Text>
        </Pressable>

        <View style={styles.body}>
          <Text style={styles.kicker}>RÉINITIALISATION</Text>
          <Text style={styles.title}>
            Mot de passe <Text style={{ color: ACCENT }}>oublié.</Text>
          </Text>

          {sent ? (
            <Text style={styles.subtitle}>
              Si un compte existe pour {email.trim()}, un lien de réinitialisation vient d'être envoyé. Vérifie ta boîte mail.
            </Text>
          ) : (
            <>
              <Text style={styles.subtitle}>Entre ton email, on t'envoie un lien pour le réinitialiser.</Text>
              <Field
                label="EMAIL"
                accent={ACCENT}
                placeholder="ton@email.com"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Pressable
                style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
                onPress={handleReset}
                disabled={loading}
              >
                {loading ? <ActivityIndicator color={colors.bg} /> : <Text style={styles.ctaLabel}>Envoyer le lien</Text>}
              </Pressable>
            </>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.lg },
  backLabel: { ...typography.label, color: colors.textSecondary, marginBottom: spacing.lg },
  body: { flex: 1 },
  kicker: { ...typography.kicker, color: colors.textTertiary, marginBottom: spacing.md },
  title: { ...typography.title, fontSize: 44, color: colors.text },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm, marginBottom: spacing.xl, lineHeight: 22, maxWidth: 340 },
  error: { color: colors.pink, fontSize: 14, marginBottom: spacing.md },
  cta: { backgroundColor: ACCENT, borderRadius: radii.full, paddingVertical: spacing.md + 2, alignItems: 'center' },
  ctaPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  ctaLabel: { ...typography.label, fontSize: 16, color: colors.bg },
})
