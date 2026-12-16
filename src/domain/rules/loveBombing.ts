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
    /\bwe(?:'re| are) soulmates\b/i,
    /\bwhere have you been all my life\b/i,
    /\bi could see (?:us|myself) (?:together|with you) forever\b/i,
    /\bi want to (?:see|be with) you every (?:day|night|second)\b/i,
    /\bi(?:'ll| will) always be (?:here|available) for you\b/i,
    /\bi(?:'m| am) always free for you\b/i,
    /\bsay it back\b/i,
  ],
  explanation:
    'Grand declarations of love or fate, constant availability, or pressure to reciprocate very early on can be a sign of love-bombing — an attempt to create intense attachment quickly.',
};
