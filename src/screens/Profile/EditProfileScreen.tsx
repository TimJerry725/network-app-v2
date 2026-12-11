import React, { useEffect, useRef, useState } from 'react';
import {
    Alert,
    Keyboard,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInputInstance,
    View,
} from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Check, Plus, Trash2 } from '../../components/sf/icons';
import { useAppTheme } from '../../hooks/useAppTheme';
import { ThemedText } from '../../components/ThemedText';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { useVehicles, Vehicle } from '../../context/VehicleContext';
import { Chip } from '../../components/stack/StackKit';
import { ScreenTitle } from '../../components/flat/FlatKit';
import { PulseButton } from '../../components/pulse/PulseKit';
import { Glass, GlassBackdrop } from '../../components/glass/Glass';
import { AuthClearButton, AuthError, authStyles, useGlassFieldColors } from '../../components/auth/AuthShell';
import { useVehicleFormState, VehicleFormFields } from '../../components/vehicle/VehicleForm';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function tap(s: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) {
    if (Platform.OS !== 'web') Haptics.impactAsync(s).catch(() => {});
}

export default function EditProfileScreen() {
    const { colors, isDark } = useAppTheme();
    const { wellBg, wellBorder } = useGlassFieldColors();
    const navigation = useNavigation<any>();
    const route = useRoute<any>();
    const insets = useSafeAreaInsets();
    const { user, updateUser, deleteAccount, vehicles, updateVehicle, removeVehicle, selectedVehicle, selectVehicle } = useVehicles();

    const tab: 'profile' | 'vehicle' = route.params?.tab === 'vehicle' ? 'vehicle' : 'profile';
    const [fullName, setFullName] = useState(user.fullName);
    const [email, setEmail] = useState(user.email);
    const [focused, setFocused] = useState<'name' | 'email' | null>(null);
    const [touched, setTouched] = useState<{ name: boolean; email: boolean }>({ name: false, email: false });
    const emailRef = useRef<TextInputInstance | null>(null);

    const nameOk = fullName.trim().length >= 2;
    const emailOk = EMAIL_RE.test(email.trim());
    const profileValid = nameOk && emailOk;
    const nameError = touched.name && !nameOk ? 'Enter your full name (at least 2 characters)' : '';
    const emailError = touched.email && !emailOk ? 'Enter a valid email address' : '';
    const fieldBorder = (field: 'name' | 'email', hasError: boolean) =>
        hasError ? colors.error : focused === field ? colors.primary : wellBorder;

    const initialVehId = (route.params?.vehicleId as string | undefined) ?? selectedVehicle?.id ?? vehicles[0]?.id ?? '';
    const [vehId, setVehId] = useState<string>(initialVehId);
    const cur = vehicles.find((v) => v.id === vehId) ?? selectedVehicle ?? vehicles[0] ?? null;

    const scrollRef = useRef<any>(null);
    const [keyboardOpen, setKeyboardOpen] = useState(false);

    useEffect(() => {
        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
        const subShow = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
        const subHide = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
        return () => {
            subShow.remove();
            subHide.remove();
        };
    }, []);

    const form = useVehicleFormState({
        initialVehicle: cur,
        initialIsDefault: !!cur && cur.id === selectedVehicle?.id,
        scrollRef,
    });

    const syncedRouteVehId = useRef<string | undefined>(route.params?.vehicleId as string | undefined);
    useEffect(() => {
        const targetId = route.params?.vehicleId as string | undefined;
        if (!targetId || targetId === syncedRouteVehId.current) return;
        syncedRouteVehId.current = targetId;
        const found = vehicles.find((v) => v.id === targetId);
        if (found) {
            setVehId(found.id);
            form.resetFromVehicle(found, found.id === selectedVehicle?.id);
        }
    }, [route.params?.vehicleId, vehicles, selectedVehicle?.id, form.resetFromVehicle]);

    const load = (v: Vehicle) => {
        tap();
        setVehId(v.id);
        form.resetFromVehicle(v, v.id === selectedVehicle?.id);
    };

    const add = () => {
        tap(Haptics.ImpactFeedbackStyle.Medium);
        navigation.navigate('AddVehicle', { mode: 'inApp' });
    };

    const handleRequestDefaultChange = (next: boolean) => {
        const currentlyDefault = !!cur && cur.id === selectedVehicle?.id;
        if (!next) {
            if (currentlyDefault) {
                Alert.alert(
                    'Default vehicle active',
                    'Select another car and set it as default to change your default vehicle.',
                );
                return;
            }
            form.setIsDefault(false);
            return;
        }
        if (currentlyDefault) {
            form.setIsDefault(true);
            return;
        }
        if (Platform.OS === 'web') {
            form.setIsDefault(true);
            return;
        }
        Alert.alert(
            'Change default vehicle?',
            `Set ${form.make || cur?.make} ${form.model || cur?.model} as your default vehicle?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Set as default',
                    onPress: () => {
                        tap(Haptics.ImpactFeedbackStyle.Medium);
                        form.setIsDefault(true);
                    },
                },
            ],
        );
    };

    const remove = () => {
        if (vehicles.length <= 1) {
            Alert.alert('Keep at least one car', 'You need one car on your profile to match chargers.');
            return;
        }
        Alert.alert('Remove car?', `${cur?.make} ${cur?.model} will be removed from your profile.`, [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Remove',
                style: 'destructive',
                onPress: () => {
                    tap(Haptics.ImpactFeedbackStyle.Heavy);
                    removeVehicle(vehId);
                    const rest = vehicles.filter((v) => v.id !== vehId);
                    if (rest[0]) load(rest[0]);
                },
            },
        ]);
    };

    const confirmDeleteAccount = () => {
        const execute = () => {
            if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
            deleteAccount();
            navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        };
        if (Platform.OS === 'web') {
            execute();
            return;
        }
        Alert.alert(
            'Delete account?',
            'Your profile and saved account session will be removed from this device. This cannot be undone.',
            [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete account', style: 'destructive', onPress: execute },
            ],
        );
    };

    const save = () => {
        if (tab === 'profile') {
            setTouched({ name: true, email: true });
            if (!profileValid) {
                if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
                Alert.alert('Check profile details', nameError || emailError || 'Enter your full name and valid email address.');
                return;
            }
        }
        if (tab === 'vehicle') {
            form.setRegTouched(true);
            if (!form.valid) {
                if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
                Alert.alert(
                    'Incomplete vehicle details',
                    form.plateError || 'Please select make, model, and enter a valid registration number.',
                );
                return;
            }
        }
        Keyboard.dismiss();
        tap(Haptics.ImpactFeedbackStyle.Heavy);
        if (tab === 'profile' || profileValid) {
            updateUser({
                fullName: fullName.trim(),
                email: email.trim(),
            });
        }
        if (vehId && form.valid) {
            updateVehicle(vehId, {
                nickname: `${form.make} ${form.model}`,
                make: form.make,
                model: form.model,
                registrationNumber: form.registrationNumber,
                batteryCapacity: form.batteryDisplay,
                estRangeKm: form.range,
                maxDcRateKw: form.dcDisplay,
            });
            if (form.isDefault && selectedVehicle?.id !== vehId) {
                selectVehicle(vehId);
            }
        }
        if (Platform.OS === 'web') navigation.goBack();
        else Alert.alert('Saved', 'Your details are updated.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.container, { backgroundColor: colors.background }]}
        >
            <GlassBackdrop />
            <ScrollView
                ref={scrollRef}
                contentContainerStyle={{
                    paddingTop: insets.top + 6,
                    paddingHorizontal: 16,
                    paddingBottom: keyboardOpen ? insets.bottom + 24 : insets.bottom + 120,
                }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <ScreenTitle
                    title={tab === 'profile' ? 'Edit profile' : 'Edit vehicle'}
                    onBack={() => navigation.goBack()}
                />
                <View style={{ height: 4 }} />

                {tab === 'profile' ? (
                    <>
                        <Glass radius={24} style={styles.profileGlassCard}>
                            <View>
                                <ThemedText style={[authStyles.label, { color: colors.text, marginTop: 0 }]}>Full name</ThemedText>
                                <View
                                    style={[
                                        styles.inputWell,
                                        {
                                            backgroundColor: wellBg,
                                            borderColor: fieldBorder('name', !!nameError),
                                            borderWidth: focused === 'name' || !!nameError ? 2 : 1.5,
                                        },
                                    ]}
                                >
                                    <TextInput
                                        value={fullName}
                                        onChangeText={setFullName}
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
                                        accessibilityLabel="Full name"
                                    />
                                    {fullName.length > 0 ? (
                                        <AuthClearButton
                                            label="Clear full name"
                                            onPress={() => {
                                                setFullName('');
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
                                            borderColor: fieldBorder('email', !!emailError),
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
                                        onSubmitEditing={save}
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

                            {user.phone ? (
                                <View
                                    accessible
                                    accessibilityLabel={`Verified mobile number ${user.phone}`}
                                    style={[
                                        styles.verifiedRow,
                                        {
                                            backgroundColor: isDark ? 'rgba(111,190,68,0.18)' : 'rgba(111,190,68,0.14)',
                                            borderColor: isDark ? 'rgba(130,209,86,0.34)' : 'rgba(47,110,17,0.28)',
                                        },
                                    ]}
                                >
                                    <ThemedText style={[styles.verifiedPhone, { color: colors.text }]}>🇮🇳 {user.phone}</ThemedText>
                                    <View style={styles.verifiedTag}>
                                        <Check size={14} color={colors.success} strokeWidth={3} />
                                        <ThemedText style={[styles.verifiedText, { color: colors.success }]}>Verified</ThemedText>
                                    </View>
                                </View>
                            ) : null}
                        </Glass>

                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Delete account"
                            onPress={confirmDeleteAccount}
                            style={({ pressed }) => [{ marginTop: 20, opacity: pressed ? 0.78 : 1 }]}
                        >
                            <Glass
                                radius={16}
                                interactive
                                tint={isDark ? 'rgba(229, 57, 53, 0.22)' : 'rgba(229, 57, 53, 0.12)'}
                                style={styles.deleteBtn}
                            >
                                <Trash2 size={16} color={colors.error} />
                                <ThemedText style={[styles.deleteBtnText, { color: colors.error }]}>
                                    Delete account
                                </ThemedText>
                            </Glass>
                        </Pressable>
                    </>
                ) : (
                    <>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.strip}
                        >
                            {vehicles.map((v) => (
                                <Chip
                                    key={v.id}
                                    label={`${v.make} ${v.model}`}
                                    active={v.id === vehId}
                                    onPress={() => load(v)}
                                />
                            ))}
                            <Chip label="Add car" onPress={add} icon={<Plus size={14} color={colors.text} />} />
                        </ScrollView>

                        <VehicleFormFields
                            form={form}
                            defaultLabel="Default vehicle"
                            onRequestDefaultChange={handleRequestDefaultChange}
                        />

                        <PulseButton
                            title="Remove this car"
                            variant="ghost"
                            size="md"
                            icon={<Trash2 size={15} color={colors.error} />}
                            onPress={remove}
                            style={{ marginTop: 18 }}
                        />
                    </>
                )}
            </ScrollView>

            {!keyboardOpen ? (
                <View
                    style={[
                        styles.saveBar,
                        {
                            paddingBottom: insets.bottom + 12,
                            backgroundColor: isDark ? 'rgba(13,20,38,0.78)' : 'rgba(242,246,255,0.82)',
                            borderTopColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.85)',
                        },
                    ]}
                >
                    <Pressable
                        accessibilityRole="button"
                        onPress={save}
                        style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}
                    >
                        <Glass radius={26} interactive tint={colors.primaryStrong} style={styles.saveGlassBtn}>
                            <Check size={17} color="#FFFFFF" strokeWidth={3} />
                            <ThemedText style={styles.saveGlassText}>Save changes</ThemedText>
                        </Glass>
                    </Pressable>
                </View>
            ) : null}
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    profileGlassCard: { padding: 18, marginTop: 10 },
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
        marginTop: 6,
    },
    verifiedPhone: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
    verifiedTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    verifiedText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13 },
    strip: { gap: 8, paddingVertical: 14 },
    saveBar: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingHorizontal: 16,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    saveGlassBtn: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    saveGlassText: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 16, color: '#FFFFFF' },
    deleteBtn: { height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    deleteBtnText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
});
