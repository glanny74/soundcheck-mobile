/*
  Fenêtres d'aide (portées du web) :
   - HowToPlay      : « Comment ça se joue ? », règles complètes, à la demande
                      (accueil, menu utilisateur)
   - GameOnboarding : mode d'emploi d'une manche, affiché à la PREMIÈRE partie
                      (le drapeau est géré par l'écran de jeu)
  En React Native, une fenêtre par-dessus l'écran = <Modal>.
*/

import { Modal, View, Text, Pressable, ScrollView, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fonts, spacing, radii, type } from '../../theme'
import {
  PLAYABLE_MODES,
  MAX_PLAYERS,
  modesCountLabel,
  POINTS_PER_CORRECT,
  QUESTION_TIME_S,
  roundsLabel,
  SAMPLE_DURATION_S,
} from '../../utils/gameRules'
import { Button, Label, Serif } from './index'

/* ----- Titre de section : « FORMAT d'une partie » ----- */
function SectionLabel({ first, italic }) {
  return (
    <View style={styles.sectionLabel}>
      <Text style={type.label}>
        {first} <Serif color={colors.textSecondary} style={{ fontSize: 15 }}>{italic}</Serif>
      </Text>
    </View>
  )
}

function Fact({ label, value }) {
  return (
    <View style={styles.fact}>
      <Label style={{ marginBottom: 4 }}>{label}</Label>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  )
}

export function HowToPlay({ visible, onClose }) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <ScrollView
          contentContainerStyle={{
            paddingTop: insets.top + spacing.lg,
            paddingBottom: insets.bottom + spacing.lg,
            paddingHorizontal: spacing.md,
          }}
        >
          <View style={styles.panel}>
            <Pressable onPress={onClose} accessibilityLabel="Fermer" style={styles.close} hitSlop={8}>
              <Text style={styles.closeLabel}>×</Text>
            </Pressable>

            <Label style={{ marginBottom: spacing.sm }}>Règles du jeu</Label>
            <Text style={[type.hero, styles.modalTitle]}>Comment</Text>
            <Text style={[type.hero, styles.modalTitle, { marginLeft: '4%', marginBottom: spacing.sm }]}>
              <Serif color={colors.green} style={{ fontSize: 38 }}>ça se joue ?</Serif>
            </Text>

            <Text style={[type.body, { marginBottom: spacing.xl }]}>
              SoundCheck est un blind test multijoueur. Tu écoutes un extrait de musique, tu reconnais le
              morceau, tu marques des points.{' '}
              <Serif color={colors.text} style={{ fontSize: 19 }}>
                De 1 à {MAX_PLAYERS} joueurs sur le même téléphone, ou en ligne.
              </Serif>
            </Text>

            <SectionLabel first="Format" italic="d'une partie" />
            <View style={styles.facts}>
              <Fact label="Manches" value={roundsLabel()} />
              <Fact label="Extrait" value={`${SAMPLE_DURATION_S} sec.`} />
              <Fact label="Réponse" value={`${QUESTION_TIME_S} sec.`} />
              <Fact label="Bonne réponse" value={`+${POINTS_PER_CORRECT} pts`} />
            </View>

            <SectionLabel first={modesCountLabel()} italic="modes de jeu" />
            <View style={{ gap: spacing.md, marginBottom: spacing.xl }}>
              {PLAYABLE_MODES.map((m) => (
                <View key={m.id} style={styles.modeRow}>
                  <Serif color={m.color} style={styles.modeNumber}>
                    {m.number}
                  </Serif>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modeLabel}>{m.label}</Text>
                    <Text style={[type.body, { fontSize: 16, lineHeight: 22 }]}>{m.description}</Text>
                  </View>
                </View>
              ))}
            </View>

            <SectionLabel first="Déroulé" italic="d'une manche" />
            <View style={{ gap: spacing.sm, marginBottom: spacing.xl }}>
              {[
                `Lance l'extrait, écoute pendant ${SAMPLE_DURATION_S} secondes.`,
                'Tape la bonne proposition parmi les 4 affichées.',
                `Sélectionne le joueur qui a trouvé : il marque ${POINTS_PER_CORRECT} points.`,
              ].map((line, i) => (
                <Text key={line} style={[type.body, { fontSize: 16, lineHeight: 23 }]}>
                  <Serif color={colors.green} style={{ fontSize: 18 }}>{`0${i + 1}.  `}</Serif>
                  {line}
                </Text>
              ))}
            </View>

            <Button label="C'est noté" onPress={onClose} />
          </View>
        </ScrollView>
      </View>
    </Modal>
  )
}

