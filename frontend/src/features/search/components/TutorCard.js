import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import CredentialBadge from '../../../components/CredentialBadge';
import StarRating from '../../../components/StarRating';
import { formatCurrency, formatExperience, joinList } from '../../../utils/formatters';
import { tokens } from '../../../theme/tokens';

export default function TutorCard({ tutor, onPress }) {
  const initials = (tutor.fullName || 'Tutor')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View ${tutor.fullName}'s profile`}
      onPress={() => onPress(tutor)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.header}>
        {tutor.picture ? (
          <Image
            accessibilityLabel={`${tutor.fullName} profile picture`}
            source={{ uri: tutor.picture }}
            style={styles.avatarImage}
          />
        ) : (
          <View style={styles.avatar}>
            <Text style={styles.initials}>{initials}</Text>
          </View>
        )}
        <View style={styles.identity}>
          <Text style={styles.name} numberOfLines={1}>{tutor.fullName}</Text>
          <Text style={styles.experience}>{formatExperience(tutor.experienceYears)}</Text>
        </View>
        <CredentialBadge credentialStatus={tutor.credentialStatus} />
      </View>

      <View style={styles.details}>
        <Text style={styles.label}>Education</Text>
        <Text style={styles.value} numberOfLines={2}>
          {tutor.education || tutor.category || 'Not specified'}
        </Text>
        {tutor.institution ? (
          <>
            <Text style={styles.label}>Institution</Text>
            <Text style={styles.value} numberOfLines={1}>{tutor.institution}</Text>
          </>
        ) : null}
        <Text style={styles.label}>Subjects</Text>
        <Text style={styles.value} numberOfLines={2}>{joinList(tutor.subjects)}</Text>
        <Text style={styles.label}>Grades</Text>
        <Text style={styles.value} numberOfLines={1}>{joinList(tutor.gradeLevels)}</Text>
        <Text style={styles.label}>Service areas</Text>
        <Text style={styles.value} numberOfLines={1}>{joinList(tutor.serviceAreas)}</Text>
        <Text style={styles.label}>Languages</Text>
        <Text style={styles.value} numberOfLines={1}>{joinList(tutor.languages)}</Text>
      </View>

      <View style={styles.footer}>
        <StarRating value={tutor.ratingAvg} count={tutor.ratingCount} />
        {tutor.rates ? (
          <Text style={styles.rate}>
            {formatCurrency(tutor.rates.amount, tutor.rates.currency)}
            {tutor.rates.pricingUnit ? ` / ${tutor.rates.pricingUnit}` : ''}
          </Text>
        ) : (
          <Text style={styles.rate}>Rate not listed</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radii.lg,
    borderWidth: 1,
    marginHorizontal: tokens.spacing.md,
    marginBottom: tokens.spacing.md,
    padding: tokens.spacing.lg,
  },
  pressed: { opacity: 0.75 },
  header: { alignItems: 'flex-start', flexDirection: 'row', gap: tokens.spacing.sm },
  avatar: {
    alignItems: 'center',
    backgroundColor: tokens.colors.primaryLight,
    borderRadius: tokens.radii.full,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  avatarImage: {
    borderRadius: tokens.radii.full,
    height: 48,
    width: 48,
  },
  initials: { color: tokens.colors.primary, fontSize: 16, fontWeight: '800' },
  identity: { flex: 1, minWidth: 0 },
  name: { color: tokens.colors.textPrimary, fontSize: 17, fontWeight: '800' },
  experience: { color: tokens.colors.textSecondary, marginTop: 2 },
  details: { marginTop: tokens.spacing.md },
  label: {
    color: tokens.colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
  },
  value: { color: tokens.colors.textPrimary, marginTop: 2 },
  footer: {
    alignItems: 'center',
    borderTopColor: tokens.colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: tokens.spacing.md,
    paddingTop: tokens.spacing.sm,
  },
  rate: { color: tokens.colors.primary, fontWeight: '800' },
});