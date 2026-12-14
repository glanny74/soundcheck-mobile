/*
  Écran d'inscription (route « /register ») — porté de Register.jsx (web).
  Prénom + nom, pseudo (affiché en jeu), email, mot de passe. Après
  l'inscription : « Vérifie ta boîte mail. » (lien de confirmation), avec la
  possibilité de renvoyer le lien.
*/

import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { router } from 'expo-router'
import { colors, fonts, spacing, type } from '../src/theme'
import AuthLayout from '../src/components/AuthLayout'
import GoogleButton from '../src/components/GoogleButton'
import { Button, ErrorText, FieldLine, Label, OrSeparator, Serif } from '../src/components/ui'
import { signUpWithEmail, resendConfirmationEmail, traduireErreur } from '../src/services/auth'

export default function RegisterScreen() {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [resent, setResent] = useState(false)

  const handleRegister = async () => {
    setError('')
    const f = firstName.trim()
    const l = lastName.trim()
    if (!f || !l) return setError('Renseigne ton prénom et ton nom.')
    const u = username.trim()
    if (u.length < 3) return setError('Le pseudo doit faire au moins 3 caractères.')
    if (!/^[a-zA-Z0-9_-]+$/.test(u)) return setError('Pseudo : lettres, chiffres, tirets et underscores uniquement.')
    if (!email.trim() || !email.includes('@')) return setError('Email invalide.')
    if (password.length < 6) return setError('Le mot de passe doit faire au moins 6 caractères.')

    setLoading(true)
    try {
      const needsConfirmation = await signUpWithEmail({
        email: email.trim(),
        password,
        username: u,
        firstName: f,
        lastName: l,
      })
      if (needsConfirmation) setSent(true)
      else router.dismissAll() // confirmation désactivée : connecté directement
    } catch (err) {
      setError(traduireErreur(err))
    } finally {
      setLoading(false)
    }
  }

  const footer = (
    <Text style={styles.footerText}>
      Déjà inscrit ?{' '}
      <Text style={styles.footerLink} onPress={() => router.replace('/login')}>
        Se connecter
      </Text>
    </Text>
  )

  return (
    <AuthLayout
      step="inscription"
      title="Créer un"
      italicWord="compte."
      description="Quelques secondes pour rejoindre la communauté SoundCheck."
      onBack={sent ? () => router.replace('/login') : () => router.back()}
      backLabel={sent ? 'Aller à la connexion' : 'Retour'}
      footer={footer}
    >
      {sent ? (
        <View style={{ gap: spacing.md }}>
          <Label color={colors.green}>
            Inscription — <Serif color={colors.textSecondary} style={{ fontSize: 15 }}>presque fini</Serif>
          </Label>
          <Text style={styles.sentTitle}>Vérifie ta boîte mail.</Text>
          <Text style={[type.body, { fontSize: 15, lineHeight: 22 }]}>
            On a envoyé un lien de confirmation à{' '}
            <Text style={{ fontFamily: fonts.sans600, color: colors.text }}>{email.trim()}</Text>. Clique dessus pour
            activer ton compte, puis reviens te connecter. Pense à vérifier ton dossier spam.
          </Text>
          <Button
            variant="secondary"
            label={resent ? 'Lien renvoyé' : 'Renvoyer le lien'}
            disabled={resent}
            onPress={() =>
              resendConfirmationEmail(email.trim())
                .then(() => setResent(true))
                .catch((err) => setError(traduireErreur(err)))
            }
            style={{ marginTop: spacing.sm }}
          />
          <ErrorText>{error}</ErrorText>
        </View>
      ) : (
        <>
          <View style={{ gap: spacing.lg }}>
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <FieldLine
                label="Prénom"
                value={firstName}
                onChangeText={setFirstName}
                placeholder="Prénom"
                maxLength={40}
                autoComplete="given-name"
                textContentType="givenName"
                style={{ flex: 1 }}
              />
              <FieldLine
                label="Nom"
                value={lastName}
                onChangeText={setLastName}
                placeholder="Nom"
                maxLength={40}
                autoComplete="family-name"
                textContentType="familyName"
                style={{ flex: 1 }}
              />
            </View>
            <FieldLine
              label="Pseudo"
              value={username}
              onChangeText={setUsername}
              placeholder="ton_pseudo"
              maxLength={20}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
            />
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
              label="Mot de passe (min 6)"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry
              textContentType="newPassword"
              autoComplete="new-password"
            />
            <ErrorText>{error}</ErrorText>
            <Button
              label={loading ? 'Création…' : 'Créer mon compte'}
              onPress={handleRegister}
              disabled={loading}
            />
          </View>
          <OrSeparator style={{ marginVertical: spacing.lg }} />
          <GoogleButton onError={setError} disabled={loading} />
        </>
      )}
    </AuthLayout>
  )
}

const styles = StyleSheet.create({
  sentTitle: { fontFamily: fonts.display700, fontSize: 26, color: colors.text },
  footerText: { fontFamily: fonts.sans400, fontSize: 15, color: colors.textSecondary },
  footerLink: { fontFamily: fonts.sans500, color: colors.green, textDecorationLine: 'underline' },
})
