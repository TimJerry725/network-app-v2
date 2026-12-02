import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import { ArrowRight, Check } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, BentoAuthButton, authStyles } from '../../components/auth/AuthShell';
import { Eyebrow, Tile, useBento } from '../../components/bento/Bento';
import { useVehicles } from '../../context/VehicleContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Step 3: my profile (name, mobile, email — Neo-Bento). */
export default function ProfileSetupScreen({ navigation, route }: any) {
    const { colors } = useAppTheme();
    const mint = useBento('mint');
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
                <BentoAuthButton
                    title="Save & proceed"
                    icon={<ArrowRight size={18} color="#0B0B0F" strokeWidth={2.5} />}
                    onPress={next}
                    disabled={!valid}
                />
            }
        >
            <Tile tone="white" style={styles.formTile}>
                <Eyebrow tone="white">DRIVER DETAILS</Eyebrow>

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
            </Tile>

            <Tile tone="mint" style={styles.verifiedTile}>
                <View style={styles.verifiedRow}>
                    <View>
                        <Eyebrow tone="mint">VERIFIED MOBILE</Eyebrow>
                        <ThemedText style={[styles.phone, { color: mint.fg }]}>🇮🇳 +91 {phone.slice(0, 5)} {phone.slice(5)}</ThemedText>
                    </View>
                    <View style={[styles.checkBadge, { backgroundColor: mint.chip }]}>
                        <Check size={16} color={mint.fg} strokeWidth={3} />
                    </View>
                </View>
            </Tile>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    formTile: { padding: 16 },
    verifiedTile: { padding: 14 },
    verifiedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    phone: { fontWeight: '800', fontSize: 16, marginTop: 4 },
    checkBadge: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    error: { fontWeight: '600', fontSize: 12.5, marginTop: 6 },
});
