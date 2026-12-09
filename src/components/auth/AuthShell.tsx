import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, InputAccessoryView, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { AlertCircle, ChevronLeft, X } from '../sf/icons';
import { ThemedText } from '../ThemedText';
import { AppLogo } from '../AppLogo';
import { Glass, GlassButton } from '../glass/Glass';
import { useAppTheme } from '../../hooks/useAppTheme';
import { FONT_FAMILIES } from '../../constants/Tokens';

/** Respect OS reduced-motion setting across onboarding animations. */
export function useReduceMotion(): boolean {
    const [reduced, setReduced] = useState(false);
    useEffect(() => {
        let mounted = true;
        AccessibilityInfo.isReduceMotionEnabled()
            .then((v) => {
                if (mounted) setReduced(v);
            })
            .catch(() => {});
        const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduced);
        return () => {
            mounted = false;
            sub?.remove?.();
        };
    }, []);
    return reduced;
}

/**
 * Shared Liquid Glass backdrop with soft radial Hydra orbs + full-bleed Layer Blur
 * so background color blooms feel airy and diffused without hard circle edges.
 */
export function HydraGlassBackdrop() {
    const { isDark } = useAppTheme();

    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <LinearGradient
                colors={isDark ? ['#060916', '#0B132B', '#060916'] : ['#E5ECFC', '#F2F5FC', '#E6F5E0']}
                start={{ x: 0.05, y: 0 }}
                end={{ x: 0.95, y: 1 }}
                style={StyleSheet.absoluteFill}
            />
            <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 400 840">
                <Defs>
                    <RadialGradient id="hydraOrbTop" cx="50%" cy="50%" rx="50%" ry="50%">
                        <Stop offset="0%" stopColor={isDark ? '#3B54D6' : '#273A92'} stopOpacity={isDark ? '0.56' : '0.34'} />
                        <Stop offset="30%" stopColor={isDark ? '#3249B0' : '#273A92'} stopOpacity={isDark ? '0.34' : '0.20'} />
                        <Stop offset="60%" stopColor={isDark ? '#3249B0' : '#4157BD'} stopOpacity={isDark ? '0.13' : '0.08'} />
                        <Stop offset="85%" stopColor={isDark ? '#3249B0' : '#4157BD'} stopOpacity="0.02" />
                        <Stop offset="100%" stopColor={isDark ? '#3249B0' : '#4157BD'} stopOpacity="0" />
                    </RadialGradient>
                    <RadialGradient id="hydraOrbMid" cx="50%" cy="50%" rx="50%" ry="50%">
                        <Stop offset="0%" stopColor="#6FBE44" stopOpacity={isDark ? '0.30' : '0.26'} />
                        <Stop offset="30%" stopColor="#6FBE44" stopOpacity={isDark ? '0.17' : '0.15'} />
                        <Stop offset="60%" stopColor="#6FBE44" stopOpacity={isDark ? '0.06' : '0.06'} />
                        <Stop offset="85%" stopColor="#6FBE44" stopOpacity="0.015" />
                        <Stop offset="100%" stopColor="#6FBE44" stopOpacity="0" />
                    </RadialGradient>
                    <RadialGradient id="hydraOrbCore" cx="50%" cy="50%" rx="50%" ry="50%">
                        <Stop offset="0%" stopColor={isDark ? '#6B84FF' : '#3D52B5'} stopOpacity={isDark ? '0.24' : '0.18'} />
                        <Stop offset="45%" stopColor={isDark ? '#6B84FF' : '#3D52B5'} stopOpacity={isDark ? '0.09' : '0.07'} />
                        <Stop offset="100%" stopColor={isDark ? '#6B84FF' : '#3D52B5'} stopOpacity="0" />
                    </RadialGradient>
                    <RadialGradient id="hydraOrbBottom" cx="50%" cy="50%" rx="50%" ry="50%">
                        <Stop offset="0%" stopColor={isDark ? '#3249B0' : '#273A92'} stopOpacity={isDark ? '0.42' : '0.28'} />
                        <Stop offset="35%" stopColor={isDark ? '#3249B0' : '#273A92'} stopOpacity={isDark ? '0.22' : '0.14'} />
                        <Stop offset="68%" stopColor={isDark ? '#3249B0' : '#273A92'} stopOpacity="0.05" />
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

/** High-contrast input well surface tokens inside translucent Liquid Glass cards. */
export function useGlassFieldColors() {
    const { isDark } = useAppTheme();
    return {
        wellBg: isDark ? 'rgba(9, 13, 28, 0.72)' : 'rgba(255, 255, 255, 0.74)',
        wellMutedBg: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(239, 243, 252, 0.78)',
        wellBorder: isDark ? 'rgba(146, 166, 255, 0.42)' : 'rgba(39, 58, 146, 0.28)',
        divider: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(19, 27, 65, 0.14)',
    };
}

/** Accessible inline validation error with alert icon (never conveys error by color alone). */
export function AuthError({ message }: { message?: string }) {
    const { colors } = useAppTheme();
    if (!message) return null;
    return (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.errRow}>
            <AlertCircle size={15} color={colors.error} strokeWidth={2.2} />
            <ThemedText style={[styles.errText, { color: colors.error }]}>{message}</ThemedText>
        </View>
    );
}

