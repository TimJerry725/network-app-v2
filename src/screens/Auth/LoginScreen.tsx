import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, IosAuthButton } from '../../components/auth/AuthShell';

/** Step 1: sign in with a phone number (iOS Inset Grouped style). */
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
            title="Sign in"
            subtitle="Enter your mobile number to continue."
            footer={
                <IosAuthButton
                    title="Get OTP"
                    onPress={getOtp}
                    disabled={!valid}
                />
            }
        >
            <View style={[styles.groupedRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.countryWrap}>
                    <ThemedText style={styles.flag}>🇮🇳</ThemedText>
                    <ThemedText style={[styles.code, { color: colors.text }]}>+91</ThemedText>
                </View>
                <View style={[styles.vDivider, { backgroundColor: colors.border }]} />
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
            {error ? <ThemedText style={[styles.error, { color: colors.error }]}>{error}</ThemedText> : null}
            <ThemedText style={[styles.hint, { color: colors.textMuted }]}>
                By continuing you agree to the Terms and Privacy Policy.
            </ThemedText>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    groupedRow: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 54,
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: 14,
    },
    countryWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 12 },
    flag: { fontSize: 18 },
    code: { fontWeight: '600', fontSize: 16 },
    vDivider: { width: StyleSheet.hairlineWidth, height: 24, marginRight: 12 },
    phoneInput: { flex: 1, fontSize: 18, fontWeight: '500', letterSpacing: 1 },
    error: { fontWeight: '500', fontSize: 13, textAlign: 'center' },
    hint: { fontWeight: '400', fontSize: 12.5, textAlign: 'center', paddingHorizontal: 12 },
});
