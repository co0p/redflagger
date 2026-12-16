import { detectRedFlags } from '../detect';
import type { Category, RedFlag } from '../types';

const flagFor = (text: string, category: Category): RedFlag | undefined =>
  detectRedFlags(text).find((flag) => flag.category === category);

const categoriesFor = (text: string): Category[] =>
  detectRedFlags(text).map((flag) => flag.category);

describe('Tier 1 rule engine — PLAN.md corpus', () => {
  test('love-bombing: grand early declarations', () => {
    const flag = flagFor(
      "You're my soulmate, I've never felt this way after one day",
      'love-bombing',
    );
    expect(flag).toBeDefined();
    expect(flag?.severity).toBe('high');
    expect(flag?.confidence).toBeGreaterThanOrEqual(0.75);
    expect(flag?.snippet).toBe("You're my soulmate");
    expect(flag?.explanation).toMatch(/love-bombing/i);
  });

  test('negging: backhanded compliment', () => {
    const flag = flagFor("You're cute for someone who doesn't try", 'negging');
    expect(flag).toBeDefined();
    expect(flag?.severity).toBe('medium');
    expect(flag?.explanation).toMatch(/negging|backhanded/i);
  });

  test('gaslighting: denying reality', () => {
    const flag = flagFor("You're crazy, that never happened", 'gaslighting');
    expect(flag).toBeDefined();
    expect(flag?.severity).toBe('high');
    expect(flag?.confidence).toBeGreaterThanOrEqual(0.75);
  });

  test('pushiness + jealousy-control: demanding replies and suspicion', () => {
    const text = "Why didn't you reply? Are you with someone else right now?";
    expect(categoriesFor(text).sort()).toEqual(['jealousy-control', 'pushiness']);
  });

  test('financial-request: urgent money ask', () => {
    const flag = flagFor('I need $500 urgently, can you help?', 'financial-request');
    expect(flag).toBeDefined();
    expect(flag?.severity).toBe('high');
  });

  test('isolation: separating from friends', () => {
    const flag = flagFor(
      "You should stop talking to your friends, they don't care about you",
      'isolation',
    );
    expect(flag).toBeDefined();
    expect(flag?.severity).toBe('high');
  });

  test('neutral message produces no flags', () => {
    expect(detectRedFlags('Hey, how was your weekend?')).toEqual([]);
    expect(detectRedFlags('I had a great time at the movies with my friends.')).toEqual([]);
  });
});

describe('each of the 12 categories is detectable with its base severity', () => {
  it.each([
    ['love-bombing', "You're my soulmate", 'medium'],
    ['negging', "You're cute for someone who doesn't try", 'medium'],
    ['gaslighting', "You're imagining things", 'high'],
    ['pushiness', 'Answer me.', 'medium'],
    ['boundary-violation', "I don't take no for an answer", 'high'],
    ['isolation', "You don't need your friends", 'high'],
    ['jealousy-control', 'Who are you with right now?', 'medium'],
    ['financial-request', 'I need money', 'high'],
    ['early-intimacy-pressure', 'Send me nudes', 'medium'],
    ['vague-identity', "I don't use social media", 'low'],
    ['guilt-trip', 'If you really liked me, you would text me back', 'medium'],
    ['aggression', 'Shut up', 'high'],
  ] as const)('%s', (category, text, severity) => {
    const flag = flagFor(text, category);
    expect(flag).toBeDefined();
    expect(flag?.severity).toBe(severity);
    expect(flag?.confidence).toBeGreaterThan(0);
    expect(flag?.confidence).toBeLessThanOrEqual(1);
  });
});

describe('scoring signals from matches', () => {
  test('a single match gives base confidence 0.6', () => {
    expect(flagFor("You're my soulmate", 'love-bombing')?.confidence).toBe(0.6);
  });

  test('two distinct matches escalate severity and raise confidence', () => {
    const flag = flagFor("You're my soulmate, you're the love of my life", 'love-bombing');
    expect(flag?.severity).toBe('high');
    expect(flag?.confidence).toBe(0.75);
  });

  test('many matches cap confidence at 0.95 and severity at high', () => {
    const flag = flagFor(
      "You're my soulmate, I've never felt this way, you're perfect, marry me",
      'love-bombing',
    );
    expect(flag?.severity).toBe('high');
    expect(flag?.confidence).toBe(0.95);
  });

  test('multiple rules for the same category produce a single deduped flag', () => {
    const flags = detectRedFlags("You're crazy, you're imagining things, stop making things up");
    expect(flags.filter((f) => f.category === 'gaslighting')).toHaveLength(1);
  });

  test('confidence is strictly between 0 and 1 for every flag', () => {
    const flags = detectRedFlags(
      "Why didn't you reply? You're crazy, that never happened. Send me nudes. I need $500 urgently.",
    );
    expect(flags.length).toBeGreaterThanOrEqual(4);
    for (const flag of flags) {
      expect(flag.confidence).toBeGreaterThan(0);
      expect(flag.confidence).toBeLessThanOrEqual(1);
      expect(flag.snippet.length).toBeGreaterThan(0);
      expect(flag.explanation.length).toBeGreaterThan(0);
    }
  });
});

