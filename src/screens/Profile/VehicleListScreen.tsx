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
import { Calendar, ChevronLeft, ChevronRight, Clock, Leaf, X, Zap } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useCharging, CompletedSessionReceipt } from '../../context/ChargingContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import { SessionReceiptModal } from '../../components/SessionReceiptModal';
import { Glass, GlassBackdrop, GlassButton } from '../../components/glass/Glass';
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
 * Sessions (Liquid Glass style): matches StationDetailScreen collapsing scroll header,
 * fades the upper summary card away cleanly while keeping the Sessions heading and
 * date-range filters pinned at the top, and caps unfiltered history to the last 5.
 */
export default function VehicleListScreen() {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { sessionHistory } = useCharging();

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
    const [heroH, setHeroH] = useState(340);
    const [stickyH, setStickyH] = useState(() => insets.top + 102);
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

    // Filter logic: default ("recent") shows only the last 5 sessions; any active date range shows all matching sessions in range.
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

    const avgPower = useMemo(() => {
        if (statsSource.length === 0) return 0;
        const sum = statsSource.reduce((a, s) => a + (s.avgPowerKw || 48), 0);
        return Math.round(sum / statsSource.length);
    }, [statsSource]);

    const sessionDaysSet = useMemo(() => {
        const set = new Set<string>();
        sessionHistory.forEach((s) => set.add(dayKey(resolveSessionMs(s))));
        return set;
    }, [sessionHistory]);

    const activeFilterBadge = useMemo(() => {
        if (preset === 'today') return 'Today';
        if (preset === '7d') return 'Last 7 days';
        if (preset === '30d') return 'Last 30 days';
        if (preset === 'custom' && customRange) return formatRangeLabel(customRange);
        return 'Recent 5';
    }, [preset, customRange]);

    // Exact collapse math matching StationDetailScreen:
    // Scroll distance needed to hide upper hero + land "Charging receipts" cleanly just under stickyTop.
    const collapseDist = Math.max(110, insets.top + 8 + heroH - stickyH);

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
    const stickyOpacity = scrollY.interpolate({
        inputRange: [Math.max(24, collapseDist * 0.34), Math.max(72, collapseDist * 0.76)],
        outputRange: [0, 1],
        extrapolate: 'clamp',
    });
    const stickyTranslateY = scrollY.interpolate({
        inputRange: [Math.max(24, collapseDist * 0.34), Math.max(72, collapseDist * 0.76)],
        outputRange: [-8, 0],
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

    const activeColor = isDark ? colors.primaryStrong : colors.primary;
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

    const renderFilterPills = () => (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow} keyboardShouldPersistTaps="handled">
            {presetChips.map((chip) => {
                const active = preset === chip.id;
                return (
                    <Pressable
                        key={chip.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => selectPreset(chip.id)}
                        style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
                    >
                        <Glass
                            radius={18}
                            interactive
                            tint={active ? activeColor : undefined}
                            style={styles.filterChip}
                        >
                            {chip.icon ? (
                                <Calendar size={13} color={active ? '#FFFFFF' : colors.primary} strokeWidth={2.2} />
                            ) : null}
                            <ThemedText style={[styles.filterChipText, { color: active ? '#FFFFFF' : colors.text }]}>
                                {chip.label}
                            </ThemedText>
                        </Glass>
                    </Pressable>
                );
            })}
        </ScrollView>
    );

    // Calendar grid data for modal month view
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
            <GlassBackdrop />

            {/* Sticky Top Bar: slides/fades in smoothly when scrolling up while the upper summary card disappears */}
            <Animated.View
                pointerEvents={scrolledHeader ? 'auto' : 'none'}
                onLayout={(e) => {
                    const h = Math.ceil(e.nativeEvent.layout.height);
                    if (h > 0 && Math.abs(h - stickyH) > 2) setStickyH(h);
                }}
                style={[
                    styles.stickyTop,
                    {
                        opacity: stickyOpacity,
                        transform: [{ translateY: stickyTranslateY }],
                    },
                ]}
            >
                <Glass
                    radius={0}
                    style={[
                        styles.stickyGlass,
                        {
                            paddingTop: insets.top + 8,
                            borderWidth: 0,
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: colors.border,
                        },
                    ]}
                >
                    <View style={styles.stickyRow}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Scroll to top of sessions"
                            onPress={() => {
                                tap();
                                listScrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion });
                            }}
                            style={styles.stickyTitleBtn}
                        >
                            <ThemedText style={[styles.stickyTitle, { color: colors.text }]}>Sessions</ThemedText>
                        </Pressable>

                        <GlassButton label="Pick custom date range" size={38} onPress={openCustomPicker} tint={preset === 'custom' ? colors.primaryStrong : undefined}>
                            <Calendar size={17} color={preset === 'custom' ? '#FFFFFF' : colors.primary} strokeWidth={2.2} />
                        </GlassButton>
                    </View>
                    <View style={styles.stickyFiltersWrap}>{renderFilterPills()}</View>
                </Glass>
            </Animated.View>

            <Animated.ScrollView
                ref={listScrollRef}
                style={{ flex: 1 }}
                onLayout={(e) => {
                    const h = Math.ceil(e.nativeEvent.layout.height);
                    if (h > 0 && Math.abs(h - scrollViewH) > 2) setScrollViewH(h);
                }}
                contentContainerStyle={{
                    paddingTop: insets.top + 8,
                    paddingHorizontal: 16,
                    paddingBottom: insets.bottom + 140,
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
                {/* Collapsing Upper Hero Section (Heading, Date Range Filters, and Upper Summary Card) */}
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
                    <View style={styles.heroTitleRow}>
                        <ThemedText style={[styles.title, { color: colors.text }]}>Sessions</ThemedText>
                        <GlassButton
                            label="Pick custom date range"
                            size={44}
                            onPress={openCustomPicker}
                            tint={preset === 'custom' ? colors.primaryStrong : undefined}
                        >
                            <Calendar size={19} color={preset === 'custom' ? '#FFFFFF' : colors.primary} strokeWidth={2.2} />
                        </GlassButton>
                    </View>

                    <View style={styles.filterWrap}>{renderFilterPills()}</View>

                    <Glass radius={28} tint={colors.primaryStrong} style={styles.hero}>
                        <View style={styles.heroTop}>
                            <Zap size={14} color="#FFFFFF" fill="#FFFFFF" />
                            <ThemedText style={styles.heroLabel} numberOfLines={1}>
                                Total energy charged{preset !== 'recent' ? ` · ${activeFilterBadge}` : ''}
                            </ThemedText>
                        </View>
                        <ThemedText style={styles.heroVal}>{totalEnergy} kWh</ThemedText>
                        <ThemedText style={styles.heroSub}>
                            Saved ₹{totalSavings} · Avg speed {avgPower} kW
                        </ThemedText>
                        <View style={styles.co2}>
                            <View style={styles.heroTop}>
                                <Leaf size={14} color="#FFFFFF" />
                                <ThemedText style={styles.heroLabel}>CO₂ avoided</ThemedText>
                            </View>
                            <ThemedText style={styles.co2Val}>{co2} kg</ThemedText>
                        </View>
                    </Glass>
                </Animated.View>

                {/* Receipts Section */}
                <View style={styles.sectionRow}>
                    <ThemedText style={[styles.section, { color: colors.text }]}>Charging receipts</ThemedText>
                    <View style={styles.sectionMeta}>
                        <ThemedText style={[styles.count, { color: colors.textMuted }]}>
                            {preset === 'recent'
                                ? `Last ${displayed.length}`
                                : `${displayed.length} in range`}
                        </ThemedText>
                        {preset !== 'recent' ? (
                            <Pressable accessibilityRole="button" onPress={resetFilter} hitSlop={8}>
                                <ThemedText style={[styles.clearText, { color: colors.primary }]}>Clear</ThemedText>
                            </Pressable>
                        ) : null}
                    </View>
                </View>

                {displayed.length === 0 ? (
                    <Glass radius={24} style={styles.emptyCard}>
                        <Clock size={36} color={colors.textMuted} />
                        <ThemedText style={[styles.emptyTitle, { color: colors.text }]}>No sessions in range</ThemedText>
                        <ThemedText style={[styles.emptyBody, { color: colors.textMuted }]}>
                            Try a wider date range or go back to your recent 5 sessions.
                        </ThemedText>
                        <Pressable accessibilityRole="button" onPress={resetFilter} style={[styles.resetPill, { backgroundColor: colors.primaryStrong }]}>
                            <ThemedText style={styles.resetPillText}>Show last 5 sessions</ThemedText>
                        </Pressable>
                    </Glass>
                ) : (
                    displayed.map((item) => (
                        <TouchableOpacity
                            key={item.transactionId}
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            onPress={() => setSelectedReceipt(item)}
                            style={styles.cardWrap}
                        >
                            <Glass radius={24} interactive style={styles.card}>
                                <View style={styles.cardTop}>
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
                                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                                <View style={styles.stats}>
                                    {[
                                        ['Delivered', `${item.energyDeliveredKwh} kWh`],
                                        ['Duration', item.durationFormatted],
                                        ['SoC', `${item.startSoc}→${item.endSoc}%`],
                                    ].map(([label, value]) => (
                                        <View key={label} style={styles.stat}>
                                            <ThemedText style={[styles.statLabel, { color: colors.textMuted }]}>{label}</ThemedText>
                                            <ThemedText style={[styles.statVal, { color: colors.text }]}>{value}</ThemedText>
                                        </View>
                                    ))}
                                </View>
                            </Glass>
                        </TouchableOpacity>
                    ))
                )}
            </Animated.ScrollView>

            {/* Custom Date Range Calendar Sheet */}
            <Modal visible={rangeModalOpen} transparent animationType="slide" onRequestClose={() => setRangeModalOpen(false)}>
                <View style={styles.overlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setRangeModalOpen(false)} accessibilityLabel="Close date picker" />
                    <Glass radius={30} style={[styles.sheet, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
                        <View style={[styles.grab, { backgroundColor: colors.border }]} />
                        <View style={styles.sheetHead}>
                            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Select date range</ThemedText>
                            <GlassButton label="Close" size={36} onPress={() => setRangeModalOpen(false)}>
                                <X size={18} color={colors.text} />
                            </GlassButton>
                        </View>

                        {/* Selected From / To Summary */}
                        <View style={styles.rangeSummaryRow}>
                            <View style={[styles.rangeBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.58)', borderColor: colors.border }]}>
                                <ThemedText style={[styles.rangeBoxLabel, { color: colors.textMuted }]}>From</ThemedText>
                                <ThemedText style={[styles.rangeBoxVal, { color: colors.text }]}>
                                    {rangeMin != null ? formatShortDate(rangeMin) : 'Pick start'}
                                </ThemedText>
                            </View>
                            <View style={[styles.rangeBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.58)', borderColor: colors.border }]}>
                                <ThemedText style={[styles.rangeBoxLabel, { color: colors.textMuted }]}>To</ThemedText>
                                <ThemedText style={[styles.rangeBoxVal, { color: colors.text }]}>
                                    {draftEndMs != null ? formatShortDate(draftEndMs) : rangeMin != null ? formatShortDate(rangeMin) : 'Pick end'}
                                </ThemedText>
                            </View>
                        </View>

                        {/* Month switcher */}
                        <View style={styles.monthBar}>
                            <GlassButton
                                label="Previous month"
                                size={36}
                                onPress={() => {
                                    tap();
                                    setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1));
                                }}
                            >
                                <ChevronLeft size={18} color={colors.text} />
                            </GlassButton>
                            <ThemedText style={[styles.monthLabel, { color: colors.text }]}>
                                {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                            </ThemedText>
                            <GlassButton
                                label="Next month"
                                size={36}
                                disabled={isCurrentMonth}
                                onPress={() => {
                                    tap();
                                    setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1));
                                }}
                            >
                                <ChevronRight size={18} color={isCurrentMonth ? colors.textSoft : colors.text} />
                            </GlassButton>
                        </View>

                        {/* Weekday headers */}
                        <View style={styles.weekRow}>
                            {WEEKDAYS.map((w, i) => (
                                <ThemedText key={`${w}-${i}`} style={[styles.weekText, { color: colors.textMuted }]}>
                                    {w}
                                </ThemedText>
                            ))}
                        </View>

                        {/* Calendar days */}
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
                                            inBetween && { backgroundColor: colors.primarySoft },
                                            selected && { backgroundColor: colors.primaryStrong, borderRadius: 20 },
                                            disabled && { opacity: 0.3 },
                                        ]}
                                    >
                                        <ThemedText style={[styles.dayText, { color: selected ? '#FFFFFF' : colors.text }]}>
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

                        <View style={styles.sheetActions}>
                            <Pressable accessibilityRole="button" onPress={resetFilter} style={styles.resetBtn}>
                                <Glass radius={18} interactive style={styles.resetBtnGlass}>
                                    <ThemedText style={[styles.resetBtnText, { color: colors.text }]}>Last 5</ThemedText>
                                </Glass>
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                disabled={rangeMin == null}
                                onPress={applyCustomRange}
                                style={[
                                    styles.applyBtn,
                                    {
                                        backgroundColor: rangeMin == null ? colors.textSoft : colors.primaryStrong,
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
                    </Glass>
                </View>
            </Modal>

            <SessionReceiptModal visible={!!selectedReceipt} receipt={selectedReceipt} onClose={() => setSelectedReceipt(null)} />
        </View>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    stickyTop: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20 },
    stickyGlass: { paddingBottom: 10 },
    stickyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, minHeight: 40 },
    stickyTitleBtn: { flex: 1, justifyContent: 'center', minHeight: 40 },
    stickyTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
    stickyFiltersWrap: { marginTop: 8 },
    heroSection: { paddingBottom: 18 },
    heroTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    title: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 34, lineHeight: 41, fontWeight: '800', letterSpacing: -0.6 },
    filterWrap: { marginTop: 12, marginHorizontal: -16 },
    filterRow: { paddingHorizontal: 16, gap: 8, alignItems: 'center' },
    filterChip: { height: 34, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14 },
    filterChipText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13, fontWeight: '700' },
    hero: { borderRadius: 28, padding: 20, marginTop: 14 },
    heroTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    heroLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '600' },
    heroVal: { color: '#FFFFFF', fontSize: 40, fontWeight: '800', letterSpacing: -1, marginTop: 8 },
    heroSub: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '500', marginTop: 2.0 },
    co2: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.18)',
        borderRadius: 16,
        paddingHorizontal: 16,
        height: 48,
        marginTop: 16,
    },
    co2Val: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
    sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 },
    section: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, fontWeight: '800' },
    sectionMeta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    count: { fontSize: 14, fontWeight: '500' },
    clearText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13.5, fontWeight: '700' },
    cardWrap: { marginBottom: 12 },
    card: { padding: 16 },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    flex: { flex: 1, minWidth: 0 },
    name: { fontSize: 17, fontWeight: '700' },
    cardDate: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, fontWeight: '500', marginTop: 2.0 },
    amount: { fontSize: 18, fontWeight: '800' },
    divider: { height: StyleSheet.hairlineWidth, marginVertical: 12 },
    stats: { flexDirection: 'row' },
    stat: { flex: 1, alignItems: 'center' },
    statLabel: { fontSize: 12, fontWeight: '500', marginBottom: 2.0 },
    statVal: { fontSize: 14, fontWeight: '700' },
    emptyCard: { padding: 28, alignItems: 'center', gap: 8, marginTop: 8 },
    emptyTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, fontWeight: '800', marginTop: 4 },
    emptyBody: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
    resetPill: { height: 42, paddingHorizontal: 18, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
    resetPillText: { fontFamily: FONT_FAMILIES.bold, fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
    sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, padding: 18 },
    grab: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: 12 },
    sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
    sheetTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
    rangeSummaryRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
    rangeBox: { flex: 1, borderRadius: 16, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
    rangeBoxLabel: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 11.5, fontWeight: '600' },
    rangeBoxVal: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 15, fontWeight: '800', marginTop: 2.0 },
    monthBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
    monthLabel: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
    weekRow: { flexDirection: 'row', marginBottom: 6 },
    weekText: { flex: 1, textAlign: 'center', fontFamily: FONT_FAMILIES.bold, fontSize: 12, fontWeight: '700' },
    daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    dayCell: { width: '14.2857%', height: 42, alignItems: 'center', justifyContent: 'center', marginVertical: 2 },
    dayText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 14, fontWeight: '600' },
    sessionDot: { width: 4, height: 4, borderRadius: 2, position: 'absolute', bottom: 4 },
    sheetActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
    resetBtn: { minWidth: 92 },
    resetBtnGlass: { height: 50, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
    resetBtnText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontWeight: '700' },
    applyBtn: { flex: 1, height: 50, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
    applyBtnText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
});
