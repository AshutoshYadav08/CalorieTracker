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
    background: '#C9E8EA',
    surface: '#F3F5F5',
    surfaceMuted: '#E8F0F1',
    card: '#FFFFFF',
    chip: '#F1F3F3',
    pillTrack: '#E5EFF0',
    pillSelected: '#FFFFFF',
    selectedDayBg: '#FFFFFF',
    quickDateActiveBg: '#DDEEEF',
    text: '#191B1C',
    textSecondary: '#646B6D',
    textMuted: '#899295',
    border: '#E1E9E9',
    borderStrong: '#687477',
    track: '#DFE9EA',
    consumed: '#147E8A',
    consumedSoft: '#D7F0F2',
    planned: '#A8DCE2',
    plannedText: '#176477',
    macrosAccent: '#147E8A',
    brandBg: '#E1F2F3',
    brandIcon: '#147E8A',
    actionPrimary: '#151718',
    actionPrimaryText: '#FFFFFF',
    link: '#176B7A',
    danger: '#DC2626',
    goalUnderBg: '#DCFCE7',
    goalOverBg: '#FEE2E2',
    goalUnderText: '#15803D',
    goalOverText: '#B91C1C',
    backdrop: 'rgba(15, 23, 42, 0.42)',
    shadow: 'rgba(15, 23, 42, 0.08)',
  },
  dark: {
    background: '#11191B',
    surface: '#1B2527',
    surfaceMuted: '#253235',
    card: '#192325',
    chip: '#233033',
    pillTrack: '#1B282A',
    pillSelected: '#2A3A3D',
    selectedDayBg: '#1F2D2F',
    quickDateActiveBg: '#2A3A3D',
    text: '#F5FAFA',
    textSecondary: '#A4B5B7',
    textMuted: '#74878A',
    border: '#2D3E41',
    borderStrong: '#A4B5B7',
    track: '#2D3E41',
    consumed: '#55C6D0',
    consumedSoft: '#173B3F',
    planned: '#83BBC3',
    plannedText: '#B1E0E5',
    macrosAccent: '#70CED5',
    brandBg: '#173B3F',
    brandIcon: '#55C6D0',
    actionPrimary: '#F5FAFA',
    actionPrimaryText: '#11191B',
    link: '#70CED5',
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
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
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
