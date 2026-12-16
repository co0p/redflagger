import type { Rule } from './types';

export const urgencyManufacturingRule: Rule = {
  category: 'urgency-manufacturing',
  severity: 'medium',
  patterns: [
    /\bcall me (?:right now|now|immediately|asap|this instant)\b/i,
    /\b(?:it'?s|this is) (?:an? )?(?:emergency|urgent)\b/i,
    /\bi need you (?:right now|now|immediately|asap)\b/i,
    /\bdrop everything\b/i,
    /\bcome (?:over )?(?:right now|immediately|now|asap)\b/i,
    /\banswer (?:me )?(?:right now|immediately|as soon as you see this)\b/i,
    /\b(?:reply|answer|call|text) (?:me )?(?:asap|immediately|right away)\b/i,
    /\burgent(?:ly)?\b.{0,40}\b(?:call|come|reply|answer|need you|text me)\b/i,
    /\bi know you(?:'re| are) busy,? (?:but )?just (?:call|come|text)\b/i,
  ],
  explanation:
    'Treating routine requests as emergencies and demanding immediate action ("call me right now") can be urgency manufacturing used to force compliance.',
};
