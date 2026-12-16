import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { tokens } from './src/theme/tokens';

export default function App() {
  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <StatusBar style="dark" />
        <Text style={styles.title}>TutorLink Mobile</Text>
        <Text style={styles.subtitle}>
          Initial Expo foundation setup. Feature screens and API integrations will be implemented in
          upcoming tasks.
        </Text>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: tokens.spacing.xl,
    backgroundColor: tokens.colors.background,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
    marginBottom: tokens.spacing.sm,
  },
  subtitle: {
    fontSize: 14,
    color: tokens.colors.textSecondary,
    textAlign: 'center',
  },
});
