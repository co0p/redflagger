import type { Rule } from './types';

export const gaslightingRule: Rule = {
  category: 'gaslighting',
  severity: 'high',
  patterns: [
    /\byou(?:'re| are) (?:crazy|insane|paranoid|delusional)\b/i,
    /\bthat never happened\b/i,
    /\byou(?:'re| are) imagining things\b/i,
    /\byou(?:'re| are) (?:overreacting|too sensitive)\b/i,
    /\bstop making (?:things|stuff) up\b/i,
    /\bi never said that\b/i,
    /\bno one else (?:thinks|would believe) that\b/i,
    /\byou(?:'re| are) remembering (?:it|that) wrong\b/i,
    /\byou(?:'re| are) (?:twisting|changing) (?:my words|the story)\b/i,
  ],
  explanation:
    'Denying your reality or calling you crazy can be gaslighting — it makes you doubt your own judgment.',
};
