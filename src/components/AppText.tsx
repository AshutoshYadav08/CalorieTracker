import React from 'react';
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { AppFontFamilies } from '@/constants/appFonts';

function familyForWeight(weight: TextStyle['fontWeight']) {
  if (weight === 'bold' || weight === '800' || weight === '900') return AppFontFamilies.extraBold;
  if (weight === '700') return AppFontFamilies.bold;
  if (weight === '600') return AppFontFamilies.semibold;
  if (weight === '500') return AppFontFamilies.medium;
  return AppFontFamilies.regular;
}

export function AppText({ style, ...props }: TextProps) {
  const flattenedStyle = StyleSheet.flatten(style);

  return (
    <Text
      {...props}
      style={[style, { fontFamily: flattenedStyle?.fontFamily ?? familyForWeight(flattenedStyle?.fontWeight) }]}
    />
  );
}
