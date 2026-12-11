import React, { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Plus, Trash2, Check } from '../../components/sf/icons';
import { useAppTheme } from '../../hooks/useAppTheme';
import { ThemedText } from '../../components/ThemedText';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { useVehicles, Vehicle } from '../../context/VehicleContext';
import { Chip } from '../../components/stack/StackKit';
import { ScreenTitle } from '../../components/flat/FlatKit';
import { PulseButton } from '../../components/pulse/PulseKit';
import { VehicleFormFields, useVehicleFormState } from '../../components/vehicle/VehicleForm';

function tap(s: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) {
    if (Platform.OS !== 'web') Haptics.impactAsync(s).catch(() => {});
}

function Field({ label, value, onChange, keyboard, upper }: { label: string; value: string; onChange: (t: string) => void; keyboard?: 'default' | 'phone-pad' | 'email-address' | 'decimal-pad' | 'number-pad'; upper?: boolean }) {
    const { colors } = useAppTheme();
    return (
        <View style={[styles.field, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <ThemedText style={[styles.fieldLabel, { color: colors.textMuted }]}>{label}</ThemedText>
            <TextInput
                value={value}
                onChangeText={onChange}
                keyboardType={keyboard ?? 'default'}
                autoCapitalize={upper ? 'characters' : keyboard === 'email-address' ? 'none' : 'words'}
                style={[styles.fieldInput, { color: colors.text }]}
                accessibilityLabel={label}
                placeholderTextColor={colors.textSoft}
            />
        </View>
    );
}

export default function EditProfileScreen() {
    const { colors, isDark } = useAppTheme();
    const navigation = useNavigation<any>();
    const route = useRoute<any>();
    const insets = useSafeAreaInsets();
    const { user, updateUser, deleteAccount, vehicles, updateVehicle, removeVehicle, selectedVehicle, selectVehicle } = useVehicles();
    const scrollRef = useRef<any>(null);

    const tab: 'profile' | 'vehicle' = route.params?.tab === 'vehicle' ? 'vehicle' : 'profile';
    const [fullName, setFullName] = useState(user.fullName);
    const [phone, setPhone] = useState(user.phone);
    const [email, setEmail] = useState(user.email);

    const requestedVehId = route.params?.vehicleId as string | undefined;
    const initialCar = (requestedVehId ? vehicles.find((v) => v.id === requestedVehId) : null) ?? selectedVehicle ?? vehicles[0] ?? null;
    const [vehId, setVehId] = useState<string>(initialCar?.id ?? '1');
    const cur = vehicles.find((v) => v.id === vehId) ?? selectedVehicle ?? vehicles[0] ?? null;

    const form = useVehicleFormState(cur, cur?.id === selectedVehicle?.id);
    const [keyboardOpen, setKeyboardOpen] = useState(false);

    useEffect(() => {
        const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
        const s1 = Keyboard.addListener(showEvt, () => setKeyboardOpen(true));
        const s2 = Keyboard.addListener(hideEvt, () => setKeyboardOpen(false));
        return () => {
            s1.remove();
            s2.remove();
        };
    }, []);

    useEffect(() => {
        if (!cur) return;
        setVehId(cur.id);
        // Keep form synced when route changes to a different vehicle
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [requestedVehId]);

    const load = (v: Vehicle) => {
        tap();
        setVehId(v.id);
        form.loadVehicle(v, v.id === selectedVehicle?.id);
    };

    const handleDefaultToggle = (next: boolean) => {
        if (!next) {
            form.setIsDefault(false);
            return;
        }
        if (cur && cur.id !== selectedVehicle?.id) {
            Alert.alert(
                'Change default vehicle?',
                `Set ${form.make || cur.make} ${form.model || cur.model} as your default vehicle?`,
                [
                    { text: 'Cancel', style: 'cancel' },
                    {
                        text: 'Set as default',
                        onPress: () => form.setIsDefault(true),
                    },
                ]
            );
            return;
        }
        form.setIsDefault(true);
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
        if (tab === 'profile' && !fullName.trim()) {
            Alert.alert('Name needed', 'Please enter your full name.');
            return;
        }
        if (tab === 'vehicle') {
            form.setRegTouched(true);
            if (!form.valid) {
                Alert.alert('Check vehicle details', form.footerHint || 'Select manufacturer, model, and registration number.');
                return;
            }
        }
        Keyboard.dismiss();
        tap(Haptics.ImpactFeedbackStyle.Heavy);
        updateUser({ fullName: fullName.trim() || user.fullName, phone: phone.trim(), email: email.trim() });
        if (vehId && form.valid) {
            updateVehicle(vehId, {
                nickname: `${form.make} ${form.model}`,
                make: form.make,
                model: form.model,
                registrationNumber: form.registrationNumber,
                batteryCapacity: form.batteryCapacity,
                estRangeKm: form.range,
                maxDcRateKw: form.maxDcRateKw,
            });
            if (form.isDefault && vehId !== selectedVehicle?.id) {
                selectVehicle(vehId);
            }
        }
        if (Platform.OS === 'web') navigation.goBack();
        else Alert.alert('Saved', 'Your details are updated.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    };

    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.container, { backgroundColor: colors.background }]}>
            <ScrollView
                ref={scrollRef}
                contentContainerStyle={{
                    paddingTop: insets.top + 6,
                    paddingHorizontal: 14,
                    paddingBottom: keyboardOpen ? 32 : insets.bottom + 120,
                }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <ScreenTitle title={tab === 'profile' ? 'Edit profile' : 'Edit vehicle'} onBack={() => navigation.goBack()} />
                <View style={{ height: 4 }} />

                {tab === 'profile' ? (
                    <>
                        <Field label="Full name" value={fullName} onChange={setFullName} />
                        <Field label="Phone" value={phone} onChange={setPhone} keyboard="phone-pad" />
                        <Field label="Email" value={email} onChange={setEmail} keyboard="email-address" />

                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Delete account"
                            onPress={confirmDeleteAccount}
                            style={({ pressed }) => [
                                styles.deleteBtn,
                                {
                                    backgroundColor: isDark ? 'rgba(229, 57, 53, 0.16)' : 'rgba(229, 57, 53, 0.08)',
                                    borderColor: isDark ? 'rgba(229, 57, 53, 0.38)' : 'rgba(229, 57, 53, 0.25)',
                                    opacity: pressed ? 0.78 : 1,
                                },
                            ]}
                        >
                            <Trash2 size={16} color={colors.error} />
                            <ThemedText style={[styles.deleteBtnText, { color: colors.error }]}>
                                Delete account
                            </ThemedText>
                        </Pressable>
                    </>
                ) : (
                    <>
                        {/* Pick which car to edit */}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
                            {vehicles.map((v) => (
                                <Chip key={v.id} label={`${v.make} ${v.model}`} active={v.id === vehId} onPress={() => load(v)} />
                            ))}
                            <Chip
                                label="Add car"
                                onPress={() => {
                                    tap(Haptics.ImpactFeedbackStyle.Medium);
                                    navigation.navigate('AddVehicle', { mode: 'inApp' });
                                }}
                                icon={<Plus size={14} color={colors.text} />}
                            />
                        </ScrollView>

                        <VehicleFormFields form={form} scrollRef={scrollRef} onRequestDefaultChange={handleDefaultToggle} />

                        <PulseButton
                            title="Remove this car"
                            variant="ghost"
                            size="md"
                            icon={<Trash2 size={15} color={colors.error} />}
                            onPress={remove}
                            style={{ marginTop: 16, borderRadius: 16 }}
                        />
                    </>
                )}
            </ScrollView>

            {!keyboardOpen ? (
                <View style={[styles.saveBar, { paddingBottom: insets.bottom + 12, backgroundColor: colors.background, borderTopColor: colors.border }]}>
                    <PulseButton
                        title="Save changes"
                        icon={<Check size={17} color="#FFFFFF" strokeWidth={3} />}
                        onPress={save}
                        style={{ borderRadius: 16 }}
                    />
                </View>
            ) : null}
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    field: { borderRadius: 16, borderWidth: 0, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, marginTop: 8 },
    fieldLabel: { fontFamily: FONT_FAMILIES.bold, fontSize: 11.5 },
    fieldInput: { fontFamily: FONT_FAMILIES.bold, fontSize: 16, paddingVertical: 4 },
    strip: { gap: 8, paddingVertical: 14 },
    saveBar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
    deleteBtn: { height: 50, borderRadius: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 20 },
    deleteBtnText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
});
