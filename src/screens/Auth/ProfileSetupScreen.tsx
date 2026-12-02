import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import { ArrowRight, Check } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, IosAuthButton, authStyles } from '../../components/auth/AuthShell';
import { useVehicles } from '../../context/VehicleContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Step 3: my profile (name, mobile, email — iOS 27 style). */
export default function ProfileSetupScreen({ navigation, route }: any) {
    const { colors } = useAppTheme();
    const { updateUser } = useVehicles();
    const phone: string = route.params?.phone ?? '';

    const [name, setName] = useState('Timothy Jerald');
    const [email, setEmail] = useState('tim@steam-a.com');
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

    const border = (ok: boolean, hasValue: boolean) => (touched && !ok ? colors.error : ok && hasValue ? colors.primary : 'transparent');

    return (
        <AuthShell
            step={3}
            eyebrow="YOUR ACCOUNT"
            title="My profile"
            subtitle="Tell us who is driving. We use this for your receipts."
            onBack={() => navigation.goBack()}
            footer={
                <IosAuthButton
                    title="Save & proceed"
                    icon={<ArrowRight size={18} color="#FFFFFF" strokeWidth={2.5} />}
                    onPress={next}
                    disabled={!valid}
                />
            }
        >
            <View style={[styles.card, { backgroundColor: colors.surface }]}>
                <ThemedText style={[styles.eyebrow, { color: colors.textMuted }]}>DRIVER DETAILS</ThemedText>

                <ThemedText style={[authStyles.label, { color: colors.text }]}>Name *</ThemedText>
                <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="Enter your full name"
                    placeholderTextColor={colors.textSoft}
                    autoCapitalize="words"
                    autoComplete="name"
                    style={[authStyles.input, { color: colors.text, backgroundColor: colors.background, borderColor: border(nameOk, name.length > 0) }]}
                    accessibilityLabel="Name"
                />
                {touched && !nameOk ? <ThemedText style={[styles.error, { color: colors.error }]}>Enter your full name</ThemedText> : null}

                <ThemedText style={[authStyles.label, { color: colors.text }]}>Email address *</ThemedText>
                <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@example.com"
                    placeholderTextColor={colors.textSoft}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    style={[authStyles.input, { color: colors.text, backgroundColor: colors.background, borderColor: border(emailOk, email.length > 0) }]}
                    accessibilityLabel="Email address"
                />
                {touched && !emailOk ? <ThemedText style={[styles.error, { color: colors.error }]}>Enter a valid email address</ThemedText> : null}
            </View>

            <View style={[styles.card, styles.verifiedRow, { backgroundColor: colors.surface }]}>
                <View>
                    <ThemedText style={[styles.eyebrow, { color: colors.textMuted }]}>VERIFIED MOBILE</ThemedText>
                    <ThemedText style={[styles.phone, { color: colors.text }]}>🇮🇳 +91 {phone.slice(0, 5)} {phone.slice(5)}</ThemedText>
                </View>
                <View style={[styles.checkBadge, { backgroundColor: 'rgba(52,199,89,0.16)' }]}>
                    <Check size={16} color={colors.success} strokeWidth={3} />
                </View>
            </View>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    card: { borderRadius: 24, padding: 16 },
    eyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4 },
    verifiedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    phone: { fontWeight: '800', fontSize: 16, marginTop: 4 },
    checkBadge: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    error: { fontWeight: '600', fontSize: 12.5, marginTop: 6 },
});