/** Accessible clear button for auth inputs (>=44pt touch height). */
export function AuthClearButton({ onPress, label }: { onPress: () => void; label: string }) {
    const { colors, isDark } = useAppTheme();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            hitSlop={10}
            onPress={() => {
                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                onPress();
            }}
            style={({ pressed }) => [styles.clearBtn, pressed && { opacity: 0.6 }]}
        >
            <View style={[styles.clearChip, { backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(39,58,146,0.14)' }]}>
                <X size={13} color={colors.text} strokeWidth={2.5} />
            </View>
        </Pressable>
    );
}

/** iOS number-pad Done/OK toolbar so numeric keypads can always be dismissed cleanly. */
export function AuthKeyboardAccessory({ nativeID, label = 'Done' }: { nativeID: string; label?: string }) {
    const { colors, isDark } = useAppTheme();
    if (Platform.OS !== 'ios') return null;
    return (
        <InputAccessoryView nativeID={nativeID}>
            <View style={[styles.accessoryBar, { backgroundColor: isDark ? '#15192B' : '#EEF2FA', borderTopColor: colors.border }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        Keyboard.dismiss();
                    }}
                    style={({ pressed }) => [styles.accessoryOk, { backgroundColor: '#273A92', opacity: pressed ? 0.8 : 1 }]}
                >
                    <ThemedText style={styles.accessoryOkText}>OK</ThemedText>
                </Pressable>
            </View>
        </InputAccessoryView>
    );
}

/**
 * Liquid Glass frame for the 4-step sign-up flow: Sign in → Verify → Profile → Add vehicle.
 * Features diffused radial Hydra orbs + BlurView layer blur behind crisp frosted cards.
 */
export function AuthShell({
    step,
    total = 4,
    title,
    largeLogo = false,
    onBack,
    scrollRef,
    children,
    footer,
}: {
    step: number;
    total?: number;
    title: string;
    largeLogo?: boolean;
    onBack?: () => void;
    scrollRef?: React.RefObject<any>;
    children: React.ReactNode;
    footer?: React.ReactNode;
}) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const showNavBar = Boolean(onBack) || !largeLogo;
    const hasFooter = Boolean(footer);
    const [keyboardOpen, setKeyboardOpen] = useState(false);
    const [footerHeight, setFooterHeight] = useState(0);

    useEffect(() => {
        if (!hasFooter) return;
        const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
        const s1 = Keyboard.addListener(showEvt, () => setKeyboardOpen(true));
        const s2 = Keyboard.addListener(hideEvt, () => setKeyboardOpen(false));
        return () => {
            s1.remove();
            s2.remove();
        };
    }, [hasFooter]);

    return (
        <View style={[styles.root, { backgroundColor: colors.background }]}>
            <HydraGlassBackdrop />

            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
                <ScrollView
                    ref={scrollRef}
                    contentContainerStyle={{
                        flexGrow: 1,
                        paddingTop: insets.top + (showNavBar ? 8 : 28),
                        paddingHorizontal: 20,
                        paddingBottom: hasFooter && !keyboardOpen ? Math.max(footerHeight + 20, 108) : 32,
                    }}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    {showNavBar ? (
                        <View style={styles.navBar}>
                            {onBack ? (
                                <GlassButton label="Back" size={44} onPress={onBack}>
                                    <ChevronLeft size={20} color={colors.text} strokeWidth={2.4} />
                                </GlassButton>
                            ) : (
                                <View style={styles.navSpacer} />
                            )}
                            {largeLogo ? <View style={styles.navSpacer} /> : <AppLogo width={116} height={28} />}
                            <View style={styles.navSpacer} />
                        </View>
                    ) : null}

                    {step > 1 ? (
                        <View
                            style={styles.dots}
                            accessibilityRole="progressbar"
                            accessibilityLabel={`Step ${step} of ${total}`}
                            accessibilityValue={{ min: 1, max: total, now: step }}
                        >
                            {Array.from({ length: total }).map((_, i) => {
                                const done = i < step - 1;
                                const active = i === step - 1;
                                return (
                                    <View
                                        key={i}
                                        style={[
                                            styles.dot,
                                            {
                                                backgroundColor: active
                                                    ? colors.primary
                                                    : done
                                                      ? '#6FBE44'
                                                      : isDark
                                                        ? 'rgba(255,255,255,0.22)'
                                                        : 'rgba(39,58,146,0.20)',
                                                flex: active ? 2.2 : 1,
                                            },
                                        ]}
                                    />
                                );
                            })}
                        </View>
                    ) : null}

                    <View style={styles.headerBlock}>
                        {largeLogo ? (
                            <View style={styles.largeLogoWrap}>
                                <AppLogo width={196} height={47} />
                            </View>
                        ) : null}
                        <ThemedText style={[styles.title, { color: colors.text }]}>{title}</ThemedText>
                    </View>

                    <View style={{ marginTop: 22, gap: 14 }}>{children}</View>
                </ScrollView>
            </KeyboardAvoidingView>

            {footer && !keyboardOpen ? (
                <View
                    onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}
                    style={[
                        styles.footer,
                        {
                            paddingBottom: Math.max(insets.bottom, 16),
                            borderTopColor: colors.border,
                            backgroundColor: isDark ? 'rgba(9,13,26,0.94)' : 'rgba(246,248,254,0.96)',
                        },
                    ]}
                >
                    {footer}
                </View>
            ) : null}
        </View>
    );
}

