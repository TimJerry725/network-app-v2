import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { ArrowRight, Route, Zap } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, BentoAuthButton, authStyles } from '../../components/auth/AuthShell';
import { Eyebrow, IconDot, Tile, useBento } from '../../components/bento/Bento';
import { FONT_FAMILIES } from '../../constants/Tokens';

/** Step 1: sign in with a phone number or social account (Neo-Bento). */
export default function LoginScreen({ navigation }: any) {
    const { colors } = useAppTheme();
    const mint = useBento('mint');
    const lilac = useBento('lilac');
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

    return (
        <AuthShell
            step={1}
            largeLogo
            title="Power up your drive"
            subtitle="Sign in with your mobile number or continue with an account."
            footer={
                <BentoAuthButton
                    title="Continue"
                    icon={<ArrowRight size={18} color="#0B0B0F" strokeWidth={2.5} />}
                    onPress={getOtp}
                    disabled={!valid}
                />
            }
        >
            {/* Phone number bento tile */}
            <Tile tone="white" style={styles.formTile}>
                <Eyebrow tone="white">MOBILE NUMBER</Eyebrow>
                <View style={styles.row}>
                    <View style={[styles.country, { backgroundColor: colors.background }]}>
                        <ThemedText style={styles.flag}>🇮🇳</ThemedText>
                        <ThemedText style={[styles.code, { color: colors.text }]}>+91</ThemedText>
                    </View>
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
                        style={[
                            authStyles.input,
                            styles.phone,
                            {
                                color: colors.text,
                                backgroundColor: colors.background,
                                borderColor: valid ? colors.primary : 'transparent',
                            },
                        ]}
                        accessibilityLabel="Phone number"
                    />
                </View>
                {error ? <ThemedText style={[styles.error, { color: colors.error }]}>{error}</ThemedText> : null}
                <ThemedText style={[styles.hint, { color: colors.textMuted }]}>
                    By continuing you agree to the Terms and Privacy Policy.
                </ThemedText>
            </Tile>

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
                    style={({ pressed }) => [styles.socialBtn, { backgroundColor: colors.surface, opacity: pressed ? 0.85 : 1 }]}
                >
                    <ThemedText style={[styles.socialGlyph, { color: colors.text }]}></ThemedText>
                    <ThemedText style={[styles.socialText, { color: colors.text }]}>Apple</ThemedText>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Continue with Google"
                    onPress={quickSocial}
                    style={({ pressed }) => [styles.socialBtn, { backgroundColor: colors.surface, opacity: pressed ? 0.85 : 1 }]}
                >
                    <ThemedText style={[styles.googleG, { color: colors.primary }]}>G</ThemedText>
                    <ThemedText style={[styles.socialText, { color: colors.text }]}>Google</ThemedText>
                </Pressable>
            </View>

            {/* Neo-Bento feature strip */}
            <View style={styles.bentoStrip}>
                <Tile tone="mint" style={styles.bentoMini}>
                    <IconDot tone="mint" size={34}>
                        <Zap size={16} color={mint.fg} fill={mint.fg} />
                    </IconDot>
                    <ThemedText style={[styles.bentoTitle, { color: mint.fg }]}>Instant QR</ThemedText>
                    <ThemedText style={[styles.bentoSub, { color: mint.sub }]}>Scan & start in seconds</ThemedText>
                </Tile>
                <Tile tone="lilac" style={styles.bentoMini}>
                    <IconDot tone="lilac" size={34}>
                        <Route size={16} color={lilac.fg} />
                    </IconDot>
                    <ThemedText style={[styles.bentoTitle, { color: lilac.fg }]}>Smart Trips</ThemedText>
                    <ThemedText style={[styles.bentoSub, { color: lilac.sub }]}>Auto-planned EV stops</ThemedText>
                </Tile>
            </View>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    formTile: { padding: 16 },
    row: { flexDirection: 'row', gap: 8, marginTop: 10 },
    country: { height: 54, borderRadius: 16, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
    flag: { fontSize: 18 },
    code: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 15 },
    phone: { flex: 1, letterSpacing: 1 },
    error: { fontWeight: '600', fontSize: 13, marginTop: 8 },
    hint: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, marginTop: 12 },
    orRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 6, paddingHorizontal: 4 },
    orLine: { flex: 1, height: StyleSheet.hairlineWidth },
    orText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 12.5 },
    socialRow: { flexDirection: 'row', gap: 8 },
    socialBtn: { flex: 1, height: 52, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    socialGlyph: { fontSize: 20, fontWeight: '700' },
    googleG: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 18 },
    socialText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    bentoStrip: { flexDirection: 'row', gap: 8, marginTop: 4 },
    bentoMini: { flex: 1, padding: 14, gap: 6 },
    bentoTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 15, marginTop: 4 },
    bentoSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12 },
});
