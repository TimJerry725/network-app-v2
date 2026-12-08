import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import { Check } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, BentoAuthButton, authStyles } from '../../components/auth/AuthShell';
import { useVehicles } from '../../context/VehicleContext';
import { FONT_FAMILIES } from '../../constants/Tokens';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Step 3: my profile (name, mobile, email — Neo-Bento). */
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

    const fieldBg = isDark ? colors.surface : '#FFFFFF';
    const fieldBorder = isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB';
    const border = (field: 'name' | 'email', ok: boolean) =>
        touched && !ok ? colors.error : focused === field ? colors.primary : fieldBorder;

    return (
        <AuthShell
            step={3}
            title="Create your profile"
            subtitle="Tell us who is driving. We use this for your receipts."
            onBack={() => navigation.goBack()}
        >
            <View>
                <ThemedText style={[authStyles.label, { color: colors.text, marginTop: 0 }]}>Full name</ThemedText>
                <TextInput
                    value={name}
                    onChangeText={setName}
                    onFocus={() => setFocused('name')}
                    onBlur={() => setFocused((f) => (f === 'name' ? null : f))}
                    placeholder="Enter your full name"
                    placeholderTextColor={colors.textSoft}
                    autoCapitalize="words"
                    autoComplete="name"
                    style={[authStyles.input, { color: colors.text, backgroundColor: fieldBg, borderColor: border('name', nameOk) }]}
                    accessibilityLabel="Name"
                />
                {touched && !nameOk ? <ThemedText style={[styles.error, { color: colors.error }]}>Enter your full name</ThemedText> : null}

                <ThemedText style={[authStyles.label, { color: colors.text }]}>Email address</ThemedText>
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
                    style={[authStyles.input, { color: colors.text, backgroundColor: fieldBg, borderColor: border('email', emailOk) }]}
                    accessibilityLabel="Email address"
                />
                {touched && !emailOk ? <ThemedText style={[styles.error, { color: colors.error }]}>Enter a valid email address</ThemedText> : null}
            </View>

            <View style={[styles.verifiedPill, { backgroundColor: isDark ? 'rgba(52,199,89,0.14)' : 'rgba(52,199,89,0.10)', borderColor: isDark ? 'rgba(52,199,89,0.28)' : 'rgba(52,199,89,0.22)' }]}>
                <ThemedText style={[styles.phone, { color: colors.text }]}>🇮🇳 +91 {phone.slice(0, 5)} {phone.slice(5)}</ThemedText>
                <View style={styles.verifiedTag}>
                    <Check size={14} color={colors.success} strokeWidth={3} />
                    <ThemedText style={[styles.verifiedText, { color: colors.success }]}>Verified</ThemedText>
                </View>
            </View>

            <View style={{ marginTop: 4 }}>
                <BentoAuthButton
                    title="Save & proceed"
                    onPress={next}
                    disabled={!valid}
                />
            </View>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    error: { fontWeight: '600', fontSize: 13, marginTop: 6 },
    verifiedPill: { height: 48, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    phone: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    verifiedTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    verifiedText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13 },
});
