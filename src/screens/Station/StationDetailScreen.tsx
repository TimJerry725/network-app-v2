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
import { Connector, MOCK_STATIONS, Station, ensureChargers, getStationById, isConnectorCompatible } from '../../constants/Stations';
import { stationService } from '../../services/api/stationService';
import { ConnectorIcon } from '../../components/stack/StationCard';
import { Glass, GlassBackdrop, GlassButton } from '../../components/glass/Glass';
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
 * Station details (Liquid Glass style with sticky compact header, all chargers visible,
 * 1-hr track confirmation, left radio selection, equal-width Smart charging & Start Charging).
 */
export default function StationDetailScreen({ route, navigation }: any) {
    const { colors, isDark } = useAppTheme();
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
    const [heroH, setHeroH] = useState(340);
    const [scrollViewH, setScrollViewH] = useState(0);
    const [reduceMotion, setReduceMotion] = useState(false);

    const scrollY = useRef(new Animated.Value(0)).current;
    const listScrollRef = useRef<any>(null);
    const galleryRef = useRef<any>(null);
    const scrolledHeaderRef = useRef(false);
    const dragStartY = useRef(0);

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
            const goingUp = y < dragStartY.current - 12;
            const target = goingUp ? (y > heroH * 0.72 ? heroH : 0) : y >= heroH * 0.3 ? heroH : 0;
            listScrollRef.current?.scrollTo({
                y: target,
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
                const score = (c: Connector) => (c.status === 'Available' ? 2 : 0) + (isConnectorCompatible(c.type, vehicleType) ? 4 : 0);
                return score(y) - score(x) || y.power - x.power;
            }),
        [station.connectors, vehicleType]
    );
    const bestId = ranked[0]?.id;
    const activeId = selectedId ?? bestId ?? null;

    const sortedGroups = useMemo(() => {
        const freeOf = (g: { connectors: Connector[] }) => g.connectors.filter((c) => c.status === 'Available').length;
        const rank = (g: { connectors: Connector[] }) => (g.connectors.some((c) => c.id === bestId) ? 0 : freeOf(g) > 0 ? 1 : 2);
        return groups
            .map((g) => ({ ...g, connectors: [...g.connectors].sort((a, b) => Number(b.status === 'Available') - Number(a.status === 'Available')) }))
            .sort((x, y) => rank(x) - rank(y) || x.chargerId.localeCompare(y.chargerId, undefined, { numeric: true }));
    }, [groups, bestId]);
    const freeTotal = station.connectors.filter((c) => c.status === 'Available').length;

    const activeConn = station.connectors.find((c) => c.id === activeId) ?? null;

    const limitNum = parseFloat(limitValue) || 0;
    const limitMeta = LIMITS.find((l) => l.id === limitType)!;
    const vehicleName = selectedVehicle ? `${selectedVehicle.make} ${selectedVehicle.model}` : 'your car';
    const speedFor = (c: Connector) => {
        const carMax = (c.currentType ?? (c.type === 'Type 2' ? 'AC' : 'DC')) === 'AC' ? 11 : selectedVehicle?.maxDcRateKw ?? c.power;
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
        Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${station.latitude},${station.longitude}`).catch(() =>
            Alert.alert('Directions', `Navigating to ${station.name}`)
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
            Alert.alert('Top up first?', `This charge is about ${formatRupees(est)} and your wallet has ${formatRupees(user.walletBalance)}.`, [
                { text: 'Add money', onPress: () => navigation.navigate('Wallet', { focusTopUp: true }) },
                { text: 'Start anyway', onPress: () => go(c) },
                { text: 'Cancel', style: 'cancel' },
            ]);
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
    const rowTint = isDark ? 'rgba(46,69,176,0.22)' : 'rgba(39,58,146,0.10)';
    const primaryActive = isDark ? colors.primaryStrong : colors.primary;
    const glassInner = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(255, 255, 255, 0.58)';
    const glassInnerBorder = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.85)';
    const settingsSummary = limitNum > 0 ? `${limitMeta.label} ${limitNum}${limitMeta.unit}` : 'Not set';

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
            <GlassBackdrop />

            {/* Sticky Top Bar: collapses smoothly to Back + Station Name when scrolling */}
            <View style={[styles.stickyTop, { paddingTop: insets.top + 8 }]}>
                <GlassButton label="Back" size={44} onPress={() => navigation.goBack()}>
                    <ChevronLeft size={22} color={colors.text} strokeWidth={2.5} />
                </GlassButton>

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

                <Animated.View pointerEvents={scrolledHeader ? 'none' : 'auto'} style={[styles.topRightFloating, { opacity: actionsOpacity }]}>
                    <GlassButton label="Share station" size={44} disabled={scrolledHeader} onPress={share}>
                        <Share2 size={19} color={colors.text} />
                    </GlassButton>
                    <GlassButton
                        label={fav ? 'Remove from favorites' : 'Add to favorites'}
                        size={44}
                        disabled={scrolledHeader}
                        onPress={() => {
                            tap();
                            toggleFavorite(station.id);
                        }}
                    >
                        <Heart size={19} color={fav ? colors.error : colors.text} fill={fav ? colors.error : 'none'} />
                    </GlassButton>
                </Animated.View>
            </View>

            <Animated.ScrollView
                ref={listScrollRef}
                style={{ flex: 1 }}
                onLayout={(e) => {
                    const h = Math.ceil(e.nativeEvent.layout.height);
                    if (h > 0 && Math.abs(h - scrollViewH) > 2) setScrollViewH(h);
                }}
                contentContainerStyle={{
                    paddingHorizontal: 16,
                    paddingBottom: insets.bottom + 120,
                    minHeight: scrollViewH > 0 && heroH > 0 ? scrollViewH + heroH : undefined,
                }}
                showsVerticalScrollIndicator={false}
                alwaysBounceVertical
                scrollEventThrottle={16}
                onScrollBeginDrag={(e) => {
                    dragStartY.current = e.nativeEvent.contentOffset.y;
                }}
                onScrollEndDrag={(e) => settleScroll(e.nativeEvent.contentOffset.y, e.nativeEvent.velocity?.y ?? 0)}
                onMomentumScrollEnd={(e) => settleScroll(e.nativeEvent.contentOffset.y, 0, true)}
                onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
                    useNativeDriver: true,
                    listener: (e: any) => {
                        const y = e.nativeEvent.contentOffset.y;
                        const next = heroH > 0 && y > heroH * 0.45;
                        if (next !== scrolledHeaderRef.current) {
                            scrolledHeaderRef.current = next;
                            setScrolledHeader(next);
                        }
                    },
                })}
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
                        <GlassButton label="Get directions to station" size={40} onPress={directions}>
                            <Navigation size={18} color={colors.primary} />
                        </GlassButton>
                    </View>

                    <View style={styles.facts}>
                        <Glass radius={14} style={styles.fact}>
                            <Navigation size={12} color={colors.primary} />
                            <ThemedText style={[styles.factText, { color: colors.text }]}>
                                {station.distanceKm} km · {station.etaMinutes} min
                            </ThemedText>
                        </Glass>
                        <Glass radius={14} style={styles.fact}>
                            <Clock size={12} color={colors.primary} />
                            <ThemedText style={[styles.factText, { color: colors.text }]}>{hours}</ThemedText>
                        </Glass>
                        <Glass radius={14} style={styles.fact}>
                            {isPrivateAccess ? <Lock size={12} color={colors.primary} /> : <Unlock size={12} color={colors.primary} />}
                            <ThemedText style={[styles.factText, { color: colors.text }]}>{station.accessType ?? 'Public'}</ThemedText>
                        </Glass>
                    </View>

                    {/* Photos */}
                    <View style={[styles.photo, { width: width - 32 }]}>
                        <ScrollView
                            ref={galleryRef}
                            horizontal
                            pagingEnabled
                            showsHorizontalScrollIndicator={false}
                            onMomentumScrollEnd={(e) => setPhotoIdx(Math.round(e.nativeEvent.contentOffset.x / (width - 32)))}
                        >
                            {gallery.map((uri, i) => (
                                <View key={uri + i} style={{ width: width - 32, height: 190 }}>
                                    <LinearGradient
                                        colors={isDark ? ['#1C3A5E', '#3A2A5C'] : ['#A8CCFA', '#F2C8D0']}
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
                                                    x: i * (width - 32),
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

                {/* Chargers: all chargers grouped in Glass cards */}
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
                        <Glass key={g.chargerId} radius={24} style={styles.group}>
                            <View style={styles.groupHead}>
                                <View style={{ flex: 1 }}>
                                    <ThemedText style={[styles.groupTitle, { color: colors.text }]}>Charger {g.chargerId}</ThemedText>
                                    <ThemedText style={[styles.groupSub, { color: colors.textMuted }]}>
                                        {g.connectors.length} connector{g.connectors.length === 1 ? '' : 's'} · {free} available
                                    </ThemedText>
                                </View>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: tracking }}
                                    accessibilityLabel={tracking ? `Stop tracking ${g.chargerId}` : `Track ${g.chargerId} for 1 hour`}
                                    onPress={() => handleTrackPress(g.chargerId, tracking)}
                                    style={({ pressed }) => [
                                        styles.trackBtn,
                                        {
                                            backgroundColor: tracking ? 'rgba(255,149,0,0.16)' : rowTint,
                                            opacity: pressed ? 0.7 : 1,
                                        },
                                    ]}
                                >
                                    {tracking ? (
                                        <>
                                            <BellRing size={13} color={colors.warning} />
                                            <ThemedText style={[styles.trackText, { color: colors.warning }]}>
                                                {fmtCount(secs)} · Stop
                                            </ThemedText>
                                            <View style={styles.stopCross}>
                                                <X size={11} color={colors.warning} strokeWidth={3} />
                                            </View>
                                        </>
                                    ) : (
                                        <>
                                            <Bell size={14} color={colors.primary} />
                                            <ThemedText style={[styles.trackText, { color: colors.primary }]}>Track</ThemedText>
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
                                    <React.Fragment key={c.id}>
                                        <Pressable
                                            accessibilityRole="radio"
                                            accessibilityState={{ checked: sel }}
                                            accessibilityLabel={`${c.type} ${c.power} kilowatt, charger ${c.chargerId ?? ''}, ${c.gunLabel ?? ''}, ${c.status}`}
                                            onPress={() => {
                                                tap();
                                                setSelectedId(c.id);
                                            }}
                                            style={[
                                                styles.row,
                                                {
                                                    borderTopColor: colors.border,
                                                    backgroundColor: sel ? rowTint : 'transparent',
                                                    opacity: isFree || sel ? 1 : 0.65,
                                                },
                                            ]}
                                        >
                                            <View
                                                style={[
                                                    styles.check,
                                                    sel ? { backgroundColor: colors.primaryStrong, borderColor: colors.primaryStrong } : { borderColor: colors.textSoft },
                                                ]}
                                            >
                                                {sel ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
                                            </View>
                                            <View style={[styles.rowIcon, { backgroundColor: sel ? colors.primaryStrong : rowTint }]}>
                                                <ConnectorIcon type={c.type} size={20} color={sel ? '#FFFFFF' : colors.primary} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <ThemedText style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
                                                    {c.gunLabel ?? 'Gun'} · {c.type}
                                                </ThemedText>
                                                <ThemedText style={[styles.rowSub, { color: colors.textMuted }]} numberOfLines={1}>
                                                    {c.power} kW {kind} · ₹{allInPrice(c.pricePerKWh).toFixed(0)}/kWh
                                                </ThemedText>
                                                {c.id === bestId ? (
                                                    <ThemedText style={[styles.reco, { color: colors.primary }]}>Recommended for your car</ThemedText>
                                                ) : null}
                                                {!fits ? (
                                                    <View style={styles.compatRow}>
                                                        <AlertCircle size={11} color={colors.warning} strokeWidth={2.2} />
                                                        <ThemedText style={[styles.compatText, { color: colors.warning }]} numberOfLines={1}>
                                                            Can&apos;t connect to your vehicle
                                                        </ThemedText>
                                                    </View>
                                                ) : null}
                                            </View>
                                            <ThemedText style={[styles.rowStatus, { color: isFree ? colors.success : colors.textMuted }]}>
                                                {isFree ? 'Available' : c.status === 'Busy' && c.waitMinutes ? `${c.waitMinutes} min` : c.status}
                                            </ThemedText>
                                        </Pressable>
                                        {sel ? (
                                            <View style={[styles.actions, { backgroundColor: rowTint }]}>
                                                <Pressable
                                                    accessibilityRole="button"
                                                    accessibilityLabel="Smart charging"
                                                    onPress={() => {
                                                        tap();
                                                        setSettingsOpen(true);
                                                    }}
                                                    style={({ pressed }) => [styles.actionBtn, { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 }]}
                                                >
                                                    <SlidersHorizontal size={16} color={colors.primary} />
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
                                                            backgroundColor: isFree ? colors.primaryStrong : colors.surfaceMuted,
                                                            opacity: pressed ? 0.85 : 1,
                                                        },
                                                    ]}
                                                >
                                                    <Zap size={16} color={isFree ? '#FFFFFF' : colors.textSoft} fill={isFree ? '#FFFFFF' : 'none'} />
                                                    <ThemedText
                                                        style={[styles.actionText, { color: isFree ? '#FFFFFF' : colors.textSoft }]}
                                                        numberOfLines={1}
                                                        adjustsFontSizeToFit
                                                        minimumFontScale={0.85}
                                                    >
                                                        {isFree ? 'Start Charging' : 'Connector busy'}
                                                    </ThemedText>
                                                </Pressable>
                                            </View>
                                        ) : null}
                                    </React.Fragment>
                                );
                            })}
                        </Glass>
                    );
                })}

                <Pressable accessibilityRole="button" onPress={() => setTariffOpen(true)} style={styles.tariffLink}>
                    <ThemedText style={[styles.tariffLinkText, { color: colors.primary }]}>View full tariff and penalty schedule</ThemedText>
                </Pressable>
            </Animated.ScrollView>

            {/* Bottom actions: Help Support and Get Direction */}
            <Glass radius={0} style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
                <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                        tap();
                        help();
                    }}
                    style={({ pressed }) => [{ flex: 1, opacity: pressed ? 0.8 : 1 }]}
                >
                    <Glass radius={22} interactive style={styles.bottomBtn}>
                        <Headphones size={22} color={colors.text} />
                        <ThemedText style={[styles.bottomText, { color: colors.text }]}>Help Support</ThemedText>
                    </Glass>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                        tap();
                        directions();
                    }}
                    style={({ pressed }) => [{ flex: 1, opacity: pressed ? 0.8 : 1 }]}
                >
                    <Glass radius={22} interactive tint={isDark ? '#FFFFFF' : '#0B0B0F'} style={styles.bottomBtn}>
                        <Navigation size={22} color={isDark ? '#000000' : '#FFFFFF'} />
                        <ThemedText style={[styles.bottomText, { color: isDark ? '#000000' : '#FFFFFF' }]}>Get Direction</ThemedText>
                    </Glass>
                </Pressable>
            </Glass>

            {/* Track Charger 1-hour confirmation pop-up */}
            <Modal visible={confirmTrackId !== null} transparent animationType="fade" onRequestClose={() => setConfirmTrackId(null)}>
                <View style={styles.dialogOverlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setConfirmTrackId(null)} />
                    <Glass
                        radius={28}
                        tint={isDark ? 'rgba(21, 25, 43, 0.88)' : 'rgba(255, 255, 255, 0.90)'}
                        style={styles.dialogCard}
                    >
                        <View style={[styles.dialogIconWrap, { backgroundColor: colors.primarySoft }]}>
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
                                style={({ pressed }) => [styles.dialogBtn, { backgroundColor: colors.surfaceMuted, opacity: pressed ? 0.75 : 1 }]}
                            >
                                <ThemedText style={[styles.dialogBtnText, { color: colors.text }]}>Cancel</ThemedText>
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                onPress={confirmStartTracking}
                                style={({ pressed }) => [styles.dialogBtn, { backgroundColor: colors.primaryStrong, opacity: pressed ? 0.85 : 1 }]}
                            >
                                <ThemedText style={[styles.dialogBtnText, { color: '#FFFFFF' }]}>Track for 1 hr</ThemedText>
                            </Pressable>
                        </View>
                    </Glass>
                </View>
            </Modal>

            {/* Smart charging sheet */}
            <Modal visible={settingsOpen} transparent animationType="slide" onRequestClose={() => setSettingsOpen(false)}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setSettingsOpen(false)} accessibilityLabel="Close settings" />
                    <Glass radius={30} style={[styles.sheet, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
                        <View style={[styles.grab, { backgroundColor: colors.border }]} />
                        <View style={styles.sheetHead}>
                            <View style={styles.sheetTitleWrap}>
                                <View style={[styles.sheetIconBadge, { backgroundColor: colors.primarySoft }]}>
                                    <SlidersHorizontal size={17} color={colors.primary} />
                                </View>
                                <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Smart charging</ThemedText>
                            </View>
                            <GlassButton label="Close" size={36} onPress={() => setSettingsOpen(false)}>
                                <X size={18} color={colors.text} />
                            </GlassButton>
                        </View>

                        {activeConn ? (
                            <View style={[styles.basisPill, { backgroundColor: glassInner, borderColor: glassInnerBorder }]}>
                                <Zap size={14} color={colors.primary} fill={colors.primary} />
                                <ThemedText style={[styles.basisText, { color: colors.textMuted }]} numberOfLines={2}>
                                    {vehicleName}
                                    {selectedVehicle ? ` (${selectedVehicle.currentBattery}%, ${selectedVehicle.batteryCapacity} kWh)` : ''} ·{' '}
                                    {activeConn.type} {activeConn.power} kW (up to {speedFor(activeConn).usable} kW)
                                </ThemedText>
                            </View>
                        ) : null}

                        <Glass radius={16} style={styles.segment}>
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
                                        style={[
                                            styles.segItem,
                                            on && {
                                                backgroundColor: primaryActive,
                                                shadowColor: '#131B42',
                                                shadowOpacity: 0.22,
                                                shadowRadius: 6,
                                                shadowOffset: { width: 0, height: 2 },
                                                elevation: 2,
                                            },
                                        ]}
                                    >
                                        <ThemedText style={[styles.segText, { color: on ? '#FFFFFF' : colors.textMuted }]}>{l.label}</ThemedText>
                                    </Pressable>
                                );
                            })}
                        </Glass>

                        <View
                            style={[
                                styles.valueBox,
                                {
                                    backgroundColor: glassInner,
                                    borderColor: limitNum > 0 ? primaryActive : glassInnerBorder,
                                },
                            ]}
                        >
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
                            <View style={[styles.valueUnitBadge, { backgroundColor: limitNum > 0 ? colors.primarySoft : 'transparent' }]}>
                                <ThemedText style={[styles.valueUnit, { color: limitNum > 0 ? colors.primary : colors.textMuted }]}>
                                    {limitMeta.unit}
                                </ThemedText>
                            </View>
                        </View>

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
                                            style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
                                        >
                                            <Glass
                                                radius={18}
                                                interactive
                                                tint={on ? primaryActive : undefined}
                                                style={styles.quick}
                                            >
                                                <ThemedText style={[styles.quickText, { color: on ? '#FFFFFF' : colors.text }]}>
                                                    {q}
                                                    {limitMeta.unit}
                                                </ThemedText>
                                            </Glass>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        ) : null}

                        <Glass radius={20} style={styles.tableGlass}>
                            {[
                                ['Energy', activeEstimate.kwh > 0 ? `${activeEstimate.kwh.toFixed(1)} kWh` : '—'],
                                ['Time', activeEstimate.mins > 0 ? fmtMins(activeEstimate.mins) : '—'],
                                ['Cost', activeEstimate.cost > 0 ? formatRupees(activeEstimate.cost) : '—'],
                                ['Battery at finish', selectedVehicle ? `${activeEstimate.endSoc}%` : '—'],
                            ].map(([k, v], i) => (
                                <View key={k} style={[styles.tableRow, i > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
                                    <ThemedText style={[styles.tableKey, { color: colors.textMuted }]}>{k}</ThemedText>
                                    <ThemedText
                                        style={[
                                            styles.tableVal,
                                            { color: i === 3 && activeEstimate.endSoc > 0 ? colors.success : colors.text },
                                        ]}
                                    >
                                        {v}
                                    </ThemedText>
                                </View>
                            ))}
                        </Glass>

                        <View style={styles.sheetActions}>
                            {limitNum > 0 ? (
                                <Pressable
                                    accessibilityRole="button"
                                    onPress={() => {
                                        tap();
                                        setLimitValue('');
                                    }}
                                    style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
                                >
                                    <Glass radius={18} interactive style={styles.sheetClearBtn}>
                                        <ThemedText style={[styles.sheetClearText, { color: colors.error }]}>Clear</ThemedText>
                                    </Glass>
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
                                    { backgroundColor: primaryActive, opacity: pressed ? 0.85 : 1 },
                                ]}
                            >
                                <ThemedText style={styles.sheetApplyText}>
                                    {limitNum > 0 ? `Apply · ${settingsSummary}` : 'Done'}
                                </ThemedText>
                            </Pressable>
                        </View>
                    </Glass>
                </KeyboardAvoidingView>
            </Modal>

            {/* Tariff and penalty schedule */}
            <Modal visible={tariffOpen} transparent animationType="slide" onRequestClose={() => setTariffOpen(false)}>
                <View style={styles.overlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setTariffOpen(false)} />
                    <Glass radius={30} style={[styles.sheet, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
                        <View style={[styles.grab, { backgroundColor: colors.border }]} />
                        <View style={styles.sheetHead}>
                            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Tariff & penalty schedule</ThemedText>
                            <GlassButton label="Close" size={36} onPress={() => setTariffOpen(false)}>
                                <X size={18} color={colors.text} />
                            </GlassButton>
                        </View>
                        <ThemedText style={[styles.basis, { color: colors.textMuted }]}>{station.name}</ThemedText>
                        <Glass radius={20} style={styles.tableGlass}>
                            {[
                                ['Energy', `₹${minPrice.toFixed(2)} / kWh`],
                                ['GST (CGST 9% + SGST 9%)', '+18%'],
                                ['You pay', `₹${allInPrice(minPrice).toFixed(2)} / kWh`],
                                ['Idle fee grace', '15 min free'],
                                ['Idle fee after that', '₹5 / min'],
                            ].map(([k, v], i) => (
                                <View key={k} style={[styles.tableRow, { borderTopColor: colors.border }, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth }]}>
                                    <ThemedText
                                        style={[
                                            styles.tableKey,
                                            {
                                                fontFamily: i === 2 ? FONT_FAMILIES.bold : FONT_FAMILIES.medium,
                                                color: i === 2 ? colors.text : colors.textMuted,
                                                fontWeight: i === 2 ? '700' : '500',
                                            },
                                        ]}
                                    >
                                        {k}
                                    </ThemedText>
                                    <ThemedText style={[styles.tableVal, { color: i === 4 ? colors.error : colors.text }]}>{v}</ThemedText>
                                </View>
                            ))}
                        </Glass>
                    </Glass>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    stickyTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 8, gap: 10, zIndex: 10 },
    stickyTitleWrap: { flex: 1 },
    stickyTitleBtn: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
    stickyTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 18, fontWeight: '800', letterSpacing: -0.3, flexShrink: 1 },
    topRightFloating: { position: 'absolute', right: 16, bottom: 8, flexDirection: 'row', gap: 8 },
    heroSection: { paddingBottom: 14 },
    title: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 34, lineHeight: 41, fontWeight: '800', letterSpacing: -0.6, marginTop: 8 },
    addressRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
    address: { fontFamily: FONT_FAMILIES.medium, fontSize: 15, fontWeight: '500' },
    facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 },
    fact: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 10, borderRadius: 14 },
    factText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 11.5, fontWeight: '600' },
    photo: { marginTop: 16, height: 190, borderRadius: 26, overflow: 'hidden' },
    dotsRow: { position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(11,11,15,0.34)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
    dotItem: { height: 7, borderRadius: 4 },
    sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 6, marginBottom: 8, paddingHorizontal: 4 },
    sectionTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, fontWeight: '800' },
    sectionCount: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 13, fontWeight: '600' },
    group: { borderRadius: 22, overflow: 'hidden', marginBottom: 12 },
    groupHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
    groupTitle: { fontFamily: FONT_FAMILIES.bold, fontSize: 17, fontWeight: '700' },
    groupSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, fontWeight: '500', marginTop: 1 },
    trackBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 34, minWidth: 80, paddingHorizontal: 12, borderRadius: 17 },
    trackText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13, lineHeight: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
    stopCross: { width: 18, height: 18, borderRadius: 9, backgroundColor: 'rgba(255,149,0,0.20)', alignItems: 'center', justifyContent: 'center', marginLeft: 1 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
    rowIcon: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    rowTitle: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 16, fontWeight: '600' },
    rowSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, fontWeight: '500', marginTop: 1 },
    reco: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 11.5, fontWeight: '600', marginTop: 2 },
    compatRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
    compatText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 11, fontWeight: '600', flexShrink: 1 },
    rowStatus: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 12.5, fontWeight: '600' },
    check: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 16, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
    bottomBtn: { flex: 1, height: 58, borderRadius: 29, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    bottomText: { fontFamily: FONT_FAMILIES.bold, fontSize: 17, fontWeight: '700' },
    actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingBottom: 12 },
    actionBtn: { flex: 1, height: 46, borderRadius: 23, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10 },
    actionText: { fontFamily: FONT_FAMILIES.bold, fontSize: 14, fontWeight: '700' },
    tariffLink: { alignItems: 'center', paddingVertical: 14 },
    tariffLinkText: { fontFamily: FONT_FAMILIES.bold, fontSize: 16, fontWeight: '700' },
    dialogOverlay: { flex: 1, backgroundColor: 'rgba(11,14,26,0.48)', justifyContent: 'center', padding: 24 },
    dialogCard: { borderRadius: 28, padding: 20, gap: 10 },
    dialogIconWrap: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    dialogTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, lineHeight: 26, fontWeight: '800', letterSpacing: -0.4 },
    dialogBody: { fontFamily: FONT_FAMILIES.medium, fontSize: 14, lineHeight: 20, fontWeight: '500' },
    dialogActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
    dialogBtn: { flex: 1, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    dialogBtnText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontWeight: '700' },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
    sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, padding: 18 },
    grab: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: 12 },
    sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    sheetTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
    sheetIconBadge: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    sheetTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
    basis: { fontFamily: FONT_FAMILIES.medium, fontSize: 13, fontWeight: '500', lineHeight: 18, marginBottom: 12 },
    basisPill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16, borderWidth: 1, marginBottom: 12 },
    basisText: { flex: 1, fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, lineHeight: 17, fontWeight: '500' },
    segment: { flexDirection: 'row', borderRadius: 16, padding: 4 },
    segItem: { flex: 1, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    segText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13, fontWeight: '700' },
    valueBox: { flexDirection: 'row', alignItems: 'center', height: 62, borderRadius: 18, borderWidth: 1.5, paddingHorizontal: 16, marginTop: 12 },
    valueInput: { flex: 1, fontFamily: FONT_FAMILIES.extraBold, fontSize: 28, fontWeight: '800' },
    valueUnitBadge: { height: 32, paddingHorizontal: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
    valueUnit: { fontFamily: FONT_FAMILIES.bold, fontSize: 16, fontWeight: '700' },
    quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
    quick: { height: 36, paddingHorizontal: 16, justifyContent: 'center' },
    quickText: { fontFamily: FONT_FAMILIES.bold, fontSize: 14, fontWeight: '700' },
    tableGlass: { marginTop: 14, paddingHorizontal: 16 },
    tableRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 13 },
    tableKey: { fontFamily: FONT_FAMILIES.medium, fontSize: 15 },
    tableVal: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontWeight: '700' },
    sheetActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
    sheetClearBtn: { height: 50, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
    sheetClearText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontWeight: '700' },
    sheetApplyBtn: { flex: 1, height: 50, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
    sheetApplyText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
});
