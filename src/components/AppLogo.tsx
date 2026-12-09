import React from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

interface AppLogoProps {
  size?: number;
  /** Draw the dark rounded-square tile behind the artwork (matches the app icon). */
  withBackground?: boolean;
}

const ICON_BG = '#1F2023';

/** App icon (checklist page with a meal plate and cutlery in front) as a scalable vector. */
export function AppLogo({ size = 36, withBackground = true }: AppLogoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024">
      <Defs>
        <LinearGradient id="logoPage" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="1" stopColor="#E4E7EA" />
        </LinearGradient>
        <LinearGradient id="logoBowl" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#22D67A" />
          <Stop offset="1" stopColor="#0FB981" />
        </LinearGradient>
        <LinearGradient id="logoFood" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7BF0A8" />
          <Stop offset="1" stopColor="#3DDC8C" />
        </LinearGradient>
      </Defs>

      {withBackground ? <Rect width={1024} height={1024} rx={230} fill={ICON_BG} /> : null}

      <G transform="translate(512 512) scale(0.92) translate(-512 -496)">
        <Rect x={222} y={124} width={580} height={680} rx={30} fill="url(#logoPage)" />
        <G strokeLinecap="round" strokeLinejoin="round" fill="none" strokeWidth={36}>
          <Path d="M312 275 L338 304 L410 232" stroke="#1F2023" />
          <Path d="M312 425 L338 454 L410 382" stroke="#BDC1C4" />
        </G>
        <Rect x={444} y={252} width={288} height={62} rx={31} fill="#1F2023" />
        <Rect x={444} y={404} width={288} height={62} rx={31} fill="#BDC1C4" />
        <Rect x={444} y={556} width={288} height={62} rx={31} fill="#BDC1C4" />

        <Circle cx={512} cy={690} r={222} fill="url(#logoBowl)" />
        <Circle cx={512} cy={690} r={160} fill="url(#logoFood)" />
        <Circle
          cx={512}
          cy={690}
          r={160}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={0.45}
          strokeWidth={8}
        />
        <Circle cx={470} cy={650} r={34} fill="#FF8A3D" />
        <Circle cx={570} cy={700} r={28} fill="#10A36B" opacity={0.7} />
        <Circle cx={480} cy={750} r={24} fill="#FFD15C" />
        <Circle cx={545} cy={625} r={18} fill="#10A36B" opacity={0.7} />

        <G fill="#22D67A">
          <Rect x={168} y={500} width={24} height={130} rx={12} />
          <Rect x={203} y={500} width={24} height={130} rx={12} />
          <Rect x={238} y={500} width={24} height={130} rx={12} />
          <Rect x={168} y={590} width={94} height={70} rx={30} />
          <Rect x={197} y={650} width={36} height={250} rx={18} />
          <Path d="M800 500 C856 512 862 610 852 662 H800 Z" />
          <Rect x={804} y={640} width={44} height={260} rx={22} />
        </G>
      </G>
    </Svg>
  );
}
