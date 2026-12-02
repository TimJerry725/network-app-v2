import React, { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, TextInputInstance, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Car, Check, ChevronDown, Minus, Plus } from 'lucide-react-native';
import { AuthShell, NeobrutAuthButton } from '../../components/auth/AuthShell';
import { CredCard } from '../../components/CredCard';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { ConnectorStandard, useVehicles, Vehicle } from '../../context/VehicleContext';
import { FONT_FAMILIES, RADIUS } from '../../constants/Tokens';

type CatalogEntry = {
    models: Record<string, { defaultBattery: number; defaultDcRate: number; defaultRange: number; connector: ConnectorStandard }>;
};

const EV_CATALOG: Record<string, CatalogEntry> = {
    Tata: {
        models: {
            'Nexon EV LR': { defaultBattery: 40.5, defaultDcRate: 50, defaultRange: 465, connector: 'CCS2' },
            'Punch EV LR': { defaultBattery: 35, defaultDcRate: 50, defaultRange: 421, connector: 'CCS2' },
            'Curvv EV': { defaultBattery: 55, defaultDcRate: 70, defaultRange: 585, connector: 'CCS2' },
        },
    },
    MG: {
        models: {
            'ZS EV': { defaultBattery: 50.3, defaultDcRate: 76, defaultRange: 461, connector: 'CCS2' },
            'Windsor EV': { defaultBattery: 38, defaultDcRate: 45, defaultRange: 331, connector: 'CCS2' },
            'Comet EV': { defaultBattery: 17.3, defaultDcRate: 7.4, defaultRange: 230, connector: 'Type 2' },
        },
    },
    Mahindra: {
        models: {
            'XUV400 Pro': { defaultBattery: 39.4, defaultDcRate: 50, defaultRange: 456, connector: 'CCS2' },
            'BE 6': { defaultBattery: 79, defaultDcRate: 175, defaultRange: 682, connector: 'CCS2' },
        },
    },
    Hyundai: {
        models: {
            'Creta Electric': { defaultBattery: 51.4, defaultDcRate: 50, defaultRange: 473, connector: 'CCS2' },
            'Ioniq 5': { defaultBattery: 72.6, defaultDcRate: 220, defaultRange: 631, connector: 'CCS2' },
        },
    },
    BYD: {
        models: {
            'Atto 3': { defaultBattery: 60.5, defaultDcRate: 88, defaultRange: 521, connector: 'CCS2' },
            Seal: { defaultBattery: 82.5, defaultDcRate: 150, defaultRange: 650, connector: 'CCS2' },
        },
    },
};

