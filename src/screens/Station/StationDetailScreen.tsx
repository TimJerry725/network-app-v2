import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    AccessibilityInfo,
    Alert,
    Animated,
    Image as RNImage,
    KeyboardAvoidingView,
    Linking,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    Share,
    StyleSheet,
    View,
    useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
    AlertCircle,
    Bell,
    BellRing,
    Check,
    ChevronLeft,
    Clock,
    Headphones,
    Heart,
    Lock,
    Navigation,
    Share2,
    SlidersHorizontal,
    Unlock,
    X,
    Zap,
} from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { TextInput } from '../../components/ThemedTextInput';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useVehicles } from '../../context/VehicleContext';
import { useFavorites } from '../../context/FavoritesContext';
import { useCharging } from '../../context/ChargingContext';
import {
    Connector,
    MOCK_STATIONS,
    Station,
    ensureChargers,
    getStationById,
    isConnectorCompatible,
} from '../../constants/Stations';
import { stationService } from '../../services/api/stationService';
import { ConnectorIcon } from '../../components/stack/StationCard';
import { BENTO } from '../../constants/Colors';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { allInPrice, formatRupees } from '../../utils/pulse';

const NOTIFY_SECONDS = 60 * 60; // 1 hour tracking window
const FALLBACK_GALLERY = [
    'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?auto=format&fit=crop&q=80&w=800',
    'https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&q=80&w=800',
    'https://images.unsplash.com/photo-1558441719-7d885a5a7b63?auto=format&fit=crop&q=80&w=800',
];

type LimitType = 'percent' | 'amount' | 'energy' | 'time';
const LIMITS: { id: LimitType; label: string; unit: string; word: string }[] = [
    { id: 'percent', label: 'Battery', unit: '%', word: 'battery %' },
    { id: 'amount', label: 'Amount', unit: '₹', word: 'amount' },
    { id: 'energy', label: 'Energy', unit: 'kWh', word: 'energy' },
    { id: 'time', label: 'Time', unit: 'min', word: 'minutes' },
];

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

function fmtCount(sec: number) {
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}

const fmtMins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

/**
 * Station details (Bento style with Glassmorphism flow):
 *  - Grouped charger cards, inline Charge Settings + Start Charging action bar on selected connector
 *  - Track charger 1-hour confirmation pop-up & active Stop × indicator
 *  - Bottom action bar: Help Support & Get Direction
 */
