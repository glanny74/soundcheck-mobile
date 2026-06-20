/*
  Écran de connexion (route « /login »).
  Email + mot de passe via Supabase. Liens vers inscription et mot de passe oublié.
*/

import { useState } from 'react'
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { colors, spacing, radii, typography } from '../src/theme'
import Field from '../src/components/Field'
import GoogleButton from '../src/components/GoogleButton'
import { signInWithEmail, traduireErreur } from '../src/services/auth'

const ACCENT = colors.green

export default function LoginScreen() {
  const insets = useSafeAreaInsets()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Renseigne ton email et ton mot de passe.')
      return
    }
    setError('')
    setLoading(true)
    try {
      await signInWithEmail({ email: email.trim(), password })
      router.replace('/') // retour à l'accueil, désormais connecté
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

        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
          <Text style={styles.kicker}>SOUNDCHECK</Text>
          <Text style={styles.title}>
            Connexion<Text style={{ color: ACCENT }}>.</Text>
          </Text>
          <Text style={styles.subtitle}>Retrouve ton historique et ton classement.</Text>

          <View style={styles.form}>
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
            <Field
              label="MOT DE PASSE"
              accent={ACCENT}
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              textContentType="password"
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color={colors.bg} /> : <Text style={styles.ctaLabel}>Se connecter</Text>}
            </Pressable>

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>ou</Text>
              <View style={styles.dividerLine} />
            </View>

            <GoogleButton onError={setError} />

            <Pressable onPress={() => router.push('/forgot')} hitSlop={8} style={styles.linkRow}>
              <Text style={styles.link}>Mot de passe oublié ?</Text>
            </Pressable>

            <Pressable onPress={() => router.replace('/register')} hitSlop={8} style={styles.linkRow}>
              <Text style={styles.linkMuted}>
                Pas de compte ? <Text style={{ color: ACCENT }}>S'inscrire</Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.lg },
  backLabel: { ...typography.label, color: colors.textSecondary, marginBottom: spacing.lg },
  body: { paddingBottom: spacing.xxl },
  kicker: { ...typography.kicker, color: colors.textTertiary, marginBottom: spacing.md },
  title: { ...typography.title, fontSize: 48, color: colors.text },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm, marginBottom: spacing.xl },
  form: {},
  error: { color: colors.pink, fontSize: 14, marginBottom: spacing.md },
  cta: { backgroundColor: ACCENT, borderRadius: radii.full, paddingVertical: spacing.md + 2, alignItems: 'center', marginTop: spacing.sm },
  ctaPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  ctaLabel: { ...typography.label, fontSize: 16, color: colors.bg },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.lg },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { color: colors.textTertiary, fontSize: 12 },
  linkRow: { marginTop: spacing.lg, alignItems: 'center' },
  link: { color: colors.textSecondary, fontSize: 14 },
  linkMuted: { color: colors.textTertiary, fontSize: 14 },
})
