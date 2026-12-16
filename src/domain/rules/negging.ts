import type { Rule } from './types';

export const neggingRule: Rule = {
  category: 'negging',
  severity: 'medium',
  patterns: [
    /\byou(?:'re| are) (?:cute|pretty|hot|attractive) for\b/i,
    /\bfor someone who\b/i,
    /\byou(?:'d| would) be (?:pretty|prettier|hotter|cute) if\b/i,
    /\byou(?:'re| are) actually not bad\b/i,
    /\b(?:surprised|impressed) you(?:'re| are) that (?:smart|funny|interesting)\b/i,
    /\byou should be grateful\b/i,
    /\bat least you(?:'re| are) (?:funny|smart|pretty)\b/i,
    /\byou(?:'re| are) not like other (?:girls|guys|women|men)\b/i,
  ],
  explanation:
    'Backhanded compliments or put-downs (negging) can be used to lower your confidence and make you seek their approval.',
};
