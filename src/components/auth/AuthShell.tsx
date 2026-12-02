import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ChevronLeft } from '../sf/icons';
import { ThemedText } from '../ThemedText';
import { AppLogo } from '../AppLogo';
import { useAppTheme } from '../../hooks/useAppTheme';

/**
 * Native iOS-style frame for the sign-up flow: Sign in → Verify → My profile → Add vehicle.
 * Features an iOS `< Back` nav bar, thin top progress line, centered hero header, and capsule CTA.
 */
export function AuthShell({
    step,
    total = 4,
    eyebrow: _eyebrow,
    title,
    subtitle,
    onBack,
    children,
    footer,
}: {
    step: number;
    total?: number;
    eyebrow?: string;
    title: string;
    subtitle?: string;
    onBack?: () => void;
    children: React.ReactNode;
    footer: React.ReactNode;
}) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const pct = Math.max(0, Math.min(100, (step / total) * 100));

    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.root, { backgroundColor: colors.background }]}>
            {/* Thin iOS top progress hairline */}
            <View style={[styles.progressTrack, { marginTop: insets.top, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(60,60,67,0.1)' }]}>
                <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: colors.primary }]} />
            </View>

            <View style={styles.navBar}>
                {onBack ? (
                    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={10} style={styles.iosBack}>
                        <ChevronLeft size={22} color={colors.primary} strokeWidth={2.4} />
                        <ThemedText style={[styles.iosBackText, { color: colors.primary }]}>Back</ThemedText>
                    </Pressable>
                ) : (
                    <View style={styles.navSpacer} />
                )}
                <AppLogo width={88} height={19} solidColor={isDark ? '#FFFFFF' : '#000000'} />
                <View style={styles.navSpacer} />
            </View>

            <ScrollView
                contentContainerStyle={{ paddingTop: 12, paddingHorizontal: 20, paddingBottom: 28 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.headerBlock}>
                    <ThemedText style={[styles.title, { color: colors.text }]}>{title}</ThemedText>
                    {subtitle ? <ThemedText style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</ThemedText> : null}
                </View>

                <View style={{ marginTop: 28, gap: 16 }}>{children}</View>
            </ScrollView>

            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16), backgroundColor: colors.background }]}>
                {footer}
            </View>
        </KeyboardAvoidingView>
    );
}

/** Native iOS capsule CTA button (52px height, full pill radius). */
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
            style={({ pressed }) => [
                styles.ctaBtn,
                {
                    backgroundColor: colors.primary,
                    opacity: disabled ? 0.38 : pressed ? 0.85 : 1,
                },
            ]}
        >
            {icon}
            <ThemedText style={styles.ctaText}>{title}</ThemedText>
        </Pressable>
    );
}

export const authStyles = StyleSheet.create({
    label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 12 },
    input: {
        height: 48,
        paddingHorizontal: 12,
        fontWeight: '500',
        fontSize: 17,
    },
});

const styles = StyleSheet.create({
    root: { flex: 1 },
    progressTrack: { height: 2.5, width: '100%' },
    progressFill: { height: 2.5 },
    navBar: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
    iosBack: { flexDirection: 'row', alignItems: 'center', minWidth: 72, gap: 2 },
    iosBackText: { fontSize: 17, fontWeight: '500' },
    navSpacer: { minWidth: 72 },
    headerBlock: { alignItems: 'center', paddingHorizontal: 12, marginTop: 8 },
    title: { fontSize: 32, fontWeight: '800', lineHeight: 38, letterSpacing: -0.8, textAlign: 'center' },
    subtitle: { fontSize: 15, fontWeight: '400', lineHeight: 21, marginTop: 6, textAlign: 'center' },
    footer: { paddingHorizontal: 20, paddingTop: 10 },
    ctaBtn: { height: 52, borderRadius: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    ctaText: { fontSize: 17, fontWeight: '600', color: '#FFFFFF' },
});
