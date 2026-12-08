import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, InputAccessoryView, Keyboard, LayoutAnimation, Platform, Pressable, ScrollView, StyleSheet, TextInputInstance, View, useWindowDimensions } from 'react-native';
import { TextInput } from '../../components/ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { Check, ChevronDown, Minus, Plus, X } from '../../components/sf/icons';
import { ThemedText } from '../../components/ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthShell, BentoAuthButton, authStyles } from '../../components/auth/AuthShell';
import { Eyebrow, Tile, useBento } from '../../components/bento/Bento';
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

/** Inline searchable combobox: typing directly in the input box filters the dropdown below. */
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
    const { colors } = useAppTheme();
    const [query, setQuery] = useState('');
    const inputRef = useRef<TextInputInstance>(null);

    useEffect(() => {
        if (!open) setQuery('');
    }, [open]);

    const q = query.trim().toLowerCase();
    const filtered = q ? options.filter((o) => o.toLowerCase().includes(q)) : options;

    return (
        <View style={{ zIndex: open ? 10 : 1 }}>
            <ThemedText style={[styles.fieldLabel, { color: colors.textMuted }]}>{label}</ThemedText>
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
                style={[
                    styles.select,
                    { backgroundColor: colors.background, borderColor: open ? colors.text : colors.border, opacity: disabled ? 0.5 : 1 },
                ]}
            >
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
                    style={[styles.selectInput, { color: colors.text }]}
                    accessibilityLabel={label}
                />
                {open && query.length > 0 ? (
                    <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} hitSlop={8}>
                        <X size={16} color={colors.textMuted} />
                    </Pressable>
                ) : (
                    <ChevronDown size={18} color={colors.textMuted} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
                )}
            </Pressable>
            {open ? (
                <View style={[styles.menu, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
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
        const offset = Math.max(0, formCardY.current + (openMenu === 'model' ? 68 : 0) - 100);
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

    const blue = useBento('blue');
    const mint = useBento('mint');
    const lilac = useBento('lilac');
    const heroW = width - 48;
    const heroH = 156;

    return (
        <AuthShell
            step={4}
            eyebrow="YOUR GARAGE"
            title="Add your car"
            subtitle="Pick your model so we only show compatible chargers."
            onBack={() => navigation.goBack()}
            scrollRef={scrollRef}
            footer={<BentoAuthButton title="Finish" icon={<Check size={18} color="#0B0B0F" strokeWidth={3} />} onPress={finish} disabled={!valid} />}
        >
            {/* Bento car preview tile: hidden by default until make & model are selected */}
            {make && model ? (
                <Tile tone="white" padded={false} style={[styles.hero, { height: heroH }]}>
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
                </Tile>
            ) : null}

            {/* 3-column minimalist specs */}
            {model && cat ? (
                <View style={styles.specs}>
                    <Tile tone="white" style={[styles.spec, { borderWidth: 1, borderColor: colors.border }]}>
                        <Eyebrow tone="white">BATTERY</Eyebrow>
                        <ThemedText style={[styles.specV, { color: colors.text }]}>{cat.defaultBattery} kWh</ThemedText>
                    </Tile>
                    <Tile tone="white" style={[styles.spec, { borderWidth: 1, borderColor: colors.border }]}>
                        <Eyebrow tone="white">MAX DC</Eyebrow>
                        <ThemedText style={[styles.specV, { color: colors.text }]}>{cat.defaultDcRate} kW</ThemedText>
                    </Tile>
                    <Tile tone="white" style={[styles.spec, { borderWidth: 1, borderColor: colors.border }]} onPress={scrollToRange} label="Edit estimated range">
                        <Eyebrow tone="white">RANGE</Eyebrow>
                        <ThemedText style={[styles.specV, { color: colors.text }]}>{range} km</ThemedText>
                    </Tile>
                </View>
            ) : null}

            {/* Model selection Bento tile */}
            <View onLayout={(e) => { formCardY.current = e.nativeEvent.layout.y; }}>
            <Tile tone="white" style={styles.formTile}>
                <Eyebrow tone="white">VEHICLE MODEL</Eyebrow>
                <Dropdown
                    label="Manufacturer *"
                    value={make}
                    placeholder="Select manufacturer"
                    options={MAKES}
                    open={openMenu === 'make'}
                    onToggle={() => setOpenMenu((m) => (m === 'make' ? null : 'make'))}
                    onSelect={pickMake}
                />
                <Dropdown
                    label="Model *"
                    value={model}
                    placeholder={make ? 'Select model' : 'Pick a manufacturer first'}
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
            </Tile>
            </View>

            {/* Range & Registration Bento tile */}
            <View onLayout={(e) => { rangeCardY.current = e.nativeEvent.layout.y; }}>
            <Tile tone="white" style={styles.formTile}>
                <View style={styles.rangeHead}>
                    <View>
                        <Eyebrow tone="white">ESTIMATED RANGE</Eyebrow>
                        <ThemedText style={[styles.rangeBig, { color: colors.text }]}>{range} km</ThemedText>
                    </View>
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
                            <Minus size={16} color={colors.text} strokeWidth={2.5} />
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Increase range by 10 km"
                            onPress={() => {
                                tap();
                                setRange((r) => Math.min(700, r + 10));
                            }}
                            style={[styles.stepBtn, { backgroundColor: colors.text }]}
                        >
                            <Plus size={16} color={colors.background} strokeWidth={2.5} />
                        </Pressable>
                    </View>
                </View>

                <View style={[styles.rangeTrack, { backgroundColor: colors.background }]}>
                    <View style={[styles.rangeFill, { backgroundColor: colors.text, width: `${Math.max(4, Math.min(100, ((range - 100) / 600) * 100))}%` }]} />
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
                                    { backgroundColor: active ? colors.text : colors.background },
                                ]}
                            >
                                <ThemedText style={[styles.presetText, { color: active ? colors.background : colors.textMuted }]}>
                                    {p}
                                </ThemedText>
                            </Pressable>
                        );
                    })}
                </View>

                <ThemedText style={[styles.fieldLabel, { color: colors.textMuted }]}>Registration number *</ThemedText>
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
                        style={[authStyles.input, { color: colors.text, backgroundColor: colors.background, borderColor: tempReg.length >= 4 ? colors.primary : 'transparent' }]}
                        accessibilityLabel="Temporary registration number"
                    />
                ) : (
                    <View style={[styles.plate, { backgroundColor: colors.background, borderColor: 'transparent' }]}>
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
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: temp }} onPress={() => { tap(); setTemp((t) => !t); }} style={styles.tempRow}>
                    <View style={[styles.box, { borderColor: colors.border, backgroundColor: temp ? colors.primary : 'transparent' }]}>
                        {temp ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
                    </View>
                    <ThemedText style={[styles.tempText, { color: colors.textMuted }]}>Temporary or Bharat (BH) registration</ThemedText>
                </Pressable>
            </Tile>
            </View>

            {/* Default car Bento tile */}
            <Tile tone="white" style={styles.defaultTile} onPress={() => { tap(); setIsDefault((d) => !d); }} label="Make this my default car">
                <View style={styles.defaultRow}>
                    <View style={{ flex: 1 }}>
                        <ThemedText style={[styles.defaultText, { color: colors.text }]}>Make this my default car</ThemedText>
                        <ThemedText style={[styles.defaultSub, { color: colors.textMuted }]}>Used to match chargers and plan trips</ThemedText>
                    </View>
                    <View style={[styles.toggle, { backgroundColor: isDefault ? colors.primary : colors.surfaceMuted }]}>
                        <View style={[styles.knob, { backgroundColor: '#FFFFFF', transform: [{ translateX: isDefault ? 20 : 0 }] }]} />
                    </View>
                </View>
            </Tile>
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
                            style={[styles.accessoryOk, { backgroundColor: colors.text }]}
                        >
                            <ThemedText style={[styles.accessoryOkText, { color: colors.background }]}>OK</ThemedText>
                        </Pressable>
                    </View>
                </InputAccessoryView>
            ) : null}
        </AuthShell>
    );
}

