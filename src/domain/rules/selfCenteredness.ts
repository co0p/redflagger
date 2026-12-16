import type { Rule } from './types';

export const selfCenterednessRule: Rule = {
  category: 'self-centeredness',
  severity: 'medium',
  patterns: [
    /\byou should be grateful (?:i(?:'m| am) even talking to you|to have me|for me)\b/i,
    /\b(?:you(?:'re| are) )?lucky i(?:'m| am) (?:even )?(?:talking|speaking) (?:to|with) you\b/i,
    /\bi(?:'m| am) (?:way )?out of your league\b/i,
    /\bdo you know who i am\b/i,
    /\bi(?:'m| am) the best thing that ever happened to you\b/i,
    /\bno one does (?:as much|more) (?:for you )?than (?:me|i do)\b/i,
    /\bi deserve (?:better|more|someone who worships me)\b/i,
    /\b(?:everyone|everybody) should (?:be lucky to have me|worship me)\b/i,
  ],
  explanation:
    'Superiority claims and a heavy self-focus ("you should be grateful…", "I am out of your league") can signal a self-centered orientation with little genuine curiosity about others.',
};
