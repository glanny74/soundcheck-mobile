/*
  UserMenu — pastille avatar + menu (porté du web), affiché sur l'accueil.
  ---------------------------------------------------------------------------
   - Compte  : Mon profil, Mon historique, Comment jouer ?, Se déconnecter
   - Invité  : rappel « parties non sauvegardées », Comment jouer ?, Quitter
               le mode invité
  Le composant ne navigue pas lui-même : il reçoit les actions en props.
  Sur téléphone, le menu s'ouvre dans un <Modal> transparent : un toucher en
  dehors le ferme (équivalent du « clic en dehors » du web).
*/

import { useState } from 'react'
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fonts, spacing, radii, type } from '../../theme'
import { useAuth } from '../../contexts/AuthContext'
import { Serif } from './index'

function MenuItem({ number, accent = colors.green, label, onPress, last }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.item, !last && styles.itemBorder, pressed && { backgroundColor: 'rgba(255,255,255,0.04)' }]}
    >
      <Serif color={accent} style={{ fontSize: 16, width: 26 }}>
        {number}
      </Serif>
      <Text style={styles.itemLabel}>{label}</Text>
      <Text style={styles.arrow}>→</Text>
    </Pressable>
  )
}

export default function UserMenu({ isGuest, onProfile, onHistory, onLogout, onHelp }) {
  const insets = useSafeAreaInsets()
  const { user, profile } = useAuth()
  const [open, setOpen] = useState(false)

  const displayName = isGuest
    ? 'Invité'
    : profile?.username || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Joueur'
  const initial = displayName.charAt(0).toUpperCase()

  function run(action) {
    setOpen(false)
    action?.()
  }

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Menu de ${displayName}`}
        style={styles.trigger}
      >
        <View style={[styles.avatar, isGuest ? styles.avatarGuest : styles.avatarUser]}>
          <Text style={[styles.avatarLabel, { color: isGuest ? colors.textSecondary : colors.green }]}>{initial}</Text>
        </View>
        <View>
          <Text style={[type.label, { fontSize: 10, lineHeight: 13 }]}>
            {isGuest ? (
              <>
                Mode <Serif color={colors.green} style={{ fontSize: 13 }}>invité</Serif>
              </>
            ) : (
              'Connecté'
            )}
          </Text>
          <Text style={styles.name} numberOfLines={1}>
            {displayName}
          </Text>
        </View>
        <Text style={styles.caret}>▾</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={[styles.panel, { marginTop: insets.top + 64 }]} onPress={() => {}}>
            {!isGuest ? (
              <>
                <View style={styles.header}>
                  <Text style={[type.label, { marginBottom: 4 }]}>
                    Connecté <Serif style={{ fontSize: 15 }}>en tant que</Serif>
                  </Text>
                  <Text style={styles.headerName} numberOfLines={1}>
                    {displayName}
                  </Text>
                  {user?.email ? (
                    <Text style={styles.email} numberOfLines={1}>
                      {user.email}
                    </Text>
                  ) : null}
                </View>
                <MenuItem number="01" label="Mon profil" onPress={() => run(onProfile)} />
                <MenuItem number="02" label="Mon historique" onPress={() => run(onHistory)} />
                <MenuItem number="03" accent={colors.textSecondary} label="Comment jouer ?" onPress={() => run(onHelp)} />
                <MenuItem number="04" label="Se déconnecter" onPress={() => run(onLogout)} last />
              </>
            ) : (
              <>
                <View style={styles.header}>
                  <Text style={[type.label, { marginBottom: 4 }]}>
                    Mode <Serif style={{ fontSize: 15 }}>invité</Serif>
                  </Text>
                  <Text style={styles.email}>Tes parties ne sont pas sauvegardées.</Text>
                </View>
                <MenuItem number="01" accent={colors.textSecondary} label="Comment jouer ?" onPress={() => run(onHelp)} />
                <MenuItem number="02" label="Quitter le mode invité" onPress={() => run(onLogout)} last />
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: 6,
    paddingRight: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    maxWidth: 220,
  },
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  avatarGuest: { backgroundColor: 'rgba(255,255,255,0.10)' },
  avatarUser: { backgroundColor: 'rgba(29,185,84,0.20)' },
  avatarLabel: { fontFamily: fonts.display700, fontSize: 14 },
  name: { fontFamily: fonts.display600, fontSize: 14, color: colors.text, maxWidth: 120 },
  caret: { color: colors.textTertiary, fontSize: 12, marginLeft: 2 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'flex-end', paddingHorizontal: spacing.md },
  panel: {
    width: 260,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  header: { paddingHorizontal: spacing.md, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  headerName: { fontFamily: fonts.display600, fontSize: 15, color: colors.text },
  email: { fontFamily: fonts.sans400, fontSize: 13, color: colors.textTertiary, marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, minHeight: 50 },
  itemBorder: { borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  itemLabel: { flex: 1, fontFamily: fonts.sans500, fontSize: 15, color: colors.text },
  arrow: { color: colors.textTertiary, fontSize: 13 },
})
