import type { Rule } from './types';

export const guiltTripRule: Rule = {
  category: 'guilt-trip',
  severity: 'medium',
  patterns: [
    /\bif you really (?:liked|loved|cared about) me\b/i,
    /\bafter everything i(?:'ve| have) done(?: for you)?\b/i,
    /\byou(?:'re| are) making me feel (?:bad|terrible|awful)\b/i,
    /\bi guess you don'?t (?:care|love me)\b/i,
    /\byou(?:'re| are) (?:so )?(?:selfish|ungrateful)\b/i,
    /\byou owe me\b/i,
    /\bi did everything for you\b/i,
    /\bwhy are you doing this to me\b/i,
  ],
  explanation:
    'Guilt-tripping or making you feel responsible for their emotions can be a way to pressure you into doing what they want.',
};
