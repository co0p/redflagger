import type { Rule } from './types';

export const pushinessRule: Rule = {
  category: 'pushiness',
  severity: 'medium',
  patterns: [
    /\bwhy (?:didn'?t|don'?t|won'?t) you (?:reply|respond|answer)\b/i,
    /\banswer me\b/i,
    /\byou (?:have|need) to (?:answer|reply|respond)\b/i,
    /\bdon'?t ignore me\b/i,
    /\bi need an answer now\b/i,
    /\b(?:come on,? )?just (?:one|a) (?:drink|date|coffee|chance)\b/i,
    /\bdon'?t be like that\b/i,
    /\byou(?:'re| are) (?:making|being) (?:this|it) difficult\b/i,
    /\bwhy aren'?t you (?:responding|replying|answering)\b/i,
    /\brespond to me\b/i,
  ],
  explanation:
    'Pressure for an immediate reply or refusing to accept hesitation can signal pushiness and disrespect for your pace.',
};
