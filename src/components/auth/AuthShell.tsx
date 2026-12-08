import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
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
    scrollRef,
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
    scrollRef?: React.RefObject<any>;
    children: React.ReactNode;
    footer?: React.ReactNode;
}) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const blue = useBento('blue');
    const mint = useBento('mint');

    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.root, { backgroundColor: colors.background }]}>
            <LinearGradient
                colors={
                    isDark
                        ? ['rgba(255,255,255,0.04)', 'rgba(255,255,255,0.01)', colors.background]
                        : ['rgba(15,23,42,0.035)', 'rgba(15,23,42,0.01)', colors.background]
                }
                locations={[0, 0.25, 0.55]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
            />
            <ScrollView
                ref={scrollRef}
                contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 32 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.top}>
                    {onBack ? (
                        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={8} style={[styles.back, { backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.75)' }]}>
                            <ChevronLeft size={20} color={colors.text} strokeWidth={2.5} />
                        </Pressable>
                    ) : (
                        <View style={styles.back} />
                    )}
                    {largeLogo ? <View style={styles.back} /> : <AppLogo width={98} height={21} solidColor={isDark ? '#FFFFFF' : '#0B0B0F'} />}
                    <View style={styles.back} />
                </View>

                {step > 1 ? (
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
                                            backgroundColor: active ? colors.text : done ? colors.textMuted : isDark ? '#2C2C2E' : '#E5E7EB',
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
                            <AppLogo width={126} height={27} solidColor={isDark ? '#FFFFFF' : '#0B0B0F'} />
                        </View>
                    ) : null}
                    {eyebrow ? <Eyebrow tone="white">{eyebrow}</Eyebrow> : null}
                    <ThemedText style={[styles.title, { color: colors.text }]}>{title}</ThemedText>
                    {subtitle ? <ThemedText style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</ThemedText> : null}
                </View>

                <View style={{ marginTop: 24, gap: 12 }}>{children}</View>
            </ScrollView>

            {footer ? (
                <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16), backgroundColor: colors.background }]}>
                    {footer}
                </View>
            ) : null}
        </KeyboardAvoidingView>
    );
}

/** Minimalist primary CTA button. */
export function BentoAuthButton({
    title,
    onPress,
    disabled,
    icon,
    tone = 'ink',
}: {
    title: string;
    onPress: () => void;
    disabled?: boolean;
    icon?: React.ReactNode;
    tone?: 'primary' | 'blue' | 'ink';
}) {
    const { colors, isDark } = useAppTheme();
    const bg = tone === 'primary' || tone === 'blue' ? (isDark ? '#FFFFFF' : '#0B0B0F') : (isDark ? '#FFFFFF' : '#0B0B0F');
    const fg = isDark ? '#0B0B0F' : '#FFFFFF';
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
                    opacity: disabled ? 0.35 : pressed ? 0.86 : 1,
                },
            ]}
        >
            {icon ? (React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<any>, { color: fg }) : icon) : null}
            <ThemedText style={[styles.ctaText, { color: fg }]}>{title}</ThemedText>
        </Pressable>
    );
}

export const authStyles = StyleSheet.create({
    label: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 13.5, marginBottom: 6, marginTop: 10 },
    input: {
        height: 52,
        borderRadius: 14,
        borderWidth: 1.2,
        paddingHorizontal: 14,
        fontFamily: FONT_FAMILIES.semiBold,
        fontSize: 16,
    },
});

const styles = StyleSheet.create({
    root: { flex: 1 },
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    back: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
    dots: { flexDirection: 'row', gap: 6, marginTop: 12 },
    dot: { height: 4, borderRadius: 2 },
    headerBlock: { marginTop: 20, alignItems: 'center', paddingHorizontal: 8 },
    largeLogoWrap: { marginBottom: 22, alignItems: 'center' },
    title: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 28, lineHeight: 34, letterSpacing: -0.7, textAlign: 'center' },
    subtitle: { fontFamily: FONT_FAMILIES.medium, fontSize: 14.5, lineHeight: 20, marginTop: 6, textAlign: 'center' },
    footer: { paddingHorizontal: 20, paddingTop: 10 },
    ctaBtn: { height: 52, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    ctaText: { fontFamily: FONT_FAMILIES.bold, fontSize: 16 },
});
