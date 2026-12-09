import React, { useRef, useState } from 'react';
import { Platform, StyleSheet, TextInputInstance, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { Check } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import {
    AuthClearButton,
    AuthError,
    AuthShell,
    IosAuthButton,
    authStyles,
    useGlassFieldColors,
} from '../../components/auth/AuthShell';
import { Glass } from '../../components/glass/Glass';
import { useVehicles } from '../../context/VehicleContext';
import { FONT_FAMILIES } from '../../constants/Tokens';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Step 3: driver profile setup (Liquid Glass + Hydra branding). */
export default function ProfileSetupScreen({ navigation, route }: any) {
    const { colors, isDark } = useAppTheme();
    const { wellBg, wellBorder } = useGlassFieldColors();
    const { updateUser } = useVehicles();
    const phone: string = route.params?.phone ?? '';

    const [name, setName] = useState('Timothy Jerald');
    const [email, setEmail] = useState('tim@steam-a.com');
    const [focused, setFocused] = useState<'name' | 'email' | null>(null);
    const [touched, setTouched] = useState<{ name: boolean; email: boolean }>({ name: false, email: false });
    const emailRef = useRef<TextInputInstance | null>(null);

    const nameOk = name.trim().length >= 2;
    const emailOk = EMAIL_RE.test(email.trim());
    const valid = nameOk && emailOk;

    const nameError = touched.name && !nameOk ? 'Enter your full name (at least 2 characters)' : '';
    const emailError = touched.email && !emailOk ? 'Enter a valid email address' : '';

    const fullPhone = phone.length === 10 ? `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` : `+91 ${phone}`;

    const next = () => {
        setTouched({ name: true, email: true });
        if (!valid) {
            if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
            return;
        }
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        updateUser({ fullName: name.trim(), email: email.trim(), phone: fullPhone });
        navigation.navigate('AddVehicle');
    };

    const border = (field: 'name' | 'email', hasError: boolean) =>
        hasError ? colors.error : focused === field ? colors.primary : wellBorder;

    return (
        <AuthShell
            step={3}
            title="Create your profile"
            onBack={() => navigation.goBack()}
        >
            <Glass radius={24} style={authStyles.glassCard}>
                <View>
                    <ThemedText style={[authStyles.label, { color: colors.text, marginTop: 0 }]}>Full name</ThemedText>
                    <View
                        style={[
                            styles.inputWell,
                            {
                                backgroundColor: wellBg,
                                borderColor: border('name', !!nameError),
                                borderWidth: focused === 'name' || !!nameError ? 2 : 1.5,
                            },
                        ]}
                    >
                        <TextInput
                            value={name}
                            onChangeText={setName}
                            onFocus={() => setFocused('name')}
                            onBlur={() => {
                                setFocused((f) => (f === 'name' ? null : f));
                                setTouched((t) => ({ ...t, name: true }));
                            }}
                            onSubmitEditing={() => emailRef.current?.focus()}
                            returnKeyType="next"
                            placeholder="Full name"
                            placeholderTextColor={colors.textSoft}
                            autoCapitalize="words"
                            autoComplete="name"
                            style={[styles.input, { color: colors.text }]}
                            accessibilityLabel="Name"
                        />
                        {name.length > 0 ? (
                            <AuthClearButton
                                label="Clear full name"
                                onPress={() => {
                                    setName('');
                                    setTouched((t) => ({ ...t, name: true }));
                                }}
                            />
                        ) : null}
                    </View>
                    <AuthError message={nameError} />

                    <ThemedText style={[authStyles.label, { color: colors.text }]}>Email address</ThemedText>
                    <View
                        style={[
                            styles.inputWell,
                            {
                                backgroundColor: wellBg,
                                borderColor: border('email', !!emailError),
                                borderWidth: focused === 'email' || !!emailError ? 2 : 1.5,
                            },
                        ]}
                    >
                        <TextInput
                            ref={emailRef}
                            value={email}
                            onChangeText={setEmail}
                            onFocus={() => setFocused('email')}
                            onBlur={() => {
                                setFocused((f) => (f === 'email' ? null : f));
                                setTouched((t) => ({ ...t, email: true }));
                            }}
                            onSubmitEditing={next}
                            returnKeyType="done"
                            placeholder="you@example.com"
                            placeholderTextColor={colors.textSoft}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoComplete="email"
                            style={[styles.input, { color: colors.text }]}
                            accessibilityLabel="Email address"
                        />
                        {email.length > 0 ? (
                            <AuthClearButton
                                label="Clear email address"
                                onPress={() => {
                                    setEmail('');
                                    setTouched((t) => ({ ...t, email: true }));
                                }}
                            />
                        ) : null}
                    </View>
                    <AuthError message={emailError} />
                </View>

                <View
                    style={[
                        styles.verifiedRow,
                        {
                            backgroundColor: isDark ? 'rgba(111,190,68,0.18)' : 'rgba(111,190,68,0.14)',
                            borderColor: isDark ? 'rgba(130,209,86,0.34)' : 'rgba(47,110,17,0.28)',
                        },
                    ]}
                >
                    <ThemedText style={[styles.phone, { color: colors.text }]}>🇮🇳 {fullPhone}</ThemedText>
                    <View style={styles.verifiedTag}>
                        <Check size={14} color={colors.success} strokeWidth={3} />
                        <ThemedText style={[styles.verifiedText, { color: colors.success }]}>Verified</ThemedText>
                    </View>
                </View>

                <View style={{ marginTop: 4 }}>
                    <IosAuthButton
                        title="Save & proceed"
                        onPress={next}
                        disabled={!valid}
                    />
                </View>
            </Glass>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    inputWell: {
        height: 52,
        borderRadius: 14,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 14,
        paddingRight: 8,
    },
    input: { flex: 1, fontFamily: FONT_FAMILIES.semiBold, fontSize: 16 },
    verifiedRow: {
        height: 48,
        borderRadius: 14,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
    },
    phone: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
    verifiedTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    verifiedText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13 },
});