function Step({ number, title, body }) {
  return (
    <View style={styles.step}>
      <Serif color={colors.green} style={styles.stepNumber}>
        {number}
      </Serif>
      <View style={{ flex: 1 }}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={[type.body, { fontSize: 15, lineHeight: 22 }]}>{body}</Text>
      </View>
    </View>
  )
}

export function GameOnboarding({ visible, onDismiss }) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onDismiss}>
      <View style={[styles.backdrop, { backgroundColor: 'rgba(10,10,10,0.97)' }]}>
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            paddingTop: insets.top + spacing.lg,
            paddingBottom: insets.bottom + spacing.lg,
            paddingHorizontal: spacing.md,
          }}
        >
          <Text style={[type.label, { marginBottom: spacing.sm }]}>
            SoundCheck — <Serif color={colors.textSecondary} style={{ fontSize: 15 }}>mode d'emploi</Serif>
          </Text>
          <Text style={[type.hero, { fontSize: 40, lineHeight: 38 }]}>Bienvenue.</Text>
          <Text style={[type.hero, { fontSize: 28, lineHeight: 34, marginLeft: '4%', marginBottom: spacing.xl }]}>
            <Serif color={colors.green} style={{ fontSize: 30 }}>comment ça marche.</Serif>
          </Text>

          <View style={{ gap: spacing.lg, marginBottom: spacing.xl }}>
            <Step number="01" title="Écoute l'extrait" body={`${SAMPLE_DURATION_S} secondes pour reconnaître le morceau.`} />
            <Step
              number="02"
              title="Tape la bonne réponse"
              body="4 propositions à l'écran. Le premier qui tape la bonne marque la manche."
            />
            <Step
              number="03"
              title="Sélectionne le joueur"
              body={`Indique qui a trouvé : ce joueur gagne ${POINTS_PER_CORRECT} points.`}
            />
          </View>

          <Text style={[type.body, { fontSize: 15, lineHeight: 22, marginBottom: spacing.xl }]}>
            Pas de course au buzz pendant la lecture. Entre l'étape 02 et 03, le temps est{' '}
            <Serif color={colors.text} style={{ fontSize: 17 }}>figé</Serif> — tu choisis le joueur tranquillement.
          </Text>

          <Button label="C'est compris" onPress={onDismiss} />
        </ScrollView>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(10,10,10,0.92)' },
  panel: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    padding: spacing.lg,
  },
  close: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  closeLabel: { color: colors.textSecondary, fontSize: 22, lineHeight: 24 },
  modalTitle: { fontSize: 36, lineHeight: 36 },
  sectionLabel: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: spacing.sm,
    marginBottom: spacing.md,
  },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md, marginBottom: spacing.xl },
  fact: { width: '50%' },
  factValue: { fontFamily: fonts.display700, fontSize: 17, color: colors.text, fontVariant: ['tabular-nums'] },
  modeRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'baseline' },
  modeNumber: { fontSize: 22, width: 32 },
  modeLabel: { fontFamily: fonts.display700, fontSize: 18, color: colors.text },
  step: {
    flexDirection: 'row',
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    paddingTop: spacing.md,
  },
  stepNumber: { fontSize: 32, lineHeight: 36 },
  stepTitle: { fontFamily: fonts.display700, fontSize: 19, color: colors.text, marginBottom: 2 },
})
