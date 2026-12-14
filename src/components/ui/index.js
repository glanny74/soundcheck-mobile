/*
  Composants d'interface communs — équivalents mobiles des classes du web
  (.btn-primary, .btn-secondary, .btn-back, .label, .serif-italic, pilules…).
  ---------------------------------------------------------------------------
  Refonte UI du web : actions = boutons PLEINS arrondis, retours = pilules
  avec chevron, un seul accent (vert), textes et cibles tactiles généreux
  (≥ 44 px).
*/

import { useState } from 'react'
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { colors, fonts, spacing, radii, type } from '../../theme'
import * as haptics from '../../utils/haptics'

/* ----- Texte : étiquette en petites capitales (.label) ----- */
export function Label({ children, style, color, ...props }) {
  return (
    <Text style={[type.label, color && { color }, style]} {...props}>
      {children}
    </Text>
  )
}

/* ----- Texte : italique éditorial (.serif-italic), à imbriquer dans un Text ----- */
export function Serif({ children, style, color }) {
  return <Text style={[type.serif, color && { color }, style]}>{children}</Text>
}

/* ----- Grand titre sur deux lignes : « Les » / « joueurs. » en italique vert ----- */
export function HeroTitle({ first, italic, size = 52, inline = false, style }) {
  const base = { fontSize: size, lineHeight: size * 0.95 }
  if (inline) {
    return (
      <Text style={[type.hero, base, style]}>
        {first ? <Text>{first} </Text> : null}
        <Serif color={colors.green} style={{ fontSize: size }}>
          {italic}
        </Serif>
      </Text>
    )
  }
  return (
    <View style={style}>
      {first ? <Text style={[type.hero, base]}>{first}</Text> : null}
      <Text style={[type.hero, base, { marginLeft: '7%' }]}>
        <Serif color={colors.green} style={{ fontSize: size * 1.02 }}>
          {italic}
        </Serif>
      </Text>
    </View>
  )
}

/* ----- Bouton d'action : plein (primary) ou contour neutre (secondary) ----- */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
  accessibilityLabel,
}) {
  const primary = variant === 'primary'
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.btn,
        primary ? styles.btnPrimary : styles.btnSecondary,
        (disabled || loading) && { opacity: 0.4 },
        pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? colors.bg : colors.text} />
      ) : (
        <Text style={[styles.btnLabel, { color: primary ? colors.bg : colors.text }]}>{label}</Text>
      )}
    </Pressable>
  )
}

/* ----- Bouton retour : pilule avec chevron (ou croix pour « Quitter ») ----- */
export function BackButton({ label = 'Retour', onPress, icon = 'chevron', style }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.back, pressed && { borderColor: 'rgba(255,255,255,0.25)' }, style]}
    >
      {({ pressed }) => (
        <>
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
            <Path
              d={icon === 'close' ? 'M18 6 6 18M6 6l12 12' : 'M15 18l-6-6 6-6'}
              stroke={pressed ? colors.text : colors.textSecondary}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
          <Text style={[styles.backLabel, pressed && { color: colors.text }]}>{label}</Text>
        </>
      )}
    </Pressable>
  )
}

