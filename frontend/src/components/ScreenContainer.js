import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { tokens } from '../theme/tokens';

export function ScreenContainer({ children, scroll = true, style, topSafeArea = false }) {
  if (!scroll) {
    return (
      <SafeAreaView style={styles.safe} edges={topSafeArea ? ['top', 'bottom'] : ['bottom']}>
        <View style={[styles.content, style]}>{children}</View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={topSafeArea ? ['top', 'bottom'] : ['bottom']}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.scrollContent, style]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export default ScreenContainer;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: tokens.colors.background },
  content: { flex: 1, padding: tokens.spacing.lg, gap: tokens.spacing.md },
  scrollContent: {
    padding: tokens.spacing.lg,
    gap: tokens.spacing.md,
    paddingBottom: tokens.spacing.xxl,
  },
});