/** High-contrast Hydra Cobalt CTA button (#273A92 light / #334BC4 dark, legible when disabled too). */
export function IosAuthButton({
    title,
    onPress,
    disabled,
    icon,
}: {
    title: string;
    onPress: () => void;
    disabled?: boolean;
    icon?: React.ReactNode;
}) {
    const { isDark } = useAppTheme();
    const bg = disabled
        ? isDark
            ? '#27315A'
            : '#5B689B'
        : isDark
          ? '#334BC4'
          : '#273A92';

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            accessibilityState={{ disabled: !!disabled }}
            disabled={disabled}
            onPress={() => {
                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                onPress();
            }}
            style={({ pressed }) => [
                styles.ctaBtn,
                {
                    backgroundColor: bg,
                    opacity: pressed && !disabled ? 0.88 : 1,
                },
            ]}
        >
            {icon}
            <ThemedText style={styles.ctaText}>{title}</ThemedText>
        </Pressable>
    );
}

export const authStyles = StyleSheet.create({
    label: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 13.5, marginBottom: 6, marginTop: 10 },
    input: {
        height: 52,
        paddingHorizontal: 14,
        fontFamily: FONT_FAMILIES.semiBold,
        fontSize: 16,
    },
    glassCard: {
        padding: 18,
        gap: 14,
    },
});

const styles = StyleSheet.create({
    root: { flex: 1 },
    navBar: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    navSpacer: { width: 44 },
    dots: { flexDirection: 'row', gap: 6, marginTop: 12 },
    dot: { height: 4, borderRadius: 2 },
    headerBlock: { marginTop: 18, alignItems: 'flex-start' },
    largeLogoWrap: { marginBottom: 14 },
    title: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 30, lineHeight: 36, letterSpacing: -0.7, textAlign: 'left' },
    ctaBtn: {
        height: 54,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.22)',
        shadowColor: '#131B42',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.18,
        shadowRadius: 12,
        elevation: 4,
    },
    ctaText: { fontFamily: FONT_FAMILIES.bold, fontSize: 16, color: '#FFFFFF', letterSpacing: 0.2 },
    errRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
    errText: { fontFamily: FONT_FAMILIES.medium, fontSize: 13, flex: 1 },
    clearBtn: { width: 34, height: 44, alignItems: 'center', justifyContent: 'center' },
    clearChip: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    footer: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingHorizontal: 20,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    accessoryBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
    accessoryOk: { paddingHorizontal: 18, paddingVertical: 7, borderRadius: 10 },
    accessoryOkText: { fontFamily: FONT_FAMILIES.bold, fontSize: 14, color: '#FFFFFF' },
});
