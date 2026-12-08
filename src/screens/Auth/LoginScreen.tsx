import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { ArrowRight, Route, Zap } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, IosAuthButton } from '../../components/auth/AuthShell';
import { Glass } from '../../components/glass/Glass';
import { FONT_FAMILIES } from '../../constants/Tokens';

/** Step 1: sign in with a phone number or social account (Liquid Glass style). */
export default function LoginScreen({ navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const [phone, setPhone] = useState('9876543210');
    const [error, setError] = useState('');

    const valid = phone.length === 10;

    // Demo sign-in: no SMS is sent. The code is fixed (see OtpScreen).
    const getOtp = () => {
        if (!valid) return;
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        navigation.navigate('Otp', { phone });
    };

    const quickSocial = () => {
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        navigation.navigate('ProfileSetup', { phone: valid ? phone : '9876543210' });
    };

    const wellBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.62)';

    return (
        <AuthShell
            step={1}
            largeLogo
            title="Power up your drive"
            subtitle="Sign in with your mobile number or continue with an account."
            footer={
                <IosAuthButton
                    title="Continue"
                    icon={<ArrowRight size={18} color="#FFFFFF" strokeWidth={2.4} />}
                    onPress={getOtp}
                    disabled={!valid}
                />
            }
        >
            <Glass radius={26} style={styles.glassCard}>
                <ThemedText style={[styles.eyebrow, { color: colors.textMuted }]}>MOBILE NUMBER</ThemedText>
                <View style={styles.row}>
                    <View style={[styles.countryWrap, { backgroundColor: wellBg }]}>
                        <ThemedText style={styles.flag}>🇮🇳</ThemedText>
                        <ThemedText style={[styles.code, { color: colors.text }]}>+91</ThemedText>
                    </View>
                    <View style={[styles.inputWell, { backgroundColor: wellBg, borderColor: valid ? colors.primary : 'transparent' }]}>
                        <TextInput
                            value={phone}
                            onChangeText={(t) => {
                                setPhone(t.replace(/[^0-9]/g, '').slice(0, 10));
                                setError('');
                            }}
                            keyboardType="number-pad"
                            autoComplete="tel"
                            placeholder="98765 43210"
                            placeholderTextColor={colors.textSoft}
                            maxLength={10}
                            style={[styles.phoneInput, { color: colors.text }]}
                            accessibilityLabel="Phone number"
                        />
                    </View>
                </View>
                {error ? <ThemedText style={[styles.error, { color: colors.error }]}>{error}</ThemedText> : null}
                <ThemedText style={[styles.hint, { color: colors.textMuted }]}>
                    By continuing you agree to the Terms and Privacy Policy.
                </ThemedText>
            </Glass>

            {/* Social quick sign-in */}
            <View style={styles.orRow}>
                <View style={[styles.orLine, { backgroundColor: colors.border }]} />
                <ThemedText style={[styles.orText, { color: colors.textMuted }]}>or continue with</ThemedText>
                <View style={[styles.orLine, { backgroundColor: colors.border }]} />
            </View>

            <View style={styles.socialRow}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Continue with Apple"
                    onPress={quickSocial}
                    style={({ pressed }) => [{ flex: 1, opacity: pressed ? 0.82 : 1 }]}
                >
                    <Glass radius={22} interactive style={styles.socialGlass}>
                        <ThemedText style={[styles.socialGlyph, { color: colors.text }]}></ThemedText>
                        <ThemedText style={[styles.socialText, { color: colors.text }]}>Apple</ThemedText>
                    </Glass>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Continue with Google"
                    onPress={quickSocial}
                    style={({ pressed }) => [{ flex: 1, opacity: pressed ? 0.82 : 1 }]}
                >
                    <Glass radius={22} interactive style={styles.socialGlass}>
                        <ThemedText style={[styles.googleG, { color: colors.primary }]}>G</ThemedText>
                        <ThemedText style={[styles.socialText, { color: colors.text }]}>Google</ThemedText>
                    </Glass>
                </Pressable>
            </View>

            {/* Liquid Glass feature highlights */}
            <View style={styles.featureRow}>
                <Glass radius={22} tint={isDark ? 'rgba(52,199,89,0.16)' : 'rgba(52,199,89,0.10)'} style={styles.featureGlass}>
                    <View style={[styles.featureIcon, { backgroundColor: 'rgba(52,199,89,0.18)' }]}>
                        <Zap size={16} color={colors.success} fill={colors.success} />
                    </View>
                    <ThemedText style={[styles.featureTitle, { color: colors.text }]}>Instant QR</ThemedText>
                    <ThemedText style={[styles.featureSub, { color: colors.textMuted }]}>Scan & start in seconds</ThemedText>
                </Glass>
                <Glass radius={22} tint={isDark ? 'rgba(0,122,255,0.16)' : 'rgba(0,122,255,0.10)'} style={styles.featureGlass}>
                    <View style={[styles.featureIcon, { backgroundColor: 'rgba(0,122,255,0.18)' }]}>
                        <Route size={16} color={colors.primary} />
                    </View>
                    <ThemedText style={[styles.featureTitle, { color: colors.text }]}>Smart Trips</ThemedText>
                    <ThemedText style={[styles.featureSub, { color: colors.textMuted }]}>Auto-planned EV stops</ThemedText>
                </Glass>
            </View>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    glassCard: { padding: 18 },
    eyebrow: { fontFamily: FONT_FAMILIES.bold, fontSize: 11.5, letterSpacing: 0.6 },
    row: { flexDirection: 'row', gap: 10, marginTop: 12 },
    countryWrap: { height: 52, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14 },
    flag: { fontSize: 18 },
    code: { fontFamily: FONT_FAMILIES.bold, fontSize: 16 },
    inputWell: { flex: 1, height: 52, borderRadius: 16, borderWidth: 1.5, justifyContent: 'center', paddingHorizontal: 14 },
    phoneInput: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 18, letterSpacing: 1 },
    error: { fontWeight: '500', fontSize: 13, marginTop: 8 },
    hint: { fontFamily: FONT_FAMILIES.regular, fontSize: 12.5, marginTop: 14 },
    orRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 4, paddingHorizontal: 4 },
    orLine: { flex: 1, height: StyleSheet.hairlineWidth },
    orText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 12.5 },
    socialRow: { flexDirection: 'row', gap: 10 },
    socialGlass: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    socialGlyph: { fontSize: 20, fontWeight: '700' },
    googleG: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 18 },
    socialText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    featureRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
    featureGlass: { flex: 1, padding: 14, gap: 6 },
    featureIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    featureTitle: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, marginTop: 2 },
    featureSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12 },
});
