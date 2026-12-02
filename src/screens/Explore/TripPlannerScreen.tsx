import React, { useEffect, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ArrowLeftRight, Bookmark, Clock3, MapPin, Navigation, Plus, Minus, Route as RouteIcon, Trash2, X } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useVehicles, Vehicle } from '../../context/VehicleContext';
import { useSavedTrips, SavedTrip } from '../../context/SavedTripsContext';
import { POPULAR_ROUTES, TRIP_LOCATIONS } from '../../constants/TripPlanner';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { Chip, IconBtn, StackHeader } from '../../components/stack/StackKit';
import { Glass, GlassButton } from '../../components/glass/Glass';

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
    const { colors, isDark } = useAppTheme();
    return (
        <View style={[styles.stepper, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.62)' }]}>
            <ThemedText style={[styles.stepLabel, { color: colors.textMuted }]}>{label}</ThemedText>
            <View style={styles.stepRow}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${label}`} onPress={() => { tap(); onChange(Math.max(min, value - step)); }} style={[styles.stepBtn, { backgroundColor: colors.primary }]}>
                    <Minus size={14} color="#FFFFFF" />
                </Pressable>
                <ThemedText style={[styles.stepVal, { color: colors.text }]}>{value}{unit}</ThemedText>
                <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${label}`} onPress={() => { tap(); onChange(Math.min(max, value + step)); }} style={[styles.stepBtn, { backgroundColor: colors.primary }]}>
                    <Plus size={14} color="#FFFFFF" />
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
    const { colors, isDark } = useAppTheme();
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
    const [query, setQuery] = useState('');
    const [vehId, setVehId] = useState(fallback.id);
    const [rangeKm, setRangeKm] = useState(fallback.estRangeKm || 350);
    const [leaveSoc, setLeaveSoc] = useState(fallback.currentBattery || 65);
    const [arriveSoc, setArriveSoc] = useState(20);
    const [showSaved, setShowSaved] = useState(false);

    const origin = TRIP_LOCATIONS.find((l) => l.id === originId) ?? TRIP_LOCATIONS[0];
    const destination = TRIP_LOCATIONS.find((l) => l.id === destinationId) ?? TRIP_LOCATIONS[1];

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

    const filteredLocations = TRIP_LOCATIONS.filter((l) => `${l.label} ${l.subtitle}`.toLowerCase().includes(query.trim().toLowerCase()));

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <LinearGradient
                colors={isDark ? ['#070B16', '#0D1426', '#090D16'] : ['#EAF3FF', '#F2F6FF', '#E8F7F2']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
            />
            <ScrollView contentContainerStyle={{ paddingTop: insets.top + 6, paddingHorizontal: 16, paddingBottom: insets.bottom + 130 }} showsVerticalScrollIndicator={false}>
                <StackHeader
                    eyebrow="Road trip"
                    title="Plan a trip"
                    right={
                        <IconBtn label={`Saved trips, ${savedTrips.length}`} onPress={() => setShowSaved(true)}>
                            <Bookmark size={18} color={colors.text} />
                        </IconBtn>
                    }
                />

                {/* Glass boarding pass planner */}
                <Glass radius={26} style={styles.passCard}>
                    <View style={{ padding: 16 }}>
                        <View style={styles.passRow}>
                            <Pressable accessibilityRole="button" accessibilityLabel={`From ${origin.label}`} onPress={() => setPicker('origin')} style={{ flex: 1 }}>
                                <ThemedText style={[styles.passLbl, { color: colors.textMuted }]}>FROM</ThemedText>
                                <ThemedText style={[styles.passCode, { color: colors.text }]}>{code3(origin.label)}</ThemedText>
                                <ThemedText style={[styles.passCity, { color: colors.textMuted }]} numberOfLines={1}>{origin.label}</ThemedText>
                            </Pressable>
                            <Pressable accessibilityRole="button" accessibilityLabel="Swap from and to" onPress={() => { tap(); setOriginId(destinationId); setDestinationId(originId); }} style={styles.swap}>
                                <ArrowLeftRight size={20} color="#FFFFFF" strokeWidth={2.4} />
                            </Pressable>
                            <Pressable accessibilityRole="button" accessibilityLabel={`To ${destination.label}`} onPress={() => setPicker('destination')} style={{ flex: 1, alignItems: 'flex-end' }}>
                                <ThemedText style={[styles.passLbl, { color: colors.textMuted }]}>TO</ThemedText>
                                <ThemedText style={[styles.passCode, { color: colors.text }]}>{code3(destination.label)}</ThemedText>
                                <ThemedText style={[styles.passCity, { color: colors.textMuted }]} numberOfLines={1}>{destination.label}</ThemedText>
                            </Pressable>
                        </View>
                        <View style={styles.perforation}>
                            {Array.from({ length: 22 }).map((_, i) => <View key={i} style={[styles.perfDot, { backgroundColor: colors.border }]} />)}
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
                                            style={[styles.carChip, { borderColor: colors.border }, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                                        >
                                            <ThemedText style={[styles.carChipText, { color: active ? '#FFFFFF' : colors.text }]}>{v.make} {v.model.split(' ')[0]}</ThemedText>
                                        </Pressable>
                                    );
                                })}
                            </ScrollView>
                        ) : null}
                    </View>
                </Glass>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
                    {POPULAR_ROUTES.map((r) => (
                        <Chip key={r.id} label={r.label} active={r.originId === originId && r.destinationId === destinationId} onPress={() => { setOriginId(r.originId); setDestinationId(r.destinationId); }} />
                    ))}
                </ScrollView>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Plan my trip"
                    onPress={() => openPlan()}
                    style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}
                >
                    <Glass radius={26} interactive tint={colors.primary} style={styles.planBtn}>
                        <Navigation size={17} color="#FFFFFF" />
                        <ThemedText style={styles.planBtnText}>Plan my trip</ThemedText>
                    </Glass>
                </Pressable>
            </ScrollView>

            {/* City picker */}
            <Modal visible={picker !== null} transparent animationType="slide" onRequestClose={() => setPicker(null)}>
                <View style={styles.overlay}>
                    <Glass radius={30} style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
                        <View style={styles.sheetHead}>
                            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>{picker === 'origin' ? 'Starting from' : 'Going to'}</ThemedText>
                            <GlassButton label="Close" size={36} onPress={() => setPicker(null)}>
                                <X size={18} color={colors.text} />
                            </GlassButton>
                        </View>
                        <TextInput value={query} onChangeText={setQuery} placeholder="Search city" placeholderTextColor={colors.textSoft} style={[styles.searchBox, { color: colors.text, borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.08)', backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.55)' }]} />
                        <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled">
                            {filteredLocations.map((l) => (
                                <Pressable
                                    key={l.id}
                                    accessibilityRole="button"
                                    onPress={() => {
                                        if (picker === 'origin') setOriginId(l.id);
                                        else setDestinationId(l.id);
                                        setPicker(null);
                                        setQuery('');
                                    }}
                                    style={[styles.cityRow, { borderColor: colors.border }]}
                                >
                                    <ThemedText style={[styles.cityCode, { color: colors.primary }]}>{code3(l.label)}</ThemedText>
                                    <View style={{ flex: 1 }}>
                                        <ThemedText style={[styles.cityName, { color: colors.text }]}>{l.label}</ThemedText>
                                        <ThemedText style={[styles.citySub, { color: colors.textMuted }]} numberOfLines={1}>{l.subtitle}</ThemedText>
                                    </View>
                                </Pressable>
                            ))}
                        </ScrollView>
                    </Glass>
                </View>
            </Modal>

            {/* Saved trips: a wallet of glass boarding passes */}
            <Modal visible={showSaved} transparent animationType="slide" onRequestClose={() => setShowSaved(false)}>
                <View style={styles.overlay}>
                    <Glass radius={30} style={[styles.sheet, { paddingBottom: insets.bottom + 16, maxHeight: '85%' }]}>
                        <View style={styles.sheetHead}>
                            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Saved trips · {savedTrips.length}</ThemedText>
                            <GlassButton label="Close" size={36} onPress={() => setShowSaved(false)}>
                                <X size={18} color={colors.text} />
                            </GlassButton>
                        </View>
                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
                            {savedTrips.length === 0 ? (
                                <View style={styles.emptySaved}>
                                    <Glass radius={34} style={styles.emptySavedIcon}>
                                        <RouteIcon size={30} color={colors.textMuted} />
                                    </Glass>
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
                                        style={styles.savedWrap}
                                    >
                                        <Glass radius={26} interactive style={styles.savedCard}>
                                            <View style={styles.savedRow}>
                                                <View style={[styles.savedTile, { backgroundColor: isDark ? 'rgba(10,132,255,0.22)' : 'rgba(0,122,255,0.12)' }]}>
                                                    <RouteIcon size={22} color={colors.primary} />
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
                                                <View style={[styles.savedPill, { backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.62)' }]}>
                                                    <MapPin size={12} color={colors.textMuted} />
                                                    <ThemedText style={[styles.savedPillText, { color: colors.text }]}>{trip.distanceKm ?? '—'} km</ThemedText>
                                                </View>
                                                <View style={[styles.savedPill, { backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.62)' }]}>
                                                    <Clock3 size={12} color={colors.textMuted} />
                                                    <ThemedText style={[styles.savedPillText, { color: colors.text }]}>{fmtDur(trip.durationMins)}</ThemedText>
                                                </View>
                                            </View>
                                        </Glass>
                                    </TouchableOpacity>
                                ))
                            )}
                        </ScrollView>
                    </Glass>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    passCard: { borderRadius: 28, overflow: 'hidden' },
    passRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    passLbl: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 10, letterSpacing: 1.4, color: 'rgba(255,255,255,0.55)' },
    passCode: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 40, lineHeight: 46, letterSpacing: -1, color: '#FFFFFF' },
    passCity: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 13, color: 'rgba(255,255,255,0.7)' },
    swap: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#007AFF', alignItems: 'center', justifyContent: 'center' },
    perforation: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 16 },
    perfDot: { width: 6, height: 2, borderRadius: 1, backgroundColor: 'rgba(60,60,67,0.2)' },
    steppers: { flexDirection: 'row', gap: 8 },
    stepper: { flex: 1, borderRadius: 16, padding: 12 },
    stepLabel: { fontFamily: FONT_FAMILIES.bold, fontSize: 11, color: 'rgba(255,255,255,0.6)' },
    stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
    stepBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    stepVal: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 17, color: '#FFFFFF' },
    carChip: { height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, justifyContent: 'center' },
    carChipText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5 },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
    sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, padding: 16 },
    sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    sheetTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, letterSpacing: -0.5 },
    searchBox: { height: 46, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, fontFamily: FONT_FAMILIES.semiBold, fontSize: 15, marginBottom: 8 },
    cityRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
    cityCode: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 16, width: 44 },
    cityName: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    citySub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12 },
    savedWrap: { marginBottom: 12 },
    savedCard: { padding: 16 },
    savedRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    savedTile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    savedName: { fontSize: 17, fontWeight: '700' },
    savedMeta: { fontSize: 14, fontWeight: '500', marginTop: 2.0 },
    savedTrash: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    savedPills: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
    savedPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, height: 30, borderRadius: 15 },
    savedPillText: { fontSize: 13, fontWeight: '600' },
    emptySaved: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
    emptySavedIcon: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
    emptySavedTitle: { fontSize: 19, fontWeight: '700', marginBottom: 6 },
    emptySavedBody: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
    planBtn: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    planBtnText: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
});
