import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { CheckCircle2, Download, Flag, X, Zap } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { getStationById, MOCK_STATIONS, Station } from '../../constants/Stations';
import { useAppTheme } from '../../hooks/useAppTheme';
import { Glass, GlassBackdrop, GlassButton } from '../../components/glass/Glass';
import { CompletedSessionReceipt, SessionStartMethod, useCharging } from '../../context/ChargingContext';
import { useWallet } from '../../context/WalletContext';
import { SessionReceiptModal } from '../../components/SessionReceiptModal';
import { SessionStartPill } from '../../components/SessionStartBadge';
import { buildFallbackSessionCurve, ChargingCurveChart } from '../../components/ChargingCurveChart';
import { formatRupees } from '../../utils/pulse';

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Receipt (Liquid Glass): session complete, total paid, tax invoice, and Power/Time charging curve. */
export default function PaymentScreen({ route, navigation }: any) {
    const { colors, isDark } = useAppTheme();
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
    const txnId = receipt?.transactionId ?? 'TXN-8F2K-41A9';
    const energyCharges = receipt?.energyCost ?? Number((cost / 1.18).toFixed(2));
    const cgst = receipt?.cgstAmount ?? Number(((cost - energyCharges) / 2).toFixed(2));
    const sgst = receipt?.sgstAmount ?? Number(((cost - energyCharges) / 2).toFixed(2));
    const rate = totalEnergy > 0 ? energyCharges / totalEnergy : 0;
    const startMethod: SessionStartMethod = receipt?.startMethod ?? route.params?.startMethod ?? 'Mobile App';
    const avgKw = receipt?.avgPowerKw ?? 48;
    const maxKw = receipt?.maxPowerKw ?? Math.max(receipt?.peakPowerKw ?? 0, avgKw > 0 ? Math.round(avgKw * 1.4) : 120);
    const peakKw = receipt?.peakPowerKw ?? maxKw;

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
            <GlassBackdrop />
            <View style={[styles.closeWrap, { top: insets.top + 8 }]} pointerEvents="box-none">
                <GlassButton label="Download receipt" size={44} onPress={() => setShowFull(true)}>
                    <Download size={20} color={colors.text} strokeWidth={2.2} />
                </GlassButton>
                <GlassButton label="Close" size={44} onPress={() => navigation.navigate('Main', { screen: 'Map' })}>
                    <X size={20} color={colors.text} strokeWidth={2.5} />
                </GlassButton>
            </View>
            <ScrollView
                contentContainerStyle={{ paddingTop: insets.top + 36, paddingHorizontal: 16, paddingBottom: insets.bottom + 30 }}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.hero}>
                    <Glass radius={34} tint={isDark ? 'rgba(111,190,68,0.22)' : 'rgba(111,190,68,0.16)'} style={styles.halo}>
                        <CheckCircle2 size={32} color={colors.success} strokeWidth={2.2} />
                    </Glass>
                    <ThemedText style={[styles.title, { color: colors.text }]}>Session Complete</ThemedText>
                    <ThemedText style={[styles.sub, { color: colors.textMuted }]}>
                        {station.name} • {receipt?.chargerId ?? 'CP1233-01'}
                    </ThemedText>
                    <View style={styles.startPillWrap}>
                        <SessionStartPill method={startMethod} bg={colors.primarySoft} fg={colors.primary} />
                    </View>
                    <ThemedText style={[styles.totalLabel, { color: colors.textMuted }]}>Total paid (incl. of tax)</ThemedText>
                    <ThemedText style={[styles.total, { color: colors.text }]} adjustsFontSizeToFit numberOfLines={1}>
                        {formatRupees(cost, 2)}
                    </ThemedText>
                </View>

                <Glass radius={26} style={styles.invoice}>
                    <View style={styles.invHead}>
                        <ThemedText style={[styles.invTitle, { color: colors.text }]}>Tax invoice</ThemedText>
                        <View style={[styles.gst, { backgroundColor: isDark ? 'rgba(111,190,68,0.18)' : 'rgba(111,190,68,0.14)' }]}>
                            <ThemedText style={[styles.gstText, { color: colors.success }]}>GST compliant</ThemedText>
                        </View>
                    </View>

                    <View style={styles.line}>
                        <View>
                            <ThemedText style={[styles.lineMain, { color: colors.text }]}>Energy Charges</ThemedText>
                            <ThemedText style={[styles.lineSub, { color: colors.textMuted }]}>{totalEnergy.toFixed(1)} kWh × ₹{rate.toFixed(1)}</ThemedText>
                        </View>
                        <ThemedText style={[styles.lineVal, { color: colors.text }]}>{formatRupees(energyCharges, 2)}</ThemedText>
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
                        <ThemedText style={[styles.lineMain, { color: colors.text, fontFamily: FONT_FAMILIES.bold }]}>Total (incl. of tax)</ThemedText>
                        <ThemedText style={[styles.lineVal, { color: colors.text }]}>{formatRupees(cost, 2)}</ThemedText>
                    </View>
                    <View style={[styles.dash, { borderColor: colors.border }]} />
                    <View style={styles.lineRow}>
                        <ThemedText style={[styles.txnLabel, { color: colors.textMuted }]}>Transaction ID</ThemedText>
                        <ThemedText style={[styles.txnVal, { color: colors.text }]}>{txnId}</ThemedText>
                    </View>
                </Glass>

                {/* Session Graph Glass Card (matches live ChargingSessionScreen) */}
                <Glass radius={24} style={styles.graphCard}>
                    <View style={styles.graphHead}>
                        <View>
                            <ThemedText style={[styles.graphEyebrow, { color: colors.textMuted }]}>Session graph</ThemedText>
                            <View style={styles.graphValRow}>
                                <ThemedText style={[styles.graphBig, { color: colors.success }]}>+{gained}%</ThemedText>
                                <ThemedText style={[styles.graphRangeText, { color: colors.textMuted }]}>
                                    {startSoc}% to {endSoc}%
                                </ThemedText>
                            </View>
                        </View>
                        <View style={[styles.seg, { backgroundColor: isDark ? 'rgba(118,118,128,0.24)' : 'rgba(19,27,65,0.08)' }]}>
                            {(['speed', 'time'] as const).map((m) => (
                                <Pressable
                                    key={m}
                                    accessibilityRole="tab"
                                    accessibilityState={{ selected: chartMode === m }}
                                    onPress={() => {
                                        tap();
                                        setChartMode(m);
                                    }}
                                    style={[
                                        styles.segItem,
                                        chartMode === m && { backgroundColor: isDark ? colors.primaryStrong : colors.primary },
                                    ]}
                                >
                                    <ThemedText style={[styles.segText, { color: chartMode === m ? '#FFFFFF' : colors.textMuted }]}>
                                        {m === 'speed' ? 'By battery' : 'By time'}
                                    </ThemedText>
                                </Pressable>
                            ))}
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
                            {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.65)',
                                borderColor: colors.border,
                            },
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
                </Glass>

                <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Main', { screen: 'Map' })} style={({ pressed }) => [styles.full, { opacity: pressed ? 0.85 : 1 }]}>
                    <Glass radius={26} interactive tint={colors.primaryStrong} style={styles.actionBtn}>
                        <ThemedText style={[styles.actionText, { color: '#FFFFFF' }]}>Return to Map</ThemedText>
                    </Glass>
                </Pressable>

                <Pressable accessibilityRole="button" onPress={report} style={styles.report}>
                    <Flag size={16} color={ticket ? colors.warning : colors.textMuted} />
                    <ThemedText style={[styles.reportText, { color: ticket ? colors.warning : colors.textMuted }]}>
                        {ticket ? `Dispute ${ticket} raised · reply within 24h` : 'Something wrong? Report a problem'}
                    </ThemedText>
                </Pressable>
            </ScrollView>

            <SessionReceiptModal visible={showFull} receipt={receipt ?? null} onClose={() => setShowFull(false)} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    closeWrap: { position: 'absolute', right: 16, zIndex: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
    hero: { alignItems: 'center' },
    halo: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 34, lineHeight: 41, fontWeight: '800', letterSpacing: -0.6, marginTop: 14 },
    sub: { fontFamily: FONT_FAMILIES.medium, fontSize: 14, marginTop: 4 },
    startPillWrap: { marginTop: 10 },
    totalLabel: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 14, marginTop: 14 },
    total: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 44, lineHeight: 52, letterSpacing: -1.4, marginTop: 2.0, maxWidth: '100%' },
    invoice: { padding: 18, marginTop: 18 },
    invHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    invTitle: { fontFamily: FONT_FAMILIES.bold, fontSize: 17 },
    gst: { height: 28, paddingHorizontal: 12, borderRadius: 14, justifyContent: 'center' },
    gstText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12 },
    line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
    lineRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
    lineMain: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 15 },
    lineSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, marginTop: 2.0 },
    lineVal: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    dash: { borderBottomWidth: StyleSheet.hairlineWidth, opacity: 0.7 },
    txnLabel: { fontFamily: FONT_FAMILIES.medium, fontSize: 14 },
    txnVal: { fontFamily: FONT_FAMILIES.bold, fontSize: 13.5 },
    graphCard: { padding: 16, marginTop: 14 },
    graphHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4 },
    graphEyebrow: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 13 },
    graphValRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 2 },
    graphBig: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
    graphRangeText: { fontFamily: FONT_FAMILIES.bold, fontSize: 13.5 },
    seg: { flexDirection: 'row', borderRadius: 11, padding: 3 },
    segItem: { height: 30, paddingHorizontal: 10, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    segText: { fontFamily: FONT_FAMILIES.bold, fontSize: 11.5, fontWeight: '700' },
    graphMetaStrip: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 7, marginTop: 8 },
    graphMetaText: { flex: 1, fontFamily: FONT_FAMILIES.bold, fontSize: 12 },
    graphMetaTime: { fontFamily: FONT_FAMILIES.medium, fontSize: 11.5 },
    actionBtn: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    full: { marginTop: 16 },
    actionText: { fontFamily: FONT_FAMILIES.bold, fontSize: 16 },
    report: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, marginTop: 8 },
    reportText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 13.5 },
});
