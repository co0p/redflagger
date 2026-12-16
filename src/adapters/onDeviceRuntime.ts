import type { OnDeviceRuntime } from './onDeviceRuntime.types';

/**
 * Default (web / Jest / non-native) runtime: react-native-executorch is a
 * native development-build module and is not available here.
 */
export const onDeviceRuntime: OnDeviceRuntime = {
  isAvailable: () => false,
  detail: 'Dev build only',
  async loadSession() {
    throw new Error('On-device LLM requires a development build on iOS or Android.');
  },
};
