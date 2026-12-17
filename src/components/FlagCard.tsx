import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { RED_FLAG_GUIDE } from '@/domain/redFlagGuide';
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
  const [expanded, setExpanded] = useState(false);
  const chipColor = severityColor(flag.severity);
  const guide = RED_FLAG_GUIDE[flag.category];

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
      {flag.snippet ? <Text style={styles.snippet}>{`“${flag.snippet}”`}</Text> : null}
      <Text style={styles.explanation}>{flag.explanation}</Text>

      <Pressable
        testID={`${testIDs.flagExpandPrefix}${flag.category}`}
        accessibilityRole="button"
        onPress={() => setExpanded((current) => !current)}
        style={styles.expandButton}
      >
        <Text style={styles.expandLabel}>
          {expanded ? 'Hide details' : 'How to protect yourself'}
        </Text>
      </Pressable>

      {expanded ? (
        <View style={styles.details}>
          <Text style={styles.guideDescription}>{guide.description}</Text>
          <Text style={styles.detailsHeading}>Examples</Text>
          <View testID={`${testIDs.flagExamplesPrefix}${flag.category}`} style={styles.examples}>
            {guide.examples.map((example) => (
              <Text key={example} style={styles.example}>
                • {example}
              </Text>
            ))}
          </View>
          <Text
            testID={`${testIDs.flagProtectionPrefix}${flag.category}`}
            style={styles.protection}
          >
            {guide.protection}
          </Text>
        </View>
      ) : null}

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
  expandButton: {
    alignSelf: 'flex-start',
  },
  expandLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  details: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  guideDescription: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },
  detailsHeading: {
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
    marginTop: spacing.xs,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
    fontWeight: '500',
  },
  confidence: {
    fontSize: 12,
    color: colors.textMuted,
  },
});
