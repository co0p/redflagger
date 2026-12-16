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
    /\bthat'?s not what i (?:said|texted|wrote)\b/i,
    /\bthat'?s not what happened\b/i,
    /\bi never (?:agreed to|texted|wrote) (?:that|it)\b/i,
    /\byou(?:'re| are) (?:rewriting|changing) (?:what i said|history|the facts)\b/i,
    /\byou(?:'re| are) (?:blowing|making) (?:this|it) (?:out of proportion|bigger than it is)\b/i,
    /\byou(?:'re| are) (?:misremembering|making (?:that|this) up)\b/i,
  ],
  explanation:
    'Denying prior messages, rewriting agreed facts, or calling your reaction crazy can be gaslighting — it makes you doubt your own judgment.',
};