const MAKES = Object.keys(EV_CATALOG);
const RANGE_PRESETS = [250, 350, 450, 550, 650] as const;
const PARTS = [
    { key: 'state', placeholder: 'TN', len: 2, letters: true },
    { key: 'district', placeholder: '38', len: 2, letters: false },
    { key: 'series', placeholder: 'BZ', len: 2, letters: true },
    { key: 'number', placeholder: '7927', len: 4, letters: false },
] as const;

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Step 4: add your car (Neobrutalist / CRED style). */
export default function AddVehicleScreen({ navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const { addVehicle, selectVehicle } = useVehicles();

    const [make, setMake] = useState('Tata');
    const [model, setModel] = useState('Nexon EV LR');
    const [range, setRange] = useState(465);
    const [openMenu, setOpenMenu] = useState<'make' | 'model' | null>(null);
    const [temp, setTemp] = useState(false);
    const [tempReg, setTempReg] = useState('');
    const [parts, setParts] = useState({ state: 'TN', district: '38', series: 'BZ', number: '7927' });
    const [isDefault, setIsDefault] = useState(true);
    const refs = useRef<(TextInputInstance | null)[]>([]);

    const models = make ? Object.keys(EV_CATALOG[make]?.models ?? {}) : [];
    const cat = make && model ? EV_CATALOG[make]?.models[model] : undefined;
    const baseBorder = isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)';

    const pickMake = (m: string) => {
        tap();
        setMake(m);
        const first = Object.keys(EV_CATALOG[m]?.models ?? {})[0] ?? '';
        setModel(first);
        if (first && EV_CATALOG[m]?.models[first]) {
            setRange(EV_CATALOG[m].models[first].defaultRange);
        }
        setOpenMenu(null);
    };

    const setPart = (i: number, raw: string) => {
        const p = PARTS[i];
        const cleaned = p.letters ? raw.replace(/[^A-Za-z]/g, '').toUpperCase() : raw.replace(/[^0-9]/g, '');
        const nextVal = cleaned.slice(0, p.len);
        setParts((prev) => ({ ...prev, [p.key]: nextVal }));
        if (nextVal.length === p.len && i < PARTS.length - 1) refs.current[i + 1]?.focus();
    };

    const reg = temp ? tempReg.trim().toUpperCase() : `${parts.state} ${parts.district} ${parts.series} ${parts.number}`.trim();
    const regOk = temp ? reg.length >= 4 : parts.state.length === 2 && parts.district.length === 2 && parts.series.length >= 1 && parts.number.length === 4;
    const valid = !!make && !!model && regOk;

    const finish = () => {
        if (!valid || !cat) return;
        const v: Vehicle = {
            id: `veh-${Date.now()}`,
            nickname: model,
            make,
            model,
            year: String(new Date().getFullYear()),
            registrationNumber: reg,
            connectorType: cat.connector,
            batteryCapacity: cat.defaultBattery,
            maxDcRateKw: cat.defaultDcRate,
            currentBattery: 45,
            estRangeKm: range,
            chargeTarget: 80,
            autochargeEnabled: true,
            vidTag: `VID-${make.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
            perks: [],
        };
        addVehicle(v);
        if (isDefault) selectVehicle(v.id);
        navigation.reset({ index: 0, routes: [{ name: 'Main', params: { screen: 'Map', params: { showGracePeriod: true } } }] });
    };

    return (
        <AuthShell
            step={4}
            eyebrow="GARAGE SETUP"
            title="Add your car"
            subtitle="Pick your model so we only show compatible chargers."
            onBack={() => navigation.goBack()}
            footer={<NeobrutAuthButton title="FINISH" icon={<Check size={18} color={colors.background} strokeWidth={3} />} onPress={finish} disabled={!valid} />}
        >
            <CredCard variant="neon" style={styles.heroCard}>
                <View style={[styles.heroIconBadge, { backgroundColor: colors.text }]}>
                    <Car size={30} color={colors.background} />
                </View>
                <View style={styles.heroMeta}>
                    <ThemedText style={[styles.heroMake, { color: colors.textMuted }]}>{make.toUpperCase()}</ThemedText>
                    <ThemedText style={[styles.heroModel, { color: colors.text }]}>{model || 'Select your EV'}</ThemedText>
                </View>
            </CredCard>

            {cat ? (
                <View style={styles.specsRow}>
                    {[
                        ['BATTERY', `${cat.defaultBattery} kWh`],
                        ['MAX DC', `${cat.defaultDcRate} kW`],
                        ['RANGE', `${range} km`],
                    ].map(([l, v]) => (
                        <CredCard key={l} style={styles.specCard}>
                            <ThemedText style={[styles.specLabel, { color: colors.textMuted }]}>{l}</ThemedText>
                            <ThemedText style={[styles.specVal, { color: colors.text }]}>{v}</ThemedText>
                        </CredCard>
                    ))}
                </View>
            ) : null}

            <CredCard>
                <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>VEHICLE MODEL</ThemedText>
                <Pressable
                    accessibilityRole="button"
                    onPress={() => setOpenMenu((m) => (m === 'make' ? null : 'make'))}
                    style={[styles.select, { backgroundColor: colors.inputBackground, borderColor: openMenu === 'make' ? colors.text : baseBorder }]}
                >
                    <ThemedText style={[styles.selectText, { color: colors.text }]}>{make || 'Select manufacturer'}</ThemedText>
                    <ChevronDown size={18} color={colors.textMuted} />
                </Pressable>
                {openMenu === 'make' ? (
                    <View style={[styles.menu, { backgroundColor: colors.inputBackground, borderColor: baseBorder }]}>
                        {MAKES.map((m) => (
                            <Pressable key={m} onPress={() => pickMake(m)} style={styles.option}>
                                <ThemedText style={[styles.optionText, { color: colors.text }]}>{m}</ThemedText>
                                {m === make ? <Check size={16} color={colors.text} /> : null}
                            </Pressable>
                        ))}
                    </View>
                ) : null}

                <Pressable
                    accessibilityRole="button"
                    onPress={() => setOpenMenu((m) => (m === 'model' ? null : 'model'))}
                    style={[styles.select, { marginTop: 10, backgroundColor: colors.inputBackground, borderColor: openMenu === 'model' ? colors.text : baseBorder }]}
                >
                    <ThemedText style={[styles.selectText, { color: colors.text }]}>{model || 'Select model'}</ThemedText>
                    <ChevronDown size={18} color={colors.textMuted} />
                </Pressable>
                {openMenu === 'model' ? (
                    <View style={[styles.menu, { backgroundColor: colors.inputBackground, borderColor: baseBorder }]}>
                        <ScrollView style={{ maxHeight: 180 }} nestedScrollEnabled>
                            {models.map((m) => (
                                <Pressable
                                    key={m}
                                    onPress={() => {
                                        tap();
                                        setModel(m);
                                        if (EV_CATALOG[make]?.models[m]) setRange(EV_CATALOG[make].models[m].defaultRange);
                                        setOpenMenu(null);
                                    }}
                                    style={styles.option}
                                >
                                    <ThemedText style={[styles.optionText, { color: colors.text }]}>{m}</ThemedText>
                                    {m === model ? <Check size={16} color={colors.text} /> : null}
                                </Pressable>
                            ))}
                        </ScrollView>
                    </View>
                ) : null}
            </CredCard>

            <CredCard>
                <View style={styles.rangeHead}>
                    <View>
                        <ThemedText style={[styles.sectionLabel, { color: colors.textMuted, marginBottom: 2 }]}>ESTIMATED RANGE</ThemedText>
                        <ThemedText style={[styles.rangeBig, { color: colors.text }]}>{range} km</ThemedText>
                    </View>
                    <View style={styles.stepperRow}>
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => { tap(); setRange((r) => Math.max(100, r - 10)); }}
                            style={[styles.stepBtn, { backgroundColor: colors.inputBackground, borderColor: baseBorder }]}
                        >
                            <Minus size={16} color={colors.text} />
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => { tap(); setRange((r) => Math.min(700, r + 10)); }}
                            style={[styles.stepBtn, { backgroundColor: colors.text, borderColor: colors.text }]}
                        >
                            <Plus size={16} color={colors.background} />
                        </Pressable>
                    </View>
                </View>

                <View style={styles.presetRow}>
                    {RANGE_PRESETS.map((p) => {
                        const active = range === p;
                        return (
                            <Pressable
                                key={p}
                                onPress={() => { tap(); setRange(p); }}
                                style={[
                                    styles.presetChip,
                                    {
                                        backgroundColor: active ? colors.text : colors.inputBackground,
                                        borderColor: active ? colors.text : baseBorder,
                                    },
                                ]}
                            >
                                <ThemedText style={[styles.presetText, { color: active ? colors.background : colors.textMuted }]}>{p}</ThemedText>
                            </Pressable>
                        );
                    })}
                </View>

                <ThemedText style={[styles.sectionLabel, { color: colors.textMuted, marginTop: 16 }]}>REGISTRATION NUMBER</ThemedText>
                {temp ? (
                    <TextInput
                        value={tempReg}
                        onChangeText={(t) => setTempReg(t.toUpperCase())}
                        placeholder="Enter registration number"
                        placeholderTextColor={colors.textSoft}
                        autoCapitalize="characters"
                        style={[styles.tempInput, { color: colors.text, backgroundColor: colors.inputBackground, borderColor: baseBorder }]}
                    />
                ) : (
                    <View style={[styles.plate, { backgroundColor: colors.inputBackground, borderColor: baseBorder }]}>
                        <View style={styles.plateStripe}>
                            <ThemedText style={styles.plateStripeText}>IND</ThemedText>
                        </View>
                        {PARTS.map((p, i) => (
                            <TextInput
                                key={p.key}
                                ref={(r) => { refs.current[i] = r; }}
                                value={parts[p.key]}
                                onChangeText={(t) => setPart(i, t)}
                                onKeyPress={({ nativeEvent }) => {
                                    if (nativeEvent.key === 'Backspace' && parts[p.key].length === 0 && i > 0) refs.current[i - 1]?.focus();
                                }}
                                placeholder={p.placeholder}
                                placeholderTextColor={colors.textSoft}
                                autoCapitalize="characters"
                                keyboardType={p.letters ? 'default' : 'number-pad'}
                                maxLength={p.len}
                                textAlign="center"
                                style={[styles.plateInput, { flex: p.len === 4 ? 1.6 : 1, color: colors.text }]}
                            />
                        ))}
                    </View>
                )}

                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: temp }} onPress={() => { tap(); setTemp((t) => !t); }} style={styles.tempRow}>
                    <View style={[styles.box, { borderColor: baseBorder, backgroundColor: temp ? colors.text : 'transparent' }]}>
                        {temp ? <Check size={13} color={colors.background} strokeWidth={3} /> : null}
                    </View>
                    <ThemedText style={[styles.tempText, { color: colors.textMuted }]}>Temporary or Bharat (BH) registration</ThemedText>
                </Pressable>
            </CredCard>

            <CredCard>
                <Pressable accessibilityRole="switch" accessibilityState={{ checked: isDefault }} onPress={() => { tap(); setIsDefault((d) => !d); }} style={styles.defaultRow}>
                    <View style={{ flex: 1 }}>
                        <ThemedText style={[styles.defaultText, { color: colors.text }]}>Make this my default car</ThemedText>
                        <ThemedText style={[styles.defaultSub, { color: colors.textMuted }]}>Used to match chargers and plan trips</ThemedText>
                    </View>
                    <View style={[styles.toggle, { backgroundColor: isDefault ? colors.text : colors.surfaceMuted }]}>
                        <View style={[styles.knob, { backgroundColor: isDefault ? colors.background : '#FFFFFF', transform: [{ translateX: isDefault ? 20 : 0 }] }]} />
                    </View>
                </Pressable>
            </CredCard>
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    heroCard: { alignItems: 'center', paddingVertical: 18 },
    heroIconBadge: { width: 60, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    heroMeta: { alignItems: 'center', marginTop: 10 },
    heroMake: { fontFamily: FONT_FAMILIES.bold, fontSize: 11, letterSpacing: 1.2 },
    heroModel: { fontFamily: FONT_FAMILIES.serifHeading, fontSize: 22, fontWeight: '800', marginTop: 2 },
    specsRow: { flexDirection: 'row', gap: 8 },
    specCard: { flex: 1, padding: 12, alignItems: 'center' },
    specLabel: { fontFamily: FONT_FAMILIES.bold, fontSize: 10, letterSpacing: 0.8 },
    specVal: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 15, marginTop: 4 },
    sectionLabel: { fontFamily: FONT_FAMILIES.bold, fontSize: 11, letterSpacing: 1.0, marginBottom: 10 },
    select: { height: 50, borderRadius: RADIUS.input, borderWidth: 1.5, borderBottomWidth: 2.5, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    selectText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 15 },
    menu: { marginTop: 6, borderRadius: RADIUS.input, borderWidth: 1, overflow: 'hidden' },
    option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, minHeight: 44 },
    optionText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 14.5 },
    rangeHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    rangeBig: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 24 },
    stepperRow: { flexDirection: 'row', gap: 8 },
    stepBtn: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, borderBottomWidth: 2, alignItems: 'center', justifyContent: 'center' },
    presetRow: { flexDirection: 'row', gap: 6, marginTop: 12 },
    presetChip: { flex: 1, height: 34, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    presetText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5 },
    tempInput: { height: 52, borderRadius: RADIUS.input, borderWidth: 1.5, borderBottomWidth: 2.5, paddingHorizontal: 14, fontFamily: FONT_FAMILIES.semiBold, fontSize: 16 },
    plate: { flexDirection: 'row', alignItems: 'center', height: 52, borderRadius: RADIUS.input, borderWidth: 1.5, borderBottomWidth: 2.5, overflow: 'hidden' },
    plateStripe: { width: 28, height: '100%', backgroundColor: '#1F3FBF', alignItems: 'center', justifyContent: 'center' },
    plateStripeText: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 9, color: '#FFFFFF', transform: [{ rotate: '-90deg' }], width: 40, textAlign: 'center' },
    plateInput: { height: '100%', fontFamily: FONT_FAMILIES.extraBold, fontSize: 18, letterSpacing: 1 },
    tempRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
    box: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
    tempText: { fontFamily: FONT_FAMILIES.sansMedium, fontSize: 13 },
    defaultRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    defaultText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    defaultSub: { fontFamily: FONT_FAMILIES.sansMedium, fontSize: 12.5, marginTop: 2 },
    toggle: { width: 48, height: 28, borderRadius: 14, padding: 4, justifyContent: 'center' },
    knob: { width: 22, height: 22, borderRadius: 11 },
});
