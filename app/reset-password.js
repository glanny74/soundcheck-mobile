/*
  Écran « Nouveau mot de passe. » (route « /reset-password ») — porté du web.
  ---------------------------------------------------------------------------
  Ouvert automatiquement quand l'app est lancée depuis le lien « mot de passe
  oublié » reçu par email (AuthContext lève passwordRecovery, le layout racine
  navigue ici). La session de récupération est déjà ouverte : il suffit
  d'enregistrer le nouveau mot de passe.
*/

import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { router } from 'expo-router'
import { colors, fonts, spacing, type } from '../src/theme'
import AuthLayout from '../src/components/AuthLayout'
import { Button, ErrorText, FieldLine, Label, Serif } from '../src/components/ui'
import { updatePassword, traduireErreur } from '../src/services/auth'
import { useAuth } from '../src/contexts/AuthContext'

export default function ResetPasswordScreen() {
  const { clearPasswordRecovery } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  const handleSubmit = async () => {
    setError('')
    if (password.length < 6) return setError('Le mot de passe doit faire au moins 6 caractères.')
    if (password !== confirm) return setError('Les deux mots de passe ne correspondent pas.')
    setLoading(true)
    try {
      await updatePassword(password)
      setDone(true)
    } catch (err) {
      const msg = (err?.message || '').toLowerCase()
      if (msg.includes('session') || msg.includes('jwt') || msg.includes('expired')) {
        setError('Lien expiré. Refais une demande de réinitialisation depuis « Mot de passe oublié ».')
      } else {
        setError(traduireErreur(err))
      }
    } finally {
      setLoading(false)
    }
  }

  function handleDone() {
    clearPasswordRecovery()
    router.dismissAll()
  }

  return (
    <AuthLayout
      step="réinitialisation"
      title="Nouveau"
      italicWord="mot de passe."
      description="Choisis un nouveau mot de passe pour ton compte SoundCheck."
    >
      {done ? (
        <View style={{ gap: spacing.md }}>
          <Label color={colors.green}>
            Mot de passe modifié <Serif color={colors.textSecondary} style={{ fontSize: 15 }}>c'est fait</Serif>
          </Label>
          <Text style={styles.doneTitle}>Tout est à jour.</Text>
          <Text style={[type.body, { fontSize: 15, lineHeight: 22 }]}>
            Ton mot de passe a bien été changé. Tu es déjà connecté, tu peux retourner jouer.
          </Text>
          <Button label="Continuer" onPress={handleDone} style={{ marginTop: spacing.sm }} />
        </View>
      ) : (
        <View style={{ gap: spacing.lg }}>
          <FieldLine
            label="Nouveau mot de passe (min 6)"
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            secureTextEntry
            textContentType="newPassword"
            autoComplete="new-password"
          />
          <FieldLine
            label="Confirme le mot de passe"
            value={confirm}
            onChangeText={setConfirm}
            placeholder="••••••••"
            secureTextEntry
            textContentType="newPassword"
            autoComplete="new-password"
            onSubmitEditing={handleSubmit}
          />
          <ErrorText>{error}</ErrorText>
          <Button label={loading ? 'Enregistrement…' : 'Enregistrer'} onPress={handleSubmit} disabled={loading} />
        </View>
      )}
    </AuthLayout>
  )
}

const styles = StyleSheet.create({
  doneTitle: { fontFamily: fonts.display700, fontSize: 26, color: colors.text },
})
