import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { CredentialBadge } from '../../../components/CredentialBadge';
import { EmptyState } from '../../../components/EmptyState';
import { AppButton } from '../../../components/AppButton';
import { tokens } from '../../../theme/tokens';
import { t } from '../../../i18n';
import { findHelpTopic } from '../data/helpContent';

export function HelpDetailScreen({ navigation, route }) {
  const topicId = route?.params?.topicId;
  const topic = findHelpTopic(topicId);

  if (!topic) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="help-circle-outline"
          title={t('help.topicNotFoundTitle')}
          message={t('help.topicNotFoundMessage')}
          actionLabel={t('common.back')}
          onAction={() => navigation?.goBack?.()}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>{t(topic.titleKey)}</Text>
        <Text style={styles.subtitle}>{t(topic.summaryKey)}</Text>
      </View>

      {topic.showCredentialBadges ? (
        <Card style={styles.badgesCard}>
          <Text style={styles.badgesHeading}>{t('help.topics.credentials.badgesHeading')}</Text>
          <CredentialBadge status="Verified" showNote />
          <CredentialBadge status="Pending" />
        </Card>
      ) : null}

      <Card style={styles.bodyCard}>
        {topic.bodyKeys.map((key) => (
          <Text key={key} style={styles.paragraph}>
            {t(key)}
          </Text>
        ))}
      </Card>

      <AppButton
        title={t('common.back')}
        variant="secondary"
        onPress={() => navigation?.goBack?.()}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  subtitle: { fontSize: 13, color: tokens.colors.textSecondary, lineHeight: 19 },
  badgesCard: { gap: tokens.spacing.md },
  badgesHeading: { fontSize: 14, fontWeight: '700', color: tokens.colors.textPrimary },
  bodyCard: { gap: tokens.spacing.md },
  paragraph: { fontSize: 14, color: tokens.colors.textSecondary, lineHeight: 21 },
});
