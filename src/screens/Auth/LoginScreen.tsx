import React, { useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, BentoAuthButton, authStyles } from '../../components/auth/AuthShell';
import { FONT_FAMILIES } from '../../constants/Tokens';

/** Step 1: sign in with a phone number (Neo-Bento). */
export default function LoginScreen({ navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const [phone, setPhone] = useState('9876543210');
    const [focused, setFocused] = useState(false);
    const [error, setError] = useState('');

    const valid = phone.length === 10;

    // Demo sign-in: no SMS is sent. The code is fixed (see OtpScreen).
    const getOtp = () => {
        if (!valid) return;
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        navigation.navigate('Otp', { phone });
    };

    const fieldBg = isDark ? colors.surface : '#FFFFFF';
    const fieldBorder = isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB';

    return (
        <AuthShell
            step={1}
            largeLogo
            title="Sign in to Iris"
            subtitle="Welcome! Enter your mobile number to continue."
        >
            <View>
                <ThemedText style={[authStyles.label, { color: colors.text, marginTop: 0 }]}>Mobile number</ThemedText>
                <View style={styles.row}>
                    <View style={[styles.country, { backgroundColor: fieldBg, borderColor: fieldBorder }]}>
                        <ThemedText style={styles.flag}>🇮🇳</ThemedText>
                        <ThemedText style={[styles.code, { color: colors.text }]}>+91</ThemedText>
                    </View>
                    <TextInput
                        value={phone}
                        onChangeText={(t) => {
                            setPhone(t.replace(/[^0-9]/g, '').slice(0, 10));
                            setError('');
                        }}
                        onFocus={() => setFocused(true)}
                        onBlur={() => setFocused(false)}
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
                                backgroundColor: fieldBg,
                                borderColor: error ? colors.error : focused ? colors.text : fieldBorder,
                            },
                        ]}
                        accessibilityLabel="Phone number"
                    />
                </View>
                {error ? <ThemedText style={[styles.error, { color: colors.error }]}>{error}</ThemedText> : null}
            </View>

            <View style={{ marginTop: 6 }}>
                <BentoAuthButton
                    title="Continue"
                    onPress={getOtp}
                    disabled={!valid}
                />
            </View>

            <ThemedText style={[styles.hint, { color: colors.textMuted }]}>
                By continuing you agree to the{' '}
                <ThemedText
                    accessibilityRole="link"
                    onPress={() => Alert.alert('Terms & Conditions', 'By using Iris EV Charging, you agree to abide by station safety guidelines, applicable kWh tariffs, and wallet billing terms.')}
                    style={[styles.link, { color: colors.text }]}
                >
                    Terms
                </ThemedText>
                {' '}and{' '}
                <ThemedText
                    accessibilityRole="link"
                    onPress={() => Alert.alert('Privacy Policy', 'Iris collects only the mobile number, vehicle profile, and session telemetry needed to locate chargers, start sessions, and issue GST receipts.')}
                    style={[styles.link, { color: colors.text }]}
                >
                    Privacy Policy
                </ThemedText>
                .
            </ThemedText>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', gap: 8 },
    country: { height: 52, borderRadius: 14, borderWidth: 1.2, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
    flag: { fontSize: 18 },
    code: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    phone: { flex: 1, letterSpacing: 1 },
    error: { fontWeight: '600', fontSize: 13, marginTop: 8 },
    hint: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, textAlign: 'center', marginTop: 6, lineHeight: 18 },
    link: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5, textDecorationLine: 'underline' },
});