/* ----- Pilule de choix (genre, difficulté) ----- */
export function Pill({ label, active, onPress, style }) {
  return (
    <Pressable
      onPress={() => {
        if (!active) haptics.select()
        onPress?.()
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[styles.pill, active ? styles.pillActive : styles.pillIdle, style]}
    >
      <Text style={[styles.pillLabel, { color: active ? colors.bg : colors.textSecondary }]}>{label}</Text>
    </Pressable>
  )
}

/* ----- Contrôle segmenté style iOS (nombre de manches, langue) ----- */
export function SegmentedControl({ options, value, onChange, renderLabel, big = false }) {
  return (
    <View style={styles.segment}>
      {options.map((opt) => {
        const active = value === opt
        return (
          <Pressable
            key={String(opt)}
            onPress={() => {
              if (!active) haptics.select()
              onChange(opt)
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.segmentItem, active && { backgroundColor: colors.green }]}
          >
            <Text
              style={[
                big ? styles.segmentBig : styles.segmentLabel,
                { color: active ? colors.bg : colors.textSecondary },
              ]}
            >
              {renderLabel ? renderLabel(opt) : String(opt)}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/* ----- Champ « ligne tracée » : étiquette + saisie soulignée (vert au focus) ----- */
export function FieldLine({ label, style, inputStyle, ...inputProps }) {
  const [focused, setFocused] = useState(false)
  return (
    <View style={[styles.field, focused && { borderBottomColor: colors.green }, style]}>
      {label ? <Label style={{ marginBottom: 4 }}>{label}</Label> : null}
      <TextInput
        placeholderTextColor={colors.textTertiary}
        selectionColor={colors.green}
        style={[styles.fieldInput, inputStyle]}
        {...inputProps}
        onFocus={(e) => {
          setFocused(true)
          inputProps.onFocus?.(e)
        }}
        onBlur={(e) => {
          setFocused(false)
          inputProps.onBlur?.(e)
        }}
      />
    </View>
  )
}

/* ----- Message d'erreur : « erreur — … » ----- */
export function ErrorText({ children, style }) {
  if (!children) return null
  return (
    <Text style={[styles.error, style]}>
      <Serif>erreur — </Serif>
      {children}
    </Text>
  )
}

/* ----- Séparateur « ou » ----- */
export function OrSeparator({ style }) {
  return (
    <View style={[styles.orRow, style]}>
      <View style={styles.orLine} />
      <Label>ou</Label>
      <View style={styles.orLine} />
    </View>
  )
}

/*
  Squelette d'écran : zones sûres, fond, marges latérales de 16 px (px-4 du
  web), contenu défilant et, en option, une barre d'action collée en bas
  (comme le bouton « Démarrer » sticky du web sur téléphone).
*/
export function Screen({ children, footer, scroll = true, keyboard = false, contentStyle, scrollRef }) {
  const insets = useSafeAreaInsets()
  const body = scroll ? (
    <ScrollView
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.md, paddingBottom: footer ? spacing.xl : insets.bottom + spacing.xl },
        contentStyle,
      ]}
    >
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        styles.content,
        { flex: 1, paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg },
        contentStyle,
      ]}
    >
      {children}
    </View>
  )

  const inner = (
    <View style={styles.screen}>
      {body}
      {footer ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>{footer}</View>
      ) : null}
    </View>
  )

  if (!keyboard) return inner
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {inner}
    </KeyboardAvoidingView>
  )
}

/* ----- En-tête d'écran : retour à gauche, étiquette à droite ----- */
export function ScreenHeader({ onBack, backLabel, backIcon, right }) {
  return (
    <View style={styles.header}>
      {onBack ? <BackButton onPress={onBack} label={backLabel} icon={backIcon} /> : <View />}
      {typeof right === 'string' ? <Label>{right}</Label> : right ?? null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.md },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    gap: spacing.sm,
    backgroundColor: 'rgba(10, 10, 10, 0.95)',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  btn: {
    minHeight: 52,
    borderRadius: radii.full,
    paddingHorizontal: spacing.xl,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: { backgroundColor: colors.green },
  btnSecondary: {
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  btnLabel: { fontFamily: fonts.display600, fontSize: 17, lineHeight: 20 },
  back: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingLeft: 10,
    paddingRight: spacing.md,
    borderRadius: radii.full,
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  backLabel: { fontFamily: fonts.sans400, fontSize: 14, color: colors.textSecondary },
  pill: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: radii.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: colors.green, borderColor: colors.green },
  pillIdle: { backgroundColor: colors.elevated, borderColor: colors.border },
  pillLabel: { fontFamily: fonts.sans500, fontSize: 16 },
  segment: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: 4,
    padding: 6,
    borderRadius: radii.full,
    backgroundColor: 'rgba(35, 35, 35, 0.6)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentItem: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentLabel: { fontFamily: fonts.sans600, fontSize: 15 },
  segmentBig: { fontFamily: fonts.display700, fontSize: 24, fontVariant: ['tabular-nums'] },
  field: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: spacing.sm,
  },
  fieldInput: {
    color: colors.text,
    fontFamily: fonts.sans500,
    fontSize: 18,
    paddingVertical: spacing.sm,
  },
  error: { fontFamily: fonts.sans400, fontSize: 15, lineHeight: 21, color: colors.danger },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  orLine: { flex: 1, height: 1, backgroundColor: colors.border },
})
