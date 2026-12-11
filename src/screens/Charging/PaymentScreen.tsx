import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { CheckCircle2, Download, Flag, Share2, X, Zap } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { getStationById, MOCK_STATIONS, Station } from '../../constants/Stations';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useBento } from '../../components/bento/Bento';
import { CompletedSessionReceipt, SessionStartMethod, useCharging } from '../../context/ChargingContext';
import { useWallet } from '../../context/WalletContext';
import { SessionStartPill } from '../../components/SessionStartBadge';
import { buildFallbackSessionCurve, ChargingCurveChart } from '../../components/ChargingCurveChart';
import { formatRupees } from '../../utils/pulse';

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Session Complete (Neo-Bento): receipt-style Tax Invoice at top, Power/Time SoC graph below, Share + Download actions. */
export default function PaymentScreen({ route, navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const blue = useBento('blue');
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const { raiseDispute } = useWallet();
    const { latestReceipt } = useCharging();

    const [ticket, setTicket] = useState<string | null>(null);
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
    const invoiceNo = receipt?.invoiceNo ?? `INV-${txnId}`;
    const energyCharges = receipt?.energyCost ?? Number((cost / 1.18).toFixed(2));
    const cgst = receipt?.cgstAmount ?? Number(((cost - energyCharges) / 2).toFixed(2));
    const sgst = receipt?.sgstAmount ?? Number(((cost - energyCharges) / 2).toFixed(2));
    const rate = totalEnergy > 0 ? energyCharges / totalEnergy : 0;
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

    const handleShare = async () => {
        tap();
        try {
            await Share.share({
                title: `Charging Receipt - ${invoiceNo}`,
                message:
                    `Iris EV Charging Receipt\n` +
                    `Station: ${station.name} (${chargerId})\n` +
                    `Total Amount: ₹${cost.toFixed(2)}\n` +
                    `Energy Delivered: ${totalEnergy.toFixed(1)} kWh\n` +
                    `Duration: ${durationText}\n` +
                    `Average Speed: ${avgKw} kW\n` +
                    `Invoice No: ${invoiceNo}\n` +
                    `Transaction ID: ${txnId}`,
            });
        } catch {
            // User dismissed or error
        }
    };

    const handleDownload = () => {
        tap();
        Alert.alert(
            'Receipt Downloaded',
            `Invoice ${invoiceNo} has been saved to your receipts.`
        );
    };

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
            {/* Top Bar: Close + Left-Aligned Title + Share (left of Download) + Download */}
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

                <View style={styles.topActions}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Share receipt"
                        onPress={handleShare}
                        style={({ pressed }) => [
                            styles.navBtn,
                            { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                        ]}
                    >
                        <Share2 size={18} color={colors.text} strokeWidth={2.2} />
                    </Pressable>

                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Download receipt"
                        onPress={handleDownload}
                        style={({ pressed }) => [
                            styles.navBtn,
                            { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                        ]}
                    >
                        <Download size={18} color={colors.text} strokeWidth={2.2} />
                    </Pressable>
                </View>
            </View>

            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingBottom: insets.bottom + 28 },
                ]}
                showsVerticalScrollIndicator={false}
            >
                {/* Top Card: Receipt Summary + Tax Invoice */}
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.heroTopRow}>
                        <View style={[styles.paidBadge, { backgroundColor: colors.secondarySoft }]}>
                            <CheckCircle2 size={13} color={colors.success} strokeWidth={2.6} />
                            <ThemedText style={[styles.paidText, { color: colors.success }]}>Paid</ThemedText>
                        </View>
                        <SessionStartPill method={startMethod} bg={blue.bg} fg={blue.fg} compact />
                    </View>

                    <View style={styles.amountCenter}>
                        <ThemedText style={[styles.totalLabel, { color: colors.textMuted }]}>
                            TOTAL PAID (INCL. OF TAX)
                        </ThemedText>
                        <ThemedText
                            style={[styles.total, { color: colors.text }]}
                            adjustsFontSizeToFit
                            numberOfLines={1}
                        >
                            {formatRupees(cost, 2)}
                        </ThemedText>
                    </View>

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

                    <View style={[styles.perforatedDivider, { borderTopColor: colors.border }]} />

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

                {/* Below: State of Charge Graph Card (matches live ChargingSessionScreen & receipt) */}
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.graphHeader}>
                        <View>
                            <ThemedText style={[styles.graphEyebrow, { color: colors.textMuted }]}>
                                STATE OF CHARGE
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

                {/* Primary Action + Dispute Link */}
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

                    <Pressable accessibilityRole="button" onPress={report} style={styles.report}>
                        <Flag size={15} color={ticket ? colors.warning : colors.textMuted} />
                        <ThemedText style={[styles.reportText, { color: ticket ? colors.warning : colors.textMuted }]}>
                            {ticket ? `Dispute ${ticket} raised · reply within 24h` : 'Something wrong? Report a problem'}
                        </ThemedText>
                    </Pressable>
                </View>
            </ScrollView>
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
        gap: 10,
    },
    navBtn: {
        width: 44,
        height: 44,
        borderRadius: 16,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    topActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    topTitleWrap: {
        flex: 1,
        minWidth: 0,
        alignItems: 'flex-start',
        justifyContent: 'center',
    },
    topTitle: {
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 21,
        lineHeight: 26,
        fontWeight: '800',
        letterSpacing: -0.4,
    },
    topSub: {
        fontFamily: FONT_FAMILIES.medium,
        fontSize: 12,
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
        gap: 5,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 9,
    },
    paidText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 11.5,
        fontWeight: '700',
    },
    amountCenter: {
        alignItems: 'center',
        marginTop: 16,
    },
    totalLabel: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 11,
        letterSpacing: 0.7,
    },
    total: {
        fontFamily: FONT_FAMILIES.black,
        fontSize: 36,
        lineHeight: 42,
        fontWeight: '900',
        letterSpacing: -1.2,
        marginTop: 4,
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
    perforatedDivider: {
        height: 0,
        borderTopWidth: 1.5,
        borderStyle: 'dashed',
        marginVertical: 16,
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
        marginBottom: 8,
    },
    invTitle: {
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 16.5,
    },
    gst: {
        height: 26,
        paddingHorizontal: 10,
        borderRadius: 13,
        justifyContent: 'center',
    },
    gstText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 11,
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
        paddingVertical: 9,
    },
    lineMain: {
        fontFamily: FONT_FAMILIES.semiBold,
        fontSize: 14,
    },
    lineSub: {
        fontFamily: FONT_FAMILIES.medium,
        fontSize: 12,
        marginTop: 2,
    },
    lineVal: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 14,
        fontVariant: ['tabular-nums'],
    },
    totalRowLabel: {
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 15,
    },
    totalRowVal: {
        fontFamily: FONT_FAMILIES.extraBold,
        fontSize: 15.5,
        fontVariant: ['tabular-nums'],
    },
    dash: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        opacity: 0.75,
    },
    txnLabel: {
        fontFamily: FONT_FAMILIES.medium,
        fontSize: 13,
    },
    txnVal: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 12.5,
    },
    actionsWrap: {
        gap: 10,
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
