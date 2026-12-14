/*
  Écran d'entrée du multijoueur EN LIGNE (route « /online »).
  ---------------------------------------------------------------------------
  Porté de OnlineHome.jsx (web). Deux actions : créer un salon (on devient
  l'hôte) ou en rejoindre un via son code à 5 chiffres.

  Ouvert aux comptes ET aux invités, comme le web :
   - un compte joue sous le pseudo de son profil ;
   - un invité choisit d'abord son nom de joueur (mémorisé sur le téléphone).
     Au moment de créer/rejoindre, on lui ouvre une session ANONYME Supabase
     (ensureGuestSession) : le serveur a besoin d'un auth.uid() pour
     l'identifier dans le salon.
*/

import { useEffect, useState } from 'react'
import { View, Text, TextInput, StyleSheet } from 'react-native'
import { router } from 'expo-router'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { colors, fonts, spacing, type } from '../../src/theme'
import { useAuth } from '../../src/contexts/AuthContext'
import { useOnline } from '../../src/contexts/OnlineContext'
import { createRoom, joinRoom } from '../../src/realtime/roomService'
import { ensureGuestSession } from '../../src/services/auth'
import { Button, ErrorText, Label, OrSeparator, Screen, ScreenHeader, Serif } from '../../src/components/ui'

const GUEST_NAME_KEY = 'sc_guest_name'
const NAME_MIN = 2
const NAME_MAX = 20

export default function OnlineHomeScreen() {
  const { user, profile } = useAuth()
  const { setRoom } = useOnline()
  const isGuest = !user
  const [guestName, setGuestName] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState('') // '' | 'create' | 'join'
  const [focus, setFocus] = useState('')

  useEffect(() => {
    AsyncStorage.getItem(GUEST_NAME_KEY)
      .then((v) => v && setGuestName(v))
      .catch(() => {})
  }, [])

  // Renvoie le nom à transmettre (undefined pour un compte), ou null si le
  // nom d'invité est invalide.
  async function prepare() {
    if (!isGuest) return undefined
    const name = guestName.trim()
    if (name.length < NAME_MIN || name.length > NAME_MAX) {
      setError(`Choisis un nom de joueur (${NAME_MIN} à ${NAME_MAX} caractères).`)
      return null
    }
    AsyncStorage.setItem(GUEST_NAME_KEY, name).catch(() => {})
    await ensureGuestSession()
    return name
  }

  async function handleCreate() {
    setError('')
    setLoading('create')
    try {
      const name = await prepare()
      if (name === null) return setLoading('')
      const room = await createRoom(name)
      setRoom(room)
      setLoading('')
      router.push('/online/lobby')
    } catch (err) {
      setError(traduireErreur(err))
      setLoading('')
    }
  }

  async function handleJoin() {
    setError('')
    const clean = code.trim()
    if (!/^\d{5}$/.test(clean)) {
      setError('Le code doit faire 5 chiffres.')
      return
    }
    setLoading('join')
    try {
      const name = await prepare()
      if (name === null) return setLoading('')
      const room = await joinRoom(clean, name)
      setRoom(room)
      setLoading('')
      router.push('/online/lobby')
    } catch (err) {
      setError(traduireErreur(err))
      setLoading('')
    }
  }

  return (
    <Screen keyboard>
      <ScreenHeader onBack={() => router.back()} />

      <Text style={[type.label, { marginTop: spacing.xxl, marginBottom: spacing.md }]}>
        Multijoueur <Serif color={colors.textSecondary} style={{ fontSize: 15 }}>en ligne</Serif>
      </Text>
      <Text style={[type.hero, { fontSize: 48, lineHeight: 48 }]}>
        Jouez{' '}
        <Serif color={colors.green} style={{ fontSize: 50 }}>
          ensemble.
        </Serif>
      </Text>
      <Text style={[type.body, { marginTop: spacing.lg }]}>
        Chacun sur son écran. Crée un salon et partage le code, ou rejoins une partie existante.
      </Text>

      {isGuest ? (
        <View style={{ marginTop: spacing.xxl }}>
          <Label style={{ marginBottom: spacing.sm }}>Ton nom de joueur</Label>
          <TextInput
            value={guestName}
            onChangeText={(v) => setGuestName(v.slice(0, NAME_MAX))}
            placeholder="Ex : Max"
            placeholderTextColor={colors.textTertiary}
            selectionColor={colors.green}
            autoComplete="nickname"
            autoCorrect={false}
            onFocus={() => setFocus('name')}
            onBlur={() => setFocus('')}
            style={[styles.nameInput, focus === 'name' && { borderBottomColor: colors.green }]}
          />
          <Text style={[type.small, { fontSize: 13, marginTop: spacing.sm }]}>
            Sans compte, tes parties ne sont pas enregistrées dans un historique.
          </Text>
        </View>
      ) : (
        <Text style={[type.small, { marginTop: spacing.xxl, fontSize: 15 }]}>
          Tu joues en tant que{' '}
          <Text style={{ fontFamily: fonts.display700, color: colors.text }}>{profile?.username || 'toi'}</Text>
        </Text>
      )}

      <Button
        label={loading === 'create' ? 'Création…' : 'Créer un salon'}
        onPress={handleCreate}
        disabled={!!loading}
        style={{ marginTop: spacing.xl }}
      />

      <OrSeparator style={{ marginVertical: spacing.xl }} />

      <Label style={{ marginBottom: spacing.sm }}>Rejoindre avec un code</Label>
      <TextInput
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 5))}
        placeholder="• • • • •"
        placeholderTextColor={colors.textTertiary}
        selectionColor={colors.green}
        keyboardType="number-pad"
        maxLength={5}
        onFocus={() => setFocus('code')}
        onBlur={() => setFocus('')}
        onSubmitEditing={handleJoin}
        style={[styles.codeInput, focus === 'code' && { borderBottomColor: colors.green }]}
      />
      <Button
        variant="secondary"
        label={loading === 'join' ? 'Connexion…' : 'Rejoindre'}
        onPress={handleJoin}
        disabled={!!loading}
        style={{ marginTop: spacing.lg }}
      />

      <ErrorText style={{ marginTop: spacing.lg }}>{error}</ErrorText>
    </Screen>
  )
}

function traduireErreur(err) {
  const msg = err?.message || 'Une erreur est survenue.'
  if (/introuvable/i.test(msg)) return 'Aucun salon avec ce code.'
  if (/déjà commencé/i.test(msg)) return 'Cette partie a déjà commencé.'
  if (/complet/i.test(msg)) return 'Ce salon est complet.'
  if (/anonymous sign-ins are disabled/i.test(msg)) return 'Le jeu en ligne sans compte est momentanément indisponible.'
  if (/connexion requise/i.test(msg)) return 'Session introuvable, réessaie.'
  if (/network request failed/i.test(msg)) return 'Problème de connexion réseau.'
  return msg
}

const styles = StyleSheet.create({
  nameInput: {
    color: colors.text,
    fontFamily: fonts.display700,
    fontSize: 24,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  codeInput: {
    color: colors.text,
    fontFamily: fonts.display700,
    fontSize: 30,
    letterSpacing: 12,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
})
