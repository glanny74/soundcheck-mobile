/*
  Logo SoundCheck (repris du web).
   - LogoSymbol   : six barres en dégradé vert → violet, logo compact des en-têtes
   - LogoVertical : symbole au-dessus du nom, affiché sur l'accueil
*/

import Svg, { Defs, LinearGradient, Stop, G, Rect, SvgXml } from 'react-native-svg'
import { LOGO_VERTICAL_XML } from './logoVerticalXml'

// Barres du symbole (public/logo/soundcheck-symbol.svg, viewBox 120×120).
const BARS = [
  { x: 9, y: 58, h: 46 },
  { x: 27, y: 72, h: 32 },
  { x: 45, y: 86, h: 18 },
  { x: 63, y: 66, h: 38 },
  { x: 81, y: 44, h: 60 },
  { x: 99, y: 20, h: 84 },
]

export function LogoSymbol({ size = 32 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessibilityLabel="SoundCheck">
      <Defs>
        <LinearGradient id="sc-g" x1="0" y1="0" x2="120" y2="0" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#1DB954" />
          <Stop offset="1" stopColor="#A855F7" />
        </LinearGradient>
      </Defs>
      <G fill="url(#sc-g)">
        {BARS.map((b) => (
          <Rect key={b.x} x={b.x} y={b.y} width={12} height={b.h} rx={6} />
        ))}
      </G>
    </Svg>
  )
}

// Rapport largeur/hauteur du logo vertical : 290 × 194.
export function LogoVertical({ width = 224 }) {
  return <SvgXml xml={LOGO_VERTICAL_XML} width={width} height={(width * 194) / 290} />
}
