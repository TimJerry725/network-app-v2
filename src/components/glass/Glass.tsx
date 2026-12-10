import React from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { useAppTheme } from '../../hooks/useAppTheme';

/**
 * Liquid Glass.
 *  - iOS 26+: the real system glass (GlassView).
 *  - Older iOS, Android, web: a blur with a soft translucent fill and a hairline edge,
 *    so the same layout still reads as glass.
 */
let HAS_GLASS = false;
try {
    HAS_GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable();
} catch {
    HAS_GLASS = false;
}

export function Glass({
    children,
    style,
    radius = 24,
    interactive = false,
    tint,
    clear = false,
}: {
    children?: React.ReactNode;
    style?: StyleProp<ViewStyle>;
    radius?: number;
    interactive?: boolean;
    /** Optional tint (for example the accent blue on the Scan button) */
    tint?: string;
    clear?: boolean;
}) {
    const { isDark } = useAppTheme();
    const flat = StyleSheet.flatten(style) ?? {};
    const shape: ViewStyle = { borderRadius: radius, overflow: 'hidden' };

    if (HAS_GLASS) {
        return (
            <GlassView
                glassEffectStyle={clear ? 'clear' : 'regular'}
                colorScheme={isDark ? 'dark' : 'light'}
                tintColor={tint}
                isInteractive={interactive}
                style={[
                    shape,
                    !tint && {
                        borderWidth: StyleSheet.hairlineWidth * 2,
                        borderColor: isDark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.85)',
                    },
                    flat,
                ]}
            >
                {children}
            </GlassView>
        );
    }

    return (
        <View
            style={[
                shape,
                {
                    borderWidth: 1.25,
                    borderColor: isDark ? 'rgba(255,255,255,0.26)' : 'rgba(255,255,255,0.92)',
                    shadowColor: '#131B42',
                    shadowOffset: { width: 0, height: 8 },
                    shadowOpacity: isDark ? 0.40 : 0.12,
                    shadowRadius: 20,
                },
                flat,
            ]}
        >
            <BlurView
                intensity={isDark ? 65 : 75}
                tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
                style={StyleSheet.absoluteFill}
            />
            <View
                pointerEvents="none"
                style={[
                    StyleSheet.absoluteFill,
                    { backgroundColor: tint ?? (isDark ? 'rgba(18, 24, 48, 0.36)' : 'rgba(255, 255, 255, 0.34)') },
                ]}
            />
            {children}
        </View>
    );
}

/** Round or pill glass button (back, share, filter, mic). */
export function GlassButton({
    children,
    onPress,
    label,
    size = 44,
    width,
    style,
    tint,
    disabled,
}: {
    children: React.ReactNode;
    onPress?: () => void;
    label: string;
    size?: number;
    width?: number;
    style?: StyleProp<ViewStyle>;
    tint?: string;
    disabled?: boolean;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            disabled={disabled}
            onPress={() => {
                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                onPress?.();
            }}
            style={({ pressed }) => [{ opacity: pressed ? 0.7 : disabled ? 0.45 : 1 }, style]}
        >
            <Glass radius={width ? size / 2 : size / 2} interactive tint={tint} style={{ width: width ?? size, height: size, alignItems: 'center', justifyContent: 'center' }}>
                {children}
            </Glass>
        </Pressable>
    );
}

/**
 * Shared Liquid Glass canvas backdrop with cool Hydra Cobalt & EV Green gradient
 * and soft diffused radial blooms so translucent Glass surfaces stand out clearly.
 */
export function GlassBackdrop() {
    const { isDark } = useAppTheme();

    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <LinearGradient
                colors={isDark ? ['#060916', '#0B132B', '#060916'] : ['#D8E5FD', '#E7EEFC', '#D8F2E2']}
                start={{ x: 0.05, y: 0 }}
                end={{ x: 0.95, y: 1 }}
                style={StyleSheet.absoluteFill}
            />
            <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 400 840">
                <Defs>
                    <RadialGradient id="hydraOrbTop" cx="50%" cy="50%" rx="50%" ry="50%">
                        <Stop offset="0%" stopColor={isDark ? '#3B54D6' : '#273A92'} stopOpacity={isDark ? '0.56' : '0.42'} />
                        <Stop offset="30%" stopColor={isDark ? '#3249B0' : '#273A92'} stopOpacity={isDark ? '0.34' : '0.24'} />
                        <Stop offset="60%" stopColor={isDark ? '#3249B0' : '#4157BD'} stopOpacity={isDark ? '0.13' : '0.10'} />
                        <Stop offset="85%" stopColor={isDark ? '#3249B0' : '#4157BD'} stopOpacity="0.025" />
                        <Stop offset="100%" stopColor={isDark ? '#3249B0' : '#4157BD'} stopOpacity="0" />
                    </RadialGradient>
                    <RadialGradient id="hydraOrbMid" cx="50%" cy="50%" rx="50%" ry="50%">
                        <Stop offset="0%" stopColor="#6FBE44" stopOpacity={isDark ? '0.30' : '0.32'} />
                        <Stop offset="30%" stopColor="#6FBE44" stopOpacity={isDark ? '0.17' : '0.18'} />
                        <Stop offset="60%" stopColor="#6FBE44" stopOpacity={isDark ? '0.06' : '0.07'} />
                        <Stop offset="85%" stopColor="#6FBE44" stopOpacity="0.02" />
                        <Stop offset="100%" stopColor="#6FBE44" stopOpacity="0" />
                    </RadialGradient>
                    <RadialGradient id="hydraOrbCore" cx="50%" cy="50%" rx="50%" ry="50%">
                        <Stop offset="0%" stopColor={isDark ? '#6B84FF' : '#3D52B5'} stopOpacity={isDark ? '0.24' : '0.22'} />
                        <Stop offset="45%" stopColor={isDark ? '#6B84FF' : '#3D52B5'} stopOpacity={isDark ? '0.09' : '0.09'} />
                        <Stop offset="100%" stopColor={isDark ? '#6B84FF' : '#3D52B5'} stopOpacity="0" />
                    </RadialGradient>
                    <RadialGradient id="hydraOrbBottom" cx="50%" cy="50%" rx="50%" ry="50%">
                        <Stop offset="0%" stopColor={isDark ? '#3249B0' : '#273A92'} stopOpacity={isDark ? '0.42' : '0.34'} />
                        <Stop offset="35%" stopColor={isDark ? '#3249B0' : '#273A92'} stopOpacity={isDark ? '0.22' : '0.18'} />
                        <Stop offset="68%" stopColor={isDark ? '#3249B0' : '#273A92'} stopOpacity="0.06" />
                        <Stop offset="100%" stopColor={isDark ? '#3249B0' : '#273A92'} stopOpacity="0" />
                    </RadialGradient>
                </Defs>
                <Circle cx="310" cy="235" r="245" fill="url(#hydraOrbTop)" />
                <Circle cx="75" cy="405" r="230" fill="url(#hydraOrbMid)" />
                <Circle cx="215" cy="365" r="195" fill="url(#hydraOrbCore)" />
                <Circle cx="305" cy="610" r="240" fill="url(#hydraOrbBottom)" />
            </Svg>
        </View>
    );
}
