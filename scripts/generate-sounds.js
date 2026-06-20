/*
  Générateur d'effets sonores du jeu (script Node, à lancer une seule fois).
  ---------------------------------------------------------------------------
  La version web synthétisait les sons à la volée avec la Web Audio API. En
  React Native cette API n'existe pas : on reproduit donc EXACTEMENT les mêmes
  sons (mêmes fréquences, durées, formes d'onde et enveloppes) en générant des
  fichiers WAV qu'on embarque dans assets/sounds/ et qu'on joue avec expo-audio.

  Lancer :  node scripts/generate-sounds.js
  Produit :  assets/sounds/{tick,tick-urgent,correct,wrong}.wav
*/

const fs = require('fs')
const path = require('path')

const SAMPLE_RATE = 44100

// Génère la forme d'onde brute d'un échantillon pour une fréquence donnée.
function waveform(type, phase) {
  // phase est en radians (2π f t)
  switch (type) {
    case 'square':
      return Math.sin(phase) >= 0 ? 1 : -1
    case 'triangle':
      return (2 / Math.PI) * Math.asin(Math.sin(phase))
    case 'sawtooth': {
      const t = phase / (2 * Math.PI)
      return 2 * (t - Math.floor(t + 0.5))
    }
    case 'sine':
    default:
      return Math.sin(phase)
  }
}

/*
  Ajoute une note (oscillateur + enveloppe) dans un buffer de samples flottants.
  Réplique l'enveloppe du web : montée 10 ms → maintien → fade out 50 ms.
*/
function addTone(buffer, freq, duration, { type = 'sine', volume = 0.2, startAt = 0 } = {}) {
  const startSample = Math.floor(startAt * SAMPLE_RATE)
  const totalSamples = Math.floor(duration * SAMPLE_RATE)
  const attack = 0.01 * SAMPLE_RATE
  const release = Math.min(0.05, duration / 2) * SAMPLE_RATE

  for (let i = 0; i < totalSamples; i++) {
    // Enveloppe d'amplitude
    let env = volume
    if (i < attack) env = (i / attack) * volume
    else if (i > totalSamples - release) env = ((totalSamples - i) / release) * volume

    const phase = (2 * Math.PI * freq * i) / SAMPLE_RATE
    const idx = startSample + i
    if (idx < buffer.length) buffer[idx] += waveform(type, phase) * env
  }
}

// Encode un tableau de samples flottants (-1..1) en WAV PCM 16 bits mono.
function encodeWav(samples) {
  const numSamples = samples.length
  const dataSize = numSamples * 2
  const buffer = Buffer.alloc(44 + dataSize)

  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + dataSize, 4)
  buffer.write('WAVE', 8)
  buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16) // taille du sous-bloc fmt
  buffer.writeUInt16LE(1, 20) // format PCM
  buffer.writeUInt16LE(1, 22) // mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24)
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28) // byte rate
  buffer.writeUInt16LE(2, 32) // block align
  buffer.writeUInt16LE(16, 34) // bits par sample
  buffer.write('data', 36)
  buffer.writeUInt32LE(dataSize, 40)

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2)
  }
  return buffer
}

// Construit un son à partir d'une durée totale et d'une liste de notes.
function buildSound(totalDuration, notes) {
  const buffer = new Float32Array(Math.ceil(totalDuration * SAMPLE_RATE))
  notes.forEach((n) => addTone(buffer, n.freq, n.duration, n.opts))
  return encodeWav(buffer)
}

// ----- Définition des sons (identiques au web sounds.js) -----
const sounds = {
  // Tick discret : square 800 Hz, 0.05 s, volume 0.08
  tick: buildSound(0.06, [{ freq: 800, duration: 0.05, opts: { type: 'square', volume: 0.08 } }]),
  // Tick urgent (dernières secondes) : square 1200 Hz, 0.08 s, volume 0.18
  'tick-urgent': buildSound(0.09, [{ freq: 1200, duration: 0.08, opts: { type: 'square', volume: 0.18 } }]),
  // Bonne réponse : arpège majeur do-mi-sol (C5, E5, G5)
  correct: buildSound(0.5, [
    { freq: 523.25, duration: 0.15, opts: { type: 'sine', volume: 0.25, startAt: 0 } },
    { freq: 659.25, duration: 0.15, opts: { type: 'sine', volume: 0.25, startAt: 0.08 } },
    { freq: 783.99, duration: 0.3, opts: { type: 'sine', volume: 0.25, startAt: 0.16 } },
  ]),
  // Mauvaise réponse : descente mineure E4 → C4
  wrong: buildSound(0.6, [
    { freq: 329.63, duration: 0.2, opts: { type: 'triangle', volume: 0.25, startAt: 0 } },
    { freq: 261.63, duration: 0.4, opts: { type: 'triangle', volume: 0.25, startAt: 0.15 } },
  ]),
}

const outDir = path.join(__dirname, '..', 'assets', 'sounds')
fs.mkdirSync(outDir, { recursive: true })
Object.entries(sounds).forEach(([name, data]) => {
  const file = path.join(outDir, `${name}.wav`)
  fs.writeFileSync(file, data)
  console.log(`✓ ${file} (${(data.length / 1024).toFixed(1)} Ko)`)
})
