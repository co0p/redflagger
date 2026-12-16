import type { Rule } from './types';

export const vagueIdentityRule: Rule = {
  category: 'vague-identity',
  severity: 'low',
  patterns: [
    /\bi don'?t (?:use|have) social media\b/i,
    /\b(?:can'?t|cannot|won'?t|don'?t) (?:do )?video ?(?:call|chat)s?\b/i,
    /\bno video ?(?:call|chat)s?\b/i,
    /\bi don'?t (?:have|post) (?:any )?(?:photos|pictures|pics)\b/i,
    /\bnone of my (?:photos|pictures) (?:are|show) (?:me|my face)\b/i,
    /\bi(?:'ll| will) tell you (?:about myself )?later\b/i,
    /\bi(?:'m| am) (?:a )?private person\b/i,
    /\bi don'?t (?:give|share) (?:out )?my (?:real )?name\b/i,
    /\bmy (?:profile|account) is (?:new|brand new)\b/i,
    /\bi don'?t do labels\b/i,
  ],
  explanation:
    'Refusing to share basic details, photos, or video calls can indicate someone is hiding their identity or circumstances.',
};
