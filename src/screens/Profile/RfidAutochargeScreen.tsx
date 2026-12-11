import React, { useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { CreditCard, Trash2, X, Zap } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { TextInput } from '../../components/ThemedTextInput';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { useAppTheme } from '../../hooks/useAppTheme';
import { RfidCard, useVehicles, Vehicle } from '../../context/VehicleContext';
import { ScreenTitle, flat } from '../../components/flat/FlatKit';
import { Segmented } from '../../components/stack/StackKit';
import { Glass, GlassBackdrop, GlassButton } from '../../components/glass/Glass';

type TabKey = 'rfids' | 'autocharge';

function tap(style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) {
    if (Platform.OS !== 'web') Haptics.impactAsync(style).catch(() => {});
}

function GlassSwitch({
    value,
    onToggle,
    label,
    activeColor,
}: {
    value: boolean;
    onToggle: () => void;
    label: string;
    activeColor: string;
}) {
    return (
        <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: value }}
            accessibilityLabel={label}
            hitSlop={8}
            onPress={() => {
                tap();
                onToggle();
            }}
            style={[
                styles.switchTrack,
                { backgroundColor: value ? activeColor : 'rgba(118,118,128,0.34)' },
            ]}
        >
            <View
                style={[
                    styles.switchThumb,
                    { transform: [{ translateX: value ? 20 : 0 }] },
                ]}
            />
        </Pressable>
    );
}

