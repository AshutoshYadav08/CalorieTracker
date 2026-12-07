import '@/global.css';

import { Platform } from 'react-native';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceMuted: string;
  card: string;
  chip: string;
  pillTrack: string;
  pillSelected: string;
  selectedDayBg: string;
  quickDateActiveBg: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderStrong: string;
  track: string;
  consumed: string;
  consumedSoft: string;
  planned: string;
  plannedText: string;
  macrosAccent: string;
  brandBg: string;
  brandIcon: string;
  actionPrimary: string;
  actionPrimaryText: string;
  link: string;
  danger: string;
  goalUnderBg: string;
  goalOverBg: string;
  goalUnderText: string;
  goalOverText: string;
  backdrop: string;
  shadow: string;
}

export const Colors: Record<ResolvedTheme, ThemeColors> = {
  light: {
    background: '#FFFFFF',
    surface: '#F3F4F6',
    surfaceMuted: '#EBEEF2',
    card: '#FFFFFF',
    chip: '#F1F3F5',
    pillTrack: '#EBEEF2',
    pillSelected: '#FFFFFF',
    selectedDayBg: '#FFFFFF',
    quickDateActiveBg: '#E5E7EB',
    text: '#111827',
    textSecondary: '#6B7280',
    textMuted: '#9CA3AF',
    border: '#E5E7EB',
    borderStrong: '#64748B',
    track: '#E5E7EB',
    consumed: '#0F766E',
    consumedSoft: '#CCFBF1',
    planned: '#8B5CF6',
    plannedText: '#6D28D9',
    macrosAccent: '#EC4899',
    brandBg: '#FFEDD5',
    brandIcon: '#F97316',
    actionPrimary: '#111827',
    actionPrimaryText: '#FFFFFF',
    link: '#2563EB',
    danger: '#DC2626',
    goalUnderBg: '#DCFCE7',
    goalOverBg: '#FEE2E2',
    goalUnderText: '#15803D',
    goalOverText: '#B91C1C',
    backdrop: 'rgba(15, 23, 42, 0.42)',
    shadow: 'rgba(15, 23, 42, 0.08)',
  },
  dark: {
    background: '#0B0E14',
    surface: '#161B24',
    surfaceMuted: '#1E2532',
    card: '#12161F',
    chip: '#1E2532',
    pillTrack: '#161B24',
    pillSelected: '#242B38',
    selectedDayBg: '#1A212E',
    quickDateActiveBg: '#242B38',
    text: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    border: '#262D3B',
    borderStrong: '#94A3B8',
    track: '#262D3B',
    consumed: '#2DD4BF',
    consumedSoft: '#123B3A',
    planned: '#A78BFA',
    plannedText: '#C4B5FD',
    macrosAccent: '#F472B6',
    brandBg: '#3B1E0D',
    brandIcon: '#FB923C',
    actionPrimary: '#F8FAFC',
    actionPrimaryText: '#0B0E14',
    link: '#60A5FA',
    danger: '#F87171',
    goalUnderBg: '#173A2A',
    goalOverBg: '#3B2023',
    goalUnderText: '#4ADE80',
    goalOverText: '#F87171',
    backdrop: 'rgba(0, 0, 0, 0.65)',
    shadow: 'rgba(0, 0, 0, 0.35)',
  },
};

export type ThemeColor = keyof ThemeColors;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const Typography = {
  xs: 11,
  sm: 12,
  md: 14,
  base: 15,
  lg: 17,
  xl: 20,
  xxl: 24,
} as const;

export const MaxContentWidth = 640;
