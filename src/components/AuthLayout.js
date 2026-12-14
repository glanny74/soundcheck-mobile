/*
  AuthLayout — squelette commun des écrans d'authentification (porté du web).
  ---------------------------------------------------------------------------
  Bouton retour, symbole du logo + étape en italique (« connexion »…), grand
  titre avec un mot en italique vert, description, contenu, puis un pied de
  page séparé (lien vers l'autre écran).
*/

import { View, Text, StyleSheet } from 'react-native'
import { colors, spacing, type } from '../theme'
import { BackButton, HeroTitle, Screen, Serif } from './ui'
import { LogoSymbol } from './ui/Logo'

export default function AuthLayout({ step, title, italicWord, description, onBack, backLabel, children, footer }) {
  return (
    <Screen keyboard>
      {onBack ? <BackButton onPress={onBack} label={backLabel} /> : null}

      <View style={[styles.step, onBack && { marginTop: spacing.xl }]}>
        <LogoSymbol size={30} />
        <Serif color={colors.textSecondary} style={{ fontSize: 16 }}>
          {step}
        </Serif>
      </View>

      <HeroTitle first={title} italic={italicWord} size={54} style={{ marginTop: spacing.lg }} />

      {description ? <Text style={[type.body, { marginTop: spacing.lg }]}>{description}</Text> : null}

      <View style={{ marginTop: spacing.xl }}>{children}</View>

      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  footer: {
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
})
