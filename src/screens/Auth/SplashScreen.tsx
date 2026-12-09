import React, { useEffect, useRef } from 'react';
import { Animated, Image, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ThemedText } from '../../components/ThemedText';
import { AppLogo } from '../../components/AppLogo';
import { Glass } from '../../components/glass/Glass';
import { HydraGlassBackdrop, useReduceMotion } from '../../components/auth/AuthShell';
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

    return (
        <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }]}>
            <HydraGlassBackdrop />

            <View style={styles.topRow}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Skip intro"
                    onPress={skip}
                    hitSlop={8}
                    style={({ pressed }) => [{ opacity: pressed ? 0.65 : 1 }]}
                >
                    <Glass radius={16} interactive style={styles.skipPill}>
                        <ThemedText style={[styles.skipText, { color: colors.primary }]}>Skip</ThemedText>
                    </Glass>
                </Pressable>
            </View>

            <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 20 }}>
                <Animated.View style={{ opacity: fade }}>
                    <Glass radius={26} style={styles.showcaseCard}>
                        <View style={[styles.evBadge, { backgroundColor: isDark ? 'rgba(111,190,68,0.18)' : 'rgba(111,190,68,0.14)' }]}>
                            <View style={styles.evDot} />
                            <ThemedText style={[styles.evText, { color: colors.success }]}>EV FAST CHARGING</ThemedText>
                        </View>
                        <Image
                            source={CAR_IMAGE}
                            style={{ width: width - 72, height: (width - 72) * 0.48 }}
                            resizeMode="contain"
                            accessibilityLabel="Hydra electric vehicle"
                        />
                    </Glass>
                </Animated.View>
            </View>

            <Animated.View style={{ opacity: fade, alignItems: 'center', paddingHorizontal: 24 }}>
                <AppLogo width={196} height={47} />
                <ThemedText style={[styles.tag, { color: colors.textMuted }]}>Find. Charge. Pay. Done.</ThemedText>
                <View style={[styles.track, { backgroundColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(39,58,146,0.14)' }]}>
                    <Animated.View style={[styles.fill, { backgroundColor: '#6FBE44', transform: [{ translateX }] }]} />
                </View>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    topRow: { alignItems: 'flex-end', paddingHorizontal: 20 },
    skipPill: { paddingHorizontal: 16, height: 40, justifyContent: 'center', alignItems: 'center' },
    skipText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 15 },
    showcaseCard: { paddingVertical: 18, paddingHorizontal: 16, alignItems: 'center', gap: 8 },
    evBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 16 },
    evDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#6FBE44' },
    evText: { fontFamily: FONT_FAMILIES.bold, fontSize: 11.5, letterSpacing: 1 },
    tag: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 17, marginTop: 14 },
    track: { width: TRACK_W, height: 4, borderRadius: 2, marginTop: 20, overflow: 'hidden' },
    fill: { width: TRACK_W, height: 4, borderRadius: 2 },
});
