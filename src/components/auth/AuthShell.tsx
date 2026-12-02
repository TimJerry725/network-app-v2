import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { ChevronLeft } from 'lucide-react-native';
import { AppLogo } from '../AppLogo';
import { ThemedText } from '../ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { FONT_FAMILIES, RADIUS } from '../../constants/Tokens';

/**
 * Shared Glassmorphic + Ambient Glow frame for dev/design-1's 4-step auth flow:
 * Sign in → Verify → My profile → Add vehicle.
 */
export function AuthShell({
    step,
    total = 4,
    title,
    subtitle,
    onBack,
    children,
    footer,
}: {
    step: number;
    total?: number;
    title: string;
    subtitle?: string;
    onBack?: () => void;
    children: React.ReactNode;
    footer: React.ReactNode;
}) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.root, { backgroundColor: colors.background }]}>
            <LinearGradient
                colors={
                    isDark
                        ? ['rgba(56, 189, 248, 0.18)', 'rgba(129, 140, 248, 0.08)', 'transparent']
                        : ['rgba(56, 189, 248, 0.14)', 'rgba(16, 185, 129, 0.08)', 'transparent']
                }
                style={styles.ambientGlow}
                pointerEvents="none"
            />
            <SafeAreaView style={{ flex: 1 }} edges={['top']}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
                    <ScrollView
                        contentContainerStyle={styles.scrollContent}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        <View style={styles.topBar}>
                            {onBack ? (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="Back"
                                    onPress={onBack}
                                    hitSlop={8}
                                    style={[
                                        styles.backBtn,
                                        {
                                            backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                                            borderColor: colors.cardBorder,
                                        },
                                    ]}
                                >
                                    <ChevronLeft size={20} color={colors.text} strokeWidth={2.4} />
                                </Pressable>
                            ) : (
                                <View style={styles.spacer} />
                            )}
                            <AppLogo width={120} height={26} />
                            <View style={[styles.stepBadge, { backgroundColor: colors.primarySoft }]}>
                                <ThemedText style={[styles.stepBadgeText, { color: colors.primary }]}>
                                    {step}/{total}
                                </ThemedText>
                            </View>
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
                                                backgroundColor: active
                                                    ? colors.primary
                                                    : done
                                                    ? colors.tertiary
                                                    : isDark
                                                    ? 'rgba(255,255,255,0.12)'
                                                    : 'rgba(0,0,0,0.08)',
                                                flex: active ? 2 : 1,
                                            },
                                        ]}
                                    />
                                );
                            })}
                        </View>

                        <View style={styles.headerBlock}>
                            <ThemedText style={[styles.title, { color: colors.text }]}>{title}</ThemedText>
                            {subtitle ? <ThemedText style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</ThemedText> : null}
                        </View>

                        <View style={{ marginTop: 20, gap: 12 }}>{children}</View>
                    </ScrollView>

                    <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                        {footer}
                    </View>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </View>
    );
}

/** Glassmorphic card surface matching dev/design-1. */
export function GlassAuthCard({ children, style }: { children: React.ReactNode; style?: any }) {
    const { isDark } = useAppTheme();
    return (
        <View
            style={[
                styles.glassCard,
                {
                    backgroundColor: isDark ? 'rgba(20, 22, 32, 0.88)' : 'rgba(255, 255, 255, 0.96)',
                    borderColor: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.08)',
                },
                style,
            ]}
        >
            {children}
        </View>
    );
}

/** Primary gradient CTA button for dev/design-1. */
export function DesignAuthButton({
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
            style={({ pressed }) => [{ opacity: disabled ? 0.42 : pressed ? 0.88 : 1 }]}
        >
            <LinearGradient
                colors={['#38BDF8', '#0EA5E9']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.ctaBtn}
            >
                {icon}
                <ThemedText style={styles.ctaText}>{title}</ThemedText>
            </LinearGradient>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    ambientGlow: { position: 'absolute', top: 0, left: 0, right: 0, height: 280 },
    scrollContent: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24 },
    topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    backBtn: { width: 42, height: 42, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    spacer: { width: 42 },
    stepBadge: { minWidth: 42, height: 30, paddingHorizontal: 10, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    stepBadgeText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12 },
    dots: { flexDirection: 'row', gap: 6, marginTop: 14 },
    dot: { height: 5, borderRadius: 3 },
    headerBlock: { marginTop: 22 },
    title: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 32, lineHeight: 38, letterSpacing: -0.8 },
    subtitle: { fontFamily: FONT_FAMILIES.sansMedium, fontSize: 15, lineHeight: 21, marginTop: 6 },
    glassCard: { borderRadius: RADIUS.card, borderWidth: 1, padding: 18 },
    footer: { paddingHorizontal: 20, paddingTop: 10 },
    ctaBtn: { height: 54, borderRadius: RADIUS.button, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    ctaText: { fontFamily: FONT_FAMILIES.bold, fontSize: 16, color: '#07080B' },
});
