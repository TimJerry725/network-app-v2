import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ChevronLeft } from '../sf/icons';
import { ThemedText } from '../ThemedText';
import { AppLogo } from '../AppLogo';
import { Eyebrow, useBento } from '../bento/Bento';
import { useAppTheme } from '../../hooks/useAppTheme';
import { FONT_FAMILIES } from '../../constants/Tokens';

/**
 * Shared Neo-Bento frame for the sign-up flow: Sign in → Verify → My profile → Add vehicle.
 */
export function AuthShell({
    step,
    total = 4,
    eyebrow,
    title,
    subtitle,
    largeLogo = false,
    onBack,
    children,
    footer,
}: {
    step: number;
    total?: number;
    eyebrow?: string;
    title: string;
    subtitle?: string;
    largeLogo?: boolean;
    onBack?: () => void;
    children: React.ReactNode;
    footer: React.ReactNode;
}) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const blue = useBento('blue');
    const mint = useBento('mint');

    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.root, { backgroundColor: colors.background }]}>
            <ScrollView
                contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 12, paddingBottom: 24 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.top}>
                    {onBack ? (
                        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={8} style={[styles.back, { backgroundColor: colors.surface }]}>
                            <ChevronLeft size={20} color={colors.text} strokeWidth={2.5} />
                        </Pressable>
                    ) : (
                        <View style={styles.back} />
                    )}
                    {largeLogo ? <View style={styles.back} /> : <AppLogo width={98} height={21} solidColor={isDark ? '#FFFFFF' : '#0B0B0F'} />}
                    <View style={styles.back} />
                </View>

                <View style={styles.dots} accessibilityLabel={`Step ${step} of ${total}`}>
                    {Array.from({ length: total }).map((_, i) => {
                        const done = i < step - 1;
                        const active = i === step - 1;
                        return (
                            <View
                                key={i}
                                style={[
                                    styles.dot,
                                    {
                                        backgroundColor: active ? blue.bg : done ? mint.bg : isDark ? '#2C2C2E' : '#DFE2E7',
                                        flex: active ? 2.2 : 1,
                                    },
                                ]}
                            />
                        );
                    })}
                </View>

                <View style={styles.headerBlock}>
                    {largeLogo ? (
                        <View style={styles.largeLogoWrap}>
                            <AppLogo width={148} height={32} solidColor={isDark ? '#FFFFFF' : '#0B0B0F'} />
                        </View>
                    ) : null}
                    {eyebrow ? <Eyebrow tone="white">{eyebrow}</Eyebrow> : null}
                    <ThemedText style={[styles.title, { color: colors.text }]}>{title}</ThemedText>
                    {subtitle ? <ThemedText style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</ThemedText> : null}
                </View>

                <View style={{ marginTop: 16, gap: 8 }}>{children}</View>
            </ScrollView>

            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16), backgroundColor: colors.background }]}>
                {footer}
            </View>
        </KeyboardAvoidingView>
    );
}

/** Primary Neo-Bento CTA button matching HomeScreen's Scan QR button. */
export function BentoAuthButton({
    title,
    onPress,
    disabled,
    icon,
    tone = 'blue',
}: {
    title: string;
    onPress: () => void;
    disabled?: boolean;
    icon?: React.ReactNode;
    tone?: 'blue' | 'ink';
}) {
    const b = useBento(tone);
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
                    backgroundColor: b.bg,
                    opacity: disabled ? 0.42 : pressed ? 0.88 : 1,
                },
            ]}
        >
            {icon}
            <ThemedText style={[styles.ctaText, { color: b.fg }]}>{title}</ThemedText>
        </Pressable>
    );
}

export const authStyles = StyleSheet.create({
    label: { fontSize: 13, fontWeight: '700', marginBottom: 6, marginTop: 12 },
    input: {
        height: 54,
        borderRadius: 16,
        borderWidth: 1.5,
        paddingHorizontal: 16,
        fontWeight: '600',
        fontSize: 17,
    },
});

const styles = StyleSheet.create({
    root: { flex: 1 },
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    back: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    dots: { flexDirection: 'row', gap: 6, marginTop: 12 },
    dot: { height: 4, borderRadius: 2 },
    headerBlock: { marginTop: 18, paddingHorizontal: 4 },
    largeLogoWrap: { marginBottom: 14, alignItems: 'flex-start' },
    title: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 32, lineHeight: 38, letterSpacing: -0.9, marginTop: 4 },
    subtitle: { fontFamily: FONT_FAMILIES.medium, fontSize: 15, lineHeight: 21, marginTop: 6 },
    footer: { paddingHorizontal: 12, paddingTop: 10 },
    ctaBtn: { height: 54, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
    ctaText: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 16 },
});
