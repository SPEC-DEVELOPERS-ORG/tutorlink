import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { tokens } from '../../../theme/tokens';
import { t } from '../../../i18n';
import { HELP_FAQS, HELP_TOPICS } from '../data/helpContent';

export function HelpScreen({ navigation }) {
  const [expandedId, setExpandedId] = useState(null);

  const toggleFaq = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>{t('help.title')}</Text>
        <Text style={styles.subtitle}>{t('help.subtitle')}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('help.guidesTitle')}</Text>
        <View style={styles.list}>
          {HELP_TOPICS.map((topic) => {
            const title = t(topic.titleKey);
            return (
              <Pressable
                key={topic.id}
                accessibilityRole="button"
                accessibilityLabel={title}
                onPress={() => navigation?.navigate('HelpDetail', { topicId: topic.id })}
                style={({ pressed }) => [pressed && styles.pressed]}
              >
                <Card style={styles.topicCard}>
                  <View
                    style={styles.iconCircle}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  >
                    <Ionicons name={topic.icon} size={20} color={tokens.colors.primary} />
                  </View>
                  <View style={styles.topicBody}>
                    <Text style={styles.topicTitle}>{title}</Text>
                    <Text style={styles.topicSummary}>{t(topic.summaryKey)}</Text>
                  </View>
                  <View
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  >
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={tokens.colors.textMuted}
                    />
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('help.faqTitle')}</Text>
        <View style={styles.list}>
          {HELP_FAQS.map((item) => {
            const isOpen = expandedId === item.id;
            const question = t(item.questionKey);
            return (
              <Card key={item.id} style={styles.faqCard}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={question}
                  accessibilityState={{ expanded: isOpen }}
                  onPress={() => toggleFaq(item.id)}
                  style={styles.faqHeader}
                >
                  <Text style={styles.faqQuestion}>{question}</Text>
                  <View
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  >
                    <Ionicons
                      name={isOpen ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={tokens.colors.textMuted}
                    />
                  </View>
                </Pressable>
                {isOpen ? (
                  <Text style={styles.faqAnswer}>{t(item.answerKey)}</Text>
                ) : null}
              </Card>
            );
          })}
        </View>
      </View>

      <Card style={styles.noticeCard}>
        <Text style={styles.noticeText}>{t('credentialNotice')}</Text>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  subtitle: { fontSize: 13, color: tokens.colors.textSecondary, lineHeight: 19 },
  section: { gap: tokens.spacing.sm },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: tokens.colors.textPrimary },
  list: { gap: tokens.spacing.sm },
  pressed: { opacity: 0.85 },
  topicCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: tokens.radii.full,
    backgroundColor: tokens.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicBody: { flex: 1, gap: 2 },
  topicTitle: { fontSize: 15, fontWeight: '600', color: tokens.colors.textPrimary },
  topicSummary: { fontSize: 12, color: tokens.colors.textSecondary, lineHeight: 17 },
  faqCard: { gap: tokens.spacing.sm },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacing.sm,
  },
  faqQuestion: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: tokens.colors.textPrimary,
  },
  faqAnswer: {
    fontSize: 13,
    color: tokens.colors.textSecondary,
    lineHeight: 19,
  },
  noticeCard: {
    backgroundColor: tokens.colors.infoBg,
    borderColor: tokens.colors.infoBg,
  },
  noticeText: {
    fontSize: 12,
    color: tokens.colors.info,
    lineHeight: 18,
  },
});
