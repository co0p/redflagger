import type { Rule } from './types';

export const scorekeepingConditionalWarmthRule: Rule = {
  category: 'scorekeeping-conditional-warmth',
  severity: 'medium',
  patterns: [
    /\bi always (?:pay|text first|plan|reach out|make the effort|initiate)\b/i,
    /\byou never (?:pay|text first|plan|reach out|initiate|appreciate|do anything for me)\b/i,
    /\b(?:why do|why does) i always have to (?:ask|text first|pay|plan)\b/i,
    /\bthe least you can do\b/i,
    /\bi(?:'m| am) keeping (?:score|track)\b/i,
    /\bthat'?s (?:the )?(?:second|third|fourth) time i(?:'ve| have) had to\b/i,
    /\bif you (?:don'?t|won'?t|aren'?t going to) .{0,60}?,? (?:i(?:'m| am) not|i won'?t|don'?t expect me to)\b/i,
    /\b(?:no|without) (?:affection|attention|texts?|sex)(?: for you)? until\b/i,
    /\bi(?:'ll| will) (?:stop|withhold) .{0,30}? (?:if|until) you\b/i,
    /\bi(?:'m| am) (?:done|through) (?:doing|being nice|making an effort)\b/i,
  ],
  explanation:
    'Tracking favors or past mistakes and making warmth conditional on good behaviour ("the least you can do…") turns a relationship into a transaction.',
};
