import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { AuthShell, NeobrutAuthButton } from '../../components/auth/AuthShell';
import { CredCard } from '../../components/CredCard';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useVehicles } from '../../context/VehicleContext';
import { FONT_FAMILIES, RADIUS } from '../../constants/Tokens';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Step 3: my profile (Neobrutalist / CRED style). */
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

    const baseBorder = isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)';
    const border = (ok: boolean, hasValue: boolean) =>
        touched && !ok ? colors.error : ok && hasValue ? colors.text : baseBorder;

    return (
        <AuthShell
            step={3}
            eyebrow="DRIVER CREDENTIALS"
            title="My profile"
            subtitle="Tell us who is driving. We use this for your receipts."
            onBack={() => navigation.goBack()}
            footer={<NeobrutAuthButton title="SAVE & PROCEED" onPress={next} disabled={!valid} />}
        >
            <CredCard>
                <ThemedText style={[styles.label, { color: colors.textMuted }]}>FULL NAME *</ThemedText>
                <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="Enter your full name"
                    placeholderTextColor={colors.textSoft}
                    autoCapitalize="words"
                    autoComplete="name"
                    style={[styles.input, { color: colors.text, backgroundColor: colors.inputBackground, borderColor: border(nameOk, name.length > 0) }]}
                    accessibilityLabel="Name"
                />
                {touched && !nameOk ? <ThemedText style={[styles.error, { color: colors.error }]}>Enter your full name</ThemedText> : null}

                <ThemedText style={[styles.label, { color: colors.textMuted, marginTop: 14 }]}>EMAIL ADDRESS *</ThemedText>
                <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@example.com"
                    placeholderTextColor={colors.textSoft}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    style={[styles.input, { color: colors.text, backgroundColor: colors.inputBackground, borderColor: border(emailOk, email.length > 0) }]}
                    accessibilityLabel="Email address"
                />
                {touched && !emailOk ? <ThemedText style={[styles.error, { color: colors.error }]}>Enter a valid email address</ThemedText> : null}
            </CredCard>

            <CredCard variant="recessed" style={styles.verifiedRow}>
                <View>
                    <ThemedText style={[styles.label, { color: colors.textMuted, marginBottom: 4 }]}>VERIFIED MOBILE</ThemedText>
                    <ThemedText style={[styles.phone, { color: colors.text }]}>🇮🇳 +91 {phone.slice(0, 5)} {phone.slice(5)}</ThemedText>
                </View>
                <View style={[styles.checkBadge, { backgroundColor: colors.text }]}>
                    <Check size={14} color={colors.background} strokeWidth={3} />
                </View>
            </CredCard>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    label: { fontFamily: FONT_FAMILIES.bold, fontSize: 11, letterSpacing: 1.0, marginBottom: 8 },
    input: { height: 52, borderRadius: RADIUS.input, borderWidth: 1.5, borderBottomWidth: 2.5, paddingHorizontal: 14, fontFamily: FONT_FAMILIES.semiBold, fontSize: 16 },
    verifiedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 },
    phone: { fontFamily: FONT_FAMILIES.bold, fontSize: 16 },
    checkBadge: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    error: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 12.5, marginTop: 6 },
});
