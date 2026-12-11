import React, { useState } from 'react';
import {
    Alert,
    Image,
    KeyboardAvoidingView,
    Linking,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
    useWindowDimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Pencil, Moon, Sun, LifeBuoy, CreditCard, Heart, Wallet, X, Zap } from '../../components/sf/icons';
import { useAppTheme } from '../../hooks/useAppTheme';
import { ThemedText } from '../../components/ThemedText';
import { TextInput } from '../../components/ThemedTextInput';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { useVehicles } from '../../context/VehicleContext';
import { Chip } from '../../components/stack/StackKit';
import { Divider, HeaderIcon, Row, ScreenTitle, Section, StatGrid, flat } from '../../components/flat/FlatKit';
import { Glass, GlassBackdrop, GlassButton } from '../../components/glass/Glass';
import { formatRupees } from '../../utils/pulse';

const CAR_IMAGE = require('../../../assets/images/profile-car.webp');

export default function ProfileScreen() {
    const { colors, isDark, theme, setTheme } = useAppTheme();
    const { user, updateUser, selectedVehicle, vehicles, selectVehicle, updateVehicle } = useVehicles();
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();

    const [rfidModalOpen, setRfidModalOpen] = useState(false);
    const [rfidDraft, setRfidDraft] = useState(user.rfidTag);

    const car = selectedVehicle ?? vehicles[0] ?? null;
    const tap = () => {
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    };
    const callHelp = () =>
        Alert.alert('24/7 driver help', 'Charger fault, stuck gun, or payment issue? Talk to a person now.', [
            { text: 'Call 1800-419-4747', onPress: () => Linking.openURL('tel:18004194747').catch(() => {}) },
            { text: 'Not now', style: 'cancel' },
        ]);
    const openRfidEditor = () => {
        setRfidDraft(user.rfidTag);
        setRfidModalOpen(true);
    };
    const saveRfid = () => {
        tap();
        updateUser({ rfidTag: rfidDraft.trim() });
        setRfidModalOpen(false);
    };
    const toggleAutocharge = () => {
        tap();
        if (!car) {
            Alert.alert('No vehicle selected', 'Add a vehicle first to enable Autocharge.');
            return;
        }
        updateVehicle(car.id, { autochargeEnabled: !car.autochargeEnabled });
    };
    const imgW = width - 32 - 2;

    return (
        <View style={[flat.screen, { backgroundColor: colors.background }]}>
            <GlassBackdrop />
            <ScrollView contentContainerStyle={{ paddingTop: insets.top + 6, paddingHorizontal: 12, paddingBottom: insets.bottom + 96 }} showsVerticalScrollIndicator={false}>
                <ScreenTitle
                    title="Profile"
                    onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
                    right={
                        <HeaderIcon label="Edit profile" onPress={() => navigation.navigate('EditProfile', { tab: 'profile' })}>
                            <Pencil size={17} color={colors.text} />
                        </HeaderIcon>
                    }
                />

                {/* Who you are */}
                <Glass radius={24} style={styles.glassCard}>
                    <View style={styles.me}>
                        <View style={[styles.avatar, { backgroundColor: '#0B0B0F' }]}>
                            <ThemedText style={styles.avatarText}>{user.fullName.charAt(0)}</ThemedText>
                        </View>
                        <View style={{ flex: 1 }}>
                            <ThemedText style={[styles.name, { color: colors.text }]} numberOfLines={1}>{user.fullName}</ThemedText>
                            <ThemedText style={[flat.caption, { color: colors.textMuted }]} numberOfLines={1}>{user.phone}</ThemedText>
                            <ThemedText style={[flat.caption, { color: colors.textMuted }]} numberOfLines={1}>{user.email}</ThemedText>
                        </View>
                    </View>
                </Glass>

                {/* Your vehicle */}
                <Section title="Your vehicle" action="Manage" onAction={() => navigation.navigate('EditProfile', { tab: 'vehicle' })}>
                    <Glass radius={24} style={styles.glassCardFlush}>
                        <View style={styles.carImageWrap}>
                            <Image source={CAR_IMAGE} style={{ width: imgW, height: imgW * 0.5 }} resizeMode="contain" accessibilityLabel={car ? `${car.make} ${car.model}` : 'Your car'} />
                        </View>
                        <View style={{ padding: 12 }}>
                            <View style={styles.carHead}>
                                <View style={{ flex: 1 }}>
                                    <ThemedText style={[flat.h2, { color: colors.text }]} numberOfLines={1}>
                                        {car ? `${car.make} ${car.model}` : 'No car yet'}
                                    </ThemedText>
                                    <ThemedText style={[flat.caption, { color: colors.textMuted }]}>{car?.registrationNumber ?? 'Add your car to match chargers'}</ThemedText>
                                </View>
                            </View>
                            {car ? (
                                <View style={{ marginTop: 12 }}>
                                    <StatGrid
                                        columns={3}
                                        items={[
                                            { label: 'Range', value: `${car.estRangeKm} km` },
                                            { label: 'Max DC', value: `${car.maxDcRateKw} kW` },
                                            { label: 'Plug', value: car.connectorType },
                                        ]}
                                    />
                                </View>
                            ) : null}
                            {vehicles.length > 1 ? (
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 8 }}>
                                    {vehicles.map((v) => (
                                        <Chip
                                            key={v.id}
                                            label={`${v.make} ${v.model.split(' ')[0]}`}
                                            active={v.id === car?.id}
                                            onPress={() => {
                                                tap();
                                                if (v.id === car?.id) return;
                                                Alert.alert(
                                                    'Change default vehicle?',
                                                    `Set ${v.make} ${v.model} (${v.registrationNumber}) as your default vehicle?`,
                                                    [
                                                        { text: 'Cancel', style: 'cancel' },
                                                        { text: 'Set default', onPress: () => selectVehicle(v.id) },
                                                    ]
                                                );
                                            }}
                                        />
                                    ))}
                                </ScrollView>
                            ) : null}
                        </View>
                    </Glass>
                </Section>

                {/* Dark mode (top), Favourites, RFID & Autocharge (below Favourites), Help, Wallet */}
                <View style={{ marginTop: 12 }}>
                    <Glass radius={24} style={styles.glassCardFlush}>
                        <Toggle
                            icon={theme === 'dark' ? <Moon size={16} color={colors.text} /> : <Sun size={16} color={colors.text} />}
                            title="Dark mode"
                            value={theme === 'dark'}
                            onToggle={() => {
                                tap();
                                setTheme(theme === 'dark' ? 'light' : 'dark');
                            }}
                        />
                        <Divider inset={56} />
                        <Row
                            icon={<Heart size={16} color={colors.text} />}
                            title="Favourites"
                            subtitle="Your favourite stations and trips"
                            onPress={() => navigation.navigate('Favorites')}
                            chevron
                        />
                        <Divider inset={56} />
                        <Row
                            icon={<CreditCard size={16} color={colors.text} />}
                            title="RFID card"
                            subtitle={user.rfidTag ? user.rfidTag : 'Tap to link an RFID card'}
                            onPress={openRfidEditor}
                            chevron
                        />
                        <Divider inset={56} />
                        <Toggle
                            icon={<Zap size={16} color={colors.text} />}
                            title="Autocharge"
                            subtitle={
                                car
                                    ? car.autochargeEnabled
                                        ? `Active · ${car.make} ${car.model}`
                                        : `Enable plug & charge · ${car.make} ${car.model}`
                                    : 'Add a vehicle to enable plug & charge'
                            }
                            value={Boolean(car?.autochargeEnabled)}
                            onToggle={toggleAutocharge}
                        />
                        <Divider inset={56} />
                        <Row icon={<LifeBuoy size={16} color={colors.text} />} title="Help" subtitle="24/7 driver helpline · 1800-419-4747" onPress={callHelp} chevron />
                        <Divider inset={56} />
                        <Row icon={<Wallet size={16} color={colors.text} />} title="Wallet" subtitle={formatRupees(user.walletBalance, 2)} onPress={() => navigation.navigate('Wallet')} chevron />
                    </Glass>
                </View>
            </ScrollView>

            <Modal visible={rfidModalOpen} transparent animationType="slide" onRequestClose={() => setRfidModalOpen(false)}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setRfidModalOpen(false)} />
                    <Glass radius={30} style={[styles.sheet, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
                        <View style={styles.sheetHead}>
                            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>RFID card number</ThemedText>
                            <GlassButton label="Close" size={36} onPress={() => setRfidModalOpen(false)}>
                                <X size={18} color={colors.text} />
                            </GlassButton>
                        </View>
                        <ThemedText style={[flat.caption, { color: colors.textMuted, marginBottom: 12 }]}>
                            Enter the card ID printed on your Iris RFID keyfob or card.
                        </ThemedText>
                        <View
                            style={[
                                styles.rfidInputWrap,
                                {
                                    backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.78)',
                                    borderColor: colors.border,
                                },
                            ]}
                        >
                            <TextInput
                                value={rfidDraft}
                                onChangeText={setRfidDraft}
                                placeholder="IRIS-RFID-7729"
                                placeholderTextColor={colors.textSoft}
                                autoCapitalize="characters"
                                returnKeyType="done"
                                onSubmitEditing={saveRfid}
                                style={[styles.rfidInput, { color: colors.text }]}
                                accessibilityLabel="RFID card number"
                            />
                        </View>
                        <View style={styles.sheetActions}>
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => setRfidModalOpen(false)}
                                style={({ pressed }) => [styles.cancelBtn, { borderColor: colors.border, opacity: pressed ? 0.75 : 1 }]}
                            >
                                <ThemedText style={[styles.cancelText, { color: colors.text }]}>Cancel</ThemedText>
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                onPress={saveRfid}
                                style={({ pressed }) => [{ flex: 1, opacity: pressed ? 0.85 : 1 }]}
                            >
                                <Glass radius={16} interactive tint={colors.primaryStrong} style={styles.saveBtn}>
                                    <ThemedText style={styles.saveText}>Save RFID</ThemedText>
                                </Glass>
                            </Pressable>
                        </View>
                    </Glass>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    );
}