const styles = StyleSheet.create({
    hero: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    ghost: { position: 'absolute', top: 10, left: 12, right: 12, textAlign: 'center', fontFamily: FONT_FAMILIES.extraBold, color: '#EFEAE2', letterSpacing: -3 },
    heroLabel: { position: 'absolute', left: 16, bottom: 12 },
    heroMake: { fontFamily: FONT_FAMILIES.bold, fontSize: 12, color: '#6C6C70' },
    heroModel: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 18, color: '#000000', letterSpacing: -0.4 },
    specs: { flexDirection: 'row', gap: 8 },
    spec: { flex: 1, padding: 12 },
    specV: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 16, marginTop: 4 },
    formTile: { padding: 16 },
    fieldLabel: { fontSize: 12.5, fontWeight: '700', marginTop: 12, marginBottom: 6 },
    select: { height: 50, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    selectInput: { flex: 1, fontFamily: FONT_FAMILIES.semiBold, fontSize: 15, paddingVertical: 0 },
    menu: { marginTop: 6, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
    noMatch: { fontFamily: FONT_FAMILIES.medium, fontSize: 13.5, textAlign: 'center', paddingVertical: 16 },
    option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 46, paddingHorizontal: 14 },
    optionText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 15 },
    rangeHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    rangeBig: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 26, letterSpacing: -0.6, marginTop: 2 },
    stepperRow: { flexDirection: 'row', gap: 8 },
    stepBtn: { width: 38, height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    rangeTrack: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 12 },
    rangeFill: { height: 8, borderRadius: 4 },
    presetRow: { flexDirection: 'row', gap: 6, marginTop: 10 },
    presetChip: { flex: 1, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    presetText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5 },
    plate: { flexDirection: 'row', alignItems: 'center', height: 54, borderRadius: 16, borderWidth: 1.5, overflow: 'hidden' },
    plateStripe: { width: 30, height: '100%', backgroundColor: '#1F3FBF', alignItems: 'center', justifyContent: 'center' },
    plateStripeText: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 9, color: '#FFFFFF', transform: [{ rotate: '-90deg' }], width: 40, textAlign: 'center' },
    plateInput: { height: '100%', fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, letterSpacing: 1, paddingHorizontal: 2.0 },
    tempRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, minHeight: 32 },
    box: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
    tempText: { fontFamily: FONT_FAMILIES.medium, fontSize: 13, flex: 1 },
    defaultTile: { padding: 16 },
    defaultRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    defaultText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    defaultSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, marginTop: 2 },
    toggle: { width: 48, height: 28, borderRadius: 14, padding: 4, justifyContent: 'center' },
    knob: { width: 22, height: 22, borderRadius: 11 },
    accessoryBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
    accessoryOk: { paddingHorizontal: 18, paddingVertical: 7, borderRadius: 10 },
    accessoryOkText: { fontFamily: FONT_FAMILIES.bold, fontSize: 14, color: '#FFFFFF' },
});
