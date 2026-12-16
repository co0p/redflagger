import { aggressionRule } from './aggression';
import { boundaryViolationRule } from './boundaryViolation';
import { earlyIntimacyPressureRule } from './earlyIntimacyPressure';
import { financialRequestRule } from './financialRequest';
import { gaslightingRule } from './gaslighting';
import { guiltTripRule } from './guiltTrip';
import { isolationRule } from './isolation';
import { jealousyControlRule } from './jealousyControl';
import { loveBombingRule } from './loveBombing';
import { neggingRule } from './negging';
import { pushinessRule } from './pushiness';
import type { Rule } from './types';
import { vagueIdentityRule } from './vagueIdentity';

export type { Rule };

/** All 12 Tier-1 red-flag rules. Order determines the order of flags in results. */
export const rules: readonly Rule[] = [
  loveBombingRule,
  neggingRule,
  gaslightingRule,
  pushinessRule,
  boundaryViolationRule,
  isolationRule,
  jealousyControlRule,
  financialRequestRule,
  earlyIntimacyPressureRule,
  vagueIdentityRule,
  guiltTripRule,
  aggressionRule,
];
