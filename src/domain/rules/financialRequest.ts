import type { Rule } from './types';

export const financialRequestRule: Rule = {
  category: 'financial-request',
  severity: 'high',
  patterns: [
    /\bneed\s+\$\d[\d,]*/i,
    /\bneed\s+\d[\d,]*\s*(?:dollars|usd|bucks|k)\b/i,
    /\b(?:send|give|loan|lend|transfer) me (?:some )?(?:\$?\d[\d,]*|money|cash|funds)\b/i,
    /\bhelp me with (?:money|cash|bills|rent)\b/i,
    /\bcan you (?:help|lend) me (?:with )?(?:money|cash|\$|\d)/i,
    /\bneed (?:money|cash|funds)\b/i,
    /\bi(?:'m| am) (?:short|low) on (?:money|cash)\b/i,
    /\bpay my (?:rent|bills?|debt)\b/i,
    /\b(?:cash\s*app|gift\s*cards?|wire transfer|western union|venmo|paypal|bitcoin|crypto)\b/i,
  ],
  explanation:
    'Requests for money early in a relationship — especially urgent ones — are a common sign of a financial scam.',
};