export default function StationDetailScreen({ route, navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const bento = isDark ? BENTO.dark : BENTO.light;
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const { user, selectedVehicle } = useVehicles();
    const { isFavorite, toggleFavorite } = useFavorites();
    const { trackedChargers, startTrackingCharger, stopTrackingCharger } = useCharging();

    const [liveStation, setLiveStation] = useState<Station | null>(null);
    const routeStation: Station | undefined = route.params?.stationSnapshot ?? route.params?.station;
    const rawStation: Station = liveStation ?? routeStation ?? getStationById(route.params?.stationId) ?? MOCK_STATIONS[0];
    const station = useMemo(() => ensureChargers(rawStation), [rawStation]);

    useEffect(() => {
        const id = route.params?.stationId ?? station.id;
        if (!id) return;
        stationService.getPublicStationDetails(id).then((d) => d && setLiveStation(d)).catch(() => {});
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [route.params?.stationId]);

    const vehicleType = selectedVehicle?.connectorType;
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [confirmTrackId, setConfirmTrackId] = useState<string | null>(null);
    const [photoIdx, setPhotoIdx] = useState(0);
    const [tariffOpen, setTariffOpen] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [limitType, setLimitType] = useState<LimitType>('percent');
    const [limitValue, setLimitValue] = useState('');
    const [scrolledHeader, setScrolledHeader] = useState(false);
    const [heroH, setHeroH] = useState(320);
    const [scrollViewH, setScrollViewH] = useState(0);
    const [reduceMotion, setReduceMotion] = useState(false);

    const scrollY = useRef(new Animated.Value(0)).current;
    const listScrollRef = useRef<any>(null);
    const galleryRef = useRef<any>(null);
    const scrolledHeaderRef = useRef(false);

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
        };
    }, []);

    const settleScroll = (y: number, velocityY = 0, checkMomentum = false) => {
        if (heroH <= 0) return;
        if (!checkMomentum && Math.abs(velocityY) >= 0.25) return;
        if (y > 16 && y < heroH - 12) {
            listScrollRef.current?.scrollTo({
                y: y >= heroH * 0.35 ? heroH : 0,
                animated: !reduceMotion,
            });
        }
    };

    const fav = isFavorite(station.id);
    const gallery = station.galleryImages?.length ? station.galleryImages : FALLBACK_GALLERY;
    const minPrice = Math.min(...station.connectors.map((c) => c.pricePerKWh));

    const groups = useMemo(() => {
        const out: { chargerId: string; connectors: Connector[] }[] = [];
        const hasIds = station.connectors.every((c) => !!c.chargerId);
        if (hasIds) {
            station.connectors.forEach((c) => {
                const g = out.find((x) => x.chargerId === c.chargerId);
                if (g) g.connectors.push(c);
                else out.push({ chargerId: c.chargerId as string, connectors: [c] });
            });
        } else {
            for (let i = 0; i < station.connectors.length; i += 2) {
                out.push({ chargerId: `CP${1233 + i / 2}`, connectors: station.connectors.slice(i, i + 2) });
            }
        }
        return out;
    }, [station.connectors]);

    const ranked = useMemo(
        () =>
            [...station.connectors].sort((x, y) => {
                const score = (c: Connector) =>
                    (c.status === 'Available' ? 2 : 0) + (isConnectorCompatible(c.type, vehicleType) ? 4 : 0);
                return score(y) - score(x) || y.power - x.power;
            }),
        [station.connectors, vehicleType],
    );
    const bestId = ranked[0]?.id;
    const activeId = selectedId ?? bestId ?? null;

    const sortedGroups = useMemo(() => {
        const freeOf = (g: { connectors: Connector[] }) => g.connectors.filter((c) => c.status === 'Available').length;
        const rank = (g: { connectors: Connector[] }) =>
            g.connectors.some((c) => c.id === bestId) ? 0 : freeOf(g) > 0 ? 1 : 2;
        return groups
            .map((g) => ({
                ...g,
                connectors: [...g.connectors].sort(
                    (a, b) => Number(b.status === 'Available') - Number(a.status === 'Available'),
                ),
            }))
            .sort((x, y) => rank(x) - rank(y) || x.chargerId.localeCompare(y.chargerId, undefined, { numeric: true }));
    }, [groups, bestId]);
    const freeTotal = station.connectors.filter((c) => c.status === 'Available').length;

    const activeConn = station.connectors.find((c) => c.id === activeId) ?? null;

    const limitNum = parseFloat(limitValue) || 0;
    const limitMeta = LIMITS.find((l) => l.id === limitType)!;
    const vehicleName = selectedVehicle ? `${selectedVehicle.make} ${selectedVehicle.model}` : 'your car';
    const speedFor = (c: Connector) => {
        const carMax =
            (c.currentType ?? (c.type === 'Type 2' ? 'AC' : 'DC')) === 'AC'
                ? 11
                : selectedVehicle?.maxDcRateKw ?? c.power;
        const usable = Math.min(c.power, carMax);
        return { usable, effective: usable * 0.85 };
    };
    const estimate = (c: Connector) => {
        const cap = selectedVehicle?.batteryCapacity ?? 60;
        const cur = selectedVehicle?.currentBattery ?? 20;
        const price = allInPrice(c.pricePerKWh);
        const power = speedFor(c).effective;
        let kwh = Math.max(0, ((100 - cur) / 100) * cap);
        if (limitType === 'percent' && limitNum > 0) kwh = Math.max(0, ((Math.min(limitNum, 100) - cur) / 100) * cap);
        if (limitType === 'energy' && limitNum > 0) kwh = limitNum;
        if (limitType === 'amount' && limitNum > 0) kwh = limitNum / price;
        if (limitType === 'time' && limitNum > 0) kwh = (power * limitNum) / 60;
        kwh = Math.min(kwh, ((100 - cur) / 100) * cap);
        const mins = limitType === 'time' && limitNum > 0 ? limitNum : power > 0 ? Math.round((kwh / power) * 60) : 0;
        return { kwh, mins, cost: kwh * price, endSoc: Math.min(100, Math.round(cur + (kwh / cap) * 100)) };
    };
    const quickFor = (c: Connector, type: LimitType): number[] => {
        const cap = selectedVehicle?.batteryCapacity ?? 60;
        const cur = selectedVehicle?.currentBattery ?? 20;
        const price = allInPrice(c.pricePerKWh);
        const power = speedFor(c).effective;
        const room = Math.max(0, ((100 - cur) / 100) * cap);
        const steps = [0.25, 0.5, 0.75, 1];
        const uniq = (a: number[]) => Array.from(new Set(a)).filter((v) => v > 0);
        if (type === 'percent') {
            const opts = [60, 70, 80, 90, 100].filter((v) => v > cur + 5);
            return opts.length ? opts.slice(-4) : [100];
        }
        if (type === 'energy') return uniq(steps.map((f) => Math.max(1, Math.round(room * f))));
        if (type === 'amount') return uniq(steps.map((f) => Math.max(50, Math.round((room * f * price) / 50) * 50)));
        const fullMins = power > 0 ? (room / power) * 60 : 0;
        return uniq(steps.map((f) => Math.max(5, Math.round((fullMins * f) / 5) * 5)));
    };
    const activeEstimate = activeConn ? estimate(activeConn) : { kwh: 0, mins: 0, cost: 0, endSoc: 0 };

    const share = async () => {
        try {
            await Share.share({ title: station.name, message: `${station.name} — ${station.address}` });
        } catch {
            // cancelled
        }
    };
    const directions = () =>
        Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${station.latitude},${station.longitude}`).catch(
            () => Alert.alert('Directions', `Navigating to ${station.name}`),
        );
    const help = () =>
        Alert.alert('Help at this station', 'Charger fault, blocked bay or payment issue? We are here 24/7.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Call 1800-419-4747', onPress: () => Linking.openURL('tel:18004194747').catch(() => {}) },
        ]);

    const go = (c: Connector) =>
        navigation.navigate('ChargingSession', {
            stationId: station.id,
            stationSnapshot: station,
            connectorId: c.id,
            targetSoc: limitType === 'percent' && limitNum > 0 ? Math.min(limitNum, 100) : 100,
            maxSpend: limitType === 'amount' && limitNum > 0 ? limitNum : undefined,
            maxEnergyKwh: limitType === 'energy' && limitNum > 0 ? limitNum : undefined,
            maxMinutes: limitType === 'time' && limitNum > 0 ? limitNum : undefined,
        });

    const start = (c: Connector) => {
        const est = estimate(c).cost;
        if (est > 0 && user.walletBalance < est) {
            Alert.alert(
                'Top up first?',
                `This charge is about ${formatRupees(est)} and your wallet has ${formatRupees(user.walletBalance)}.`,
                [
                    { text: 'Add money', onPress: () => navigation.navigate('Wallet', { focusTopUp: true }) },
                    { text: 'Start anyway', onPress: () => go(c) },
                    { text: 'Cancel', style: 'cancel' },
                ],
            );
            return;
        }
        go(c);
    };

    const handleTrackPress = (chargerId: string, currentlyTracking: boolean) => {
        tap();
        if (currentlyTracking) {
            stopTrackingCharger(station.id, chargerId);
            return;
        }
        setConfirmTrackId(chargerId);
    };

    const confirmStartTracking = () => {
        if (!confirmTrackId) return;
        tap();
        startTrackingCharger({
            stationId: station.id,
            stationName: station.name,
            chargerId: confirmTrackId,
            durationSeconds: NOTIFY_SECONDS,
        });
        setConfirmTrackId(null);
    };

    const hours =
        !station.openTime ||
        station.openTime === '24/7' ||
        station.openTime.toLowerCase().includes('hours vary') ||
        !station.closeTime ||
        station.closeTime.toLowerCase().includes('check google maps')
            ? '24 hrs open'
            : `${station.openTime} – ${station.closeTime}`;
    const isPrivateAccess = (station.accessType ?? 'Public').toLowerCase() !== 'public';
    const selectedTint = isDark ? 'rgba(107, 132, 255, 0.16)' : 'rgba(39, 58, 146, 0.08)';
    const activePrimary = isDark ? colors.primaryStrong : colors.primary;
    const settingsSummary = limitNum > 0 ? `${limitMeta.label} ${limitNum}${limitMeta.unit}` : 'Not set';
    const bentoBlue = isDark ? BENTO.dark.blue : BENTO.light.blue;
    const bentoLilac = isDark ? BENTO.dark.lilac : BENTO.light.lilac;
    const bentoCoral = isDark ? BENTO.dark.coral : BENTO.light.coral;
    const bentoMint = isDark ? BENTO.dark.mint : BENTO.light.mint;
    const bentoSun = isDark ? BENTO.dark.sun : BENTO.light.sun;

    const heroEnd = Math.max(120, heroH);
    const heroOpacity = scrollY.interpolate({
        inputRange: [0, heroEnd * 0.72],
        outputRange: [1, 0],
        extrapolate: 'clamp',
    });
    const heroScale = scrollY.interpolate({
        inputRange: [0, heroEnd],
        outputRange: [1, 0.96],
        extrapolate: 'clamp',
    });
    const compactTitleOpacity = scrollY.interpolate({
        inputRange: [Math.min(40, heroEnd * 0.25), Math.max(95, heroEnd * 0.6)],
        outputRange: [0, 1],
        extrapolate: 'clamp',
    });
    const compactTitleTranslateY = scrollY.interpolate({
        inputRange: [Math.min(40, heroEnd * 0.25), Math.max(95, heroEnd * 0.6)],
        outputRange: [10, 0],
        extrapolate: 'clamp',
    });
    const actionsOpacity = scrollY.interpolate({
        inputRange: [10, 80],
        outputRange: [1, 0],
        extrapolate: 'clamp',
    });

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Fixed Top Bar: transitions smoothly to Back + Station Name only as user scrolls */}
            <View
                style={[
                    styles.stickyTop,
                    {
                        paddingTop: insets.top + 8,
                        backgroundColor: colors.background,
                        borderBottomColor: scrolledHeader ? colors.border : 'transparent',
                    },
                ]}
            >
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

                <Animated.View
                    pointerEvents={scrolledHeader ? 'auto' : 'none'}
                    style={[
                        styles.stickyTitleWrap,
                        {
                            opacity: compactTitleOpacity,
                            transform: [{ translateY: compactTitleTranslateY }],
                        },
                    ]}
                >
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Scroll to top for ${station.name}`}
                        disabled={!scrolledHeader}
                        onPress={() => {
                            tap();
                            listScrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion });
                        }}
                        style={styles.stickyTitleBtn}
                    >
                        <ThemedText style={[styles.stickyTitle, { color: colors.text }]} numberOfLines={1}>
                            {station.name}
                        </ThemedText>
                    </Pressable>
                </Animated.View>

                <Animated.View
                    pointerEvents={scrolledHeader ? 'none' : 'auto'}
                    style={[styles.topRightFloating, { opacity: actionsOpacity }]}
                >
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Share station"
                        disabled={scrolledHeader}
                        onPress={() => {
                            tap();
                            share();
                        }}
                        style={({ pressed }) => [
                            styles.navBtn,
                            { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                        ]}
                    >
                        <Share2 size={19} color={colors.text} />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={fav ? 'Remove from favorites' : 'Add to favorites'}
                        disabled={scrolledHeader}
                        onPress={() => {
                            tap();
                            toggleFavorite(station.id);
                        }}
                        style={({ pressed }) => [
                            styles.navBtn,
                            { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                        ]}
                    >
                        <Heart size={19} color={fav ? colors.error : colors.text} fill={fav ? colors.error : 'none'} />
                    </Pressable>
                </Animated.View>
            </View>

            {/* Continuous 60fps ScrollView: Hero scrolls smoothly off under sticky header and Chargers rises cleanly to top */}
            <Animated.ScrollView
                ref={listScrollRef}
                style={{ flex: 1 }}
                onLayout={(e) => {
                    const h = Math.ceil(e.nativeEvent.layout.height);
                    if (h > 0 && Math.abs(h - scrollViewH) > 2) setScrollViewH(h);
                }}
                contentContainerStyle={{
                    paddingHorizontal: 14,
                    paddingBottom: insets.bottom + 112,
                    minHeight: scrollViewH > 0 && heroH > 0 ? scrollViewH + heroH : undefined,
                }}
                showsVerticalScrollIndicator={false}
                alwaysBounceVertical
                scrollEventThrottle={16}
                onScrollEndDrag={(e) => settleScroll(e.nativeEvent.contentOffset.y, e.nativeEvent.velocity?.y ?? 0)}
                onMomentumScrollEnd={(e) => settleScroll(e.nativeEvent.contentOffset.y, 0, true)}
                onScroll={Animated.event(
                    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
                    {
                        useNativeDriver: true,
                        listener: (e: any) => {
                            const y = e.nativeEvent.contentOffset.y;
                            const next = heroH > 0 && y > heroH * 0.45;
                            if (next !== scrolledHeaderRef.current) {
                                scrolledHeaderRef.current = next;
                                setScrolledHeader(next);
                            }
                        },
                    },
                )}
            >
                <Animated.View
                    onLayout={(e) => {
                        const h = Math.ceil(e.nativeEvent.layout.height);
                        if (h > 0 && Math.abs(h - heroH) > 2) setHeroH(h);
                    }}
                    style={[
                        styles.heroSection,
                        {
                            opacity: heroOpacity,
                            transform: [{ scale: heroScale }],
                        },
                    ]}
                >
                    <ThemedText style={[styles.title, { color: colors.text }]}>{station.name}</ThemedText>
                    <View style={styles.addressRow}>
                        <ThemedText style={[styles.address, { color: colors.textMuted, flex: 1 }]} numberOfLines={2}>
                            {station.address}
                        </ThemedText>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Get directions to station"
                            hitSlop={6}
                            onPress={() => {
                                tap();
                                directions();
                            }}
                            style={({ pressed }) => [
                                styles.addressDirBtn,
                                {
                                    backgroundColor: colors.surface,
                                    borderColor: colors.border,
                                    opacity: pressed ? 0.75 : 1,
                                },
                            ]}
                        >
                            <Navigation size={18} color={colors.primary} />
                        </Pressable>
                    </View>

                    <View style={styles.facts}>
                        <View style={[styles.fact, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <Navigation size={14} color={colors.primary} />
                            <ThemedText style={[styles.factText, { color: colors.text }]}>
                                {station.distanceKm} km · {station.etaMinutes} min
                            </ThemedText>
                        </View>
                        <View style={[styles.fact, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <Clock size={14} color={colors.primary} />
                            <ThemedText style={[styles.factText, { color: colors.text }]}>{hours}</ThemedText>
                        </View>
                        <View style={[styles.fact, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            {isPrivateAccess ? (
                                <Lock size={14} color={colors.primary} />
                            ) : (
                                <Unlock size={14} color={colors.primary} />
                            )}
                            <ThemedText style={[styles.factText, { color: colors.text }]}>{station.accessType ?? 'Public'}</ThemedText>
                        </View>
                    </View>

                    {/* Photos */}
                    <View style={[styles.photo, { width: width - 28 }]}>
                        <ScrollView
                            ref={galleryRef}
                            horizontal
                            pagingEnabled
                            showsHorizontalScrollIndicator={false}
                            onMomentumScrollEnd={(e) => setPhotoIdx(Math.round(e.nativeEvent.contentOffset.x / (width - 28)))}
                        >
                            {gallery.map((uri, i) => (
                                <View key={uri + i} style={{ width: width - 28, height: 184 }}>
                                    <LinearGradient
                                        colors={isDark ? ['#1C2B6E', '#131B42'] : ['#DDE5FB', '#E8F4E2']}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 1 }}
                                        style={StyleSheet.absoluteFill}
                                    />
                                    <RNImage
                                        source={{ uri }}
                                        style={StyleSheet.absoluteFill}
                                        resizeMode="cover"
                                        accessibilityLabel={`${station.name} photo ${i + 1}`}
                                    />
                                </View>
                            ))}
                        </ScrollView>
                        {gallery.length > 1 ? (
                            <View style={styles.dotsRow}>
                                {gallery.map((_, i) => {
                                    const active = i === photoIdx;
                                    return (
                                        <Pressable
                                            key={i}
                                            accessibilityRole="button"
                                            accessibilityLabel={`View photo ${i + 1} of ${gallery.length}`}
                                            hitSlop={8}
                                            onPress={() => {
                                                tap();
                                                setPhotoIdx(i);
                                                galleryRef.current?.scrollTo({
                                                    x: i * (width - 28),
                                                    animated: !reduceMotion,
                                                });
                                            }}
                                            style={[
                                                styles.dotItem,
                                                {
                                                    width: active ? 18 : 7,
                                                    backgroundColor: active ? '#FFFFFF' : 'rgba(255,255,255,0.55)',
                                                },
                                            ]}
                                        />
                                    );
                                })}
                            </View>
                        ) : null}
                    </View>
                </Animated.View>

                {/* Chargers */}
                <View style={styles.sectionHead}>
                    <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>Chargers</ThemedText>
                    <ThemedText style={[styles.sectionCount, { color: colors.textMuted }]}>
                        {freeTotal} of {station.connectors.length} available
                    </ThemedText>
                </View>

                {sortedGroups.map((g) => {
                    const free = g.connectors.filter((c) => c.status === 'Available').length;
                    const secs =
                        trackedChargers.find((t) => t.stationId === station.id && t.chargerId === g.chargerId)?.remainingSeconds ?? 0;
                    const tracking = secs > 0;
                    return (
                        <View key={g.chargerId} style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <View style={styles.groupHead}>
                                <View style={styles.numTag}>
                                    <ThemedText style={styles.numTagText}>{g.chargerId}</ThemedText>
                                </View>
                                <ThemedText style={[styles.groupMeta, { color: colors.textMuted, flex: 1, marginLeft: 8 }]} numberOfLines={1}>
                                    {g.connectors.length} plug{g.connectors.length === 1 ? '' : 's'} · {free} free
                                </ThemedText>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: tracking }}
                                    accessibilityLabel={tracking ? `Stop tracking ${g.chargerId}` : `Track ${g.chargerId} for 1 hour`}
                                    onPress={() => handleTrackPress(g.chargerId, tracking)}
                                    style={({ pressed }) => [
                                        styles.trackBtn,
                                        {
                                            backgroundColor: tracking ? '#273A92' : bento.lilac.bg,
                                            opacity: pressed ? 0.8 : 1,
                                        },
                                    ]}
                                >
                                    {tracking ? (
                                        <>
                                            <BellRing size={13} color="#FFFFFF" />
                                            <ThemedText style={[styles.trackText, { color: '#FFFFFF' }]}>
                                                {fmtCount(secs)} · Stop
                                            </ThemedText>
                                            <View style={styles.stopCross}>
                                                <X size={11} color="#FFFFFF" strokeWidth={3} />
                                            </View>
                                        </>
                                    ) : (
                                        <>
                                            <Bell size={14} color={bento.lilac.fg} />
                                            <ThemedText style={[styles.trackText, { color: bento.lilac.fg }]}>Track</ThemedText>
                                        </>
                                    )}
                                </Pressable>
                            </View>

                            {g.connectors.map((c) => {
                                const sel = c.id === activeId;
                                const isFree = c.status === 'Available';
                                const fits = isConnectorCompatible(c.type, vehicleType);
                                const kind = c.currentType ?? (c.type === 'Type 2' ? 'AC' : 'DC');
                                return (
                                    <View
                                        key={c.id}
                                        style={[
                                            styles.connWrap,
                                            {
                                                backgroundColor: sel ? selectedTint : colors.background,
                                                borderColor: sel ? colors.primary : 'transparent',
                                            },
                                        ]}
                                    >
                                        <Pressable
                                            accessibilityRole="radio"
                                            accessibilityState={{ checked: sel }}
                                            accessibilityLabel={`${c.type} ${c.power} kilowatt, charger ${c.chargerId ?? ''}, ${c.gunLabel ?? ''}, ${c.status}`}
                                            onPress={() => {
                                                tap();
                                                setSelectedId(c.id);
                                            }}
                                            style={[styles.connRow, { opacity: isFree || sel ? 1 : 0.72 }]}
                                        >
                                            <View
                                                style={[
                                                    styles.check,
                                                    sel
                                                        ? { backgroundColor: '#273A92', borderColor: '#273A92' }
                                                        : { borderColor: colors.textSoft },
                                                ]}
                                            >
                                                {sel ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
                                            </View>
                                            <View
                                                style={[
                                                    styles.connIcon,
                                                    { backgroundColor: sel ? '#273A92' : isDark ? 'rgba(130,152,255,0.16)' : '#EAEEFA' },
                                                ]}
                                            >
                                                <ConnectorIcon type={c.type} size={20} color={sel ? '#FFFFFF' : colors.primary} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <View style={styles.titleRow}>
                                                    <ThemedText style={[styles.connTitle, { color: colors.text }]} numberOfLines={1}>
                                                        {c.gunLabel ?? 'Gun'} · {c.type}
                                                    </ThemedText>
                                                    {c.id === bestId ? (
                                                        <View style={styles.bestPill}>
                                                            <ThemedText style={styles.bestText}>Recommended</ThemedText>
                                                        </View>
                                                    ) : null}
                                                </View>
                                                <ThemedText style={[styles.connSub, { color: colors.textMuted }]} numberOfLines={1}>
                                                    {c.power} kW {kind} · ₹{allInPrice(c.pricePerKWh).toFixed(0)}/kWh
                                                </ThemedText>
                                                {!fits ? (
                                                    <View style={styles.compatRow}>
                                                        <AlertCircle size={11} color={colors.warning} strokeWidth={2.2} />
                                                        <ThemedText style={[styles.compatText, { color: colors.warning }]} numberOfLines={1}>
                                                            Can&apos;t connect to your vehicle
                                                        </ThemedText>
                                                    </View>
                                                ) : null}
                                            </View>
                                            <View style={styles.statusRow}>
                                                <View
                                                    style={[
                                                        styles.statusDot,
                                                        { backgroundColor: isFree ? '#6FBE44' : colors.textSoft },
                                                    ]}
                                                />
                                                <ThemedText
                                                    style={[
                                                        styles.statusText,
                                                        { color: isFree ? colors.success : colors.textMuted },
                                                    ]}
                                                >
                                                    {isFree
                                                        ? 'Available'
                                                        : c.status === 'Busy' && c.waitMinutes
                                                          ? `${c.waitMinutes}m`
                                                          : c.status}
                                                </ThemedText>
                                            </View>
                                        </Pressable>

                                        {sel ? (
                                            <View style={styles.actions}>
                                                <Pressable
                                                    accessibilityRole="button"
                                                    accessibilityLabel="Smart charging"
                                                    onPress={() => {
                                                        tap();
                                                        setSettingsOpen(true);
                                                    }}
                                                    style={({ pressed }) => [
                                                        styles.actionBtn,
                                                        {
                                                            backgroundColor: colors.surface,
                                                            borderColor: colors.border,
                                                            borderWidth: 1,
                                                            opacity: pressed ? 0.75 : 1,
                                                        },
                                                    ]}
                                                >
                                                    <SlidersHorizontal size={15} color={colors.primary} />
                                                    <ThemedText
                                                        style={[styles.actionText, { color: colors.primary }]}
                                                        numberOfLines={1}
                                                        adjustsFontSizeToFit
                                                        minimumFontScale={0.85}
                                                    >
                                                        {limitNum > 0 ? settingsSummary : 'Smart charging'}
                                                    </ThemedText>
                                                </Pressable>
                                                <Pressable
                                                    accessibilityRole="button"
                                                    accessibilityLabel={`Start charging on ${c.type}`}
                                                    disabled={!isFree}
                                                    onPress={() => {
                                                        tap();
                                                        start(c);
                                                    }}
                                                    style={({ pressed }) => [
                                                        styles.actionBtn,
                                                        {
                                                            backgroundColor: isFree ? '#273A92' : colors.surfaceMuted,
                                                            opacity: pressed ? 0.85 : 1,
                                                        },
                                                    ]}
                                                >
                                                    <Zap
                                                        size={16}
                                                        color={isFree ? '#FFFFFF' : colors.textSoft}
                                                        fill={isFree ? '#FFFFFF' : 'none'}
                                                    />
                                                    <ThemedText
                                                        style={[
                                                            styles.actionText,
                                                            { color: isFree ? '#FFFFFF' : colors.textSoft },
                                                        ]}
                                                        numberOfLines={1}
                                                        adjustsFontSizeToFit
                                                        minimumFontScale={0.85}
                                                    >
                                                        {isFree ? 'Start Charging' : 'Connector busy'}
                                                    </ThemedText>
                                                </Pressable>
                                            </View>
                                        ) : null}
                                    </View>
                                );
                            })}
                        </View>
                    );
                })}

                <Pressable accessibilityRole="button" onPress={() => setTariffOpen(true)} style={styles.tariffLink}>
                    <ThemedText style={[styles.tariffLinkText, { color: colors.primary }]}>
                        View full tariff and penalty schedule
                    </ThemedText>
                </Pressable>
            </Animated.ScrollView>

            {/* Bottom actions: Help Support and Get Direction (matching Glassmorphism flow in Bento style) */}
            <View
                style={[
                    styles.bar,
                    {
                        paddingBottom: Math.max(insets.bottom, 14),
                        backgroundColor: colors.surface,
                        borderTopColor: colors.border,
                    },
                ]}
            >
                <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                        tap();
                        help();
                    }}
                    style={({ pressed }) => [
                        styles.bottomBtn,
                        {
                            backgroundColor: colors.background,
                            borderColor: colors.border,
                            borderWidth: 1,
                            opacity: pressed ? 0.8 : 1,
                        },
                    ]}
                >
                    <Headphones size={20} color={colors.text} />
                    <ThemedText style={[styles.bottomText, { color: colors.text }]}>Help Support</ThemedText>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                        tap();
                        directions();
                    }}
                    style={({ pressed }) => [
                        styles.bottomBtn,
                        { backgroundColor: '#273A92', opacity: pressed ? 0.85 : 1 },
                    ]}
                >
                    <Navigation size={20} color="#FFFFFF" />
                    <ThemedText style={[styles.bottomText, { color: '#FFFFFF' }]}>Get Direction</ThemedText>
                </Pressable>
            </View>

            {/* Track Charger 1-hour confirmation pop-up */}
            <Modal
                visible={confirmTrackId !== null}
                transparent
                animationType="fade"
                onRequestClose={() => setConfirmTrackId(null)}
            >
                <View style={styles.dialogOverlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setConfirmTrackId(null)} />
                    <View style={[styles.dialogCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={[styles.dialogIconWrap, { backgroundColor: isDark ? 'rgba(130,152,255,0.18)' : '#EAEEFA' }]}>
                            <BellRing size={24} color={colors.primary} />
                        </View>
                        <ThemedText style={[styles.dialogTitle, { color: colors.text }]}>
                            Track charger {confirmTrackId} for 1 hr?
                        </ThemedText>
                        <ThemedText style={[styles.dialogBody, { color: colors.textMuted }]}>
                            We will notify you when a connector becomes available. Tracking automatically stops after 60 minutes.
                        </ThemedText>
                        <View style={styles.dialogActions}>
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => {
                                    tap();
                                    setConfirmTrackId(null);
                                }}
                                style={({ pressed }) => [
                                    styles.dialogBtn,
                                    { backgroundColor: colors.surfaceMuted, opacity: pressed ? 0.75 : 1 },
                                ]}
                            >
                                <ThemedText style={[styles.dialogBtnText, { color: colors.text }]}>Cancel</ThemedText>
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                onPress={confirmStartTracking}
                                style={({ pressed }) => [
                                    styles.dialogBtn,
                                    { backgroundColor: '#273A92', opacity: pressed ? 0.85 : 1 },
                                ]}
                            >
                                <ThemedText style={[styles.dialogBtnText, { color: '#FFFFFF' }]}>Track for 1 hr</ThemedText>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Smart charging bottom sheet (Bento 2x2 Tile style) */}
            <Modal visible={settingsOpen} transparent animationType="slide" onRequestClose={() => setSettingsOpen(false)}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
                    <Pressable
                        style={StyleSheet.absoluteFill}
                        onPress={() => setSettingsOpen(false)}
                        accessibilityLabel="Close settings"
                    />
                    <View
                        style={[
                            styles.sheet,
                            {
                                backgroundColor: colors.background,
                                borderTopColor: colors.border,
                                paddingBottom: Math.max(16, insets.bottom + 8),
                            },
                        ]}
                    >
                        <View style={[styles.grab, { backgroundColor: colors.border }]} />
                        <View style={styles.sheetHead}>
                            <View style={{ flex: 1 }}>
                                <ThemedText style={[styles.sheetEyebrow, { color: colors.primary }]}>SMART CHARGING</ThemedText>
                                <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Set charging target</ThemedText>
                            </View>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Close"
                                onPress={() => {
                                    tap();
                                    setSettingsOpen(false);
                                }}
                                style={({ pressed }) => [
                                    styles.sheetCloseBtn,
                                    {
                                        backgroundColor: colors.surface,
                                        borderColor: colors.border,
                                        opacity: pressed ? 0.75 : 1,
                                    },
                                ]}
                            >
                                <X size={18} color={colors.text} />
                            </Pressable>
                        </View>

                        {activeConn ? (
                            <View style={[styles.basisBento, { backgroundColor: bentoLilac.bg }]}>
                                <View style={[styles.basisIconDot, { backgroundColor: bentoLilac.chip }]}>
                                    <Zap size={14} color={bentoLilac.fg} fill={bentoLilac.fg} />
                                </View>
                                <ThemedText style={[styles.basisText, { color: bentoLilac.fg }]} numberOfLines={2}>
                                    {vehicleName}
                                    {selectedVehicle ? ` (${selectedVehicle.currentBattery}%, ${selectedVehicle.batteryCapacity} kWh)` : ''} · up to{' '}
                                    {speedFor(activeConn).usable} kW on {activeConn.type}
                                </ThemedText>
                            </View>
                        ) : null}

                        {/* Primary-colored Bento segmented tabs */}
                        <View style={[styles.segment, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            {LIMITS.map((l) => {
                                const on = limitType === l.id;
                                return (
                                    <Pressable
                                        key={l.id}
                                        accessibilityRole="tab"
                                        accessibilityState={{ selected: on }}
                                        onPress={() => {
                                            tap();
                                            setLimitType(l.id);
                                            setLimitValue('');
                                        }}
                                        style={[styles.segItem, on && { backgroundColor: activePrimary }]}
                                    >
                                        <ThemedText style={[styles.segText, { color: on ? '#FFFFFF' : colors.textMuted }]}>
                                            {l.label}
                                        </ThemedText>
                                    </Pressable>
                                );
                            })}
                        </View>

                        {/* Input Bento Card */}
                        <View
                            style={[
                                styles.valueBox,
                                {
                                    backgroundColor: colors.surface,
                                    borderColor: limitNum > 0 ? activePrimary : colors.border,
                                    borderWidth: limitNum > 0 ? 2 : 1,
                                },
                            ]}
                        >
                            <View style={{ flex: 1 }}>
                                <ThemedText style={[styles.valueEyebrow, { color: colors.textMuted }]}>
                                    TARGET {limitMeta.label.toUpperCase()}
                                </ThemedText>
                                <TextInput
                                    value={limitValue}
                                    onChangeText={(t) => setLimitValue(t.replace(/[^0-9]/g, ''))}
                                    keyboardType="number-pad"
                                    maxLength={5}
                                    placeholder={`Enter ${limitMeta.word}`}
                                    placeholderTextColor={colors.textSoft}
                                    style={[styles.valueInput, { color: colors.text }]}
                                    accessibilityLabel="Limit value"
                                />
                            </View>
                            <View
                                style={[
                                    styles.valueUnitBadge,
                                    { backgroundColor: limitNum > 0 ? activePrimary : bentoLilac.bg },
                                ]}
                            >
                                <ThemedText
                                    style={[styles.valueUnit, { color: limitNum > 0 ? '#FFFFFF' : bentoLilac.fg }]}
                                >
                                    {limitMeta.unit}
                                </ThemedText>
                            </View>
                        </View>

                        {/* Quick-select Bento preset tiles */}
                        {activeConn ? (
                            <View style={styles.quickRow}>
                                {quickFor(activeConn, limitType).map((q) => {
                                    const on = limitNum === q;
                                    return (
                                        <Pressable
                                            key={q}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected: on }}
                                            onPress={() => {
                                                tap();
                                                setLimitValue(String(q));
                                            }}
                                            style={[
                                                styles.quick,
                                                {
                                                    backgroundColor: on ? activePrimary : bentoLilac.bg,
                                                },
                                            ]}
                                        >
                                            <ThemedText style={[styles.quickText, { color: on ? '#FFFFFF' : bentoLilac.fg }]}>
                                                {q}
                                                {limitMeta.unit}
                                            </ThemedText>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        ) : null}

                        {/* 2x2 Neo-Bento Estimate Tile Grid */}
                        <View style={styles.estimateGrid}>
                            <View style={styles.estimateRow}>
                                <View style={[styles.estimateTile, { backgroundColor: bentoBlue.bg }]}>
                                    <ThemedText style={[styles.estimateEyebrow, { color: bentoBlue.sub }]}>ENERGY</ThemedText>
                                    <ThemedText style={[styles.estimateVal, { color: bentoBlue.fg }]}>
                                        {activeEstimate.kwh > 0 ? `${activeEstimate.kwh.toFixed(1)} kWh` : '—'}
                                    </ThemedText>
                                </View>
                                <View style={[styles.estimateTile, { backgroundColor: bentoLilac.bg }]}>
                                    <ThemedText style={[styles.estimateEyebrow, { color: bentoLilac.sub }]}>TIME</ThemedText>
                                    <ThemedText style={[styles.estimateVal, { color: bentoLilac.fg }]}>
                                        {activeEstimate.mins > 0 ? fmtMins(activeEstimate.mins) : '—'}
                                    </ThemedText>
                                </View>
                            </View>
                            <View style={styles.estimateRow}>
                                <View style={[styles.estimateTile, { backgroundColor: bentoCoral.bg }]}>
                                    <ThemedText style={[styles.estimateEyebrow, { color: bentoCoral.sub }]}>EST. COST</ThemedText>
                                    <ThemedText style={[styles.estimateVal, { color: bentoCoral.fg }]}>
                                        {activeEstimate.cost > 0 ? formatRupees(activeEstimate.cost) : '—'}
                                    </ThemedText>
                                </View>
                                <View style={[styles.estimateTile, { backgroundColor: bentoMint.bg }]}>
                                    <ThemedText style={[styles.estimateEyebrow, { color: bentoMint.sub }]}>FINISH SOC</ThemedText>
                                    <ThemedText style={[styles.estimateVal, { color: bentoMint.fg }]}>
                                        {selectedVehicle ? `${activeEstimate.endSoc}%` : '—'}
                                    </ThemedText>
                                </View>
                            </View>
                        </View>

                        <View style={styles.sheetActions}>
                            {limitNum > 0 ? (
                                <Pressable
                                    accessibilityRole="button"
                                    onPress={() => {
                                        tap();
                                        setLimitValue('');
                                    }}
                                    style={({ pressed }) => [
                                        styles.sheetClearBtn,
                                        {
                                            backgroundColor: colors.surface,
                                            borderColor: colors.border,
                                            opacity: pressed ? 0.75 : 1,
                                        },
                                    ]}
                                >
                                    <ThemedText style={[styles.sheetClearText, { color: colors.error }]}>Clear</ThemedText>
                                </Pressable>
                            ) : null}
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => {
                                    tap();
                                    setSettingsOpen(false);
                                }}
                                style={({ pressed }) => [
                                    styles.sheetApplyBtn,
                                    { backgroundColor: activePrimary, opacity: pressed ? 0.85 : 1 },
                                ]}
                            >
                                <ThemedText style={styles.sheetApplyText}>
                                    {limitNum > 0 ? `Apply · ${settingsSummary}` : 'Done'}
                                </ThemedText>
                            </Pressable>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* Tariff and penalty schedule (Bento tile cards) */}
            <Modal visible={tariffOpen} transparent animationType="slide" onRequestClose={() => setTariffOpen(false)}>
                <View style={styles.overlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setTariffOpen(false)} />
                    <View
                        style={[
                            styles.sheet,
                            {
                                backgroundColor: colors.background,
                                borderTopColor: colors.border,
                                paddingBottom: Math.max(16, insets.bottom + 8),
                            },
                        ]}
                    >
                        <View style={[styles.grab, { backgroundColor: colors.border }]} />
                        <View style={styles.sheetHead}>
                            <View style={{ flex: 1 }}>
                                <ThemedText style={[styles.sheetEyebrow, { color: colors.primary }]} numberOfLines={1}>
                                    {station.name.toUpperCase()}
                                </ThemedText>
                                <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Tariff & penalty schedule</ThemedText>
                            </View>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Close"
                                onPress={() => {
                                    tap();
                                    setTariffOpen(false);
                                }}
                                style={({ pressed }) => [
                                    styles.sheetCloseBtn,
                                    {
                                        backgroundColor: colors.surface,
                                        borderColor: colors.border,
                                        opacity: pressed ? 0.75 : 1,
                                    },
                                ]}
                            >
                                <X size={18} color={colors.text} />
                            </Pressable>
                        </View>

                        <View style={styles.estimateRow}>
                            <View style={[styles.estimateTile, { backgroundColor: bentoBlue.bg }]}>
                                <ThemedText style={[styles.estimateEyebrow, { color: bentoBlue.sub }]}>ALL-IN RATE</ThemedText>
                                <ThemedText style={[styles.estimateVal, { color: bentoBlue.fg }]}>
                                    ₹{allInPrice(minPrice).toFixed(2)}/kWh
                                </ThemedText>
                            </View>
                            <View style={[styles.estimateTile, { backgroundColor: bentoSun.bg }]}>
                                <ThemedText style={[styles.estimateEyebrow, { color: bentoSun.sub }]}>IDLE PENALTY</ThemedText>
                                <ThemedText style={[styles.estimateVal, { color: bentoSun.fg }]}>₹5 / min</ThemedText>
                            </View>
                        </View>

                        <View style={[styles.table, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            {[
                                ['Energy base rate', `₹${minPrice.toFixed(2)} / kWh`],
                                ['GST (CGST 9% + SGST 9%)', '+18%'],
                                ['Idle fee grace window', '15 min free'],
                            ].map(([k, v], i) => (
                                <View
                                    key={k}
                                    style={[
                                        styles.tableRow,
                                        i > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
                                    ]}
                                >
                                    <ThemedText style={[styles.tableKey, { color: colors.textMuted, fontWeight: '500' }]}>{k}</ThemedText>
                                    <ThemedText style={[styles.tableVal, { color: colors.text }]}>{v}</ThemedText>
                                </View>
                            ))}
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    stickyTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingBottom: 8, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 10 },
    stickyTitleWrap: { flex: 1 },
    stickyTitleBtn: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
    stickyTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 18, fontWeight: '800', letterSpacing: -0.3, flexShrink: 1 },
    heroSection: { paddingBottom: 14 },
    topRightFloating: { position: 'absolute', right: 14, bottom: 8, flexDirection: 'row', gap: 8 },
    navBtn: { width: 44, height: 44, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.6, marginTop: 6 },
    addressRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
    address: { fontSize: 15, fontWeight: '500' },
    addressDirBtn: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
    fact: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1 },
    factText: { fontSize: 13, fontWeight: '600' },
    photo: { marginTop: 14, height: 184, borderRadius: 16, overflow: 'hidden' },
    dotsRow: { position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(11,11,15,0.34)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
    dotItem: { height: 7, borderRadius: 4 },
    sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 4, marginBottom: 8, paddingHorizontal: 2 },
    sectionTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, fontWeight: '800' },
    sectionCount: { fontSize: 13, fontWeight: '600' },
    panel: { borderRadius: 16, borderWidth: 1, padding: 12, marginBottom: 12, gap: 8 },
    groupHead: { flexDirection: 'row', alignItems: 'center' },
    numTag: { height: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: '#F5C14D', justifyContent: 'center' },
    numTagText: { fontSize: 13.5, fontWeight: '800', color: '#0B0B0F' },
    groupMeta: { fontSize: 12.5, fontWeight: '600' },
    trackBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 34, paddingHorizontal: 11, borderRadius: 16 },
    trackText: { fontSize: 12.5, lineHeight: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
    stopCross: { width: 18, height: 18, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', marginLeft: 1 },
    connWrap: { borderRadius: 16, borderWidth: 1.5, overflow: 'hidden' },
    connRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 12 },
    connIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    connTitle: { fontSize: 15.5, fontWeight: '700', flexShrink: 1 },
    bestPill: { height: 18, paddingHorizontal: 7, borderRadius: 9, backgroundColor: '#F5C14D', alignItems: 'center', justifyContent: 'center' },
    bestText: { fontSize: 9.5, fontWeight: '800', color: '#0B0B0F', includeFontPadding: false },
    connSub: { fontSize: 12.5, fontWeight: '500', marginTop: 2 },
    compatRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
    compatText: { fontSize: 11, fontWeight: '600', flexShrink: 1 },
    statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    statusDot: { width: 8, height: 8, borderRadius: 4 },
    statusText: { fontSize: 12.5, fontWeight: '700' },
    check: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingBottom: 12 },
    actionBtn: { flex: 1, height: 46, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10 },
    actionText: { fontSize: 14, fontWeight: '700' },
    more: { alignItems: 'center', paddingVertical: 10 },
    moreText: { fontSize: 15, fontWeight: '700' },
    tariffLink: { alignItems: 'center', paddingVertical: 14 },
    tariffLinkText: { fontSize: 15, fontWeight: '700' },
    bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingTop: 12, borderTopWidth: 1 },
    bottomBtn: { flex: 1, height: 54, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    bottomText: { fontSize: 16, fontWeight: '700' },
    dialogOverlay: { flex: 1, backgroundColor: 'rgba(11,14,26,0.48)', justifyContent: 'center', padding: 24 },
    dialogCard: { borderRadius: 16, borderWidth: 1, padding: 20, gap: 10 },
    dialogIconWrap: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    dialogTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, lineHeight: 26, fontWeight: '800', letterSpacing: -0.4 },
    dialogBody: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
    dialogActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
    dialogBtn: { flex: 1, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    dialogBtnText: { fontSize: 15, fontWeight: '700' },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    sheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, borderTopWidth: 1, padding: 16 },
    grab: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: 12 },
    sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    sheetEyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6, marginBottom: 2 },
    sheetCloseBtn: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    sheetTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
    basisBento: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, marginBottom: 12 },
    basisIconDot: { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    basisText: { flex: 1, fontSize: 12.5, lineHeight: 17, fontWeight: '600' },
    segment: { flexDirection: 'row', borderRadius: 16, borderWidth: 1, padding: 4 },
    segItem: { flex: 1, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    segText: { fontSize: 13, fontWeight: '700' },
    valueBox: { flexDirection: 'row', alignItems: 'center', minHeight: 68, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, marginTop: 12 },
    valueEyebrow: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.5, marginBottom: 2 },
    valueInput: { fontSize: 26, fontWeight: '800', paddingVertical: 0 },
    valueUnitBadge: { height: 36, minWidth: 42, paddingHorizontal: 12, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginLeft: 10 },
    valueUnit: { fontSize: 15, fontWeight: '800' },
    quickRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
    quick: { flex: 1, height: 40, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    quickText: { fontSize: 14, fontWeight: '800' },
    estimateGrid: { gap: 8, marginTop: 12 },
    estimateRow: { flexDirection: 'row', gap: 8 },
    estimateTile: { flex: 1, borderRadius: 16, padding: 12 },
    estimateEyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
    estimateVal: { fontSize: 20, lineHeight: 25, fontWeight: '800', marginTop: 4 },
    table: { borderRadius: 16, borderWidth: 1, marginTop: 10, paddingHorizontal: 14 },
    tableRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
    tableKey: { fontSize: 14.5 },
    tableVal: { fontSize: 14.5, fontWeight: '700' },
    sheetActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
    sheetClearBtn: { height: 50, borderRadius: 16, borderWidth: 1, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
    sheetClearText: { fontSize: 15, fontWeight: '700' },
    sheetApplyBtn: { flex: 1, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
    sheetApplyText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
});
