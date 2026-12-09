import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, InputAccessoryView, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { AlertCircle, ChevronLeft, X } from '../sf/icons';
import { ThemedText } from '../ThemedText';
import { AppLogo } from '../AppLogo';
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

/** Consistent surface and border tokens for auth inputs in light & dark mode. */
export function useAuthFieldColors() {
    const { colors, isDark } = useAppTheme();
    return {
        fieldBg: isDark ? colors.surface : '#F3F5F9',
        fieldBorder: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(39,58,146,0.14)',
    };
}

/** Accessible inline validation error with alert icon (never conveys error by color alone). */
export function AuthError({ message, centered = false }: { message?: string; centered?: boolean }) {
    const { colors } = useAppTheme();
    if (!message) return null;
    return (
        <View
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[styles.errRow, centered && { justifyContent: 'center' }]}
        >
            <AlertCircle size={15} color={colors.error} strokeWidth={2.2} />
            <ThemedText style={[styles.errText, { color: colors.error }, centered && { textAlign: 'center' }]}>
                {message}
            </ThemedText>
        </View>
    );
}

/** Accessible clear button for auth text fields (>=44pt hit target). */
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
            <View style={[styles.clearChip, { backgroundColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(11,11,15,0.08)' }]}>
                <X size={13} color={colors.textMuted} strokeWidth={2.5} />
            </View>
        </Pressable>
    );
}

/** iOS number-pad Done/OK toolbar so users can always dismiss numeric keypads. */
export function AuthKeyboardAccessory({ nativeID, label = 'Done' }: { nativeID: string; label?: string }) {
    const { colors, isDark } = useAppTheme();
    if (Platform.OS !== 'ios') return null;
    return (
        <InputAccessoryView nativeID={nativeID}>
            <View style={[styles.accessoryBar, { backgroundColor: isDark ? '#1C1C1E' : '#F2F2F7', borderTopColor: colors.border }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        Keyboard.dismiss();
                    }}
                    style={({ pressed }) => [styles.accessoryOk, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }]}
                >
                    <ThemedText style={styles.accessoryOkText}>OK</ThemedText>
                </Pressable>
            </View>
        </InputAccessoryView>
    );
}

/**
 * Shared Bento frame for the sign-up flow: solid #273A92 header flowing into a clean white Bento sheet.
 */
export function AuthShell({
    step,
    total = 4,
    title,
    largeLogo = false,
    sheetTone = 'white',
    onBack,
    scrollRef,
    children,
    footer,
}: {
    step: number;
    total?: number;
    title: string;
    largeLogo?: boolean;
    sheetTone?: 'white' | 'canvas';
    onBack?: () => void;
    scrollRef?: React.RefObject<any>;
    children: React.ReactNode;
    footer?: React.ReactNode;
}) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const showTopBar = Boolean(onBack) || !largeLogo;
    const hasFooter = Boolean(footer);
    const [keyboardOpen, setKeyboardOpen] = useState(false);
    const [footerHeight, setFooterHeight] = useState(0);

    const heroBg = isDark ? '#1A2768' : '#273A92';
    const sheetBg = isDark ? colors.background : sheetTone === 'canvas' ? colors.background : '#FFFFFF';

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
        <View style={[styles.root, { backgroundColor: sheetBg }]}>
            {/* Top bounce fill behind notch so rubber-band scroll stays #273A92 cleanly */}
            <View pointerEvents="none" style={[styles.topBounceFill, { backgroundColor: heroBg }]} />

            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
                <ScrollView
                    ref={scrollRef}
                    contentContainerStyle={{
                        flexGrow: 1,
                    }}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    {/* Top Primary (#273A92) Bento Header */}
                    <View
                        style={[
                            styles.heroBlock,
                            {
                                backgroundColor: heroBg,
                                paddingTop: insets.top + (largeLogo ? 36 : 10),
                                paddingBottom: largeLogo ? 56 : 46,
                            },
                        ]}
                    >
                        {/* Architectural Bento geometric corner accents (flat, no gradient) */}
                        <View pointerEvents="none" style={styles.decoWrap}>
                            <View style={styles.decoBlockLg} />
                            <View style={styles.decoBlockSm} />
                            <View style={styles.decoAccentBar} />
                        </View>

                        {showTopBar ? (
                            <View style={styles.top}>
                                {onBack ? (
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="Back"
                                        onPress={() => {
                                            if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                                            onBack();
                                        }}
                                        hitSlop={8}
                                        style={({ pressed }) => [
                                            styles.back,
                                            {
                                                backgroundColor: 'rgba(255,255,255,0.16)',
                                                opacity: pressed ? 0.65 : 1,
                                            },
                                        ]}
                                    >
                                        <ChevronLeft size={20} color="#FFFFFF" strokeWidth={2.5} />
                                    </Pressable>
                                ) : (
                                    <View style={styles.back} />
                                )}
                                {largeLogo ? <View style={styles.back} /> : <AppLogo variant="light" width={120} height={29} />}
                                <View style={styles.back} />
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
                                                    backgroundColor: active ? '#FFFFFF' : done ? '#6FBE44' : 'rgba(255,255,255,0.24)',
                                                    flex: active ? 2.2 : 1,
                                                },
                                            ]}
                                        />
                                    );
                                })}
                            </View>
                        ) : null}

                        <View style={[styles.headerBlock, !showTopBar && { marginTop: 8 }]}>
                            {largeLogo ? (
                                <View style={styles.largeLogoWrap}>
                                    <AppLogo variant="light" width={204} height={49} />
                                </View>
                            ) : null}
                            <ThemedText style={styles.title}>{title}</ThemedText>
                        </View>
                    </View>

                    {/* Clean Full-Bleed White Bento Lower Sheet */}
                    <View
                        style={[
                            styles.bodySheet,
                            {
                                backgroundColor: sheetBg,
                                paddingBottom: hasFooter && !keyboardOpen ? Math.max(footerHeight + 20, 108) : 32,
                            },
                        ]}
                    >
                        <View style={styles.bodyInner}>{children}</View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>

            {footer && !keyboardOpen ? (
                <View
                    onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}
                    style={[
                        styles.footer,
                        {
                            paddingBottom: Math.max(insets.bottom, 16),
                            backgroundColor: sheetBg,
                            borderTopColor: colors.border,
                        },
                    ]}
                >
                    {footer}
                </View>
            ) : null}
        </View>
    );
}

