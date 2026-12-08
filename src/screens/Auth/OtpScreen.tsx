import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInputInstance, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, BentoAuthButton } from '../../components/auth/AuthShell';
import { useVehicles } from '../../context/VehicleContext';
import { FONT_FAMILIES } from '../../constants/Tokens';

const LENGTH = 4;
export const DEMO_OTP = '1234'; // demo only: nothing is sent by SMS
const RESEND_SECONDS = 30;

/** Step 2: verify the 4-digit code sent to the phone (Neo-Bento). */
export default function OtpScreen({ navigation, route }: any) {
    const { colors, isDark } = useAppTheme();
    const { updateUser } = useVehicles();
    const phone: string = route.params?.phone ?? '';

    const [digits, setDigits] = useState<string[]>(DEMO_OTP.split(''));
    const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
    const [error, setError] = useState('');
    const [left, setLeft] = useState(RESEND_SECONDS);
    const boxRefs = useRef<(TextInputInstance | null)[]>([]);

    const code = digits.join('');

    useEffect(() => {
        const t = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
        return () => clearInterval(t);
    }, []);

    const masked = phone.length === 10 ? `+91 ${phone.slice(0, 5)} ${phone.slice(5, 8)}…` : `+91 ${phone}`;

    const verify = () => {
        if (code.length !== LENGTH) return;
        if (code !== DEMO_OTP) {
            if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
            setError('Wrong code. Use the demo code 1234.');
            return;
        }
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        updateUser({ phone: `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` });
        navigation.navigate('ProfileSetup', { phone });
    };

    const resend = () => {
        if (left > 0) return;
        setLeft(RESEND_SECONDS);
        setDigits(['', '', '', '']);
        setError('');
        boxRefs.current[0]?.focus();
    };

    const handleDigitChange = (index: number, text: string) => {
        const clean = text.replace(/[^0-9]/g, '');
        setError('');
        if (clean.length > 1) {
            // Handle pasted or autofilled multi-digit code
            const next = [...digits];
            for (let k = 0; k < clean.length && index + k < LENGTH; k++) {
                next[index + k] = clean[k];
            }
            setDigits(next);
            const focusTo = Math.min(LENGTH - 1, index + clean.length);
            boxRefs.current[focusTo]?.focus();
            return;
        }
        const next = [...digits];
        next[index] = clean;
        setDigits(next);
        if (clean && index < LENGTH - 1) {
            boxRefs.current[index + 1]?.focus();
        }
    };

    const handleKeyPress = (index: number, key: string) => {
        if (key === 'Backspace' && !digits[index] && index > 0) {
            const next = [...digits];
            next[index - 1] = '';
            setDigits(next);
            boxRefs.current[index - 1]?.focus();
        }
    };

    const fieldBg = isDark ? colors.surface : '#FFFFFF';
    const fieldBorder = isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB';

    return (
        <AuthShell
            step={2}
            title="Verify number"
            subtitle={`Enter the 4-digit code sent to ${masked}`}
            onBack={() => navigation.goBack()}
        >
            <View>
                <View style={styles.boxes}>
                    {Array.from({ length: LENGTH }).map((_, i) => {
                        const isFocused = focusedIdx === i;
                        return (
                            <TextInput
                                key={i}
                                ref={(el) => {
                                    boxRefs.current[i] = el;
                                }}
                                value={digits[i]}
                                onChangeText={(t) => handleDigitChange(i, t)}
                                onKeyPress={({ nativeEvent }) => handleKeyPress(i, nativeEvent.key)}
                                onFocus={() => setFocusedIdx(i)}
                                onBlur={() => setFocusedIdx((prev) => (prev === i ? null : prev))}
                                keyboardType="number-pad"
                                textContentType={i === 0 ? 'oneTimeCode' : 'none'}
                                autoComplete={i === 0 ? 'sms-otp' : 'off'}
                                maxLength={LENGTH}
                                selectTextOnFocus
                                textAlign="center"
                                accessibilityLabel={`OTP digit ${i + 1}`}
                                style={[
                                    styles.box,
                                    styles.digit,
                                    {
                                        color: colors.text,
                                        backgroundColor: fieldBg,
                                        borderColor: error ? colors.error : isFocused ? colors.text : fieldBorder,
                                    },
                                ]}
                            />
                        );
                    })}
                </View>
                {error ? <ThemedText style={[styles.error, { color: colors.error }]}>{error}</ThemedText> : null}
            </View>

            <View style={{ marginTop: 6 }}>
                <BentoAuthButton
                    title="Verify & continue"
                    onPress={verify}
                    disabled={code.length !== LENGTH}
                />
            </View>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel={left > 0 ? `Resend in ${left}s` : 'Resend OTP'}
                onPress={left === 0 ? resend : undefined}
                style={styles.resendRow}
            >
                <ThemedText style={[styles.resendHint, { color: colors.textMuted }]}>Didn&apos;t receive the code? </ThemedText>
                <ThemedText style={[styles.resendVal, { color: left > 0 ? colors.textSoft : colors.text, textDecorationLine: left > 0 ? 'none' : 'underline' }]}>
                    {left > 0 ? `Resend in ${left}s` : 'Resend OTP'}
                </ThemedText>
            </Pressable>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    boxes: { flexDirection: 'row', gap: 10 },
    box: { flex: 1, height: 60, borderRadius: 14, borderWidth: 1.5, textAlign: 'center' },
    digit: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 24 },
    error: { fontWeight: '600', fontSize: 13, marginTop: 8, textAlign: 'center' },
    resendRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 8 },
    resendHint: { fontFamily: FONT_FAMILIES.medium, fontSize: 13.5 },
    resendVal: { fontFamily: FONT_FAMILIES.bold, fontSize: 13.5 },
});
