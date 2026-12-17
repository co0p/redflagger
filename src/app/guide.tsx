import { Link } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { CATEGORY_LABELS } from '@/components/resultFormat';
import { RED_FLAG_GUIDE } from '@/domain/redFlagGuide';
import { CATEGORIES } from '@/domain/types';
import { testIDs } from '@/testIDs';
import { colors, spacing } from '@/theme';

export default function GuideScreen() {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      testID={testIDs.guideScreen}
    >
      <Text style={styles.title}>Red flags guide</Text>
      <Text style={styles.subtitle}>
        Learn what to look out for in written communication — and how to protect yourself.
        This is educational guidance, not professional advice.
      </Text>

      {CATEGORIES.map((category) => {
        const entry = RED_FLAG_GUIDE[category];
        return (
          <View
            key={category}
            testID={`${testIDs.guideCardPrefix}${category}`}
            style={styles.card}
          >
            <Text style={styles.label}>{CATEGORY_LABELS[category]}</Text>
            <Text style={styles.description}>{entry.description}</Text>
            <Text style={styles.heading}>Examples</Text>
            <View testID={`${testIDs.guideExamplesPrefix}${category}`} style={styles.examples}>
              {entry.examples.map((example) => (
                <Text key={example} style={styles.example}>
                  • {example}
                </Text>
              ))}
            </View>
            <Text style={styles.heading}>Protect yourself</Text>
            <Text testID={`${testIDs.guideProtectionPrefix}${category}`} style={styles.protection}>
              {entry.protection}
            </Text>
          </View>
        );
      })}

      <Link href="/" testID={testIDs.backHomeLink} style={styles.link}>
        Back home
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    marginTop: spacing.sm,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  card: {
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },
  heading: {
    marginTop: spacing.xs,
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  examples: {
    gap: 2,
  },
  example: {
    fontSize: 13,
    fontStyle: 'italic',
    color: colors.textMuted,
  },
  protection: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
    fontWeight: '500',
  },
  link: {
    marginTop: spacing.lg,
    color: colors.primary,
    fontSize: 16,
    textAlign: 'center',
  },
});
