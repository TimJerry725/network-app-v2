import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Check } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { ScreenTitle } from '../../components/flat/FlatKit';
import { GlassBackdrop } from '../../components/glass/Glass';
import { AuthShell, IosAuthButton } from '../../components/auth/AuthShell';
import { useVehicleFormState, VehicleFormFields } from '../../components/vehicle/VehicleForm';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useVehicles, Vehicle } from '../../context/VehicleContext';
import { FONT_FAMILIES } from '../../constants/Tokens';

/** Step 4 (onboarding) or normal in-app Add Vehicle screen (Liquid Glass). */
export default function AddVehicleScreen({ navigation, route }: any) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { vehicles, addVehicle, selectVehicle } = useVehicles();
    const inApp = route?.params?.mode === 'inApp';

    const scrollRef = useRef<any>(null);
    const [keyboardOpen, setKeyboardOpen] = useState(false);

    useEffect(() => {
        if (!inApp) return;
        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
        const subShow = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
        const subHide = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
        return () => {
            subShow.remove();
            subHide.remove();
        };
    }, [inApp]);

    const form = useVehicleFormState({
        initialIsDefault: inApp ? vehicles.length === 0 : true,
        scrollRef,
    });

    const finish = () => {
        form.setRegTouched(true);
        if (!form.valid) {
            if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
            return;
        }
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

        const v: Vehicle = {
            id: String(Date.now()),
            nickname: `${form.make} ${form.model}`,
            make: form.make,
            model: form.model,
            year: String(new Date().getFullYear()),
            registrationNumber: form.registrationNumber,
            connectorType: 'CCS2',
            batteryCapacity: form.batteryDisplay,
            maxDcRateKw: form.dcDisplay,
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
            navigation.reset({
                index: 0,
                routes: [{ name: 'Main', params: { screen: 'Map', params: { showGracePeriod: true } } }],
            });
        }
    };

    const footerContent = (
        <View style={styles.footerWrap}>
            {form.footerHint ? (
                <ThemedText style={[styles.footerHint, { color: colors.textMuted }]}>{form.footerHint}</ThemedText>
            ) : null}
            <IosAuthButton
                title={inApp ? 'Add vehicle' : 'Finish'}
                onPress={finish}
                disabled={!form.valid}
                icon={<Check size={18} color="#FFFFFF" strokeWidth={3} />}
            />
        </View>
    );

    if (inApp) {
        return (
            <View style={[styles.inAppRoot, { backgroundColor: colors.background }]}>
                <GlassBackdrop />
                <KeyboardAvoidingView
                    style={styles.flex}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                >
                    <ScrollView
                        ref={scrollRef}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{
                            paddingTop: insets.top + 6,
                            paddingHorizontal: 16,
                            paddingBottom: keyboardOpen ? insets.bottom + 24 : insets.bottom + 124,
                        }}
                    >
                        <ScreenTitle title="Add vehicle" onBack={() => navigation.goBack()} />
                        <View style={styles.topGap} />
                        <VehicleFormFields form={form} defaultLabel="Set as default vehicle" />
                    </ScrollView>
                </KeyboardAvoidingView>

                {!keyboardOpen ? (
                    <View
                        style={[
                            styles.inAppFooter,
                            {
                                paddingBottom: insets.bottom + 12,
                                backgroundColor: isDark ? 'rgba(13,20,38,0.78)' : 'rgba(242,246,255,0.82)',
                                borderTopColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.85)',
                            },
                        ]}
                    >
                        {footerContent}
                    </View>
                ) : null}
            </View>
        );
    }

    return (
        <AuthShell
            step={4}
            title="Add your car"
            onBack={() => navigation.goBack()}
            scrollRef={scrollRef}
            footer={footerContent}
        >
            <VehicleFormFields form={form} />
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    inAppRoot: { flex: 1 },
    topGap: { height: 14 },
    footerWrap: { gap: 8 },
    footerHint: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, textAlign: 'left' },
    inAppFooter: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingHorizontal: 16,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
});
