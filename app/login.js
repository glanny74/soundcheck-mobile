/*
  Écran de connexion (route « /login ») — porté de Login.jsx (web).
  Email + mot de passe, ou Google. Liens vers « mot de passe oublié » et
  l'inscription.
*/

import { useState } from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'
import { router } from 'expo-router'
import { colors, fonts, spacing } from '../src/theme'
import AuthLayout from '../src/components/AuthLayout'
import GoogleButton from '../src/components/GoogleButton'
import { Button, ErrorText, FieldLine, OrSeparator } from '../src/components/ui'
import { signInWithEmail, traduireErreur } from '../src/services/auth'

export default function LoginScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async () => {
    setError('')
    if (!email.trim() || !password) {
      setError('Email et mot de passe sont requis.')
      return
    }
    setLoading(true)
    try {
      await signInWithEmail({ email: email.trim(), password })
      router.dismissAll() // retour à l'accueil, désormais connecté
    } catch (err) {
      setError(traduireErreur(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      step="connexion"
      title="Se"
      italicWord="connecter."
      description="Connecte-toi pour sauvegarder ton historique et suivre tes stats."
      onBack={() => router.back()}
      footer={
        <Text style={styles.footerText}>
          Pas encore de compte ?{' '}
          <Text style={styles.footerLink} onPress={() => router.replace('/register')}>
            Créer un compte
          </Text>
        </Text>
      }
    >
      <View style={{ gap: spacing.lg }}>
        <FieldLine
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="toi@exemple.com"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
        />
        <FieldLine
          label="Mot de passe"
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          secureTextEntry
          textContentType="password"
          autoComplete="current-password"
          onSubmitEditing={handleLogin}
        />
        <ErrorText>{error}</ErrorText>
        <Button label={loading ? 'Connexion…' : 'Se connecter'} onPress={handleLogin} disabled={loading} />
        <Pressable onPress={() => router.push('/forgot')} style={styles.forgot} accessibilityRole="button">
          <Text style={styles.forgotLabel}>Mot de passe oublié ?</Text>
        </Pressable>
      </View>

      <OrSeparator style={{ marginVertical: spacing.lg }} />

      <GoogleButton onError={setError} disabled={loading} />
    </AuthLayout>
  )
}

const styles = StyleSheet.create({
  forgot: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md },
  forgotLabel: {
    fontFamily: fonts.sans400,
    fontSize: 15,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
  },
  footerText: { fontFamily: fonts.sans400, fontSize: 15, color: colors.textSecondary },
  footerLink: { fontFamily: fonts.sans500, color: colors.green, textDecorationLine: 'underline' },
})
