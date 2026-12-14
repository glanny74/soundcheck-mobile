/*
  Retours tactiles (vibrations) — point d'entrée unique de l'app.
  ---------------------------------------------------------------------------
  Les écrans appellent ces fonctions plutôt que expo-haptics directement : on
  règle (ou on coupe) toutes les vibrations ici.

  Règle : une vibration aux moments qui comptent seulement (lancer l'extrait,
  répondre, résultat, dernières secondes). Si tout vibre, on ne sent plus rien.

  Android : impactAsync / notificationAsync y sont imités avec le vibreur
  classique (déconseillé par la doc Expo). On utilise donc les retours
  tactiles NATIFS d'Android (performAndroidHapticsAsync), plus fins et sans
  permission. Sur iPhone, c'est le Taptic Engine (impact / notification).

  Une vibration ne doit jamais bloquer ni faire planter le jeu : toutes les
  erreurs sont ignorées (appareil sans vibreur, mode économie d'énergie…).
*/

import { Platform } from 'react-native'
import * as Haptics from 'expo-haptics'

const isAndroid = Platform.OS === 'android'

function run(promiseFactory) {
  try {
    Promise.resolve(promiseFactory()).catch(() => {})
  } catch {
    // module indisponible : on ignore
  }
}

/** Petit tic de sélection : changer un réglage (mode, manches, joueurs…). */
export function select() {
  run(() =>
    isAndroid ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick) : Haptics.selectionAsync()
  )
}

/** Toucher léger : choisir une proposition, désigner un joueur. */
export function tap() {
  run(() =>
    isAndroid
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Virtual_Key)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
  )
}

/** Action marquée : lancer l'extrait, démarrer la partie. */
export function press() {
  run(() =>
    isAndroid
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Context_Click)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
  )
}

/** Tic du chrono (5 dernières secondes). */
export function tick() {
  run(() =>
    isAndroid
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Clock_Tick)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft)
  )
}

/** Bonne réponse, victoire. */
export function success() {
  run(() =>
    isAndroid
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm)
      : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  )
}

/** Mauvaise réponse, temps écoulé. */
export function error() {
  run(() =>
    isAndroid
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject)
      : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
  )
}
