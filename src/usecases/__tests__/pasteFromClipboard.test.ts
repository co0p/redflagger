import type { ClipboardPort } from '../ports';
import { mergePastedText, pasteFromClipboard } from '../pasteFromClipboard';

const portReturning = (text: string): ClipboardPort & { readText: jest.Mock } => ({
  readText: jest.fn().mockResolvedValue(text),
});

describe('pasteFromClipboard use case', () => {
  test('reads text via the clipboard port and trims the edges', async () => {
    const clipboard = portReturning("  Why didn't you reply?  \n");

    await expect(pasteFromClipboard({ clipboard })).resolves.toBe("Why didn't you reply?");
    expect(clipboard.readText).toHaveBeenCalledTimes(1);
  });

  test('preserves internal line breaks', async () => {
    const clipboard = portReturning('first line\nsecond line');

    await expect(pasteFromClipboard({ clipboard })).resolves.toBe('first line\nsecond line');
  });

  test('returns an empty string when the clipboard is empty', async () => {
    await expect(pasteFromClipboard({ clipboard: portReturning('') })).resolves.toBe('');
  });
});

describe('mergePastedText', () => {
  test('fills an empty or whitespace-only input with the pasted text', () => {
    expect(mergePastedText('', 'Hello there')).toBe('Hello there');
    expect(mergePastedText('   ', 'Hello there')).toBe('Hello there');
  });

  test('appends to existing text on a new line', () => {
    expect(mergePastedText('First message', 'Second message')).toBe(
      'First message\nSecond message',
    );
    expect(mergePastedText('First message\n', 'Second message')).toBe(
      'First message\nSecond message',
    );
  });

  test('leaves the input unchanged when the pasted text is blank', () => {
    expect(mergePastedText('Existing', '   ')).toBe('Existing');
    expect(mergePastedText('', '')).toBe('');
  });
});
