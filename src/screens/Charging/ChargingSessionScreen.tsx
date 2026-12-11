import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Linking, Modal, PanResponder, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Line, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { BatteryCharging, Car, Check, ChevronLeft, ChevronRight, Clock, Receipt, Square, X, Zap } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useVehicles } from '../../context/VehicleContext';
import { useCharging, SessionStartMethod } from '../../context/ChargingContext';
import { StartMethodIcon } from '../../components/SessionStartBadge';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { MOCK_STATIONS, Station, findStationByConnector, getRecommendedConnector, getStationById } from '../../constants/Stations';
import { Glass, GlassBackdrop, GlassButton } from '../../components/glass/Glass';
import { formatRupees } from '../../utils/pulse';

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

function fmtElapsed(total: number) {
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Power as a share of the connector's maximum at a given battery level (BMS taper above 80%). */
function powerAt(soc: number) {
    if (soc < 4) return 0.55 + soc * 0.1;
    if (soc <= 55) return 0.95;
    if (soc <= 80) return 0.95 - ((soc - 55) / 25) * 0.4;
    return 0.55 - ((soc - 80) / 20) * 0.33;
}

/** Slide the thumb all the way across to stop charging. */
function SlideToStop({ onComplete, color }: { onComplete: () => void; color: string }) {
    const THUMB = 52;
    const [trackW, setTrackW] = useState(0);
    const x = useRef(new Animated.Value(0)).current;
    const max = Math.max(0, trackW - THUMB - 8);
    const maxRef = useRef(0);
    maxRef.current = max;
    const doneRef = useRef(onComplete);
    doneRef.current = onComplete;

    const pan = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onStartShouldSetPanResponderCapture: () => true,
            onMoveShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponderCapture: () => true,
            onPanResponderTerminationRequest: () => false,
            onShouldBlockNativeResponder: () => true,
            onPanResponderMove: (_e, g) => x.setValue(Math.max(0, Math.min(maxRef.current, g.dx))),
            onPanResponderRelease: (_e, g) => {
                if (maxRef.current > 0 && g.dx >= maxRef.current * 0.9) {
                    Animated.timing(x, { toValue: maxRef.current, duration: 80, useNativeDriver: true }).start(() => {
                        doneRef.current();
                        x.setValue(0);
                    });
                } else {
                    Animated.spring(x, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
                }
            },
            onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
        })
    ).current;

    const labelOpacity = x.interpolate({ inputRange: [0, Math.max(1, max * 0.6)], outputRange: [1, 0], extrapolate: 'clamp' });

    return (
        <View
            onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel="Slide to stop charging"
            accessibilityHint="Swipe right with one finger to stop charging"
            accessibilityActions={[{ name: 'activate', label: 'Stop charging' }]}
            onAccessibilityAction={() => onComplete()}
        >
            <Glass radius={30} interactive tint={color} style={styles.slideTrack}>
                <Animated.View style={[styles.slideLabelWrap, { opacity: labelOpacity }]} pointerEvents="none">
                    <ThemedText style={styles.slideLabel}>Slide to stop</ThemedText>
                    <ThemedText style={styles.slideSub}>Auto-pay from wallet</ThemedText>
                </Animated.View>
                <Animated.View {...pan.panHandlers} style={[styles.slideThumb, { transform: [{ translateX: x }] }]}>
                    <Square size={18} color={color} fill={color} />
                </Animated.View>
            </Glass>
        </View>
    );
}

