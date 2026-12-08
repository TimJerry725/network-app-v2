import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, InputAccessoryView, Keyboard, LayoutAnimation, Platform, Pressable, ScrollView, StyleSheet, TextInputInstance, View, useWindowDimensions } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { Check, ChevronDown, Minus, Plus, X } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, IosAuthButton, authStyles } from '../../components/auth/AuthShell';
import { Glass } from '../../components/glass/Glass';
import { useVehicles, Vehicle } from '../../context/VehicleContext';
import { EV_CATALOG } from '../../constants/EvCatalog';
import { getCarImage } from '../../constants/EvImages';
import { FONT_FAMILIES } from '../../constants/Tokens';

const RANGE_PRESETS = [250, 350, 450, 550, 650] as const;
const MAKES = Object.keys(EV_CATALOG);
const PARTS = [
    { key: 'state', placeholder: 'TN', len: 2, letters: true },
    { key: 'district', placeholder: '38', len: 2, letters: false },
    { key: 'series', placeholder: 'BZ', len: 2, letters: true },
    { key: 'number', placeholder: '7927', len: 4, letters: false },
] as const;

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Inline dropdown: a field that opens a list right below it. */
function Dropdown({
    label,
    value,
    placeholder,
    options,
    open,
    onToggle,
    onSelect,
    disabled,
}: {
    label: string;
    value: string;
    placeholder: string;
    options: string[];
    open: boolean;
    onToggle: () => void;
    onSelect: (v: string) => void;
    disabled?: boolean;
}) {
    const { colors, isDark } = useAppTheme();
    const [query, setQuery] = useState('');
    const inputRef = useRef<TextInputInstance>(null);

    useEffect(() => {
        if (!open) setQuery('');
    }, [open]);

    const q = query.trim().toLowerCase();
    const filtered = q ? options.filter((o) => o.toLowerCase().includes(q)) : options;

    return (
        <View style={{ zIndex: open ? 10 : 1 }}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ expanded: open, disabled: !!disabled }}
                disabled={disabled}
                onPress={() => {
                    if (disabled) return;
                    if (!open) {
                        onToggle();
                        setTimeout(() => inputRef.current?.focus(), 20);
                    } else {
                        inputRef.current?.blur();
                        onToggle();
                    }
                }}
                style={[styles.groupedRow, { opacity: disabled ? 0.45 : 1 }]}
            >
                <ThemedText style={[styles.groupedLabel, { color: colors.text }]}>{label}</ThemedText>
                <View style={styles.groupedRight}>
                    <TextInput
                        ref={inputRef}
                        editable={!disabled}
                        value={open ? query : value}
                        onFocus={() => {
                            if (!open && !disabled) onToggle();
                        }}
                        onChangeText={(t) => {
                            if (!open && !disabled) onToggle();
                            setQuery(t);
                        }}
                        placeholder={open && value ? value : placeholder}
                        placeholderTextColor={open && value ? colors.textMuted : colors.textSoft}
                        autoCorrect={false}
                        textAlign="right"
                        style={[styles.groupedInput, { color: colors.text }]}
                        accessibilityLabel={label}
                    />
                    {open && query.length > 0 ? (
                        <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} hitSlop={8}>
                            <X size={16} color={colors.textMuted} />
                        </Pressable>
                    ) : (
                        <ChevronDown size={16} color={colors.textMuted} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
                    )}
                </View>
            </Pressable>
            {open ? (
                <View style={[styles.menu, { backgroundColor: isDark ? 'rgba(28,28,30,0.92)' : 'rgba(255,255,255,0.92)', borderColor: colors.border }]}>
                    <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                        {filtered.length === 0 ? (
                            <ThemedText style={[styles.noMatch, { color: colors.textMuted }]}>No matching {label.toLowerCase()}</ThemedText>
                        ) : (
                            filtered.map((o, i) => {
                                const active = o === value;
                                return (
                                    <Pressable
                                        key={o}
                                        accessibilityRole="menuitem"
                                        accessibilityState={{ selected: active }}
                                        onPress={() => {
                                            inputRef.current?.blur();
                                            onSelect(o);
                                        }}
                                        style={({ pressed }) => [
                                            styles.option,
                                            i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                                            active && { backgroundColor: colors.surfaceMuted },
                                            pressed && { opacity: 0.6 },
                                        ]}
                                    >
                                        <ThemedText style={[styles.optionText, { color: colors.text }]}>{o}</ThemedText>
                                        {active ? <Check size={16} color={colors.primary} strokeWidth={3} /> : null}
                                    </Pressable>
                                );
                            })
                        )}
                    </ScrollView>
                </View>
            ) : null}
        </View>
    );
}

