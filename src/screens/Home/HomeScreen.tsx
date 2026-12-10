import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    Animated,
    PanResponder,
    Platform,
    Pressable,
    ScrollView,
    ScrollViewInstance,
    StyleSheet,
    View,
    useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import MapView, { Marker, PROVIDER_DEFAULT, PROVIDER_GOOGLE } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import {
    Search,
    X,
    Tag,
    CircleCheck,
    CreditCard,
    Landmark,
    Plus,
    SlidersHorizontal,
    Utensils,
    LocateFixed,
    ArrowUpRight,
    Wifi,
    ShoppingBag,
    User,
    Plug,
    Zap,
    BellRing,
} from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useVehicles } from '../../context/VehicleContext';
import { useCharging } from '../../context/ChargingContext';
import { useFavorites } from '../../context/FavoritesContext';
import { useIndiaChargingStations } from '../../hooks/useIndiaChargingStations';
import { Station } from '../../constants/Stations';
import {
    DEFAULT_MAP_FILTERS,
    MapFilterSheet,
    MapFilterState,
    countMapFilters,
    stationMatchesMapFilters,
} from '../../components/MapFilterSheet';
import { DcPinIcon } from '../../components/DcPinIcon';
import { CarPinIcon } from '../../components/CarPinIcon';
import { Ccs2Icon } from '../../components/Ccs2Icon';
import { Type2Icon } from '../../components/Type2Icon';
import { Glass, GlassButton } from '../../components/glass/Glass';
import { PlaceSearchModal } from '../../components/PlaceSearchModal';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { DEFAULT_REGION, distanceKm } from '../../utils/geo';
import { allInPrice, formatRupees } from '../../utils/pulse';

type QuickFilter = '' | 'CCS2' | 'Type 2' | 'Available' | 'ATM' | 'Restaurant';

const NEARBY_KM = 25;
const NEARBY_MAX = 12;

