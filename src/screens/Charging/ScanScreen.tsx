import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInputInstance, View, useWindowDimensions } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { X, Flashlight, FlashlightOff, Keyboard, Plug, CircleCheck, ScanLine, ChevronLeft, ChevronRight, Camera as CameraIcon } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useVehicles } from '../../context/VehicleContext';
import { useIndiaChargingStations } from '../../hooks/useIndiaChargingStations';
import { MOCK_STATIONS, Station, findStationByConnector, getRecommendedConnector, getStationById, isConnectorCompatible } from '../../constants/Stations';
import { stationService } from '../../services/api/stationService';
import { Glass, GlassButton } from '../../components/glass/Glass';
import { allInPrice, formatRupees } from '../../utils/pulse';

function tap(style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) {
    if (Platform.OS !== 'web') Haptics.impactAsync(style).catch(() => {});
}

/** Scan (iOS 27 design): dark camera with blue brackets, charger ID with GO, connector sheet. */
export default function ScanScreen({ navigation, route }: any) {
    const { colors } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { width, height } = useWindowDimensions();
    const { selectedVehicle } = useVehicles();
    const { stations: allStations } = useIndiaChargingStations();
    const [permission, requestPermission] = useCameraPermissions();

    const inTab = navigation.getState?.()?.type === 'tab';
    const [torch, setTorch] = useState(false);
    const [scanned, setScanned] = useState(false);
    const [code, setCode] = useState<string>(route.params?.connectorId ?? '');
    const codeRef = useRef<TextInputInstance>(null);

    const pre = getStationById(route.params?.stationId);
    const preMatch = findStationByConnector(route.params?.connectorId);
    const preStation = pre ?? preMatch?.station;

    const stationsList = useMemo(() => {
        const pool = allStations?.length ? allStations : MOCK_STATIONS;
        const sorted = [...pool].sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
        return preStation && !sorted.some((s) => s.id === preStation.id) ? [preStation, ...sorted] : sorted;
    }, [allStations, preStation]);

    const [stationIdx, setStationIdx] = useState(0);
    useEffect(() => {
        if (!preStation) return;
        const i = stationsList.findIndex((s) => s.id === preStation.id);
        if (i >= 0) setStationIdx(i);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [route.params?.stationId, route.params?.connectorId, stationsList.length]);
    const station: Station = stationsList[stationIdx] ?? MOCK_STATIONS[0];

    const [connectorId, setConnectorId] = useState<string>(
        route.params?.connectorId ?? preMatch?.connector.id ?? getRecommendedConnector(station, selectedVehicle?.connectorType).id
    );
    useEffect(() => {
        if (!station.connectors.some((c) => c.id === connectorId)) {
            setConnectorId(getRecommendedConnector(station, selectedVehicle?.connectorType).id);
        }
    }, [station, connectorId, selectedVehicle?.connectorType]);

    const connector = station.connectors.find((c) => c.id === connectorId) ?? station.connectors[0];
    const target = selectedVehicle?.chargeTarget ?? 80;
    const estKwh = selectedVehicle ? Math.max(0, ((target - selectedVehicle.currentBattery) / 100) * selectedVehicle.batteryCapacity) : 0;
    const estCost = connector ? estKwh * allInPrice(connector.pricePerKWh) : 0;
    const nearbyFree = station.connectors.filter((c) => c.status === 'Available').length;

    const laser = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(laser, { toValue: 1, duration: 1700, useNativeDriver: true }),
                Animated.timing(laser, { toValue: 0, duration: 1700, useNativeDriver: true }),
            ])
        );
        loop.start();
        return () => loop.stop();
    }, [laser]);

    const startSession = (resolved?: string, method?: 'QR Scan' | 'Charger ID' | 'Mobile App') => {
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        const c = (resolved || connectorId || connector?.id || '').trim();
        const m = findStationByConnector(c);
        const st = m?.station ?? station;
        const startMethod = method ?? (code.trim() ? 'Charger ID' : 'QR Scan');
        navigation.navigate('ChargingSession', {
            stationId: st.id,
            connectorId: m?.connector.id ?? c,
            stationSnapshot: st,
            targetSoc: target,
            startMethod,
        });
        setTimeout(() => setScanned(false), 1500);
    };

    const onStart = () => {
        if (!connector) return;
        if (!isConnectorCompatible(connector.type, selectedVehicle?.connectorType)) {
            Alert.alert('Not compatible', `Your car uses ${selectedVehicle?.connectorType}. Pick a matching connector.`);
            return;
        }
        if (connector.status !== 'Available') {
            Alert.alert('Connector busy', 'This connector is in use. Try another connector or station.');
            return;
        }
        startSession(undefined, code.trim() ? 'Charger ID' : 'Mobile App');
    };

    // GO: look the typed charger ID up (local list, then the live API)
    const onGo = async () => {
        const t = code.trim();
        if (!t) return;
        tap(Haptics.ImpactFeedbackStyle.Medium);
        const m = findStationByConnector(t);
        if (m) {
            const i = stationsList.findIndex((s) => s.id === m.station.id);
            if (i !== -1) setStationIdx(i);
            setConnectorId(m.connector.id);
            return;
        }
        try {
            const live = await stationService.getStationByChargePointId(t);
            if (live?.connectors?.length) {
                setConnectorId(live.connectors[0].id);
                return;
            }
        } catch {
            // not found
        }
        Alert.alert('Charger not found', `No charger with ID ${t}. Check the code on the dispenser.`);
    };

    const onScanned = ({ data }: { data: string }) => {
        if (scanned) return;
        setScanned(true);
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        startSession(data, 'QR Scan');
    };

    const camOk = Platform.OS !== 'web' && permission?.granted;
    const vf = Math.max(170, Math.min(230, width - 140));
    const canClose = navigation.canGoBack() || inTab;
    const handleClose = () => {
        if (navigation.canGoBack()) {
            navigation.goBack();
        } else if (inTab) {
            navigation.navigate('Map');
        }
    };

    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
            {/* Camera + viewfinder + Type CPID above the bottom sheet */}
            <View style={styles.cameraArea}>
                {camOk ? (
                    <CameraView facing="back" enableTorch={torch} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={scanned ? undefined : onScanned} style={StyleSheet.absoluteFill} />
                ) : (
                    <LinearGradient colors={['#0A1020', '#05060A']} style={StyleSheet.absoluteFill} />
                )}
                <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.28)' }]} pointerEvents="none" />

                <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
                    {canClose ? (
                        <GlassButton label="Close" size={46} onPress={handleClose} tint="rgba(20, 22, 30, 0.72)">
                            <X size={20} color="#FFFFFF" strokeWidth={2.5} />
                        </GlassButton>
                    ) : (
                        <View style={{ width: 46 }} />
                    )}
                    <Glass radius={20} tint="rgba(20, 22, 30, 0.72)" style={styles.activePill}>
                        <View style={[styles.liveDot, { backgroundColor: colors.success }]} />
                        <ThemedText style={styles.activeText}>Scanner active</ThemedText>
                    </Glass>
                    <GlassButton label={torch ? 'Turn torch off' : 'Turn torch on'} size={46} onPress={() => setTorch((t) => !t)} tint={torch ? colors.primary : 'rgba(20, 22, 30, 0.72)'}>
                        {torch ? <Flashlight size={19} color="#FFFFFF" /> : <FlashlightOff size={19} color="#FFFFFF" />}
                    </GlassButton>
                </View>

                {/* Centered viewfinder */}
                <View style={styles.vfSection} pointerEvents="box-none">
                    <View style={[styles.vf, { width: vf, height: vf }]} pointerEvents="none">
                        {(['tl', 'tr', 'bl', 'br'] as const).map((k) => (
                            <View key={k} style={[styles.corner, styles[k], { borderColor: colors.primary }]} />
                        ))}
                        <View style={styles.qrWrap}>
                            <ScanLine size={Math.round(vf * 0.28)} color="rgba(255,255,255,0.45)" strokeWidth={1.6} />
                        </View>
                        <Animated.View
                            style={[
                                styles.laser,
                                { backgroundColor: colors.primary, shadowColor: colors.primary, transform: [{ translateY: laser.interpolate({ inputRange: [0, 1], outputRange: [vf * 0.24, vf * 0.74] }) }] },
                            ]}
                        />
                    </View>
                    <ThemedText style={[styles.hintTitle, { color: colors.primary }]}>Align QR to charge</ThemedText>
                    <ThemedText style={styles.hintSub}>Point camera at QR code on charger dispenser</ThemedText>

                    {!camOk && Platform.OS !== 'web' && !permission?.granted ? (
                        <Pressable onPress={requestPermission} accessibilityRole="button" style={styles.permission}>
                            <Glass radius={20} tint="rgba(20, 22, 30, 0.85)" style={styles.permissionInner}>
                                <CameraIcon size={16} color="#FFFFFF" />
                                <ThemedText style={styles.permissionText}>Allow camera to scan</ThemedText>
                            </Glass>
                        </Pressable>
                    ) : null}
                </View>

                {/* Type CPID input cleanly above the bottom sheet */}
                <View style={styles.idWrap}>
                    <Glass radius={24} style={styles.idField}>
                        <Keyboard size={20} color={colors.textMuted} />
                        <TextInput
                            ref={codeRef}
                            value={code}
                            onChangeText={(t) => setCode(t.toUpperCase())}
                            placeholder="Type Charger ID (e.g. CP1233)"
                            placeholderTextColor={colors.textSoft}
                            autoCapitalize="characters"
                            returnKeyType="go"
                            onSubmitEditing={onGo}
                            style={[styles.idInput, { color: colors.text }]}
                            accessibilityLabel="Charger ID"
                        />
                        <Pressable accessibilityRole="button" accessibilityLabel="Look up charger" onPress={onGo} style={[styles.go, { backgroundColor: colors.primaryStrong }]}>
                            <ThemedText style={styles.goText}>GO</ThemedText>
                        </Pressable>
                    </Glass>
                </View>
            </View>

            {/* Compact connector bottom sheet */}
            <View style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: Math.max(16, insets.bottom + 8), maxHeight: height * 0.36 }]}>
                <View style={[styles.handle, { backgroundColor: colors.border }]} />
                <View style={styles.stationRow}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Previous station" onPress={() => setStationIdx((i) => (i - 1 + stationsList.length) % stationsList.length)} style={[styles.arrowBtn, { backgroundColor: colors.surfaceMuted }]}>
                        <ChevronLeft size={16} color={colors.text} />
                    </Pressable>
                    <View style={{ flex: 1 }}>
                        <ThemedText style={[styles.stationName, { color: colors.text }]} numberOfLines={1}>{station.name}</ThemedText>
                        <ThemedText style={[styles.stationSub, { color: colors.textMuted }]} numberOfLines={1}>
                            {station.distanceKm} km • {nearbyFree} available
                        </ThemedText>
                    </View>
                    <Pressable accessibilityRole="button" accessibilityLabel="Next station" onPress={() => setStationIdx((i) => (i + 1) % stationsList.length)} style={[styles.arrowBtn, { backgroundColor: colors.surfaceMuted }]}>
                        <ChevronRight size={16} color={colors.text} />
                    </Pressable>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.connScroll} contentContainerStyle={{ gap: 6 }}>
                    {station.connectors.map((c) => {
                        const sel = c.id === connector?.id;
                        const fits = isConnectorCompatible(c.type, selectedVehicle?.connectorType);
                        const free = c.status === 'Available';
                        return (
                            <Pressable
                                key={c.id}
                                accessibilityRole="radio"
                                accessibilityState={{ checked: sel }}
                                onPress={() => {
                                    tap();
                                    setConnectorId(c.id);
                                }}
                                style={[styles.connCard, { backgroundColor: colors.background, borderColor: sel ? colors.primary : 'transparent' }]}
                            >
                                <View style={[styles.plugTile, { backgroundColor: free ? 'rgba(47,140,240,0.14)' : 'rgba(255,59,48,0.12)' }]}>
                                    <Plug size={20} color={free ? colors.primary : colors.error} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <ThemedText style={[styles.connName, { color: colors.text }]} numberOfLines={1}>
                                        {(c.chargerId ?? c.id)}{c.gunLabel ? `-${c.gunLabel.replace(/\D/g, '').padStart(2, '0')}` : ''} · {c.type}
                                    </ThemedText>
                                    <ThemedText style={[styles.connSub, { color: colors.textMuted }]}>
                                        {c.power} kW • ₹{allInPrice(c.pricePerKWh).toFixed(1)}/kWh
                                    </ThemedText>
                                </View>
                                {free ? (
                                    fits ? (
                                        <View style={[styles.match, { backgroundColor: 'rgba(52,199,89,0.16)' }]}>
                                            <CircleCheck size={14} color={colors.success} />
                                            <ThemedText style={[styles.matchText, { color: colors.success }]}>Match</ThemedText>
                                        </View>
                                    ) : (
                                        <View style={[styles.match, { backgroundColor: 'rgba(255,149,0,0.16)' }]}>
                                            <ThemedText style={[styles.matchText, { color: colors.warning }]}>No fit</ThemedText>
                                        </View>
                                    )
                                ) : (
                                    <View style={[styles.match, { backgroundColor: 'rgba(255,59,48,0.14)' }]}>
                                        <ThemedText style={[styles.matchText, { color: colors.error }]}>Busy</ThemedText>
                                    </View>
                                )}
                            </Pressable>
                        );
                    })}
                </ScrollView>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Start charging"
                    onPress={onStart}
                    disabled={!connector}
                    style={({ pressed }) => [styles.startBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}
                >
                    <ThemedText style={styles.startText}>Start Charging</ThemedText>
                </Pressable>
            </View>
        </KeyboardAvoidingView>
    );
}

