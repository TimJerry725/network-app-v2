import React, { useEffect, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { ArrowLeftRight, Bookmark, Clock3, MapPin, Navigation, Plus, Minus, Route as RouteIcon, Trash2, X } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useVehicles, Vehicle } from '../../context/VehicleContext';
import { useSavedTrips, SavedTrip } from '../../context/SavedTripsContext';
import { POPULAR_ROUTES, TRIP_LOCATIONS, findTripLocationById, registerTripLocation } from '../../constants/TripPlanner';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { Chip, IconBtn, StackHeader } from '../../components/stack/StackKit';
import { useBento } from '../../components/bento/Bento';
import { PulseButton } from '../../components/pulse/PulseKit';
import { PlaceSearchModal } from '../../components/PlaceSearchModal';
import { DEFAULT_REGION } from '../../utils/geo';

function tap(s: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) {
    if (Platform.OS !== 'web') Haptics.impactAsync(s).catch(() => {});
}

function fmtDur(mins?: number) {
    if (!mins) return '—';
    const h = Math.floor(mins / 60);
    const m = Math.round(mins % 60);
    return h > 0 ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`;
}

function code3(label: string) {
    return label.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
}

function Stepper({ label, value, unit, onChange, step, min, max }: { label: string; value: number; unit: string; onChange: (v: number) => void; step: number; min: number; max: number }) {
    const { colors } = useAppTheme();
    return (
        <View style={[styles.stepper, { backgroundColor: 'rgba(255,255,255,0.92)' }]}>
            <ThemedText style={[styles.stepLabel, { color: 'rgba(13,19,43,0.68)' }]}>{label}</ThemedText>
            <View style={styles.stepRow}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${label}`} onPress={() => { tap(); onChange(Math.max(min, value - step)); }} style={[styles.stepBtn, { backgroundColor: '#273A92' }]}>
                    <Minus size={14} color="#FFFFFF" />
                </Pressable>
                <ThemedText style={[styles.stepVal, { color: '#0D132B' }]}>{value}{unit}</ThemedText>
                <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${label}`} onPress={() => { tap(); onChange(Math.min(max, value + step)); }} style={[styles.stepBtn, { backgroundColor: '#6FBE44' }]}>
                    <Plus size={14} color="#0B0B0F" />
                </Pressable>
            </View>
        </View>
    );
}

/**
 * Trips tab: the planner form (from, to, battery, car).
 * "Plan my trip" opens the trip page with the map and the full plan.
 */
export default function TripPlannerScreen({ navigation, route: navRoute }: any) {
    const { colors } = useAppTheme();
    const lilac = useBento('lilac');
    const insets = useSafeAreaInsets();
    const { vehicles, selectedVehicle } = useVehicles();
    const { savedTrips, removeTrip } = useSavedTrips();

    const fallback: Vehicle = selectedVehicle ?? vehicles[0] ?? {
        id: 'fallback-v1', nickname: 'Primary EV', make: 'Hyundai', model: 'IONIQ 5', year: '2024',
        registrationNumber: 'TN 38 EV 0001', connectorType: 'CCS2', batteryCapacity: 72.6, maxDcRateKw: 220,
        currentBattery: 65, estRangeKm: 350, chargeTarget: 85, autochargeEnabled: true, perks: [],
    };

    const [originId, setOriginId] = useState('coimbatore');
    const [destinationId, setDestinationId] = useState('bengaluru');
    const [picker, setPicker] = useState<'origin' | 'destination' | null>(null);
    const [vehId, setVehId] = useState(fallback.id);
    const [rangeKm, setRangeKm] = useState(fallback.estRangeKm || 350);
    const [leaveSoc, setLeaveSoc] = useState(fallback.currentBattery || 65);
    const [arriveSoc, setArriveSoc] = useState(20);
    const [showSaved, setShowSaved] = useState(false);
    const [userLoc, setUserLoc] = useState<{ latitude: number; longitude: number } | null>(null);

    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const { status } = await Location.requestForegroundPermissionsAsync();
                if (status !== 'granted') return;
                const last = await Location.getLastKnownPositionAsync({});
                if (last && mounted) setUserLoc({ latitude: last.coords.latitude, longitude: last.coords.longitude });
                const fix = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
                if (fix && mounted) setUserLoc({ latitude: fix.coords.latitude, longitude: fix.coords.longitude });
            } catch {
                // Location is optional
            }
        })();
        return () => {
            mounted = false;
        };
    }, []);

    const origin = findTripLocationById(originId) ?? TRIP_LOCATIONS[0];
    const destination = findTripLocationById(destinationId) ?? TRIP_LOCATIONS[1];

    const openPlan = (o = originId, d = destinationId) => {
        tap(Haptics.ImpactFeedbackStyle.Medium);
        navigation.navigate('TripPlan', { originId: o, destinationId: d, vehId, rangeKm, leaveSoc, arriveSoc });
    };

    // Opened from the Saved screen with a trip: go straight to its plan
    useEffect(() => {
        const t = navRoute?.params?.openTrip as SavedTrip | undefined;
        if (!t) return;
        const known = (id?: string) => !!id && TRIP_LOCATIONS.some((l) => l.id === id);
        if (known(t.origin?.id) && known(t.destination?.id)) {
            setOriginId(t.origin.id as string);
            setDestinationId(t.destination.id as string);
            navigation.navigate('TripPlan', { originId: t.origin.id, destinationId: t.destination.id, vehId, rangeKm, leaveSoc, arriveSoc });
        }
        navigation.setParams({ openTrip: undefined });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [navRoute?.params?.openTrip]);

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <ScrollView contentContainerStyle={{ paddingTop: insets.top + 6, paddingHorizontal: 16, paddingBottom: insets.bottom + 130 }} showsVerticalScrollIndicator={false}>
                <StackHeader
                    onBack={() => navigation.navigate('Map')}
                    eyebrow="Road trip"
                    title="Plan a trip"
                    right={
                        <IconBtn label={`Saved trips, ${savedTrips.length}`} onPress={() => setShowSaved(true)}>
                            <Bookmark size={18} color={colors.text} />
                        </IconBtn>
                    }
                />

                {/* Google Maps Get Directions style planner */}
                <View style={[styles.passCard, { backgroundColor: '#273A92' }]}>
                    <View style={{ padding: 16 }}>
                        <View style={styles.dirWrap}>
                            {/* Left route track: origin dot -> vertical dots -> destination pin */}
                            <View style={styles.dirTrack}>
                                <View style={styles.dirDotOrigin} />
                                <View style={styles.dirDots}>
                                    <View style={styles.dirSmallDot} />
                                    <View style={styles.dirSmallDot} />
                                    <View style={styles.dirSmallDot} />
                                </View>
                                <MapPin size={17} color="#6FBE44" />
                            </View>

                            {/* Stacked Starting point & Destination inputs */}
                            <View style={styles.dirInputs}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={`Starting point ${origin.label}. Tap to search`}
                                    onPress={() => {
                                        tap();
                                        setPicker('origin');
                                    }}
                                    style={({ pressed }) => [styles.dirBox, { opacity: pressed ? 0.8 : 1 }]}
                                >
                                    <ThemedText style={styles.dirLabel}>From</ThemedText>
                                    <ThemedText
                                        style={styles.dirValue}
                                        numberOfLines={1}
                                        ellipsizeMode="tail"
                                        adjustsFontSizeToFit={false}
                                    >
                                        {origin.label}
                                    </ThemedText>
                                </Pressable>

                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={`Destination ${destination.label}. Tap to search`}
                                    onPress={() => {
                                        tap();
                                        setPicker('destination');
                                    }}
                                    style={({ pressed }) => [styles.dirBox, { opacity: pressed ? 0.8 : 1 }]}
                                >
                                    <ThemedText style={styles.dirLabel}>To</ThemedText>
                                    <ThemedText
                                        style={styles.dirValue}
                                        numberOfLines={1}
                                        ellipsizeMode="tail"
                                        adjustsFontSizeToFit={false}
                                    >
                                        {destination.label}
                                    </ThemedText>
                                </Pressable>
                            </View>

                            {/* Right vertical Swap button */}
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Swap start and destination"
                                onPress={() => {
                                    tap(Haptics.ImpactFeedbackStyle.Medium);
                                    setOriginId(destinationId);
                                    setDestinationId(originId);
                                }}
                                style={({ pressed }) => [styles.dirSwapBtn, { opacity: pressed ? 0.8 : 1 }]}
                            >
                                <View style={{ transform: [{ rotate: '90deg' }] }}>
                                    <ArrowLeftRight size={18} color="#0B0B0F" strokeWidth={2.4} />
                                </View>
                            </Pressable>
                        </View>
                        <View style={styles.perforation}>
                            {Array.from({ length: 22 }).map((_, i) => <View key={i} style={[styles.perfDot, { backgroundColor: 'rgba(255,255,255,0.28)' }]} />)}
                        </View>
                        <View style={styles.steppers}>
                            <Stepper label="Leave with" value={leaveSoc} unit="%" step={5} min={10} max={100} onChange={setLeaveSoc} />
                            <Stepper label="Arrive with" value={arriveSoc} unit="%" step={5} min={5} max={60} onChange={setArriveSoc} />
                        </View>
                        <View style={[styles.steppers, { marginTop: 8 }]}>
                            <Stepper label="Full range" value={rangeKm} unit=" km" step={10} min={100} max={700} onChange={setRangeKm} />
                        </View>
                        {vehicles.length > 1 ? (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 12 }}>
                                {vehicles.map((v) => {
                                    const active = v.id === vehId;
                                    return (
                                        <Pressable
                                            key={v.id}
                                            accessibilityRole="radio"
                                            accessibilityState={{ checked: active }}
                                            onPress={() => { tap(); setVehId(v.id); setRangeKm(v.estRangeKm || 350); setLeaveSoc(v.currentBattery || 65); }}
                                            style={[styles.carChip, { borderColor: 'rgba(255,255,255,0.35)' }, active && { backgroundColor: '#6FBE44', borderColor: '#6FBE44' }]}
                                        >
                                            <ThemedText style={[styles.carChipText, { color: active ? '#0B0B0F' : '#FFFFFF' }]}>{v.make} {v.model.split(' ')[0]}</ThemedText>
                                        </Pressable>
                                    );
                                })}
                            </ScrollView>
                        ) : null}
                    </View>
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
                    {POPULAR_ROUTES.map((r) => (
                        <Chip key={r.id} label={r.label} active={r.originId === originId && r.destinationId === destinationId} onPress={() => { setOriginId(r.originId); setDestinationId(r.destinationId); }} />
                    ))}
                </ScrollView>

                <PulseButton title="Plan my trip" icon={<Navigation size={17} color="#FFFFFF" />} onPress={() => openPlan()} />
            </ScrollView>

            {/* Full-screen Google Maps-style Place Search */}
            <PlaceSearchModal
                visible={picker !== null}
                onClose={() => setPicker(null)}
                placeholder={picker === 'origin' ? 'Search starting place…' : 'Search destination…'}
                bias={picker === 'origin' ? origin : destination}
                variant="bento"
                localLocations={TRIP_LOCATIONS}
                showCurrentLocation={picker === 'origin'}
                onSelectCurrentLocation={() => {
                    const coords = userLoc ?? DEFAULT_REGION;
                    registerTripLocation({
                        id: 'current-location',
                        label: 'Your current location',
                        subtitle: 'GPS location',
                        latitude: coords.latitude,
                        longitude: coords.longitude,
                        altitudeM: 120,
                        hint: 'Current GPS location',
                    });
                    setOriginId('current-location');
                }}
                onSelectPlace={(p) => {
                    const customId = `place:${p.placeId}`;
                    registerTripLocation({
                        id: customId,
                        label: p.title,
                        subtitle: p.subtitle || 'India',
                        latitude: p.latitude,
                        longitude: p.longitude,
                        altitudeM: 120,
                        hint: p.subtitle || p.title,
                    });
                    if (picker === 'origin') setOriginId(customId);
                    else setDestinationId(customId);
                }}
                onSelectLocation={(l) => {
                    if (picker === 'origin') setOriginId(l.id);
                    else setDestinationId(l.id);
                }}
            />

            {/* Saved trips: bento cards matching Favourites */}
            <Modal visible={showSaved} transparent animationType="slide" onRequestClose={() => setShowSaved(false)}>
                <View style={styles.overlay}>
                    <View style={[styles.sheet, { backgroundColor: colors.background, paddingBottom: insets.bottom + 16, maxHeight: '85%' }]}>
                        <View style={styles.sheetHead}>
                            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Saved trips · {savedTrips.length}</ThemedText>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Close"
                                onPress={() => setShowSaved(false)}
                                style={[styles.closeBtn, { backgroundColor: colors.surface }]}
                            >
                                <X size={18} color={colors.text} />
                            </Pressable>
                        </View>
                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
                            {savedTrips.length === 0 ? (
                                <View style={styles.emptySaved}>
                                    <View style={[styles.emptySavedIcon, { backgroundColor: colors.surface }]}>
                                        <RouteIcon size={30} color={colors.textMuted} />
                                    </View>
                                    <ThemedText style={[styles.emptySavedTitle, { color: colors.text }]}>No saved trips yet</ThemedText>
                                    <ThemedText style={[styles.emptySavedBody, { color: colors.textMuted }]}>Plan a trip and tap Save Trip to keep it here.</ThemedText>
                                </View>
                            ) : (
                                savedTrips.map((trip: SavedTrip) => (
                                    <TouchableOpacity
                                        key={trip.id}
                                        activeOpacity={0.85}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Open trip ${trip.origin?.name} to ${trip.destination?.name}`}
                                        onPress={() => {
                                            tap();
                                            setShowSaved(false);
                                            if (trip.origin?.id && trip.destination?.id) openPlan(trip.origin.id, trip.destination.id);
                                        }}
                                        style={[styles.savedCard, { backgroundColor: colors.surface }]}
                                    >
                                        <View style={styles.savedRow}>
                                            <View style={[styles.savedTile, { backgroundColor: lilac.bg }]}>
                                                <RouteIcon size={20} color={lilac.fg} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <ThemedText style={[styles.savedName, { color: colors.text }]} numberOfLines={2}>
                                                    {trip.origin?.name} → {trip.destination?.name}
                                                </ThemedText>
                                                <ThemedText style={[styles.savedMeta, { color: colors.textMuted }]}>{trip.routeTag ?? 'Trip'} route</ThemedText>
                                            </View>
                                            <TouchableOpacity
                                                accessibilityRole="button"
                                                accessibilityLabel="Remove saved trip"
                                                hitSlop={8}
                                                style={[styles.savedTrash, { backgroundColor: 'rgba(255,59,48,0.12)' }]}
                                                onPress={() =>
                                                    Alert.alert('Remove saved trip?', `${trip.origin?.name} → ${trip.destination?.name}`, [
                                                        { text: 'Cancel', style: 'cancel' },
                                                        { text: 'Remove', style: 'destructive', onPress: () => removeTrip(trip.id) },
                                                    ])
                                                }
                                            >
                                                <Trash2 size={16} color={colors.error} />
                                            </TouchableOpacity>
                                        </View>
                                        <View style={styles.savedPills}>
                                            <View style={[styles.savedPill, { backgroundColor: colors.background }]}>
                                                <MapPin size={12} color={colors.textMuted} />
                                                <ThemedText style={[styles.savedPillText, { color: colors.text }]}>{trip.distanceKm ?? '—'} km</ThemedText>
                                            </View>
                                            <View style={[styles.savedPill, { backgroundColor: colors.background }]}>
                                                <Clock3 size={12} color={colors.textMuted} />
                                                <ThemedText style={[styles.savedPillText, { color: colors.text }]}>{fmtDur(trip.durationMins)}</ThemedText>
                                            </View>
                                        </View>
                                    </TouchableOpacity>
                                ))
                            )}
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    passCard: { borderRadius: 16, overflow: 'hidden' },
    dirWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    dirTrack: { width: 20, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, gap: 6 },
    dirDotOrigin: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: '#FFFFFF', backgroundColor: '#273A92' },
    dirDots: { gap: 4, alignItems: 'center' },
    dirSmallDot: { width: 3.5, height: 3.5, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.55)' },
    dirInputs: { flex: 1, gap: 8 },
    dirBox: { height: 48, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
    dirLabel: { fontFamily: FONT_FAMILIES.bold, fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.72)', width: 34 },
    dirValue: { flex: 1, fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
    dirSwapBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#6FBE44', alignItems: 'center', justifyContent: 'center' },
    perforation: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 14 },
    perfDot: { width: 6, height: 2, borderRadius: 1, backgroundColor: 'rgba(60,60,67,0.2)' },
    steppers: { flexDirection: 'row', gap: 8 },
    stepper: { flex: 1, borderRadius: 16, padding: 12 },
    stepLabel: { fontFamily: FONT_FAMILIES.bold, fontSize: 11, color: 'rgba(255,255,255,0.6)' },
    stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
    stepBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    stepVal: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 17, color: '#FFFFFF' },
    carChip: { height: 34, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, justifyContent: 'center' },
    carChipText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5 },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
    sheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16 },
    sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    sheetTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, letterSpacing: -0.5 },
    searchBox: { height: 46, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, fontFamily: FONT_FAMILIES.semiBold, fontSize: 15, marginBottom: 8 },
    cityRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
    cityCode: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 16, width: 44 },
    cityName: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    citySub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12 },
    closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    savedCard: { borderRadius: 16, padding: 16, marginBottom: 12 },
    savedRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    savedTile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    savedName: { fontFamily: FONT_FAMILIES.bold, fontSize: 17 },
    savedMeta: { fontFamily: FONT_FAMILIES.medium, fontSize: 14, marginTop: 2.0 },
    savedTrash: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    savedPills: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
    savedPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, height: 30, borderRadius: 16 },
    savedPillText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 13 },
    emptySaved: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
    emptySavedIcon: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
    emptySavedTitle: { fontFamily: FONT_FAMILIES.bold, fontSize: 19, marginBottom: 6 },
    emptySavedBody: { fontFamily: FONT_FAMILIES.medium, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
