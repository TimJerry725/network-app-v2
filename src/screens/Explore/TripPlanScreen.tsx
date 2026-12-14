import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    Linking,
    Modal,
    PanResponder,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
    useWindowDimensions,
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT, PROVIDER_GOOGLE } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import {
    AlertCircle,
    ArrowLeftRight,
    ArrowUpRight,
    Bookmark,
    BookmarkCheck,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronUp,
    Flag,
    MapPin,
    Navigation,
    Plus,
    RotateCcw,
    Search,
    SlidersHorizontal,
    X,
    Zap,
} from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useVehicles, Vehicle } from '../../context/VehicleContext';
import { useSavedTrips } from '../../context/SavedTripsContext';
import { TRIP_LOCATIONS, ElevationWaypoint, TripLocation, TripPlan, TripStop, createTripPlan, findTripLocationById, getStationProfile, registerTripLocation } from '../../constants/TripPlanner';
import { TripElevationGraph } from '../../components/TripElevationGraph';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { DEFAULT_MAP_FILTERS, MapFilterSheet, MapFilterState, countMapFilters, stationMatchesMapFilters } from '../../components/MapFilterSheet';
import { tripPlannerService } from '../../services/api/tripPlannerService';
import { buildRouteOptionCoordinates, getRouteCorridorNames } from '../../utils/tripRoutes';
import { PulseButton } from '../../components/pulse/PulseKit';
import { CardField, SkinCard, SKINS, CardSkin } from '../../components/stack/StackKit';
import { formatRupees } from '../../utils/pulse';
import { PlaceSearchModal } from '../../components/PlaceSearchModal';
import { DEFAULT_REGION } from '../../utils/geo';

type RouteOption = {
    id: string;
    name: string;
    tag: 'Fastest' | 'Route 2' | 'Route 3';
    distanceKm: number;
    driveMinutes: number;
    stopsCount: number;
    energyKWh: number;
    arrivalSocPercent: number;
    viaDescription: string;
    coordinates: { latitude: number; longitude: number }[];
    plan: TripPlan;
};

const VIOLET = '#273A92';
const SOFT = '#6FBE44';
const INK = '#0B0B0F';

function tap(s: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) {
    if (Platform.OS !== 'web') Haptics.impactAsync(s).catch(() => {});
}

