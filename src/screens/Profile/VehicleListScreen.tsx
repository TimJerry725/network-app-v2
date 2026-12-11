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
import { SessionSocGraph } from '../../components/SessionSocGraph';
import { SessionStartPill } from '../../components/SessionStartBadge';
import { FONT_FAMILIES } from '../../constants/Tokens';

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
 *    while compact Sessions heading and top Bento date-range filter stay pinned at the top.
 *  - Shows only the last 5 sessions by default; when a date range is selected, shows all sessions in range.
 */
export default function VehicleListScreen({ navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const blue = useBento('blue');
    const mint = useBento('mint');
    const lilac = useBento('lilac');
    const insets = useSafeAreaInsets();
    const { sessionHistory } = useCharging();

    const activePrimary = isDark ? colors.primaryStrong : colors.primary;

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
    const [heroH, setHeroH] = useState(235);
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

    // Default shows only the last 5 sessions; active date range shows all matching sessions in range.
    const displayed = useMemo(() => {
        if (!customRange) {
            return sessionHistory.slice(0, 5);
        }
        const start = startOfDayMs(customRange.startMs);
        const end = endOfDayMs(customRange.endMs);
        return sessionHistory.filter((item) => {
            const ts = resolveSessionMs(item);
            return ts >= start && ts <= end;
        });
    }, [sessionHistory, customRange]);

    const statsSource = customRange ? displayed : sessionHistory;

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

    const collapseDist = Math.max(100, heroH);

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
        inputRange: [0, collapseDist * 0.72],
        outputRange: [1, 0],
        extrapolate: 'clamp',
    });
    const heroScale = scrollY.interpolate({
        inputRange: [0, collapseDist],
        outputRange: [1, 0.96],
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
        setRangeModalOpen(false);
    };

    const resetFilter = () => {
        tap();
        setCustomRange(null);
        setDraftStartMs(null);
        setDraftEndMs(null);
        setRangeModalOpen(false);
    };

    const renderDatePill = () => (
        <View style={styles.datePillGroup}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={customRange ? `Date range ${formatRangeLabel(customRange)}` : 'Select date range'}
                onPress={openCustomPicker}
                style={({ pressed }) => [
                    styles.datePill,
                    {
                        backgroundColor: customRange ? activePrimary : lilac.bg,
                        opacity: pressed ? 0.85 : 1,
                    },
                ]}
            >
                <Calendar size={14} color={customRange ? '#FFFFFF' : lilac.fg} strokeWidth={2.2} />
                <ThemedText style={[styles.datePillText, { color: customRange ? '#FFFFFF' : lilac.fg }]} numberOfLines={1}>
                    {customRange ? formatRangeLabel(customRange) : 'Date range'}
                </ThemedText>
            </Pressable>
            {customRange ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear date range"
                    onPress={resetFilter}
                    style={({ pressed }) => [
                        styles.datePillClear,
                        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                    ]}
                >
                    <X size={14} color={colors.textMuted} strokeWidth={2.4} />
                </Pressable>
            ) : null}
        </View>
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
            {/* Fixed Top Header Row matching other Bento pages */}
            <View
                style={[
                    styles.stickyTop,
                    {
                        paddingTop: insets.top + 6,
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

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Sessions"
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

                {renderDatePill()}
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
                    paddingBottom: insets.bottom + 40,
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
                    <View style={styles.bentoRow}>
                        <Tile tone="blue" style={styles.bentoMainTile}>
                            <IconDot tone="blue" size={40}>
                                <Zap size={18} color={blue.fg} fill={blue.fg} />
                            </IconDot>
                            <View style={{ marginTop: 12 }}>
                                <Eyebrow tone="blue">TOTAL ENERGY</Eyebrow>
                                <BigNumber tone="blue" unit="kWh" size={34}>{totalEnergy}</BigNumber>
                            </View>
                        </Tile>
                        <View style={styles.bentoSideCol}>
                            <Tile tone="coral" style={styles.bentoSideTile}>
                                <Eyebrow tone="coral">SAVED</Eyebrow>
                                <ThemedText style={styles.sideNum}>₹{totalSavings}</ThemedText>
                            </Tile>
                            <Tile tone="mint" style={styles.bentoSideTile}>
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
                                {customRange ? `${displayed.length} in range` : `Last ${displayed.length}`}
                            </ThemedText>
                            {customRange ? (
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
                                Try a wider date range or clear the filter to see your last 5 sessions.
                            </ThemedText>
                            <Pressable accessibilityRole="button" onPress={resetFilter} style={[styles.resetPill, { backgroundColor: activePrimary }]}>
                                <ThemedText style={styles.resetPillText}>Reset date range</ThemedText>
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

                                <View style={styles.startBadgeRow}>
                                    <SessionStartPill
                                        method={item.startMethod ?? 'Mobile App'}
                                        bg={blue.bg}
                                        fg={blue.fg}
                                    />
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
                                        <ThemedText style={[styles.subTileLabel, { color: colors.success }]}>BATTERY</ThemedText>
                                        <ThemedText style={[styles.subTileVal, { color: colors.success }]}>
                                            +{Math.max(0, Math.round(item.endSoc - item.startSoc))}%
                                        </ThemedText>
                                    </View>
                                </View>

                                <View style={[styles.graphWrap, { backgroundColor: colors.background }]}>
                                    <SessionSocGraph startSoc={item.startSoc} endSoc={item.endSoc} compact />
                                </View>
                            </TouchableOpacity>
                        ))
                    )}
            </Animated.ScrollView>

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
                                <ThemedText style={[styles.resetBtnText, { color: colors.text }]}>Clear</ThemedText>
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
    stickyTop: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 16, gap: 16, borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 10 },
    navBtn: { width: 44, height: 44, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    stickyTitleBtn: { flex: 1, minWidth: 0, alignItems: 'flex-start', justifyContent: 'center', minHeight: 44 },
    stickyTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.6, textAlign: 'left' },
    heroSection: { paddingTop: 0, paddingBottom: 16 },
    datePillGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    datePill: { height: 38, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 },
    datePillText: { fontSize: 13, fontWeight: '800' },
    datePillClear: { width: 38, height: 38, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    bentoRow: { flexDirection: 'row', gap: 16 },
    bentoMainTile: { flex: 1.25, justifyContent: 'space-between', padding: 14 },
    bentoSideCol: { flex: 1, gap: 16 },
    bentoSideTile: { flex: 1, justifyContent: 'center', padding: 14 },
    sideNum: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: '#FFFFFF', marginTop: 4 },
    sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    section: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, lineHeight: 26, fontWeight: '800', textAlign: 'left' },
    sectionMeta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    count: { fontSize: 14, fontWeight: '600' },
    clearText: { fontSize: 13.5, fontWeight: '800' },
    card: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 16 },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    startBadgeRow: { marginTop: 10 },
    cardIconTile: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    flex: { flex: 1, minWidth: 0 },
    name: { fontSize: 16.5, fontWeight: '700' },
    cardDate: { fontSize: 12, fontWeight: '600', marginTop: 2 },
    amount: { fontSize: 17.5, fontWeight: '800' },
    subTileRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
    subTile: { flex: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
    subTileLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
    subTileVal: { fontSize: 13.5, fontWeight: '800', marginTop: 2 },
    graphWrap: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, marginTop: 8 },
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
