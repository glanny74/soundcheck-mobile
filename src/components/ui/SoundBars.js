/*
  SoundBars — visualiseur aux couleurs du logo SoundCheck (porté du web).
  ---------------------------------------------------------------------------
  Six barres arrondies, du vert au violet comme le symbole du logo.
   - active = true  : les barres ondulent pendant que l'extrait joue ;
   - active = false : elles reprennent la forme du logo, immobiles.

  Différence avec le web : le navigateur analyse les fréquences du son (Web
  Audio) pour que chaque barre suive sa bande. Sur téléphone, cette analyse
  passe par une API qui demande l'accès au micro sur Android : on garde donc
  l'animation en vague, celle que le web utilise quand le son ne peut pas être
  analysé. Respecte le réglage « Réduire les animations » du téléphone.
*/

import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, View, AccessibilityInfo, StyleSheet } from 'react-native'

const BAR_COLORS = ['#1DB954', '#39A575', '#559195', '#707DB6', '#8C69D6', '#A855F7']
// Forme du symbole du logo (hauteur de chaque barre, en fraction).
const LOGO_HEIGHTS = [0.55, 0.38, 0.21, 0.45, 0.71, 1]

export default function SoundBars({ active = true, height = 56, barWidth = 8, gap = 4 }) {
  const values = useRef(LOGO_HEIGHTS.map((h) => new Animated.Value(h))).current
  const [reduceMotion, setReduceMotion] = useState(false)

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!active || reduceMotion) {
      // Retour à la forme du logo.
      const back = Animated.parallel(
        values.map((v, i) =>
          Animated.timing(v, { toValue: LOGO_HEIGHTS[i], duration: 400, useNativeDriver: true })
        )
      )
      back.start()
      return () => back.stop()
    }

    // Vague : chaque barre oscille entre 20 % et 95 %, décalée de 120 ms.
    const loops = values.map((v, i) =>
      Animated.sequence([
        Animated.delay(i * 120),
        Animated.loop(
          Animated.sequence([
            Animated.timing(v, {
              toValue: 0.95,
              duration: 450,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(v, {
              toValue: 0.2,
              duration: 450,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
          ])
        ),
      ])
    )
    loops.forEach((l) => l.start())
    return () => loops.forEach((l) => l.stop())
  }, [active, reduceMotion, values])

  return (
    <View style={[styles.row, { height, gap }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {BAR_COLORS.map((color, i) => (
        // Barre pleine hauteur, glissée vers le bas dans une « fente » qui la
        // coupe : animé par le moteur natif (translateY), sans occuper le fil
        // JavaScript — important en ligne, où ses minuteries cadrent le départ
        // commun. Bouts toujours ronds (le bas via la fente, le haut via la barre).
        <View key={color} style={{ width: barWidth, height, borderRadius: barWidth, overflow: 'hidden' }}>
          <Animated.View
            style={{
              width: barWidth,
              height,
              borderRadius: barWidth,
              backgroundColor: color,
              transform: [
                { translateY: values[i].interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) },
              ],
            }}
          />
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
})
