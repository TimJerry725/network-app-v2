import React, { useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { AuthShell, NeobrutAuthButton } from '../../components/auth/AuthShell';
import { CredCard } from '../../components/CredCard';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { FONT_FAMILIES, RADIUS } from '../../constants/Tokens';

/** Step 1: sign in with a phone number (Neobrutalist / CRED style). */
export default function LoginScreen({ navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const [phone, setPhone] = useState('9876543210');
    const [error, setError] = useState('');

    const valid = phone.length === 10;

    const getOtp = () => {
        if (!valid) return;
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        navigation.navigate('Otp', { phone });
    };

    return (
        <AuthShell
            step={1}
            eyebrow="MEMBERSHIP ACCESS"
            title="Sign in"
            subtitle="Enter your mobile number to continue."
            footer={<NeobrutAuthButton title="GET OTP" onPress={getOtp} disabled={!valid} />}
        >
            <CredCard>
                <ThemedText style={[styles.label, { color: colors.textMuted }]}>MOBILE NUMBER</ThemedText>
                <View style={styles.row}>
                    <View
                        style={[
                            styles.country,
                            {
                                backgroundColor: colors.inputBackground,
                                borderColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.15)',
                            },
                        ]}
                    >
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
                            styles.phoneInput,
                            {
                                color: colors.text,
                                backgroundColor: colors.inputBackground,
                                borderColor: valid ? colors.text : isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.15)',
                            },
                        ]}
                        accessibilityLabel="Phone number"
                    />
                </View>
                {error ? <ThemedText style={[styles.error, { color: colors.error }]}>{error}</ThemedText> : null}
                <ThemedText style={[styles.hint, { color: colors.textMuted }]}>
                    By continuing you agree to the Terms and Privacy Policy.
                </ThemedText>
            </CredCard>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    label: { fontFamily: FONT_FAMILIES.bold, fontSize: 11, letterSpacing: 1.0, marginBottom: 10 },
    row: { flexDirection: 'row', gap: 10 },
    country: { height: 54, borderRadius: RADIUS.input, borderWidth: 1, borderBottomWidth: 2.5, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
    flag: { fontSize: 18 },
    code: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    phoneInput: { flex: 1, height: 54, borderRadius: RADIUS.input, borderWidth: 1.5, borderBottomWidth: 2.5, paddingHorizontal: 14, fontFamily: FONT_FAMILIES.bold, fontSize: 18, letterSpacing: 1.2 },
    error: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 13, marginTop: 8 },
    hint: { fontFamily: FONT_FAMILIES.sansMedium, fontSize: 12.5, marginTop: 14 },
});
