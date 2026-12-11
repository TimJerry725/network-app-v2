import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT, PROVIDER_GOOGLE } from 'react-native-maps';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Search, Zap, ArrowUpRight, Plus, Route, Car, History, ChevronDown, ChevronUp, ScanLine, BellRing, X } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { Tile, Eyebrow, IconDot, Pill, useBento } from '../../components/bento/Bento';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useVehicles } from '../../context/VehicleContext';
import { useCharging } from '../../context/ChargingContext';
import { useSavedTrips } from '../../context/SavedTripsContext';
import { useIndiaChargingStations } from '../../hooks/useIndiaChargingStations';
import { DEFAULT_REGION, distanceKm, greeting } from '../../utils/geo';
import { formatRupees } from '../../utils/pulse';
import { FONT_FAMILIES } from '../../constants/Tokens';

const NEAR_KM = 5;
const FALLBACK_KM = 25;

function fmtTrackTimer(sec: number) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function cityFromAddress(address?: string): string {
    if (!address) return '';
    const parts = address.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 2) return parts[1].replace(/\b\d{3}\s*\d{3}\b/g, '').trim();
    return parts[0] ?? '';
}

/** Home (neo-bento): one calm grid of pastel tiles. Each tile answers one question. */
export default function HomeScreen({ navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const { user, vehicles, selectedVehicle } = useVehicles();
    const { activeSession, sessionHistory, trackedChargers, stopTrackingCharger } = useCharging();
    const { savedTrips } = useSavedTrips();
    const { stations: all } = useIndiaChargingStations();
    const defaultVehicle = selectedVehicle ?? vehicles[0] ?? null;
    const [userLoc, setUserLoc] = useState<{ latitude: number; longitude: number } | null>(null);
    const mapRef = useRef<MapView>(null);
    const [listOpen, setListOpen] = useState(false);
    const toggleList = () => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setListOpen((v) => !v);
    };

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
                // optional
            }
        })();
        return () => {
            mounted = false;
        };
    }, []);

    const ref = userLoc ?? DEFAULT_REGION;
    const withDistance = useMemo(
        () =>
            all
                .map((s) => ({ ...s, dist: distanceKm(ref.latitude, ref.longitude, s.latitude, s.longitude) }))
                .sort((a, b) => a.dist - b.dist),
        [all, ref.latitude, ref.longitude]
    );
    const radius = withDistance.some((s) => s.dist <= NEAR_KM) ? NEAR_KM : FALLBACK_KM;
    const nearby = withDistance.filter((s) => s.dist <= radius);
    const nearestList = withDistance.slice(0, 5);

    const blue = useBento('blue');
    const mint = useBento('mint');
    const lilac = useBento('lilac');
    const ink = useBento('ink');
    const sun = useBento('sun');
    const gap = 8;
    useEffect(() => {
        const pts = (listOpen ? nearestList : nearestList.slice(0, 1)).map((f) => ({ latitude: f.latitude, longitude: f.longitude }));
        if (!pts.length) return;
        mapRef.current?.fitToCoordinates([...pts, { latitude: ref.latitude, longitude: ref.longitude }], {
            edgePadding: { top: 30, right: 30, bottom: 30, left: 30 },
            animated: true,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [listOpen, nearestList.map((f) => f.id).join(',')]);
    const openMap = () => navigation.navigate('NearbyMap');
    const initial = (user.fullName || 'U').charAt(0).toUpperCase();

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <ScrollView
                contentContainerStyle={{ paddingTop: insets.top + 4, paddingHorizontal: 12, paddingBottom: insets.bottom + 40 }}
                showsVerticalScrollIndicator={false}
            >
                {/* Header */}
                <View style={styles.header}>
                    <View style={{ flex: 1 }}>
                        <ThemedText style={[styles.hello, { color: colors.textMuted }]}>{greeting()}</ThemedText>
                        <ThemedText style={[styles.title, { color: colors.text }]}>Where to charge?</ThemedText>
                    </View>
                    <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={() => navigation.navigate('Profile')} style={[styles.avatar, { backgroundColor: isDark ? '#FFFFFF' : '#0B0B0F' }]}>
                        <ThemedText style={[styles.avatarText, { color: isDark ? '#0B0B0F' : '#FFFFFF' }]}>{initial}</ThemedText>
                    </Pressable>
                </View>

                {/* Search */}
                <Pressable accessibilityRole="search" accessibilityLabel="Search stations" onPress={openMap} style={[styles.search, { backgroundColor: colors.surface }]}>
                    <Search size={18} color={colors.textMuted} />
                    <ThemedText style={[styles.searchText, { color: colors.textMuted }]} numberOfLines={1}>
                        Search stations…
                    </ThemedText>
                </Pressable>

                {/* Nearest chargers: collapsed = closest station beside wallet/trips; expanded = full-width list of five */}
                {(() => {
                    const walletTile = (
                        <Tile tone="coral" padded={false} style={{ flex: 1, padding: 10, justifyContent: 'center' }} onPress={() => navigation.navigate('Wallet')} label="Wallet">
                            <Eyebrow tone="coral">WALLET</Eyebrow>
                            <ThemedText style={[styles.walletAmount, { color: '#FFFFFF' }]} numberOfLines={1} adjustsFontSizeToFit>
                                {formatRupees(user.walletBalance, 0)}
                            </ThemedText>
                            <Pill tone="coral" onPress={() => navigation.navigate('Wallet', { focusTopUp: true })} style={{ marginTop: 4, height: 26, paddingHorizontal: 10 }}>
                                <Plus size={12} color="#FFFFFF" />
                                <ThemedText style={styles.pillText}>Top up</ThemedText>
                            </Pill>
                        </Tile>
                    );
                    const tripTile = (
                        <Tile tone="lilac" padded={false} style={{ flex: 1, padding: 10, justifyContent: 'center' }} onPress={() => navigation.navigate('Main', { screen: 'Explore' })} label="Plan a trip">
                            <IconDot tone="lilac" size={30}>
                                <Route size={15} color={lilac.fg} />
                            </IconDot>
                            <ThemedText style={[styles.planTitle, { color: lilac.fg, marginTop: 4 }]} numberOfLines={1}>Plan a trip</ThemedText>
                            <ThemedText style={[styles.planSub, { color: lilac.sub }]} numberOfLines={1}>
                                {savedTrips.length ? `${savedTrips.length} saved` : 'Charge on the way'}
                            </ThemedText>
                        </Tile>
                    );
                    const head = (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ expanded: listOpen }}
                            accessibilityLabel={listOpen ? 'Collapse nearest chargers' : 'Expand to see 5 nearest chargers'}
                            onPress={toggleList}
                            style={[styles.sideHead, listOpen && { padding: 14, paddingBottom: 10 }]}
                        >
                            <IconDot tone="blue" size={listOpen ? 40 : 34}>
                                <Zap size={15} color={blue.fg} fill={blue.fg} />
                            </IconDot>
                            {listOpen ? (
                                <View style={{ flex: 1, marginLeft: 12 }}>
                                    <Eyebrow tone="blue">NEAREST CHARGERS</Eyebrow>
                                    <ThemedText style={[styles.tileTitle, { color: blue.fg, marginTop: 0 }]}>
                                        {nearestList.length} within {nearestList.length ? Math.ceil(nearestList[nearestList.length - 1].dist) : 0} km
                                    </ThemedText>
                                </View>
                            ) : null}
                            <IconDot tone="ink" size={30}>
                                {listOpen ? <ChevronUp size={15} color="#FFFFFF" /> : <ChevronDown size={15} color="#FFFFFF" />}
                            </IconDot>
                        </Pressable>
                    );

                    const closest = nearestList[0];
                    const closestCity = cityFromAddress(closest?.address);
                    const closestPower = closest
                        ? [...closest.connectors].sort((x, y) => y.power - x.power)[0]?.power
                        : undefined;
                    const closestEta = closest ? Math.max(3, Math.round(closest.dist * 1.6)) : undefined;
                    const closestFree = closest ? closest.connectors.filter((c) => c.status === 'Available').length : 0;
                    const closestTotal = closest ? closest.connectors.length : 0;

                    if (!listOpen) {
                        return (
                            <View style={[styles.row, { gap, alignItems: 'stretch' }]}>
                                <Tile tone="blue" padded={false} style={{ flex: 1.15 }}>
                                    {head}
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel={closest ? `Open ${closest.name} station details` : 'Finding chargers'}
                                        disabled={!closest}
                                        onPress={() => {
                                            if (closest) {
                                                navigation.navigate('StationDetails', { stationId: closest.id, stationSnapshot: closest });
                                            }
                                        }}
                                        style={({ pressed }) => [styles.sideBody, { opacity: pressed && closest ? 0.75 : 1 }]}
                                    >
                                        <View style={{ gap: 2 }}>
                                            <Eyebrow tone="blue" style={styles.nearestEyebrow}>NEAREST CHARGER</Eyebrow>
                                            <ThemedText
                                                style={[styles.nearestName, { color: blue.fg }]}
                                                numberOfLines={2}
                                                adjustsFontSizeToFit
                                                minimumFontScale={0.85}
                                            >
                                                {closest?.name ?? 'Finding chargers…'}
                                            </ThemedText>
                                            {closestCity ? (
                                                <ThemedText style={[styles.nearestCity, { color: blue.sub }]} numberOfLines={1}>
                                                    {closestCity}
                                                </ThemedText>
                                            ) : null}
                                            {closest ? (
                                                <ThemedText style={[styles.nearestMeta, { color: blue.sub }]} numberOfLines={1}>
                                                    {closest.dist.toFixed(1)} km · {closestEta} min away
                                                </ThemedText>
                                            ) : null}
                                        </View>
                                        {closest ? (
                                            <View style={styles.nearestBottomRow}>
                                                <View style={styles.kwBigRow}>
                                                    <ThemedText style={[styles.kwBig, { color: blue.fg }]}>
                                                        {closestPower ?? '—'}
                                                    </ThemedText>
                                                    <ThemedText style={[styles.kwBigUnit, { color: blue.sub }]}>kW</ThemedText>
                                                </View>
                                                <View style={styles.freeRow}>
                                                    <View style={[styles.freeDot, { backgroundColor: closestFree > 0 ? '#6FBE44' : '#FCA5A5' }]} />
                                                    <ThemedText style={[styles.nearestFree, { color: blue.fg }]} numberOfLines={1}>
                                                        {closestFree}/{closestTotal} free
                                                    </ThemedText>
                                                </View>
                                            </View>
                                        ) : null}
                                    </Pressable>
                                </Tile>
                                <View style={{ flex: 1, gap }}>
                                    {walletTile}
                                    {tripTile}
                                </View>
                            </View>
                        );
                    }
                    return (
                        <>
                            <Tile tone="blue" padded={false}>
                                {head}
                                <View style={styles.fastList}>
                                    {nearestList.map((st, i) => {
                                        const best = [...st.connectors].sort((x, y) => y.power - x.power)[0];
                                        const free = st.connectors.filter((c) => c.status === 'Available').length;
                                        const total = st.connectors.length;
                                        return (
                                            <Pressable
                                                key={st.id}
                                                accessibilityRole="button"
                                                accessibilityLabel={`${st.name}, ${st.dist.toFixed(1)} kilometres, ${best?.power ?? 0} kilowatt, ${free} of ${total} free`}
                                                onPress={() => navigation.navigate('StationDetails', { stationId: st.id, stationSnapshot: st })}
                                                style={({ pressed }) => [styles.fastCard, { backgroundColor: colors.surface, opacity: pressed ? 0.85 : 1 }]}
                                            >
                                                <View style={styles.rank}>
                                                    <ThemedText style={styles.rankText}>{i + 1}</ThemedText>
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <ThemedText style={[styles.fastName, { color: colors.text }]} numberOfLines={2}>{st.name}</ThemedText>
                                                    <ThemedText style={[styles.fastSub, { color: colors.textMuted }]} numberOfLines={1}>
                                                        {st.dist.toFixed(1)} km · {Math.max(3, Math.round(st.dist * 1.6))} min
                                                    </ThemedText>
                                                </View>
                                                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                                                    <View style={[styles.kwPill, { backgroundColor: colors.surfaceMuted }]}>
                                                        <ThemedText style={[styles.kwText, { color: colors.textMuted }]}>{best?.power ?? '—'} kW</ThemedText>
                                                    </View>
                                                    <View style={styles.freeRow}>
                                                        <View style={[styles.freeDot, { backgroundColor: free > 0 ? colors.success : colors.error }]} />
                                                        <ThemedText style={[styles.freeText, { color: free > 0 ? colors.success : colors.error }]}>{free}/{total} free</ThemedText>
                                                    </View>
                                                </View>
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            </Tile>
                            <View style={[styles.row, { gap, marginTop: gap }]}>
                                {walletTile}
                                {tripTile}
                            </View>
                        </>
                    );
                })()}

                {/* Around you: full-width map that follows the chargers list */}
                <Tile tone="white" padded={false} style={{ marginTop: gap }} onPress={openMap} label="Open map">
                    <View style={styles.aroundHead}>
                        <View style={{ flex: 1 }}>
                            <Eyebrow tone="white">AROUND YOU</Eyebrow>
                            <ThemedText style={[styles.tileTitle, { color: colors.text }]}>
                                {nearby.length} station{nearby.length === 1 ? '' : 's'} within {radius} km
                            </ThemedText>
                        </View>
                        <IconDot tone="white" size={40}>
                            <ArrowUpRight size={18} color={colors.text} />
                        </IconDot>
                    </View>
                    <View style={styles.mapWrap} pointerEvents="none">
                        <MapView
                            ref={mapRef}
                            style={StyleSheet.absoluteFill}
                            provider={Platform.OS === 'ios' ? PROVIDER_DEFAULT : PROVIDER_GOOGLE}
                            initialRegion={{ latitude: ref.latitude, longitude: ref.longitude, latitudeDelta: radius * 0.02, longitudeDelta: radius * 0.02 }}
                            scrollEnabled={false}
                            zoomEnabled={false}
                            rotateEnabled={false}
                            pitchEnabled={false}
                            userInterfaceStyle={isDark ? 'dark' : 'light'}
                            showsUserLocation={false}
                            toolbarEnabled={false}
                        >
                            {nearby
                                .filter((s) => !nearestList.some((f) => f.id === s.id))
                                .slice(0, 10)
                                .map((s) => (
                                    <Marker key={s.id} coordinate={{ latitude: s.latitude, longitude: s.longitude }} anchor={{ x: 0.5, y: 0.5 }}>
                                        <View style={[styles.mapDot, { backgroundColor: '#B8BDC7' }]} />
                                    </Marker>
                                ))}
                            {nearestList.slice(0, listOpen ? 5 : 1).map((s, i) => (
                                <Marker key={`f-${s.id}`} coordinate={{ latitude: s.latitude, longitude: s.longitude }} anchor={{ x: 0.5, y: 0.5 }} zIndex={10}>
                                    <View style={[styles.rankPin, { backgroundColor: i === 0 ? '#273A92' : '#0D132B' }]}>
                                        <ThemedText style={[styles.rankPinText, { color: '#FFFFFF' }]}>{i + 1}</ThemedText>
                                    </View>
                                </Marker>
                            ))}
                            <Marker coordinate={{ latitude: ref.latitude, longitude: ref.longitude }} anchor={{ x: 0.5, y: 0.5 }}>
                                <View style={[styles.mapDot, styles.me]} />
                            </Marker>
                        </MapView>
                    </View>
                </Tile>

                {/* Row: sessions + vehicles */}
                <View style={[styles.row, { gap, marginTop: gap }]}>
                    <Tile tone="white" style={{ flex: 1 }} onPress={() => navigation.navigate('Main', { screen: 'Vehicles' })} label="Sessions">
                        <View style={styles.planRow}>
                            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.secondarySoft, alignItems: 'center', justifyContent: 'center' }}>
                                <History size={18} color={colors.success} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <ThemedText style={[styles.planTitle, { color: colors.text }]}>Sessions</ThemedText>
                                <ThemedText style={[styles.planSub, { color: colors.textMuted }]} numberOfLines={1}>
                                    {sessionHistory.length ? `${sessionHistory.length} charges` : 'Your history'}
                                </ThemedText>
                            </View>
                        </View>
                    </Tile>
                    <Tile tone="ink" style={{ flex: 1 }} onPress={() => navigation.navigate('Main', { screen: 'MyVehicles' })} label="Vehicles">
                        <View style={styles.planRow}>
                            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(111,190,68,0.18)', alignItems: 'center', justifyContent: 'center' }}>
                                <Car size={18} color="#6FBE44" fill="#6FBE44" />
                            </View>
                            <View style={{ flex: 1 }}>
                                <ThemedText style={[styles.planTitle, { color: '#FFFFFF' }]}>Vehicles</ThemedText>
                                <ThemedText style={[styles.planSub, { color: 'rgba(255,255,255,0.72)' }]} numberOfLines={1}>
                                    {defaultVehicle ? `${defaultVehicle.make} ${defaultVehicle.model}` : `${vehicles.length} saved`}
                                </ThemedText>
                            </View>
                        </View>
                    </Tile>
                </View>

                {/* Live charge shown right above the Scan QR button */}
                {activeSession && activeSession.status !== 'COMPLETED' && activeSession.status !== 'STOPPED' ? (
                    <Tile
                        tone="ink"
                        style={{ marginTop: gap }}
                        onPress={() => navigation.navigate('ChargingSession', { stationId: activeSession.stationId, connectorId: activeSession.connectorId })}
                        label="Open live charge"
                    >
                        <View style={styles.liveRow}>
                            <IconDot tone="ink" size={44}>
                                <Zap size={20} color="#6FBE44" fill="#6FBE44" />
                            </IconDot>
                            <View style={{ flex: 1 }}>
                                <Eyebrow tone="ink">CHARGING NOW</Eyebrow>
                                <ThemedText style={[styles.tileTitle, { color: ink.fg }]} numberOfLines={1}>
                                    {activeSession.stationName}
                                </ThemedText>
                            </View>
                            <ThemedText style={[styles.livePct, { color: '#6FBE44' }]}>{Math.round(activeSession.currentSoc)}%</ThemedText>
                        </View>
                    </Tile>
                ) : null}

                {/* Tracked chargers shown right above the Scan QR button */}
                {trackedChargers.map((t) => (
                    <Tile
                        key={t.key}
                        tone="sun"
                        style={{ marginTop: gap }}
                        onPress={() => {
                            const match = all.find((s) => s.id === t.stationId);
                            navigation.navigate('StationDetails', {
                                stationId: t.stationId,
                                ...(match ? { stationSnapshot: match } : null),
                            });
                        }}
                        label={`Tracking charger ${t.chargerId} at ${t.stationName}`}
                    >
                        <View style={styles.liveRow}>
                            <IconDot tone="sun" size={44}>
                                <BellRing size={20} color={sun.fg} />
                            </IconDot>
                            <View style={{ flex: 1, minWidth: 0 }}>
                                <Eyebrow tone="sun">TRACKING CHARGER</Eyebrow>
                                <ThemedText
                                    style={[styles.tileTitle, { color: sun.fg }]}
                                    numberOfLines={1}
                                    ellipsizeMode="tail"
                                    adjustsFontSizeToFit={false}
                                >
                                    {t.stationName}
                                </ThemedText>
                                <ThemedText
                                    style={[styles.trackMeta, { color: sun.sub }]}
                                    numberOfLines={1}
                                >
                                    Charger {t.chargerId} · {fmtTrackTimer(t.remainingSeconds)} left
                                </ThemedText>
                            </View>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Stop tracking charger ${t.chargerId}`}
                                hitSlop={6}
                                onPress={(e) => {
                                    e.stopPropagation?.();
                                    stopTrackingCharger(t.stationId, t.chargerId);
                                }}
                                style={({ pressed }) => [
                                    styles.trackStopBtn,
                                    { backgroundColor: sun.fg, opacity: pressed ? 0.78 : 1 },
                                ]}
                            >
                                <X size={13} color="#FFFFFF" strokeWidth={2.8} />
                                <ThemedText style={styles.trackStopText}>Stop</ThemedText>
                            </Pressable>
                        </View>
                    </Tile>
                ))}

                {/* Scan to charge button placed below */}
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Scan QR to charge"
                    onPress={() => navigation.navigate('Main', { screen: 'Scan' })}
                    style={({ pressed }) => [styles.scanBtn, { backgroundColor: blue.bg, opacity: pressed ? 0.88 : 1, marginTop: gap }]}
                >
                    <ScanLine size={20} color={blue.fg} strokeWidth={2.3} />
                    <ThemedText style={[styles.scanBtnText, { color: blue.fg }]}>Scan QR to Charge</ThemedText>
                </Pressable>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    hello: { fontSize: 13, fontWeight: '600' },
    title: { fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.8 },
    avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontSize: 18, fontWeight: '800' },
    search: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 48, borderRadius: 16, paddingLeft: 16, paddingRight: 6, marginTop: 8, marginBottom: 8 },
    searchText: { flex: 1, fontSize: 15, fontWeight: '500' },
    mic: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    row: { flexDirection: 'row' },
    fastHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, paddingBottom: 10 },
    fastList: { gap: 8, paddingHorizontal: 12, paddingBottom: 12 },
    fastRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingHorizontal: 12, height: 60 },
    rank: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#0B0B0F', alignItems: 'center', justifyContent: 'center' },
    rankText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
    fastName: { fontSize: 16, lineHeight: 20, fontWeight: '800', color: '#0B0B0F' },
    fastSub: { fontSize: 12, fontWeight: '500', color: 'rgba(11,11,15,0.62)', marginTop: 2 },
    kwPill: { height: 24, paddingHorizontal: 10, borderRadius: 12, justifyContent: 'center' },
    kwText: { fontSize: 11.5, fontWeight: '600' },
    sideHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, paddingBottom: 0 },
    fastCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10 },
    freeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    freeText: { fontSize: 11, fontWeight: '700' },
    sideBody: { flex: 1, justifyContent: 'space-between', padding: 12, paddingTop: 6, gap: 6 },
    nearestEyebrow: { fontSize: 11, letterSpacing: 0.5, opacity: 0.85 },
    nearestName: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 21, lineHeight: 25, fontWeight: '800', letterSpacing: -0.5 },
    nearestCity: { fontSize: 15, lineHeight: 20, fontWeight: '700', marginTop: 2 },
    nearestBottomRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 6 },
    kwBigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
    kwBig: { fontSize: 26, lineHeight: 30, fontWeight: '800', letterSpacing: -0.6 },
    kwBigUnit: { fontSize: 13.5, fontWeight: '700' },
    nearestMeta: { fontSize: 12, fontWeight: '600' },
    nearestFree: { fontSize: 12, fontWeight: '700' },
    miniRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, paddingHorizontal: 8, height: 42 },
    miniName: { fontSize: 13, fontWeight: '800', color: '#0B0B0F' },
    miniSub: { fontSize: 11, fontWeight: '600', color: 'rgba(11,11,15,0.62)', marginTop: 1 },
    freeDot: { width: 8, height: 8, borderRadius: 4 },
    mapBadge: { position: 'absolute', left: 10, top: 10, right: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 32, paddingHorizontal: 12, borderRadius: 16 },
    mapBadgeText: { fontSize: 12, fontWeight: '800' },
    tileTop: { flexDirection: 'row', justifyContent: 'space-between' },
    tileTitle: { fontSize: 18, lineHeight: 23, fontWeight: '800', letterSpacing: -0.3, marginTop: 4 },
    tileSub: { fontSize: 13, fontWeight: '500', marginTop: 2 },
    walletAmount: { fontSize: 22, lineHeight: 26, fontWeight: '800', letterSpacing: -0.6, marginTop: 2 },
    pillText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
    freeNumber: { fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.6, color: '#FFFFFF', marginTop: 6 },
    liveRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    livePct: { fontSize: 28, fontWeight: '800' },
    trackMeta: { fontSize: 12.5, fontWeight: '600', marginTop: 2, fontVariant: ['tabular-nums'] },
    trackStopBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 16 },
    trackStopText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
    aroundHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingBottom: 8 },
    mapWrap: { height: 224, marginHorizontal: 8, marginBottom: 8, borderRadius: 16, overflow: 'hidden' },
    rankPin: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
    rankPinText: { fontSize: 12, fontWeight: '800' },
    mapDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#FFFFFF' },
    me: { backgroundColor: '#273A92', width: 18, height: 18, borderRadius: 9 },
    planRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    planTitle: { fontSize: 15, fontWeight: '800' },
    planSub: { fontSize: 12, fontWeight: '500', marginTop: 1 },
    scanBtn: { height: 54, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
    scanBtnText: { fontSize: 16, fontWeight: '800', color: '#0B0B0F' },
});
