import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import { Check } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, IosAuthButton, authStyles } from '../../components/auth/AuthShell';
import { Glass } from '../../components/glass/Glass';
import { useVehicles } from '../../context/VehicleContext';
import { FONT_FAMILIES } from '../../constants/Tokens';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Step 3: my profile (Liquid Glass style). */
export default function ProfileSetupScreen({ navigation, route }: any) {
    const { colors, isDark } = useAppTheme();
    const { updateUser } = useVehicles();
    const phone: string = route.params?.phone ?? '';

    const [name, setName] = useState('Timothy Jerald');
    const [email, setEmail] = useState('tim@steam-a.com');
    const [focused, setFocused] = useState<'name' | 'email' | null>(null);
    const [touched, setTouched] = useState(false);

    const nameOk = name.trim().length >= 2;
    const emailOk = EMAIL_RE.test(email.trim());
    const valid = nameOk && emailOk;

    const next = () => {
        setTouched(true);
        if (!valid) return;
        updateUser({ fullName: name.trim(), email: email.trim(), phone: `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` });
        navigation.navigate('AddVehicle');
    };

    const glassBorder = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.85)';
    const border = (field: 'name' | 'email', ok: boolean) =>
        touched && !ok ? colors.error : focused === field ? colors.primary : glassBorder;

    return (
        <AuthShell
            step={3}
            title="Create your profile"
            subtitle="Tell us who is driving. We use this for your receipts."
            onBack={() => navigation.goBack()}
        >
            <View>
                <ThemedText style={[authStyles.label, { color: colors.text, marginTop: 0 }]}>Full name</ThemedText>
                <Glass radius={14} style={[styles.inputWell, { borderColor: border('name', nameOk) }]}>
                    <TextInput
                        value={name}
                        onChangeText={setName}
                        onFocus={() => setFocused('name')}
                        onBlur={() => setFocused((f) => (f === 'name' ? null : f))}
                        placeholder="Full name"
                        placeholderTextColor={colors.textSoft}
                        autoCapitalize="words"
                        autoComplete="name"
                        style={[styles.input, { color: colors.text }]}
                        accessibilityLabel="Name"
                    />
                </Glass>
                {touched && !nameOk ? <ThemedText style={[styles.error, { color: colors.error }]}>Enter your full name</ThemedText> : null}

                <ThemedText style={[authStyles.label, { color: colors.text }]}>Email address</ThemedText>
                <Glass radius={14} style={[styles.inputWell, { borderColor: border('email', emailOk) }]}>
                    <TextInput
                        value={email}
                        onChangeText={setEmail}
                        onFocus={() => setFocused('email')}
                        onBlur={() => setFocused((f) => (f === 'email' ? null : f))}
                        placeholder="you@example.com"
                        placeholderTextColor={colors.textSoft}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoComplete="email"
                        style={[styles.input, { color: colors.text }]}
                        accessibilityLabel="Email address"
                    />
                </Glass>
                {touched && !emailOk ? <ThemedText style={[styles.error, { color: colors.error }]}>Enter a valid email address</ThemedText> : null}
            </View>

            <Glass radius={14} tint={isDark ? 'rgba(48,209,88,0.16)' : 'rgba(52,199,89,0.12)'} style={styles.verifiedRow}>
                <ThemedText style={[styles.phone, { color: colors.text }]}>🇮🇳 +91 {phone.slice(0, 5)} {phone.slice(5)}</ThemedText>
                <View style={styles.verifiedTag}>
                    <Check size={14} color={colors.success} strokeWidth={3} />
                    <ThemedText style={[styles.verifiedText, { color: colors.success }]}>Verified</ThemedText>
                </View>
            </Glass>

            <View style={{ marginTop: 4 }}>
                <IosAuthButton
                    title="Save & proceed"
                    onPress={next}
                    disabled={!valid}
                />
            </View>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    inputWell: { height: 52, borderWidth: 1.5, justifyContent: 'center', paddingHorizontal: 14 },
    input: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 16 },
    verifiedRow: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 },
    phone: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    verifiedTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    verifiedText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13 },
    error: { fontWeight: '500', fontSize: 12.5, marginTop: 6 },
});
