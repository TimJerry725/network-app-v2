import React, { useEffect, useRef } from 'react';
import { Animated, Image, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ThemedText } from '../../components/ThemedText';
import { AppLogo } from '../../components/AppLogo';
import { useReduceMotion } from '../../components/auth/AuthShell';
import { useAppTheme } from '../../hooks/useAppTheme';
import { FONT_FAMILIES } from '../../constants/Tokens';

const CAR_IMAGE = require('../../../assets/images/profile-car.webp');
const TRACK_W = 140;

export default function SplashScreen({ navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const reduceMotion = useReduceMotion();
    const progress = useRef(new Animated.Value(0)).current;
    const fade = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        if (reduceMotion) {
            progress.setValue(1);
            fade.setValue(1);
        } else {
            fade.setValue(0.25);
            Animated.parallel([
                Animated.timing(fade, { toValue: 1, duration: 450, useNativeDriver: true }),
                Animated.timing(progress, { toValue: 1, duration: 1900, useNativeDriver: true }),
            ]).start();
        }
        const timer = setTimeout(() => {
            if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            navigation.replace('Login');
        }, reduceMotion ? 1200 : 2100);
        return () => clearTimeout(timer);
    }, [navigation, fade, progress, reduceMotion]);

    const skip = () => {
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        navigation.replace('Login');
    };

    const translateX = progress.interpolate({
        inputRange: [0, 1],
        outputRange: [-TRACK_W, 0],
    });

    const heroBg = isDark ? '#1A2768' : '#273A92';
    const pageBg = isDark ? colors.background : '#FFFFFF';

    return (
        <View style={[styles.root, { backgroundColor: pageBg }]}>
            {/* Top half: Hydra Cobalt (#273A92) Bento Hero */}
            <View style={[styles.heroHalf, { backgroundColor: heroBg, paddingTop: insets.top + 8 }]}>
                <View pointerEvents="none" style={styles.decoWrap}>
                    <View style={styles.decoBlockLg} />
                    <View style={styles.decoBlockSm} />
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Skip intro"
                    onPress={skip}
                    hitSlop={8}
                    style={({ pressed }) => [styles.skip, { opacity: pressed ? 0.65 : 1 }]}
                >
                    <ThemedText style={styles.skipText}>Skip</ThemedText>
                </Pressable>
                <Animated.View style={[styles.heroCenter, { opacity: fade }]}>
                    <AppLogo variant="light" width={220} height={53} />
                    <View style={styles.evPill}>
                        <View style={styles.evDot} />
                        <ThemedText style={styles.evPillText}>EV FAST CHARGING</ThemedText>
                    </View>
                </Animated.View>
            </View>

            {/* Bottom half: Clean White Bento Sheet */}
            <View style={[styles.bottomHalf, { backgroundColor: pageBg, paddingBottom: insets.bottom + 24 }]}>
                <Animated.View
                    style={[
                        styles.carCard,
                        {
                            opacity: fade,
                            backgroundColor: isDark ? colors.surface : '#F3F5F9',
                        },
                    ]}
                >
                    <Image
                        source={CAR_IMAGE}
                        style={{ width: width - 64, height: (width - 64) * 0.48 }}
                        resizeMode="contain"
                        accessibilityLabel="Hydra electric vehicle"
                    />
                </Animated.View>

                <Animated.View style={{ opacity: fade, alignItems: 'center', marginTop: 'auto' }}>
                    <ThemedText style={[styles.tag, { color: colors.textMuted }]}>Find. Charge. Pay. Done.</ThemedText>
                    <View style={[styles.track, { backgroundColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(39,58,146,0.14)' }]}>
                        <Animated.View style={[styles.fill, { backgroundColor: '#6FBE44', transform: [{ translateX }] }]} />
                    </View>
                </Animated.View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    heroHalf: {
        flex: 0.48,
        paddingHorizontal: 20,
        paddingBottom: 40,
        overflow: 'hidden',
    },
    decoWrap: { position: 'absolute', top: -24, left: -24, width: 170, height: 170 },
    decoBlockLg: { position: 'absolute', top: 0, left: 0, width: 132, height: 132, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.06)' },
    decoBlockSm: { position: 'absolute', top: 108, left: 92, width: 52, height: 52, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)' },
    skip: {
        alignSelf: 'flex-end',
        paddingHorizontal: 14,
        paddingVertical: 8,
        minHeight: 40,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.16)',
        justifyContent: 'center',
    },
    skipText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 15, color: '#FFFFFF' },
    heroCenter: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14 },
    evPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.14)',
    },
    evDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#6FBE44' },
    evPillText: { fontFamily: FONT_FAMILIES.bold, fontSize: 11.5, letterSpacing: 1, color: '#FFFFFF' },
    bottomHalf: {
        flex: 0.52,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        marginTop: -24,
        paddingHorizontal: 20,
        paddingTop: 24,
    },
    carCard: {
        borderRadius: 16,
        paddingVertical: 16,
        alignItems: 'center',
    },
    tag: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 17 },
    track: { width: TRACK_W, height: 4, borderRadius: 2, marginTop: 18, overflow: 'hidden' },
    fill: { width: TRACK_W, height: 4, borderRadius: 2 },
});
