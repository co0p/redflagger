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
    /\bfine,? i(?:'ll| will) just\b/i,
    /\bi(?:'ll| will) just (?:deal with|handle|do) (?:everything|it all) (?:alone|myself)\b/i,
    /\bi guess i(?:'ll| will) just\b/i,
    /\bno one ever (?:helps|appreciates|cares about) me\b/i,
    /\bi always have to do everything (?:myself|alone)\b/i,
    /\bdon'?t worry about me\b/i,
  ],
  explanation:
    'Guilt-tripping or martyrdom ("fine, I\'ll just deal with everything alone") makes you feel responsible for their emotions and pressures you into complying.',
};
