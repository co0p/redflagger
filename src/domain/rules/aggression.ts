import type { Rule } from './types';

export const aggressionRule: Rule = {
  category: 'aggression',
  severity: 'high',
  patterns: [
    /\bshut (?:up|your mouth)\b/i,
    /\byou(?:'re| are) (?:so |such )?(?:stupid|dumb|an idiot|idiot|pathetic|worthless|a loser|loser)\b/i,
    /\b(?:i(?:'ll| will)|you(?:'ll| will)|gonna) (?:hurt|kill|beat) you\b/i,
    /\bi(?:'ll| will) (?:find|come after) you\b/i,
    /\byou(?:'ll| will) regret (?:this|it|that)\b/i,
    /\bwatch your back\b/i,
    /\bi(?:'ll| will) (?:make you|destroy you|ruin you|end you)\b/i,
    /\b(?:bitch|whore|slut|cunt|bastard)\b/i,
    /\b(?:you )?(?:deserve|need to be) (?:hurt|punished|beaten)\b/i,
  ],
  explanation:
    'Insults, threats, or intimidation are clear aggression — take them seriously and prioritize your safety.',
};
