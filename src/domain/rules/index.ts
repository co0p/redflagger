import { aggressionRule } from './aggression';
import { boundaryViolationRule } from './boundaryViolation';
import { earlyIntimacyPressureRule } from './earlyIntimacyPressure';
import { emotionalVolatilityRule } from './emotionalVolatility';
import { financialRequestRule } from './financialRequest';
import { futureFakingRule } from './futureFaking';
import { gaslightingRule } from './gaslighting';
import { guiltTripRule } from './guiltTrip';
import { hostilityDominanceRule } from './hostilityDominance';
import { impulsivityRule } from './impulsivity';
import { isolationRule } from './isolation';
import { jealousyControlRule } from './jealousyControl';
import { loveBombingRule } from './loveBombing';
import { neggingRule } from './negging';
import { pushinessRule } from './pushiness';
import { scorekeepingConditionalWarmthRule } from './scorekeepingConditionalWarmth';
import { selfCenterednessRule } from './selfCenteredness';
import { stonewallingBreadcrumbingRule } from './stonewallingBreadcrumbing';
import type { Rule } from './types';
import { urgencyManufacturingRule } from './urgencyManufacturing';
import { vagueIdentityRule } from './vagueIdentity';
import { victimhoodRule } from './victimhood';

export type { Rule };

/** All 21 Tier-1 red-flag rules. Order determines the order of flags in results. */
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
  stonewallingBreadcrumbingRule,
  scorekeepingConditionalWarmthRule,
  futureFakingRule,
  victimhoodRule,
  urgencyManufacturingRule,
  hostilityDominanceRule,
  emotionalVolatilityRule,
  selfCenterednessRule,
  impulsivityRule,
];
