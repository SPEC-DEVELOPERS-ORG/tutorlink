import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { tokens } from '../theme/tokens';

const MAIN_LOGO = require('../../assets/mainlogo.jpg');
const ICON_LOGO = require('../../assets/logo.jpg');

/**
 * Reusable TutorLink brand logo using the existing repository assets.
 * - `variant="full"`: horizontal wordmark lockup (`assets/mainlogo.jpg`), responsive width.
 * - `variant="icon"`: compact square emblem (`assets/logo.jpg`).
 * - `variant="header"`: compact mark + title for navigation headers.
 */
export function BrandLogo({ variant = 'full', title, style }) {
  const { width } = useWindowDimensions();

  if (variant === 'icon') {
    return (
      <Image
        source={ICON_LOGO}
        resizeMode="contain"
        accessibilityRole="image"
        accessibilityLabel="TutorLink logo"
        style={[styles.icon, style]}
      />
    );
  }

  if (variant === 'header') {
    return (
      <View style={[styles.headerRow, style]}>
        <Image
          source={ICON_LOGO}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel="TutorLink"
          style={styles.headerIcon}
        />
        {title ? (
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>
        ) : null}
      </View>
    );
  }

  const maxFullWidth = Math.min(Math.max(width - tokens.spacing.xl * 2, 180), 280);

  return (
    <View style={[styles.fullWrapper, style]}>
      <Image
        source={MAIN_LOGO}
        resizeMode="contain"
        accessibilityRole="image"
        accessibilityLabel="TutorLink"
        style={[styles.fullLogo, { width: maxFullWidth }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fullWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    backgroundColor: tokens.colors.white,
    borderRadius: tokens.radii.md,
    paddingVertical: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.md,
    borderWidth: 1,
    borderColor: tokens.colors.border,
  },
  fullLogo: {
    height: undefined,
    aspectRatio: 16 / 9,
    maxHeight: 96,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: tokens.radii.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
  },
  headerIcon: {
    width: 28,
    height: 28,
    borderRadius: tokens.radii.sm,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
  },
});
