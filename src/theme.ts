export const colors = {
  background: '#FFFFFF',
  surface: '#F4F4F5',
  text: '#18181B',
  textMuted: '#71717A',
  primary: '#7C3AED',
  danger: '#DC2626',
  severe: '#991B1B',
  warning: '#D97706',
  success: '#16A34A',
  border: '#E4E4E7',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export type ThemeColors = typeof colors;
