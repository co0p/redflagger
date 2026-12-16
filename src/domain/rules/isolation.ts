import type { Rule } from './types';

export const isolationRule: Rule = {
  category: 'isolation',
  severity: 'high',
  patterns: [
    /\bstop (?:talking|texting|hanging out) (?:to|with) (?:your )?friends\b/i,
    /\byou shouldn'?t (?:talk|speak) to (?:your )?friends\b/i,
    /\b(?:they|your friends) don'?t (?:really )?care about you\b/i,
    /\byou don'?t need (?:them|your friends|anyone else)\b/i,
    /\byour friends are (?:toxic|bad for you|jealous|holding you back)\b/i,
    /\b(?:they'?re|they are) (?:jealous|trying to keep us apart)\b/i,
    /\bspend (?:more )?time with me instead\b/i,
    /\b(?:no one|nobody) (?:else )?understands you\b/i,
  ],
  explanation:
    'Trying to distance you from friends or loved ones is a classic isolation tactic — it narrows your support network.',
};
