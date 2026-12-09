import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, TextInputInstance, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { CheckCircle2 } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthError, AuthKeyboardAccessory, AuthShell, BentoAuthButton, useAuthFieldColors } from '../../components/auth/AuthShell';
import { useVehicles } from '../../context/VehicleContext';
import { FONT_FAMILIES } from '../../constants/Tokens';

const LENGTH = 4;
export const DEMO_OTP = '1234'; // demo only: nothing is sent by SMS
const RESEND_SECONDS = 30;

/** Step 2: verify the 4-digit code sent to the phone (Neo-Bento). */
export default function OtpScreen({ navigation, route }: any) {
    const { colors, isDark } = useAppTheme();
    const { fieldBg, fieldBorder } = useAuthFieldColors();
    const { updateUser } = useVehicles();
    const phone: string = route.params?.phone ?? '';

    const [digits, setDigits] = useState<string[]>(DEMO_OTP.split(''));
    const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
    const [error, setError] = useState('');
    const [resentNotice, setResentNotice] = useState('');
    const [left, setLeft] = useState(RESEND_SECONDS);
    const boxRefs = useRef<(TextInputInstance | null)[]>([]);

    const code = digits.join('');

    useEffect(() => {
        const t = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
        return () => clearInterval(t);
    }, []);

    const formattedPhone =
        phone.length === 10
            ? `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`
            : phone
              ? `+91 ${phone}`
              : '';

    const verify = () => {
        if (code.length !== LENGTH) return;
        Keyboard.dismiss();
        if (code !== DEMO_OTP) {
            if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
            setError('Incorrect code. Enter demo code 1234.');
            return;
        }
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        if (phone.length === 10) {
            updateUser({ phone: `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` });
        }
        navigation.navigate('ProfileSetup', { phone });
    };

    const resend = () => {
        if (left > 0) return;
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        setLeft(RESEND_SECONDS);
        setDigits(['', '', '', '']);
        setError('');
        setResentNotice('New code sent (Demo: 1234)');
        boxRefs.current[0]?.focus();
    };

    const handleDigitChange = (index: number, text: string) => {
        const clean = text.replace(/[^0-9]/g, '');
        setError('');
        setResentNotice('');

        if (!clean) {
            const next = [...digits];
            next[index] = '';
            setDigits(next);
            return;
        }

        const prev = digits[index];
        // Typing 1 new digit into an already-occupied box passes 2 chars on iOS/Android
        if (clean.length === 2 && prev && clean.includes(prev)) {
            const typed = clean[0] === prev ? clean[1] : clean[0];
            const next = [...digits];
            next[index] = typed;
            setDigits(next);
            if (index < LENGTH - 1) {
                boxRefs.current[index + 1]?.focus();
            } else {
                boxRefs.current[index]?.blur();
            }
            return;
        }

        if (clean.length > 1) {
            // Handle pasted or SMS-autofilled multi-digit code
            const next = [...digits];
            const start = clean.length >= LENGTH ? 0 : index;
            for (let k = 0; k < clean.length && start + k < LENGTH; k++) {
                next[start + k] = clean[k];
            }
            setDigits(next);
            if (start + clean.length >= LENGTH) {
                boxRefs.current[LENGTH - 1]?.blur();
            } else {
                boxRefs.current[Math.min(LENGTH - 1, start + clean.length)]?.focus();
            }
            return;
        }

        const next = [...digits];
        next[index] = clean;
        setDigits(next);
        if (index < LENGTH - 1) {
            boxRefs.current[index + 1]?.focus();
        } else {
            boxRefs.current[index]?.blur();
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

    return (
        <AuthShell
            step={2}
            title="Verify number"
            onBack={() => navigation.goBack()}
        >
            <View>
                {formattedPhone ? (
                    <View style={styles.sentRow}>
                        <ThemedText style={[styles.sentText, { color: colors.textMuted }]} numberOfLines={1}>
                            Code sent to{' '}
                            <ThemedText style={[styles.sentPhone, { color: colors.text }]}>{formattedPhone}</ThemedText>
                        </ThemedText>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Change mobile number"
                            hitSlop={6}
                            onPress={() => {
                                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                                navigation.goBack();
                            }}
                            style={({ pressed }) => [
                                styles.changeBtn,
                                { backgroundColor: colors.primarySoft, opacity: pressed ? 0.65 : 1 },
                            ]}
                        >
                            <ThemedText style={[styles.changeText, { color: colors.primary }]}>Change</ThemedText>
                        </Pressable>
                    </View>
                ) : null}
                <View style={styles.boxes}>
                    {Array.from({ length: LENGTH }).map((_, i) => {
                        const isFocused = focusedIdx === i;
                        const filled = digits[i] !== '';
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
                                returnKeyType="done"
                                inputAccessoryViewID={Platform.OS === 'ios' ? 'otpAccessory' : undefined}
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
                                        borderColor: error
                                            ? colors.error
                                            : isFocused
                                              ? colors.primary
                                              : filled
                                                ? isDark
                                                    ? 'rgba(255,255,255,0.24)'
                                                    : 'rgba(39,58,146,0.28)'
                                                : fieldBorder,
                                    },
                                ]}
                            />
                        );
                    })}
                </View>
                <AuthError message={error} />
                {!error && resentNotice ? (
                    <View accessibilityLiveRegion="polite" style={styles.noticeRow}>
                        <CheckCircle2 size={14} color={colors.success} strokeWidth={2.5} />
                        <ThemedText style={[styles.noticeText, { color: colors.success }]}>{resentNotice}</ThemedText>
                    </View>
                ) : null}
            </View>

            <BentoAuthButton
                title="Verify & continue"
                onPress={verify}
                disabled={code.length !== LENGTH}
            />

            <Pressable
                accessibilityRole="button"
                accessibilityLabel={left > 0 ? `Resend OTP available in ${left} seconds` : 'Resend OTP'}
                accessibilityState={{ disabled: left > 0 }}
                disabled={left > 0}
                onPress={resend}
                style={({ pressed }) => [styles.resendRow, left === 0 && pressed && { opacity: 0.65 }]}
            >
                <ThemedText style={[styles.resendHint, { color: colors.textMuted }]}>Didn&apos;t receive the code? </ThemedText>
                <ThemedText style={[styles.resendVal, { color: left > 0 ? colors.textMuted : colors.primary }, left === 0 && { textDecorationLine: 'underline' }]}>
                    {left > 0 ? `Resend in ${left}s` : 'Resend OTP'}
                </ThemedText>
            </Pressable>

            <AuthKeyboardAccessory nativeID="otpAccessory" label="Done entering code" />
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    sentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10, minHeight: 44 },
    sentText: { fontFamily: FONT_FAMILIES.medium, fontSize: 14, flexShrink: 1 },
    sentPhone: { fontFamily: FONT_FAMILIES.bold, fontSize: 14 },
    changeBtn: { minHeight: 36, paddingHorizontal: 14, borderRadius: 16, justifyContent: 'center' },
    changeText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13.5 },
    boxes: { flexDirection: 'row', gap: 10 },
    box: { flex: 1, height: 62, borderRadius: 16, borderWidth: 1.5, textAlign: 'center' },
    digit: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 24 },
    noticeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 6, marginTop: 8 },
    noticeText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 13 },
    resendRow: { flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center', minHeight: 44 },
    resendHint: { fontFamily: FONT_FAMILIES.medium, fontSize: 13.5 },
    resendVal: { fontFamily: FONT_FAMILIES.bold, fontSize: 13.5 },
});