const C = 38;
const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#05060A' },
    cameraArea: { flex: 1, justifyContent: 'space-between' },
    topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
    activePill: { height: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
    activeText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
    liveDot: { width: 8, height: 8, borderRadius: 4 },
    vfSection: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
    vf: { position: 'relative' },
    corner: { position: 'absolute', width: C, height: C },
    tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 24 },
    tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 24 },
    bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 24 },
    br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 24 },
    qrWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
    laser: { position: 'absolute', left: 12, right: 12, height: 3, borderRadius: 2, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
    hintTitle: { fontSize: 17, fontWeight: '700', marginTop: 14 },
    hintSub: { fontSize: 13, fontWeight: '500', color: 'rgba(255,255,255,0.75)', marginTop: 4, textAlign: 'center' },
    permission: { marginTop: 12 },
    permissionInner: { height: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
    permissionText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
    idWrap: { paddingHorizontal: 16, paddingBottom: 14 },
    idField: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 6 },
    idInput: { flex: 1, fontSize: 15, fontWeight: '500' },
    go: { height: 42, paddingHorizontal: 20, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    goText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
    sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 8 },
    handle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 10 },
    stationRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
    arrowBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    stationName: { fontSize: 15, fontWeight: '700' },
    stationSub: { fontSize: 12, fontWeight: '500', marginTop: 1 },
    connScroll: { flexGrow: 0, maxHeight: 132 },
    connCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1.5 },
    plugTile: { width: 38, height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    connName: { fontSize: 15, fontWeight: '700', letterSpacing: -0.2 },
    connSub: { fontSize: 12.5, fontWeight: '500', marginTop: 2 },
    match: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 10, borderRadius: 14 },
    matchText: { fontSize: 12.5, fontWeight: '700' },
    startBtn: { height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
    startText: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
});
