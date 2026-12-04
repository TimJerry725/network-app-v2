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
    const pct = Math.max(0, Math.min(100, (step / total) * 100));

    return (
        <View style={styles.root}>
            {/* Ambient gradient behind the glass */}
            <LinearGradient
                colors={isDark ? ['#070B16', '#0D1426', '#090D16'] : ['#EAF3FF', '#F2F6FF', '#E8F7F2']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
            />

            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
                {/* Thin glass progress line */}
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

                <View style={styles.navBar}>
                    {onBack ? (
                        <GlassButton label="Back" size={44} onPress={onBack}>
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
                    <Glass radius={18} style={styles.stepPill}>
                        <ThemedText style={[styles.stepPillText, { color: colors.text }]}>
                            {step}/{total}
                        </ThemedText>
                    </Glass>
                </View>

                <ScrollView
                    contentContainerStyle={{ paddingTop: 14, paddingHorizontal: 18, paddingBottom: 28 }}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <View style={styles.headerBlock}>
                        {largeLogo ? (
                            <View style={styles.largeLogoWrap}>
                                <AppLogo width={168} height={37} solidColor={isDark ? '#FFFFFF' : '#0B0B0F'} />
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

                    <View style={{ marginTop: 22, gap: 14 }}>{children}</View>
                </ScrollView>

                <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                    {footer}
                </View>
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
            style={({ pressed }) => [{ opacity: disabled ? 0.4 : pressed ? 0.85 : 1 }]}
        >
            <Glass radius={26} interactive tint={colors.primary} style={styles.ctaBtn}>
                {icon}
                <ThemedText style={styles.ctaText}>{title}</ThemedText>
            </Glass>
        </Pressable>
    );
}

export const authStyles = StyleSheet.create({
    label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 12 },
    input: {
        height: 50,
        paddingHorizontal: 14,
        fontWeight: '600',
        fontSize: 17,
    },
});

const styles = StyleSheet.create({
    root: { flex: 1 },
    progressTrack: { height: 2.5, width: '100%' },
    progressFill: { height: 2.5 },
    navBar: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
    navSpacer: { width: 44 },
    stepPill: { height: 34, minWidth: 48, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
    stepPillText: { fontSize: 12.5, fontWeight: '800' },
    headerBlock: { alignItems: 'flex-start', paddingHorizontal: 2, marginTop: 4 },
    largeLogoWrap: { alignSelf: 'center', marginBottom: 18, alignItems: 'center' },
    eyebrow: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1.0, marginBottom: 4, textAlign: 'left' },
    title: { fontSize: 32, fontWeight: '800', lineHeight: 38, letterSpacing: -0.8, textAlign: 'left' },
    subtitle: { fontSize: 15, fontWeight: '500', lineHeight: 21, marginTop: 6, textAlign: 'left' },
    footer: { paddingHorizontal: 18, paddingTop: 10 },
    ctaBtn: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    ctaText: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
});