function fmtDur(mins: number) {
    const h = Math.floor(mins / 60);
    const m = Math.round(mins % 60);
    return h > 0 ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`;
}

/**
 * Trip page (opens from the Trips planner).
 * Full-screen map, floating top bar, and the draggable bottom sheet:
 * summary header, route options, KPI tiles, chargers along the route, journey itinerary, start navigation.
 */
export default function TripPlanScreen({ navigation, route: navRoute }: any) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { height: screenH } = useWindowDimensions();
    const { vehicles, selectedVehicle } = useVehicles();
    const { savedTrips, addTrip, removeTrip, isTripSaved } = useSavedTrips();
    const mapRef = useRef<MapView>(null);

    const p = navRoute?.params ?? {};
    const [originId, setOriginId] = useState<string>(p.originId ?? 'coimbatore');
    const [destinationId, setDestinationId] = useState<string>(p.destinationId ?? 'bengaluru');
    const [routePicker, setRoutePicker] = useState<'origin' | 'destination' | null>(null);
    const [placeSearchField, setPlaceSearchField] = useState<'origin' | 'destination' | null>(null);
    const arriveSoc: number = p.arriveSoc ?? 20;

    useEffect(() => {
        if (p.originId) setOriginId(p.originId);
        if (p.destinationId) setDestinationId(p.destinationId);
    }, [p.originId, p.destinationId]);

    const baseVehicle: Vehicle =
        vehicles.find((v) => v.id === p.vehId) ??
        selectedVehicle ??
        vehicles[0] ??
        ({
            id: 'fallback-v1', nickname: 'Primary EV', make: 'Hyundai', model: 'IONIQ 5', year: '2024',
            registrationNumber: 'TN 38 EV 0001', connectorType: 'CCS2', batteryCapacity: 72.6, maxDcRateKw: 220,
            currentBattery: 65, estRangeKm: 350, chargeTarget: 85, autochargeEnabled: true, perks: [],
        } as Vehicle);
    const vehicle: Vehicle = useMemo(
        () => ({ ...baseVehicle, estRangeKm: p.rangeKm ?? baseVehicle.estRangeKm, currentBattery: p.leaveSoc ?? baseVehicle.currentBattery }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [baseVehicle.id, p.rangeKm, p.leaveSoc]
    );

    const [routeId, setRouteId] = useState('route-fastest');
    const [extraStops, setExtraStops] = useState<string[]>([]);
    const [removedPlannedStops, setRemovedPlannedStops] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const [filters, setFilters] = useState<MapFilterState>(DEFAULT_MAP_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [showChargers, setShowChargers] = useState(false);
    const [showElevation, setShowElevation] = useState(false);

    useEffect(() => {
        setExtraStops([]);
        setRemovedPlannedStops([]);
        scrollYRef.current = 0;
        if (!userDraggedSheet.current) {
            hasInitializedSheet.current = false;
        }
    }, [originId, destinationId, routeId]);

    const origin: TripLocation = useMemo(() => findTripLocationById(originId) ?? TRIP_LOCATIONS[0], [originId]);
    const destination: TripLocation = useMemo(() => findTripLocationById(destinationId) ?? TRIP_LOCATIONS[1], [destinationId]);
    const saved = isTripSaved(originId, destinationId);

    const mk = (focus: 'Fastest' | 'Comfort' | 'Budget') =>
        createTripPlan({ originId, destinationId, vehicle, focus, departureTimeMinutes: 9 * 60 + 30, targetArrivalSoc: arriveSoc });
    const fastest = useMemo(() => mk('Fastest'), [originId, destinationId, vehicle, arriveSoc]); // eslint-disable-line react-hooks/exhaustive-deps
    const scenic = useMemo(() => mk('Comfort'), [originId, destinationId, vehicle, arriveSoc]); // eslint-disable-line react-hooks/exhaustive-deps
    const eco = useMemo(() => mk('Budget'), [originId, destinationId, vehicle, arriveSoc]); // eslint-disable-line react-hooks/exhaustive-deps
    const corridors = useMemo(() => getRouteCorridorNames(originId, destinationId), [originId, destinationId]);

    const routes: RouteOption[] = useMemo(
        () => [
            { id: 'route-fastest', name: corridors[0], tag: 'Fastest', distanceKm: fastest.totalDistanceKm, driveMinutes: fastest.driveMinutes, stopsCount: fastest.stops.length, energyKWh: fastest.energyNeededKWh, arrivalSocPercent: fastest.arrivalBatteryPercent, viaDescription: 'Fastest corridor with high-power highway chargers', coordinates: fastest.routeCoordinates, plan: fastest },
            { id: 'route-scenic', name: corridors[1], tag: 'Route 2', distanceKm: Math.round(fastest.totalDistanceKm * 1.06), driveMinutes: Math.round(fastest.driveMinutes * 1.11), stopsCount: Math.max(1, scenic.stops.length), energyKWh: Math.round(fastest.energyNeededKWh * 1.05 * 10) / 10, arrivalSocPercent: Math.max(10, fastest.arrivalBatteryPercent - 4), viaDescription: 'Alternate route with rest plazas along the way', coordinates: buildRouteOptionCoordinates(origin, destination, scenic.stops, 'scenic'), plan: scenic },
            { id: 'route-eco', name: corridors[2], tag: 'Route 3', distanceKm: Math.round(fastest.totalDistanceKm * 1.02), driveMinutes: Math.round(fastest.driveMinutes * 1.04), stopsCount: Math.max(1, eco.stops.length), energyKWh: Math.round(fastest.energyNeededKWh * 0.94 * 10) / 10, arrivalSocPercent: Math.min(95, fastest.arrivalBatteryPercent + 3), viaDescription: 'Alternate route with lower battery consumption', coordinates: buildRouteOptionCoordinates(origin, destination, eco.stops, 'eco'), plan: eco },
        ],
        [fastest, scenic, eco, corridors, origin, destination]
    );
    const route = routes.find((r) => r.id === routeId) ?? routes[0];
    const plan: TripPlan = useMemo(
        () => ({ ...route.plan, totalDistanceKm: route.distanceKm, driveMinutes: route.driveMinutes, energyNeededKWh: route.energyKWh, arrivalBatteryPercent: route.arrivalSocPercent, routeCoordinates: route.coordinates }),
        [route]
    );
    const recommended = useMemo(() => plan.recommendedStations.filter((r) => stationMatchesMapFilters(r.station, filters)), [plan.recommendedStations, filters]);

    const stops: TripStop[] = useMemo(() => {
        const base = plan.stops.filter((s) => !removedPlannedStops.includes(s.station.id));
        const ids = new Set(base.map((s) => s.station.id));
        extraStops.forEach((id) => {
            if (ids.has(id)) return;
            const rec = plan.recommendedStations.find((r) => r.station.id === id);
            if (!rec) return;
            const chargeMins = Math.max(18, Math.round(((80 - Math.min(rec.arrivalBatteryPercent, 65)) / 100) * vehicle.batteryCapacity * (60 / Math.max(rec.connector.power * 0.78, 30))));
            const addedKWh = Math.max(12, Math.round(((80 - Math.min(rec.arrivalBatteryPercent, 65)) / 100) * vehicle.batteryCapacity));
            base.push({
                ...rec,
                distanceFromPreviousKm: rec.distanceFromOriginKm,
                departureBatteryPercent: Math.max(80, rec.arrivalBatteryPercent + 20),
                chargeMinutes: chargeMins,
                queueMinutes: rec.predictedWaitMinutes,
                totalStopMinutes: chargeMins + rec.predictedWaitMinutes,
                departureTimeMinutes: rec.arrivalTimeMinutes + chargeMins,
                departureTimeLabel: rec.arrivalTimeLabel,
                addedEnergyKWh: addedKWh,
                chargeCost: Math.round(addedKWh * rec.connector.pricePerKWh),
            });
            ids.add(id);
        });
        return base.sort((a, b) => a.distanceFromOriginKm - b.distanceFromOriginKm);
    }, [plan, extraStops, removedPlannedStops, vehicle.batteryCapacity]);

    const chargeMins = stops.reduce((s, x) => s + x.chargeMinutes, 0);
    const filterCount = countMapFilters(filters);
    const usableRange = Math.round((vehicle.estRangeKm * vehicle.currentBattery) / 100);

    const tripReachability = useMemo(() => {
        const fullRangeKm = Math.max(100, vehicle.estRangeKm);
        const editedStops = removedPlannedStops.length > 0 || extraStops.length > 0;
        let soc = vehicle.currentBattery;
        let prevDistKm = 0;
        let strandedAt: string | null = null;
        let shortfallKm = 0;

        for (const s of stops) {
            const legKm = Math.max(0, s.distanceFromOriginKm - prevDistKm);
            const legReachKm = Math.round((fullRangeKm * Math.max(0, soc)) / 100);
            const arriveStopSoc = Math.round(soc - (legKm / fullRangeKm) * 100);
            if (arriveStopSoc <= 0 && !strandedAt) {
                strandedAt = s.station.name;
                shortfallKm = Math.max(1, Math.round(legKm - legReachKm));
            }
            soc = Math.max(arriveStopSoc, Math.min(100, s.departureBatteryPercent || 80));
            prevDistKm = s.distanceFromOriginKm;
        }

        const finalLegKm = Math.max(0, plan.totalDistanceKm - prevDistKm);
        const finalLegReachKm = Math.round((fullRangeKm * Math.max(0, soc)) / 100);
        const rawArrivalSoc = Math.round(soc - (finalLegKm / fullRangeKm) * 100);
        if (rawArrivalSoc <= 0 && !strandedAt) {
            shortfallKm = Math.max(1, Math.round(finalLegKm - finalLegReachKm));
        }

        const arrivalSoc = editedStops ? Math.max(0, rawArrivalSoc) : plan.arrivalBatteryPercent;
        const cantReach = rawArrivalSoc <= 0 || strandedAt !== null;
        const lowBuffer = !cantReach && arrivalSoc < Math.min(15, arriveSoc);

        return {
            arrivalSoc,
            cantReach,
            lowBuffer,
            strandedAt,
            shortfallKm,
            editedStops,
        };
    }, [stops, vehicle.estRangeKm, vehicle.currentBattery, plan.totalDistanceKm, plan.arrivalBatteryPercent, removedPlannedStops.length, extraStops.length, arriveSoc]);

    const removeStopById = (stationId: string) => {
        tap();
        const isAutoStop = plan.stops.some((s) => s.station.id === stationId);
        if (isAutoStop) {
            setRemovedPlannedStops((prev) => (prev.includes(stationId) ? prev : [...prev, stationId]));
        }
        setExtraStops((prev) => prev.filter((x) => x !== stationId));
    };

    const restorePlannedStopById = (stationId: string) => {
        tap();
        setRemovedPlannedStops((prev) => prev.filter((x) => x !== stationId));
    };

    const elevationData = useMemo(() => {
        const waypoints: ElevationWaypoint[] = [
            {
                id: 'origin',
                label: origin.label,
                distanceKm: 0,
                altitudeM: origin.altitudeM,
                batteryPercent: vehicle.currentBattery,
                type: 'start',
            },
            ...stops.map((s) => ({
                id: s.station.id,
                label: s.station.name,
                distanceKm: Math.round(s.distanceFromOriginKm),
                altitudeM: getStationProfile(s.station.id).altitudeM,
                batteryPercent: s.arrivalBatteryPercent,
                type: 'stop' as const,
            })),
            {
                id: 'destination',
                label: destination.label,
                distanceKm: Math.round(plan.totalDistanceKm),
                altitudeM: destination.altitudeM,
                batteryPercent: tripReachability.arrivalSoc,
                type: 'destination',
            },
        ];

        let gainM = 0;
        let lossM = 0;
        for (let i = 1; i < waypoints.length; i++) {
            const diff = waypoints[i].altitudeM - waypoints[i - 1].altitudeM;
            if (diff > 0) gainM += diff;
            else lossM += Math.abs(diff);
        }

        return {
            waypoints,
            gainM: Math.round(gainM),
            lossM: Math.round(lossM),
            netDeltaM: Math.round(destination.altitudeM - origin.altitudeM),
        };
    }, [origin, destination, stops, plan.totalDistanceKm, vehicle.currentBattery, tripReachability.arrivalSoc]);

    // Identify dry stretches along the route where NO physical charger exists on the route for > 50 km
    const drySegments = useMemo(() => {
        const coords = route.coordinates;
        if (coords.length < 2) return [];

        const corridorMap = new Map<string, { distKm: number; progress: number; coord: { latitude: number; longitude: number } }>();
        const corridorCandidates = [
            ...plan.stops,
            ...plan.recommendedStations,
            ...plan.backupStations,
            ...plan.destinationStations,
        ];
        for (const cand of corridorCandidates) {
            if ((cand.detourKm ?? 0) > 45) continue;
            if (!corridorMap.has(cand.station.id)) {
                corridorMap.set(cand.station.id, {
                    distKm: cand.distanceFromOriginKm,
                    progress: Math.max(0, Math.min(1, cand.progress)),
                    coord: { latitude: cand.station.latitude, longitude: cand.station.longitude },
                });
            }
        }

        const points = [
            { distKm: 0, progress: 0, coord: { latitude: origin.latitude, longitude: origin.longitude } },
            ...Array.from(corridorMap.values()),
            { distKm: plan.totalDistanceKm, progress: 1, coord: { latitude: destination.latitude, longitude: destination.longitude } },
        ].sort((a, b) => a.distKm - b.distKm);

        const dryThresholdKm = 50;
        const out: {
            id: string;
            gapKm: number;
            coordinates: { latitude: number; longitude: number }[];
            midpoint: { latitude: number; longitude: number };
        }[] = [];

        for (let i = 1; i < points.length; i++) {
            const a = points[i - 1];
            const b = points[i];
            const gapKm = Math.round(b.distKm - a.distKm);
            if (gapKm <= dryThresholdKm) continue;

            const idxA = Math.max(0, Math.min(coords.length - 1, Math.round(a.progress * (coords.length - 1))));
            const idxB = Math.max(idxA, Math.min(coords.length - 1, Math.round(b.progress * (coords.length - 1))));
            const midSlice = coords.slice(idxA, idxB + 1);
            const segCoords = midSlice.length >= 2 ? midSlice : [a.coord, ...midSlice, b.coord];
            const midpoint =
                segCoords.length > 2
                    ? segCoords[Math.floor(segCoords.length / 2)]
                    : { latitude: (a.coord.latitude + b.coord.latitude) / 2, longitude: (a.coord.longitude + b.coord.longitude) / 2 };

            out.push({ id: `dry-${i}`, gapKm, coordinates: segCoords, midpoint });
        }
        return out;
    }, [route.coordinates, plan.stops, plan.recommendedStations, plan.backupStations, plan.destinationStations, origin, destination, plan.totalDistanceKm]);

    /* ── Draggable bottom sheet (min / mid / default-open / max) ── */
    const bottomSafePad = Math.max(insets.bottom, 12);
    const SNAP_MIN = 138 + Math.max(insets.bottom, 10);
    const SNAP_MID = Math.round(screenH * 0.48);
    const SNAP_MAX = Math.round(screenH - insets.top - 64);
    const fallbackOpenH = Math.min(SNAP_MAX, Math.round(screenH * 0.80));
    const [headerH, setHeaderH] = useState(0);
    const [defaultContentH, setDefaultContentH] = useState(0);
    const measuredOpenH =
        headerH > 0 && defaultContentH > 0
            ? Math.min(SNAP_MAX, Math.max(SNAP_MID, Math.ceil(headerH + defaultContentH + bottomSafePad + 2)))
            : fallbackOpenH;
    const SNAP_OPEN = measuredOpenH;

    const snapMinRef = useRef(SNAP_MIN);
    const snapMidRef = useRef(SNAP_MID);
    const snapOpenRef = useRef(SNAP_OPEN);
    const snapMaxRef = useRef(SNAP_MAX);
    snapMinRef.current = SNAP_MIN;
    snapMidRef.current = SNAP_MID;
    snapOpenRef.current = SNAP_OPEN;
    snapMaxRef.current = SNAP_MAX;

    const sheetH = useRef(new Animated.Value(fallbackOpenH)).current;
    const curH = useRef(fallbackOpenH);
    const startH = useRef(fallbackOpenH);
    const scrollYRef = useRef(0);
    const userDraggedSheet = useRef(false);
    const hasInitializedSheet = useRef(false);
    const [expanded, setExpanded] = useState(true);

    useEffect(() => {
        const id = sheetH.addListener(({ value }) => {
            curH.current = value;
        });
        return () => sheetH.removeListener(id);
    }, [sheetH]);

    const snapTo = (target: number) => {
        Animated.spring(sheetH, { toValue: target, useNativeDriver: false, bounciness: 4, speed: 14 }).start();
        curH.current = target;
        setExpanded(target > snapMinRef.current + 20);
    };

    // Fit initial open height once header & default content measurements settle
    useEffect(() => {
        if (!hasInitializedSheet.current && headerH > 0 && defaultContentH > 0 && !userDraggedSheet.current && !showChargers && !showElevation) {
            hasInitializedSheet.current = true;
            curH.current = measuredOpenH;
            sheetH.setValue(measuredOpenH);
            setExpanded(true);
        }
    }, [headerH, defaultContentH, measuredOpenH, showChargers, showElevation, sheetH]);

    const toggleSheet = () => {
        userDraggedSheet.current = true;
        snapTo(curH.current <= snapMinRef.current + 30 ? snapOpenRef.current : snapMinRef.current);
    };

    const resolveReleaseTarget = (h: number, vy: number) => {
        const minH = snapMinRef.current;
        const midH = snapMidRef.current;
        const openH = snapOpenRef.current;
        const maxH = snapMaxRef.current;
        if (vy > 0.9) return minH;
        if (vy > 0.3) return h > midH + 20 ? midH : minH;
        if (vy < -0.3) {
            if (h < midH - 20) return midH;
            if (maxH - openH > 24 && h > openH - 20) return maxH;
            return openH;
        }
        const candidates = maxH - openH > 24 ? [minH, midH, openH, maxH] : [minH, midH, openH];
        return candidates.reduce((best, c) => (Math.abs(c - h) < Math.abs(best - h) ? c : best), openH);
    };

    const pan = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => false,
            onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 4 && Math.abs(g.dy) > Math.abs(g.dx),
            onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dy) > 4 && Math.abs(g.dy) > Math.abs(g.dx),
            onPanResponderGrant: () => {
                userDraggedSheet.current = true;
                startH.current = curH.current;
            },
            onPanResponderMove: (_e, g) => {
                sheetH.setValue(Math.max(snapMinRef.current, Math.min(snapMaxRef.current, startH.current - g.dy)));
            },
            onPanResponderRelease: (_e, g) => {
                snapTo(resolveReleaseTarget(curH.current, g.vy));
            },
        })
    ).current;

    const bodyPan = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => false,
            onStartShouldSetPanResponderCapture: () => false,
            onMoveShouldSetPanResponder: () => false,
            onMoveShouldSetPanResponderCapture: (_e, g) => {
                if (Math.abs(g.dy) <= 8 || Math.abs(g.dy) <= Math.abs(g.dx) * 1.4) return false;
                if (g.dy > 8 && scrollYRef.current <= 2) return true;
                if (g.dy < -8 && curH.current < snapOpenRef.current - 12) return true;
                return false;
            },
            onPanResponderTerminationRequest: () => false,
            onPanResponderGrant: () => {
                userDraggedSheet.current = true;
                startH.current = curH.current;
            },
            onPanResponderMove: (_e, g) => {
                sheetH.setValue(Math.max(snapMinRef.current, Math.min(snapMaxRef.current, startH.current - g.dy)));
            },
            onPanResponderRelease: (_e, g) => {
                snapTo(resolveReleaseTarget(curH.current, g.vy));
            },
        })
    ).current;

    const fit = (coords: { latitude: number; longitude: number }[]) => {
        if (coords.length > 1) {
            mapRef.current?.fitToCoordinates(coords, {
                edgePadding: { top: insets.top + 80, right: 40, bottom: Math.min(Math.round(curH.current * 0.75 + 30), Math.round(screenH * 0.45)), left: 40 },
                animated: true,
            });
        }
    };
    useEffect(() => {
        const t = setTimeout(() => fit(plan.routeCoordinates), 450);
        return () => clearTimeout(t);
    }, [routeId]); // eslint-disable-line react-hooks/exhaustive-deps

    const selectRoute = (id: string) => {
        tap();
        setRouteId(id);
    };

    const save = async () => {
        if (saving) return;
        if (saved) {
            tap();
            savedTrips
                .filter((t) => t.origin?.id === originId && t.destination?.id === destinationId)
                .forEach((t) => removeTrip(t.id));
            return;
        }
        setSaving(true);
        try {
            await tripPlannerService.saveTrip({
                origin: { id: origin.id, name: origin.label, latitude: origin.latitude, longitude: origin.longitude },
                destination: { id: destination.id, name: destination.label, latitude: destination.latitude, longitude: destination.longitude },
                distanceKm: plan.totalDistanceKm, durationMins: plan.driveMinutes, vehicleId: vehicle.id, initialSoc: vehicle.currentBattery,
                targetArrivalSoc: arriveSoc, plannedAt: new Date().toISOString(), routeOption: route.name, routeTag: route.tag,
            });
        } catch {
            // saved locally even if the API is unavailable
        } finally {
            addTrip({ origin: { id: origin.id, name: origin.label }, destination: { id: destination.id, name: destination.label }, distanceKm: plan.totalDistanceKm, durationMins: plan.driveMinutes, plannedAt: new Date().toISOString(), routeTag: route.tag });
            setSaving(false);
            if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
    };

    const startNavigation = () => {
        const wp = stops.map((s) => `${s.station.latitude},${s.station.longitude}`).join('|');
        const url = `https://www.google.com/maps/dir/?api=1&origin=${origin.latitude},${origin.longitude}&destination=${destination.latitude},${destination.longitude}${wp ? `&waypoints=${encodeURIComponent(wp)}` : ''}&travelmode=driving`;
        Linking.openURL(url).catch(() => Alert.alert('Navigation', 'Could not open Google Maps.'));
    };

    const triggerBorder = (open: boolean) => (open ? VIOLET : 'transparent');

    const renderReachWarning = (removedName?: string, restoreId?: string, compact = false) => {
        if (!tripReachability.cantReach && !tripReachability.lowBuffer) return null;
        const isRed = tripReachability.cantReach;
        return (
            <View
                style={[
                    compact ? styles.warnCardInline : styles.warnCard,
                    {
                        backgroundColor: isRed
                            ? isDark
                                ? 'rgba(220,38,38,0.16)'
                                : 'rgba(220,38,38,0.10)'
                            : isDark
                            ? 'rgba(245,158,11,0.16)'
                            : 'rgba(245,158,11,0.12)',
                        borderColor: isRed ? 'rgba(220,38,38,0.45)' : 'rgba(245,158,11,0.45)',
                    },
                ]}
            >
                <View style={styles.warnRow}>
                    <AlertCircle size={compact ? 16 : 18} color={isRed ? '#DC2626' : '#D97706'} strokeWidth={2.4} />
                    <View style={{ flex: 1 }}>
                        <ThemedText
                            style={[
                                styles.warnTitle,
                                { color: isRed ? (isDark ? '#FCA5A5' : '#B91C1C') : isDark ? '#FCD34D' : '#92400E' },
                            ]}
                        >
                            {isRed
                                ? `Can't reach ${destination.label}`
                                : `Low battery buffer (${tripReachability.arrivalSoc}%)`}
                        </ThemedText>
                        <ThemedText style={[styles.warnBody, { color: colors.textMuted }]}>
                            {isRed
                                ? tripReachability.strandedAt
                                    ? `${removedName ? `Removing ${removedName} leaves you` : 'You may run out of charge'} ~${tripReachability.shortfallKm} km short before ${tripReachability.strandedAt}. Add another useful charger.`
                                    : `${removedName ? `Removing ${removedName} leaves you` : 'Your range is'} ~${tripReachability.shortfallKm} km short to reach ${destination.label}. Add another useful charger.`
                                : `${removedName ? `Removing ${removedName}` : 'Removing a planned stop'} leaves less than your ${arriveSoc}% arrival buffer.`}
                        </ThemedText>
                    </View>
                </View>
                <View style={styles.warnActions}>
                    {restoreId ? (
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => restorePlannedStopById(restoreId)}
                            style={[styles.warnBtn, { backgroundColor: isRed ? '#DC2626' : '#D97706' }]}
                        >
                            <RotateCcw size={12} color="#FFFFFF" />
                            <ThemedText style={styles.warnBtnText}>Restore planned</ThemedText>
                        </Pressable>
                    ) : removedPlannedStops.length > 0 ? (
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => {
                                tap();
                                setRemovedPlannedStops([]);
                            }}
                            style={[styles.warnBtn, { backgroundColor: isRed ? '#DC2626' : '#D97706' }]}
                        >
                            <RotateCcw size={12} color="#FFFFFF" />
                            <ThemedText style={styles.warnBtnText}>Restore planned</ThemedText>
                        </Pressable>
                    ) : null}
                    {!showChargers ? (
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => {
                                tap();
                                setShowChargers(true);
                            }}
                            style={[
                                styles.warnBtnOutline,
                                { borderColor: isRed ? 'rgba(220,38,38,0.45)' : 'rgba(217,119,6,0.45)' },
                            ]}
                        >
                            <Plus size={12} color={isRed ? '#DC2626' : '#D97706'} />
                            <ThemedText
                                style={[
                                    styles.warnBtnOutlineText,
                                    { color: isRed ? (isDark ? '#FCA5A5' : '#B91C1C') : isDark ? '#FCD34D' : '#92400E' },
                                ]}
                            >
                                Add another charger
                            </ThemedText>
                        </Pressable>
                    ) : null}
                </View>
            </View>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* 1. Full-screen map */}
            <MapView
                ref={mapRef}
                style={StyleSheet.absoluteFill}
                provider={Platform.OS === 'ios' ? PROVIDER_DEFAULT : PROVIDER_GOOGLE}
                userInterfaceStyle={isDark ? 'dark' : 'light'}
                initialRegion={{
                    latitude: (origin.latitude + destination.latitude) / 2,
                    longitude: (origin.longitude + destination.longitude) / 2,
                    latitudeDelta: Math.abs(origin.latitude - destination.latitude) * 1.5 + 0.8,
                    longitudeDelta: Math.abs(origin.longitude - destination.longitude) * 1.5 + 0.8,
                }}
                onMapReady={() => setTimeout(() => fit(plan.routeCoordinates), 300)}
            >
                {routes
                    .filter((r) => r.id !== route.id)
                    .map((alt) => (
                        <Polyline
                            key={`alt-${alt.id}`}
                            coordinates={alt.coordinates}
                            strokeColor={isDark ? '#6E6E7E' : '#A6A3AD'}
                            strokeWidth={3.5}
                            lineDashPattern={[7, 4]}
                            tappable
                            onPress={() => selectRoute(alt.id)}
                        />
                    ))}
                <Polyline key={`active-${route.id}`} coordinates={route.coordinates} strokeColor={VIOLET} strokeWidth={5} />
                {drySegments.map((dry) => (
                    <React.Fragment key={dry.id}>
                        <Polyline coordinates={dry.coordinates} strokeColor="#DC2626" strokeWidth={6} />
                        <Marker coordinate={dry.midpoint} anchor={{ x: 0.5, y: 0.5 }}>
                            <View style={styles.dryPin}>
                                <AlertCircle size={11} color="#FFFFFF" strokeWidth={2.5} />
                                <ThemedText style={styles.dryPinText}>No charger · {dry.gapKm} km</ThemedText>
                            </View>
                        </Marker>
                    </React.Fragment>
                ))}

                <Marker coordinate={{ latitude: origin.latitude, longitude: origin.longitude }}>
                    <View style={[styles.pin, { backgroundColor: VIOLET }]}>
                        <ThemedText style={styles.pinText}>Start • {origin.label}</ThemedText>
                    </View>
                </Marker>
                {stops.map((s, i) => (
                    <Marker
                        key={`stop-${s.station.id}-${i}`}
                        coordinate={{ latitude: s.station.latitude, longitude: s.station.longitude }}
                        onPress={() => navigation.navigate('StationDetails', { stationId: s.station.id, stationSnapshot: s.station })}
                    >
                        <View style={[styles.pin, { backgroundColor: INK, borderColor: SOFT, borderWidth: 1.5 }]}>
                            <Zap size={10} color={SOFT} fill={SOFT} />
                            <ThemedText style={styles.pinText}>Stop {i + 1}</ThemedText>
                        </View>
                    </Marker>
                ))}
                <Marker coordinate={{ latitude: destination.latitude, longitude: destination.longitude }}>
                    <View style={[styles.pin, { backgroundColor: '#FFFFFF' }]}>
                        <Flag size={10} color={INK} />
                        <ThemedText style={[styles.pinText, { color: INK }]}>{destination.label}</ThemedText>
                    </View>
                </Marker>
            </MapView>

            {/* 2. Floating top bar */}
            <View style={[styles.topBar, { top: insets.top + 8 }]} pointerEvents="box-none">
                <Pressable accessibilityRole="button" accessibilityLabel="Back to planner" onPress={() => navigation.goBack()} style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <ChevronLeft size={20} color={colors.text} strokeWidth={2.5} />
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Change start or destination"
                    onPress={() => { tap(); setRoutePicker('origin'); }}
                    style={({ pressed }) => [styles.titlePill, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
                >
                    <ThemedText style={[styles.titleText, { color: colors.text }]} numberOfLines={1}>
                        {origin.label} → {destination.label} • {route.tag}
                    </ThemedText>
                    <ChevronDown size={14} color={colors.textMuted} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Fit route on map" onPress={() => fit(route.coordinates)} style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <RotateCcw size={16} color={colors.text} />
                </Pressable>
            </View>

            {/* 3. Draggable bottom sheet */}
            <Animated.View style={[styles.sheet, { height: sheetH, backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: bottomSafePad }]}>
                <View
                    {...pan.panHandlers}
                    style={styles.headerWrap}
                    onLayout={(e) => {
                        if (expanded) {
                            const h = Math.ceil(e.nativeEvent.layout.height);
                            if (h > 0 && Math.abs(h - headerH) > 2) setHeaderH(h);
                        }
                    }}
                >
                    <Pressable accessibilityRole="button" accessibilityLabel="Expand or collapse trip details" onPress={toggleSheet} style={styles.handleTouch}>
                        <View style={[styles.handle, { backgroundColor: 'rgba(60,60,67,0.3)' }]} />
                    </Pressable>

                    <View style={styles.headerRow}>
                        <Pressable onPress={toggleSheet} style={{ flex: 1, marginRight: 8 }}>
                            <ThemedText style={[styles.sheetTitle, { color: colors.text }]} numberOfLines={1}>
                                {origin.label} → {destination.label}
                            </ThemedText>
                            <ThemedText style={[styles.sheetSubtitle, { color: colors.textMuted }]}>
                                {plan.totalDistanceKm} km • {fmtDur(plan.driveMinutes + chargeMins)} total • {stops.length} stop{stops.length === 1 ? '' : 's'}
                            </ThemedText>
                        </Pressable>

                        <View style={styles.headerActions}>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={saved ? 'Trip saved' : 'Save trip'}
                                onPress={save}
                                disabled={saving}
                                style={[styles.saveBtn, saved ? { backgroundColor: SOFT, borderColor: SOFT } : { backgroundColor: colors.background, borderColor: 'transparent' }]}
                            >
                                {saving ? <ActivityIndicator size="small" color={colors.text} /> : saved ? <BookmarkCheck size={14} color={INK} /> : <Bookmark size={14} color={colors.text} />}
                                <ThemedText style={[styles.saveText, { color: saved ? INK : colors.text }]}>{saving ? 'Saving…' : saved ? 'Saved' : 'Save Trip'}</ThemedText>
                            </Pressable>
                            <Pressable accessibilityRole="button" accessibilityLabel={expanded ? 'Collapse' : 'Expand'} onPress={toggleSheet} style={[styles.chevBtn, { backgroundColor: colors.background }]}>
                                {expanded ? <ChevronDown size={18} color={colors.text} /> : <ChevronUp size={18} color={colors.text} />}
                            </Pressable>
                        </View>
                    </View>

                    {/* Peek bar when collapsed */}
                    {!expanded ? (
                        <View style={styles.peekRow}>
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => {
                                    snapTo(snapOpenRef.current);
                                    setShowChargers(true);
                                }}
                                style={[styles.peekChargers, { backgroundColor: 'rgba(0,122,255,0.16)' }]}
                            >
                                <Zap size={13} color={colors.violet} fill={colors.violet} />
                                <ThemedText style={[styles.peekChargersText, { color: colors.violet }]}>{recommended.length} Chargers • Drag up</ThemedText>
                                <ChevronUp size={13} color={colors.violet} strokeWidth={2.5} />
                            </Pressable>
                            <Pressable accessibilityRole="button" onPress={startNavigation} style={[styles.peekNav, { backgroundColor: VIOLET }]}>
                                <Navigation size={13} color="#FFFFFF" fill="#FFFFFF" />
                                <ThemedText style={styles.peekNavText}>Start Nav</ThemedText>
                            </Pressable>
                        </View>
                    ) : null}
                </View>

                <View style={{ flex: 1 }} {...bodyPan.panHandlers}>
                <ScrollView
                    style={{ flex: 1 }}
                    bounces={false}
                    overScrollMode="never"
                    scrollEventThrottle={16}
                    onScroll={(e) => {
                        scrollYRef.current = e.nativeEvent.contentOffset.y;
                    }}
                    onContentSizeChange={(_w, h) => {
                        if (!showChargers && !showElevation && h > 0 && Math.abs(h - defaultContentH) > 2) {
                            setDefaultContentH(Math.ceil(h));
                        }
                    }}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* KPI strip */}
                    <View style={[styles.kpiStrip, { backgroundColor: colors.background }]}>
                        {[
                            ['Distance', `${plan.totalDistanceKm} km`, colors.text],
                            ['Stops', `${stops.length}`, colors.text],
                            ['Energy', `${plan.energyNeededKWh} kWh`, colors.primary],
                            [
                                'Arrival',
                                tripReachability.cantReach ? "Can't reach" : `${tripReachability.arrivalSoc}%`,
                                tripReachability.cantReach
                                    ? '#DC2626'
                                    : tripReachability.arrivalSoc >= 15
                                    ? colors.success
                                    : colors.error,
                            ],
                        ].map(([label, value, color]) => (
                            <View key={label} style={styles.kpiItem}>
                                <ThemedText style={[styles.kpiLabel, { color: colors.textMuted }]}>{label}</ThemedText>
                                <ThemedText style={[styles.kpiValue, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                                    {value}
                                </ThemedText>
                            </View>
                        ))}
                    </View>

                    {/* Chargers along the route (collapsible) */}
                    {plan.recommendedStations.length > 0 ? (
                        <View style={styles.block}>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityState={{ expanded: showChargers }}
                                onPress={() => {
                                    tap();
                                    setShowChargers((v) => !v);
                                }}
                                style={[styles.trigger, { backgroundColor: colors.background, borderColor: triggerBorder(showChargers) }]}
                            >
                                <View style={styles.triggerLeft}>
                                    <Zap size={14} color={colors.violet} />
                                    <ThemedText style={[styles.triggerTitle, { color: colors.text }]}>Chargers Along Route</ThemedText>
                                </View>
                                <View style={styles.triggerRight}>
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="Charger filters"
                                        hitSlop={8}
                                        onPress={() => setShowFilters(true)}
                                        style={[styles.filterChip, filterCount > 0 ? { backgroundColor: SOFT } : { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}
                                    >
                                        <SlidersHorizontal size={12} color={filterCount > 0 ? INK : colors.text} />
                                        <ThemedText style={[styles.filterChipText, { color: filterCount > 0 ? INK : colors.text }]}>{filterCount > 0 ? `Filters · ${filterCount}` : 'Filters'}</ThemedText>
                                    </Pressable>
                                    <ThemedText style={[styles.triggerHint, { color: colors.textMuted }]}>{recommended.length}</ThemedText>
                                    {showChargers ? <ChevronUp size={16} color={colors.text} /> : <ChevronDown size={16} color={colors.text} />}
                                </View>
                            </Pressable>

                            {showChargers ? (
                                <View style={{ marginTop: 8 }}>
                                    <ThemedText style={[styles.hint, { color: colors.textMuted }]}>Tap + Add to include stops or the red × to remove</ThemedText>
                                    {recommended.map((rec) => {
                                        const isAuto = plan.stops.some((s) => s.station.id === rec.station.id);
                                        const removedAuto = isAuto && removedPlannedStops.includes(rec.station.id);
                                        const plannedActive = isAuto && !removedAuto;
                                        const added = !isAuto && extraStops.includes(rec.station.id);
                                        const inPlan = plannedActive || added;
                                        return (
                                            <View key={`rec-${rec.station.id}`} style={styles.recGroup}>
                                                <View style={[styles.rec, { backgroundColor: inPlan ? 'rgba(0,122,255,0.1)' : colors.background, borderColor: inPlan ? 'rgba(0,122,255,0.35)' : 'transparent', marginBottom: 0 }]}>
                                                    <Pressable
                                                        accessibilityRole="button"
                                                        onPress={() => navigation.navigate('StationDetails', { stationId: rec.station.id, stationSnapshot: rec.station })}
                                                        style={styles.recInfo}
                                                    >
                                                        <View style={[styles.recAvatar, { backgroundColor: inPlan ? VIOLET : 'rgba(0,122,255,0.12)' }]}>
                                                            <Zap size={14} color={inPlan ? '#FFFFFF' : colors.violet} />
                                                        </View>
                                                        <View style={{ flex: 1 }}>
                                                            <ThemedText style={[styles.recName, { color: colors.text }]} numberOfLines={1}>{rec.station.name}</ThemedText>
                                                            <ThemedText style={[styles.recMeta, { color: colors.textMuted }]} numberOfLines={1}>
                                                                {rec.distanceFromOriginKm} km from start • {rec.connector.power} kW • ₹{rec.bestPricePerKWh}/kWh
                                                            </ThemedText>
                                                        </View>
                                                    </Pressable>
                                                    {plannedActive ? (
                                                        <View style={styles.recActions}>
                                                            <View style={[styles.planned, { backgroundColor: 'rgba(0,122,255,0.2)' }]}>
                                                                <Check size={12} color={colors.violet} />
                                                                <ThemedText style={[styles.plannedText, { color: colors.violet }]}>Planned</ThemedText>
                                                            </View>
                                                            <Pressable
                                                                accessibilityRole="button"
                                                                accessibilityLabel={`Remove planned charger ${rec.station.name}`}
                                                                hitSlop={6}
                                                                onPress={() => removeStopById(rec.station.id)}
                                                                style={({ pressed }) => [styles.removeXBtn, { opacity: pressed ? 0.7 : 1 }]}
                                                            >
                                                                <X size={14} color="#DC2626" strokeWidth={2.6} />
                                                            </Pressable>
                                                        </View>
                                                    ) : added ? (
                                                        <View style={styles.recActions}>
                                                            <View style={[styles.addBtn, { backgroundColor: SOFT }]}>
                                                                <Check size={13} color={INK} />
                                                                <ThemedText style={[styles.addText, { color: INK }]}>Added</ThemedText>
                                                            </View>
                                                            <Pressable
                                                                accessibilityRole="button"
                                                                accessibilityLabel={`Remove added charger ${rec.station.name}`}
                                                                hitSlop={6}
                                                                onPress={() => removeStopById(rec.station.id)}
                                                                style={({ pressed }) => [styles.removeXBtn, { opacity: pressed ? 0.7 : 1 }]}
                                                            >
                                                                <X size={14} color="#DC2626" strokeWidth={2.6} />
                                                            </Pressable>
                                                        </View>
                                                    ) : (
                                                        <Pressable
                                                            accessibilityRole="button"
                                                            accessibilityLabel={`Add charger ${rec.station.name}`}
                                                            onPress={() => {
                                                                if (isAuto) {
                                                                    restorePlannedStopById(rec.station.id);
                                                                } else {
                                                                    tap();
                                                                    setExtraStops((prev) => (prev.includes(rec.station.id) ? prev : [...prev, rec.station.id]));
                                                                }
                                                            }}
                                                            style={[styles.addBtn, { backgroundColor: VIOLET }]}
                                                        >
                                                            <Plus size={13} color="#FFFFFF" strokeWidth={2.5} />
                                                            <ThemedText style={[styles.addText, { color: '#FFFFFF' }]}>Add</ThemedText>
                                                        </Pressable>
                                                    )}
                                                </View>
                                                {removedAuto ? renderReachWarning(rec.station.name, rec.station.id, true) : null}
                                            </View>
                                        );
                                    })}
                                </View>
                            ) : null}
                        </View>
                    ) : null}

                    {/* Journey itinerary */}
                    <View style={styles.block}>
                        <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>Journey Itinerary</ThemedText>

                        <View style={styles.step}>
                            <View style={styles.stepCol}>
                                <View style={[styles.dot, { backgroundColor: VIOLET }]} />
                                <View style={[styles.line, { backgroundColor: colors.border }]} />
                            </View>
                            <View style={styles.stepBody}>
                                <ThemedText style={[styles.stepTitle, { color: colors.text }]}>Depart {origin.label}</ThemedText>
                                <ThemedText style={[styles.stepSub, { color: colors.textMuted }]}>
                                    {plan.departureTimeLabel} • Start with {vehicle.currentBattery}% (~{usableRange} km range)
                                </ThemedText>
                            </View>
                        </View>

                        {stops.map((s, i) => (
                            <View key={`tl-${s.station.id}-${i}`} style={styles.step}>
                                <View style={styles.stepCol}>
                                    <View style={[styles.dot, { backgroundColor: VIOLET }]}>
                                        <Zap size={8} color="#FFFFFF" fill="#FFFFFF" />
                                    </View>
                                    <View style={[styles.line, { backgroundColor: colors.border }]} />
                                </View>
                                <Pressable
                                    accessibilityRole="button"
                                    onPress={() => navigation.navigate('StationDetails', { stationId: s.station.id, stationSnapshot: s.station })}
                                    style={styles.stepBody}
                                >
                                    <View style={styles.stopHead}>
                                        <ThemedText style={[styles.stopBadge, { color: colors.violet }]}>Charging Stop {i + 1}</ThemedText>
                                        <View style={styles.stopRight}>
                                            <ThemedText style={[styles.stopDur, { color: colors.textMuted }]}>{s.chargeMinutes} mins</ThemedText>
                                            <Pressable
                                                accessibilityRole="button"
                                                accessibilityLabel={`Remove stop ${s.station.name}`}
                                                hitSlop={8}
                                                onPress={(e: any) => {
                                                    e?.stopPropagation?.();
                                                    removeStopById(s.station.id);
                                                }}
                                                style={({ pressed }) => [styles.stopRemoveX, { opacity: pressed ? 0.7 : 1 }]}
                                            >
                                                <X size={13} color="#DC2626" strokeWidth={2.6} />
                                            </Pressable>
                                        </View>
                                    </View>
                                    <ThemedText style={[styles.stepTitle, { color: colors.text }]} numberOfLines={1}>{s.station.name}</ThemedText>
                                    <ThemedText style={[styles.stepSub, { color: colors.textMuted }]}>
                                        Arrive {s.arrivalTimeLabel} • {s.arrivalBatteryPercent}% → {s.departureBatteryPercent}% • +{s.addedEnergyKWh} kWh ({formatRupees(s.chargeCost)})
                                    </ThemedText>
                                </Pressable>
                            </View>
                        ))}

                        <View style={styles.step}>
                            <View style={styles.stepCol}>
                                <View style={[styles.dot, { backgroundColor: tripReachability.cantReach ? '#DC2626' : colors.text }]}>
                                    <Flag size={8} color={tripReachability.cantReach ? '#FFFFFF' : colors.background} />
                                </View>
                            </View>
                            <View style={styles.stepBody}>
                                <ThemedText style={[styles.stepTitle, { color: tripReachability.cantReach ? '#DC2626' : colors.text }]}>
                                    {tripReachability.cantReach ? `Can't reach ${destination.label}` : `Arrive in ${destination.label}`}
                                </ThemedText>
                                <ThemedText style={[styles.stepSub, { color: tripReachability.cantReach ? '#DC2626' : colors.textMuted }]}>
                                    {tripReachability.cantReach
                                        ? `Estimated ~${tripReachability.shortfallKm} km short without charging stop`
                                        : `${plan.arrivalTimeLabel} • ${tripReachability.arrivalSoc}% battery buffer remaining`}
                                </ThemedText>
                            </View>
                        </View>
                        {!showChargers || !recommended.some((r) => removedPlannedStops.includes(r.station.id))
                            ? renderReachWarning(undefined, undefined, false)
                            : null}
                    </View>

                    {/* Route elevation graph (collapsible below Journey Itinerary) */}
                    <View style={styles.block}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ expanded: showElevation }}
                            onPress={() => {
                                tap();
                                setShowElevation((v) => !v);
                            }}
                            style={[styles.trigger, { backgroundColor: colors.background, borderColor: triggerBorder(showElevation) }]}
                        >
                            <View style={styles.triggerLeft}>
                                <ArrowUpRight size={14} color={colors.violet} />
                                <ThemedText style={[styles.triggerTitle, { color: colors.text }]}>Elevation Profile</ThemedText>
                            </View>
                            <View style={styles.triggerRight}>
                                <ThemedText style={[styles.triggerHint, { color: colors.textMuted }]}>
                                    ↑ {elevationData.gainM}m • ↓ {elevationData.lossM}m
                                </ThemedText>
                                {showElevation ? <ChevronUp size={16} color={colors.text} /> : <ChevronDown size={16} color={colors.text} />}
                            </View>
                        </Pressable>

                        {showElevation ? (
                            <TripElevationGraph
                                waypoints={elevationData.waypoints}
                                totalDistanceKm={plan.totalDistanceKm}
                                gainM={elevationData.gainM}
                                lossM={elevationData.lossM}
                                netDeltaM={elevationData.netDeltaM}
                                accentColor={VIOLET}
                                stopAccentColor={SOFT}
                                style={{ backgroundColor: colors.background, marginTop: 8 }}
                            />
                        ) : null}
                    </View>

                    <PulseButton variant="violet" title="Start navigation" icon={<Navigation size={17} color="#FFFFFF" fill="#FFFFFF" />} onPress={startNavigation} style={{ marginTop: 24 }} />
                    <View style={{ height: 24 }} />
                </ScrollView>
                </View>
            </Animated.View>

            <MapFilterSheet visible={showFilters} criteria={filters} onClose={() => setShowFilters(false)} onApply={(n) => { setFilters(n); setShowFilters(false); }} />

            <Modal visible={routePicker !== null} animationType="fade" presentationStyle="fullScreen" onRequestClose={() => setRoutePicker(null)}>
                <View style={[styles.routePage, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
                    <View style={styles.modalHead}>
                        <ThemedText style={[styles.modalTitle, { color: colors.text }]}>Change route</ThemedText>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Close"
                            onPress={() => setRoutePicker(null)}
                            style={({ pressed }) => [
                                styles.routeCloseBtn,
                                { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                            ]}
                        >
                            <X size={20} color={colors.text} strokeWidth={2.4} />
                        </Pressable>
                    </View>

                    <View style={[styles.routeCardBento, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.dirWrap}>
                            <View style={styles.dirTrack}>
                                <View style={[styles.dirDotOrigin, { borderColor: VIOLET }]} />
                                <View style={styles.dirDots}>
                                    <View style={[styles.dirSmallDot, { backgroundColor: colors.textSoft }]} />
                                    <View style={[styles.dirSmallDot, { backgroundColor: colors.textSoft }]} />
                                    <View style={[styles.dirSmallDot, { backgroundColor: colors.textSoft }]} />
                                </View>
                                <MapPin size={17} color={colors.error} />
                            </View>

                            <View style={styles.dirInputs}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={`Starting point ${origin.label}. Tap to search`}
                                    onPress={() => {
                                        tap();
                                        setRoutePicker(null);
                                        setPlaceSearchField('origin');
                                    }}
                                    style={({ pressed }) => [
                                        styles.dirBox,
                                        {
                                            backgroundColor: colors.background,
                                            borderColor: routePicker === 'origin' ? VIOLET : colors.border,
                                            opacity: pressed ? 0.78 : 1,
                                        },
                                    ]}
                                >
                                    <ThemedText style={[styles.dirLabel, { color: colors.textMuted }]}>From</ThemedText>
                                    <ThemedText
                                        style={[styles.dirValue, { color: colors.text }]}
                                        numberOfLines={1}
                                        ellipsizeMode="tail"
                                        adjustsFontSizeToFit={false}
                                    >
                                        {origin.label}
                                    </ThemedText>
                                    <Search size={15} color={colors.textMuted} />
                                </Pressable>

                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={`Destination ${destination.label}. Tap to search`}
                                    onPress={() => {
                                        tap();
                                        setRoutePicker(null);
                                        setPlaceSearchField('destination');
                                    }}
                                    style={({ pressed }) => [
                                        styles.dirBox,
                                        {
                                            backgroundColor: colors.background,
                                            borderColor: routePicker === 'destination' ? VIOLET : colors.border,
                                            opacity: pressed ? 0.78 : 1,
                                        },
                                    ]}
                                >
                                    <ThemedText style={[styles.dirLabel, { color: colors.textMuted }]}>To</ThemedText>
                                    <ThemedText
                                        style={[styles.dirValue, { color: colors.text }]}
                                        numberOfLines={1}
                                        ellipsizeMode="tail"
                                        adjustsFontSizeToFit={false}
                                    >
                                        {destination.label}
                                    </ThemedText>
                                    <Search size={15} color={colors.textMuted} />
                                </Pressable>
                            </View>

                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Swap start and destination"
                                onPress={() => {
                                    tap(Haptics.ImpactFeedbackStyle.Medium);
                                    setOriginId(destinationId);
                                    setDestinationId(originId);
                                }}
                                style={({ pressed }) => [
                                    styles.dirSwapBtn,
                                    { backgroundColor: colors.background, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                                ]}
                            >
                                <View style={{ transform: [{ rotate: '90deg' }] }}>
                                    <ArrowLeftRight size={17} color={colors.text} />
                                </View>
                            </Pressable>
                        </View>
                    </View>

                    <ScrollView
                        style={{ flex: 1, marginTop: 12 }}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) }}
                    >
                            {TRIP_LOCATIONS.map((loc) => {
                                const activeId = routePicker === 'origin' ? originId : destinationId;
                                const selected = loc.id === activeId;
                                return (
                                    <Pressable
                                        key={loc.id}
                                        accessibilityRole="button"
                                        onPress={() => {
                                            tap();
                                            if (routePicker === 'origin') {
                                                if (loc.id === destinationId) setDestinationId(originId);
                                                setOriginId(loc.id);
                                            } else {
                                                if (loc.id === originId) setOriginId(destinationId);
                                                setDestinationId(loc.id);
                                            }
                                            setRoutePicker(null);
                                        }}
                                        style={({ pressed }) => [
                                            styles.locRow,
                                            { borderTopColor: colors.border, opacity: pressed ? 0.65 : 1 },
                                        ]}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <ThemedText style={[styles.locTitle, { color: selected ? VIOLET : colors.text }]}>{loc.label}</ThemedText>
                                            {loc.subtitle ? (
                                                <ThemedText style={[styles.locSub, { color: colors.textMuted }]} numberOfLines={1}>{loc.subtitle}</ThemedText>
                                            ) : null}
                                        </View>
                                        {selected ? <Check size={18} color={VIOLET} strokeWidth={2.5} /> : null}
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                </View>
            </Modal>

            <PlaceSearchModal
                visible={placeSearchField !== null}
                onClose={() => setPlaceSearchField(null)}
                placeholder={placeSearchField === 'origin' ? 'Search starting place…' : 'Search destination…'}
                bias={placeSearchField === 'origin' ? origin : destination}
                variant="bento"
                localLocations={TRIP_LOCATIONS}
                showCurrentLocation={placeSearchField === 'origin'}
                onSelectCurrentLocation={() => {
                    registerTripLocation({
                        id: 'current-location',
                        label: 'Your current location',
                        subtitle: 'GPS location',
                        latitude: DEFAULT_REGION.latitude,
                        longitude: DEFAULT_REGION.longitude,
                        altitudeM: 120,
                        hint: 'Current GPS location',
                    });
                    setOriginId('current-location');
                    Location.requestForegroundPermissionsAsync()
                        .then(({ status }) => (status === 'granted' ? Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }) : null))
                        .then((fix) => {
                            if (!fix) return;
                            registerTripLocation({
                                id: 'current-location',
                                label: 'Your current location',
                                subtitle: 'GPS location',
                                latitude: fix.coords.latitude,
                                longitude: fix.coords.longitude,
                                altitudeM: 120,
                                hint: 'Current GPS location',
                            });
                            setOriginId('current-location');
                        })
                        .catch(() => {});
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
                    if (placeSearchField === 'origin') setOriginId(customId);
                    else setDestinationId(customId);
                }}
                onSelectLocation={(loc) => {
                    if (placeSearchField === 'origin') {
                        if (loc.id === destinationId) setDestinationId(originId);
                        setOriginId(loc.id);
                    } else {
                        if (loc.id === originId) setOriginId(destinationId);
                        setDestinationId(loc.id);
                    }
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    pin: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
    pinText: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 11, color: '#FFFFFF' },
    dryPin: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#DC2626', borderColor: '#FFFFFF', borderWidth: 1.5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
    dryPinText: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 10.5, color: '#FFFFFF' },
    topBar: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
    iconBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 0, alignItems: 'center', justifyContent: 'center' },
    titlePill: { flex: 1, height: 44, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
    titleText: { flex: 1, fontFamily: FONT_FAMILIES.extraBold, fontSize: 14 },
    sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 16, shadowOffset: { width: 0, height: -4 } },
    headerWrap: { paddingHorizontal: 16, paddingBottom: 8 },
    handleTouch: { alignItems: 'center', paddingTop: 8, paddingBottom: 8 },
    handle: { width: 42, height: 5, borderRadius: 3 },
    headerRow: { flexDirection: 'row', alignItems: 'center' },
    sheetTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 19, letterSpacing: -0.4 },
    sheetSubtitle: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, marginTop: 2.0 },
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    saveBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1 },
    saveText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5 },
    chevBtn: { width: 36, height: 36, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    peekRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
    peekChargers: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 38, paddingHorizontal: 12, borderRadius: 16 },
    peekChargersText: { flex: 1, fontFamily: FONT_FAMILIES.bold, fontSize: 12.5 },
    peekNav: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 38, paddingHorizontal: 16, borderRadius: 16 },
    peekNavText: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 12.5, color: '#FFFFFF' },
    content: { paddingHorizontal: 16, paddingTop: 8 },
    block: { marginTop: 16 },
    trigger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1.5 },
    triggerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
    triggerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    triggerTitle: { fontFamily: FONT_FAMILIES.bold, fontSize: 14 },
    triggerHint: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 12 },
    filterChip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 26, paddingHorizontal: 8, borderRadius: 9 },
    filterChipText: { fontFamily: FONT_FAMILIES.bold, fontSize: 11 },
    kpiStrip: { flexDirection: 'row', borderRadius: 16, paddingVertical: 12, paddingHorizontal: 8, marginTop: 4 },
    kpiItem: { flex: 1, alignItems: 'center' },
    kpiLabel: { fontSize: 12, fontWeight: '500' },
    kpiValue: { fontSize: 16, fontWeight: '700', marginTop: 4 },
    hint: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, marginBottom: 8, marginLeft: 2.0 },
    recGroup: { marginBottom: 8 },
    rec: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 16, borderWidth: 1, marginBottom: 8 },
    recInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
    recAvatar: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    recName: { fontFamily: FONT_FAMILIES.bold, fontSize: 14 },
    recMeta: { fontFamily: FONT_FAMILIES.medium, fontSize: 11.5, marginTop: 1.0 },
    planned: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 8, borderRadius: 16 },
    plannedText: { fontFamily: FONT_FAMILIES.bold, fontSize: 11.5 },
    addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 12, borderRadius: 16 },
    addText: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 12 },
    recActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    removeXBtn: { width: 30, height: 32, borderRadius: 12, backgroundColor: 'rgba(220,38,38,0.12)', borderWidth: 1, borderColor: 'rgba(220,38,38,0.35)', alignItems: 'center', justifyContent: 'center' },
    warnCard: { marginTop: 12, padding: 12, borderRadius: 16, borderWidth: 1, gap: 10 },
    warnCardInline: { marginTop: 6, padding: 10, borderRadius: 14, borderWidth: 1, gap: 8 },
    warnRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    warnTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 13.5 },
    warnBody: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, lineHeight: 17, marginTop: 2 },
    warnActions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
    warnBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: 12 },
    warnBtnText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12, color: '#FFFFFF' },
    warnBtnOutline: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1 },
    warnBtnOutlineText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12 },
    sectionTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 17, letterSpacing: -0.3, marginBottom: 12 },
    step: { flexDirection: 'row', gap: 12 },
    stepCol: { alignItems: 'center', width: 16 },
    dot: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    line: { width: 2, flex: 1, marginVertical: 2.0, minHeight: 28 },
    stepBody: { flex: 1, paddingBottom: 16 },
    stepTitle: { fontFamily: FONT_FAMILIES.bold, fontSize: 14.5 },
    stepSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, lineHeight: 18, marginTop: 2.0 },
    stopHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    stopRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    stopRemoveX: { width: 24, height: 24, borderRadius: 8, backgroundColor: 'rgba(220,38,38,0.12)', borderWidth: 1, borderColor: 'rgba(220,38,38,0.3)', alignItems: 'center', justifyContent: 'center' },
    stopBadge: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 11.5 },
    stopDur: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 11.5 },
    navHint: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, textAlign: 'center', marginTop: 8 },
    routePage: { flex: 1, paddingHorizontal: 16 },
    routeCloseBtn: { width: 44, height: 44, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    routeCardBento: { borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 4 },
    modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
    modalTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, letterSpacing: -0.4 },
    dirWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    dirTrack: { width: 20, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, gap: 6 },
    dirDotOrigin: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, backgroundColor: '#FFFFFF' },
    dirDots: { gap: 4, alignItems: 'center' },
    dirSmallDot: { width: 3.5, height: 3.5, borderRadius: 2 },
    dirInputs: { flex: 1, gap: 8 },
    dirBox: { height: 48, borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
    dirLabel: { fontFamily: FONT_FAMILIES.bold, fontSize: 12, fontWeight: '700', width: 34 },
    dirValue: { flex: 1, fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontWeight: '700' },
    dirSwapBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    modalEmpty: { fontFamily: FONT_FAMILIES.medium, fontSize: 14, textAlign: 'center', paddingVertical: 24 },
    locRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderTopWidth: StyleSheet.hairlineWidth },
    locTitle: { fontFamily: FONT_FAMILIES.bold, fontSize: 15.5 },
    locSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, marginTop: 1 },
});