/** Live charging (iOS 27 design). */
export default function ChargingSessionScreen({ navigation, route }: any) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const { vehicles, selectedVehicle, selectVehicle, updateVehicle } = useVehicles();
    const { activeSession, startChargingSession, stopChargingSession } = useCharging();

    const routeStation = route.params?.stationSnapshot as Station | undefined;
    const station: Station =
        routeStation ??
        getStationById(route.params?.stationId) ??
        findStationByConnector(route.params?.connectorId)?.station ??
        MOCK_STATIONS[0];
    const connector = station.connectors.find((c) => c.id === route.params?.connectorId) ?? getRecommendedConnector(station);

    const [mode, setMode] = useState<'speed' | 'time'>('speed');
    const [switchCar, setSwitchCar] = useState(false);
    const [autochargeRequested, setAutochargeRequested] = useState(false);

    useEffect(() => {
        navigation.setOptions({ gestureEnabled: false });
    }, [navigation]);

    const didAutoStart = useRef(false);
    useEffect(() => {
        if (didAutoStart.current || activeSession) return;
        didAutoStart.current = true;
        startChargingSession({
            stationId: station.id,
            stationName: station.name,
            stationAddress: station.address,
            chargerId: connector.id,
            connectorId: connector.id,
            connectorType: connector.type,
            powerRatingKw: connector.power,
            pricePerKWh: connector.pricePerKWh,
            vehicleId: selectedVehicle?.id ?? '1',
            vehicleModel: selectedVehicle ? `${selectedVehicle.make} ${selectedVehicle.model}` : 'Hyundai IONIQ 5',
            vehicleRegNo: selectedVehicle?.registrationNumber ?? 'TN 38 BZ 9021',
            startSoc: selectedVehicle?.currentBattery ?? 33,
            targetSoc: route.params?.targetSoc ?? selectedVehicle?.chargeTarget ?? 80,
            maxSpend: route.params?.maxSpend,
            maxMinutes: route.params?.maxMinutes,
            maxEnergyKwh: route.params?.maxEnergyKwh,
            powerLimitPct: route.params?.powerLimitPct,
            startMethod: route.params?.startMethod ?? 'Mobile App',
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const soc = activeSession ? Math.round(activeSession.currentSoc) : selectedVehicle?.currentBattery ?? 45;
    const power = activeSession?.currentPowerKw ?? 0;
    const kwh = activeSession?.energyDeliveredKwh ?? 0;
    const cost = activeSession?.totalCost ?? 0;
    const elapsed = activeSession?.elapsedSeconds ?? 0;
    const maxKw = connector.power || 60;
    const car = selectedVehicle;
    const shortAddress = station.address.split(',').slice(0, 2).join(',').trim();
    const startMethod: SessionStartMethod = activeSession?.startMethod ?? route.params?.startMethod ?? 'Mobile App';
    const startTimeLabel = activeSession?.startTime
        ? activeSession.startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '';

    const doStop = () => {
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        const receipt = stopChargingSession('Driver initiated stop');
        if (receipt) {
            navigation.navigate('Payment', {
                receipt,
                stationSnapshot: station,
                totalEnergy: receipt.energyDeliveredKwh,
                totalTime: Math.max(1, Math.floor(elapsed / 60)),
                cost: receipt.totalAmountPaid,
                endingSoc: receipt.endSoc,
            });
        }
    };

    const more = () =>
        Alert.alert('Session options', `${station.name} · ${activeSession?.chargerId ?? connector.id}`, [
            ...(vehicles.length > 1 ? [{ text: 'Switch car', onPress: () => setSwitchCar(true) }] : []),
            { text: 'Call 24/7 help', onPress: () => Linking.openURL('tel:18004194747').catch(() => {}) },
            { text: 'Cancel', style: 'cancel' as const },
        ]);

    const handleRequestAutocharge = () => {
        if (autochargeRequested) return;
        tap();
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setAutochargeRequested(true);
        if (car) {
            updateVehicle(car.id, { autochargeEnabled: true });
        }
    };

    /* ── Chart ── */
    const cardW = width - 32;
    const W = cardW - 28;
    const H = 104;
    const padL = 32;
    const padR = 18;
    const padB = 22;
    const plotW = W - padL - padR;
    const plotH = H - padB - 8;
    const xOf = (p: number) => padL + (p / 100) * plotW;
    const yOf = (kwFrac: number) => 8 + (1 - kwFrac) * plotH;

    const curve = (upTo: number) => {
        let d = '';
        for (let p = 0; p <= upTo; p += 2) {
            const y = yOf(powerAt(p));
            d += `${p === 0 ? 'M' : 'L'}${xOf(p).toFixed(1)} ${y.toFixed(1)} `;
        }
        return d;
    };
    const area = (upTo: number) => `${curve(upTo)}L${xOf(upTo).toFixed(1)} ${yOf(0)} L${xOf(0)} ${yOf(0)} Z`;
    const history = activeSession?.powerHistory ?? [];
    const peak = Math.max(1, ...history.map((h) => h.powerKw), maxKw);
    const timeLine = history
        .map((h, i) => `${i === 0 ? 'M' : 'L'}${(padL + (i / Math.max(1, history.length - 1)) * plotW).toFixed(1)} ${yOf(h.powerKw / peak).toFixed(1)}`)
        .join(' ');

    const rows = [
        { label: 'Charging speed', value: `${power} kW`, icon: <Zap size={17} color={colors.primary} fill={colors.primary} />, tint: colors.primarySoft },
        { label: 'Elapsed time', value: fmtElapsed(elapsed), icon: <Clock size={17} color={colors.violet} />, tint: colors.primarySoft },
        { label: 'Energy delivered', value: `${kwh.toFixed(1)} kWh`, icon: <BatteryCharging size={17} color={colors.success} />, tint: 'rgba(111,190,68,0.18)' },
        { label: 'Session cost', value: formatRupees(cost, 1), icon: <Receipt size={17} color={colors.warning} />, tint: 'rgba(255,149,0,0.16)' },
    ];

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <GlassBackdrop />

            <View style={[styles.content, { paddingTop: insets.top + 8, paddingHorizontal: 16 }]}>
                {/* Header bar with left-aligned station name & short address */}
                <View style={styles.topRow}>
                    <GlassButton label="Back" size={44} onPress={() => navigation.goBack()}>
                        <ChevronLeft size={22} color={colors.text} strokeWidth={2.5} />
                    </GlassButton>

                    <View style={styles.topTitleWrap}>
                        <ThemedText style={[styles.topStationName, { color: colors.text }]} numberOfLines={1}>
                            {station.name}
                        </ThemedText>
                        <ThemedText style={[styles.topStationAddr, { color: colors.textMuted }]} numberOfLines={1}>
                            {shortAddress}
                        </ThemedText>
                    </View>

                    <GlassButton label="More options" size={44} onPress={more}>
                        <ThemedText style={[styles.dots, { color: colors.text }]}>•••</ThemedText>
                    </GlassButton>
                </View>

                {/* State of charge with the graph + vehicle selector */}
                <Glass radius={22} style={styles.chartCard}>
                    <View style={styles.socHead}>
                        <View>
                            <ThemedText style={[styles.socLabel, { color: colors.textMuted }]}>State of charge</ThemedText>
                            <View style={styles.socRow}>
                                <ThemedText style={[styles.soc, { color: colors.text }]}>{soc}</ThemedText>
                                <ThemedText style={[styles.socPct, { color: colors.textMuted }]}>%</ThemedText>
                            </View>
                        </View>
                        <View style={[styles.seg, { backgroundColor: isDark ? 'rgba(118,118,128,0.24)' : 'rgba(19,27,65,0.08)' }]}>
                            {(['speed', 'time'] as const).map((m) => (
                                <Pressable
                                    key={m}
                                    accessibilityRole="tab"
                                    accessibilityState={{ selected: mode === m }}
                                    onPress={() => setMode(m)}
                                    style={[
                                        styles.segItem,
                                        mode === m && { backgroundColor: isDark ? colors.primaryStrong : colors.primary },
                                    ]}
                                >
                                    <ThemedText style={[styles.segText, { color: mode === m ? '#FFFFFF' : colors.textMuted }]}>
                                        {m === 'speed' ? 'By battery' : 'By time'}
                                    </ThemedText>
                                </Pressable>
                            ))}
                        </View>
                    </View>

                    <Svg width={W} height={H}>
                        <Defs>
                            <SvgGradient id="fillBlue" x1="0" y1="0" x2="0" y2="1">
                                <Stop offset="0" stopColor={colors.primary} stopOpacity="0.28" />
                                <Stop offset="1" stopColor={colors.primary} stopOpacity="0.14" />
                            </SvgGradient>
                        </Defs>
                        {[0, 1 / 3, 2 / 3, 1].map((f) => (
                            <SvgText key={f} x={padL - 8} y={yOf(f) + 4} fontSize="11" fill={colors.textMuted} textAnchor="end" fontWeight="600">
                                {Math.round(f * maxKw)}
                            </SvgText>
                        ))}
                        {mode === 'speed' ? (
                            <>
                                <Rect x={xOf(80)} y={8} width={xOf(100) - xOf(80)} height={plotH} fill={isDark ? 'rgba(255,149,0,0.16)' : 'rgba(255,149,0,0.12)'} rx={6} />
                                <Line x1={xOf(80)} y1={8} x2={xOf(80)} y2={yOf(0)} stroke="#FF9500" strokeWidth={1.5} strokeDasharray="4 4" />
                                <SvgText
                                    x={(xOf(80) + xOf(100)) / 2}
                                    y={18}
                                    fontSize="8.5"
                                    fontWeight="800"
                                    fill="#D97706"
                                    letterSpacing={0.3}
                                    textAnchor="middle"
                                >
                                    SLOWS
                                </SvgText>
                                <SvgText
                                    x={(xOf(80) + xOf(100)) / 2}
                                    y={27}
                                    fontSize="8.5"
                                    fontWeight="800"
                                    fill="#D97706"
                                    letterSpacing={0.3}
                                    textAnchor="middle"
                                >
                                    80%+
                                </SvgText>
                                <Path d={area(soc)} fill="url(#fillBlue)" />
                                <Path d={curve(100)} fill="none" stroke={colors.primary} strokeWidth={3} strokeLinecap="round" opacity={0.35} />
                                <Path d={curve(soc)} fill="none" stroke={colors.primary} strokeWidth={3.5} strokeLinecap="round" />
                                <Line x1={xOf(soc)} y1={8} x2={xOf(soc)} y2={yOf(0)} stroke={colors.primary} strokeWidth={1.5} opacity={0.5} />
                                <Circle cx={xOf(soc)} cy={yOf(powerAt(soc))} r={10} fill={colors.primary} opacity={0.22} />
                                <Circle cx={xOf(soc)} cy={yOf(powerAt(soc))} r={5.5} fill={colors.primary} />
                            </>
                        ) : (
                            <>
                                <Path d={timeLine || 'M0 0'} fill="none" stroke={colors.primary} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
                                {history.length ? <Circle cx={padL + plotW} cy={yOf(history[history.length - 1].powerKw / peak)} r={5.5} fill={colors.primary} /> : null}
                            </>
                        )}
                        <Line x1={padL} y1={yOf(0)} x2={padL + plotW} y2={yOf(0)} stroke={colors.border} strokeWidth={1.5} />
                        {(mode === 'speed' ? [0, 20, 40, 60, 80, 100] : []).map((p) => (
                            <SvgText key={p} x={xOf(p)} y={H - 5} fontSize="11" fill={colors.textMuted} textAnchor="middle" fontWeight="600">
                                {p}%
                            </SvgText>
                        ))}
                        {mode === 'time'
                            ? history
                                  .filter((_, i) => i % 2 === 0)
                                  .map((h, i, arr) => (
                                      <SvgText
                                          key={h.time + i}
                                          x={padL + (i / Math.max(1, arr.length - 1)) * plotW}
                                          y={H - 5}
                                          fontSize="11"
                                          fill={colors.textMuted}
                                          textAnchor="middle"
                                          fontWeight="600"
                                      >
                                          {h.time}
                                      </SvgText>
                                  ))
                            : null}
                    </Svg>

                    {/* Current Vehicle selector row inside the card */}
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Current vehicle ${car ? `${car.make} ${car.model}` : 'not selected'}. Tap to change vehicle`}
                        onPress={() => {
                            tap();
                            setSwitchCar(true);
                        }}
                        style={({ pressed }) => [
                            styles.vehicleBar,
                            {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.65)',
                                borderColor: colors.border,
                                opacity: pressed ? 0.75 : 1,
                            },
                        ]}
                    >
                        <Car size={17} color={colors.primary} />
                        <View style={{ flex: 1 }}>
                            <ThemedText style={[styles.vehicleName, { color: colors.text }]} numberOfLines={1}>
                                {car ? `${car.make} ${car.model}` : 'Select vehicle'}
                            </ThemedText>
                            {car?.registrationNumber ? (
                                <ThemedText style={[styles.vehicleReg, { color: colors.textMuted }]} numberOfLines={1}>
                                    {car.registrationNumber}
                                </ThemedText>
                            ) : null}
                        </View>
                        <View style={styles.vehicleChange}>
                            <ThemedText style={[styles.vehicleChangeText, { color: colors.primary }]}>Change</ThemedText>
                            <ChevronRight size={15} color={colors.primary} strokeWidth={2.5} />
                        </View>
                    </Pressable>

                    {/* How the session was started */}
                    <View
                        style={[
                            styles.startStrip,
                            {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.65)',
                                borderColor: colors.border,
                            },
                        ]}
                    >
                        <StartMethodIcon method={startMethod} size={14} color={colors.primary} />
                        <ThemedText style={[styles.startLabel, { color: colors.text }]} numberOfLines={1}>
                            Started via {startMethod}
                        </ThemedText>
                        {startTimeLabel ? (
                            <ThemedText style={[styles.startClock, { color: colors.textMuted }]}>
                                {startTimeLabel}
                            </ThemedText>
                        ) : null}
                    </View>
                </Glass>

                {/* Live numbers as an inset grouped list (unchanged glass card design) */}
                <Glass radius={22} style={styles.group}>
                    {rows.map((r, i) => (
                        <View key={r.label} style={[styles.groupRow, i > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
                            <View style={[styles.groupIcon, { backgroundColor: r.tint }]}>{r.icon}</View>
                            <ThemedText style={[styles.groupLabel, { color: colors.text }]}>{r.label}</ThemedText>
                            <ThemedText style={[styles.groupValue, { color: colors.text }]}>{r.value}</ThemedText>
                        </View>
                    ))}
                </Glass>
            </View>

            {/* Bottom actions: Request Autocharge above Slide to Stop */}
            <View style={[styles.stopWrap, { paddingBottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={autochargeRequested ? 'Autocharge requested' : 'Request Autocharge'}
                    onPress={handleRequestAutocharge}
                    disabled={autochargeRequested}
                    style={({ pressed }) => [{ opacity: pressed && !autochargeRequested ? 0.78 : 1 }]}
                >
                    <Glass
                        radius={20}
                        interactive={!autochargeRequested}
                        tint={autochargeRequested ? 'rgba(111,190,68,0.18)' : undefined}
                        style={styles.autoRow}
                    >
                        <View style={[styles.groupIcon, { backgroundColor: autochargeRequested ? '#6FBE44' : colors.primarySoft }]}>
                            {autochargeRequested ? (
                                <Check size={16} color="#FFFFFF" strokeWidth={3} />
                            ) : (
                                <Zap size={16} color={colors.primary} fill={colors.primary} />
                            )}
                        </View>
                        <View style={{ flex: 1 }}>
                            <ThemedText style={[styles.autoTitle, { color: colors.text }]} numberOfLines={1}>
                                {autochargeRequested ? 'Autocharge Requested' : 'Request Autocharge'}
                            </ThemedText>
                            <ThemedText style={[styles.autoSub, { color: colors.textMuted }]} numberOfLines={1}>
                                {autochargeRequested ? 'Vehicle will auto-start on future plug-ins' : 'Link this vehicle for plug & charge'}
                            </ThemedText>
                        </View>
                        {!autochargeRequested ? (
                            <View style={[styles.autoActionPill, { backgroundColor: isDark ? colors.primaryStrong : colors.primary }]}>
                                <ThemedText style={styles.autoActionText}>Request</ThemedText>
                            </View>
                        ) : null}
                    </Glass>
                </Pressable>

                <SlideToStop color={colors.error} onComplete={doStop} />
            </View>

            <Modal visible={switchCar} transparent animationType="slide" onRequestClose={() => setSwitchCar(false)}>
                <View style={styles.overlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setSwitchCar(false)} />
                    <Glass radius={30} style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
                        <View style={styles.sheetHead}>
                            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Which car?</ThemedText>
                            <GlassButton label="Close" size={36} onPress={() => setSwitchCar(false)}>
                                <X size={18} color={colors.text} />
                            </GlassButton>
                        </View>
                        {vehicles.map((v) => (
                            <Pressable
                                key={v.id}
                                accessibilityRole="radio"
                                accessibilityState={{ checked: v.id === car?.id }}
                                onPress={() => {
                                    tap();
                                    selectVehicle(v.id);
                                    setSwitchCar(false);
                                }}
                                style={[styles.carRow, { borderTopColor: colors.border }]}
                            >
                                <View style={{ flex: 1 }}>
                                    <ThemedText style={[styles.carName, { color: colors.text }]}>{v.make} {v.model}</ThemedText>
                                    <ThemedText style={{ color: colors.textMuted, fontSize: 14 }}>
                                        {v.registrationNumber} · {v.connectorType} · {v.currentBattery}%
                                    </ThemedText>
                                </View>
                                {v.id === car?.id ? <Check size={20} color={colors.primary} strokeWidth={3} /> : null}
                            </Pressable>
                        ))}
                    </Glass>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { flex: 1 },
    topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    topTitleWrap: { flex: 1, alignItems: 'flex-start', justifyContent: 'center' },
    topStationName: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, lineHeight: 24, fontWeight: '800', letterSpacing: -0.3 },
    topStationAddr: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, lineHeight: 16, fontWeight: '500', marginTop: 1 },
    dots: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 18, fontWeight: '800', letterSpacing: 1 },
    socHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    socLabel: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 14, fontWeight: '600' },
    socRow: { flexDirection: 'row', alignItems: 'flex-end' },
    soc: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 48, fontWeight: '800', letterSpacing: -2, lineHeight: 54 },
    socPct: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 21, fontWeight: '600', marginBottom: 7, marginLeft: 2 },
    seg: { flexDirection: 'row', borderRadius: 11, padding: 3 },
    segItem: { height: 30, paddingHorizontal: 12, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    segText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12, fontWeight: '700' },
    chartCard: { borderRadius: 22, padding: 14, marginTop: 12 },
    vehicleBar: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, marginTop: 6 },
    vehicleName: { fontFamily: FONT_FAMILIES.bold, fontSize: 14, fontWeight: '700' },
    vehicleReg: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, fontWeight: '500', marginTop: 1 },
    vehicleChange: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    vehicleChangeText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13, fontWeight: '700' },
    startStrip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 34, borderRadius: 12, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 5, marginTop: 6 },
    startLabel: { flex: 1, fontFamily: FONT_FAMILIES.bold, fontSize: 12.5, fontWeight: '700' },
    startClock: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
    group: { borderRadius: 22, overflow: 'hidden', marginTop: 10 },
    groupRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 46 },
    groupIcon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    groupLabel: { fontFamily: FONT_FAMILIES.medium, flex: 1, fontSize: 15, fontWeight: '500' },
    groupValue: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontWeight: '700' },
    stopWrap: { paddingHorizontal: 16, paddingTop: 8, gap: 8 },
    autoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
    autoTitle: { fontFamily: FONT_FAMILIES.bold, fontSize: 14.5, fontWeight: '700' },
    autoSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, fontWeight: '500', marginTop: 1 },
    autoActionPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
    autoActionText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' },
    slideTrack: { height: 60, borderRadius: 30, justifyContent: 'center', padding: 4 },
    slideLabelWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
    slideLabel: { fontFamily: FONT_FAMILIES.bold, fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
    slideSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, fontWeight: '500', color: 'rgba(255,255,255,0.85)', marginTop: 1 },
    slideThumb: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
    sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, padding: 20 },
    sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    sheetTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
    carRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderTopWidth: StyleSheet.hairlineWidth },
    carName: { fontFamily: FONT_FAMILIES.bold, fontSize: 17, fontWeight: '700' },
});
