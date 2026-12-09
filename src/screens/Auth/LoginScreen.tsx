import React, { useState } from 'react';
import { Alert, Keyboard, Platform, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthClearButton, AuthError, AuthKeyboardAccessory, AuthShell, BentoAuthButton, authStyles, useAuthFieldColors } from '../../components/auth/AuthShell';
import { FONT_FAMILIES } from '../../constants/Tokens';

/** Step 1: sign in with a phone number (Neo-Bento). */
export default function LoginScreen({ navigation }: any) {
    const { colors } = useAppTheme();
    const { fieldBg, fieldBorder } = useAuthFieldColors();
    const [phone, setPhone] = useState('9876543210');
    const [focused, setFocused] = useState(false);
    const [touched, setTouched] = useState(false);

    const valid = phone.length === 10;
    const errorMsg = touched && !valid ? 'Enter a valid 10-digit mobile number' : '';

    // Demo sign-in: no SMS is sent. The code is fixed (see OtpScreen).
    const getOtp = () => {
        setTouched(true);
        if (!valid) return;
        Keyboard.dismiss();
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        navigation.navigate('Otp', { phone });
    };

    return (
        <AuthShell
            step={1}
            largeLogo
            title="Sign in to Hydra"
        >
            <View>
                <ThemedText style={[authStyles.label, { color: colors.text, marginTop: 0 }]}>Mobile number</ThemedText>
                <View style={styles.row}>
                    <View
                        accessible
                        accessibilityLabel="Country code India plus 91"
                        style={[styles.country, { backgroundColor: fieldBg, borderColor: fieldBorder }]}
                    >
                        <ThemedText style={styles.flag}>🇮🇳</ThemedText>
                        <ThemedText style={[styles.code, { color: colors.text }]}>+91</ThemedText>
                    </View>
                    <View
                        style={[
                            styles.phoneWrap,
                            {
                                backgroundColor: fieldBg,
                                borderColor: errorMsg ? colors.error : focused ? colors.primary : fieldBorder,
                            },
                        ]}
                    >
                        <TextInput
                            value={phone}
                            onChangeText={(t) => {
                                const clean = t.replace(/[^0-9]/g, '').slice(0, 10);
                                setPhone(clean);
                            }}
                            onFocus={() => setFocused(true)}
                            onBlur={() => {
                                setFocused(false);
                                if (phone.length > 0 && phone.length < 10) setTouched(true);
                            }}
                            keyboardType="number-pad"
                            autoComplete="tel"
                            returnKeyType="done"
                            onSubmitEditing={getOtp}
                            inputAccessoryViewID={Platform.OS === 'ios' ? 'loginPhoneAccessory' : undefined}
                            placeholder="10-digit mobile number"
                            placeholderTextColor={colors.textSoft}
                            maxLength={10}
                            style={[styles.phoneInput, { color: colors.text }]}
                            accessibilityLabel="Mobile number"
                        />
                        {phone.length > 0 ? (
                            <AuthClearButton
                                label="Clear mobile number"
                                onPress={() => {
                                    setPhone('');
                                    setTouched(false);
                                }}
                            />
                        ) : null}
                    </View>
                </View>
                <AuthError message={errorMsg} />
            </View>

            <BentoAuthButton
                title="Continue"
                onPress={getOtp}
                disabled={!valid}
            />

            <ThemedText style={[styles.hint, { color: colors.textMuted }]}>
                By continuing you agree to the{' '}
                <ThemedText
                    accessibilityRole="link"
                    onPress={() => Alert.alert('Terms & Conditions', 'By using Hydra EV Charging, you agree to abide by station safety guidelines, applicable kWh tariffs, and wallet billing terms.')}
                    style={[styles.link, { color: colors.primary }]}
                >
                    Terms
                </ThemedText>
                {' '}and{' '}
                <ThemedText
                    accessibilityRole="link"
                    onPress={() => Alert.alert('Privacy Policy', 'Hydra collects only the mobile number, vehicle profile, and session telemetry needed to locate chargers, start sessions, and issue GST receipts.')}
                    style={[styles.link, { color: colors.primary }]}
                >
                    Privacy Policy
                </ThemedText>
                .
            </ThemedText>

            <AuthKeyboardAccessory nativeID="loginPhoneAccessory" label="Done entering phone number" />
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', gap: 8 },
    country: { height: 52, borderRadius: 16, borderWidth: 1.2, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
    flag: { fontSize: 18 },
    code: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    phoneWrap: { flex: 1, height: 52, borderRadius: 16, borderWidth: 1.2, paddingLeft: 14, paddingRight: 6, flexDirection: 'row', alignItems: 'center', gap: 4 },
    phoneInput: { flex: 1, height: '100%', fontFamily: FONT_FAMILIES.semiBold, fontSize: 16, letterSpacing: 1 },
    hint: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, textAlign: 'left', marginTop: 6, lineHeight: 22 },
    link: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5, textDecorationLine: 'underline' },
});
