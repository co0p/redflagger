import type { Rule } from './types';

export const impulsivityRule: Rule = {
  category: 'impulsivity',
  severity: 'low',
  patterns: [
    /\bsomething (?:came up|more important)(?: again| at the last minute| last minute)?\b/i,
    /\b(?:last[- ]minute|spur of the moment|on a whim)\b/i,
    /\bi (?:can'?t|cannot) make it(?: again| tonight| after all)\b/i,
    /\bi (?:totally )?forgot about (?:our|the) (?:plan|date|call)\b/i,
    /\bdouble[- ]booked\b/i,
    /\b(?:change of plans|new plans)\b/i,
    /\bi(?:'m| am) so (?:random|spontaneous|unpredictable)\b/i,
    /\bpencil (?:me|it) in\b/i,
    /\bi don'?t know,? i(?:'ll| will) decide later\b/i,
  ],
  explanation:
    'Erratic plans, last-minute cancellations, and disorganized follow-through can signal impulsivity or overwhelm — though a one-off cancellation can happen to anyone.',
};
