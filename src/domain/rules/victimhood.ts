import type { Rule } from './types';

export const victimhoodRule: Rule = {
  category: 'victimhood',
  severity: 'medium',
  patterns: [
    /\bnothing is (?:ever )?my fault\b/i,
    /\bit'?s (?:never|not) my fault\b/i,
    /\bi did nothing wrong\b/i,
    /\bwhy does (?:this|it) always happen to me\b/i,
    /\beveryone (?:is )?(?:always )?(?:leaves|blames|hates|against|is against) me\b/i,
    /\b(?:people|everyone) always (?:take advantage of|walk all over|blame) me\b/i,
    /\bi(?:'m| am) always the (?:victim|one who gets hurt)\b/i,
    /\bi can never catch a break\b/i,
    /\bit'?s always (?:someone else'?s|everyone else'?s) fault\b/i,
    /\bwhy (?:do|does) (?:people|everyone) always (?:blame|hurt) me\b/i,
  ],
  explanation:
    'Framing every conflict as something done to them — with no ownership — can reflect externalized blame, low self-reflection, or a fragile self-image.',
};
