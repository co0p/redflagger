import { StyleSheet, Text, View } from 'react-native';

import type { RedFlag } from '@/domain/types';
import { testIDs } from '@/testIDs';
import { colors, spacing } from '@/theme';

import {
  CATEGORY_LABELS,
  SEVERITY_LABELS,
  formatConfidence,
  severityColor,
} from './resultFormat';

interface FlagCardProps {
  flag: RedFlag;
}

export function FlagCard({ flag }: FlagCardProps) {
  const chipColor = severityColor(flag.severity);

  return (
    <View testID={`${testIDs.flagCardPrefix}${flag.category}`} style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.category}>{CATEGORY_LABELS[flag.category]}</Text>
        <View style={[styles.chip, { backgroundColor: chipColor }]}>
          <Text
            testID={`${testIDs.flagSeverityPrefix}${flag.category}`}
            style={styles.chipText}
          >
            {SEVERITY_LABELS[flag.severity]} severity
          </Text>
        </View>
      </View>
      {flag.snippet ? (
        <Text style={styles.snippet}>{`“${flag.snippet}”`}</Text>
      ) : null}
      <Text style={styles.explanation}>{flag.explanation}</Text>
      <Text
        testID={`${testIDs.flagConfidencePrefix}${flag.category}`}
        style={styles.confidence}
      >
        {formatConfidence(flag.confidence)} confidence
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  category: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  chip: {
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  snippet: {
    fontSize: 15,
    fontStyle: 'italic',
    color: colors.text,
  },
  explanation: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  confidence: {
    fontSize: 12,
    color: colors.textMuted,
  },
});
