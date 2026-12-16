import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/theme';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Redflagger</Text>
      <Text style={styles.subtitle}>Detect red flags in written communication.</Text>
      <Link href="/settings" style={styles.link}>
        Open settings
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  subtitle: { marginTop: spacing.sm, color: colors.textMuted, textAlign: 'center' },
  link: { marginTop: spacing.lg, color: colors.primary, fontSize: 16 },
});
