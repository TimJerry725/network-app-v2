import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { ArrowRight } from '../../components/sf/icons';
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

    const wellBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.62)';

    return (
        <AuthShell
            step={1}
            largeLogo
            title="Power up your drive"
            subtitle="Enter your mobile number to start charging."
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
});
