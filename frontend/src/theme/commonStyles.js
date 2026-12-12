import { StyleSheet } from 'react-native';
import { tokens } from './tokens';

export const commonStyles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacing.sm,
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    flexWrap: 'wrap',
  },
  sectionGap: {
    gap: tokens.spacing.md,
  },
});
