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
