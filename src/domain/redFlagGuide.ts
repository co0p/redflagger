import type { Category } from './types';

export interface RedFlagGuideEntry {
  description: string;
  protection: string;
  examples: string[];
}

/** Curated educational copy for every catalog category (single source of truth). */
export const RED_FLAG_GUIDE: Record<Category, RedFlagGuideEntry> = {
  'love-bombing': {
    description:
      'Over-the-top affection, compliments, and promises of a future together very early on — often paired with pressure to feel the same way or move fast.',
    protection:
      'Enjoy compliments but keep your own pace. Real connection grows over time; anyone rushing you into intensity or obligation deserves caution. Slow things down and watch whether the affection stays consistent.',
    examples: [
      "You're my soulmate, I've never felt this way after one day.",
      "You look so pretty. You are my dream. I love your eyes. You make me complete.",
      "I can't imagine my life without you — and we just met.",
    ],
  },
  negging: {
    description:
      'Backhanded compliments or small put-downs designed to lower your confidence and make you seek their approval.',
    protection:
      'A compliment that stings isn’t a compliment. You don’t need to prove yourself to anyone — walk away from people who tear you down to lift themselves up.',
    examples: [
      "You're cute for someone who doesn't try.",
      "You'd actually be attractive if you smiled more.",
    ],
  },
  gaslighting: {
    description:
      'Denying things that happened, rewriting the story, or calling your reaction "crazy" or "too sensitive" to make you doubt your own judgment.',
    protection:
      'Trust your memory and your feelings. Keep your own record of what was said. If someone consistently makes you question reality, that’s the red flag — not you.',
    examples: ["That never happened, you're imagining things.", "You're overreacting, I never said that."],
  },
  pushiness: {
    description:
      'Demanding fast replies, refusing to accept "no" or hesitation, and treating your time as theirs.',
    protection:
      'You don’t owe anyone an instant reply. A respectful person accepts your pace; pressure to respond or move faster is a sign to step back.',
    examples: ['Why didn’t you reply? Answer me.', "Come on, just one drink — don't be like that."],
  },
  'boundary-violation': {
    description:
      'Ignoring your limits, pushing past a stated no, showing up uninvited, or asking you to keep things secret.',
    protection:
      'Your boundaries are valid without justification. Someone who tests or tramples them once will do it again. State the limit clearly and see if it’s respected — if not, leave.',
    examples: ['I know you said no, but just this once.', "Don't tell anyone about us."],
  },
  isolation: {
    description:
      'Encouraging you to pull away from friends and family so they become your main (or only) source of support.',
    protection:
      'Healthy partners encourage your other relationships. Keep your support network, and be wary of anyone who asks you to cut people out or speaks badly of everyone you love.',
    examples: [
      "You should stop talking to your friends, they don't care about you.",
      "We don't need anyone else — it's just us.",
    ],
  },
  'jealousy-control': {
    description:
      'Possessiveness, suspicion, and monitoring — checking who you talk to, where you are, or treating you like property.',
    protection:
      'Trust is the foundation of a relationship. Constant accusations and surveillance are control, not love. Maintain your privacy and independence.',
    examples: ['Who are you with right now? Send a photo.', 'Delete his number if you respect me.'],
  },
  'financial-request': {
    description:
      'Asking for money, gift cards, or urgent "emergencies" early on — a hallmark of romance scams.',
    protection:
      'Never send money to someone you’ve only met online, no matter how convincing the story. Real emergencies get help from banks, family, and friends — not new romantic interests.',
    examples: ['I need $500 urgently for my rent.', "Can you buy me a gift card? I'll pay you back."],
  },
  'early-intimacy-pressure': {
    description:
      'Pushing for sexual or intimate contact very early, or not taking "no" for an answer.',
    protection:
      'You set the pace of intimacy, full stop. Anyone who pressures, guilts, or repeats the ask after a no is showing you exactly who they are.',
    examples: ['Send me nudes, come on.', "Why won't you come over? It's not a big deal."],
  },
  'vague-identity': {
    description:
      'Refusing basic details, photos, or video calls — a sign someone may be hiding who they are.',
    protection:
      'You’re allowed to know who you’re talking to. Insist on a video call before getting invested, and be suspicious of endless excuses to stay invisible.',
    examples: ["I can't video call, my camera is broken.", "I don't use social media, I'm a private person."],
  },
  'guilt-trip': {
    description:
      'Making you feel responsible for their feelings or choices, often through martyrdom ("fine, I\'ll just suffer alone").',
    protection:
      'Their emotions are not your job to fix. Notice guilt used as leverage, and practice saying no without over-explaining.',
    examples: [
      "Fine, I'll just deal with everything alone like usual.",
      "If you really cared, you'd do this for me.",
    ],
  },
  aggression: {
    description:
      'Insults, threats, or intimidation — in anger or "as a joke".',
    protection:
      'Take threats and put-downs seriously and prioritize your safety. Disengage, document, and get help if you feel unsafe. Love never includes fear.',
    examples: ["Shut up, you're an idiot.", "I'll find you if you ignore me."],
  },
  'stonewalling-breadcrumbing': {
    description:
      'Going silent during conflict, or sending just enough sporadic contact to keep you hooked without real investment.',
    protection:
      'Consistency matters more than intensity. If you’re always chasing replies or the effort is one-sided, name it — and match the energy you’re getting.',
    examples: ["I don't want to talk about it.", 'Hey stranger, miss u.'],
  },
  'scorekeeping-conditional-warmth': {
    description:
      'Tracking favors and past mistakes, and making affection conditional on meeting expectations.',
    protection:
      'A relationship isn’t a ledger. Withholding warmth to get your way is manipulation — look for care given freely, not earned.',
    examples: [
      'After everything I’ve done, the least you can do is…',
      'No affection until you text me back.',
    ],
  },
  'future-faking': {
    description:
      'Vivid plans and big promises that never turn into real action or dates.',
    protection:
      'Judge people by what they do, not what they promise. If grand plans keep dissolving into cancellations and excuses, believe the pattern.',
    examples: ["Next summer we'll travel the world.", "I promise I'll change — this time is different."],
  },
  victimhood: {
    description:
      'Every conflict, hurt, or mistake framed as something done to them — never their part.',
    protection:
      'Watch for zero accountability. You can be compassionate without accepting blame that isn’t yours, or fixing someone who blames the world.',
    examples: ['Nothing is ever my fault.', 'Everyone always leaves me.'],
  },
  'urgency-manufacturing': {
    description:
      'Treating routine requests as emergencies to pressure you into acting now.',
    protection:
      'Urgency is a classic manipulation lever. Pause and take the time you need — real emergencies allow a phone call, not just a pressured text.',
    examples: ["Call me right now, it's an emergency.", 'I need an answer this second.'],
  },
  'hostility-dominance': {
    description:
      'Lecturing, sarcasm, contempt, and one-upmanship instead of curiosity and collaboration.',
    protection:
      'Disagreements should be respectful. A partner who needs to "win" or talk down to you isn’t building a partnership.',
    examples: ['Let me explain how the world works.', "You're so naive."],
  },
  'emotional-volatility': {
    description:
      'Rapid swings from warm to hostile, or catastrophic reactions to small setbacks.',
    protection:
      'Everyone has bad days, but a pattern of extremes is exhausting and unsafe. Protect your calm and notice how often you’re walking on eggshells.',
    examples: ["My life is ruined — I can't take this anymore.", 'I love you… wait, I hate you.'],
  },
  'self-centeredness': {
    description:
      'Superiority, entitlement, and conversations that always circle back to them.',
    protection:
      'Mutual curiosity is the baseline. If someone talks about themselves constantly and never asks about you, that’s a one-sided dynamic.',
    examples: ["You're lucky I'm even talking to you.", "I'm way out of your league."],
  },
  impulsivity: {
    description:
      'Erratic plans, last-minute cancellations, and disorganized follow-through.',
    protection:
      'Judge reliability over charm. If plans keep falling through with flimsy excuses, you can’t build trust on "spontaneous".',
    examples: ['Something came up last minute again.', "Change of plans, I'll text you later."],
  },
};
