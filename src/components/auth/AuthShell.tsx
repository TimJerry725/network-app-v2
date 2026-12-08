import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { ChevronLeft } from '../sf/icons';
import { ThemedText } from '../ThemedText';
import { AppLogo } from '../AppLogo';
import { Glass, GlassButton } from '../glass/Glass';
import { useAppTheme } from '../../hooks/useAppTheme';

/**
 * Liquid Glass frame for the 4-step sign-up flow: Sign in → Verify → My profile → Add vehicle.
 * Features an ambient gradient + glowing orbs so GlassView / BlurView refracts real depth.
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
    const pct = Math.max(0, Math.min(100, (step / total) * 100));

    return (
        <View style={[styles.root, { backgroundColor: colors.background }]}>
            {/* Smooth ambient gradient wash behind the glass */}
            <LinearGradient
                colors={
                    isDark
                        ? ['rgba(10,132,255,0.28)', 'rgba(10,132,255,0.12)', 'rgba(10,132,255,0.03)', colors.background]
                        : ['rgba(0,122,255,0.28)', 'rgba(52,199,89,0.10)', 'rgba(0,122,255,0.03)', colors.background]
                }
                locations={[0, 0.16, 0.34, 0.54]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
            />

            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
                {/* Thin glass progress line on steps 2+ */}
                {step > 1 ? (
                    <View
                        style={[
                            styles.progressTrack,
                            {
                                marginTop: insets.top,
                                backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.06)',
                            },
                        ]}
                    >
                        <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: colors.primary }]} />
                    </View>
                ) : (
                    <View style={{ height: insets.top }} />
                )}

                <View style={styles.navBar}>
                    {onBack ? (
                        <GlassButton label="Back" size={42} onPress={onBack}>
                            <ChevronLeft size={20} color={colors.text} strokeWidth={2.4} />
                        </GlassButton>
                    ) : (
                        <View style={styles.navSpacer} />
                    )}
                    {largeLogo ? (
                        <View style={styles.navSpacer} />
                    ) : (
                        <AppLogo width={96} height={21} solidColor={isDark ? '#FFFFFF' : '#0B0B0F'} />
                    )}
                    <View style={styles.navSpacer} />
                </View>

                <ScrollView
                    ref={scrollRef}
                    contentContainerStyle={{ paddingTop: 10, paddingHorizontal: 20, paddingBottom: 32 }}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <View style={styles.headerBlock}>
                        {largeLogo ? (
                            <View style={styles.largeLogoWrap}>
                                <AppLogo width={126} height={27} solidColor={isDark ? '#FFFFFF' : '#0B0B0F'} />
                            </View>
                        ) : null}
                        {eyebrow ? (
                            <ThemedText style={[styles.eyebrow, { color: colors.primary }]}>{eyebrow}</ThemedText>
                        ) : null}
                        <ThemedText style={[styles.title, { color: colors.text }]}>{title}</ThemedText>
                        {subtitle ? (
                            <ThemedText style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</ThemedText>
                        ) : null}
                    </View>

                    <View style={{ marginTop: 24, gap: 12 }}>{children}</View>
                </ScrollView>

                {footer ? (
                    <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                        {footer}
                    </View>
                ) : null}
            </KeyboardAvoidingView>
        </View>
    );
}

/** Liquid Glass tinted primary CTA button. */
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
    const { colors } = useAppTheme();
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
            style={({ pressed }) => [{ opacity: disabled ? 0.42 : pressed ? 0.85 : 1 }]}
        >
            <Glass radius={16} interactive tint={colors.primary} style={styles.ctaBtn}>
                {icon}
                <ThemedText style={styles.ctaText}>{title}</ThemedText>
            </Glass>
        </Pressable>
    );
}

export const authStyles = StyleSheet.create({
    label: { fontSize: 13.5, fontWeight: '600', marginBottom: 6, marginTop: 10 },
    input: {
        height: 52,
        paddingHorizontal: 14,
        fontWeight: '600',
        fontSize: 16,
    },
});

const styles = StyleSheet.create({
    root: { flex: 1 },
    progressTrack: { height: 2.5, width: '100%' },
    progressFill: { height: 2.5 },
    navBar: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
    navSpacer: { width: 42 },
    headerBlock: { alignItems: 'center', paddingHorizontal: 8, marginTop: 12 },
    largeLogoWrap: { alignSelf: 'center', marginBottom: 22, alignItems: 'center' },
    eyebrow: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1.0, marginBottom: 4, textAlign: 'center' },
    title: { fontSize: 28, fontWeight: '800', lineHeight: 34, letterSpacing: -0.7, textAlign: 'center' },
    subtitle: { fontSize: 14.5, fontWeight: '500', lineHeight: 20, marginTop: 6, textAlign: 'center' },
    footer: { paddingHorizontal: 20, paddingTop: 10 },
    ctaBtn: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    ctaText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
});
