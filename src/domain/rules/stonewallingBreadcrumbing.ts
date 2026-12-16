import type { Rule } from './types';

export const stonewallingBreadcrumbingRule: Rule = {
  category: 'stonewalling-breadcrumbing',
  severity: 'low',
  patterns: [
    /\bi don'?t want to talk about (?:it|this|that)\b/i,
    /\bi(?:'m| am) (?:done|finished) (?:talking|with this conversation)\b/i,
    /\b(?:whatever|nothing),? (?:i(?:'m| am) done|forget it)\b/i,
    /\bstop (?:texting|messaging|blowing up) me\b/i,
    /\bhey,? stranger\b/i,
    /\b(?:long time no see|been a while)\b/i,
    /\byou up\??\b/i,
    /\bwould be nice to (?:see you|catch up)(?: sometime)?\b/i,
    /\bmiss u\b/i,
  ],
  explanation:
    'Going silent during conflict (stonewalling) or offering sporadic, low-effort contact to keep someone engaged (breadcrumbing) can signal avoidance or a lack of real investment.',
};
