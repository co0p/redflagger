import type { ClipboardPort } from './ports';

export interface PasteFromClipboardDeps {
  clipboard: ClipboardPort;
}

/**
 * Use case: read the clipboard and return trimmed text.
 * Returns an empty string when the clipboard is empty or access was denied.
 */
export async function pasteFromClipboard(
  deps: PasteFromClipboardDeps,
): Promise<string> {
  const raw = await deps.clipboard.readText();
  return raw.trim();
}

/**
 * Combines pasted text with the current input: replaces an empty input,
 * otherwise appends on a new line. Blank pasted text leaves the input as is.
 */
export function mergePastedText(current: string, pasted: string): string {
  const incoming = pasted.trim();
  if (!incoming) return current;
  if (!current.trim()) return incoming;
  return `${current.trimEnd()}\n${incoming}`;
}
