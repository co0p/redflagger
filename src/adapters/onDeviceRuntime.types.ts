export interface OnDeviceTurnMessage {
  role: string;
  content: string;
}

export interface OnDeviceTurnResult {
  messages: readonly OnDeviceTurnMessage[];
}

export interface OnDeviceSession {
  sendMessage(message: string): Promise<OnDeviceTurnResult>;
  reset(): void;
  dispose?(): void;
}

export interface OnDeviceRuntime {
  isAvailable(): boolean;
  /** Short detail for the footer status, e.g. "Qwen2.5 1.5B" or "Dev build only". */
  detail: string;
  loadSession(): Promise<OnDeviceSession>;
}
