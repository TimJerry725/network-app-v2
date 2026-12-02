import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInputInstance, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, IosAuthButton } from '../../components/auth/AuthShell';
import { useVehicles } from '../../context/VehicleContext';

const LENGTH = 4;
export const DEMO_OTP = '1234'; // demo only: nothing is sent by SMS
const RESEND_SECONDS = 30;

/** Step 2: verify the 4-digit code sent to the phone (iOS circular passcode style). */
export default function OtpScreen({ navigation, route }: any) {
    const { colors } = useAppTheme();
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
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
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
            title="Verify number"
            subtitle={`Enter the 4-digit code sent to ${masked}`}
            onBack={() => navigation.goBack()}
            footer={
                <IosAuthButton
                    title="Verify and sign in"
                    onPress={verify}
                    disabled={code.length !== LENGTH}
                />
            }
        >
            <Pressable accessibilityRole="button" accessibilityLabel="Enter code" onPress={() => inputRef.current?.focus()} style={styles.circles}>
                {Array.from({ length: LENGTH }).map((_, i) => {
                    const digit = code[i] ?? '';
                    const active = i === code.length || (code.length === LENGTH && i === LENGTH - 1);
                    return (
                        <View
                            key={i}
                            style={[
                                styles.circle,
                                {
                                    backgroundColor: colors.surface,
                                    borderColor: error ? colors.error : active ? colors.primary : digit ? colors.border : colors.border,
                                    borderWidth: active || error ? 2 : StyleSheet.hairlineWidth,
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

            <Pressable
                accessibilityRole="button"
                accessibilityLabel={left > 0 ? `Resend in ${left}s` : 'Resend OTP'}
                onPress={resend}
                disabled={left > 0}
                style={styles.resendWrap}
            >
                <ThemedText style={[styles.resendVal, { color: left > 0 ? colors.textMuted : colors.primary }]}>
                    {left > 0 ? `Resend code in ${left}s` : 'Resend code'}
                </ThemedText>
            </Pressable>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    circles: { flexDirection: 'row', justifyContent: 'center', gap: 14, marginTop: 8 },
    circle: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
    digit: { fontWeight: '700', fontSize: 24 },
    hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
    error: { fontWeight: '500', fontSize: 13, textAlign: 'center' },
    resendWrap: { alignItems: 'center', paddingVertical: 8 },
    resendVal: { fontSize: 15, fontWeight: '600' },
});