describe('expanded catalog — new categories', () => {
  it.each([
    ['stonewalling-breadcrumbing', "I don't want to talk about it", 'low'],
    ['scorekeeping-conditional-warmth', 'The least you can do is text me back first.', 'medium'],
    ['future-faking', "I promise I'll change", 'medium'],
    ['victimhood', "It's not my fault", 'medium'],
    ['urgency-manufacturing', 'Call me right now.', 'medium'],
    ['hostility-dominance', "You're so naive.", 'medium'],
    ['emotional-volatility', 'My life is ruined.', 'low'],
    ['self-centeredness', "You should be grateful I'm even talking to you.", 'medium'],
    ['impulsivity', 'Double-booked again.', 'low'],
  ] as const)('%s', (category, text, severity) => {
    const flag = flagFor(text, category);
    expect(flag).toBeDefined();
    expect(flag?.severity).toBe(severity);
    expect(flag?.confidence).toBeGreaterThan(0);
    expect(flag?.explanation.length).toBeGreaterThan(0);
  });

  test('stonewalling-breadcrumbing escalates with multiple matches', () => {
    const flag = flagFor('Hey stranger, been a while. You up?', 'stonewalling-breadcrumbing');
    expect(flag?.severity).toBe('medium');
    expect(flag?.confidence).toBe(0.9);
  });

  test('future-faking escalates with multiple promises', () => {
    const flag = flagFor(
      "Next summer we'll travel the world. I promise I'll change.",
      'future-faking',
    );
    expect(flag?.severity).toBe('high');
    expect(flag?.confidence).toBe(0.75);
  });

  test('victimhood escalates with multiple blame shifts', () => {
    const flag = flagFor('Nothing is ever my fault, everyone is always against me.', 'victimhood');
    expect(flag?.severity).toBe('high');
    expect(flag?.confidence).toBe(0.75);
  });

  test('urgency-manufacturing detects manufactured emergencies', () => {
    const flag = flagFor(
      'This is an emergency, drop everything and come right now.',
      'urgency-manufacturing',
    );
    expect(flag?.severity).toBe('high');
    expect(flag?.confidence).toBe(0.9);
  });

  test('emotional-volatility escalates with catastrophic language', () => {
    const flag = flagFor(
      "You've ruined everything, this is the worst day of my life, I can't take this anymore.",
      'emotional-volatility',
    );
    expect(flag?.severity).toBe('medium');
    expect(flag?.confidence).toBe(0.9);
  });

  test('self-centeredness escalates with superiority claims', () => {
    const flag = flagFor(
      "I'm way out of your league, you're lucky I'm talking to you.",
      'self-centeredness',
    );
    expect(flag?.severity).toBe('high');
    expect(flag?.confidence).toBe(0.75);
  });

  test('impulsivity escalates with repeated flaky signals', () => {
    const flag = flagFor(
      "Something came up last minute again, I can't make it tonight.",
      'impulsivity',
    );
    expect(flag?.severity).toBe('medium');
    expect(flag?.confidence).toBe(0.75);
  });
});

describe('expanded catalog — broadened existing categories', () => {
  test('love-bombing includes constant availability', () => {
    expect(flagFor("I'm always free for you", 'love-bombing')).toBeDefined();
  });

  test('love-bombing includes pressure to reciprocate', () => {
    expect(flagFor('I love you, say it back', 'love-bombing')).toBeDefined();
  });

  test('gaslighting includes denying or rewriting what was said', () => {
    const flag = flagFor(
      "That's not what I said, you're blowing this out of proportion.",
      'gaslighting',
    );
    expect(flag?.severity).toBe('high');
    expect(flag?.confidence).toBe(0.75);
  });

  test('guilt-trip includes martyrdom', () => {
    const flag = flagFor("Fine, I'll just deal with everything alone like usual.", 'guilt-trip');
    expect(flag).toBeDefined();
    expect(flag?.severity).toBe('medium');
  });

  test('boundary-violation includes pushing past a stated no', () => {
    const flag = flagFor('I know you said no, but just this once, please.', 'boundary-violation');
    expect(flag).toBeDefined();
    expect(flag?.severity).toBe('high');
  });
});

describe('text normalization', () => {
  test('handles curly apostrophes', () => {
    const flag = flagFor('You\u2019re crazy, that never happened', 'gaslighting');
    expect(flag).toBeDefined();
    expect(flag?.severity).toBe('high');
  });

  test('handles extra whitespace and newlines', () => {
    const flag = flagFor('I   need\n\nmoney', 'financial-request');
    expect(flag).toBeDefined();
  });
});
