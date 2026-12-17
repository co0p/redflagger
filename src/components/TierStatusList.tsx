import { StyleSheet, Text, View } from 'react-native';

import type { TierOutcome } from '@/domain/types';
import { testIDs } from '@/testIDs';
import { colors, spacing } from '@/theme';

import { ENGINE_LABELS } from './resultFormat';

interface TierStatusListProps {
  tiers: readonly TierOutcome[];
}

function statusDetail(outcome: TierOutcome): string {
  if (outcome.status === 'ran') {
    const count = outcome.flagCount ?? 0;
    return `Ran · ${count} ${count === 1 ? 'flag' : 'flags'}`;
  }
  return outcome.status === 'failed' ? 'Failed' : 'Skipped';
}

function statusColor(outcome: TierOutcome): string {
  if (outcome.status === 'ran') return colors.success;
  if (outcome.status === 'failed') return colors.danger;
  return colors.textMuted;
}

export function TierStatusList({ tiers }: TierStatusListProps) {
  return (
    <View testID={testIDs.tierStatusSection} style={styles.container}>
      <Text style={styles.heading}>Analysis tiers</Text>
      <View style={styles.row}>
        {tiers.map((outcome) => (
          <View
            key={outcome.engine}
            testID={`${testIDs.tierStatusPrefix}${outcome.engine}`}
            style={[styles.pill, { borderColor: statusColor(outcome) }]}
          >
            <Text style={styles.label}>{ENGINE_LABELS[outcome.engine]}</Text>
            <Text
              testID={`${testIDs.tierStatusDetailPrefix}${outcome.engine}`}
              style={[styles.detail, { color: statusColor(outcome) }]}
            >
              {statusDetail(outcome)}
            </Text>
          </View>
        ))}
      </View>
      {tiers
        .filter((outcome) => outcome.status === 'failed' && outcome.error)
        .map((outcome) => (
          <Text
            key={outcome.engine}
            testID={`${testIDs.tierErrorPrefix}${outcome.engine}`}
            style={styles.error}
          >
            {ENGINE_LABELS[outcome.engine]}: {outcome.error}
          </Text>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  heading: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pill: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surface,
    gap: 2,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  detail: {
    fontSize: 11,
    fontWeight: '600',
  },
  error: {
    fontSize: 12,
    color: colors.danger,
  },
});