const DARK_MAP_STYLE = [
    { elementType: 'geometry', stylers: [{ color: '#14161C' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#8E8E93' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#0B0C10' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#242730' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0B0C10' }] },
];

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

function fmtTrackTimer(sec: number) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Home (iOS 27 design): full-screen map, glass search bar with Iris and mic, filter chips,
 * wallet pill, coloured pins, and a glass bottom sheet with the nearby hubs.
 */
export default function HomeScreen({ navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { width: screenW } = useWindowDimensions();
    const { user, selectedVehicle } = useVehicles();
    const { activeSession, trackedChargers, stopTrackingCharger } = useCharging();
    const { isFavorite } = useFavorites();
    const { stations: allStations, isLoading } = useIndiaChargingStations();

    const mapRef = useRef<MapView>(null);
    const listRef = useRef<ScrollViewInstance>(null);
    const [search, setSearch] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const [selectedPlace, setSelectedPlace] = useState<{ title: string; latitude: number; longitude: number } | null>(null);
    const [quick, setQuick] = useState<QuickFilter>('');
    const [criteria, setCriteria] = useState<MapFilterState>(DEFAULT_MAP_FILTERS);
    const [sheetOpen, setSheetOpen] = useState(false);
    const [userLoc, setUserLoc] = useState<{ latitude: number; longitude: number } | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const { status } = await Location.requestForegroundPermissionsAsync();
                if (status !== 'granted') return;
                const last = await Location.getLastKnownPositionAsync({});
                if (last && mounted) setUserLoc(last.coords);
                const fix = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
                if (fix && mounted) setUserLoc(fix.coords);
            } catch {
                // Location is optional
            }
        })();
        return () => {
            mounted = false;
        };
    }, []);

    const stations = useMemo(() => {
        const ref = selectedPlace ?? userLoc ?? DEFAULT_REGION;
        const q = search.trim().toLowerCase();
        const list = allStations
            .filter((s) => {
                if (q && !`${s.name} ${s.address}`.toLowerCase().includes(q)) return false;
                if (!stationMatchesMapFilters(s, criteria)) return false;
                if (quick === 'CCS2' || quick === 'Type 2') return s.connectors.some((c) => c.type === quick);
                if (quick === 'Available') return s.connectors.some((c) => c.status === 'Available');
                if (quick === 'ATM') return s.amenities.some((a) => /atm|bank/i.test(a));
                if (quick === 'Restaurant') return s.amenities.some((a) => /restaurant|food court|cafe|coffee/i.test(a));
                return true;
            })
            .map((s) => {
                const d = distanceKm(ref.latitude, ref.longitude, s.latitude, s.longitude);
                return { ...s, distanceKm: Number(d.toFixed(1)), etaMinutes: Math.max(3, Math.round(d * 1.6)) };
            });
        const byDistance = list.sort((a, b) => a.distanceKm - b.distanceKm);
        const close = byDistance.filter((s) => s.distanceKm <= NEARBY_KM);
        const nearby = (close.length && !q ? close : byDistance).slice(0, NEARBY_MAX);
        return nearby;
    }, [allStations, search, criteria, quick, userLoc]);

    const selected = stations.find((s) => s.id === selectedId) ?? stations[0];

    useEffect(() => {
        if (!selected) return;
        mapRef.current?.animateToRegion(
            { latitude: selected.latitude - 0.012, longitude: selected.longitude, latitudeDelta: 0.06, longitudeDelta: 0.06 },
            450
        );
    }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

    const openStation = (s: Station) => navigation.navigate('StationDetails', { stationId: s.id, stationSnapshot: s });
    const filterCount = countMapFilters(criteria);

    const panelBg = isDark ? 'rgba(44,44,46,0.94)' : 'rgba(255,255,255,0.92)';
    const TILE_W = Math.min(280, screenW - 64);
    const TILE_GAP = 8;
    const TILE_STEP = TILE_W + TILE_GAP;
    const TILE_SIDE_PAD = Math.max(16, (screenW - TILE_W) / 2);
    const NAV_H = insets.bottom + 96;
    const snapOffsets = useMemo(
        () => stations.map((_, i) => (i === 0 ? 0 : Math.max(0, 16 + i * TILE_STEP - TILE_SIDE_PAD))),
        [stations, TILE_STEP, TILE_SIDE_PAD]
    );

    const scrollToTileIndex = (idx: number) => {
        if (idx < 0 || idx >= snapOffsets.length) return;
        listRef.current?.scrollTo({ x: snapOffsets[idx], animated: true });
    };

    const syncCenteredStation = (offsetX: number) => {
        if (stations.length === 0 || snapOffsets.length === 0) return;
        let bestIdx = 0;
        let bestDist = Math.abs(offsetX - snapOffsets[0]);
        for (let i = 1; i < snapOffsets.length; i++) {
            const d = Math.abs(offsetX - snapOffsets[i]);
            if (d < bestDist) {
                bestDist = d;
                bestIdx = i;
            }
        }
        const centered = stations[bestIdx];
        if (centered && centered.id !== selected?.id) {
            tap();
            setSelectedId(centered.id);
        }
    };

    const chips: { id: QuickFilter; label: string; icon: (c: string) => React.ReactNode }[] = [
        { id: 'CCS2', label: 'CCS2', icon: (c) => <Ccs2Icon size={16} color={c} /> },
        { id: 'Type 2', label: 'Type 2', icon: (c) => <Type2Icon size={16} color={c} /> },
        { id: 'Available', label: 'Available', icon: (c) => <CircleCheck size={16} color={quick === 'Available' ? c : colors.success} /> },
        { id: 'ATM', label: 'ATM', icon: (c) => <Landmark size={15} color={c} /> },
        { id: 'Restaurant', label: 'Restaurant', icon: (c) => <Utensils size={15} color={c} /> },
    ];

    const pinColor = (s: Station) => {
        if (s.id === selected?.id) return colors.primary;
        return s.connectors.some((c) => c.status === 'Available') ? colors.success : colors.error;
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <MapView
                ref={mapRef}
                style={StyleSheet.absoluteFill}
                provider={Platform.OS === 'ios' ? PROVIDER_DEFAULT : PROVIDER_GOOGLE}
                initialRegion={selected ? { latitude: selected.latitude, longitude: selected.longitude, latitudeDelta: 0.06, longitudeDelta: 0.06 } : DEFAULT_REGION}
                customMapStyle={Platform.OS === 'android' && isDark ? DARK_MAP_STYLE : undefined}
                userInterfaceStyle={isDark ? 'dark' : 'light'}
                showsUserLocation={false}
                showsMyLocationButton={false}
                pitchEnabled={false}
            >
                {stations.map((s) => {
                    const sel = s.id === selected?.id;
                    return (
                        <Marker
                            key={s.id}
                            coordinate={{ latitude: s.latitude, longitude: s.longitude }}
                            anchor={{ x: 0.5, y: 0.95 }}
                            zIndex={sel ? 999 : 1}
                            onPress={() => {
                                tap();
                                setSelectedId(s.id);
                                const i = stations.findIndex((x) => x.id === s.id);
                                scrollToTileIndex(i);
                            }}
                        >
                            <DcPinIcon size={sel ? 54 : 42} color={pinColor(s)} iconColor="#FFFFFF" stroke="#FFFFFF" strokeWidth={1.6} />
                        </Marker>
                    );
                })}
                {userLoc ? (
                    <Marker coordinate={userLoc} anchor={{ x: 0.5, y: 0.5 }} zIndex={1000}>
                        <View style={{ width: 52, height: 52 }}>
                            <CarPinIcon size={44} color={colors.primary} />
                        </View>
                    </Marker>
                ) : null}
            </MapView>

            {/* Top: search, avatar, filter chips */}
            <View style={{ paddingTop: insets.top + 6 }} pointerEvents="box-none">
                <View style={[styles.pad, styles.searchRow]}>
                    <Pressable
                        accessibilityRole="search"
                        accessibilityLabel="Search places or stations"
                        onPress={() => {
                            tap();
                            setSearchOpen(true);
                        }}
                        style={{ flex: 1 }}
                    >
                        <Glass radius={28} interactive style={[styles.search, { backgroundColor: panelBg, paddingRight: selectedPlace || search ? 8 : 16 }]}>
                            <Search size={19} color={colors.textMuted} strokeWidth={2} />
                            <ThemedText
                                style={[styles.searchPlaceholder, { color: selectedPlace || search ? colors.text : colors.textMuted }]}
                                numberOfLines={1}
                                ellipsizeMode="tail"
                                adjustsFontSizeToFit={false}
                            >
                                {selectedPlace?.title || search || 'Search stations…'}
                            </ThemedText>
                            {selectedPlace || search ? (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="Clear search"
                                    hitSlop={6}
                                    onPress={(e) => {
                                        e.stopPropagation?.();
                                        tap();
                                        setSelectedPlace(null);
                                        setSearch('');
                                        if (userLoc) {
                                            mapRef.current?.animateToRegion({ ...userLoc, latitudeDelta: 0.06, longitudeDelta: 0.06 }, 450);
                                        }
                                    }}
                                    style={[styles.mic, { backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(120,120,128,0.14)' }]}
                                >
                                    <X size={18} color={colors.text} />
                                </Pressable>
                            ) : null}
                        </Glass>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={() => { tap(); navigation.navigate('Profile'); }}>
                        <Glass radius={24} interactive style={[styles.avatarBtn, { backgroundColor: colors.primaryStrong }]}>
                            <ThemedText style={[styles.avatarText, { color: '#FFFFFF' }]}>{(user.fullName || 'U').charAt(0).toUpperCase()}</ThemedText>
                        </Glass>
                    </Pressable>
                </View>

                <View style={[styles.pad, styles.chipRow]}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={styles.chips}>
                        {chips.map((c) => {
                            const active = quick === c.id;
                            const fg = active ? '#FFFFFF' : colors.text;
                            return (
                                <Pressable
                                    key={c.id}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: active }}
                                    onPress={() => {
                                        tap();
                                        setQuick((q) => (q === c.id ? '' : c.id));
                                    }}
                                >
                                    <Glass radius={22} tint={active ? colors.primaryStrong : undefined} style={[styles.chip, { backgroundColor: active ? colors.primaryStrong : panelBg }]}>
                                        {c.icon(fg)}
                                        <ThemedText style={[styles.chipText, { color: fg }]}>{c.label}</ThemedText>
                                    </Glass>
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                </View>

                {/* Wallet pill below filters in the right corner */}
                <View style={[styles.pad, styles.walletRow]} pointerEvents="box-none">
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Wallet balance ${formatRupees(user.walletBalance, 2)}. Tap to open wallet`}
                        onPress={() => {
                            tap();
                            navigation.navigate('Wallet');
                        }}
                        style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}
                    >
                        <Glass radius={22} interactive style={[styles.walletPill, { backgroundColor: panelBg }]}>
                            <View style={[styles.walletIconWrap, { backgroundColor: 'rgba(111, 190, 68, 0.18)' }]}>
                                <CreditCard size={14} color={colors.success} />
                            </View>
                            <ThemedText style={[styles.walletValue, { color: colors.text }]} numberOfLines={1}>
                                {formatRupees(user.walletBalance, 0)}
                            </ThemedText>
                            <View style={[styles.walletPlus, { backgroundColor: colors.primarySoft }]}>
                                <Plus size={12} color={colors.primary} strokeWidth={2.8} />
                            </View>
                        </Glass>
                    </Pressable>
                </View>
            </View>

            {/* Right-hand glass buttons */}
            <View
                style={[
                    styles.side,
                    {
                        bottom:
                            activeSession && activeSession.status !== 'COMPLETED' && activeSession.status !== 'STOPPED'
                                ? NAV_H + 206
                                : trackedChargers.length > 0
                                  ? NAV_H + 112
                                  : NAV_H + 178,
                    },
                ]}
                pointerEvents="box-none"
            >
                <GlassButton label="Filters" size={44} onPress={() => setSheetOpen(true)} tint={filterCount > 0 ? colors.primaryStrong : undefined}>
                    <SlidersHorizontal size={19} color={filterCount > 0 ? '#FFFFFF' : colors.text} />
                </GlassButton>
                <GlassButton
                    label="Center on me"
                    size={44}
                    onPress={() => userLoc && mapRef.current?.animateToRegion({ ...userLoc, latitudeDelta: 0.05, longitudeDelta: 0.05 }, 500)}
                >
                    <LocateFixed size={19} color={colors.text} />
                </GlassButton>
            </View>

            {/* Active charging tile (replaces nearby stations while charging) OR Nearby stations */}
            <View style={[styles.strip, { bottom: NAV_H }]} pointerEvents="box-none">
                {activeSession && activeSession.status !== 'COMPLETED' && activeSession.status !== 'STOPPED' ? (
                    (() => {
                        const startSoc = Math.round(activeSession.startSoc ?? 20);
                        const soc = Math.round(activeSession.currentSoc ?? startSoc);
                        const targetSoc = Math.round(activeSession.targetSoc ?? 80);
                        const kw = activeSession.currentPowerKw ?? 0;
                        const chartW = Math.max(200, screenW - 56);
                        const chartH = 44;
                        const padX = 6;
                        const usableW = chartW - padX * 2;
                        const xOfSoc = (p: number) => padX + (Math.max(0, Math.min(100, p)) / 100) * usableW;
                        const yOfSoc = (p: number) => chartH - 8 - (Math.max(0, Math.min(100, p)) / 100) * (chartH - 16);
                        const startX = xOfSoc(startSoc);
                        const startY = yOfSoc(startSoc);
                        const curX = Math.max(startX + 6, xOfSoc(soc));
                        const curY = yOfSoc(soc);
                        const tgtX = xOfSoc(targetSoc);
                        const tgtY = yOfSoc(targetSoc);
                        const midX = (startX + curX) / 2;
                        const lineD = `M${startX.toFixed(1)} ${startY.toFixed(1)} C${midX.toFixed(1)} ${startY.toFixed(1)} ${midX.toFixed(1)} ${curY.toFixed(1)} ${curX.toFixed(1)} ${curY.toFixed(1)}`;
                        const areaD = `${lineD} L${curX.toFixed(1)} ${chartH} L${startX.toFixed(1)} ${chartH} Z`;
                        const remMidX = (curX + tgtX) / 2;
                        const remD = tgtX > curX + 2
                            ? `M${curX.toFixed(1)} ${curY.toFixed(1)} C${remMidX.toFixed(1)} ${curY.toFixed(1)} ${remMidX.toFixed(1)} ${tgtY.toFixed(1)} ${tgtX.toFixed(1)} ${tgtY.toFixed(1)}`
                            : '';
                        return (
                            <>
                                <View style={styles.stripHead}>
                                    <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Charging now</ThemedText>
                                    <View style={[styles.live, { backgroundColor: 'rgba(52,199,89,0.16)' }]}>
                                        <View style={[styles.liveDot, { backgroundColor: colors.success }]} />
                                        <ThemedText style={[styles.liveText, { color: colors.success }]}>{kw} kW live</ThemedText>
                                    </View>
                                </View>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={`Charging at ${activeSession.stationName}, ${soc} percent. Open session`}
                                    onPress={() => navigation.navigate('ChargingSession', { stationId: activeSession.stationId, connectorId: activeSession.connectorId })}
                                    style={({ pressed }) => [{ paddingHorizontal: 16, opacity: pressed ? 0.88 : 1 }]}
                                >
                                    <Glass radius={24} interactive style={styles.card}>
                                        <View style={styles.cardTop}>
                                            <View style={[styles.plugTile, { backgroundColor: 'rgba(52,199,89,0.16)' }]}>
                                                <Zap size={20} color={colors.success} fill={colors.success} />
                                            </View>
                                            <View style={{ flex: 1, minWidth: 0 }}>
                                                <ThemedText
                                                    style={[styles.cardName, { color: colors.text }]}
                                                    numberOfLines={1}
                                                    ellipsizeMode="tail"
                                                    adjustsFontSizeToFit={false}
                                                >
                                                    {activeSession.stationName}
                                                </ThemedText>
                                                <ThemedText style={[styles.cardSub, { color: colors.textMuted }]} numberOfLines={1}>
                                                    {activeSession.energyDeliveredKwh.toFixed(1)} kWh · {formatRupees(activeSession.totalCost, 0)}
                                                </ThemedText>
                                            </View>
                                            <ThemedText style={[styles.liveSoc, { color: colors.success }]}>{soc}%</ThemedText>
                                            <View style={[styles.arrow, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(120,120,128,0.14)' }]}>
                                                <ArrowUpRight size={16} color={colors.text} />
                                            </View>
                                        </View>
                                        <View style={styles.miniGraph}>
                                            <Svg width={chartW} height={chartH}>
                                                <Defs>
                                                    <SvgGradient id="homeChargeFill" x1="0" y1="0" x2="0" y2="1">
                                                        <Stop offset="0" stopColor={colors.success} stopOpacity="0.28" />
                                                        <Stop offset="1" stopColor={colors.success} stopOpacity="0.02" />
                                                    </SvgGradient>
                                                </Defs>
                                                {remD ? (
                                                    <Path d={remD} fill="none" stroke={colors.border} strokeWidth={2} strokeDasharray="4 4" strokeLinecap="round" />
                                                ) : null}
                                                <Path d={areaD} fill="url(#homeChargeFill)" />
                                                <Path d={lineD} fill="none" stroke={colors.success} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                                                <Circle cx={startX} cy={startY} r={3.5} fill={colors.textMuted} />
                                                <Circle cx={curX} cy={curY} r={7} fill={colors.success} opacity={0.22} />
                                                <Circle cx={curX} cy={curY} r={4} fill={colors.success} />
                                            </Svg>
                                            <View style={styles.graphLabels}>
                                                <ThemedText style={[styles.graphLabel, { color: colors.textMuted }]}>Start · {startSoc}%</ThemedText>
                                                <ThemedText style={[styles.graphLabel, { color: colors.success }]}>Ongoing · {soc}%</ThemedText>
                                            </View>
                                        </View>
                                    </Glass>
                                </Pressable>
                            </>
                        );
                    })()
                ) : trackedChargers.length > 0 ? (
                    <>
                        <View style={styles.stripHead}>
                            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>
                                {trackedChargers.length === 1 ? 'Tracking charger' : `Tracking ${trackedChargers.length} chargers`}
                            </ThemedText>
                            <View style={[styles.live, { backgroundColor: 'rgba(255,149,0,0.16)' }]}>
                                <View style={[styles.liveDot, { backgroundColor: colors.warning }]} />
                                <ThemedText style={[styles.liveText, { color: colors.warning, fontVariant: ['tabular-nums'] }]}>
                                    {fmtTrackTimer(trackedChargers[0].remainingSeconds)}
                                </ThemedText>
                            </View>
                        </View>
                        <ScrollView
                            horizontal
                            scrollEnabled={trackedChargers.length > 1}
                            showsHorizontalScrollIndicator={false}
                            snapToInterval={TILE_W + 10}
                            decelerationRate="fast"
                            contentContainerStyle={styles.list}
                        >
                            {trackedChargers.map((t) => (
                                <Pressable
                                    key={t.key}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Tracking charger ${t.chargerId} at ${t.stationName}, ${fmtTrackTimer(t.remainingSeconds)} remaining`}
                                    onPress={() => {
                                        tap();
                                        const match = allStations.find((s) => s.id === t.stationId);
                                        navigation.navigate('StationDetails', {
                                            stationId: t.stationId,
                                            ...(match ? { stationSnapshot: match } : null),
                                        });
                                    }}
                                    style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}
                                >
                                    <Glass
                                        radius={24}
                                        interactive
                                        style={[
                                            styles.card,
                                            { width: trackedChargers.length === 1 ? screenW - 32 : TILE_W },
                                        ]}
                                    >
                                        <View style={styles.cardTop}>
                                            <View style={[styles.plugTile, { backgroundColor: 'rgba(255,149,0,0.16)' }]}>
                                                <BellRing size={20} color={colors.warning} />
                                            </View>
                                            <View style={{ flex: 1, minWidth: 0 }}>
                                                <ThemedText
                                                    style={[styles.cardName, { color: colors.text }]}
                                                    numberOfLines={1}
                                                    ellipsizeMode="tail"
                                                    adjustsFontSizeToFit={false}
                                                >
                                                    {t.stationName}
                                                </ThemedText>
                                                <ThemedText style={[styles.cardSub, { color: colors.textMuted, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
                                                    Charger {t.chargerId} · {fmtTrackTimer(t.remainingSeconds)} left
                                                </ThemedText>
                                            </View>
                                            <Pressable
                                                accessibilityRole="button"
                                                accessibilityLabel={`Stop tracking charger ${t.chargerId}`}
                                                hitSlop={6}
                                                onPress={(e) => {
                                                    e.stopPropagation?.();
                                                    tap();
                                                    stopTrackingCharger(t.stationId, t.chargerId);
                                                }}
                                                style={({ pressed }) => [
                                                    styles.trackStopBtn,
                                                    {
                                                        backgroundColor: 'rgba(255,149,0,0.16)',
                                                        opacity: pressed ? 0.72 : 1,
                                                    },
                                                ]}
                                            >
                                                <X size={13} color={colors.warning} strokeWidth={2.8} />
                                                <ThemedText style={[styles.trackStopText, { color: colors.warning }]}>Stop</ThemedText>
                                            </Pressable>
                                        </View>
                                    </Glass>
                                </Pressable>
                            ))}
                        </ScrollView>
                    </>
                ) : (
                    <>
                        <View style={styles.stripHead}>
                            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>
                                Nearby stations
                            </ThemedText>
                        </View>
                        <ScrollView
                            ref={listRef}
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            snapToOffsets={snapOffsets.length > 1 ? snapOffsets : undefined}
                            decelerationRate="fast"
                            scrollEventThrottle={16}
                            onScrollEndDrag={(e) => {
                                if (Math.abs(e.nativeEvent.velocity?.x ?? 0) < 0.2) {
                                    syncCenteredStation(e.nativeEvent.contentOffset.x);
                                }
                            }}
                            onMomentumScrollEnd={(e) => syncCenteredStation(e.nativeEvent.contentOffset.x)}
                            contentContainerStyle={[styles.list, { paddingLeft: 16, paddingRight: TILE_SIDE_PAD }]}
                        >
                            {stations.length === 0 ? (
                                <Glass radius={24} style={[styles.card, { width: TILE_W }]}>
                                    <ThemedText style={[styles.cardName, { color: colors.text }]}>{isLoading ? 'Finding chargers…' : 'No stations match'}</ThemedText>
                                    {!isLoading ? <ThemedText style={[styles.cardSub, { color: colors.textMuted }]}>Try another filter or search.</ThemedText> : null}
                                </Glass>
                            ) : null}
                            {stations.map((s, idx) => {
                                const free = s.connectors.filter((c) => c.status === 'Available').length;
                                const best = [...s.connectors].sort((a, b) => b.power - a.power)[0];
                                const minPrice = Math.min(...s.connectors.map((c) => c.pricePerKWh));
                                const sel = s.id === selected?.id;
                                const fits = selectedVehicle ? s.connectors.some((c) => c.type === selectedVehicle.connectorType) : true;
                                const chipBg = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(120,120,128,0.14)';
                                return (
                                    <Pressable
                                        key={s.id}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${s.name}, ${free} of ${s.connectors.length} available`}
                                        onPress={() => {
                                            if (sel) {
                                                openStation(s);
                                            } else {
                                                tap();
                                                setSelectedId(s.id);
                                                scrollToTileIndex(idx);
                                            }
                                        }}
                                    >
                                        <Glass
                                            radius={24}
                                            interactive
                                            style={[
                                                styles.card,
                                                { width: TILE_W },
                                                sel ? { borderColor: colors.primary, borderWidth: 2 } : undefined,
                                            ]}
                                        >
                                        <View style={styles.cardTop}>
                                            <View style={[styles.plugTile, { backgroundColor: colors.primarySoft }]}>
                                                <Plug size={20} color={colors.primary} />
                                            </View>
                                            <View style={{ flex: 1, minWidth: 0 }}>
                                                <ThemedText
                                                    style={[styles.cardName, { color: colors.text }]}
                                                    numberOfLines={1}
                                                    ellipsizeMode="tail"
                                                    adjustsFontSizeToFit={false}
                                                >
                                                    {s.name}
                                                </ThemedText>
                                                <ThemedText style={[styles.cardSub, { color: colors.textMuted }]} numberOfLines={1}>
                                                    {s.distanceKm} km · {s.etaMinutes} min · {s.openTime === '24/7' ? '24 hrs' : s.openTime}
                                                </ThemedText>
                                            </View>
                                            <Pressable
                                                accessibilityRole="button"
                                                accessibilityLabel={`Open ${s.name}`}
                                                onPress={() => openStation(s)}
                                                style={[styles.arrow, { backgroundColor: chipBg }]}
                                            >
                                                <ArrowUpRight size={16} color={colors.text} />
                                            </Pressable>
                                        </View>
                                        <View style={styles.pills}>
                                            <View style={[styles.pill, { backgroundColor: free > 0 ? 'rgba(52,199,89,0.16)' : 'rgba(255,59,48,0.14)' }]}>
                                                <View style={[styles.pillDot, { backgroundColor: free > 0 ? colors.success : colors.error }]} />
                                                <ThemedText style={[styles.pillText, { color: free > 0 ? colors.success : colors.error }]}>{free}/{s.connectors.length}</ThemedText>
                                            </View>
                                            {best ? (
                                                <View style={[styles.pill, { backgroundColor: chipBg }]}>
                                                    <ThemedText style={[styles.pillText, { color: colors.text }]}>{best.power} kW {best.currentType ?? (best.power >= 50 ? 'DC' : 'AC')}</ThemedText>
                                                </View>
                                            ) : null}
                                            <View style={[styles.pill, { backgroundColor: chipBg }]}>
                                                <ThemedText style={[styles.pillText, { color: colors.text }]}>₹{allInPrice(minPrice).toFixed(1)}/kWh</ThemedText>
                                            </View>
                                            {!fits ? (
                                                <View style={[styles.pill, { backgroundColor: 'rgba(255,149,0,0.16)' }]}>
                                                    <ThemedText style={[styles.pillText, { color: colors.warning }]}>Plug mismatch</ThemedText>
                                                </View>
                                            ) : null}
                                        </View>
                                        </Glass>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    </>
                )}
            </View>

            <MapFilterSheet visible={sheetOpen} criteria={criteria} onClose={() => setSheetOpen(false)} onApply={(c) => { setCriteria(c); setSheetOpen(false); }} />

            <PlaceSearchModal
                visible={searchOpen}
                onClose={() => setSearchOpen(false)}
                placeholder="Search places or stations…"
                initialQuery={selectedPlace?.title ?? search}
                bias={selectedPlace ?? userLoc ?? DEFAULT_REGION}
                variant="glass"
                stations={allStations}
                onSelectPlace={(p) => {
                    setSelectedPlace({ title: p.title, latitude: p.latitude, longitude: p.longitude });
                    setSearch('');
                    setSelectedId(null);
                    mapRef.current?.animateToRegion(
                        { latitude: p.latitude - 0.012, longitude: p.longitude, latitudeDelta: 0.06, longitudeDelta: 0.06 },
                        500
                    );
                }}
                onSelectStation={(st) => {
                    setSelectedPlace(null);
                    setSearch('');
                    setSelectedId(st.id);
                    const idx = stations.findIndex((x) => x.id === st.id);
                    if (idx >= 0) scrollToTileIndex(idx);
                }}
                onSubmitFallback={(q) => {
                    setSelectedPlace(null);
                    setSearch(q);
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    pad: { paddingHorizontal: 16 },
    searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    avatarBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 18, fontWeight: '800' },
    search: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 16, paddingRight: 8 },
    searchPlaceholder: { flex: 1, fontSize: 15, fontWeight: '500' },
    mic: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    chipRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
    chips: { gap: 8, paddingRight: 4 },
    chip: { height: 36, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
    chipText: { fontSize: 13, fontWeight: '600' },
    walletRow: { alignItems: 'flex-end', marginTop: 8 },
    walletPill: { height: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, paddingRight: 8 },
    walletIconWrap: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    walletPlus: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    walletValue: { fontFamily: FONT_FAMILIES.bold, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
    side: { position: 'absolute', right: 16, gap: 8 },
    strip: { position: 'absolute', left: 0, right: 0 },
    stripHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 8 },
    sheetTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
    live: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 26, paddingHorizontal: 8, borderRadius: 13 },
    liveDot: { width: 6, height: 6, borderRadius: 3 },
    liveText: { fontSize: 12, fontWeight: '700' },
    list: { paddingHorizontal: 16, gap: 8 },
    card: { borderRadius: 22, padding: 12, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    plugTile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    cardName: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontWeight: '700', letterSpacing: -0.2 },
    cardSub: { fontSize: 12, fontWeight: '500', marginTop: 1.0 },
    trackStopBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17 },
    trackStopText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13, fontWeight: '700' },
    arrow: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
    pill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 26, paddingHorizontal: 8, borderRadius: 13 },
    pillDot: { width: 6, height: 6, borderRadius: 3 },
    pillText: { fontSize: 12, fontWeight: '600' },
    liveSoc: { fontSize: 20, fontWeight: '800', letterSpacing: -0.5, marginRight: 4 },
    miniGraph: { marginTop: 10, alignItems: 'center' },
    graphLabels: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
    graphLabel: { fontSize: 11, fontWeight: '700' },
});
