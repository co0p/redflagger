/** Build-time app configuration (Expo inlines EXPO_PUBLIC_* at bundle time). */
export const DEFAULT_REMOTE_API_URL =
  process.env.EXPO_PUBLIC_REMOTE_API_URL ?? 'http://localhost:8088';
