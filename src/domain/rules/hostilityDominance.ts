import type { Rule } from './types';

export const hostilityDominanceRule: Rule = {
  category: 'hostility-dominance',
  severity: 'medium',
  patterns: [
    /\byou clearly don'?t understand\b/i,
    /\blet me explain (?:how|why) (?:things|the world|this) works\b/i,
    /\byou(?:'re| are) wrong (?:again|as usual)\b/i,
    /\bi know better than you\b/i,
    /\bobviously,? you (?:don'?t|wouldn'?t) (?:get|understand) it\b/i,
    /\bthat'?s (?:a )?(?:stupid|dumb|ridiculous) (?:idea|question|take)\b/i,
    /\byou(?:'re| are) embarrassing yourself\b/i,
    /\byou(?:'re| are) (?:so |being )?(?:naive|clueless|ridiculous)\b/i,
    /\blearn to (?:listen|think|read)\b/i,
    /\bi(?:'m| am) (?:just )?being (?:honest|real),? you(?:'re| are) (?:too )?(?:sensitive|naive|emotional)\b/i,
    /\byou always (?:have to )?(?:be right|win)\b/i,
  ],
  explanation:
    'Lecturing, sarcasm, and one-upmanship ("let me explain how things work") signal hostility or dominance rather than collaborative curiosity.',
};
