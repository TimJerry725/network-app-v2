import React, { useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import {
    AuthClearButton,
    AuthError,
    AuthKeyboardAccessory,
    AuthShell,
    IosAuthButton,
    authStyles,
    useGlassFieldColors,
} from '../../components/auth/AuthShell';
import { Glass } from '../../components/glass/Glass';
import { FONT_FAMILIES } from '../../constants/Tokens';

const ACCESSORY_ID = 'loginPhoneAccessory';

/** Step 1: sign in with a phone number (Liquid Glass + Hydra branding). */
export default function LoginScreen({ navigation }: any) {
    const { colors } = useAppTheme();
    const { wellBg, wellMutedBg, wellBorder } = useGlassFieldColors();

    const [phone, setPhone] = useState('9876543210');
    const [focused, setFocused] = useState(false);
    const [touched, setTouched] = useState(false);
    const [error, setError] = useState('');

    const valid = phone.length === 10;
    const displayError = error || (touched && !valid ? 'Enter a 10-digit mobile number' : '');

    // Demo sign-in: no SMS is sent. The code is fixed (see OtpScreen).
    const getOtp = () => {
        setTouched(true);
        if (!valid) {
            setError('Enter a 10-digit mobile number');
            if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
            return;
        }
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        navigation.navigate('Otp', { phone });
    };

    return (
        <AuthShell
            step={1}
            largeLogo
            title="Sign in to Hydra"
        >
            <Glass radius={24} style={authStyles.glassCard}>
                <View>
                    <ThemedText style={[authStyles.label, { color: colors.text, marginTop: 0 }]}>Mobile number</ThemedText>
                    <View style={styles.row}>
                        <View
                            style={[
                                styles.countryWrap,
                                { backgroundColor: wellMutedBg, borderColor: wellBorder },
                            ]}
                        >
                            <ThemedText style={styles.flag}>🇮🇳</ThemedText>
                            <ThemedText style={[styles.code, { color: colors.text }]}>+91</ThemedText>
                        </View>
                        <View
                            style={[
                                styles.inputWell,
                                {
                                    backgroundColor: wellBg,
                                    borderColor: displayError ? colors.error : focused ? colors.primary : wellBorder,
                                    borderWidth: focused || displayError ? 2 : 1.5,
                                },
                            ]}
                        >
                            <TextInput
                                value={phone}
                                onChangeText={(t) => {
                                    setPhone(t.replace(/[^0-9]/g, '').slice(0, 10));
                                    setError('');
                                }}
                                onFocus={() => setFocused(true)}
                                onBlur={() => {
                                    setFocused(false);
                                    setTouched(true);
                                }}
                                onSubmitEditing={getOtp}
                                keyboardType="number-pad"
                                returnKeyType="done"
                                inputAccessoryViewID={Platform.OS === 'ios' ? ACCESSORY_ID : undefined}
                                autoComplete="tel"
                                placeholder="98765 43210"
                                placeholderTextColor={colors.textSoft}
                                maxLength={10}
                                style={[styles.phoneInput, { color: colors.text }]}
                                accessibilityLabel="Phone number"
                            />
                            {phone.length > 0 ? (
                                <AuthClearButton
                                    label="Clear phone number"
                                    onPress={() => {
                                        setPhone('');
                                        setError('');
                                    }}
                                />
                            ) : null}
                        </View>
                    </View>
                    <AuthError message={displayError} />
                </View>

                <View style={{ marginTop: 4 }}>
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
                        onPress={() =>
                            Alert.alert(
                                'Terms & Conditions',
                                'By using Hydra EV Charging, you agree to abide by station safety guidelines, applicable kWh tariffs, and wallet billing terms.',
                            )
                        }
                        style={[styles.link, { color: colors.primary }]}
                    >
                        Terms
                    </ThemedText>
                    {' '}and{' '}
                    <ThemedText
                        accessibilityRole="link"
                        onPress={() =>
                            Alert.alert(
                                'Privacy Policy',
                                'Hydra collects only the mobile number, vehicle profile, and session telemetry needed to locate chargers, start sessions, and issue GST receipts.',
                            )
                        }
                        style={[styles.link, { color: colors.primary }]}
                    >
                        Privacy Policy
                    </ThemedText>
                    .
                </ThemedText>
            </Glass>

            <AuthKeyboardAccessory nativeID={ACCESSORY_ID} label="Done entering phone number" />
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', gap: 10 },
    countryWrap: {
        height: 52,
        borderRadius: 14,
        borderWidth: 1.5,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
    },
    flag: { fontSize: 18 },
    code: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    inputWell: {
        flex: 1,
        height: 52,
        borderRadius: 14,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 14,
        paddingRight: 8,
    },
    phoneInput: { flex: 1, fontFamily: FONT_FAMILIES.semiBold, fontSize: 17, letterSpacing: 1 },
    hint: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, textAlign: 'left', marginTop: 2, lineHeight: 18 },
    link: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5, textDecorationLine: 'underline' },
});
