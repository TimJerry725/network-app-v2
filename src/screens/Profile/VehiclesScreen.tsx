import React, { useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Car, Check, ChevronLeft, Pencil, Plus, Zap } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { useAppTheme } from '../../hooks/useAppTheme';
import { Vehicle, useVehicles } from '../../context/VehicleContext';
import { Glass, GlassBackdrop, GlassButton } from '../../components/glass/Glass';
import { StatGrid } from '../../components/flat/FlatKit';
import { useCarImage } from '../../constants/EvImages';

function tap(style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) {
    if (Platform.OS !== 'web') Haptics.impactAsync(style).catch(() => {});
}

export default function VehiclesScreen({ navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const { vehicles, selectedVehicle, selectVehicle } = useVehicles();

    const [pendingDefault, setPendingDefault] = useState<Vehicle | null>(null);

    const defaultCar = selectedVehicle ?? vehicles[0] ?? null;
    const defaultCarImg = useCarImage(defaultCar?.make, defaultCar?.model, defaultCar?.year);
    const imgW = width - 64;
    const primaryActive = isDark ? colors.primaryStrong : colors.primary;

    const handleRequestDefault = (v: Vehicle) => {
        if (v.id === defaultCar?.id) return;
        tap();
        setPendingDefault(v);
    };

    const confirmSetDefault = () => {
        if (!pendingDefault) return;
        tap(Haptics.ImpactFeedbackStyle.Medium);
        selectVehicle(pendingDefault.id);
        setPendingDefault(null);
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <GlassBackdrop />

            {/* Top Bar: Back + Heading + Manage */}
            <View style={[styles.headerRow, { paddingTop: insets.top + 8 }]}>
                <GlassButton label="Back" size={44} onPress={() => navigation.navigate('Map')}>
                    <ChevronLeft size={22} color={colors.text} strokeWidth={2.5} />
                </GlassButton>

                <ThemedText
                    style={[styles.headerTitle, { color: colors.text }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                >
                    Vehicles
                </ThemedText>

                <GlassButton
                    label="Add vehicle"
                    size={44}
                    onPress={() => {
                        tap();
                        navigation.navigate('AddVehicle', { mode: 'inApp' });
                    }}
                >
                    <Plus size={20} color={colors.text} strokeWidth={2.3} />
                </GlassButton>
            </View>

            <ScrollView
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 120 }}
                showsVerticalScrollIndicator={false}
            >
                {/* Default Vehicle Showcase Card */}
                {defaultCar ? (
                    <Glass radius={26} style={styles.heroCard}>
                        <View style={styles.heroTopRow}>
                            <View style={[styles.defaultBadge, { backgroundColor: colors.secondarySoft }]}>
                                <Check size={12} color={colors.success} strokeWidth={3} />
                                <ThemedText style={[styles.defaultBadgeText, { color: colors.success }]}>
                                    Default vehicle
                                </ThemedText>
                            </View>
                            <View style={[styles.plugBadge, { backgroundColor: colors.primarySoft }]}>
                                <Zap size={12} color={colors.primary} fill={colors.primary} />
                                <ThemedText style={[styles.plugBadgeText, { color: colors.primary }]}>
                                    {defaultCar.connectorType}
                                </ThemedText>
                            </View>
                        </View>

                        <View style={[styles.carImageWrap, defaultCarImg.hasWhiteBackground && styles.carImageWrapWhite]}>
                            <Image
                                source={defaultCarImg.source}
                                onError={defaultCarImg.onError}
                                style={{ width: imgW, height: imgW * 0.44 }}
                                resizeMode="contain"
                                accessibilityLabel={
                                    defaultCarImg.isPlaceholder
                                        ? `${defaultCar.make} ${defaultCar.model} placeholder image`
                                        : `${defaultCar.make} ${defaultCar.model}`
                                }
                            />
                        </View>

                        <ThemedText style={[styles.heroName, { color: colors.text }]} numberOfLines={1}>
                            {defaultCar.make} {defaultCar.model}
                        </ThemedText>
                        <ThemedText style={[styles.heroSub, { color: colors.textMuted }]} numberOfLines={1}>
                            {defaultCar.registrationNumber} · {defaultCar.year}
                        </ThemedText>

                        <View style={{ marginTop: 14 }}>
                            <StatGrid
                                columns={3}
                                items={[
                                    { label: 'Range', value: `${defaultCar.estRangeKm} km` },
                                    { label: 'Max DC', value: `${defaultCar.maxDcRateKw} kW` },
                                    { label: 'Battery', value: `${defaultCar.batteryCapacity} kWh` },
                                ]}
                            />
                        </View>
                    </Glass>
                ) : null}

                {/* My Vehicles List */}
                <View style={styles.sectionHead}>
                    <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
                        My vehicles · {vehicles.length}
                    </ThemedText>
                    <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                            tap();
                            navigation.navigate('EditProfile', { tab: 'vehicle' });
                        }}
                        hitSlop={8}
                    >
                        <ThemedText style={[styles.sectionAction, { color: colors.primary }]}>Edit</ThemedText>
                    </Pressable>
                </View>

                {vehicles.length === 0 ? (
                    <Glass radius={24} style={styles.emptyCard}>
                        <View style={[styles.emptyIconWrap, { backgroundColor: colors.primarySoft }]}>
                            <Car size={28} color={colors.primary} />
                        </View>
                        <ThemedText style={[styles.emptyTitle, { color: colors.text }]}>No vehicles added yet</ThemedText>
                        <ThemedText style={[styles.emptyBody, { color: colors.textMuted }]}>
                            Add your EV to filter compatible plugs and estimate trip range automatically.
                        </ThemedText>
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => navigation.navigate('AddVehicle', { mode: 'inApp' })}
                            style={[styles.emptyBtn, { backgroundColor: primaryActive }]}
                        >
                            <ThemedText style={styles.emptyBtnText}>Add vehicle</ThemedText>
                        </Pressable>
                    </Glass>
                ) : (
                    vehicles.map((v) => {
                        const isDefault = v.id === defaultCar?.id;
                        return (
                            <Glass
                                key={v.id}
                                radius={24}
                                style={[
                                    styles.vehicleCard,
                                    isDefault && {
                                        borderWidth: 1.5,
                                        borderColor: primaryActive,
                                    },
                                ]}
                            >
                                <View style={styles.cardTopRow}>
                                    <View
                                        style={[
                                            styles.cardIconTile,
                                            { backgroundColor: isDefault ? primaryActive : colors.primarySoft },
                                        ]}
                                    >
                                        <Car size={20} color={isDefault ? '#FFFFFF' : colors.primary} />
                                    </View>

                                    <View style={styles.cardInfo}>
                                        <ThemedText style={[styles.cardName, { color: colors.text }]} numberOfLines={1}>
                                            {v.make} {v.model}
                                        </ThemedText>
                                        <ThemedText style={[styles.cardReg, { color: colors.textMuted }]} numberOfLines={1}>
                                            {v.registrationNumber} · {v.year}
                                        </ThemedText>
                                    </View>

                                    {isDefault ? (
                                        <View style={[styles.defaultPill, { backgroundColor: colors.secondarySoft }]}>
                                            <Check size={12} color={colors.success} strokeWidth={3} />
                                            <ThemedText style={[styles.defaultPillText, { color: colors.success }]}>
                                                Default
                                            </ThemedText>
                                        </View>
                                    ) : null}
                                </View>

                                <View style={styles.specPills}>
                                    {[
                                        v.connectorType,
                                        `Up to ${v.maxDcRateKw} kW`,
                                        `${v.estRangeKm} km`,
                                        `${v.batteryCapacity} kWh`,
                                    ].map((txt) => (
                                        <View
                                            key={txt}
                                            style={[
                                                styles.specChip,
                                                {
                                                    backgroundColor: isDark
                                                        ? 'rgba(255,255,255,0.08)'
                                                        : 'rgba(255,255,255,0.62)',
                                                },
                                            ]}
                                        >
                                            <ThemedText style={[styles.specChipText, { color: colors.textMuted }]}>
                                                {txt}
                                            </ThemedText>
                                        </View>
                                    ))}
                                </View>

                                <View style={[styles.cardDivider, { backgroundColor: colors.border }]} />

                                <View style={styles.cardActions}>
                                    {isDefault ? (
                                        <View
                                            style={[
                                                styles.activeStatusPill,
                                                { backgroundColor: colors.secondarySoft },
                                            ]}
                                        >
                                            <Check size={14} color={colors.success} strokeWidth={2.8} />
                                            <ThemedText style={[styles.activeStatusText, { color: colors.success }]}>
                                                Current default vehicle
                                            </ThemedText>
                                        </View>
                                    ) : (
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel={`Set ${v.make} ${v.model} as default`}
                                            onPress={() => handleRequestDefault(v)}
                                            style={({ pressed }) => [
                                                styles.setDefaultBtn,
                                                {
                                                    backgroundColor: primaryActive,
                                                    opacity: pressed ? 0.85 : 1,
                                                },
                                            ]}
                                        >
                                            <ThemedText style={styles.setDefaultText}>Set as default</ThemedText>
                                        </Pressable>
                                    )}

                                    <GlassButton
                                        label={`Edit ${v.make} ${v.model}`}
                                        size={38}
                                        onPress={() => {
                                            tap();
                                            navigation.navigate('EditProfile', { tab: 'vehicle', vehicleId: v.id });
                                        }}
                                    >
                                        <Pencil size={15} color={colors.text} />
                                    </GlassButton>
                                </View>
                            </Glass>
                        );
                    })
                )}
            </ScrollView>

            {/* Default Vehicle Change Confirmation Dialog */}
            <Modal
                visible={!!pendingDefault}
                transparent
                animationType="fade"
                onRequestClose={() => setPendingDefault(null)}
            >
                <View style={styles.dialogOverlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setPendingDefault(null)} />
                    <Glass radius={28} style={styles.dialogCard}>
                        <View style={[styles.dialogIconWrap, { backgroundColor: colors.primarySoft }]}>
                            <Car size={22} color={colors.primary} />
                        </View>
                        <ThemedText style={[styles.dialogTitle, { color: colors.text }]}>
                            Change default vehicle?
                        </ThemedText>
                        <ThemedText style={[styles.dialogBody, { color: colors.textMuted }]}>
                            Set{' '}
                            <ThemedText style={{ fontFamily: FONT_FAMILIES.bold, color: colors.text }}>
                                {pendingDefault?.make} {pendingDefault?.model}
                            </ThemedText>{' '}
                            ({pendingDefault?.registrationNumber}) as your default vehicle?
                            {defaultCar
                                ? ` Compatible chargers, route range, and Smart Charging will switch from ${defaultCar.make} ${defaultCar.model}.`
                                : ''}
                        </ThemedText>
                        <View style={styles.dialogActions}>
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => {
                                    tap();
                                    setPendingDefault(null);
                                }}
                                style={({ pressed }) => [{ flex: 1, opacity: pressed ? 0.8 : 1 }]}
                            >
                                <Glass radius={16} interactive style={styles.dialogBtn}>
                                    <ThemedText style={[styles.dialogBtnText, { color: colors.text }]}>
                                        Cancel
                                    </ThemedText>
                                </Glass>
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                onPress={confirmSetDefault}
                                style={({ pressed }) => [
                                    styles.dialogBtn,
                                    { flex: 1, backgroundColor: primaryActive, opacity: pressed ? 0.85 : 1 },
                                ]}
                            >
                                <ThemedText style={[styles.dialogBtnText, { color: '#FFFFFF' }]}>
                                    Set as default
                                </ThemedText>
                            </Pressable>
                        </View>
                    </Glass>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 16,
        paddingBottom: 10,
        minHeight: 44,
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
    heroCard: { padding: 16, marginTop: 4 },
    heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    defaultBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        height: 28,
        paddingHorizontal: 10,
        borderRadius: 14,
    },
    defaultBadgeText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12, fontWeight: '700' },
    plugBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        height: 28,
        paddingHorizontal: 10,
        borderRadius: 14,
    },
    plugBadgeText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12, fontWeight: '700' },
    carImageWrap: { alignItems: 'center', paddingVertical: 8 },
    carImageWrapWhite: { marginVertical: 6, backgroundColor: '#FFFFFF', borderRadius: 18, overflow: 'hidden' },
    heroName: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, letterSpacing: -0.5 },
    heroSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 13.5, marginTop: 2 },
    sectionHead: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 20,
        marginBottom: 10,
    },
    sectionTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
    sectionAction: { fontFamily: FONT_FAMILIES.bold, fontSize: 14.5, fontWeight: '700' },
    vehicleCard: { padding: 16, marginBottom: 12 },
    cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    cardIconTile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    cardInfo: { flex: 1, minWidth: 0 },
    cardName: { fontFamily: FONT_FAMILIES.bold, fontSize: 17, fontWeight: '700' },
    cardReg: { fontFamily: FONT_FAMILIES.medium, fontSize: 13, marginTop: 2 },
    defaultPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        height: 26,
        paddingHorizontal: 10,
        borderRadius: 13,
    },
    defaultPillText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12, fontWeight: '700' },
    specPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
    specChip: { height: 28, paddingHorizontal: 10, borderRadius: 12, justifyContent: 'center' },
    specChipText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 12, fontWeight: '600' },
    cardDivider: { height: StyleSheet.hairlineWidth, marginVertical: 12 },
    cardActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    activeStatusPill: {
        flex: 1,
        height: 38,
        borderRadius: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    activeStatusText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13.5, fontWeight: '700' },
    setDefaultBtn: {
        flex: 1,
        height: 38,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 14,
    },
    setDefaultText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },
    emptyCard: { padding: 28, alignItems: 'center', gap: 8 },
    emptyIconWrap: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
    emptyTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, fontWeight: '800' },
    emptyBody: { fontFamily: FONT_FAMILIES.medium, fontSize: 14, textAlign: 'center', lineHeight: 20 },
    emptyBtn: { height: 46, paddingHorizontal: 20, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
    emptyBtnText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
    dialogOverlay: { flex: 1, backgroundColor: 'rgba(11,14,26,0.48)', justifyContent: 'center', padding: 24 },
    dialogCard: { borderRadius: 28, padding: 20, gap: 10 },
    dialogIconWrap: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    dialogTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, lineHeight: 26, fontWeight: '800', letterSpacing: -0.4 },
    dialogBody: { fontFamily: FONT_FAMILIES.medium, fontSize: 14, lineHeight: 20, fontWeight: '500' },
    dialogActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
    dialogBtn: { height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    dialogBtnText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontWeight: '700' },
});
