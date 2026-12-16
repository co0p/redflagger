import type { Rule } from './types';

export const loveBombingRule: Rule = {
  category: 'love-bombing',
  severity: 'medium',
  patterns: [
    /\byou(?:'re| are) my soulmate\b/i,
    /\bnever felt this way\b/i,
    /\byou(?:'re| are) the love of my life\b/i,
    /\byou(?:'re| are) perfect\b/i,
    /\bwe(?:'re| are) meant to be\b/i,
    /\byou(?:'re| are) my everything\b/i,
    /\bmarry me\b/i,
    /\bi love you so much\b/i,
    /\byou(?:'re| are) my world\b/i,
  ],
  explanation:
    'Grand declarations of love or fate very early on can be a sign of love-bombing — an attempt to create intense attachment quickly.',
};
