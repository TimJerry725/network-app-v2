import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import { Check } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, IosAuthButton } from '../../components/auth/AuthShell';
import { useVehicles } from '../../context/VehicleContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Step 3: my profile (iOS Inset Grouped list style). */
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

    return (
        <AuthShell
            step={3}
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
            <View style={[styles.grouped, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.row}>
                    <ThemedText style={[styles.rowLabel, { color: colors.text }]}>Name</ThemedText>
                    <TextInput
                        value={name}
                        onChangeText={setName}
                        placeholder="Full name"
                        placeholderTextColor={colors.textSoft}
                        autoCapitalize="words"
                        autoComplete="name"
                        style={[styles.rowInput, { color: colors.text }]}
                        accessibilityLabel="Name"
                    />
                </View>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <View style={styles.row}>
                    <ThemedText style={[styles.rowLabel, { color: colors.text }]}>Email</ThemedText>
                    <TextInput
                        value={email}
                        onChangeText={setEmail}
                        placeholder="you@example.com"
                        placeholderTextColor={colors.textSoft}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoComplete="email"
                        style={[styles.rowInput, { color: colors.text }]}
                        accessibilityLabel="Email address"
                    />
                </View>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <View style={styles.row}>
                    <ThemedText style={[styles.rowLabel, { color: colors.text }]}>Mobile</ThemedText>
                    <ThemedText style={[styles.rowValue, { color: colors.textMuted }]}>+91 {phone.slice(0, 5)} {phone.slice(5)}</ThemedText>
                    <View style={[styles.verifiedBadge, { backgroundColor: 'rgba(52,199,89,0.14)' }]}>
                        <Check size={13} color={colors.success} strokeWidth={3} />
                    </View>
                </View>
            </View>
            {touched && !nameOk ? <ThemedText style={[styles.error, { color: colors.error }]}>Enter your full name</ThemedText> : null}
            {touched && !emailOk ? <ThemedText style={[styles.error, { color: colors.error }]}>Enter a valid email address</ThemedText> : null}
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    grouped: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
    row: { flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingHorizontal: 16 },
    rowLabel: { width: 72, fontSize: 16, fontWeight: '500' },
    rowInput: { flex: 1, fontSize: 16, fontWeight: '500', paddingVertical: 10 },
    rowValue: { flex: 1, fontSize: 16, fontWeight: '500' },
    divider: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
    verifiedBadge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    error: { fontWeight: '500', fontSize: 13, textAlign: 'center' },
});
