import { extractJsonObject } from '../extractJsonObject';

describe('extractJsonObject', () => {
  test('parses plain JSON objects', () => {
    expect(extractJsonObject('{"riskScore": 0}')).toEqual({ riskScore: 0 });
  });

  test('strips markdown code fences', () => {
    expect(extractJsonObject('```json\n{"riskScore": 1, "flags": []}\n```')).toEqual({
      riskScore: 1,
      flags: [],
    });
  });

  test('tolerates chatter around the JSON object', () => {
    expect(extractJsonObject('Sure! Here you go:\n{"riskScore": 2}\nHope that helps.')).toEqual({
      riskScore: 2,
    });
  });

  test.each(['not json at all', '', '{broken json'])(
    'throws for invalid output %j',
    (raw) => {
      expect(() => extractJsonObject(raw)).toThrow(/JSON/i);
    },
  );
});
