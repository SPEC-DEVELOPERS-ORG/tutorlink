import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  GRADE_LEVELS,
  JIMMA_NEIGHBORHOODS,
  LANGUAGES,
  SUBJECTS,
  SCHEDULES,
} from '../../../config/constants';
import { tokens } from '../../../theme/tokens';

const GENDER_OPTIONS = ['', 'Female', 'Male'];
const SORT_OPTIONS = [
  ['rating', 'Highest rated'],
  ['lowestPrice', 'Lowest price'],
  ['highestPrice', 'Highest price'],
  ['experience', 'Most experienced'],
];

function ChoiceRow({ label, options, value, onChange }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.choices}>
          {options.map((option) => {
            const optionValue = typeof option === 'string' ? option : option[0];
            const optionLabel = typeof option === 'string' ? (option || 'Any') : option[1];
            const active = value === optionValue;
            return (
              <Pressable
                key={optionValue || 'any'}
                onPress={() => onChange(optionValue)}
                style={[styles.choice, active && styles.choiceActive]}
              >
                <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                  {optionLabel}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

export default function SearchFiltersModal({ visible, filters, onApply, onClose }) {
  const [draft, setDraft] = useState(filters);

  React.useEffect(() => {
    if (visible) setDraft(filters);
  }, [visible, filters]);

  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Filter tutors</Text>
          <Pressable onPress={onClose}>
            <Text style={styles.close}>Close</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <ChoiceRow label="Subject" options={SUBJECTS} value={draft.subject} onChange={(value) => update('subject', value)} />
          <ChoiceRow label="Grade level" options={GRADE_LEVELS} value={draft.gradeLevel} onChange={(value) => update('gradeLevel', value)} />
          <ChoiceRow label="Neighborhood" options={JIMMA_NEIGHBORHOODS} value={draft.neighborhood} onChange={(value) => update('neighborhood', value)} />
          <ChoiceRow label="Language" options={LANGUAGES} value={draft.language} onChange={(value) => update('language', value)} />
          <ChoiceRow label="Preferred schedule" options={SCHEDULES} value={draft.schedule} onChange={(value) => update('schedule', value)} />
          <ChoiceRow label="Tutor gender" options={GENDER_OPTIONS} value={draft.gender} onChange={(value) => update('gender', value)} />
          <ChoiceRow label="Sort by" options={SORT_OPTIONS} value={draft.sort} onChange={(value) => update('sort', value)} />
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Budget (ETB)</Text>
            <View style={styles.budgetRow}>
              <TextInput
                keyboardType="numeric"
                onChangeText={(value) => update('minRate', value)}
                placeholder="Minimum"
                style={styles.input}
                value={draft.minRate ? String(draft.minRate) : ''}
              />
              <TextInput
                keyboardType="numeric"
                onChangeText={(value) => update('maxRate', value)}
                placeholder="Maximum"
                style={styles.input}
                value={draft.maxRate ? String(draft.maxRate) : ''}
              />
            </View>
          </View>
        </ScrollView>
        <View style={styles.actions}>
          <Pressable
            style={styles.clearButton}
            onPress={() => setDraft({ page: 1, limit: 10 })}
          >
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
          <Pressable
            style={styles.applyButton}
            onPress={() => onApply({ ...draft, page: 1 })}
          >
            <Text style={styles.applyText}>Apply filters</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.colors.surface },
  header: {
    alignItems: 'center',
    borderBottomColor: tokens.colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: tokens.spacing.lg,
    paddingTop: tokens.spacing.xl,
    paddingBottom: tokens.spacing.md,
  },
  title: { color: tokens.colors.textPrimary, fontSize: 20, fontWeight: '800' },
  close: { color: tokens.colors.primary, fontWeight: '700' },
  content: { padding: tokens.spacing.lg },
  field: { marginBottom: tokens.spacing.lg },
  fieldLabel: { color: tokens.colors.textPrimary, fontWeight: '700', marginBottom: tokens.spacing.sm },
  choices: { flexDirection: 'row', gap: tokens.spacing.sm },
  choice: {
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.sm,
  },
  choiceActive: { backgroundColor: tokens.colors.primary, borderColor: tokens.colors.primary },
  choiceText: { color: tokens.colors.textSecondary },
  choiceTextActive: { color: tokens.colors.white, fontWeight: '700' },
  budgetRow: { flexDirection: 'row', gap: tokens.spacing.sm },
  input: {
    borderColor: tokens.colors.border,
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flex: 1,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.sm,
  },
  actions: {
    borderTopColor: tokens.colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    padding: tokens.spacing.lg,
  },
  clearButton: {
    alignItems: 'center',
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flex: 1,
    paddingVertical: 14,
  },
  clearText: { color: tokens.colors.textPrimary, fontWeight: '700' },
  applyButton: {
    alignItems: 'center',
    backgroundColor: tokens.colors.primary,
    borderRadius: tokens.radii.md,
    flex: 2,
    paddingVertical: 14,
  },
  applyText: { color: tokens.colors.white, fontWeight: '800' },
});
