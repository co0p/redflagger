import { StyleSheet, Text, View } from 'react-native';

import type { RiskRating } from '@/domain/types';
import { testIDs } from '@/testIDs';
import { colors, spacing } from '@/theme';

import { RATING_LABELS, formatConfidence, ratingColor } from './resultFormat';

interface RiskGaugeProps {
  rating: RiskRating;
  riskScore: number;
  confidence: number;
}

export function RiskGauge({ rating, riskScore, confidence }: RiskGaugeProps) {
  const accent = ratingColor(rating);

  return (
    <View testID={testIDs.riskGauge} style={[styles.container, { borderColor: accent }]}>
      <Text testID={testIDs.riskScore} style={[styles.score, { color: accent }]}>
        {riskScore}
        <Text style={styles.scoreMax}>/100</Text>
      </Text>
      <Text testID={testIDs.riskRating} style={[styles.rating, { color: accent }]}>
        {RATING_LABELS[rating]}
      </Text>
      {confidence > 0 ? (
        <Text testID={testIDs.riskConfidence} style={styles.confidence}>
          {formatConfidence(confidence)} confidence
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 2,
    borderRadius: 16,
    padding: spacing.lg,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  score: {
    fontSize: 44,
    fontWeight: '800',
  },
  scoreMax: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.textMuted,
  },
  rating: {
    marginTop: spacing.xs,
    fontSize: 20,
    fontWeight: '700',
  },
  confidence: {
    marginTop: spacing.xs,
    fontSize: 14,
    color: colors.textMuted,
  },
});
