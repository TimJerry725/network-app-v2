import React from 'react';
import {
    Alert,
    Linking,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Pencil, Moon, Sun, LifeBuoy, CreditCard, Heart, Wallet } from '../../components/sf/icons';
import { useAppTheme } from '../../hooks/useAppTheme';
import { ThemedText } from '../../components/ThemedText';
import { FONT_FAMILIES } from '../../constants/Tokens';
import { useVehicles } from '../../context/VehicleContext';
import { Divider, HeaderIcon, Row, ScreenTitle, flat } from '../../components/flat/FlatKit';
import { Glass, GlassBackdrop } from '../../components/glass/Glass';
import { formatRupees } from '../../utils/pulse';

export default function ProfileScreen() {
    const { colors, theme, setTheme } = useAppTheme();
    const { user, rfidCards, vehicles } = useVehicles();
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();

    const activeRfidCount = rfidCards.filter((card) => card.active).length;
    const activeAutochargeCount = vehicles.filter(
        (v) => (v.autochargeStatus ?? (v.autochargeEnabled ? 'enrolled' : 'none')) === 'enrolled' && v.autochargeEnabled
    ).length;

    const tap = () => {
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    };
    const callHelp = () =>
        Alert.alert('24/7 driver help', 'Charger fault, stuck gun, or payment issue? Talk to a person now.', [
            { text: 'Call 1800-419-4747', onPress: () => Linking.openURL('tel:18004194747').catch(() => {}) },
            { text: 'Not now', style: 'cancel' },
        ]);

    return (
        <View style={[flat.screen, { backgroundColor: colors.background }]}>
            <GlassBackdrop />
            <ScrollView contentContainerStyle={{ paddingTop: insets.top + 6, paddingHorizontal: 12, paddingBottom: insets.bottom + 96 }} showsVerticalScrollIndicator={false}>
                <ScreenTitle
                    title="Profile"
                    onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
                    right={
                        <HeaderIcon label="Edit profile" onPress={() => navigation.navigate('EditProfile', { tab: 'profile' })}>
                            <Pencil size={17} color={colors.text} />
                        </HeaderIcon>
                    }
                />

                {/* Who you are */}
                <Glass radius={24} style={styles.glassCard}>
                    <View style={styles.me}>
                        <View style={[styles.avatar, { backgroundColor: '#0B0B0F' }]}>
                            <ThemedText style={styles.avatarText}>{user.fullName.charAt(0)}</ThemedText>
                        </View>
                        <View style={{ flex: 1 }}>
                            <ThemedText style={[styles.name, { color: colors.text }]} numberOfLines={1}>{user.fullName}</ThemedText>
                            <ThemedText style={[flat.caption, { color: colors.textMuted }]} numberOfLines={1}>{user.phone}</ThemedText>
                            <ThemedText style={[flat.caption, { color: colors.textMuted }]} numberOfLines={1}>{user.email}</ThemedText>
                        </View>
                    </View>
                </Glass>

                {/* Dark mode (top), Favourites, RFID and Autocharge (below Favourites), Help, Wallet */}
                <View style={{ marginTop: 4 }}>
                    <Glass radius={24} style={styles.glassCardFlush}>
                        <Toggle
                            icon={theme === 'dark' ? <Moon size={16} color={colors.text} /> : <Sun size={16} color={colors.text} />}
                            title="Dark mode"
                            value={theme === 'dark'}
                            onToggle={() => {
                                tap();
                                setTheme(theme === 'dark' ? 'light' : 'dark');
                            }}
                        />
                        <Divider inset={56} />
                        <Row
                            icon={<Heart size={16} color={colors.text} />}
                            title="Favourites"
                            subtitle="Your favourite stations and trips"
                            onPress={() => navigation.navigate('Favorites')}
                            chevron
                        />
                        <Divider inset={56} />
                        <Row
                            icon={<CreditCard size={16} color={colors.text} />}
                            title="RFID and Autocharge"
                            subtitle={`${activeRfidCount} RFID active · ${activeAutochargeCount} Autocharge active`}
                            onPress={() => navigation.navigate('RfidAutocharge')}
                            chevron
                        />
                        <Divider inset={56} />
                        <Row icon={<LifeBuoy size={16} color={colors.text} />} title="Help" subtitle="24/7 driver helpline · 1800-419-4747" onPress={callHelp} chevron />
                        <Divider inset={56} />
                        <Row icon={<Wallet size={16} color={colors.text} />} title="Wallet" subtitle={formatRupees(user.walletBalance, 2)} onPress={() => navigation.navigate('Wallet')} chevron />
                    </Glass>
                </View>
            </ScrollView>
        </View>
    );
}

function Toggle({ icon, title, subtitle, value, onToggle }: { icon: React.ReactNode; title: string; subtitle?: string; value: boolean; onToggle: () => void }) {
    const { colors } = useAppTheme();
    return (
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={title} onPress={onToggle} style={styles.toggleRow}>
            <View style={[styles.rowIcon, { backgroundColor: colors.primarySoft }]}>{React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<any>, { color: colors.primary }) : icon}</View>
            <View style={{ flex: 1 }}>
                <ThemedText style={[styles.rowTitle, { color: colors.text }]}>{title}</ThemedText>
                {subtitle ? <ThemedText style={[flat.caption, { color: colors.textMuted }]}>{subtitle}</ThemedText> : null}
            </View>
            <View style={[styles.toggle, { backgroundColor: value ? colors.success : 'rgba(118,118,128,0.3)' }]}>
                <View style={[styles.knob, { backgroundColor: '#FFFFFF', transform: [{ translateX: value ? 20 : 0 }] }]} />
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    glassCard: { padding: 16, marginBottom: 12 },
    glassCardFlush: { marginBottom: 12 },
    me: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    avatar: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 24, color: '#FFFFFF' },
    name: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 24, letterSpacing: -0.6 },
    toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, minHeight: 56 },
    rowIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    rowTitle: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    toggle: { width: 48, height: 28, borderRadius: 14, padding: 4, justifyContent: 'center' },
    knob: { width: 22, height: 22, borderRadius: 11 },
});
