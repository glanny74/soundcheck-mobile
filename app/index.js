/*
  Écran d'accueil (route « / ») — porté de Welcome.jsx + Home.jsx (web).
  ---------------------------------------------------------------------------
  Deux visages, comme sur le web :
   - personne de connecté et pas encore choisi le mode invité → « Bienvenue,
     choisis ta voie. » : jouer sans compte, se connecter, créer un compte ;
   - sinon (compte OU invité) → l'accueil : logo, description, Jouer en
     local / Jouer en ligne, menu utilisateur et règles du jeu.
*/

import { useEffect, useRef, useState } from 'react'
import { View, Text, Pressable, StyleSheet, Animated } from 'react-native'
import { router } from 'expo-router'
import { colors, fonts, spacing, type } from '../src/theme'
import { useAuth } from '../src/contexts/AuthContext'
import { useGame } from '../src/contexts/GameContext'
import { signOutUser } from '../src/services/auth'
import { MAX_PLAYERS, modesCountLabel, roundsLabel, SAMPLE_DURATION_S } from '../src/utils/gameRules'
import { Button, Screen, Serif } from '../src/components/ui'
import { LogoSymbol, LogoVertical } from '../src/components/ui/Logo'
import UserMenu from '../src/components/ui/UserMenu'
import { HowToPlay } from '../src/components/ui/Sheets'

// Montée + fondu à l'arrivée (équivalent des animations framer-motion du web).
function FadeUp({ delay = 0, children, style }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 600, delay, useNativeDriver: true }).start()
  }, [v, delay])
  return (
    <Animated.View
      style={[
        style,
        { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  )
}

function Signature() {
  return (
    <View style={styles.signature}>
      <LogoSymbol size={32} />
      <Serif color={colors.textSecondary} style={{ fontSize: 16 }}>
        le blind test
      </Serif>
    </View>
  )
}

function Welcome() {
  const { enterGuestMode } = useAuth()
  return (
    <Screen>
      <Signature />
      <FadeUp style={{ marginTop: spacing.xxl }}>
        <Text style={[type.hero, { fontSize: 56, lineHeight: 52 }]}>Bienvenue</Text>
        <Text style={{ marginTop: spacing.sm, marginLeft: '6%' }}>
          <Serif color={colors.textSecondary} style={{ fontSize: 30 }}>
            choisis ta voie.
          </Serif>
        </Text>
      </FadeUp>
      <FadeUp delay={150}>
        <Text style={[type.body, { fontSize: 18, lineHeight: 28, marginTop: spacing.xl }]}>
          Crée un compte pour sauvegarder ton historique et suivre tes stats.{' '}
          <Serif color={colors.text} style={{ fontSize: 20 }}>
            Ou joue tout de suite sans inscription.
          </Serif>
        </Text>
      </FadeUp>
      <FadeUp delay={250} style={{ marginTop: spacing.xxl, gap: 12 }}>
        <Button label="Jouer sans compte" onPress={enterGuestMode} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button
            variant="secondary"
            label="Se connecter"
            onPress={() => router.push('/login')}
            style={styles.half}
          />
          <Button
            variant="secondary"
            label="Créer un compte"
            onPress={() => router.push('/register')}
            style={styles.half}
          />
        </View>
      </FadeUp>
    </Screen>
  )
}

function Home() {
  const { isGuest, leaveGuestMode } = useAuth()
  const { resetGame } = useGame()
  const [showHelp, setShowHelp] = useState(false)

  async function handleLogout() {
    if (isGuest) await leaveGuestMode()
    else await signOutUser().catch(() => {})
  }

  function startLocal() {
    resetGame()
    router.push('/setup')
  }

  return (
    <Screen>
      <View style={styles.topBar}>
        <Signature />
        <UserMenu
          isGuest={isGuest}
          onProfile={() => router.push('/profile')}
          onHistory={() => router.push('/history')}
          onLogout={handleLogout}
          onHelp={() => setShowHelp(true)}
        />
      </View>

      <View style={styles.center}>
        <FadeUp style={{ alignItems: 'center', marginTop: spacing.xxl }}>
          <LogoVertical width={240} />
        </FadeUp>
        <FadeUp delay={250}>
          <Text style={[type.body, styles.description]}>
            Réunis tes amis, lance un extrait de {SAMPLE_DURATION_S} secondes et défiez-vous pour deviner le
            morceau en premier.
          </Text>
          <Text style={[type.small, styles.facts]}>
            1 à {MAX_PLAYERS} joueurs · {modesCountLabel().toLowerCase()} modes · {roundsLabel()} manches
          </Text>
        </FadeUp>
        <FadeUp delay={400} style={{ marginTop: spacing.xl, gap: 12, alignSelf: 'stretch' }}>
          <Button label="Jouer en local" onPress={startLocal} />
          <Button variant="secondary" label="Jouer en ligne" onPress={() => router.push('/online')} />
          <Pressable onPress={() => setShowHelp(true)} style={styles.helpLink} accessibilityRole="button">
            <Text style={styles.helpLabel}>Comment ça se joue ?</Text>
          </Pressable>
        </FadeUp>
      </View>

      <HowToPlay visible={showHelp} onClose={() => setShowHelp(false)} />
    </Screen>
  )
}

export default function HomeScreen() {
  const { user, isGuest, loading } = useAuth()
  if (loading) return <View style={{ flex: 1, backgroundColor: colors.bg }} />
  return user || isGuest ? <Home /> : <Welcome />
}

const styles = StyleSheet.create({
  signature: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  center: { alignItems: 'center' },
  description: { fontSize: 18, lineHeight: 28, textAlign: 'center', marginTop: spacing.xl },
  facts: { fontSize: 15, textAlign: 'center', marginTop: spacing.md },
  half: { flex: 1, paddingHorizontal: spacing.md },
  helpLink: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md, marginTop: spacing.sm },
  helpLabel: {
    fontFamily: fonts.sans400,
    fontSize: 16,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
    textDecorationColor: 'rgba(255,255,255,0.25)',
  },
})
