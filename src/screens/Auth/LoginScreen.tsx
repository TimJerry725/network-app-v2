import React, { useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, IosAuthButton, authStyles } from '../../components/auth/AuthShell';
import { Glass } from '../../components/glass/Glass';
import { FONT_FAMILIES } from '../../constants/Tokens';

/** Step 1: sign in with a phone number (Liquid Glass style). */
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

    const glassBorder = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.85)';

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
                    <Glass radius={14} style={styles.countryWrap}>
                        <ThemedText style={styles.flag}>🇮🇳</ThemedText>
                        <ThemedText style={[styles.code, { color: colors.text }]}>+91</ThemedText>
                    </Glass>
                    <Glass
                        radius={14}
                        style={[
                            styles.inputWell,
                            { borderColor: error ? colors.error : focused ? colors.primary : glassBorder },
                        ]}
                    >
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
                            style={[styles.phoneInput, { color: colors.text }]}
                            accessibilityLabel="Phone number"
                        />
                    </Glass>
                </View>
                {error ? <ThemedText style={[styles.error, { color: colors.error }]}>{error}</ThemedText> : null}
            </View>

            <View style={{ marginTop: 6 }}>
                <IosAuthButton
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
                    style={[styles.link, { color: colors.primary }]}
                >
                    Terms
                </ThemedText>
                {' '}and{' '}
                <ThemedText
                    accessibilityRole="link"
                    onPress={() => Alert.alert('Privacy Policy', 'Iris collects only the mobile number, vehicle profile, and session telemetry needed to locate chargers, start sessions, and issue GST receipts.')}
                    style={[styles.link, { color: colors.primary }]}
                >
                    Privacy Policy
                </ThemedText>
                .
            </ThemedText>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', gap: 10 },
    countryWrap: { height: 52, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14 },
    flag: { fontSize: 18 },
    code: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    inputWell: { flex: 1, height: 52, borderWidth: 1.5, justifyContent: 'center', paddingHorizontal: 14 },
    phoneInput: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 17, letterSpacing: 1 },
    error: { fontWeight: '500', fontSize: 13, marginTop: 8 },
    hint: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, textAlign: 'center', marginTop: 6, lineHeight: 18 },
    link: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5 },
});
