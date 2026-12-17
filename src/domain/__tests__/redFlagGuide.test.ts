import { RED_FLAG_GUIDE } from '../redFlagGuide';
import { CATEGORIES } from '../types';

describe('RED_FLAG_GUIDE', () => {
  test('covers every catalog category exactly once', () => {
    expect(Object.keys(RED_FLAG_GUIDE).sort()).toEqual([...CATEGORIES].sort());
  });

  test.each(CATEGORIES)('%s has a description, protection advice, and examples', (category) => {
    const entry = RED_FLAG_GUIDE[category];
    expect(entry.description.length).toBeGreaterThan(0);
    expect(entry.protection.length).toBeGreaterThan(0);
    expect(entry.examples.length).toBeGreaterThan(0);
    for (const example of entry.examples) {
      expect(example.length).toBeGreaterThan(0);
    }
  });
});
