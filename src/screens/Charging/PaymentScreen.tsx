import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, CheckCircle2, BatteryCharging, Download, Flag } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { getStationById, MOCK_STATIONS, Station } from '../../constants/Stations';
import { useAppTheme } from '../../hooks/useAppTheme';
import { Glass, GlassBackdrop, GlassButton } from '../../components/glass/Glass';
import { CompletedSessionReceipt, useCharging } from '../../context/ChargingContext';
import { useWallet } from '../../context/WalletContext';
import { SessionReceiptModal } from '../../components/SessionReceiptModal';
import { SessionSocGraph } from '../../components/SessionSocGraph';
import { formatRupees } from '../../utils/pulse';

/** Receipt (iOS 27 design): session complete, total paid, tax invoice, impact tiles. */
export default function PaymentScreen({ route, navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { raiseDispute } = useWallet();
    const { latestReceipt } = useCharging();
    const [ticket, setTicket] = useState<string | null>(null);
    const [showFull, setShowFull] = useState(false);

    const receipt = (route.params?.receipt as CompletedSessionReceipt | undefined) ?? latestReceipt ?? undefined;
    const totalEnergy = Number(receipt?.energyDeliveredKwh ?? route.params?.totalEnergy ?? 18.6);
    const cost = Number(receipt?.totalAmountPaid ?? route.params?.cost ?? 362.14);
    const endSoc = receipt?.endSoc ?? route.params?.endingSoc ?? 80;
    const startSoc = receipt?.startSoc ?? 20;
    const station: Station = (route.params?.stationSnapshot as Station | undefined) ?? getStationById(route.params?.stationId) ?? MOCK_STATIONS[0];
    const txnId = receipt?.transactionId ?? 'TXN-8F2K-41A9';
    const energyCharges = receipt?.energyCost ?? Number((cost / 1.18).toFixed(2));
    const cgst = receipt?.cgstAmount ?? Number(((cost - energyCharges) / 2).toFixed(2));
    const sgst = receipt?.sgstAmount ?? Number(((cost - energyCharges) / 2).toFixed(2));
    const rate = totalEnergy > 0 ? energyCharges / totalEnergy : 0;

    const report = () => {
        if (ticket) return;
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
            <ScrollView contentContainerStyle={{ paddingTop: insets.top + 36, paddingHorizontal: 16, paddingBottom: insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
                <View style={styles.hero}>
                    <Glass radius={34} tint={isDark ? 'rgba(111,190,68,0.22)' : 'rgba(111,190,68,0.16)'} style={styles.halo}>
                        <CheckCircle2 size={32} color={colors.success} strokeWidth={2.2} />
                    </Glass>
                    <ThemedText style={[styles.title, { color: colors.text }]}>Session Complete</ThemedText>
                    <ThemedText style={[styles.sub, { color: colors.textMuted }]}>
                        {station.name} • {receipt?.chargerId ?? 'CP1233-01'}
                    </ThemedText>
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

                <Glass radius={24} tint={isDark ? 'rgba(46,69,176,0.22)' : 'rgba(39,58,146,0.10)'} style={styles.batteryTile}>
                    <View style={styles.batteryHeader}>
                        <View style={styles.batteryRow}>
                            <BatteryCharging size={20} color={colors.success} />
                            <ThemedText style={[styles.tileLabel, { color: colors.textMuted, marginTop: 0 }]}>Session graph</ThemedText>
                        </View>
                        <ThemedText style={[styles.tileVal, { color: colors.success }]}>
                            +{Math.max(0, Math.round(endSoc - startSoc))}%
                        </ThemedText>
                    </View>
                    <SessionSocGraph startSoc={startSoc} endSoc={endSoc} />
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
    totalLabel: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 14, marginTop: 16 },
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
    batteryTile: { padding: 16, marginTop: 12 },
    batteryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
    batteryRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    tileLabel: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 14 },
    tileVal: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 18, letterSpacing: -0.3 },
    actionBtn: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    full: { marginTop: 16 },
    actionText: { fontFamily: FONT_FAMILIES.bold, fontSize: 16 },
    report: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, marginTop: 8 },
    reportText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 13.5 },
});
