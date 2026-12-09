import React, { useRef, useState } from 'react';
import { Keyboard, StyleSheet, TextInputInstance, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import { Check } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthClearButton, AuthError, AuthShell, BentoAuthButton, authStyles, useAuthFieldColors } from '../../components/auth/AuthShell';
import { useVehicles } from '../../context/VehicleContext';
import { FONT_FAMILIES } from '../../constants/Tokens';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Step 3: my profile (name, mobile, email — Neo-Bento). */
export default function ProfileSetupScreen({ navigation, route }: any) {
    const { colors, isDark } = useAppTheme();
    const { fieldBg, fieldBorder } = useAuthFieldColors();
    const { updateUser } = useVehicles();
    const phone: string = route.params?.phone ?? '';

    const [name, setName] = useState('Timothy Jerald');
    const [email, setEmail] = useState('tim@steam-a.com');
    const [focused, setFocused] = useState<'name' | 'email' | null>(null);
    const [touched, setTouched] = useState({ name: false, email: false });
    const emailRef = useRef<TextInputInstance>(null);

    const nameOk = name.trim().length >= 2;
    const emailOk = EMAIL_RE.test(email.trim());
    const valid = nameOk && emailOk;

    const nameErr = touched.name && !nameOk ? 'Enter your full name (at least 2 characters)' : '';
    const emailErr = touched.email && !emailOk ? 'Enter a valid email address' : '';

    const next = () => {
        setTouched({ name: true, email: true });
        if (!valid) return;
        Keyboard.dismiss();
        updateUser({
            fullName: name.trim(),
            email: email.trim(),
            ...(phone.length === 10 ? { phone: `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` } : {}),
        });
        navigation.navigate('AddVehicle');
    };

    const border = (field: 'name' | 'email', err: string) =>
        err ? colors.error : focused === field ? colors.primary : fieldBorder;

    return (
        <AuthShell
            step={3}
            title="Create your profile"
            onBack={() => navigation.goBack()}
        >
            <View>
                <ThemedText style={[authStyles.label, { color: colors.text, marginTop: 0 }]}>Full name</ThemedText>
                <View style={[styles.inputWrap, { backgroundColor: fieldBg, borderColor: border('name', nameErr) }]}>
                    <TextInput
                        value={name}
                        onChangeText={setName}
                        onFocus={() => setFocused('name')}
                        onBlur={() => {
                            setFocused((f) => (f === 'name' ? null : f));
                            setTouched((t) => ({ ...t, name: true }));
                        }}
                        placeholder="Enter your full name"
                        placeholderTextColor={colors.textSoft}
                        autoCapitalize="words"
                        autoComplete="name"
                        returnKeyType="next"
                        blurOnSubmit={false}
                        onSubmitEditing={() => emailRef.current?.focus()}
                        style={[styles.fieldInput, { color: colors.text }]}
                        accessibilityLabel="Full name"
                    />
                    {name.length > 0 ? (
                        <AuthClearButton label="Clear full name" onPress={() => setName('')} />
                    ) : null}
                </View>
                <AuthError message={nameErr} />

                <ThemedText style={[authStyles.label, { color: colors.text }]}>Email address</ThemedText>
                <View style={[styles.inputWrap, { backgroundColor: fieldBg, borderColor: border('email', emailErr) }]}>
                    <TextInput
                        ref={emailRef}
                        value={email}
                        onChangeText={setEmail}
                        onFocus={() => setFocused('email')}
                        onBlur={() => {
                            setFocused((f) => (f === 'email' ? null : f));
                            setTouched((t) => ({ ...t, email: true }));
                        }}
                        placeholder="you@example.com"
                        placeholderTextColor={colors.textSoft}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoComplete="email"
                        returnKeyType="done"
                        onSubmitEditing={() => (valid ? next() : Keyboard.dismiss())}
                        style={[styles.fieldInput, { color: colors.text }]}
                        accessibilityLabel="Email address"
                    />
                    {email.length > 0 ? (
                        <AuthClearButton label="Clear email address" onPress={() => setEmail('')} />
                    ) : null}
                </View>
                <AuthError message={emailErr} />
            </View>

            {phone.length === 10 ? (
                <View
                    accessible
                    accessibilityLabel={`Verified mobile number +91 ${phone.slice(0, 5)} ${phone.slice(5)}`}
                    style={[
                        styles.verifiedPill,
                        {
                            backgroundColor: isDark ? 'rgba(111,190,68,0.16)' : 'rgba(111,190,68,0.14)',
                            borderColor: isDark ? 'rgba(111,190,68,0.34)' : 'rgba(111,190,68,0.35)',
                        },
                    ]}
                >
                    <ThemedText style={[styles.phone, { color: colors.text }]}>
                        🇮🇳 +91 {phone.slice(0, 5)} {phone.slice(5)}
                    </ThemedText>
                    <View style={styles.verifiedTag}>
                        <Check size={14} color={colors.success} strokeWidth={3} />
                        <ThemedText style={[styles.verifiedText, { color: colors.success }]}>Verified</ThemedText>
                    </View>
                </View>
            ) : null}

            <BentoAuthButton
                title="Save & proceed"
                onPress={next}
                disabled={!valid}
            />
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    inputWrap: {
        height: 52,
        borderRadius: 16,
        borderWidth: 1.2,
        paddingLeft: 14,
        paddingRight: 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    fieldInput: { flex: 1, height: '100%', fontFamily: FONT_FAMILIES.semiBold, fontSize: 16 },
    verifiedPill: { height: 48, borderRadius: 16, borderWidth: 1, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    phone: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    verifiedTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    verifiedText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13 },
});
