import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, TextInputInstance, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { AuthShell, NeobrutAuthButton } from '../../components/auth/AuthShell';
import { CredCard } from '../../components/CredCard';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useVehicles } from '../../context/VehicleContext';
import { FONT_FAMILIES, RADIUS } from '../../constants/Tokens';

const LENGTH = 4;
export const DEMO_OTP = '1234';
const RESEND_SECONDS = 30;

/** Step 2: verify the 4-digit code (Neobrutalist / CRED style). */
export default function OtpScreen({ navigation, route }: any) {
    const { colors, isDark } = useAppTheme();
    const { updateUser } = useVehicles();
    const phone: string = route.params?.phone ?? '';

    const [code, setCode] = useState(DEMO_OTP);
    const [error, setError] = useState('');
    const [left, setLeft] = useState(RESEND_SECONDS);
    const inputRef = useRef<TextInputInstance>(null);

    useEffect(() => {
        const t = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
        return () => clearInterval(t);
    }, []);

    const masked = phone.length === 10 ? `+91 ${phone.slice(0, 5)} ${phone.slice(5, 8)}…` : `+91 ${phone}`;

    const verify = () => {
        if (code.length !== LENGTH) return;
        if (code !== DEMO_OTP) {
            if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
            setError('Wrong code. Please check and try again.');
            return;
        }
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        updateUser({ phone: `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` });
        navigation.navigate('ProfileSetup', { phone });
    };

    const resend = () => {
        if (left > 0) return;
        setLeft(RESEND_SECONDS);
        setCode('');
        setError('');
        inputRef.current?.focus();
    };

    return (
        <AuthShell
            step={2}
            eyebrow="SECURITY CHECK"
            title="Verify number"
            subtitle={`Enter the 4-digit code for ${masked}`}
            onBack={() => navigation.goBack()}
            footer={<NeobrutAuthButton title="VERIFY & SIGN IN" onPress={verify} disabled={code.length !== LENGTH} />}
        >
            <CredCard>
                <ThemedText style={[styles.label, { color: colors.textMuted }]}>4-DIGIT CODE</ThemedText>
                <Pressable accessibilityRole="button" accessibilityLabel="Enter code" onPress={() => inputRef.current?.focus()} style={styles.boxes}>
                    {Array.from({ length: LENGTH }).map((_, i) => {
                        const digit = code[i] ?? '';
                        const active = i === code.length || (code.length === LENGTH && i === LENGTH - 1);
                        return (
                            <View
                                key={i}
                                style={[
                                    styles.box,
                                    {
                                        backgroundColor: colors.inputBackground,
                                        borderColor: error
                                            ? colors.error
                                            : active
                                            ? colors.text
                                            : isDark
                                            ? 'rgba(255,255,255,0.18)'
                                            : 'rgba(0,0,0,0.16)',
                                    },
                                ]}
                            >
                                <ThemedText style={[styles.digit, { color: colors.text }]}>{digit}</ThemedText>
                            </View>
                        );
                    })}
                </Pressable>
                <TextInput
                    ref={inputRef}
                    value={code}
                    onChangeText={(t) => {
                        setCode(t.replace(/[^0-9]/g, '').slice(0, LENGTH));
                        setError('');
                    }}
                    keyboardType="number-pad"
                    textContentType="oneTimeCode"
                    autoComplete="sms-otp"
                    maxLength={LENGTH}
                    autoFocus
                    style={styles.hidden}
                    accessibilityLabel="One-time code"
                />
                {error ? <ThemedText style={[styles.error, { color: colors.error }]}>{error}</ThemedText> : null}
            </CredCard>

            <CredCard variant="recessed" style={styles.resendRow}>
                <ThemedText style={[styles.resendHint, { color: colors.textMuted }]}>Didn&apos;t receive the code?</ThemedText>
                <Pressable accessibilityRole="button" onPress={resend} disabled={left > 0} hitSlop={10}>
                    <ThemedText style={[styles.resendBtn, { color: left > 0 ? colors.textSoft : colors.text }]}>
                        {left > 0 ? `RESEND IN ${left}S` : 'RESEND OTP'}
                    </ThemedText>
                </Pressable>
            </CredCard>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    label: { fontFamily: FONT_FAMILIES.bold, fontSize: 11, letterSpacing: 1.0, marginBottom: 12 },
    boxes: { flexDirection: 'row', gap: 10 },
    box: { flex: 1, height: 60, borderRadius: RADIUS.input, borderWidth: 1.5, borderBottomWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
    digit: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 24 },
    hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
    error: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 13, marginTop: 10 },
    resendRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 },
    resendHint: { fontFamily: FONT_FAMILIES.sansMedium, fontSize: 13.5 },
    resendBtn: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5, letterSpacing: 0.6 },
});
