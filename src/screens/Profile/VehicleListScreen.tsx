import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    AccessibilityInfo,
    Animated,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Calendar, ChevronLeft, ChevronRight, Clock, X, Zap } from '../../components/sf/icons';
import { Tile, Eyebrow, BigNumber, IconDot, useBento } from '../../components/bento/Bento';
import { ThemedText } from '../../components/ThemedText';
import { useCharging, CompletedSessionReceipt } from '../../context/ChargingContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import { SessionReceiptModal } from '../../components/SessionReceiptModal';
import { FONT_FAMILIES } from '../../constants/Tokens';

type DatePreset = 'recent' | 'today' | '7d' | '30d' | 'custom';

type DateRange = {
    startMs: number;
    endMs: number;
};

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

function startOfDayMs(ms: number): number {
    const d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
}

function endOfDayMs(ms: number): number {
    const d = new Date(ms);
    d.setHours(23, 59, 59, 999);
    return d.getTime();
}

function daysAgoStartMs(days: number): number {
    const d = new Date();
    d.setDate(d.getDate() - days);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
}

function dayKey(ms: number): string {
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatShortDate(ms: number): string {
    return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatRangeLabel(range: DateRange): string {
    const s = formatShortDate(range.startMs);
    const e = formatShortDate(range.endMs);
    return startOfDayMs(range.startMs) === startOfDayMs(range.endMs) ? s : `${s} – ${e}`;
}

function resolveSessionMs(item: CompletedSessionReceipt): number {
    if (typeof item.timestampMs === 'number' && !Number.isNaN(item.timestampMs)) {
        return item.timestampMs;
    }
    const label = item.startTime || '';
    if (label.startsWith('Today')) return daysAgoStartMs(0);
    if (label.startsWith('Yesterday')) return daysAgoStartMs(1);
    const parsed = Date.parse(`${label.split(',')[0]} ${new Date().getFullYear()}`);
    if (!Number.isNaN(parsed)) {
        const candidate = parsed > Date.now() ? Date.parse(`${label.split(',')[0]} ${new Date().getFullYear() - 1}`) : parsed;
        if (!Number.isNaN(candidate)) return candidate;
    }
    return Date.now();
}

/**
 * Sessions (Neo-Bento style):
 *  - Collapsing scroll matching StationDetailScreen: upper 3-tile Bento summary disappears smoothly,
 *    while compact Sessions heading and Bento date-range filter tiles stay pinned at the top.
 *  - Default view shows only the last 5 sessions (no "View all"); active date ranges show all in range.
 *  - Bento cards with nested sub-tiles & pastel color blocks throughout.
 */
export default function VehicleListScreen({ navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const blue = useBento('blue');
    const mint = useBento('mint');
    const lilac = useBento('lilac');
    const insets = useSafeAreaInsets();
    const { sessionHistory } = useCharging();

    const activePrimary = isDark ? colors.primaryStrong : colors.primary;

    const [preset, setPreset] = useState<DatePreset>('recent');
    const [customRange, setCustomRange] = useState<DateRange | null>(null);
    const [rangeModalOpen, setRangeModalOpen] = useState(false);
    const [draftStartMs, setDraftStartMs] = useState<number | null>(null);
    const [draftEndMs, setDraftEndMs] = useState<number | null>(null);
    const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });
    const [selectedReceipt, setSelectedReceipt] = useState<CompletedSessionReceipt | null>(null);

    const [scrolledHeader, setScrolledHeader] = useState(false);
    const [heroH, setHeroH] = useState(280);
    const [stickyFilterH, setStickyFilterH] = useState(52);
    const [scrollViewH, setScrollViewH] = useState(0);
    const [reduceMotion, setReduceMotion] = useState(false);

    const scrollY = useRef(new Animated.Value(0)).current;
    const listScrollRef = useRef<any>(null);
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

    // Default ("recent") caps to the last 5 sessions; active date ranges show all matching sessions in range.
    const displayed = useMemo(() => {
        if (preset === 'recent') {
            return sessionHistory.slice(0, 5);
        }
        const now = Date.now();
        let start = 0;
        let end = endOfDayMs(now);

        if (preset === 'today') {
            start = startOfDayMs(now);
        } else if (preset === '7d') {
            start = daysAgoStartMs(6);
        } else if (preset === '30d') {
            start = daysAgoStartMs(29);
        } else if (preset === 'custom' && customRange) {
            start = startOfDayMs(customRange.startMs);
            end = endOfDayMs(customRange.endMs);
        }

        return sessionHistory.filter((item) => {
            const ts = resolveSessionMs(item);
            return ts >= start && ts <= end;
        });
    }, [sessionHistory, preset, customRange]);

    const statsSource = preset === 'recent' ? sessionHistory : displayed;

    const totalEnergy = useMemo(() => {
        const sum = statsSource.reduce((a, s) => a + (s.energyDeliveredKwh || 0), 0);
        return sum.toFixed(1);
    }, [statsSource]);

    const totalSavings = useMemo(() => {
        const sum = statsSource.reduce((a, s) => a + (s.totalAmountPaid || 0), 0);
        return Math.round(sum * 0.42).toLocaleString('en-IN');
    }, [statsSource]);

    const co2 = useMemo(() => {
        const sum = statsSource.reduce((a, s) => a + (s.energyDeliveredKwh || 0), 0);
        return Math.round(sum * 0.48);
    }, [statsSource]);

    const sessionDaysSet = useMemo(() => {
        const set = new Set<string>();
        sessionHistory.forEach((s) => set.add(dayKey(resolveSessionMs(s))));
        return set;
    }, [sessionHistory]);

    const collapseDist = Math.max(90, heroH - stickyFilterH);

    const settleScroll = (y: number, velocityY = 0, checkMomentum = false) => {
        if (collapseDist <= 0) return;
        if (!checkMomentum && Math.abs(velocityY) >= 0.25) return;
        if (y > 16 && y < collapseDist - 12) {
            const goingUp = y < dragStartY.current - 12;
            const target = goingUp
                ? y > collapseDist * 0.72
                    ? collapseDist
                    : 0
                : y >= collapseDist * 0.3
                  ? collapseDist
                  : 0;
            listScrollRef.current?.scrollTo({
                y: target,
                animated: !reduceMotion,
            });
        }
    };

    const heroOpacity = scrollY.interpolate({
        inputRange: [0, collapseDist * 0.68],
        outputRange: [1, 0],
        extrapolate: 'clamp',
    });
    const heroScale = scrollY.interpolate({
        inputRange: [0, collapseDist],
        outputRange: [1, 0.96],
        extrapolate: 'clamp',
    });
    const stickyTitleOpacity = scrollY.interpolate({
        inputRange: [Math.max(20, collapseDist * 0.32), Math.max(60, collapseDist * 0.72)],
        outputRange: [0, 1],
        extrapolate: 'clamp',
    });
    const stickyTitleTranslateY = scrollY.interpolate({
        inputRange: [Math.max(20, collapseDist * 0.32), Math.max(60, collapseDist * 0.72)],
        outputRange: [10, 0],
        extrapolate: 'clamp',
    });
    const stickyFiltersOpacity = scrollY.interpolate({
        inputRange: [Math.max(20, collapseDist * 0.36), Math.max(64, collapseDist * 0.76)],
        outputRange: [0, 1],
        extrapolate: 'clamp',
    });

    const openCustomPicker = () => {
        tap();
        const anchor = customRange?.endMs ?? Date.now();
        const anchorDate = new Date(anchor);
        setCalendarMonth(new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1));
        setDraftStartMs(customRange?.startMs ?? null);
        setDraftEndMs(customRange?.endMs ?? null);
        setRangeModalOpen(true);
    };

    const selectPreset = (next: DatePreset) => {
        tap();
        if (next === 'custom') {
            openCustomPicker();
            return;
        }
        setPreset(next);
    };

    const onCalendarDayPress = (dayMs: number) => {
        tap();
        if (draftStartMs == null || (draftStartMs != null && draftEndMs != null)) {
            setDraftStartMs(dayMs);
            setDraftEndMs(null);
            return;
        }
        if (dayMs < draftStartMs) {
            setDraftEndMs(draftStartMs);
            setDraftStartMs(dayMs);
        } else {
            setDraftEndMs(dayMs);
        }
    };

    const applyCustomRange = () => {
        if (draftStartMs == null) return;
        tap();
        const end = draftEndMs ?? draftStartMs;
        setCustomRange({ startMs: draftStartMs, endMs: end });
        setPreset('custom');
        setRangeModalOpen(false);
    };

    const resetFilter = () => {
        tap();
        setPreset('recent');
        setCustomRange(null);
        setDraftStartMs(null);
        setDraftEndMs(null);
        setRangeModalOpen(false);
    };

    const presetChips: { id: DatePreset; label: string; icon?: boolean }[] = [
        { id: 'recent', label: 'Last 5' },
        { id: 'today', label: 'Today' },
        { id: '7d', label: '7 days' },
        { id: '30d', label: '30 days' },
        {
            id: 'custom',
            label: preset === 'custom' && customRange ? formatRangeLabel(customRange) : 'Date range',
            icon: true,
        },
    ];

    const renderBentoFilterTiles = () => (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow} keyboardShouldPersistTaps="handled">
            {presetChips.map((chip) => {
                const active = preset === chip.id;
                const bg = active ? activePrimary : chip.icon ? lilac.bg : colors.surface;
                const border = active ? activePrimary : chip.icon ? lilac.bg : colors.border;
                const fg = active ? '#FFFFFF' : chip.icon ? lilac.fg : colors.text;
                return (
                    <Pressable
                        key={chip.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => selectPreset(chip.id)}
                        style={({ pressed }) => [
                            styles.filterChip,
                            {
                                backgroundColor: bg,
                                borderColor: border,
                                opacity: pressed ? 0.85 : 1,
                            },
                        ]}
                    >
                        {chip.icon ? <Calendar size={13} color={fg} strokeWidth={2.2} /> : null}
                        <ThemedText style={[styles.filterChipText, { color: fg }]}>{chip.label}</ThemedText>
                    </Pressable>
                );
            })}
        </ScrollView>
    );

    const todayEnd = endOfDayMs(Date.now());
    const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
    const firstWeekday = monthStart.getDay();
    const daysInMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
    const calendarCells: (number | null)[] = [
        ...Array.from({ length: firstWeekday }, () => null),
        ...Array.from({ length: daysInMonth }, (_, i) => {
            const d = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), i + 1);
            d.setHours(0, 0, 0, 0);
            return d.getTime();
        }),
    ];
    while (calendarCells.length % 7 !== 0) calendarCells.push(null);

    const nowDate = new Date();
    const isCurrentMonth =
        calendarMonth.getFullYear() === nowDate.getFullYear() && calendarMonth.getMonth() === nowDate.getMonth();

    const rangeMin = draftStartMs != null ? startOfDayMs(draftStartMs) : null;
    const rangeMax = draftEndMs != null ? startOfDayMs(draftEndMs) : rangeMin;

    return (
        <View style={[styles.safe, { backgroundColor: colors.background }]}>
            {/* Fixed Top Bar matching StationDetailScreen */}
            <View
                style={[
                    styles.stickyTop,
                    {
                        paddingTop: insets.top + 8,
                        backgroundColor: colors.background,
                    },
                ]}
            >
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Back"
                    onPress={() => {
                        tap();
                        if (navigation?.canGoBack?.()) navigation.goBack();
                        else navigation?.navigate?.('Map');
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
                            opacity: stickyTitleOpacity,
                            transform: [{ translateY: stickyTitleTranslateY }],
                        },
                    ]}
                >
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Scroll to top of sessions"
                        disabled={!scrolledHeader}
                        onPress={() => {
                            tap();
                            listScrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion });
                        }}
                        style={styles.stickyTitleBtn}
                    >
                        <ThemedText style={[styles.stickyTitle, { color: colors.text }]} numberOfLines={1}>
                            Sessions
                        </ThemedText>
                    </Pressable>
                </Animated.View>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Pick custom date range"
                    onPress={openCustomPicker}
                    style={({ pressed }) => [
                        styles.navBtn,
                        {
                            backgroundColor: preset === 'custom' ? activePrimary : lilac.bg,
                            borderColor: preset === 'custom' ? activePrimary : lilac.bg,
                            opacity: pressed ? 0.85 : 1,
                        },
                    ]}
                >
                    <Calendar size={19} color={preset === 'custom' ? '#FFFFFF' : lilac.fg} strokeWidth={2.2} />
                </Pressable>
            </View>

            {/* Scroll Area Wrapper with pinned Bento filter bar */}
            <View style={{ flex: 1, position: 'relative' }}>
                <Animated.View
                    pointerEvents={scrolledHeader ? 'auto' : 'none'}
                    onLayout={(e) => {
                        const h = Math.ceil(e.nativeEvent.layout.height);
                        if (h > 0 && Math.abs(h - stickyFilterH) > 2) setStickyFilterH(h);
                    }}
                    style={[
                        styles.stickyFiltersBar,
                        {
                            opacity: stickyFiltersOpacity,
                            backgroundColor: colors.background,
                            borderBottomColor: colors.border,
                        },
                    ]}
                >
                    {renderBentoFilterTiles()}
                </Animated.View>

                <Animated.ScrollView
                    ref={listScrollRef}
                    style={{ flex: 1 }}
                    onLayout={(e) => {
                        const h = Math.ceil(e.nativeEvent.layout.height);
                        if (h > 0 && Math.abs(h - scrollViewH) > 2) setScrollViewH(h);
                    }}
                    contentContainerStyle={{
                        paddingHorizontal: 14,
                        paddingBottom: insets.bottom + 120,
                        minHeight: scrollViewH > 0 && collapseDist > 0 ? scrollViewH + collapseDist : undefined,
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
                            const next = collapseDist > 0 && y > collapseDist * 0.45;
                            if (next !== scrolledHeaderRef.current) {
                                scrolledHeaderRef.current = next;
                                setScrolledHeader(next);
                            }
                        },
                    })}
                >
                    {/* Collapsing Upper Bento Summary Grid */}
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
                        <ThemedText style={[styles.title, { color: colors.text }]}>Sessions</ThemedText>

                        <View style={styles.filterWrap}>{renderBentoFilterTiles()}</View>

                        <View style={styles.bentoRow}>
                            <Tile tone="blue" style={{ flex: 1.25 }}>
                                <IconDot tone="blue" size={40}>
                                    <Zap size={18} color={blue.fg} fill={blue.fg} />
                                </IconDot>
                                <View style={{ marginTop: 10 }}>
                                    <Eyebrow tone="blue">TOTAL ENERGY</Eyebrow>
                                    <BigNumber tone="blue" unit="kWh" size={38}>{totalEnergy}</BigNumber>
                                </View>
                            </Tile>
                            <View style={{ flex: 1, gap: 10 }}>
                                <Tile tone="coral" style={{ flex: 1 }}>
                                    <Eyebrow tone="coral">SAVED</Eyebrow>
                                    <ThemedText style={styles.sideNum}>₹{totalSavings}</ThemedText>
                                </Tile>
                                <Tile tone="mint" style={{ flex: 1 }}>
                                    <Eyebrow tone="mint">CO₂ AVOIDED</Eyebrow>
                                    <ThemedText style={[styles.sideNum, { color: mint.fg }]}>{co2} kg</ThemedText>
                                </Tile>
                            </View>
                        </View>
                    </Animated.View>

                    {/* Receipts Section */}
                    <View style={styles.sectionRow}>
                        <ThemedText style={[styles.section, { color: colors.text }]}>Charging receipts</ThemedText>
                        <View style={styles.sectionMeta}>
                            <ThemedText style={[styles.count, { color: colors.textMuted }]}>
                                {preset === 'recent' ? `Last ${displayed.length}` : `${displayed.length} in range`}
                            </ThemedText>
                            {preset !== 'recent' ? (
                                <Pressable accessibilityRole="button" onPress={resetFilter} hitSlop={8}>
                                    <ThemedText style={[styles.clearText, { color: colors.primary }]}>Clear</ThemedText>
                                </Pressable>
                            ) : null}
                        </View>
                    </View>

                    {displayed.length === 0 ? (
                        <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <Clock size={36} color={colors.textMuted} />
                            <ThemedText style={[styles.emptyTitle, { color: colors.text }]}>No sessions in range</ThemedText>
                            <ThemedText style={[styles.emptyBody, { color: colors.textMuted }]}>
                                Try a wider date range or go back to your last 5 sessions.
                            </ThemedText>
                            <Pressable accessibilityRole="button" onPress={resetFilter} style={[styles.resetPill, { backgroundColor: activePrimary }]}>
                                <ThemedText style={styles.resetPillText}>Show last 5 sessions</ThemedText>
                            </Pressable>
                        </View>
                    ) : (
                        displayed.map((item) => (
                            <TouchableOpacity
                                key={item.transactionId}
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                onPress={() => setSelectedReceipt(item)}
                                style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
                            >
                                <View style={styles.cardTop}>
                                    <View style={[styles.cardIconTile, { backgroundColor: lilac.bg }]}>
                                        <Zap size={17} color={lilac.fg} fill={lilac.fg} />
                                    </View>
                                    <View style={styles.flex}>
                                        <ThemedText style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                                            {item.stationName}
                                        </ThemedText>
                                        <ThemedText style={[styles.cardDate, { color: colors.textMuted }]} numberOfLines={1}>
                                            {item.startTime} · {item.chargerId}
                                        </ThemedText>
                                    </View>
                                    <ThemedText style={[styles.amount, { color: colors.text }]}>₹{item.totalAmountPaid.toFixed(2)}</ThemedText>
                                </View>

                                <View style={styles.subTileRow}>
                                    <View style={[styles.subTile, { backgroundColor: colors.background }]}>
                                        <ThemedText style={[styles.subTileLabel, { color: colors.textMuted }]}>DELIVERED</ThemedText>
                                        <ThemedText style={[styles.subTileVal, { color: colors.text }]}>{item.energyDeliveredKwh} kWh</ThemedText>
                                    </View>
                                    <View style={[styles.subTile, { backgroundColor: colors.background }]}>
                                        <ThemedText style={[styles.subTileLabel, { color: colors.textMuted }]}>DURATION</ThemedText>
                                        <ThemedText style={[styles.subTileVal, { color: colors.text }]}>{item.durationFormatted}</ThemedText>
                                    </View>
                                    <View style={[styles.subTile, { backgroundColor: colors.secondarySoft }]}>
                                        <ThemedText style={[styles.subTileLabel, { color: colors.success }]}>SOC</ThemedText>
                                        <ThemedText style={[styles.subTileVal, { color: colors.success }]}>{item.startSoc}→{item.endSoc}%</ThemedText>
                                    </View>
                                </View>
                            </TouchableOpacity>
                        ))
                    )}
                </Animated.ScrollView>
            </View>

            {/* Custom Date Range Calendar Sheet (Neo-Bento Tiles) */}
            <Modal visible={rangeModalOpen} transparent animationType="slide" onRequestClose={() => setRangeModalOpen(false)}>
                <View style={styles.overlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setRangeModalOpen(false)} accessibilityLabel="Close date picker" />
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
                                <ThemedText style={[styles.sheetEyebrow, { color: colors.primary }]}>DATE FILTER</ThemedText>
                                <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Select date range</ThemedText>
                            </View>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Close"
                                onPress={() => setRangeModalOpen(false)}
                                style={[styles.sheetCloseBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                            >
                                <X size={18} color={colors.text} />
                            </Pressable>
                        </View>

                        <View style={styles.rangeSummaryRow}>
                            <Tile tone="lilac" style={{ flex: 1 }}>
                                <Eyebrow tone="lilac">FROM</Eyebrow>
                                <ThemedText style={[styles.rangeBoxVal, { color: lilac.fg }]}>
                                    {rangeMin != null ? formatShortDate(rangeMin) : 'Pick start'}
                                </ThemedText>
                            </Tile>
                            <Tile tone="blue" style={{ flex: 1 }}>
                                <Eyebrow tone="blue">TO</Eyebrow>
                                <ThemedText style={[styles.rangeBoxVal, { color: blue.fg }]}>
                                    {draftEndMs != null ? formatShortDate(draftEndMs) : rangeMin != null ? formatShortDate(rangeMin) : 'Pick end'}
                                </ThemedText>
                            </Tile>
                        </View>

                        <View style={[styles.calendarCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <View style={styles.monthBar}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="Previous month"
                                    onPress={() => {
                                        tap();
                                        setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1));
                                    }}
                                    style={[styles.monthBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
                                >
                                    <ChevronLeft size={18} color={colors.text} />
                                </Pressable>
                                <ThemedText style={[styles.monthLabel, { color: colors.text }]}>
                                    {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                                </ThemedText>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="Next month"
                                    disabled={isCurrentMonth}
                                    onPress={() => {
                                        tap();
                                        setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1));
                                    }}
                                    style={[
                                        styles.monthBtn,
                                        {
                                            backgroundColor: colors.background,
                                            borderColor: colors.border,
                                            opacity: isCurrentMonth ? 0.45 : 1,
                                        },
                                    ]}
                                >
                                    <ChevronRight size={18} color={isCurrentMonth ? colors.textSoft : colors.text} />
                                </Pressable>
                            </View>

                            <View style={styles.weekRow}>
                                {WEEKDAYS.map((w, i) => (
                                    <ThemedText key={`${w}-${i}`} style={[styles.weekText, { color: colors.textMuted }]}>
                                        {w}
                                    </ThemedText>
                                ))}
                            </View>

                            <View style={styles.daysGrid}>
                                {calendarCells.map((cellMs, idx) => {
                                    if (cellMs == null) {
                                        return <View key={`blank-${idx}`} style={styles.dayCell} />;
                                    }
                                    const disabled = cellMs > todayEnd;
                                    const isStart = rangeMin != null && cellMs === rangeMin;
                                    const isEnd = rangeMax != null && cellMs === rangeMax;
                                    const inBetween = rangeMin != null && rangeMax != null && cellMs > rangeMin && cellMs < rangeMax;
                                    const selected = isStart || isEnd;
                                    const hasSession = sessionDaysSet.has(dayKey(cellMs));
                                    return (
                                        <Pressable
                                            key={cellMs}
                                            disabled={disabled}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected }}
                                            onPress={() => onCalendarDayPress(cellMs)}
                                            style={[
                                                styles.dayCell,
                                                inBetween && { backgroundColor: lilac.bg, borderRadius: 10 },
                                                selected && { backgroundColor: activePrimary, borderRadius: 12 },
                                                disabled && { opacity: 0.3 },
                                            ]}
                                        >
                                            <ThemedText
                                                style={[
                                                    styles.dayText,
                                                    { color: selected ? '#FFFFFF' : inBetween ? lilac.fg : colors.text },
                                                ]}
                                            >
                                                {new Date(cellMs).getDate()}
                                            </ThemedText>
                                            {hasSession ? (
                                                <View
                                                    style={[
                                                        styles.sessionDot,
                                                        { backgroundColor: selected ? '#FFFFFF' : colors.success },
                                                    ]}
                                                />
                                            ) : null}
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>

                        <View style={styles.sheetActions}>
                            <Pressable
                                accessibilityRole="button"
                                onPress={resetFilter}
                                style={[styles.resetBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                            >
                                <ThemedText style={[styles.resetBtnText, { color: colors.text }]}>Last 5</ThemedText>
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                disabled={rangeMin == null}
                                onPress={applyCustomRange}
                                style={[
                                    styles.applyBtn,
                                    {
                                        backgroundColor: rangeMin == null ? colors.textSoft : activePrimary,
                                        opacity: rangeMin == null ? 0.55 : 1,
                                    },
                                ]}
                            >
                                <ThemedText style={styles.applyBtnText}>
                                    {rangeMin == null
                                        ? 'Select dates'
                                        : `Show range (${formatRangeLabel({ startMs: rangeMin, endMs: rangeMax ?? rangeMin })})`}
                                </ThemedText>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>

            <SessionReceiptModal visible={!!selectedReceipt} receipt={selectedReceipt} onClose={() => setSelectedReceipt(null)} />
        </View>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    stickyTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingBottom: 8, gap: 10, zIndex: 10 },
    navBtn: { width: 44, height: 44, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    stickyTitleWrap: { flex: 1 },
    stickyTitleBtn: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
    stickyTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 18, fontWeight: '800', letterSpacing: -0.3, flexShrink: 1 },
    stickyFiltersBar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 9, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
    heroSection: { paddingBottom: 16 },
    title: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 34, lineHeight: 41, fontWeight: '800', letterSpacing: -0.6, marginTop: 4 },
    filterWrap: { marginTop: 12, marginHorizontal: -14, marginBottom: 14 },
    filterRow: { paddingHorizontal: 14, gap: 8, alignItems: 'center' },
    filterChip: { height: 36, borderRadius: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14 },
    filterChipText: { fontSize: 13, fontWeight: '800' },
    bentoRow: { flexDirection: 'row', gap: 10 },
    sideNum: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: '#FFFFFF', marginTop: 4 },
    sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 },
    section: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, fontWeight: '800' },
    sectionMeta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    count: { fontSize: 14, fontWeight: '600' },
    clearText: { fontSize: 13.5, fontWeight: '800' },
    card: { borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 10 },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    cardIconTile: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    flex: { flex: 1, minWidth: 0 },
    name: { fontSize: 16.5, fontWeight: '700' },
    cardDate: { fontSize: 12, fontWeight: '600', marginTop: 2 },
    amount: { fontSize: 17.5, fontWeight: '800' },
    subTileRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
    subTile: { flex: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
    subTileLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
    subTileVal: { fontSize: 13.5, fontWeight: '800', marginTop: 2 },
    emptyCard: { borderRadius: 16, borderWidth: 1, padding: 28, alignItems: 'center', gap: 8, marginTop: 8 },
    emptyTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, fontWeight: '800', marginTop: 4 },
    emptyBody: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
    resetPill: { height: 42, paddingHorizontal: 18, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
    resetPillText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    sheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, borderTopWidth: 1, padding: 16 },
    grab: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: 12 },
    sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
    sheetEyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6, marginBottom: 2 },
    sheetTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
    sheetCloseBtn: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    rangeSummaryRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
    rangeBoxVal: { fontSize: 17, fontWeight: '800', marginTop: 4 },
    calendarCard: { borderRadius: 16, borderWidth: 1, padding: 12 },
    monthBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
    monthBtn: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    monthLabel: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2 },
    weekRow: { flexDirection: 'row', marginBottom: 6 },
    weekText: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700' },
    daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    dayCell: { width: '14.2857%', height: 40, alignItems: 'center', justifyContent: 'center', marginVertical: 2 },
    dayText: { fontSize: 14, fontWeight: '600' },
    sessionDot: { width: 4, height: 4, borderRadius: 2, position: 'absolute', bottom: 4 },
    sheetActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
    resetBtn: { minWidth: 88, height: 50, borderRadius: 16, borderWidth: 1, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
    resetBtnText: { fontSize: 15, fontWeight: '700' },
    applyBtn: { flex: 1, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
    applyBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
});
