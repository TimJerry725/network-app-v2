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
import { Panel, ScreenTitle, flat } from '../../components/flat/FlatKit';
import { Segmented } from '../../components/stack/StackKit';

type TabKey = 'rfids' | 'autocharge';

function tap(style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) {
    if (Platform.OS !== 'web') Haptics.impactAsync(style).catch(() => {});
}

function BentoSwitch({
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

    const primaryBg = isDark ? colors.primaryStrong : colors.primary;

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
                        <Panel style={styles.emptyPanel}>
                            <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
                                <CreditCard size={24} color={colors.primary} />
                            </View>
                            <ThemedText style={[styles.emptyTitle, { color: colors.text }]}>No RFID cards linked</ThemedText>
                            <ThemedText style={[flat.caption, { color: colors.textMuted, textAlign: 'center' }]}>
                                Tap Buy new RFID below to order or link an Iris RFID card.
                            </ThemedText>
                        </Panel>
                    ) : (
                        <View style={styles.cardList}>
                            {rfidCards.map((card: RfidCard) => (
                                <Panel key={card.id} style={styles.itemCard}>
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
                                        <BentoSwitch
                                            value={card.active}
                                            onToggle={() => toggleRfidCard(card.id)}
                                            label={`Toggle RFID ${card.tag}`}
                                            activeColor={primaryBg}
                                        />
                                    </View>
                                </Panel>
                            ))}
                        </View>
                    )
                ) : vehicles.length === 0 ? (
                    <Panel style={styles.emptyPanel}>
                        <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
                            <Zap size={24} color={colors.primary} />
                        </View>
                        <ThemedText style={[styles.emptyTitle, { color: colors.text }]}>No vehicles added</ThemedText>
                        <ThemedText style={[flat.caption, { color: colors.textMuted, textAlign: 'center' }]}>
                            Add a vehicle in your garage to enable plug & charge.
                        </ThemedText>
                    </Panel>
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
                                <Panel key={v.id} style={styles.itemCard}>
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
                                                <BentoSwitch
                                                    value={v.autochargeEnabled}
                                                    onToggle={() => toggleVehicleAutocharge(v.id)}
                                                    label={`Toggle Autocharge for ${v.make} ${v.model}`}
                                                    activeColor={primaryBg}
                                                />
                                                <Pressable
                                                    accessibilityRole="button"
                                                    accessibilityLabel={`Remove Autocharge for ${v.make} ${v.model}`}
                                                    hitSlop={8}
                                                    onPress={() => handleRemoveAutocharge(v)}
                                                    style={({ pressed }) => [
                                                        styles.trashBtn,
                                                        {
                                                            backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)',
                                                            opacity: pressed ? 0.65 : 1,
                                                        },
                                                    ]}
                                                >
                                                    <Trash2 size={18} color={colors.textMuted} />
                                                </Pressable>
                                            </View>
                                        ) : requested ? (
                                            <View style={[styles.actionBtn, { backgroundColor: colors.surfaceMuted }]}>
                                                <ThemedText style={[styles.requestedText, { color: colors.textSoft }]}>
                                                    Requested
                                                </ThemedText>
                                            </View>
                                        ) : (
                                            <Pressable
                                                accessibilityRole="button"
                                                accessibilityLabel={`Request Autocharge for ${v.make} ${v.model}`}
                                                onPress={() => {
                                                    tap(Haptics.ImpactFeedbackStyle.Medium);
                                                    requestVehicleAutocharge(v.id);
                                                }}
                                                style={({ pressed }) => [
                                                    styles.actionBtn,
                                                    {
                                                        backgroundColor: primaryBg,
                                                        opacity: pressed ? 0.85 : 1,
                                                    },
                                                ]}
                                            >
                                                <ThemedText style={styles.requestBtnText}>Request Autocharge</ThemedText>
                                            </Pressable>
                                        )}
                                    </View>
                                </Panel>
                            );
                        })}
                    </View>
                )}
            </ScrollView>

            {tab === 'rfids' ? (
                <View
                    style={[
                        styles.footerBar,
                        {
                            backgroundColor: colors.background,
                            paddingBottom: Math.max(16, insets.bottom + 8),
                        },
                    ]}
                >
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Buy new RFID"
                        onPress={handleOpenBuyModal}
                        style={({ pressed }) => [
                            styles.buyBtn,
                            { backgroundColor: primaryBg, opacity: pressed ? 0.88 : 1 },
                        ]}
                    >
                        <ThemedText style={styles.buyBtnText}>Buy new RFID</ThemedText>
                    </Pressable>
                </View>
            ) : null}

            <Modal visible={buyModalOpen} transparent animationType="slide" onRequestClose={() => setBuyModalOpen(false)}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={() => setBuyModalOpen(false)} />
                    <View
                        style={[
                            styles.sheet,
                            {
                                backgroundColor: colors.surface,
                                borderTopColor: colors.border,
                                paddingBottom: Math.max(20, insets.bottom + 12),
                            },
                        ]}
                    >
                        <View style={styles.sheetHead}>
                            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Buy or link RFID</ThemedText>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Close"
                                onPress={() => setBuyModalOpen(false)}
                                style={[styles.sheetCloseBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
                            >
                                <X size={18} color={colors.text} />
                            </Pressable>
                        </View>
                        <ThemedText style={[flat.caption, { color: colors.textMuted, marginBottom: 12 }]}>
                            Enter an existing Iris RFID card ID or confirm the generated card ID for a new order.
                        </ThemedText>
                        <View style={[styles.inputWrap, { backgroundColor: colors.background, borderColor: colors.border }]}>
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
                                style={[styles.cancelBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
                            >
                                <ThemedText style={[styles.cancelText, { color: colors.text }]}>Cancel</ThemedText>
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                onPress={handleConfirmAddRfid}
                                style={[styles.confirmBtn, { backgroundColor: primaryBg }]}
                            >
                                <ThemedText style={styles.confirmText}>Activate RFID</ThemedText>
                            </Pressable>
                        </View>
                    </View>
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
        gap: 16,
    },
    itemCard: {
        padding: 16,
        borderRadius: 16,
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
        gap: 12,
    },
    trashBtn: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    actionBtn: {
        height: 38,
        paddingHorizontal: 14,
        borderRadius: 12,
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
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    buyBtnText: {
        fontFamily: FONT_FAMILIES.bold,
        fontSize: 15.5,
        color: '#FFFFFF',
    },
    emptyPanel: {
        alignItems: 'center',
        paddingVertical: 32,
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
    sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderTopWidth: 1, padding: 16 },
    sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
    sheetTitle: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, letterSpacing: -0.4 },
    sheetCloseBtn: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    inputWrap: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
    input: { fontFamily: FONT_FAMILIES.bold, fontSize: 16, paddingVertical: 2 },
    sheetActions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
    cancelBtn: { height: 50, paddingHorizontal: 18, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    cancelText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    confirmBtn: { flex: 1, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    confirmText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15, color: '#FFFFFF' },
});
