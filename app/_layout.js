/*
  Layout racine de l'application (Expo Router).
  ---------------------------------------------------------------------------
  Point d'entrée commun à TOUS les écrans : navigateur global (Stack), polices,
  providers partagés, barre de statut.

  Polices : les mêmes que le web (Bricolage Grotesque, Space Grotesk,
  Instrument Serif), chargées avec expo-font avant d'afficher l'app pour ne
  jamais montrer un texte dans la mauvaise police.

  Lien « mot de passe oublié » : quand l'app s'ouvre depuis ce lien,
  AuthContext lève passwordRecovery et on bascule sur /reset-password.
*/

import { useEffect } from 'react'
import { View } from 'react-native'
import { Stack, router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useFonts } from 'expo-font'
import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque'
import {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
} from '@expo-google-fonts/space-grotesk'
import { InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif'
import { colors } from '../src/theme'
import { GameProvider } from '../src/contexts/GameContext'
import { AuthProvider, useAuth } from '../src/contexts/AuthContext'
import { OnlineProvider } from '../src/contexts/OnlineContext'

// Ouvre l'écran « nouveau mot de passe » quand un lien de reset arrive.
function RecoveryRedirect() {
  const { passwordRecovery } = useAuth()
  useEffect(() => {
    if (passwordRecovery) router.push('/reset-password')
  }, [passwordRecovery])
  return null
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    InstrumentSerif_400Regular_Italic,
  })

  // Fond noir pendant le chargement des polices (une fraction de seconde).
  // En cas d'échec de chargement, on affiche quand même l'app (polices système).
  if (!fontsLoaded && !fontError) {
    return <View style={{ flex: 1, backgroundColor: colors.bg }} />
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <GameProvider>
          <OnlineProvider>
            <StatusBar style="light" />
            <RecoveryRedirect />
            <Stack
              screenOptions={{
                headerShown: false, // en-têtes faits main dans chaque écran
                contentStyle: { backgroundColor: colors.bg },
                animation: 'slide_from_right',
                gestureEnabled: true, // retour par balayage
              }}
            />
          </OnlineProvider>
        </GameProvider>
      </AuthProvider>
    </SafeAreaProvider>
  )
}
