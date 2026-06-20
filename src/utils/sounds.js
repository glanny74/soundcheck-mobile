/*
  Effets sonores du jeu — version mobile (expo-audio).
  ---------------------------------------------------------------------------
  Le web synthétisait ces sons via la Web Audio API. En React Native, on joue
  des fichiers WAV pré-générés (voir scripts/generate-sounds.js) embarqués dans
  assets/sounds/. Les sons sont courts ; on garde un lecteur réutilisable par
  son et on le relance avec seekTo(0) + play().
*/

import { createAudioPlayer } from 'expo-audio'

// Création paresseuse : on n'instancie les lecteurs qu'au premier son joué.
let players = null
function getPlayers() {
  if (!players) {
    players = {
      tick: createAudioPlayer(require('../../assets/sounds/tick.wav')),
      tickUrgent: createAudioPlayer(require('../../assets/sounds/tick-urgent.wav')),
      correct: createAudioPlayer(require('../../assets/sounds/correct.wav')),
      wrong: createAudioPlayer(require('../../assets/sounds/wrong.wav')),
    }
  }
  return players
}

// Relance un son depuis le début (permet de rejouer même s'il est en cours).
function fire(player) {
  try {
    player.seekTo(0)
    player.play()
  } catch {}
}

/**
 * Tick du chrono. `urgent` = son plus aigu/fort pour les dernières secondes.
 */
export function playTick(urgent = false) {
  const p = getPlayers()
  fire(urgent ? p.tickUrgent : p.tick)
}

/** Son de bonne réponse (arpège majeur ascendant). */
export function playCorrect() {
  fire(getPlayers().correct)
}

/** Son de mauvaise réponse / temps écoulé (descente mineure). */
export function playWrong() {
  fire(getPlayers().wrong)
}
