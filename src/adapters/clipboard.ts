import * as Clipboard from 'expo-clipboard';

import type { ClipboardPort } from '@/usecases/ports';

/** Adapter that reads plain text from the device clipboard via expo-clipboard. */
export function createClipboardAdapter(): ClipboardPort {
  return {
    readText: () => Clipboard.getStringAsync(),
  };
}