function Toggle({ icon, title, subtitle, value, onToggle }: { icon: React.ReactNode; title: string; subtitle?: string; value: boolean; onToggle: () => void }) {
    const { colors } = useAppTheme();
    return (
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={title} onPress={onToggle} style={styles.toggleRow}>
            <View style={[styles.rowIcon, { backgroundColor: colors.primarySoft }]}>{React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<any>, { color: colors.primary }) : icon}</View>
            <View style={{ flex: 1 }}>
                <ThemedText style={[styles.rowTitle, { color: colors.text }]}>{title}</ThemedText>
                {subtitle ? <ThemedText style={[flat.caption, { color: colors.textMuted }]}>{subtitle}</ThemedText> : null}
            </View>
            <View style={[styles.toggle, { backgroundColor: value ? colors.success : 'rgba(118,118,128,0.3)' }]}>
                <View style={[styles.knob, { backgroundColor: '#FFFFFF', transform: [{ translateX: value ? 20 : 0 }] }]} />
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    glassCard: { padding: 16, marginBottom: 12 },
    glassCardFlush: { marginBottom: 12 },
    me: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    avatar: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 24, color: '#FFFFFF' },
    name: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 24, letterSpacing: -0.6 },
    carImageWrap: { backgroundColor: 'transparent', alignItems: 'center', paddingVertical: 8 },
    carHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    pct: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 26, letterSpacing: -0.8 },
    track: { height: 10, borderRadius: 5, marginTop: 12, marginBottom: 8, justifyContent: 'center' },
    fill: { height: 10, borderRadius: 5 },
    tick: { position: 'absolute', width: 3, height: 18, borderRadius: 2, marginLeft: -1.5 },
    balance: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 34, lineHeight: 42, letterSpacing: -1.2, color: '#0B0B0F', marginVertical: 2.0 },
    toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, minHeight: 56 },
    rowIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    rowTitle: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    toggle: { width: 48, height: 28, borderRadius: 14, padding: 4, justifyContent: 'center' },
    knob: { width: 22, height: 22, borderRadius: 11 },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, padding: 18 },
    sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
    sheetTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 21, fontWeight: '800', letterSpacing: -0.4 },
    rfidInputWrap: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
    rfidInput: { fontFamily: FONT_FAMILIES.bold, fontSize: 16, paddingVertical: 2 },
    sheetActions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
    cancelBtn: { height: 50, paddingHorizontal: 18, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    cancelText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    saveBtn: { height: 50, alignItems: 'center', justifyContent: 'center' },
    saveText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, color: '#FFFFFF' },
});
