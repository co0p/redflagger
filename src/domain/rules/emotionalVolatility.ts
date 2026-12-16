import type { Rule } from './types';

export const emotionalVolatilityRule: Rule = {
  category: 'emotional-volatility',
  severity: 'low',
  patterns: [
    /\b(?:my life|everything) is (?:ruined|over|falling apart)\b/i,
    /\byou(?:'ve| have) ruined (?:my life|everything)\b/i,
    /\bthis is the worst (?:thing that has ever happened|day of my life)\b/i,
    /\bi can'?t (?:take this|do this) anymore\b/i,
    /\bi(?:'m| am) (?:literally )?(?:falling apart|having a breakdown|done with everything)\b/i,
    /\bi (?:love|loved) you.{0,80}?\bi hate you\b/i,
    /\bi hate you.{0,80}?\bi (?:love|need) you\b/i,
    /\bi(?:'ll| will) never (?:forgive|recover from) (?:you|this)\b/i,
  ],
  explanation:
    'Rapid swings from warm to hostile and catastrophic wording over small setbacks can signal high emotional reactivity — though stress or a bad day can also cause one-off spikes.',
};
