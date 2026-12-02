import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import { Check } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, IosAuthButton } from '../../components/auth/AuthShell';
import { Glass } from '../../components/glass/Glass';
import { useVehicles } from '../../context/VehicleContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Step 3: my profile (Liquid Glass style). */
export default function ProfileSetupScreen({ navigation, route }: any) {
    const { colors, isDark } = useAppTheme();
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

    const wellBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.62)';
    const border = (ok: boolean, hasValue: boolean) =>
        touched && !ok ? colors.error : ok && hasValue ? colors.primary : 'transparent';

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
                    onPress={next}
                    disabled={!valid}
                />
            }
        >
            <Glass radius={26} style={styles.glassCard}>
                <ThemedText style={[styles.eyebrow, { color: colors.textMuted }]}>FULL NAME</ThemedText>
                <View style={[styles.inputWell, { backgroundColor: wellBg, borderColor: border(nameOk, name.length > 0) }]}>
                    <TextInput
                        value={name}
                        onChangeText={setName}
                        placeholder="Full name"
                        placeholderTextColor={colors.textSoft}
                        autoCapitalize="words"
                        autoComplete="name"
                        style={[styles.input, { color: colors.text }]}
                        accessibilityLabel="Name"
                    />
                </View>
                {touched && !nameOk ? <ThemedText style={[styles.error, { color: colors.error }]}>Enter your full name</ThemedText> : null}

                <ThemedText style={[styles.eyebrow, { color: colors.textMuted, marginTop: 14 }]}>EMAIL ADDRESS</ThemedText>
                <View style={[styles.inputWell, { backgroundColor: wellBg, borderColor: border(emailOk, email.length > 0) }]}>
                    <TextInput
                        value={email}
                        onChangeText={setEmail}
                        placeholder="you@example.com"
                        placeholderTextColor={colors.textSoft}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoComplete="email"
                        style={[styles.input, { color: colors.text }]}
                        accessibilityLabel="Email address"
                    />
                </View>
                {touched && !emailOk ? <ThemedText style={[styles.error, { color: colors.error }]}>Enter a valid email address</ThemedText> : null}
            </Glass>

            <Glass radius={22} tint={isDark ? 'rgba(48,209,88,0.16)' : 'rgba(52,199,89,0.14)'} style={styles.verifiedRow}>
                <View>
                    <ThemedText style={[styles.eyebrow, { color: colors.success }]}>VERIFIED MOBILE</ThemedText>
                    <ThemedText style={[styles.phone, { color: colors.text }]}>🇮🇳 +91 {phone.slice(0, 5)} {phone.slice(5)}</ThemedText>
                </View>
                <View style={[styles.verifiedBadge, { backgroundColor: colors.success }]}>
                    <Check size={14} color="#FFFFFF" strokeWidth={3} />
                </View>
            </Glass>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    glassCard: { padding: 18 },
    eyebrow: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.6, marginBottom: 8 },
    inputWell: { height: 52, borderRadius: 16, borderWidth: 1.5, justifyContent: 'center', paddingHorizontal: 14 },
    input: { fontSize: 16.5, fontWeight: '600' },
    verifiedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
    phone: { fontSize: 16, fontWeight: '700', marginTop: 2 },
    verifiedBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    error: { fontWeight: '500', fontSize: 12.5, marginTop: 6 },
});
