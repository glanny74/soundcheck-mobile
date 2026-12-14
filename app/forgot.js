/*
  Écran « Mot de passe oublié ? » (route « /forgot ») — porté du web.
  Envoie un lien de réinitialisation. Le message de succès reste générique
  (on ne révèle pas si un compte existe pour cet email).
*/

import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { router } from 'expo-router'
import { colors, fonts, spacing, type } from '../src/theme'
import AuthLayout from '../src/components/AuthLayout'
import { Button, ErrorText, FieldLine, Label, Serif } from '../src/components/ui'
import { resetPassword } from '../src/services/auth'

export default function ForgotScreen() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    setError('')
    if (!email.trim() || !email.includes('@')) {
      setError('Email invalide.')
      return
    }
    setLoading(true)
    try {
      await resetPassword(email.trim())
      setSent(true)
    } catch (err) {
      if ((err?.message || '').toLowerCase().includes('invalid email')) setError('Email invalide.')
      else setSent(true)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      step="récupération"
      title="Mot de passe"
      italicWord="oublié ?"
      description="Renseigne ton email et nous t'enverrons un lien pour le réinitialiser."
      onBack={() => router.back()}
    >
      {sent ? (
        <View style={{ gap: spacing.md }}>
          <Label color={colors.green}>
            Email envoyé <Serif style={{ fontSize: 15 }}>c'est parti.</Serif>
          </Label>
          <Text style={styles.sentTitle}>Vérifie ta boîte mail.</Text>
          <Text style={[type.body, { fontSize: 15, lineHeight: 22 }]}>
            Si un compte existe pour{' '}
            <Text style={{ fontFamily: fonts.sans600, color: colors.text }}>{email.trim()}</Text>, tu vas recevoir un
            email avec un lien pour réinitialiser ton mot de passe. Ouvre-le sur ce téléphone. Pense à vérifier ton
            dossier spam.
          </Text>
        </View>
      ) : (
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
            onSubmitEditing={handleSubmit}
          />
          <ErrorText>{error}</ErrorText>
          <Button label={loading ? 'Envoi…' : 'Envoyer le lien'} onPress={handleSubmit} disabled={loading} />
        </View>
      )}
    </AuthLayout>
  )
}

const styles = StyleSheet.create({
  sentTitle: { fontFamily: fonts.display700, fontSize: 26, color: colors.text },
})