/** Step 4: add the first vehicle. The car appears as soon as a model is picked. */
export default function AddVehicleScreen({ navigation }: any) {
    const { colors, isDark } = useAppTheme();
    const { width } = useWindowDimensions();
    const { addVehicle, selectVehicle } = useVehicles();

    const [make, setMake] = useState('');
    const [model, setModel] = useState('');
    const [range, setRange] = useState(225);
    const [parts, setParts] = useState<Record<string, string>>({ state: '', district: '', series: '', number: '' });
    const [temp, setTemp] = useState(false);
    const [tempReg, setTempReg] = useState('');
    const [isDefault, setIsDefault] = useState(true);
    const [openMenu, setOpenMenu] = useState<'make' | 'model' | null>(null);
    const refs = useRef<(TextInputInstance | null)[]>([]);
    const scrollRef = useRef<any>(null);
    const formCardY = useRef(0);
    const rangeCardY = useRef(0);

    const scrollToRange = () => {
        tap();
        scrollRef.current?.scrollTo({ y: Math.max(0, rangeCardY.current - 90), animated: true });
    };

    useEffect(() => {
        if (!openMenu) return;
        const offset = Math.max(0, formCardY.current + (openMenu === 'model' ? 52 : 0) - 100);
        const t = setTimeout(() => {
            scrollRef.current?.scrollTo({ y: offset, animated: true });
        }, 80);
        return () => clearTimeout(t);
    }, [openMenu]);

    const models = make ? EV_CATALOG[make]?.models ?? [] : [];
    const cat = make ? EV_CATALOG[make] : undefined;
    const regOk = temp ? tempReg.trim().length >= 4 : PARTS.every((p) => (parts[p.key] ?? '').length === p.len);
    const valid = !!make && !!model && regOk;

    // The car drives in from the right once both make and model are chosen
    const reveal = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        reveal.setValue(0);
        if (make && model) {
            Animated.timing(reveal, {
                toValue: 1,
                duration: 580,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }).start();
        }
    }, [make, model, reveal]);

    const pickMake = (m: string) => {
        tap();
        setMake(m);
        setModel('');
        setOpenMenu(null);
        const c = EV_CATALOG[m];
        if (c) setRange(Math.min(700, Math.max(100, c.defaultRange)));
    };

    const setPart = (i: number, text: string) => {
        const p = PARTS[i];
        const clean = (p.letters ? text.replace(/[^a-zA-Z]/g, '') : text.replace(/[^0-9]/g, '')).toUpperCase().slice(0, p.len);
        setParts((prev) => ({ ...prev, [p.key]: clean }));
        if (clean.length === p.len && i < PARTS.length - 1) refs.current[i + 1]?.focus();
    };

    const finish = () => {
        if (!valid) return;
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        const reg = temp ? tempReg.trim().toUpperCase() : `${parts.state} ${parts.district} ${parts.series} ${parts.number}`;
        const v: Vehicle = {
            id: String(Date.now()),
            nickname: `${make} ${model}`,
            make,
            model,
            year: String(new Date().getFullYear()),
            registrationNumber: reg,
            connectorType: 'CCS2',
            batteryCapacity: cat?.defaultBattery ?? 50,
            maxDcRateKw: cat?.defaultDcRate ?? 60,
            currentBattery: 60,
            estRangeKm: range,
            chargeTarget: 80,
            autochargeEnabled: false,
            vidTag: `VID-${make.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
            perks: [],
        };
        addVehicle(v);
        if (isDefault) selectVehicle(v.id);
        navigation.reset({ index: 0, routes: [{ name: 'Main', params: { screen: 'Map', params: { showGracePeriod: true } } }] });
    };

    const heroW = width - 48;
    const heroH = 148;

    return (
        <AuthShell
            step={4}
            eyebrow="YOUR GARAGE"
            title="Add your car"
            subtitle="Pick your model so we only show compatible chargers."
            onBack={() => navigation.goBack()}
            scrollRef={scrollRef}
            footer={<IosAuthButton title="Finish" onPress={finish} disabled={!valid} />}
        >
            {/* Liquid Glass car showcase: hidden by default until make & model are selected */}
            {make && model ? (
                <Glass radius={24} style={[styles.hero, { height: heroH }]} tint="rgba(255,255,255,0.86)">
                    <ThemedText style={[styles.ghost, { fontSize: Math.min(80, heroW / 4.2) }]} numberOfLines={1} adjustsFontSizeToFit>
                        {model.split(' ')[0].toUpperCase()}
                    </ThemedText>
                    <Animated.Image
                        key={`${make}-${model}`}
                        source={getCarImage(make, model)}
                        resizeMode="contain"
                        accessibilityLabel={`${make} ${model}`}
                        style={{
                            width: heroW - 16,
                            height: heroH - 24,
                            opacity: reveal.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
                            transform: [
                                { translateX: reveal.interpolate({ inputRange: [0, 0.82, 1], outputRange: [heroW, -8, 0] }) },
                                { scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
                            ],
                        }}
                    />
                    <View style={styles.heroLabel}>
                        <ThemedText style={styles.heroMake}>{make}</ThemedText>
                        <ThemedText style={styles.heroModel}>{model}</ThemedText>
                    </View>
                </Glass>
            ) : null}

            {model && cat ? (
                <Glass radius={20} style={styles.specsBar}>
                    {[
                        ['Battery', `${cat.defaultBattery} kWh`],
                        ['Max DC', `${cat.defaultDcRate} kW`],
                        ['Range', `${range} km`],
                    ].map(([l, v], idx) => {
                        const isRange = l === 'Range';
                        const cellStyle = [styles.specCell, idx > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border }];
                        return isRange ? (
                            <Pressable
                                key={l}
                                accessibilityRole="button"
                                accessibilityLabel="Edit estimated range"
                                onPress={scrollToRange}
                                style={({ pressed }) => [...cellStyle, { opacity: pressed ? 0.65 : 1 }]}
                            >
                                <ThemedText style={[styles.specV, { color: colors.text }]}>{v}</ThemedText>
                                <ThemedText style={[styles.specL, { color: colors.primary }]}>{l}</ThemedText>
                            </Pressable>
                        ) : (
                            <View key={l} style={cellStyle}>
                                <ThemedText style={[styles.specV, { color: colors.text }]}>{v}</ThemedText>
                                <ThemedText style={[styles.specL, { color: colors.textMuted }]}>{l}</ThemedText>
                            </View>
                        );
                    })}
                </Glass>
            ) : null}

            {/* Glass Vehicle Model */}
            <View onLayout={(e) => { formCardY.current = e.nativeEvent.layout.y; }}>
                <ThemedText style={[styles.sectionHeader, { color: colors.textMuted }]}>VEHICLE</ThemedText>
                <Glass radius={22}>
                    <Dropdown
                        label="Make"
                        value={make}
                        placeholder="Select"
                        options={MAKES}
                        open={openMenu === 'make'}
                        onToggle={() => setOpenMenu((m) => (m === 'make' ? null : 'make'))}
                        onSelect={pickMake}
                    />
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    <Dropdown
                        label="Model"
                        value={model}
                        placeholder={make ? 'Select' : 'Choose make first'}
                        options={models}
                        disabled={!make}
                        open={openMenu === 'model'}
                        onToggle={() => setOpenMenu((m) => (m === 'model' ? null : 'model'))}
                        onSelect={(m) => {
                            tap();
                            setModel(m);
                            setOpenMenu(null);
                        }}
                    />
                </Glass>
            </View>

            {/* Glass Range */}
            <View onLayout={(e) => { rangeCardY.current = e.nativeEvent.layout.y; }}>
                <ThemedText style={[styles.sectionHeader, { color: colors.textMuted }]}>ESTIMATED RANGE</ThemedText>
                <Glass radius={22} style={styles.rangeCard}>
                    <View style={styles.rangeHead}>
                        <ThemedText style={[styles.rangeBig, { color: colors.text }]}>{range} km</ThemedText>
                        <View style={styles.stepperRow}>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Decrease range by 10 km"
                                onPress={() => {
                                    tap();
                                    setRange((r) => Math.max(100, r - 10));
                                }}
                                style={[styles.stepBtn, { backgroundColor: colors.background }]}
                            >
                                <Minus size={15} color={colors.text} strokeWidth={2.5} />
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Increase range by 10 km"
                                onPress={() => {
                                    tap();
                                    setRange((r) => Math.min(700, r + 10));
                                }}
                                style={[styles.stepBtn, { backgroundColor: colors.primary }]}
                            >
                                <Plus size={15} color="#FFFFFF" strokeWidth={2.5} />
                            </Pressable>
                        </View>
                    </View>
                    <View style={styles.presetRow}>
                        {RANGE_PRESETS.map((p) => {
                            const active = range === p;
                            return (
                                <Pressable
                                    key={p}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: active }}
                                    onPress={() => {
                                        tap();
                                        setRange(p);
                                    }}
                                    style={[
                                        styles.presetChip,
                                        { backgroundColor: active ? colors.primary : colors.background },
                                    ]}
                                >
                                    <ThemedText style={[styles.presetText, { color: active ? '#FFFFFF' : colors.textMuted }]}>
                                        {p}
                                    </ThemedText>
                                </Pressable>
                            );
                        })}
                    </View>
                </Glass>
            </View>

            {/* Glass Registration & Default */}
            <View>
                <ThemedText style={[styles.sectionHeader, { color: colors.textMuted }]}>REGISTRATION</ThemedText>
                <Glass radius={22}>
                    <View style={{ padding: 12 }}>
                        {temp ? (
                            <TextInput
                                value={tempReg}
                                onChangeText={(t) => setTempReg(t.toUpperCase())}
                                placeholder="Enter registration number"
                                placeholderTextColor={colors.textSoft}
                                autoCapitalize="characters"
                                returnKeyType="done"
                                onSubmitEditing={() => Keyboard.dismiss()}
                                inputAccessoryViewID={Platform.OS === 'ios' ? 'regDoneAccessory' : undefined}
                                style={[authStyles.input, { color: colors.text, backgroundColor: colors.background, borderRadius: 10 }]}
                                accessibilityLabel="Temporary registration number"
                            />
                        ) : (
                            <View style={[styles.plate, { backgroundColor: colors.background }]}>
                                <View style={styles.plateStripe}>
                                    <ThemedText style={styles.plateStripeText}>IND</ThemedText>
                                </View>
                                {PARTS.map((p, i) => (
                                    <TextInput
                                        key={p.key}
                                        ref={(r) => {
                                            refs.current[i] = r;
                                        }}
                                        value={parts[p.key]}
                                        onChangeText={(t) => setPart(i, t)}
                                        onKeyPress={({ nativeEvent }) => {
                                            if (nativeEvent.key === 'Backspace' && parts[p.key].length === 0 && i > 0) refs.current[i - 1]?.focus();
                                        }}
                                        placeholder={p.placeholder}
                                        placeholderTextColor={colors.textSoft}
                                        autoCapitalize="characters"
                                        keyboardType={p.letters ? 'default' : 'number-pad'}
                                        returnKeyType={i === PARTS.length - 1 ? 'done' : 'next'}
                                        onSubmitEditing={() => {
                                            if (i < PARTS.length - 1) refs.current[i + 1]?.focus();
                                            else Keyboard.dismiss();
                                        }}
                                        inputAccessoryViewID={Platform.OS === 'ios' ? 'regDoneAccessory' : undefined}
                                        maxLength={p.len}
                                        textAlign="center"
                                        style={[styles.plateInput, { flex: p.len === 4 ? 1.6 : 1, color: colors.text }]}
                                        accessibilityLabel={`Registration part ${i + 1}`}
                                    />
                                ))}
                            </View>
                        )}
                    </View>
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: temp }} onPress={() => { tap(); setTemp((t) => !t); }} style={styles.groupedRow}>
                        <ThemedText style={[styles.tempText, { color: colors.text }]}>Temporary or BH plate</ThemedText>
                        <View style={[styles.box, { borderColor: colors.border, backgroundColor: temp ? colors.primary : 'transparent' }]}>
                            {temp ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
                        </View>
                    </Pressable>
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    <Pressable accessibilityRole="switch" accessibilityState={{ checked: isDefault }} onPress={() => { tap(); setIsDefault((d) => !d); }} style={styles.groupedRow}>
                        <View style={{ flex: 1 }}>
                            <ThemedText style={[styles.defaultText, { color: colors.text }]}>Default vehicle</ThemedText>
                        </View>
                        <View style={[styles.toggle, { backgroundColor: isDefault ? colors.success : colors.surfaceMuted }]}>
                            <View style={[styles.knob, { backgroundColor: '#FFFFFF', transform: [{ translateX: isDefault ? 20 : 0 }] }]} />
                        </View>
                    </Pressable>
                </Glass>
            </View>
            {Platform.OS === 'ios' ? (
                <InputAccessoryView nativeID="regDoneAccessory">
                    <View style={[styles.accessoryBar, { backgroundColor: isDark ? '#1C1C1E' : '#F2F2F7', borderTopColor: colors.border }]}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Done entering registration"
                            onPress={() => {
                                tap();
                                Keyboard.dismiss();
                            }}
                            style={[styles.accessoryOk, { backgroundColor: colors.primary }]}
                        >
                            <ThemedText style={styles.accessoryOkText}>OK</ThemedText>
                        </Pressable>
                    </View>
                </InputAccessoryView>
            ) : null}
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    hero: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    ghost: { position: 'absolute', top: 10, left: 12, right: 12, textAlign: 'center', fontFamily: FONT_FAMILIES.extraBold, color: '#EFEAE2', letterSpacing: -3 },
    heroLabel: { position: 'absolute', left: 14, bottom: 10 },
    heroMake: { fontFamily: FONT_FAMILIES.bold, fontSize: 11.5, color: '#6C6C70' },
    heroModel: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 17, color: '#000000', letterSpacing: -0.4 },
    grouped: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
    specsBar: { flexDirection: 'row' },
    specCell: { flex: 1, alignItems: 'center', paddingVertical: 10 },
    specL: { fontSize: 11.5, fontWeight: '500', marginTop: 1 },
    specV: { fontSize: 15, fontWeight: '700' },
    sectionHeader: { fontSize: 12, fontWeight: '600', letterSpacing: 0.4, marginBottom: 6, marginLeft: 14 },
    groupedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, paddingHorizontal: 16, gap: 10 },
    groupedLabel: { fontSize: 16, fontWeight: '500' },
    groupedRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, justifyContent: 'flex-end' },
    groupedInput: { flex: 1, fontSize: 16, fontWeight: '500', textAlign: 'right', paddingVertical: 0 },
    divider: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
    menu: { marginHorizontal: 12, marginBottom: 10, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
    noMatch: { fontSize: 13.5, fontWeight: '500', textAlign: 'center', paddingVertical: 16 },
    option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 14 },
    optionText: { fontSize: 15, fontWeight: '500' },
    rangeCard: { padding: 14 },
    rangeHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    rangeBig: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
    stepperRow: { flexDirection: 'row', gap: 8 },
    stepBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
    presetRow: { flexDirection: 'row', gap: 6, marginTop: 12 },
    presetChip: { flex: 1, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    presetText: { fontSize: 12.5, fontWeight: '600' },
    plate: { flexDirection: 'row', alignItems: 'center', height: 48, borderRadius: 10, overflow: 'hidden' },
    plateStripe: { width: 28, height: '100%', backgroundColor: '#1F3FBF', alignItems: 'center', justifyContent: 'center' },
    plateStripeText: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 9, color: '#FFFFFF', transform: [{ rotate: '-90deg' }], width: 40, textAlign: 'center' },
    plateInput: { height: '100%', fontFamily: FONT_FAMILIES.extraBold, fontSize: 18, letterSpacing: 1, paddingHorizontal: 2.0 },
    tempText: { fontSize: 15, fontWeight: '500', flex: 1 },
    box: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
    defaultText: { fontSize: 16, fontWeight: '500' },
    toggle: { width: 50, height: 30, borderRadius: 15, padding: 4, justifyContent: 'center' },
    knob: { width: 22, height: 22, borderRadius: 11 },
    accessoryBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
    accessoryOk: { paddingHorizontal: 18, paddingVertical: 7, borderRadius: 10 },
    accessoryOkText: { fontFamily: FONT_FAMILIES.bold, fontSize: 14, color: '#FFFFFF' },
});
