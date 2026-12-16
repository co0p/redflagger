import type { Rule } from './types';

export const jealousyControlRule: Rule = {
  category: 'jealousy-control',
  severity: 'medium',
  patterns: [
    /\bare you with someone else\b/i,
    /\bwho (?:are|were) you (?:with|texting|talking to)\b/i,
    /\bwho(?:'s| is) (?:that|this) (?:guy|girl|man|woman|person)\b/i,
    /\bwhy are you (?:texting|talking to|messaging) (?:him|her|them|that)\b/i,
    /\byou(?:'re| are) mine\b/i,
    /\bi don'?t want you (?:talking|texting|seeing) to\b/i,
    /\bdelete (?:his|her|your) (?:number|profile|messages|contacts)\b/i,
    /\bcheck (?:your|his|her) phone\b/i,
    /\bi need to know where you are\b/i,
    /\b(?:are|were) you (?:texting|talking to) someone else\b/i,
  ],
  explanation:
    'Monitoring, possessiveness, or suspicion about other people can be a sign of controlling jealousy.',
};
