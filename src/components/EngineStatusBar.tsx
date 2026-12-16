import { StyleSheet, Text, View } from 'react-native';

import type { EngineStatus } from '@/domain/types';
import { testIDs } from '@/testIDs';
import { colors, spacing } from '@/theme';

import { ENGINE_LABELS } from './resultFormat';

interface EngineStatusBarProps {
  statuses: readonly EngineStatus[];
}

export function EngineStatusBar({ statuses }: EngineStatusBarProps) {
  return (
    <View testID={testIDs.engineStatusBar} style={styles.container}>
      <Text style={styles.heading}>Detection engines</Text>

      {statuses.length === 0 ? (
        <Text style={styles.placeholder}>Checking detection engines…</Text>
      ) : (
        <View style={styles.row}>
          {statuses.map((status) => (
            <View
              key={status.engine}
              testID={`${testIDs.engineStatusPrefix}${status.engine}`}
              style={[styles.pill, status.connected ? styles.pillConnected : styles.pillOffline]}
            >
              <View
                style={[
                  styles.dot,
                  { backgroundColor: status.connected ? colors.success : colors.textMuted },
                ]}
              />
              <View style={styles.pillText}>
                <Text style={styles.label}>{ENGINE_LABELS[status.engine]}</Text>
                <Text
                  testID={`${testIDs.engineStatusDetailPrefix}${status.engine}`}
                  style={styles.detail}
                >
                  {status.detail}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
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
  placeholder: {
    fontSize: 12,
    color: colors.textMuted,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surface,
  },
  pillConnected: {
    borderColor: colors.success,
  },
  pillOffline: {
    borderColor: colors.border,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pillText: {
    maxWidth: 150,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  detail: {
    fontSize: 11,
    color: colors.textMuted,
  },
});
