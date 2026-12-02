import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInputInstance, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { LogIn } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, BentoAuthButton } from '../../components/auth/AuthShell';
import { Eyebrow, Tile } from '../../components/bento/Bento';
import { useVehicles } from '../../context/VehicleContext';

const LENGTH = 4;
export const DEMO_OTP = '1234'; // demo only: nothing is sent by SMS
const RESEND_SECONDS = 30;

/** Step 2: verify the 4-digit code sent to the phone (Neo-Bento). */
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
            setError('Wrong code. Use the demo code shown below.');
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
            eyebrow="VERIFICATION"
            title="Verify number"
            subtitle={`Enter the 4-digit code for ${masked}`}
            onBack={() => navigation.goBack()}
            footer={
                <BentoAuthButton
                    title="Verify and sign in"
                    icon={<LogIn size={18} color="#0B0B0F" strokeWidth={2.5} />}
                    onPress={verify}
                    disabled={code.length !== LENGTH}
                />
            }
        >
            <Tile tone="white" style={styles.formTile}>
                <Eyebrow tone="white">4-DIGIT CODE</Eyebrow>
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
                                        backgroundColor: colors.background,
                                        borderColor: error ? colors.error : active ? colors.primary : digit ? colors.text : 'transparent',
                                    },
                                ]}
                            >
                                <ThemedText style={[styles.digit, { color: colors.text }]}>{digit}</ThemedText>
                            </View>
                        );
                    })}
                </Pressable>

                {/* One hidden input captures the digits (also enables SMS autofill) */}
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
            </Tile>

            {/* Resend OTP */}
            <Tile
                tone="white"
                style={styles.resendTile}
                onPress={left === 0 ? resend : undefined}
                label={left > 0 ? `Resend in ${left}s` : 'Resend OTP'}
            >
                <View style={styles.resendRow}>
                    <ThemedText style={[styles.resendHint, { color: colors.textMuted }]}>Didn&apos;t receive the code?</ThemedText>
                    <ThemedText style={[styles.resendVal, { color: left > 0 ? colors.textSoft : colors.primary }]}>
                        {left > 0 ? `Resend in ${left}s` : 'Resend OTP'}
                    </ThemedText>
                </View>
            </Tile>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    formTile: { padding: 16 },
    boxes: { flexDirection: 'row', gap: 10, marginTop: 12 },
    box: { flex: 1, height: 62, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    digit: { fontWeight: '800', fontSize: 26 },
    hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
    error: { fontWeight: '600', fontSize: 13, marginTop: 12 },
    resendTile: { padding: 16 },
    resendRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    resendHint: { fontSize: 13.5, fontWeight: '500' },
    resendVal: { fontSize: 14, fontWeight: '800' },
});
