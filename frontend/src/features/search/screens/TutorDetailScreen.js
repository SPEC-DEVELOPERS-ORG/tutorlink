import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import CredentialBadge from '../../../components/CredentialBadge';
import EmptyState from '../../../components/EmptyState';
import ErrorState from '../../../components/ErrorState';
import LoadingState from '../../../components/LoadingState';
import ScreenContainer from '../../../components/ScreenContainer';
import StarRating from '../../../components/StarRating';
import { en } from '../../../i18n/en';
import { tokens } from '../../../theme/tokens';
import { formatCurrency, formatExperience, joinList } from '../../../utils/formatters';
import { getTutorProfile } from '../services/searchApi';

function DetailSection({ title, children }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export default function TutorDetailScreen({ route }) {
  const initialTutor = route?.params?.tutor ?? null;
  const tutorId = route?.params?.tutorId ?? initialTutor?.id;
  const [tutor, setTutor] = useState(initialTutor);
  const [loading, setLoading] = useState(Boolean(tutorId));
  const [error, setError] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const loadProfile = React.useCallback(() => {
    let active = true;
    if (!tutorId) {
      setLoading(false);
      setError(new Error('Tutor profile is unavailable.'));
      setLoadFailed(true);
      return () => {};
    }

    setLoading(true);
    setError(null);
    setLoadFailed(false);
    getTutorProfile(tutorId)
      .then((profile) => {
        if (!active) return;
        if (!profile) {
          setTutor(null);
          setLoadFailed(true);
          setError(new Error('Tutor profile is unavailable.'));
          return;
        }
        setTutor(profile);
      })
      .catch((requestError) => {
        if (!active) return;
        setLoadFailed(true);
        setError(requestError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tutorId]);

  useEffect(() => loadProfile(), [loadProfile]);

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState label="Loading tutor profile..." />
      </ScreenContainer>
    );
  }

  if (loadFailed && error && (error.status === 403 || error.status === 404)) {
    return (
      <ScreenContainer>
        <EmptyState
          title="Profile unavailable"
          message="This tutor profile is no longer available or you do not have permission to view it."
        />
      </ScreenContainer>
    );
  }

  if (loadFailed && error && !tutor) {
    return (
      <ScreenContainer>
        <ErrorState
          message={error.message}
          retryLabel="Try again"
          onRetry={() => {
            setLoadFailed(false);
            setLoading(true);
            loadProfile();
          }}
        />
      </ScreenContainer>
    );
  }

  if (!tutor) {
    return (
      <ScreenContainer>
        <EmptyState title="Profile unavailable" message="This tutor profile could not be opened." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.content}>
        {loadFailed && error ? (
          <ErrorState message={error.message} retryLabel="Try again" onRetry={loadProfile} />
        ) : null}
        <View style={styles.identity}>
          <Text style={styles.name}>{tutor.fullName}</Text>
          <Text style={styles.experience}>{formatExperience(tutor.experienceYears)}</Text>
          <View style={styles.badges}>
            <CredentialBadge credentialStatus={tutor.credentialStatus} />
            <StarRating value={tutor.ratingAvg} count={tutor.ratingCount} />
          </View>
        </View>

        {tutor.credentialStatus === 'Verified' ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>{en.credentialNotice}</Text>
          </View>
        ) : null}

        {tutor.description ? (
          <DetailSection title="About">
            <Text style={styles.body}>{tutor.description}</Text>
          </DetailSection>
        ) : null}

        <DetailSection title="Qualifications">
          <Text style={styles.body}>{tutor.education || 'Not specified'}</Text>
          {tutor.institution ? <Text style={styles.secondary}>{tutor.institution}</Text> : null}
          {tutor.category ? <Text style={styles.secondary}>{tutor.category}</Text> : null}
        </DetailSection>

        <DetailSection title="Subjects">
          <Text style={styles.body}>{joinList(tutor.subjects)}</Text>
        </DetailSection>

        <DetailSection title="Grade levels">
          <Text style={styles.body}>{joinList(tutor.gradeLevels)}</Text>
        </DetailSection>

        <DetailSection title="Languages">
          <Text style={styles.body}>{joinList(tutor.languages)}</Text>
        </DetailSection>

        <DetailSection title="Service areas">
          <Text style={styles.body}>{joinList(tutor.serviceAreas)}</Text>
        </DetailSection>

        {tutor.rates ? (
          <DetailSection title="Rate">
            <Text style={styles.body}>
              {formatCurrency(tutor.rates.amount, tutor.rates.currency)}
              {tutor.rates.pricingUnit ? ` / ${tutor.rates.pricingUnit}` : ''}
            </Text>
          </DetailSection>
        ) : null}

        {tutor.availability?.length ? (
          <DetailSection title="Availability">
            {tutor.availability.map((window, index) => (
              <Text key={`${window.dayOfWeek}-${window.startTime}-${index}`} style={styles.body}>
                {window.dayOfWeek}: {window.startTime}–{window.endTime}
              </Text>
            ))}
          </DetailSection>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: tokens.spacing.lg, paddingBottom: tokens.spacing.xxl },
  identity: {
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radii.lg,
    borderWidth: 1,
    padding: tokens.spacing.lg,
  },
  name: { color: tokens.colors.textPrimary, fontSize: 24, fontWeight: '800' },
  experience: { color: tokens.colors.textSecondary, marginTop: 4 },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
    marginTop: tokens.spacing.md,
  },
  notice: {
    backgroundColor: tokens.colors.infoBg,
    borderRadius: tokens.radii.md,
    marginTop: tokens.spacing.md,
    padding: tokens.spacing.md,
  },
  noticeText: { color: tokens.colors.info, lineHeight: 20 },
  section: {
    borderBottomColor: tokens.colors.border,
    borderBottomWidth: 1,
    paddingVertical: tokens.spacing.lg,
  },
  sectionTitle: {
    color: tokens.colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
    marginBottom: tokens.spacing.sm,
  },
  body: { color: tokens.colors.textPrimary, lineHeight: 22 },
  secondary: { color: tokens.colors.textSecondary, marginTop: 4 },
});
