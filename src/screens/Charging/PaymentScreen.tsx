import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { BatteryCharging, CheckCircle2, Download, Flag, Leaf, Receipt, X, Zap } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { getStationById, MOCK_STATIONS, Station } from '../../constants/Stations';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useBento } from '../../components/bento/Bento';
import { CompletedSessionReceipt, SessionStartMethod, useCharging } from '../../context/ChargingContext';
import { useWallet } from '../../context/WalletContext';
import { SessionReceiptModal } from '../../components/SessionReceiptModal';
import { SessionStartPill } from '../../components/SessionStartBadge';
import { buildFallbackSessionCurve, ChargingCurveChart } from '../../components/ChargingCurveChart';
import { formatRupees } from '../../utils/pulse';

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Session Complete (Neo-Bento): modern fonts, uniform 16px gaps, and full Power/Time charging curve. */
export default function PaymentScreen({ route, navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const blue = useBento('blue');
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const { raiseDispute } = useWallet();
    const { latestReceipt } = useCharging();

    const [ticket, setTicket] = useState<string | null>(null);
    const [showFull, setShowFull] = useState(false);
    const [chartMode, setChartMode] = useState<'speed' | 'time'>('speed');

    const receipt = (route.params?.receipt as CompletedSessionReceipt | undefined) ?? latestReceipt ?? undefined;
    const totalEnergy = Number(receipt?.energyDeliveredKwh ?? route.params?.totalEnergy ?? 18.6);
    const cost = Number(receipt?.totalAmountPaid ?? route.params?.cost ?? 362.14);
    const endSoc = Math.round(receipt?.endSoc ?? route.params?.endingSoc ?? 80);
    const startSoc = Math.round(receipt?.startSoc ?? 20);
    const gained = Math.max(0, endSoc - startSoc);
    const station: Station =
        (route.params?.stationSnapshot as Station | undefined) ??
        getStationById(route.params?.stationId) ??
        MOCK_STATIONS[0];
    const chargerId = receipt?.chargerId ?? 'CP1233-01';
    const txnId = receipt?.transactionId ?? 'TXN-8F2K-41A9';
    const energyCharges = receipt?.energyCost ?? Number((cost / 1.18).toFixed(2));
    const cgst = receipt?.cgstAmount ?? Number(((cost - energyCharges) / 2).toFixed(2));
    const sgst = receipt?.sgstAmount ?? Number(((cost - energyCharges) / 2).toFixed(2));
    const rate = totalEnergy > 0 ? energyCharges / totalEnergy : 0;
    const co2 = (totalEnergy * 0.71).toFixed(1);
    const startMethod: SessionStartMethod = receipt?.startMethod ?? route.params?.startMethod ?? 'Mobile App';
    const durationText = receipt?.durationFormatted ?? `${Math.max(1, Number(route.params?.totalTime ?? 28))}m 00s`;
    const avgKw = receipt?.avgPowerKw ?? 48;
    const maxKw = receipt?.maxPowerKw ?? Math.max(receipt?.peakPowerKw ?? 0, avgKw > 0 ? Math.round(avgKw * 1.4) : 120);
    const peakKw = receipt?.peakPowerKw ?? maxKw;
    const activePrimary = isDark ? colors.primaryStrong : '#273A92';

    const chartHistory = useMemo(() => {
        if (receipt?.powerHistory && receipt.powerHistory.length >= 4) {
            return receipt.powerHistory;
        }
        const totalMins = Math.max(4, Number(route.params?.totalTime ?? 28));
        return buildFallbackSessionCurve(startSoc, endSoc, maxKw, totalMins);
    }, [receipt?.powerHistory, route.params?.totalTime, startSoc, endSoc, maxKw]);

    const chartInnerW = Math.max(220, width - 64);

    const report = () => {
        if (ticket) return;
        tap();
        Alert.alert('Something wrong with this bill?', `${formatRupees(cost, 2)} · ${station.name}`, [
            { text: 'I was charged twice', onPress: () => setTicket(raiseDispute(txnId, station.name, cost, 'Charged twice')) },
            { text: 'Charge stopped early', onPress: () => setTicket(raiseDispute(txnId, station.name, cost, 'Stopped early')) },
            { text: 'Amount looks wrong', onPress: () => setTicket(raiseDispute(txnId, station.name, cost, 'Wrong amount')) },
            { text: 'Cancel', style: 'cancel' },
        ]);
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Top Bar: Close + Left-Aligned Title + Download */}
            <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    onPress={() => {
                        tap();
                        navigation.navigate('Main', { screen: 'Map' });
                    }}
                    style={({ pressed }) => [
                        styles.navBtn,
                        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                    ]}
                >
                    <X size={20} color={colors.text} strokeWidth={2.5} />
                </Pressable>

                <View style={styles.topTitleWrap}>
                    <ThemedText style={[styles.topTitle, { color: colors.text }]} numberOfLines={1}>
                        Session complete
                    </ThemedText>
                    <ThemedText style={[styles.topSub, { color: colors.textMuted }]} numberOfLines={1}>
                        {station.name} • {chargerId}
                    </ThemedText>
                </View>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="View full receipt"
                    onPress={() => {
                        tap();
                        setShowFull(true);
                    }}
                    style={({ pressed }) => [
                        styles.navBtn,
                        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                    ]}
                >
                    <Download size={19} color={colors.text} strokeWidth={2.2} />
                </Pressable>
            </View>

            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingBottom: insets.bottom + 28 },
                ]}
                showsVerticalScrollIndicator={false}
            >
                {/* Hero Summary Bento Card */}
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.heroTopRow}>
                        <View style={[styles.paidBadge, { backgroundColor: colors.secondarySoft }]}>
                            <CheckCircle2 size={14} color={colors.success} strokeWidth={2.6} />
                            <ThemedText style={[styles.paidText, { color: colors.success }]}>Paid</ThemedText>
                        </View>
                        <SessionStartPill method={startMethod} bg={blue.bg} fg={blue.fg} />
                    </View>

                    <ThemedText style={[styles.totalLabel, { color: colors.textMuted }]}>
                        Total paid (incl. of tax)
                    </ThemedText>
                    <ThemedText
                        style={[styles.total, { color: colors.text }]}
                        adjustsFontSizeToFit
                        numberOfLines={1}
                    >
                        {formatRupees(cost, 2)}
                    </ThemedText>

                    <View style={styles.subTileRow}>
                        <View style={[styles.subTile, { backgroundColor: colors.background }]}>
                            <ThemedText style={[styles.subTileLabel, { color: colors.textMuted }]}>DURATION</ThemedText>
                            <ThemedText style={[styles.subTileVal, { color: colors.text }]} numberOfLines={1}>
                                {durationText}
                            </ThemedText>
                        </View>
                        <View style={[styles.subTile, { backgroundColor: colors.background }]}>
                            <ThemedText style={[styles.subTileLabel, { color: colors.textMuted }]}>ENERGY</ThemedText>
                            <ThemedText style={[styles.subTileVal, { color: colors.text }]} numberOfLines={1}>
                                {totalEnergy.toFixed(1)} kWh
                            </ThemedText>
                        </View>
                        <View style={[styles.subTile, { backgroundColor: colors.background }]}>
                            <ThemedText style={[styles.subTileLabel, { color: colors.textMuted }]}>AVG SPEED</ThemedText>
                            <ThemedText style={[styles.subTileVal, { color: colors.text }]} numberOfLines={1}>
                                {avgKw} kW
                            </ThemedText>
                        </View>
                    </View>
                </View>

                {/* 2-Column Impact Bento Tiles */}
                <View style={styles.tiles}>
                    <View style={[styles.impactTile, { backgroundColor: '#6FBE44' }]}>
                        <Leaf size={20} color="#0B0B0F" strokeWidth={2.2} />
                        <View style={styles.impactBody}>
                            <ThemedText style={styles.impactEyebrowDark}>CO₂ OFFSET</ThemedText>
                            <ThemedText style={styles.impactValDark}>{co2} kg</ThemedText>
                            <ThemedText style={styles.impactSubDark} numberOfLines={1}>
                                Tailpipe emissions saved
                            </ThemedText>
                        </View>
                    </View>

                    <View style={[styles.impactTile, { backgroundColor: '#273A92' }]}>
                        <BatteryCharging size={20} color="#FFFFFF" strokeWidth={2.2} />
                        <View style={styles.impactBody}>
                            <ThemedText style={styles.impactEyebrowLight}>BATTERY CHARGED</ThemedText>
                            <ThemedText style={styles.impactValLight}>+{gained}%</ThemedText>
                            <ThemedText style={styles.impactSubLight} numberOfLines={1}>
                                {startSoc}% to {endSoc}%
                            </ThemedText>
                        </View>
                    </View>
                </View>

                {/* Session Power/Time Graph Card (matches live ChargingSessionScreen) */}
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.graphHeader}>
                        <View>
                            <ThemedText style={[styles.graphEyebrow, { color: colors.textMuted }]}>
                                SESSION GRAPH
                            </ThemedText>
                            <View style={styles.graphHeadlineRow}>
                                <ThemedText style={[styles.graphBig, { color: colors.text }]}>+{gained}%</ThemedText>
                                <ThemedText style={[styles.graphRangeText, { color: colors.textMuted }]}>
                                    {startSoc}% to {endSoc}%
                                </ThemedText>
                            </View>
                        </View>

                        <View style={[styles.seg, { backgroundColor: colors.surfaceMuted }]}>
                            {(['speed', 'time'] as const).map((m) => {
                                const selected = chartMode === m;
                                return (
                                    <Pressable
                                        key={m}
                                        accessibilityRole="tab"
                                        accessibilityState={{ selected }}
                                        onPress={() => {
                                            tap();
                                            setChartMode(m);
                                        }}
                                        style={[styles.segItem, selected && { backgroundColor: activePrimary }]}
                                    >
                                        <ThemedText
                                            style={[
                                                styles.segText,
                                                { color: selected ? '#FFFFFF' : colors.textMuted },
                                            ]}
                                        >
                                            {m === 'speed' ? 'Power' : 'Time'}
                                        </ThemedText>
                                    </Pressable>
                                );
                            })}
                        </View>
                    </View>

                    <ChargingCurveChart
                        mode={chartMode}
                        startSoc={startSoc}
                        currentSoc={endSoc}
                        maxKw={maxKw}
                        history={chartHistory}
                        chartWidth={chartInnerW}
                        height={116}
                    />

                    <View
                        style={[
                            styles.graphMetaStrip,
                            { backgroundColor: colors.background, borderColor: colors.border },
                        ]}
                    >
                        <Zap size={13} color={colors.primary} fill={colors.primary} />
                        <ThemedText style={[styles.graphMetaText, { color: colors.text }]} numberOfLines={1}>
                            Peak {peakKw} kW · Avg {avgKw} kW
                        </ThemedText>
                        {receipt?.startTime ? (
                            <ThemedText style={[styles.graphMetaTime, { color: colors.textMuted }]} numberOfLines={1}>
                                {receipt.startTime}
                            </ThemedText>
                        ) : null}
                    </View>
                </View>

                {/* Tax Invoice Card */}
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.invHead}>
                        <ThemedText style={[styles.invTitle, { color: colors.text }]}>Tax invoice</ThemedText>
                        <View style={[styles.gst, { backgroundColor: colors.secondarySoft }]}>
                            <ThemedText style={[styles.gstText, { color: colors.success }]}>GST compliant</ThemedText>
                        </View>
                    </View>

                    <View style={styles.line}>
                        <View style={{ flex: 1 }}>
                            <ThemedText style={[styles.lineMain, { color: colors.text }]}>Energy Charges</ThemedText>
                            <ThemedText style={[styles.lineSub, { color: colors.textMuted }]}>
                                {totalEnergy.toFixed(1)} kWh × ₹{rate.toFixed(1)}
                            </ThemedText>
                        </View>
                        <ThemedText style={[styles.lineVal, { color: colors.text }]}>
                            {formatRupees(energyCharges, 2)}
                        </ThemedText>
                    </View>
                    <View style={[styles.dash, { borderColor: colors.border }]} />
                    <View style={styles.lineRow}>
                        <ThemedText style={[styles.lineMain, { color: colors.text }]}>CGST (9%)</ThemedText>
                        <ThemedText style={[styles.lineVal, { color: colors.text }]}>{formatRupees(cgst, 2)}</ThemedText>
                    </View>
                    <View style={[styles.dash, { borderColor: colors.border }]} />
                    <View style={styles.lineRow}>
                        <ThemedText style={[styles.lineMain, { color: colors.text }]}>SGST (9%)</ThemedText>
                        <ThemedText style={[styles.lineVal, { color: colors.text }]}>{formatRupees(sgst, 2)}</ThemedText>
                    </View>
                    <View style={[styles.dash, { borderColor: colors.border }]} />
                    <View style={styles.lineRow}>
                        <ThemedText style={[styles.totalRowLabel, { color: colors.text }]}>
                            Total (incl. of tax)
                        </ThemedText>
                        <ThemedText style={[styles.totalRowVal, { color: colors.text }]}>
                            {formatRupees(cost, 2)}
                        </ThemedText>
                    </View>
                    <View style={[styles.dash, { borderColor: colors.border }]} />
                    <View style={styles.lineRow}>
                        <ThemedText style={[styles.txnLabel, { color: colors.textMuted }]}>Transaction ID</ThemedText>
                        <ThemedText style={[styles.txnVal, { color: colors.text }]}>{txnId}</ThemedText>
                    </View>
                </View>

                {/* Primary & Secondary Bento Actions */}
                <View style={styles.actionsWrap}>
                    <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                            tap();
                            navigation.navigate('Main', { screen: 'Map' });
                        }}
                        style={({ pressed }) => [
                            styles.primaryBtn,
                            { backgroundColor: activePrimary, opacity: pressed ? 0.85 : 1 },
                        ]}
                    >
                        <ThemedText style={styles.primaryBtnText}>Return to Map</ThemedText>
                    </Pressable>

                    <View style={styles.secondaryRow}>
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => {
                                tap();
                                navigation.navigate('Main', { screen: 'Scan' });
                            }}
                            style={({ pressed }) => [
                                styles.secondaryBtn,
                                {
                                    backgroundColor: colors.surface,
                                    borderColor: colors.border,
                                    opacity: pressed ? 0.78 : 1,
                                },
                            ]}
                        >
                            <ThemedText style={[styles.secondaryBtnText, { color: colors.text }]}>New Session</ThemedText>
                        </Pressable>

                        <Pressable
                            accessibilityRole="button"
                            onPress={() => {
                                tap();
                                setShowFull(true);
                            }}
                            style={({ pressed }) => [
                                styles.secondaryBtn,
                                {
                                    backgroundColor: colors.surface,
                                    borderColor: colors.border,
                                    opacity: pressed ? 0.78 : 1,
                                },
                            ]}
                        >
                            <Receipt size={17} color={colors.text} />
                            <ThemedText style={[styles.secondaryBtnText, { color: colors.text }]}>View Receipt</ThemedText>
                        </Pressable>
                    </View>

                    <Pressable accessibilityRole="button" onPress={report} style={styles.report}>
                        <Flag size={15} color={ticket ? colors.warning : colors.textMuted} />
                        <ThemedText style={[styles.reportText, { color: ticket ? colors.warning : colors.textMuted }]}>
                            {ticket ? `Dispute ${ticket} raised · reply within 24h` : 'Something wrong? Report a problem'}
                        </ThemedText>
                    </Pressable>
                </View>
            </ScrollView>

            <SessionReceiptModal visible={showFull} receipt={receipt ?? null} onClose={() => setShowFull(false)} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingBottom: 12,
        gap: 12,
    },
    navBtn: {
        width: 44,
        height: 44,
        borderRadius: 16,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    topTitleWrap: {
        flex: 1,
        minWidth: 0,
        alignItems: 'flex-start',
        justifyContent: 'center',
    },
    topTitle: {
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 22,
        lineHeight: 28,
        fontWeight: '800',
        letterSpacing: -0.4,
    },
    topSub: {
        fontFamily: FONT_FAMILIES.medium,
        fontSize: 12.5,
        lineHeight: 16,
        marginTop: 1,
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingTop: 4,
        gap: 16,
    },
    card: {
        borderRadius: 16,
        borderWidth: 1,
        padding: 16,
    },
    heroTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        flexWrap: 'wrap',
    },
    paidBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 10,
    },
    paidText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 12,
        fontWeight: '700',
    },
    totalLabel: {
        fontFamily: FONT_FAMILIES.semiBold,
        fontSize: 13,
        marginTop: 14,
    },
    total: {
        fontFamily: FONT_FAMILIES.black,
        fontSize: 38,
        lineHeight: 44,
        fontWeight: '900',
        letterSpacing: -1.3,
        marginTop: 2,
        fontVariant: ['tabular-nums'],
    },
    subTileRow: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 14,
    },
    subTile: {
        flex: 1,
        borderRadius: 12,
        paddingHorizontal: 10,
        paddingVertical: 8,
    },
    subTileLabel: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 10,
        letterSpacing: 0.5,
    },
    subTileVal: {
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 13.5,
        marginTop: 2,
        fontVariant: ['tabular-nums'],
    },
    tiles: {
        flexDirection: 'row',
        gap: 16,
    },
    impactTile: {
        flex: 1,
        borderRadius: 16,
        padding: 16,
        minHeight: 118,
        justifyContent: 'space-between',
    },
    impactBody: {
        marginTop: 12,
    },
    impactEyebrowDark: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 10.5,
        letterSpacing: 0.5,
        color: 'rgba(11,11,15,0.68)',
    },
    impactValDark: {
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 24,
        lineHeight: 28,
        letterSpacing: -0.6,
        color: '#0B0B0F',
        marginTop: 2,
    },
    impactSubDark: {
        fontFamily: FONT_FAMILIES.medium,
        fontSize: 11.5,
        color: 'rgba(11,11,15,0.72)',
        marginTop: 2,
    },
    impactEyebrowLight: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 10.5,
        letterSpacing: 0.5,
        color: 'rgba(255,255,255,0.78)',
    },
    impactValLight: {
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 24,
        lineHeight: 28,
        letterSpacing: -0.6,
        color: '#FFFFFF',
        marginTop: 2,
    },
    impactSubLight: {
        fontFamily: FONT_FAMILIES.medium,
        fontSize: 11.5,
        color: 'rgba(255,255,255,0.8)',
        marginTop: 2,
    },
    graphHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 4,
    },
    graphEyebrow: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.5,
    },
    graphHeadlineRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: 8,
        marginTop: 2,
    },
    graphBig: {
        fontFamily: FONT_FAMILIES.black,
        fontSize: 28,
        lineHeight: 34,
        fontWeight: '900',
        letterSpacing: -1.0,
        fontVariant: ['tabular-nums'],
    },
    graphRangeText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 13.5,
        fontWeight: '700',
    },
    seg: {
        flexDirection: 'row',
        borderRadius: 14,
        padding: 3,
    },
    segItem: {
        minHeight: 32,
        paddingHorizontal: 12,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
    },
    segText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 12.5,
        fontWeight: '700',
    },
    graphMetaStrip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 10,
        paddingVertical: 7,
        marginTop: 8,
    },
    graphMetaText: {
        flex: 1,
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 12,
    },
    graphMetaTime: {
        fontFamily: FONT_FAMILIES.medium,
        fontSize: 11.5,
    },
    invHead: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    invTitle: {
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 17,
    },
    gst: {
        height: 28,
        paddingHorizontal: 12,
        borderRadius: 14,
        justifyContent: 'center',
    },
    gstText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 11.5,
    },
    line: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 8,
    },
    lineRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 10,
    },
    lineMain: {
        fontFamily: FONT_FAMILIES.semiBold,
        fontSize: 14.5,
    },
    lineSub: {
        fontFamily: FONT_FAMILIES.medium,
        fontSize: 12.5,
        marginTop: 2,
    },
    lineVal: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 14.5,
        fontVariant: ['tabular-nums'],
    },
    totalRowLabel: {
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 15,
    },
    totalRowVal: {
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 16,
        fontVariant: ['tabular-nums'],
    },
    dash: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        opacity: 0.75,
    },
    txnLabel: {
        fontFamily: FONT_FAMILIES.medium,
        fontSize: 13.5,
    },
    txnVal: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 13,
    },
    actionsWrap: {
        gap: 12,
    },
    primaryBtn: {
        height: 54,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    primaryBtnText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 16,
        color: '#FFFFFF',
    },
    secondaryRow: {
        flexDirection: 'row',
        gap: 16,
    },
    secondaryBtn: {
        flex: 1,
        height: 50,
        borderRadius: 16,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    secondaryBtnText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 14.5,
    },
    report: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        minHeight: 44,
    },
    reportText: {
        fontFamily: FONT_FAMILIES.semiBold,
        fontSize: 13.5,
    },
});
