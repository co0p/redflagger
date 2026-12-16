import { StyleSheet, Text, View } from 'react-native';

import type { AnalysisResult } from '@/domain/types';
import { testIDs } from '@/testIDs';
import { colors, spacing } from '@/theme';

import { ENGINE_LABELS } from './resultFormat';

interface ResultInsightsProps {
  result: AnalysisResult;
}

export function ResultInsights({ result }: ResultInsightsProps) {
  const flagCount = result.flags.length;

  return (
    <View testID={testIDs.resultInsights} style={styles.card}>
      <Text style={styles.heading}>Result insights</Text>
      <View style={styles.row}>
        <Text style={styles.label}>Analyzed by</Text>
        <Text testID={testIDs.resultSource} style={styles.value}>
          {ENGINE_LABELS[result.source]}
        </Text>
      </View>
      {result.model ? (
        <View style={styles.row}>
          <Text style={styles.label}>Model</Text>
          <Text testID={testIDs.resultModel} style={styles.value}>
            {result.model}
          </Text>
        </View>
      ) : null}
      <View style={styles.row}>
        <Text style={styles.label}>Flags found</Text>
        <Text testID={testIDs.resultFlagCount} style={styles.value}>
          {flagCount === 0 ? 'None' : String(flagCount)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    backgroundColor: colors.background,
    gap: spacing.xs,
  },
  heading: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 2,
  },
  label: {
    fontSize: 13,
    color: colors.textMuted,
  },
  value: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'right',
  },
});
