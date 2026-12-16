import type { Rule } from './types';

export const futureFakingRule: Rule = {
  category: 'future-faking',
  severity: 'medium',
  patterns: [
    /\b(?:next|this) (?:summer|year|month|weekend),? we(?:'ll| will)\b/i,
    /\bwe(?:'ll| will) (?:get married|move in together|travel the world|run away together)\b/i,
    /\bi(?:'m| am) going to (?:marry|propose to) you\b/i,
    /\bi(?:'ll| will) take you to\b/i,
    /\b(?:some ?day|one day) we(?:'ll| will)\b/i,
    /\bi promise i(?:'ll| will) (?:change|do better|make it up to you|take care of you|never leave)\b/i,
    /\bi(?:'m| am) going to give you (?:the world|everything|a life you deserve)\b/i,
    /\bwhen (?:we(?:'re| are) married|we move in together)\b/i,
    /\blet'?s (?:move in together|get married|plan a trip)\b/i,
    /\bwe(?:'re| are) going to (?:have|make) (?:a baby|babies|a life together)\b/i,
  ],
  explanation:
    'Vivid future plans and big promises without concrete steps can be future-faking or overpromising — charming in the moment, with poor follow-through.',
};
