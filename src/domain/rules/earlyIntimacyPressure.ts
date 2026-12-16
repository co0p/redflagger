import type { Rule } from './types';

export const earlyIntimacyPressureRule: Rule = {
  category: 'early-intimacy-pressure',
  severity: 'medium',
  patterns: [
    /\bsend (?:me )?(?:some )?nudes?\b/i,
    /\bsend (?:me )?(?:some )?(?:pics?|photos?|pictures?)\b/i,
    /\bcome over(?: to my (?:place|house))? tonight\b/i,
    /\bjust come over\b/i,
    /\blet'?s (?:hook up|fool around)\b/i,
    /\bwhat are you wearing\b/i,
    /\bi want you (?:so bad|right now)\b/i,
    /\b(?:you )?owe me (?:a|one) (?:date|night|kiss)\b/i,
    /\bwhy won'?t you send\b/i,
    /\bdon'?t be (?:a )?(?:prude|stuck up|boring)\b/i,
  ],
  explanation:
    'Pushing for sexual or intimate contact very early — and not taking no for an answer — can signal pressure to move faster than you want.',
};
