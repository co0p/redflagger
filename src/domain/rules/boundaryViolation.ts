import type { Rule } from './types';

export const boundaryViolationRule: Rule = {
  category: 'boundary-violation',
  severity: 'high',
  patterns: [
    /\bi don'?t take no for an answer\b/i,
    /\bi know where you (?:live|work)\b/i,
    /\bi(?:'ll| will) (?:show up|come to your (?:home|house|work|job))\b/i,
    /\bi(?:'ll| will) be waiting outside\b/i,
    /\b(?:don'?t|do not) tell anyone\b/i,
    /\bkeep this (?:between us|our secret)\b/i,
    /\blet'?s keep this (?:between us|a secret)\b/i,
    /\bno means yes\b/i,
    /\bcome on,? (?:don'?t be (?:a )?(?:prude|stuck up)|just do it)\b/i,
    /\bi know you said no,? but\b/i,
    /\bi know you(?:'re| are) (?:busy|tired|not in the mood),? but\b/i,
    /\bjust this once,? (?:please|come on)\b/i,
    /\bcome on,? just (?:do|try) it\b/i,
    /\byou can(?:'t| not) say no(?: to me)?\b/i,
  ],
  explanation:
    'Ignoring your boundaries, pushing past a stated no, showing up uninvited, or asking you to keep things secret can signal a disregard for your safety and autonomy.',
};
