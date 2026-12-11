import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Check, ChevronLeft } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, BentoAuthButton } from '../../components/auth/AuthShell';
import { useVehicles, Vehicle } from '../../context/VehicleContext';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { VehicleFormFields, useVehicleFormState } from '../../components/vehicle/VehicleForm';

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/**
 * Step 4 during Sign-In (`AuthShell`) or normal Bento page when opened in-app (`mode: 'inApp'`).
 */
export default function AddVehicleScreen({ navigation, route }: any) {
    const { colors } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { vehicles, addVehicle, selectVehicle } = useVehicles();
    const inApp = route?.params?.mode === 'inApp';

    const form = useVehicleFormState(null, inApp ? vehicles.length === 0 : true);
    const scrollRef = useRef<any>(null);
    const [keyboardOpen, setKeyboardOpen] = useState(false);

    useEffect(() => {
        if (!inApp) return;
        const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
        const s1 = Keyboard.addListener(showEvt, () => setKeyboardOpen(true));
        const s2 = Keyboard.addListener(hideEvt, () => setKeyboardOpen(false));
        return () => {
            s1.remove();
            s2.remove();
        };
    }, [inApp]);

    const finish = () => {
        form.setRegTouched(true);
        if (!form.valid) return;
        Keyboard.dismiss();
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        const v: Vehicle = {
            id: String(Date.now()),
            nickname: `${form.make} ${form.model}`,
            make: form.make,
            model: form.model,
            year: String(new Date().getFullYear()),
            registrationNumber: form.registrationNumber,
            connectorType: 'CCS2',
            batteryCapacity: form.batteryCapacity,
            maxDcRateKw: form.maxDcRateKw,
            currentBattery: 60,
            estRangeKm: form.range,
            chargeTarget: 80,
            autochargeEnabled: false,
            vidTag: `VID-${form.make.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
            perks: [],
        };
        addVehicle(v, form.isDefault);
        if (form.isDefault) selectVehicle(v.id);
        if (inApp) {
            navigation.goBack();
        } else {
            navigation.reset({ index: 0, routes: [{ name: 'Main', params: { screen: 'Map', params: { showGracePeriod: true } } }] });
        }
    };

    const footerContent = (
        <View style={{ gap: 8 }}>
            {form.footerHint ? (
                <ThemedText style={[styles.footerHint, { color: colors.textMuted }]}>{form.footerHint}</ThemedText>
            ) : null}
            <BentoAuthButton
                title={inApp ? 'Add vehicle' : 'Finish'}
                icon={<Check size={18} color="#FFFFFF" strokeWidth={3} />}
                onPress={finish}
                disabled={!form.valid}
            />
        </View>
    );

    if (inApp) {
        return (
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={[styles.screen, { backgroundColor: colors.background }]}
            >
                <View style={[styles.headerRow, { paddingTop: insets.top + 8 }]}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Back"
                        onPress={() => {
                            tap();
                            navigation.goBack();
                        }}
                        style={({ pressed }) => [
                            styles.navBtn,
                            { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                        ]}
                    >
                        <ChevronLeft size={22} color={colors.text} strokeWidth={2.5} />
                    </Pressable>
                    <ThemedText
                        style={[styles.headerTitle, { color: colors.text }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                    >
                        Add vehicle
                    </ThemedText>
                </View>

                <ScrollView
                    ref={scrollRef}
                    contentContainerStyle={{
                        paddingHorizontal: 14,
                        paddingTop: 6,
                        paddingBottom: keyboardOpen ? 32 : insets.bottom + 120,
                    }}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <VehicleFormFields form={form} scrollRef={scrollRef} />
                </ScrollView>

                {!keyboardOpen ? (
                    <View
                        style={[
                            styles.stickyFooter,
                            {
                                paddingBottom: Math.max(insets.bottom, 14),
                                backgroundColor: colors.background,
                                borderTopColor: colors.border,
                            },
                        ]}
                    >
                        {footerContent}
                    </View>
                ) : null}
            </KeyboardAvoidingView>
        );
    }

    return (
        <AuthShell
            step={4}
            sheetTone="canvas"
            title="Add your car"
            onBack={() => navigation.goBack()}
            scrollRef={scrollRef}
            footer={footerContent}
        >
            <VehicleFormFields form={form} scrollRef={scrollRef} />
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        paddingBottom: 10,
        minHeight: 44,
    },
    navBtn: {
        width: 44,
        height: 44,
        borderRadius: 16,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        flex: 1,
        minWidth: 0,
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 28,
        lineHeight: 34,
        fontWeight: '800',
        letterSpacing: -0.6,
    },
    stickyFooter: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingHorizontal: 16,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    footerHint: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, textAlign: 'left' },
});
