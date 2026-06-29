/*
  Layout racine de l'application (Expo Router).
  ---------------------------------------------------------------------------
  Dans Expo Router, le fichier `app/_layout.js` est le point d'entrée commun à
  TOUS les écrans : c'est ici qu'on déclare le navigateur global et les réglages
  partagés (fond, barre de statut, type de transition…).

  On utilise un « Stack » (pile d'écrans) car le flux de jeu est linéaire :
  Accueil → Configuration → Modes → Jeu → Résultats. Chaque nouvel écran se
  pose au-dessus du précédent, avec une transition native et le geste de retour
  par balayage (swipe back) typique du mobile.
*/

import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { colors } from '../src/theme'
import { GameProvider } from '../src/contexts/GameContext'
import { AuthProvider } from '../src/contexts/AuthContext'
import { OnlineProvider } from '../src/contexts/OnlineContext'

export default function RootLayout() {
  return (
    // SafeAreaProvider : permet aux écrans de connaître les zones « sûres »
    // (encoche, barre du bas) pour ne rien afficher dessous.
    <SafeAreaProvider>
      {/* AuthProvider : état d'authentification accessible partout. */}
      <AuthProvider>
        {/* GameProvider : partage l'état de la session de jeu à tous les écrans. */}
        <GameProvider>
          {/* OnlineProvider : état du multijoueur en ligne (salon + config hôte). */}
          <OnlineProvider>
            {/* Barre de statut en blanc, car notre fond est sombre. */}
            <StatusBar style="light" />

            <Stack
              screenOptions={{
                headerShown: false, // pas de barre de navigation native : on gère nos propres en-têtes
                contentStyle: { backgroundColor: colors.bg },
                animation: 'slide_from_right', // transition latérale fluide
                gestureEnabled: true, // retour par balayage
              }}
            />
          </OnlineProvider>
        </GameProvider>
      </AuthProvider>
    </SafeAreaProvider>
  )
}
