/*
  Écran d'inscription (route « /register »).
  Pseudo + email + mot de passe via Supabase. La confirmation d'email étant
  activée, l'inscription n'ouvre PAS de session : on affiche « vérifie ta boîte
  mail ». Le lien de confirmation rouvrira l'app et ouvrira la session
  (géré par AuthContext via le deep link).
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
import { signUpWithEmail, resendConfirmationEmail, traduireErreur } from '../src/services/auth'

const ACCENT = colors.purple

export default function RegisterScreen() {
  const insets = useSafeAreaInsets()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false) // true = mail de confirmation envoyé

  const handleRegister = async () => {
    const u = username.trim()
    if (u.length < 3) return setError('Le pseudo doit faire au moins 3 caractères.')
    if (!email.trim()) return setError('Renseigne ton email.')
    if (password.length < 6) return setError('Le mot de passe doit faire au moins 6 caractères.')

    setError('')
    setLoading(true)
    try {
      const needsConfirmation = await signUpWithEmail({ email: email.trim(), password, username: u })
      if (needsConfirmation) {
        setSent(true)
      } else {
        router.replace('/') // confirmation désactivée : connecté directement
      }
    } catch (err) {
      setError(traduireErreur(err))
    } finally {
      setLoading(false)
    }
  }

  // Écran de confirmation après inscription réussie.
  if (sent) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Text style={styles.kicker}>INSCRIPTION</Text>
        <Text style={styles.title}>
          Vérifie tes <Text style={{ color: ACCENT }}>mails.</Text>
        </Text>
        <Text style={[styles.subtitle, { textAlign: 'center' }]}>
          On a envoyé un lien de confirmation à {email.trim()}. Clique dessus pour activer ton compte, puis reviens ici.
        </Text>
        <Pressable
          style={({ pressed }) => [styles.secondary, pressed && styles.ctaPressed]}
          onPress={() => resendConfirmationEmail(email.trim()).catch(() => {})}
        >
          <Text style={styles.secondaryLabel}>Renvoyer le lien</Text>
        </Pressable>
        <Pressable onPress={() => router.replace('/login')} hitSlop={8} style={styles.linkRow}>
          <Text style={styles.linkMuted}>
            Déjà confirmé ? <Text style={{ color: ACCENT }}>Se connecter</Text>
          </Text>
        </Pressable>
      </View>
    )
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
            Inscription<Text style={{ color: ACCENT }}>.</Text>
          </Text>
          <Text style={styles.subtitle}>Crée ton compte pour sauvegarder tes parties.</Text>

          <View style={styles.form}>
            <Field
              label="PSEUDO"
              accent={ACCENT}
              placeholder="ton pseudo"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
            />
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
              placeholder="6 caractères minimum"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              textContentType="newPassword"
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
              onPress={handleRegister}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color={colors.bg} /> : <Text style={styles.ctaLabel}>Créer mon compte</Text>}
            </Pressable>

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>ou</Text>
              <View style={styles.dividerLine} />
            </View>

            <GoogleButton onError={setError} />

            <Pressable onPress={() => router.replace('/login')} hitSlop={8} style={styles.linkRow}>
              <Text style={styles.linkMuted}>
                Déjà un compte ? <Text style={{ color: ACCENT }}>Se connecter</Text>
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
  centered: { alignItems: 'center', justifyContent: 'center' },
  backLabel: { ...typography.label, color: colors.textSecondary, marginBottom: spacing.lg },
  body: { paddingBottom: spacing.xxl },
  kicker: { ...typography.kicker, color: colors.textTertiary, marginBottom: spacing.md },
  title: { ...typography.title, fontSize: 48, color: colors.text },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm, marginBottom: spacing.xl, lineHeight: 22, maxWidth: 340 },
  form: {},
  error: { color: colors.pink, fontSize: 14, marginBottom: spacing.md },
  cta: { backgroundColor: ACCENT, borderRadius: radii.full, paddingVertical: spacing.md + 2, alignItems: 'center', marginTop: spacing.sm },
  ctaPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  ctaLabel: { ...typography.label, fontSize: 16, color: colors.bg },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.lg },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { color: colors.textTertiary, fontSize: 12 },
  secondary: { borderWidth: 1, borderColor: colors.border, borderRadius: radii.full, paddingVertical: spacing.md, paddingHorizontal: spacing.xl, marginTop: spacing.xl },
  secondaryLabel: { ...typography.label, color: colors.text },
  linkRow: { marginTop: spacing.lg, alignItems: 'center' },
  linkMuted: { color: colors.textTertiary, fontSize: 14 },
})
