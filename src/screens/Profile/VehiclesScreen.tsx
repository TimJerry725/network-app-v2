import React, { useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Car, Check, ChevronLeft, Pencil, Plus, Zap } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { useAppTheme } from '../../hooks/useAppTheme';
import { Vehicle, useVehicles } from '../../context/VehicleContext';
import { BigNumber, Eyebrow, Tile, useBento } from '../../components/bento/Bento';
import { useCarImage } from '../../constants/EvImages';

function tap(style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) {
    if (Platform.OS !== 'web') Haptics.impactAsync(style).catch(() => {});
}

export default function VehiclesScreen({ navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const { vehicles, selectedVehicle, selectVehicle } = useVehicles();
    const blue = useBento('blue');
    const mint = useBento('mint');
    const lilac = useBento('lilac');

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
            {/* Top Bar: Back + Heading + Manage */}
            <View style={[styles.headerRow, { paddingTop: insets.top + 8 }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Back"
                    onPress={() => {
                        tap();
                        navigation.navigate('Map');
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
                    Vehicles
                </ThemedText>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add vehicle"
                    onPress={() => {
                        tap();
                        navigation.navigate('AddVehicle', { mode: 'inApp' });
                    }}
                    style={({ pressed }) => [
                        styles.navBtn,
                        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                    ]}
                >
                    <Plus size={20} color={colors.text} strokeWidth={2.3} />
                </Pressable>
            </View>

            <ScrollView
                contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: insets.bottom + 120 }}
                showsVerticalScrollIndicator={false}
            >
                {/* Default Vehicle Neo-Bento Showcase */}
                {defaultCar ? (
                    <>
                        <View
                            style={[
                                styles.heroCard,
                                { backgroundColor: colors.surface, borderColor: colors.border },
                            ]}
                        >
                            <View style={styles.heroTopRow}>
                                <View style={[styles.defaultBadge, { backgroundColor: mint.bg }]}>
                                    <Check size={12} color={mint.fg} strokeWidth={3} />
                                    <ThemedText style={[styles.defaultBadgeText, { color: mint.fg }]}>
                                        DEFAULT VEHICLE
                                    </ThemedText>
                                </View>
                                <View style={[styles.plugBadge, { backgroundColor: blue.bg }]}>
                                    <Zap size={12} color={blue.fg} fill={blue.fg} />
                                    <ThemedText style={[styles.plugBadgeText, { color: blue.fg }]}>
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
                        </View>

                        {/* 3-Tile Pastel Bento KPI Row */}
                        <View style={styles.bentoStatsRow}>
                            <Tile tone="blue" style={styles.bentoStatTile}>
                                <Eyebrow tone="blue">RANGE</Eyebrow>
                                <View style={{ marginTop: 4 }}>
                                    <BigNumber tone="blue" unit="km" size={24}>
                                        {defaultCar.estRangeKm}
                                    </BigNumber>
                                </View>
                            </Tile>
                            <Tile tone="coral" style={styles.bentoStatTile}>
                                <Eyebrow tone="coral">MAX DC</Eyebrow>
                                <View style={{ marginTop: 4 }}>
                                    <BigNumber tone="coral" unit="kW" size={24}>
                                        {defaultCar.maxDcRateKw}
                                    </BigNumber>
                                </View>
                            </Tile>
                            <Tile tone="mint" style={styles.bentoStatTile}>
                                <Eyebrow tone="mint">BATTERY</Eyebrow>
                                <View style={{ marginTop: 4 }}>
                                    <BigNumber tone="mint" unit="kWh" size={24}>
                                        {defaultCar.batteryCapacity}
                                    </BigNumber>
                                </View>
                            </Tile>
                        </View>
                    </>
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
                    <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={[styles.emptyIconWrap, { backgroundColor: lilac.bg }]}>
                            <Car size={28} color={lilac.fg} />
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
                    </View>
                ) : (
                    vehicles.map((v) => {
                        const isDefault = v.id === defaultCar?.id;
                        return (
                            <View
                                key={v.id}
                                style={[
                                    styles.vehicleCard,
                                    {
                                        backgroundColor: colors.surface,
                                        borderColor: isDefault ? primaryActive : colors.border,
                                        borderWidth: isDefault ? 1.5 : 1,
                                    },
                                ]}
                            >
                                <View style={styles.cardTopRow}>
                                    <View
                                        style={[
                                            styles.cardIconTile,
                                            { backgroundColor: isDefault ? primaryActive : lilac.bg },
                                        ]}
                                    >
                                        <Car size={20} color={isDefault ? '#FFFFFF' : lilac.fg} />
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
                                        <View style={[styles.defaultPill, { backgroundColor: mint.bg }]}>
                                            <Check size={12} color={mint.fg} strokeWidth={3} />
                                            <ThemedText style={[styles.defaultPillText, { color: mint.fg }]}>
                                                Default
                                            </ThemedText>
                                        </View>
                                    ) : null}
                                </View>

                                {/* Sub-tiles matching Bento receipt/session breakdown */}
                                <View style={styles.subTileRow}>
                                    <View style={[styles.subTile, { backgroundColor: colors.background }]}>
                                        <ThemedText style={[styles.subTileLabel, { color: colors.textMuted }]}>PLUG</ThemedText>
                                        <ThemedText style={[styles.subTileVal, { color: colors.text }]}>{v.connectorType}</ThemedText>
                                    </View>
                                    <View style={[styles.subTile, { backgroundColor: colors.background }]}>
                                        <ThemedText style={[styles.subTileLabel, { color: colors.textMuted }]}>MAX DC</ThemedText>
                                        <ThemedText style={[styles.subTileVal, { color: colors.text }]}>{v.maxDcRateKw} kW</ThemedText>
                                    </View>
                                    <View style={[styles.subTile, { backgroundColor: colors.background }]}>
                                        <ThemedText style={[styles.subTileLabel, { color: colors.textMuted }]}>RANGE</ThemedText>
                                        <ThemedText style={[styles.subTileVal, { color: colors.text }]}>{v.estRangeKm} km</ThemedText>
                                    </View>
                                </View>

                                <View style={styles.cardActions}>
                                    {isDefault ? (
                                        <View style={[styles.activeStatusPill, { backgroundColor: mint.bg }]}>
                                            <Check size={14} color={mint.fg} strokeWidth={2.8} />
                                            <ThemedText style={[styles.activeStatusText, { color: mint.fg }]}>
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

                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel={`Edit ${v.make} ${v.model}`}
                                        onPress={() => {
                                            tap();
                                            navigation.navigate('EditProfile', { tab: 'vehicle', vehicleId: v.id });
                                        }}
                                        style={({ pressed }) => [
                                            styles.editIconBtn,
                                            {
                                                backgroundColor: colors.background,
                                                borderColor: colors.border,
                                                opacity: pressed ? 0.75 : 1,
                                            },
                                        ]}
                                    >
                                        <Pencil size={15} color={colors.text} />
                                    </Pressable>
                                </View>
                            </View>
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
                    <View
                        style={[
                            styles.dialogCard,
                            { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}
                    >
                        <View style={[styles.dialogIconWrap, { backgroundColor: lilac.bg }]}>
                            <Car size={22} color={lilac.fg} />
                        </View>
                        <ThemedText style={[styles.dialogTitle, { color: colors.text }]}>
                            Change default vehicle?
                        </ThemedText>
                        <ThemedText style={[styles.dialogBody, { color: colors.textMuted }]}>
                            Set{' '}
                            <ThemedText style={{ fontWeight: '700', color: colors.text }}>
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
                                style={({ pressed }) => [
                                    styles.dialogBtn,
                                    {
                                        backgroundColor: colors.background,
                                        borderColor: colors.border,
                                        borderWidth: 1,
                                        opacity: pressed ? 0.75 : 1,
                                    },
                                ]}
                            >
                                <ThemedText style={[styles.dialogBtnText, { color: colors.text }]}>
                                    Cancel
                                </ThemedText>
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                onPress={confirmSetDefault}
                                style={({ pressed }) => [
                                    styles.dialogBtn,
                                    { backgroundColor: primaryActive, opacity: pressed ? 0.85 : 1 },
                                ]}
                            >
                                <ThemedText style={[styles.dialogBtnText, { color: '#FFFFFF' }]}>
                                    Set as default
                                </ThemedText>
                            </Pressable>
                        </View>
                    </View>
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
    heroCard: { borderRadius: 16, borderWidth: 1, padding: 16, marginTop: 4 },
    heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    defaultBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        height: 28,
        paddingHorizontal: 10,
        borderRadius: 12,
    },
    defaultBadgeText: { fontSize: 11.5, fontWeight: '800', letterSpacing: 0.4 },
    plugBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        height: 28,
        paddingHorizontal: 10,
        borderRadius: 12,
    },
    plugBadgeText: { fontSize: 12, fontWeight: '800' },
    carImageWrap: { alignItems: 'center', paddingVertical: 8 },
    carImageWrapWhite: { marginVertical: 6, backgroundColor: '#FFFFFF', borderRadius: 16, overflow: 'hidden' },
    heroName: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, letterSpacing: -0.5 },
    heroSub: { fontSize: 13.5, fontWeight: '500', marginTop: 2 },
    bentoStatsRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
    bentoStatTile: { flex: 1 },
    sectionHead: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 18,
        marginBottom: 10,
    },
    sectionTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
    sectionAction: { fontSize: 14.5, fontWeight: '700' },
    vehicleCard: { borderRadius: 16, padding: 14, marginBottom: 12 },
    cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    cardIconTile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    cardInfo: { flex: 1, minWidth: 0 },
    cardName: { fontSize: 17, fontWeight: '700' },
    cardReg: { fontSize: 13, fontWeight: '500', marginTop: 2 },
    defaultPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        height: 26,
        paddingHorizontal: 10,
        borderRadius: 12,
    },
    defaultPillText: { fontSize: 12, fontWeight: '800' },
    subTileRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
    subTile: { flex: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
    subTileLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
    subTileVal: { fontSize: 13.5, fontWeight: '800', marginTop: 2 },
    cardActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 12 },
    activeStatusPill: {
        flex: 1,
        height: 40,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    activeStatusText: { fontSize: 13.5, fontWeight: '800' },
    setDefaultBtn: {
        flex: 1,
        height: 40,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 14,
    },
    setDefaultText: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },
    editIconBtn: {
        width: 40,
        height: 40,
        borderRadius: 16,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emptyCard: { borderRadius: 16, borderWidth: 1, padding: 28, alignItems: 'center', gap: 8 },
    emptyIconWrap: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
    emptyTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, fontWeight: '800' },
    emptyBody: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
    emptyBtn: { height: 46, paddingHorizontal: 20, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
    emptyBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
    dialogOverlay: { flex: 1, backgroundColor: 'rgba(11,14,26,0.48)', justifyContent: 'center', padding: 24 },
    dialogCard: { borderRadius: 16, borderWidth: 1, padding: 20, gap: 10 },
    dialogIconWrap: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    dialogTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, lineHeight: 26, fontWeight: '800', letterSpacing: -0.4 },
    dialogBody: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
    dialogActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
    dialogBtn: { flex: 1, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    dialogBtnText: { fontSize: 15, fontWeight: '700' },
});
