import React, { useEffect, useRef, useState } from 'react';
import {
    AccessibilityInfo,
    Alert,
    Animated,
    Linking,
    Modal,
    Platform,
    Pressable,
    StyleSheet,
    View,
    useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Line, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
    BatteryCharging,
    Car,
    Check,
    ChevronLeft,
    ChevronRight,
    Clock,
    Receipt,
    SlidersHorizontal,
    Square,
    X,
    Zap,
} from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useVehicles } from '../../context/VehicleContext';
import { useCharging, SessionStartMethod } from '../../context/ChargingContext';
import { StartMethodIcon } from '../../components/SessionStartBadge';
import { BENTO } from '../../constants/Colors';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { MOCK_STATIONS, Station, findStationByConnector, getRecommendedConnector, getStationById } from '../../constants/Stations';
import { formatRupees } from '../../utils/pulse';

const HOLD_MS = 900;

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

/** Live charging session dashboard (Bento style with hold-to-stop haptics and vehicle switcher). */
export default function ChargingSessionScreen({ navigation, route }: any) {
    const { colors, isDark } = useAppTheme();
    const bento = isDark ? BENTO.dark : BENTO.light;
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
    const [holding, setHolding] = useState(false);
    const [autochargeRequested, setAutochargeRequested] = useState(false);
    const [stopBtnW, setStopBtnW] = useState(width - 28);
    const [reduceMotion, setReduceMotion] = useState(false);

    const holdProgress = useRef(new Animated.Value(0)).current;
    const holdMidTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        let mounted = true;
        AccessibilityInfo.isReduceMotionEnabled()
            .then((v) => {
                if (mounted) setReduceMotion(v);
            })
            .catch(() => {});
        const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduceMotion);
        return () => {
            mounted = false;
            sub?.remove?.();
            if (holdMidTimer.current) clearTimeout(holdMidTimer.current);
        };
    }, []);

    useEffect(() => {
        if (activeSession) return;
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
    }, [activeSession]);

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
        if (holdMidTimer.current) {
            clearTimeout(holdMidTimer.current);
            holdMidTimer.current = null;
        }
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

    const more = () => {
        tap();
        Alert.alert('Session options', `${station.name} · ${activeSession?.chargerId ?? connector.id}`, [
            ...(vehicles.length > 1 ? [{ text: 'Switch car', onPress: () => setSwitchCar(true) }] : []),
            { text: 'Call 24/7 help', onPress: () => Linking.openURL('tel:18004194747').catch(() => {}) },
            { text: 'Cancel', style: 'cancel' as const },
        ]);
    };

    const handleHoldStart = () => {
        setHolding(true);
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        if (holdMidTimer.current) clearTimeout(holdMidTimer.current);
        holdMidTimer.current = setTimeout(() => {
            if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        }, Math.round(HOLD_MS * 0.5));

        holdProgress.stopAnimation();
        holdProgress.setValue(0);
        Animated.timing(holdProgress, {
            toValue: 1,
            duration: reduceMotion ? 200 : HOLD_MS,
            useNativeDriver: true,
        }).start();
    };

    const handleHoldEnd = () => {
        setHolding(false);
        if (holdMidTimer.current) {
            clearTimeout(holdMidTimer.current);
            holdMidTimer.current = null;
        }
        holdProgress.stopAnimation();
        Animated.timing(holdProgress, {
            toValue: 0,
            duration: 140,
            useNativeDriver: true,
        }).start();
    };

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
    const W = cardW - 32;
    const H = 108;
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

    const holdTranslateX = holdProgress.interpolate({
        inputRange: [0, 1],
        outputRange: [-stopBtnW, 0],
    });

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View
                style={[
                    styles.body,
                    {
                        paddingTop: insets.top + 8,
                        paddingHorizontal: 16,
                    },
                ]}
            >
                {/* Header bar */}
                <View style={styles.topRow}>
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

                    <View style={styles.topTitleWrap}>
                        <ThemedText style={[styles.topStationName, { color: colors.text }]} numberOfLines={1}>
                            {station.name}
                        </ThemedText>
                        <ThemedText style={[styles.topStationAddr, { color: colors.textMuted }]} numberOfLines={1}>
                            {shortAddress}
                        </ThemedText>
                    </View>

                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="More options"
                        onPress={more}
                        style={({ pressed }) => [
                            styles.navBtn,
                            { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                        ]}
                    >
                        <SlidersHorizontal size={19} color={colors.text} strokeWidth={2.2} />
                    </Pressable>
                </View>

                {/* State of charge & Power Curve Card */}
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.socHead}>
                        <View>
                            <ThemedText style={[styles.socLabel, { color: colors.textMuted }]}>STATE OF CHARGE</ThemedText>
                            <View style={styles.socRow}>
                                <ThemedText style={[styles.soc, { color: colors.text }]}>{soc}</ThemedText>
                                <ThemedText style={[styles.socPct, { color: colors.textMuted }]}>%</ThemedText>
                            </View>
                        </View>
                        <View style={[styles.seg, { backgroundColor: colors.surfaceMuted }]}>
                            {(['speed', 'time'] as const).map((m) => {
                                const selected = mode === m;
                                return (
                                    <Pressable
                                        key={m}
                                        accessibilityRole="tab"
                                        accessibilityState={{ selected }}
                                        onPress={() => {
                                            tap();
                                            setMode(m);
                                        }}
                                        style={[styles.segItem, selected && { backgroundColor: '#273A92' }]}
                                    >
                                        <ThemedText style={[styles.segText, { color: selected ? '#FFFFFF' : colors.textMuted }]}>
                                            {m === 'speed' ? 'Power' : 'Time'}
                                        </ThemedText>
                                    </Pressable>
                                );
                            })}
                        </View>
                    </View>

                    <Svg width={W} height={H} style={{ marginTop: 4 }}>
                        <Defs>
                            <SvgGradient id="fillBlue" x1="0" y1="0" x2="0" y2="1">
                                <Stop offset="0" stopColor={colors.primary} stopOpacity="0.28" />
                                <Stop offset="1" stopColor={colors.primary} stopOpacity="0.06" />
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
                                <Line x1={xOf(80)} y1={8} x2={xOf(80)} y2={yOf(0)} stroke="#D97706" strokeWidth={1.5} strokeDasharray="4 4" />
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
                                <Path d={curve(100)} fill="none" stroke={colors.primary} strokeWidth={2.5} strokeLinecap="round" opacity={0.3} />
                                <Path d={curve(soc)} fill="none" stroke={colors.primary} strokeWidth={3.5} strokeLinecap="round" />
                                <Line x1={xOf(soc)} y1={8} x2={xOf(soc)} y2={yOf(0)} stroke={colors.primary} strokeWidth={1.5} opacity={0.45} />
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
                            <SvgText key={p} x={xOf(p)} y={H - 6} fontSize="11" fill={colors.textMuted} textAnchor="middle" fontWeight="600">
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
                                          y={H - 6}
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

                    {/* Current Vehicle selector row (replaces ETA bar) */}
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Current vehicle ${car ? `${car.make} ${car.model}` : 'not selected'}. Tap to change vehicle`}
                        onPress={() => {
                            tap();
                            setSwitchCar(true);
                        }}
                        style={({ pressed }) => [
                            styles.vehicleBar,
                            { backgroundColor: colors.background, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                        ]}
                    >
                        <Car size={18} color={colors.primary} />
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
                            { backgroundColor: colors.background, borderColor: colors.border },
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
                </View>

                {/* Bento 2x2 Telemetry Grid */}
                <View style={styles.tilesGrid}>
                    <View style={styles.tilesRow}>
                        <View style={[styles.tile, { backgroundColor: bento.blue.bg }]}>
                            <View style={styles.tileTop}>
                                <View style={[styles.tileIcon, { backgroundColor: bento.blue.chip }]}>
                                    <Zap size={18} color="#FFFFFF" fill="#6FBE44" />
                                </View>
                                <ThemedText style={[styles.tileLabel, { color: bento.blue.sub }]} numberOfLines={2}>
                                    Charging speed
                                </ThemedText>
                            </View>
                            <View style={styles.tileValRow}>
                                <ThemedText style={[styles.tileVal, { color: bento.blue.fg }]} numberOfLines={1} adjustsFontSizeToFit>
                                    {power}
                                </ThemedText>
                                <ThemedText style={[styles.tileUnit, { color: bento.blue.sub }]}>kW</ThemedText>
                            </View>
                        </View>

                        <View style={[styles.tile, { backgroundColor: bento.sun.bg }]}>
                            <View style={styles.tileTop}>
                                <View style={[styles.tileIcon, { backgroundColor: bento.sun.chip }]}>
                                    <Clock size={18} color={bento.sun.fg} />
                                </View>
                                <ThemedText style={[styles.tileLabel, { color: bento.sun.sub }]} numberOfLines={2}>
                                    Elapsed time
                                </ThemedText>
                            </View>
                            <View style={styles.tileValRow}>
                                <ThemedText style={[styles.tileVal, { color: bento.sun.fg }]} numberOfLines={1} adjustsFontSizeToFit>
                                    {fmtElapsed(elapsed)}
                                </ThemedText>
                                <ThemedText style={[styles.tileUnit, { color: bento.sun.sub }]}>min</ThemedText>
                            </View>
                        </View>
                    </View>

                    <View style={styles.tilesRow}>
                        <View style={[styles.tile, { backgroundColor: bento.mint.bg }]}>
                            <View style={styles.tileTop}>
                                <View style={[styles.tileIcon, { backgroundColor: bento.mint.chip }]}>
                                    <BatteryCharging size={18} color={bento.mint.fg} />
                                </View>
                                <ThemedText style={[styles.tileLabel, { color: bento.mint.sub }]} numberOfLines={2}>
                                    Energy added
                                </ThemedText>
                            </View>
                            <View style={styles.tileValRow}>
                                <ThemedText style={[styles.tileVal, { color: bento.mint.fg }]} numberOfLines={1} adjustsFontSizeToFit>
                                    {kwh.toFixed(1)}
                                </ThemedText>
                                <ThemedText style={[styles.tileUnit, { color: bento.mint.sub }]}>kWh</ThemedText>
                            </View>
                        </View>

                        <View style={[styles.tile, { backgroundColor: bento.coral.bg }]}>
                            <View style={styles.tileTop}>
                                <View style={[styles.tileIcon, { backgroundColor: bento.coral.chip }]}>
                                    <Receipt size={18} color={bento.coral.fg} />
                                </View>
                                <ThemedText style={[styles.tileLabel, { color: bento.coral.sub }]} numberOfLines={2}>
                                    Session cost
                                </ThemedText>
                            </View>
                            <View style={styles.tileValRow}>
                                <ThemedText style={[styles.tileVal, { color: bento.coral.fg }]} numberOfLines={1} adjustsFontSizeToFit>
                                    {formatRupees(cost, 1)}
                                </ThemedText>
                            </View>
                        </View>
                    </View>
                </View>
            </View>

            {/* Bottom Footer: Request Autocharge + Hold-only Stop CTA */}
            <View
                style={[
                    styles.stopBar,
                    {
                        paddingBottom: Math.max(insets.bottom, 16),
                        backgroundColor: colors.surface,
                        borderTopColor: colors.border,
                    },
                ]}
            >
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={autochargeRequested ? 'Autocharge requested' : 'Request Autocharge'}
                    onPress={handleRequestAutocharge}
                    disabled={autochargeRequested}
                    style={({ pressed }) => [
                        styles.autoRow,
                        {
                            backgroundColor: autochargeRequested
                                ? isDark
                                    ? 'rgba(111, 190, 68, 0.14)'
                                    : '#EEF9E8'
                                : colors.background,
                            borderColor: autochargeRequested ? '#6FBE44' : colors.border,
                            opacity: pressed && !autochargeRequested ? 0.78 : 1,
                        },
                    ]}
                >
                    <View
                        style={[
                            styles.autoIcon,
                            { backgroundColor: autochargeRequested ? '#6FBE44' : isDark ? 'rgba(39, 58, 146, 0.28)' : '#EEF2FF' },
                        ]}
                    >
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
                        <View style={[styles.autoActionPill, { backgroundColor: colors.primary }]}>
                            <ThemedText style={styles.autoActionText}>Request</ThemedText>
                        </View>
                    ) : null}
                </Pressable>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Hold to stop charging"
                    accessibilityHint="Press and hold to stop charging and pay from wallet"
                    onLayout={(e) => {
                        const w = Math.ceil(e.nativeEvent.layout.width);
                        if (w > 0) setStopBtnW(w);
                    }}
                    delayLongPress={HOLD_MS}
                    onPressIn={handleHoldStart}
                    onPressOut={handleHoldEnd}
                    onLongPress={doStop}
                    onPress={() => {
                        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
                    }}
                    style={[
                        styles.stopBtn,
                        { backgroundColor: colors.error, transform: [{ scale: holding ? 0.985 : 1 }] },
                    ]}
                >
                    <Animated.View
                        pointerEvents="none"
                        style={[
                            StyleSheet.absoluteFill,
                            {
                                backgroundColor: 'rgba(11,11,15,0.34)',
                                transform: [{ translateX: holdTranslateX }],
                            },
                        ]}
                    />
                    <Square size={17} color="#FFFFFF" fill="#FFFFFF" />
                    <View>
                        <ThemedText style={styles.stopTitle}>Stop Charging</ThemedText>
                        <ThemedText style={styles.stopSub}>
                            {holding ? 'Keep holding…' : 'Hold to stop • auto-pay from wallet'}
                        </ThemedText>
                    </View>
                </Pressable>
            </View>

            {/* Switch Car Sheet */}
            <Modal visible={switchCar} transparent animationType="slide" onRequestClose={() => setSwitchCar(false)}>
                <View style={styles.overlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setSwitchCar(false)} />
                    <View style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: insets.bottom + 16 }]}>
                        <View style={[styles.grab, { backgroundColor: colors.border }]} />
                        <View style={styles.sheetHead}>
                            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Switch vehicle</ThemedText>
                            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setSwitchCar(false)} hitSlop={10}>
                                <X size={22} color={colors.text} />
                            </Pressable>
                        </View>
                        {vehicles.length === 0 ? (
                            <ThemedText style={[styles.emptyCars, { color: colors.textMuted }]}>No saved vehicles found.</ThemedText>
                        ) : (
                            vehicles.map((v) => (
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
                                        <ThemedText style={[styles.carSub, { color: colors.textMuted }]}>
                                            {v.registrationNumber} · {v.connectorType} · {v.currentBattery}%
                                        </ThemedText>
                                    </View>
                                    {v.id === car?.id ? <Check size={20} color={colors.primary} strokeWidth={3} /> : null}
                                </Pressable>
                            ))
                        )}
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    body: { flex: 1, paddingBottom: 16, gap: 16 },
    topRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    navBtn: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    topTitleWrap: { flex: 1, minWidth: 0, alignItems: 'flex-start', justifyContent: 'center' },
    topStationName: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 16, lineHeight: 20, fontWeight: '800', letterSpacing: -0.2 },
    topStationAddr: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, lineHeight: 16, fontWeight: '500', marginTop: 1 },
    card: { borderRadius: 16, borderWidth: 1, padding: 16 },
    socHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    socLabel: { fontFamily: FONT_FAMILIES.bold, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
    socRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 1 },
    soc: { fontFamily: FONT_FAMILIES.black, fontSize: 40, lineHeight: 44, fontWeight: '900', letterSpacing: -1.6, fontVariant: ['tabular-nums'] },
    socPct: { fontFamily: FONT_FAMILIES.bold, fontSize: 19, fontWeight: '700', marginBottom: 5, marginLeft: 3 },
    seg: { flexDirection: 'row', borderRadius: 14, padding: 3, marginTop: 2 },
    segItem: { minHeight: 34, paddingHorizontal: 12, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    segText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5, fontWeight: '700' },
    vehicleBar: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, marginTop: 6 },
    vehicleName: { fontFamily: FONT_FAMILIES.bold, fontSize: 13.5, fontWeight: '700' },
    vehicleReg: { fontFamily: FONT_FAMILIES.medium, fontSize: 11.5, fontWeight: '500', marginTop: 1 },
    vehicleChange: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    vehicleChangeText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5, fontWeight: '700' },
    startStrip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 34, borderRadius: 12, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6, marginTop: 8 },
    startLabel: { flex: 1, fontFamily: FONT_FAMILIES.bold, fontSize: 12.5, fontWeight: '700' },
    startClock: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
    tilesGrid: { gap: 16 },
    tilesRow: { flexDirection: 'row', gap: 16 },
    tile: { flex: 1, borderRadius: 16, padding: 12, justifyContent: 'space-between', minHeight: 74 },
    tileTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    tileIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    tileLabel: { fontFamily: FONT_FAMILIES.bold, fontSize: 12, fontWeight: '700', flex: 1 },
    tileValRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 6 },
    tileVal: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 21, lineHeight: 25, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
    tileUnit: { fontFamily: FONT_FAMILIES.bold, fontSize: 12, fontWeight: '700' },
    stopBar: { paddingHorizontal: 16, paddingTop: 16, borderTopWidth: 1, gap: 16 },
    autoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
    autoIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    autoTitle: { fontFamily: FONT_FAMILIES.bold, fontSize: 13.5, fontWeight: '700' },
    autoSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 11.5, fontWeight: '500', marginTop: 1 },
    autoActionPill: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 10 },
    autoActionText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
    stopBtn: { height: 52, borderRadius: 16, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 16 },
    stopTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 16.5, fontWeight: '800', color: '#FFFFFF' },
    stopSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, fontWeight: '500', color: 'rgba(255,255,255,0.88)', marginTop: 1 },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
    sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
    grab: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: 12 },
    sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    sheetTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
    emptyCars: { fontFamily: FONT_FAMILIES.medium, fontSize: 14, paddingVertical: 16 },
    carRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderTopWidth: StyleSheet.hairlineWidth },
    carName: { fontFamily: FONT_FAMILIES.bold, fontSize: 16, fontWeight: '700' },
    carSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 13.5, fontWeight: '500', marginTop: 2 },
});
