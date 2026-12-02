import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { AppLogo } from '../AppLogo';
import { CredButton } from '../CredButton';
import { ThemedText } from '../ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { FONT_FAMILIES, RADIUS } from '../../constants/Tokens';

/**
 * Shared Neobrutalist / CRED Doppelrand frame for the 4-step auth flow:
 * Sign in → Verify → My profile → Add vehicle.
 */
export function AuthShell({
    step,
    total = 4,
    eyebrow,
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

    return (
        <View style={[styles.root, { backgroundColor: colors.background }]}>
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
                                            backgroundColor: colors.surface,
                                            borderColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)',
                                        },
                                    ]}
                                >
                                    <ChevronLeft size={20} color={colors.text} strokeWidth={2.5} />
                                </Pressable>
                            ) : (
                                <View style={styles.spacer} />
                            )}
                            <AppLogo width={116} height={24} solidColor={isDark ? '#FFFFFF' : '#000000'} />
                            <View
                                style={[
                                    styles.stepBadge,
                                    {
                                        backgroundColor: colors.surface,
                                        borderColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)',
                                    },
                                ]}
                            >
                                <ThemedText style={[styles.stepBadgeText, { color: colors.text }]}>
                                    0{step}/0{total}
                                </ThemedText>
                            </View>
                        </View>

                        {/* Stark monochrome step blocks */}
                        <View style={styles.dots} accessibilityLabel={`Step ${step} of ${total}`}>
                            {Array.from({ length: total }).map((_, i) => {
                                const filled = i < step;
                                return (
                                    <View
                                        key={i}
                                        style={[
                                            styles.dot,
                                            {
                                                backgroundColor: filled
                                                    ? colors.text
                                                    : isDark
                                                    ? 'rgba(255,255,255,0.12)'
                                                    : 'rgba(0,0,0,0.10)',
                                                flex: i === step - 1 ? 2 : 1,
                                            },
                                        ]}
                                    />
                                );
                            })}
                        </View>

                        <View style={styles.headerBlock}>
                            {eyebrow ? (
                                <ThemedText style={[styles.eyebrow, { color: colors.textMuted }]}>{eyebrow}</ThemedText>
                            ) : null}
                            <ThemedText style={[styles.title, { color: colors.text }]}>{title}</ThemedText>
                            {subtitle ? (
                                <ThemedText style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</ThemedText>
                            ) : null}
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

/** Primary Neobrutalist / CRED CTA wrapper. */
export function NeobrutAuthButton({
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
        <CredButton
            title={title}
            variant="neon"
            disabled={disabled}
            icon={icon}
            onPress={onPress}
        />
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    scrollContent: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24 },
    topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    backBtn: { width: 44, height: 44, borderRadius: RADIUS.button, borderWidth: 1, borderBottomWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
    spacer: { width: 44 },
    stepBadge: { height: 32, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderBottomWidth: 2, alignItems: 'center', justifyContent: 'center' },
    stepBadgeText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12, letterSpacing: 0.8 },
    dots: { flexDirection: 'row', gap: 6, marginTop: 16 },
    dot: { height: 5, borderRadius: 2 },
    headerBlock: { marginTop: 22 },
    eyebrow: { fontFamily: FONT_FAMILIES.bold, fontSize: 11, letterSpacing: 1.2, marginBottom: 4 },
    title: { fontFamily: FONT_FAMILIES.serifHeading, fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -0.6 },
    subtitle: { fontFamily: FONT_FAMILIES.sansMedium, fontSize: 14.5, lineHeight: 20, marginTop: 6 },
    footer: { paddingHorizontal: 20, paddingTop: 10 },
});