export default function RfidAutochargeScreen({ navigation, route }: any) {
    const { colors, isDark } = useAppTheme();
    const insets = useSafeAreaInsets();
    const {
        rfidCards,
        toggleRfidCard,
        addRfidCard,
        vehicles,
        toggleVehicleAutocharge,
        requestVehicleAutocharge,
        removeVehicleAutocharge,
    } = useVehicles();

    const initialTab: TabKey = route?.params?.tab === 'autocharge' ? 'autocharge' : 'rfids';
    const [tab, setTab] = useState<TabKey>(initialTab);
    const [buyModalOpen, setBuyModalOpen] = useState(false);
    const [newTagDraft, setNewTagDraft] = useState('');

    const primaryTint = isDark ? colors.primaryStrong : colors.primary;

    const getAutochargeStatus = (v: Vehicle) => {
        if (v.autochargeStatus) return v.autochargeStatus;
        return v.autochargeEnabled ? 'enrolled' : 'none';
    };

    const handleOpenBuyModal = () => {
        tap();
        const suffix = String(Math.floor(1000 + Math.random() * 9000));
        setNewTagDraft(`IRIS-RFID-${suffix}`);
        setBuyModalOpen(true);
    };

    const handleConfirmAddRfid = () => {
        const clean = newTagDraft.trim().toUpperCase();
        if (clean.length < 4) {
            Alert.alert('Invalid RFID ID', 'Enter a valid RFID card number (at least 4 characters).');
            return;
        }
        tap(Haptics.ImpactFeedbackStyle.Medium);
        addRfidCard(clean);
        setBuyModalOpen(false);
    };

    const handleRemoveAutocharge = (v: Vehicle) => {
        tap();
        Alert.alert(
            'Remove Autocharge?',
            `Disable and unlink Autocharge from ${v.make} ${v.model} (${v.registrationNumber})?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Remove',
                    style: 'destructive',
                    onPress: () => {
                        tap(Haptics.ImpactFeedbackStyle.Medium);
                        removeVehicleAutocharge(v.id);
                    },
                },
            ]
        );
    };

    return (
        <View style={[flat.screen, { backgroundColor: colors.background }]}>
            <GlassBackdrop />
            <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 16 }}>
                <ScreenTitle
                    title="RFID and Autocharge"
                    onBack={() =>
                        navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Profile')
                    }
                />
                <View style={styles.tabWrap}>
                    <Segmented
                        options={[
                            { value: 'rfids', label: 'My RFIDs' },
                            { value: 'autocharge', label: 'Autocharge' },
                        ]}
                        value={tab}
                        onChange={setTab}
                    />
                </View>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingBottom: tab === 'rfids' ? insets.bottom + 96 : insets.bottom + 24 },
                ]}
                showsVerticalScrollIndicator={false}
            >
                {tab === 'rfids' ? (
                    rfidCards.length === 0 ? (
                        <Glass radius={22} style={styles.emptyCard}>
                            <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
                                <CreditCard size={24} color={colors.primary} />
                            </View>
                            <ThemedText style={[styles.emptyTitle, { color: colors.text }]}>No RFID cards linked</ThemedText>
                            <ThemedText style={[flat.caption, { color: colors.textMuted, textAlign: 'center' }]}>
                                Tap Buy new RFID below to order or link an Iris RFID card.
                            </ThemedText>
                        </Glass>
                    ) : (
                        <View style={styles.cardList}>
                            {rfidCards.map((card: RfidCard) => (
                                <Glass key={card.id} radius={22} style={styles.itemCard}>
                                    <View style={styles.itemRow}>
                                        <View style={styles.itemInfo}>
                                            <ThemedText style={[styles.itemTitle, { color: colors.text }]} numberOfLines={1}>
                                                RFID: {card.tag}
                                            </ThemedText>
                                            <ThemedText
                                                style={[
                                                    styles.statusText,
                                                    { color: card.active ? colors.success : colors.error },
                                                ]}
                                            >
                                                {card.active ? 'Active' : 'Inactive'}
                                            </ThemedText>
                                        </View>
                                        <GlassSwitch
                                            value={card.active}
                                            onToggle={() => toggleRfidCard(card.id)}
                                            label={`Toggle RFID ${card.tag}`}
                                            activeColor={primaryTint}
                                        />
                                    </View>
                                </Glass>
                            ))}
                        </View>
                    )
                ) : vehicles.length === 0 ? (
                    <Glass radius={22} style={styles.emptyCard}>
                        <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
                            <Zap size={24} color={colors.primary} />
                        </View>
                        <ThemedText style={[styles.emptyTitle, { color: colors.text }]}>No vehicles added</ThemedText>
                        <ThemedText style={[flat.caption, { color: colors.textMuted, textAlign: 'center' }]}>
                            Add a vehicle in your garage to enable plug & charge.
                        </ThemedText>
                    </Glass>
                ) : (
                    <View style={styles.cardList}>
                        {vehicles.map((v: Vehicle) => {
                            const status = getAutochargeStatus(v);
                            const enrolled = status === 'enrolled';
                            const requested = status === 'requested';

                            const statusLabel = enrolled
                                ? v.autochargeEnabled
                                    ? 'Active'
                                    : 'Inactive'
                                : requested
                                ? 'Requested'
                                : 'Not enabled';
                            const statusColor = enrolled
                                ? v.autochargeEnabled
                                    ? colors.success
                                    : colors.error
                                : requested
                                ? colors.primary
                                : colors.textMuted;

                            return (
                                <Glass key={v.id} radius={22} style={styles.itemCard}>
                                    <View style={styles.itemRow}>
                                        <View style={styles.itemInfo}>
                                            <ThemedText style={[styles.itemTitle, { color: colors.text }]} numberOfLines={1}>
                                                {v.make} {v.model}
                                            </ThemedText>
                                            <ThemedText style={[styles.regText, { color: colors.textMuted }]} numberOfLines={1}>
                                                {v.registrationNumber}
                                            </ThemedText>
                                            <ThemedText style={[styles.statusText, { color: statusColor }]}>
                                                {statusLabel}
                                            </ThemedText>
                                        </View>

                                        {enrolled ? (
                                            <View style={styles.enrolledActions}>
                                                <GlassSwitch
                                                    value={v.autochargeEnabled}
                                                    onToggle={() => toggleVehicleAutocharge(v.id)}
                                                    label={`Toggle Autocharge for ${v.make} ${v.model}`}
                                                    activeColor={primaryTint}
                                                />
                                                <GlassButton
                                                    label={`Remove Autocharge for ${v.make} ${v.model}`}
                                                    size={36}
                                                    onPress={() => handleRemoveAutocharge(v)}
                                                >
                                                    <Trash2 size={17} color={colors.textMuted} />
                                                </GlassButton>
                                            </View>
                                        ) : requested ? (
                                            <Glass
                                                radius={12}
                                                tint={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(148,163,184,0.22)'}
                                                style={styles.actionBtn}
                                            >
                                                <ThemedText style={[styles.requestedText, { color: colors.textSoft }]}>
                                                    Requested
                                                </ThemedText>
                                            </Glass>
                                        ) : (
                                            <Pressable
                                                accessibilityRole="button"
                                                accessibilityLabel={`Request Autocharge for ${v.make} ${v.model}`}
                                                onPress={() => {
                                                    tap(Haptics.ImpactFeedbackStyle.Medium);
                                                    requestVehicleAutocharge(v.id);
                                                }}
                                                style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}
                                            >
                                                <Glass radius={12} interactive tint={primaryTint} style={styles.actionBtn}>
                                                    <ThemedText style={styles.requestBtnText}>Request Autocharge</ThemedText>
                                                </Glass>
                                            </Pressable>
                                        )}
                                    </View>
                                </Glass>
                            );
                        })}
                    </View>
                )}
            </ScrollView>

            {tab === 'rfids' ? (
                <View style={[styles.footerBar, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Buy new RFID"
                        onPress={handleOpenBuyModal}
                        style={({ pressed }) => [{ opacity: pressed ? 0.88 : 1 }]}
                    >
                        <Glass radius={18} interactive tint={primaryTint} style={styles.buyBtn}>
                            <ThemedText style={styles.buyBtnText}>Buy new RFID</ThemedText>
                        </Glass>
                    </Pressable>
                </View>
            ) : null}

            <Modal visible={buyModalOpen} transparent animationType="slide" onRequestClose={() => setBuyModalOpen(false)}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setBuyModalOpen(false)} />
                    <Glass radius={30} style={[styles.sheet, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
                        <View style={styles.sheetHead}>
                            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Buy or link RFID</ThemedText>
                            <GlassButton label="Close" size={36} onPress={() => setBuyModalOpen(false)}>
                                <X size={18} color={colors.text} />
                            </GlassButton>
                        </View>
                        <ThemedText style={[flat.caption, { color: colors.textMuted, marginBottom: 12 }]}>
                            Enter an existing Iris RFID card ID or confirm the generated card ID for a new order.
                        </ThemedText>
                        <View
                            style={[
                                styles.inputWrap,
                                {
                                    backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.78)',
                                    borderColor: colors.border,
                                },
                            ]}
                        >
                            <TextInput
                                value={newTagDraft}
                                onChangeText={setNewTagDraft}
                                placeholder="IRIS-RFID-8842"
                                placeholderTextColor={colors.textSoft}
                                autoCapitalize="characters"
                                returnKeyType="done"
                                onSubmitEditing={handleConfirmAddRfid}
                                style={[styles.input, { color: colors.text }]}
                                accessibilityLabel="RFID card ID"
                            />
                        </View>
                        <View style={styles.sheetActions}>
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => setBuyModalOpen(false)}
                                style={({ pressed }) => [styles.cancelBtn, { borderColor: colors.border, opacity: pressed ? 0.75 : 1 }]}
                            >
                                <ThemedText style={[styles.cancelText, { color: colors.text }]}>Cancel</ThemedText>
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                onPress={handleConfirmAddRfid}
                                style={({ pressed }) => [{ flex: 1, opacity: pressed ? 0.85 : 1 }]}
                            >
                                <Glass radius={16} interactive tint={primaryTint} style={styles.confirmBtn}>
                                    <ThemedText style={styles.confirmText}>Activate RFID</ThemedText>
                                </Glass>
                            </Pressable>
                        </View>
                    </Glass>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    tabWrap: {
        marginTop: 4,
        marginBottom: 16,
    },
    scrollContent: {
        paddingHorizontal: 16,
    },
    cardList: {
        gap: 14,
    },
    itemCard: {
        padding: 16,
    },
    itemRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    itemInfo: {
        flex: 1,
        minWidth: 0,
        gap: 4,
    },
    itemTitle: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 15.5,
        letterSpacing: -0.2,
    },
    regText: {
        fontFamily: FONT_FAMILIES.medium,
        fontSize: 13,
    },
    statusText: {
        fontFamily: FONT_FAMILIES.semiBold,
        fontSize: 13,
        marginTop: 2,
    },
    switchTrack: {
        width: 48,
        height: 28,
        borderRadius: 14,
        padding: 3,
        justifyContent: 'center',
    },
    switchThumb: {
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: '#FFFFFF',
    },
    enrolledActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    actionBtn: {
        height: 38,
        paddingHorizontal: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    requestBtnText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 13,
        color: '#FFFFFF',
    },
    requestedText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 13,
    },
    footerBar: {
        paddingHorizontal: 16,
        paddingTop: 12,
    },
    buyBtn: {
        height: 52,
        alignItems: 'center',
        justifyContent: 'center',
    },
    buyBtnText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 15.5,
        color: '#FFFFFF',
    },
    emptyCard: {
        alignItems: 'center',
        paddingVertical: 32,
        paddingHorizontal: 16,
        gap: 10,
    },
    emptyIcon: {
        width: 52,
        height: 52,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emptyTitle: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 16,
    },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, padding: 18 },
    sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
    sheetTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
    inputWrap: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
    input: { fontFamily: FONT_FAMILIES.bold, fontSize: 16, paddingVertical: 2 },
    sheetActions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
    cancelBtn: { height: 50, paddingHorizontal: 18, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    cancelText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    confirmBtn: { height: 50, alignItems: 'center', justifyContent: 'center' },
    confirmText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, color: '#FFFFFF' },
});
