import React from 'react';
import { Image, ImageStyle, StyleProp, View, ViewStyle } from 'react-native';
import { useAppTheme } from '../hooks/useAppTheme';

const LOGO_LIGHT = require('../../assets/images/hydra-logo.png');
const LOGO_DARK = require('../../assets/images/hydra-logo-dark.png');

export interface AppLogoProps {
    width?: number;
    height?: number;
    gradientColors?: [string, string, string] | readonly string[];
    solidColor?: string;
    variant?: 'light' | 'dark' | 'auto';
    style?: StyleProp<ViewStyle>;
    useBrandThemeGradient?: boolean;
}

/** Hydra Charging brand wordmark + green lightning bolt logo. */
export function AppLogo({
    width = 160,
    height,
    solidColor,
    variant = 'auto',
    style,
}: AppLogoProps) {
    const { isDark } = useAppTheme();
    const h = height ?? Math.round((width * 59) / 244);

    // Choose white-wordmark variant on dark/#273A92 surfaces, and #273A92-wordmark variant on light surfaces
    const useLightWordmark =
        variant === 'light' ||
        (variant === 'auto' &&
            (solidColor === '#FFFFFF' ||
                solidColor === '#ffffff' ||
                (solidColor === undefined && isDark)));

    return (
        <View style={style} accessibilityLabel="Hydra Charging">
            <Image
                source={useLightWordmark ? LOGO_LIGHT : LOGO_DARK}
                resizeMode="contain"
                style={{ width, height: h } as ImageStyle}
            />
        </View>
    );
}

export default AppLogo;
