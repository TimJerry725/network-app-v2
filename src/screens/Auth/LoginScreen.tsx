import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { ArrowRight } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, BentoAuthButton, authStyles } from '../../components/auth/AuthShell';
import { Eyebrow, Tile } from '../../components/bento/Bento';
import { FONT_FAMILIES } from '../../constants/Tokens';

/** Step 1: sign in with a phone number (Neo-Bento). */
export default function LoginScreen({ navigation }: any) {
    const { colors } = useAppTheme();
    const [phone, setPhone] = useState('9876543210');
    const [error, setError] = useState('');

    const valid = phone.length === 10;

    // Demo sign-in: no SMS is sent. The code is fixed (see OtpScreen).
    const getOtp = () => {
        if (!valid) return;
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        navigation.navigate('Otp', { phone });
    };

    return (
        <AuthShell
            step={1}
            largeLogo
            title="Power up your drive"
            subtitle="Enter your mobile number to start charging."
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
});
