import { StyleSheet, Text, View } from 'react-native';

import type { RedFlag } from '@/domain/types';
import { testIDs } from '@/testIDs';
import { colors, spacing } from '@/theme';

import { FlagCard } from './FlagCard';

interface FlagListProps {
  flags: readonly RedFlag[];
}

export function FlagList({ flags }: FlagListProps) {
  if (flags.length === 0) {
    return (
      <View testID={testIDs.flagList} style={styles.emptyContainer}>
        <Text testID={testIDs.flagListEmpty} style={styles.emptyText}>
          No red flags detected.
        </Text>
      </View>
    );
  }

  return (
    <View testID={testIDs.flagList} style={styles.list}>
      {flags.map((flag) => (
        <FlagCard key={flag.category} flag={flag} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
  emptyContainer: {
    borderRadius: 12,
    padding: spacing.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 15,
    color: colors.textMuted,
  },
});
