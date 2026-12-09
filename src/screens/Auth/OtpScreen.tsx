import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInputInstance, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import {
    AuthError,
    AuthKeyboardAccessory,
    AuthShell,
    IosAuthButton,
    authStyles,
    useGlassFieldColors,
} from '../../components/auth/AuthShell';
import { Glass } from '../../components/glass/Glass';
import { useVehicles } from '../../context/VehicleContext';
import { FONT_FAMILIES } from '../../constants/Tokens';

const LENGTH = 4;
export const DEMO_OTP = '1234'; // demo only: nothing is sent by SMS
const RESEND_SECONDS = 30;
const ACCESSORY_ID = 'otpDoneAccessory';

/** Step 2: verify the 4-digit code sent to the phone (Liquid Glass + Hydra branding). */
export default function OtpScreen({ navigation, route }: any) {
    const { colors } = useAppTheme();
    const { wellBg, wellMutedBg, wellBorder } = useGlassFieldColors();
    const { updateUser } = useVehicles();
    const phone: string = route.params?.phone ?? '';

    const [digits, setDigits] = useState<string[]>(DEMO_OTP.split(''));
    const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
    const [error, setError] = useState('');
    const [resentNote, setResentNote] = useState('');
    const [left, setLeft] = useState(RESEND_SECONDS);
    const boxRefs = useRef<(TextInputInstance | null)[]>([]);

    const code = digits.join('');

    useEffect(() => {
        const t = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
        return () => clearInterval(t);
    }, []);

    const fullPhone = phone.length === 10 ? `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` : `+91 ${phone}`;

    const verify = () => {
        if (code.length !== LENGTH) {
            setError('Enter all 4 digits to continue.');
            return;
        }
        if (code !== DEMO_OTP) {
            if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
            setError('Wrong code. Use the demo code 1234.');
            return;
        }
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        updateUser({ phone: fullPhone });
        navigation.navigate('ProfileSetup', { phone });
    };

    const resend = () => {
        if (left > 0) return;
        if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
        setLeft(RESEND_SECONDS);
        setDigits(['', '', '', '']);
        setError('');
        setResentNote('New code sent (Demo: 1234)');
        boxRefs.current[0]?.focus();
    };

    const handleDigitChange = (index: number, text: string) => {
        const clean = text.replace(/[^0-9]/g, '');
        setError('');
        const prev = digits[index];

        // Replace single occupied box cleanly without overflowing adjacent digits.
        if (clean.length === 2 && prev && (clean[0] === prev || clean[1] === prev)) {
            const replacement = clean[0] === prev ? clean[1] : clean[0];
            const next = [...digits];
            next[index] = replacement;
            setDigits(next);
            if (index < LENGTH - 1) boxRefs.current[index + 1]?.focus();
            return;
        }

        if (clean.length > 1) {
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

    return (
        <AuthShell
            step={2}
            title="Verify number"
            onBack={() => navigation.goBack()}
        >
            <Glass radius={24} style={authStyles.glassCard}>
                <View style={styles.phoneRow}>
                    <View style={styles.phoneMeta}>
                        <ThemedText style={[styles.sentLabel, { color: colors.textMuted }]}>4-digit code sent to</ThemedText>
                        <ThemedText style={[styles.phoneText, { color: colors.text }]}>{fullPhone}</ThemedText>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Change mobile number"
                        onPress={() => navigation.goBack()}
                        hitSlop={8}
                        style={({ pressed }) => [
                            styles.changePill,
                            {
                                backgroundColor: wellMutedBg,
                                borderColor: wellBorder,
                                opacity: pressed ? 0.7 : 1,
                            },
                        ]}
                    >
                        <ThemedText style={[styles.changeText, { color: colors.primary }]}>Change</ThemedText>
                    </Pressable>
                </View>

                <View>
                    <View style={styles.boxes}>
                        {Array.from({ length: LENGTH }).map((_, i) => {
                            const isFocused = focusedIdx === i;
                            return (
                                <View
                                    key={i}
                                    style={[
                                        styles.box,
                                        {
                                            backgroundColor: wellBg,
                                            borderColor: error ? colors.error : isFocused ? colors.primary : wellBorder,
                                            borderWidth: isFocused || error ? 2 : 1.5,
                                        },
                                    ]}
                                >
                                    <TextInput
                                        ref={(el) => {
                                            boxRefs.current[i] = el;
                                        }}
                                        value={digits[i]}
                                        onChangeText={(t) => handleDigitChange(i, t)}
                                        onKeyPress={({ nativeEvent }) => handleKeyPress(i, nativeEvent.key)}
                                        onFocus={() => setFocusedIdx(i)}
                                        onBlur={() => setFocusedIdx((prev) => (prev === i ? null : prev))}
                                        onSubmitEditing={i === LENGTH - 1 ? verify : undefined}
                                        keyboardType="number-pad"
                                        returnKeyType="done"
                                        inputAccessoryViewID={Platform.OS === 'ios' ? ACCESSORY_ID : undefined}
                                        textContentType={i === 0 ? 'oneTimeCode' : 'none'}
                                        autoComplete={i === 0 ? 'sms-otp' : 'off'}
                                        maxLength={LENGTH}
                                        selectTextOnFocus
                                        textAlign="center"
                                        placeholder="•"
                                        placeholderTextColor={colors.textSoft}
                                        accessibilityLabel={`OTP digit ${i + 1}`}
                                        style={[styles.digit, { color: colors.text }]}
                                    />
                                </View>
                            );
                        })}
                    </View>
                    <AuthError message={error} />
                </View>

                <View style={{ marginTop: 4 }}>
                    <IosAuthButton
                        title="Verify & continue"
                        onPress={verify}
                        disabled={code.length !== LENGTH}
                    />
                </View>

                <View style={styles.resendWrap}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={left > 0 ? `Resend in ${left}s` : 'Resend OTP'}
                        accessibilityState={{ disabled: left > 0 }}
                        onPress={resend}
                        disabled={left > 0}
                        style={styles.resendRow}
                    >
                        <ThemedText style={[styles.resendHint, { color: colors.textMuted }]}>Didn&apos;t receive the code? </ThemedText>
                        <ThemedText style={[styles.resendVal, { color: left > 0 ? colors.textMuted : colors.primary }]}>
                            {left > 0 ? `Resend in ${left}s` : 'Resend OTP'}
                        </ThemedText>
                    </Pressable>
                    {resentNote ? (
                        <ThemedText style={[styles.resentNote, { color: colors.success }]}>{resentNote}</ThemedText>
                    ) : null}
                </View>
            </Glass>

            <AuthKeyboardAccessory nativeID={ACCESSORY_ID} label="Done entering verification code" />
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    phoneRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    phoneMeta: { flex: 1 },
    sentLabel: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, marginBottom: 2 },
    phoneText: { fontFamily: FONT_FAMILIES.bold, fontSize: 16, fontVariant: ['tabular-nums'] },
    changePill: {
        minHeight: 36,
        paddingHorizontal: 14,
        borderRadius: 12,
        borderWidth: 1.5,
        justifyContent: 'center',
        alignItems: 'center',
    },
    changeText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13 },
    boxes: { flexDirection: 'row', gap: 10 },
    box: { flex: 1, height: 60, borderRadius: 14, justifyContent: 'center' },
    digit: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 24, textAlign: 'center' },
    resendWrap: { alignItems: 'flex-start' },
    resendRow: {
        minHeight: 44,
        flexDirection: 'row',
        justifyContent: 'flex-start',
        alignItems: 'center',
    },
    resendHint: { fontFamily: FONT_FAMILIES.medium, fontSize: 13.5 },
    resendVal: { fontFamily: FONT_FAMILIES.bold, fontSize: 13.5 },
    resentNote: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 12.5, marginTop: -4 },
});