/** Primary Bento CTA button in Hydra Primary Cobalt (#273A92) or Secondary EV Green (#6FBE44). */
export function BentoAuthButton({
    title,
    onPress,
    disabled,
    icon,
    tone = 'primary',
}: {
    title: string;
    onPress: () => void;
    disabled?: boolean;
    icon?: React.ReactNode;
    tone?: 'secondary' | 'primary';
}) {
    const bg = tone === 'primary' ? '#273A92' : '#6FBE44';
    const fg = tone === 'primary' ? '#FFFFFF' : '#0B0B0F';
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
                    opacity: disabled ? 0.42 : pressed ? 0.88 : 1,
                },
            ]}
        >
            {icon}
            <ThemedText style={[styles.ctaText, { color: fg }]}>{title}</ThemedText>
        </Pressable>
    );
}

export const authStyles = StyleSheet.create({
    label: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 13.5, marginBottom: 6, marginTop: 10 },
    input: {
        height: 52,
        borderRadius: 16,
        borderWidth: 1.2,
        paddingHorizontal: 14,
        fontFamily: FONT_FAMILIES.semiBold,
        fontSize: 16,
    },
});

const styles = StyleSheet.create({
    root: { flex: 1 },
    topBounceFill: { position: 'absolute', top: 0, left: 0, right: 0, height: 240 },
    heroBlock: { paddingHorizontal: 20, overflow: 'hidden' },
    decoWrap: { position: 'absolute', top: -24, right: -24, width: 170, height: 170 },
    decoBlockLg: { position: 'absolute', top: 0, right: 0, width: 132, height: 132, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.06)' },
    decoBlockSm: { position: 'absolute', top: 108, right: 92, width: 52, height: 52, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)' },
    decoAccentBar: { position: 'absolute', top: 82, right: 44, width: 28, height: 6, borderRadius: 3, backgroundColor: '#6FBE44' },
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    back: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    dots: { flexDirection: 'row', gap: 6, marginTop: 14 },
    dot: { height: 4, borderRadius: 2 },
    headerBlock: { marginTop: 22, alignItems: 'flex-start' },
    largeLogoWrap: { marginBottom: 20, alignItems: 'flex-start' },
    title: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 30, lineHeight: 36, letterSpacing: -0.7, textAlign: 'left', color: '#FFFFFF' },
    bodySheet: {
        flex: 1,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        marginTop: -24,
        paddingHorizontal: 20,
        paddingTop: 28,
    },
    bodyInner: { gap: 16 },
    footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
    ctaBtn: { height: 54, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    ctaText: { fontFamily: FONT_FAMILIES.bold, fontSize: 16 },
    errRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
    errText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 13, lineHeight: 18, flexShrink: 1 },
    clearBtn: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
    clearChip: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    accessoryBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
    accessoryOk: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 16, minHeight: 36, justifyContent: 'center' },
    accessoryOkText: { fontFamily: FONT_FAMILIES.bold, fontSize: 14, color: '#FFFFFF' },
});
