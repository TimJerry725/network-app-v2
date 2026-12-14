import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
    Animated,
    Easing,
    Keyboard,
    LayoutAnimation,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInputInstance,
    View,
    useWindowDimensions,
} from 'react-native';
import { TextInput } from '../ThemedTextInput';
import * as Haptics from 'expo-haptics';
import { Check, ChevronDown, Minus, Pencil, Plus } from '../sf/icons';
import { ThemedText } from '../ThemedText';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AuthClearButton, AuthError, AuthKeyboardAccessory, useAuthFieldColors, useReduceMotion } from '../auth/AuthShell';
import { Eyebrow, Tile, useBento } from '../bento/Bento';
import { Vehicle } from '../../context/VehicleContext';
import { EV_CATALOG } from '../../constants/EvCatalog';
import { useCarImage } from '../../constants/EvImages';
import { FONT_FAMILIES } from '../../constants/Tokens';

export const VEHICLE_RANGE_PRESETS = [250, 350, 450, 550, 650] as const;
const BASE_MAKES = Object.keys(EV_CATALOG);
const PARTS = [
    { key: 'state', placeholder: 'TN', len: 2, letters: true },
    { key: 'district', placeholder: '38', len: 2, letters: false },
    { key: 'series', placeholder: 'BZ', len: 2, letters: true },
    { key: 'number', placeholder: '7927', len: 4, letters: false },
] as const;

export const VEHICLE_REG_ACCESSORY_ID = 'regDoneAccessory';

function tap() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function parseRegistrationPlate(raw?: string): {
    parts: Record<string, string>;
    temp: boolean;
    tempReg: string;
} {
    const trimmed = (raw ?? '').trim().toUpperCase();
    if (!trimmed) {
        return { parts: { state: '', district: '', series: '', number: '' }, temp: false, tempReg: '' };
    }
    const alnum = trimmed.replace(/[^A-Z0-9]/g, '');
    const m = alnum.match(/^([A-Z]{2})(\d{2})([A-Z]{2})(\d{4})$/);
    if (m) {
        return {
            parts: { state: m[1], district: m[2], series: m[3], number: m[4] },
            temp: false,
            tempReg: '',
        };
    }
    return { parts: { state: '', district: '', series: '', number: '' }, temp: true, tempReg: trimmed };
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
    const { colors, isDark } = useAppTheme();
    const { fieldBorder } = useAuthFieldColors();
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
            <View
                style={[
                    styles.select,
                    {
                        backgroundColor: colors.background,
                        borderColor: open ? colors.primary : fieldBorder,
                        opacity: disabled ? 0.5 : 1,
                    },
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
                    returnKeyType="search"
                    style={[styles.selectInput, { color: colors.text }]}
                    accessibilityLabel={label}
                />
                {open && query.length > 0 ? (
                    <AuthClearButton label={`Clear ${label} search`} onPress={() => setQuery('')} />
                ) : (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={open ? `Close ${label} options` : `Open ${label} options`}
                        accessibilityState={{ expanded: open, disabled: !!disabled }}
                        disabled={disabled}
                        hitSlop={8}
                        onPress={() => {
                            if (disabled) return;
                            tap();
                            if (!open) {
                                onToggle();
                                setTimeout(() => inputRef.current?.focus(), 20);
                            } else {
                                inputRef.current?.blur();
                                onToggle();
                            }
                        }}
                        style={({ pressed }) => [styles.dropToggle, pressed && { opacity: 0.6 }]}
                    >
                        <ChevronDown
                            size={18}
                            color={colors.textMuted}
                            style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
                        />
                    </Pressable>
                )}
            </View>
            {open ? (
                <View
                    style={[
                        styles.menu,
                        {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                            shadowOpacity: isDark ? 0.35 : 0.08,
                        },
                    ]}
                >
                    <ScrollView
                        style={{ maxHeight: 220 }}
                        nestedScrollEnabled
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >
                        {filtered.length === 0 ? (
                            <ThemedText style={[styles.noMatch, { color: colors.textMuted }]}>
                                No matching {label.replace(' *', '').toLowerCase()}
                            </ThemedText>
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

export function useVehicleFormState(initial?: Vehicle | null, initialDefault = true) {
    const initialPlate = parseRegistrationPlate(initial?.registrationNumber);
    const [make, setMake] = useState(initial?.make ?? '');
    const [model, setModel] = useState(initial?.model ?? '');
    const [range, setRange] = useState(initial?.estRangeKm ?? 225);
    const [parts, setParts] = useState<Record<string, string>>(initialPlate.parts);
    const [temp, setTemp] = useState(initialPlate.temp);
    const [tempReg, setTempReg] = useState(initialPlate.tempReg);
    const [regTouched, setRegTouched] = useState(false);
    const [isDefault, setIsDefault] = useState(initialDefault);
    const [sourceVehicle, setSourceVehicle] = useState<Vehicle | null>(initial ?? null);

    const loadVehicle = useCallback((v: Vehicle | null, isDef = false) => {
        const parsed = parseRegistrationPlate(v?.registrationNumber);
        setSourceVehicle(v);
        setMake(v?.make ?? '');
        setModel(v?.model ?? '');
        setRange(v?.estRangeKm ?? 225);
        setParts(parsed.parts);
        setTemp(parsed.temp);
        setTempReg(parsed.tempReg);
        setRegTouched(false);
        setIsDefault(isDef);
    }, []);

    const cat = make ? EV_CATALOG[make] : undefined;
    const keepSourceSpecs = !!sourceVehicle && make === sourceVehicle.make && model === sourceVehicle.model;
    const batteryCapacity = keepSourceSpecs ? sourceVehicle.batteryCapacity : cat?.defaultBattery ?? 50;
    const maxDcRateKw = keepSourceSpecs ? sourceVehicle.maxDcRateKw : cat?.defaultDcRate ?? 60;

    const regOk = temp ? tempReg.trim().length >= 4 : PARTS.every((p) => (parts[p.key] ?? '').length === p.len);
    const registrationNumber = temp
        ? tempReg.trim().toUpperCase()
        : `${parts.state} ${parts.district} ${parts.series} ${parts.number}`;
    const valid = !!make && !!model && regOk;

    const missingParts: string[] = [];
    if (!make) missingParts.push('manufacturer');
    else if (!model) missingParts.push('model');
    if (!regOk) missingParts.push('registration');
    const footerHint = missingParts.length === 0 ? '' : `Required: ${missingParts.join(' & ')}`;

    return {
        make,
        setMake,
        model,
        setModel,
        range,
        setRange,
        parts,
        setParts,
        temp,
        setTemp,
        tempReg,
        setTempReg,
        regTouched,
        setRegTouched,
        isDefault,
        setIsDefault,
        batteryCapacity,
        maxDcRateKw,
        vehicleYear: keepSourceSpecs ? sourceVehicle?.year : undefined,
        regOk,
        registrationNumber,
        valid,
        footerHint,
        loadVehicle,
    };
}

export type VehicleFormController = ReturnType<typeof useVehicleFormState>;

/**
 * Shared Bento vehicle form content used across Sign-In AddVehicle,
 * In-App AddVehicle, and Edit Vehicle (no nickname field).
 */
export function VehicleFormFields({
    form,
    scrollRef,
    onRequestDefaultChange,
}: {
    form: VehicleFormController;
    scrollRef: React.RefObject<any>;
    onRequestDefaultChange?: (next: boolean) => void;
}) {
    const { colors, isDark } = useAppTheme();
    const { fieldBorder } = useAuthFieldColors();
    const reduceMotion = useReduceMotion();
    const { width } = useWindowDimensions();
    const regAccessoryUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
    const tempAccessoryId = `${VEHICLE_REG_ACCESSORY_ID}_${regAccessoryUid}_temp`;
    const partAccessoryId = (idx: number) => `${VEHICLE_REG_ACCESSORY_ID}_${regAccessoryUid}_p${idx}`;

    const [regFocused, setRegFocused] = useState<number | 'temp' | null>(null);
    const [openMenu, setOpenMenu] = useState<'make' | 'model' | null>(null);
    const refs = useRef<(TextInputInstance | null)[]>([]);
    const formCardY = useRef(0);
    const rangeCardY = useRef(0);
    const rangeFocus = useRef(new Animated.Value(0)).current;
    const rangeFocusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const { make, setMake, model, setModel, range, setRange, parts, setParts, temp, setTemp, tempReg, setTempReg, regTouched, setRegTouched, isDefault, setIsDefault, batteryCapacity, maxDcRateKw, regOk } = form;

    useEffect(() => {
        return () => {
            if (rangeFocusTimer.current) clearTimeout(rangeFocusTimer.current);
        };
    }, []);

    const scrollToRange = () => {
        tap();
        setOpenMenu(null);
        scrollRef.current?.scrollTo({ y: Math.max(0, rangeCardY.current - 90), animated: !reduceMotion });
        if (rangeFocusTimer.current) clearTimeout(rangeFocusTimer.current);
        if (reduceMotion) {
            rangeFocus.setValue(1);
            rangeFocusTimer.current = setTimeout(() => rangeFocus.setValue(0), 1200);
            return;
        }
        rangeFocus.stopAnimation();
        rangeFocus.setValue(0);
        Animated.sequence([
            Animated.timing(rangeFocus, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
            Animated.delay(450),
            Animated.timing(rangeFocus, { toValue: 0, duration: 850, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
        ]).start();
    };

    useEffect(() => {
        if (!openMenu) return;
        const offset = Math.max(0, formCardY.current + (openMenu === 'model' ? 68 : 0) - 100);
        const t = setTimeout(() => {
            scrollRef.current?.scrollTo({ y: offset, animated: !reduceMotion });
        }, 80);
        return () => clearTimeout(t);
    }, [openMenu, reduceMotion, scrollRef]);

    const makes = useMemo(
        () => (make && !BASE_MAKES.includes(make) ? [make, ...BASE_MAKES] : BASE_MAKES),
        [make]
    );
    const models = useMemo(() => {
        if (!make) return [];
        const base = EV_CATALOG[make]?.models ?? [];
        return model && !base.includes(model) ? [model, ...base] : base;
    }, [make, model]);

    const hasAnyRegInput = temp ? tempReg.trim().length > 0 : Object.values(parts).some((v) => v.length > 0);
    const regErr =
        regTouched && hasAnyRegInput && !regOk
            ? temp
                ? 'Enter at least 4 characters for registration'
                : 'Complete all 4 parts (e.g. TN 38 BZ 7927)'
            : '';

    const reveal = useRef(new Animated.Value(make && model ? 1 : 0)).current;
    const prevKeyRef = useRef(make && model ? `${make}-${model}` : '');
    useEffect(() => {
        const key = make && model ? `${make}-${model}` : '';
        if (!reduceMotion && Platform.OS === 'ios') {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        }
        if (!key) {
            prevKeyRef.current = '';
            reveal.setValue(0);
            return;
        }
        if (prevKeyRef.current === key) {
            reveal.setValue(1);
            return;
        }
        prevKeyRef.current = key;
        if (reduceMotion) {
            reveal.setValue(1);
            return;
        }
        reveal.setValue(0);
        Animated.timing(reveal, {
            toValue: 1,
            duration: 580,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    }, [make, model, reveal, reduceMotion]);

    const pickMake = (m: string) => {
        tap();
        setMake(m);
        setModel('');
        setOpenMenu(null);
        const c = EV_CATALOG[m];
        if (c) setRange(Math.min(700, Math.max(100, c.defaultRange)));
    };

    const setPart = (i: number, text: string) => {
        if (i === 0) {
            const rawAlnum = text.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
            if (rawAlnum.length >= 6) {
                const s = rawAlnum.slice(0, 2).replace(/[^A-Z]/g, '');
                const d = rawAlnum.slice(2, 4).replace(/[^0-9]/g, '');
                const sr = rawAlnum.slice(4, 6).replace(/[^A-Z]/g, '');
                const num = rawAlnum.slice(6, 10).replace(/[^0-9]/g, '');
                if (s.length === 2 && d.length === 2 && sr.length === 2) {
                    setParts({ state: s, district: d, series: sr, number: num });
                    if (num.length === 4) {
                        Keyboard.dismiss();
                    } else {
                        refs.current[3]?.focus();
                    }
                    return;
                }
            }
        }
        const p = PARTS[i];
        const clean = (p.letters ? text.replace(/[^a-zA-Z]/g, '') : text.replace(/[^0-9]/g, ''))
            .toUpperCase()
            .slice(0, p.len);
        setParts((prev) => ({ ...prev, [p.key]: clean }));
        if (clean.length === p.len && i < PARTS.length - 1) refs.current[i + 1]?.focus();
    };

    const blue = useBento('blue');
    const mint = useBento('mint');
    const lilac = useBento('lilac');
    const heroW = width - 48;
    const heroH = 156;
    const carImg = useCarImage(make, model, form.vehicleYear);
    const platePlaceholderColor = isDark ? 'rgba(255,255,255,0.28)' : 'rgba(11,11,15,0.28)';

    return (
        <View style={styles.stack}>
            {/* Bento car preview tile: hidden by default until make & model are selected */}
            {make && model ? (
                <Tile tone="white" padded={false} style={[styles.hero, styles.cardFrame, { height: heroH, borderColor: colors.border }]}>
                    {!carImg.hasWhiteBackground ? (
                        <ThemedText
                            style={[
                                styles.ghost,
                                {
                                    fontSize: Math.min(80, heroW / 4.2),
                                    color: isDark ? 'rgba(255,255,255,0.06)' : '#EFEAE2',
                                },
                            ]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                        >
                            {model.split(' ')[0].toUpperCase()}
                        </ThemedText>
                    ) : null}
                    <View style={[styles.heroStage, carImg.hasWhiteBackground && styles.heroStageWhite]}>
                        <Animated.Image
                            key={`${make}-${model}`}
                            source={carImg.source}
                            onError={carImg.onError}
                            resizeMode="contain"
                            accessibilityLabel={
                                carImg.isPlaceholder
                                    ? `${make} ${model} placeholder image`
                                    : `${make} ${model}`
                            }
                            style={{
                                width: heroW - 24,
                                height: heroH - 22,
                                opacity: reveal.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
                                transform: [
                                    { translateX: reveal.interpolate({ inputRange: [0, 0.82, 1], outputRange: [heroW, -8, 0] }) },
                                    { scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
                                ],
                            }}
                        />
                    </View>
                    <View
                        style={[
                            styles.heroLabel,
                            carImg.hasWhiteBackground && {
                                backgroundColor: isDark ? 'rgba(11,11,15,0.72)' : 'rgba(255,255,255,0.88)',
                            },
                        ]}
                    >
                        <ThemedText
                            style={[
                                styles.heroMake,
                                {
                                    color: carImg.hasWhiteBackground
                                        ? isDark
                                            ? 'rgba(255,255,255,0.74)'
                                            : '#64748B'
                                        : colors.textMuted,
                                },
                            ]}
                        >
                            {make}
                        </ThemedText>
                        <ThemedText
                            style={[
                                styles.heroModel,
                                {
                                    color: carImg.hasWhiteBackground
                                        ? isDark
                                            ? '#FFFFFF'
                                            : '#0B0B0F'
                                        : colors.text,
                                },
                            ]}
                        >
                            {model}
                        </ThemedText>
                    </View>
                </Tile>
            ) : null}

            {/* 3-column pastel Bento specs */}
            {make && model ? (
                <View style={styles.specs}>
                    <Tile tone="blue" style={styles.spec}>
                        <Eyebrow tone="blue">BATTERY</Eyebrow>
                        <ThemedText style={[styles.specV, { color: blue.fg }]}>{batteryCapacity} kWh</ThemedText>
                    </Tile>
                    <Tile tone="mint" style={styles.spec}>
                        <Eyebrow tone="mint">MAX DC</Eyebrow>
                        <ThemedText style={[styles.specV, { color: mint.fg }]}>{maxDcRateKw} kW</ThemedText>
                    </Tile>
                    <Tile tone="lilac" style={styles.spec} onPress={scrollToRange} label="Edit estimated range">
                        <View style={styles.specHead}>
                            <Eyebrow tone="lilac">RANGE</Eyebrow>
                            <Pencil size={11} color={lilac.sub} strokeWidth={2.4} />
                        </View>
                        <ThemedText style={[styles.specV, { color: lilac.fg }]}>{range} km</ThemedText>
                    </Tile>
                </View>
            ) : null}

            {/* Model selection Bento tile */}
            <View onLayout={(e) => { formCardY.current = e.nativeEvent.layout.y; }}>
                <Tile tone="white" style={[styles.formTile, styles.cardFrame, { borderColor: colors.border }]}>
                    <Eyebrow tone="white">VEHICLE MODEL</Eyebrow>
                    <Dropdown
                        label="Manufacturer *"
                        value={make}
                        placeholder="Select manufacturer"
                        options={makes}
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

            {/* Estimated Range Bento tile */}
            {make && model ? (
                <View onLayout={(e) => { rangeCardY.current = e.nativeEvent.layout.y; }} style={styles.rangeWrap}>
                    <Tile tone="white" style={[styles.formTile, styles.cardFrame, { borderColor: colors.border }]}>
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
                                        setOpenMenu(null);
                                        setRange((r) => Math.max(100, r - 10));
                                    }}
                                    style={({ pressed }) => [styles.stepBtn, { backgroundColor: colors.background, opacity: pressed ? 0.7 : 1 }]}
                                >
                                    <Minus size={16} color={colors.text} strokeWidth={2.5} />
                                </Pressable>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="Increase range by 10 km"
                                    onPress={() => {
                                        tap();
                                        setOpenMenu(null);
                                        setRange((r) => Math.min(700, r + 10));
                                    }}
                                    style={({ pressed }) => [styles.stepBtn, { backgroundColor: blue.bg, opacity: pressed ? 0.75 : 1 }]}
                                >
                                    <Plus size={16} color={blue.fg} strokeWidth={2.5} />
                                </Pressable>
                            </View>
                        </View>

                        <View style={[styles.rangeTrack, { backgroundColor: colors.background }]}>
                            <View
                                style={[
                                    styles.rangeFill,
                                    { backgroundColor: blue.bg, width: `${Math.max(4, Math.min(100, ((range - 100) / 600) * 100))}%` },
                                ]}
                            />
                        </View>

                        <View style={styles.presetRow}>
                            {VEHICLE_RANGE_PRESETS.map((p) => {
                                const active = range === p;
                                return (
                                    <Pressable
                                        key={p}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${p} km`}
                                        accessibilityState={{ selected: active }}
                                        hitSlop={{ top: 4, bottom: 4 }}
                                        onPress={() => {
                                            tap();
                                            setOpenMenu(null);
                                            setRange(p);
                                        }}
                                        style={({ pressed }) => [
                                            styles.presetChip,
                                            { backgroundColor: active ? blue.bg : colors.background, opacity: pressed ? 0.75 : 1 },
                                        ]}
                                    >
                                        <ThemedText style={[styles.presetText, { color: active ? blue.fg : colors.textMuted }]}>
                                            {p}
                                        </ThemedText>
                                    </Pressable>
                                );
                            })}
                        </View>
                    </Tile>
                    <Animated.View
                        pointerEvents="none"
                        style={[
                            StyleSheet.absoluteFill,
                            styles.rangeHighlight,
                            {
                                opacity: rangeFocus,
                                borderColor: colors.primary,
                                backgroundColor: isDark ? 'rgba(107, 132, 255, 0.16)' : 'rgba(39, 58, 146, 0.08)',
                            },
                        ]}
                    />
                </View>
            ) : null}

            {/* Registration Bento tile */}
            <View>
                <Tile tone="white" style={[styles.formTile, styles.cardFrame, { borderColor: colors.border }]}>
                    <ThemedText style={[styles.fieldLabel, { color: colors.textMuted, marginTop: 0 }]}>Registration number *</ThemedText>
                    {temp ? (
                        <>
                            <View
                                style={[
                                    styles.tempWrap,
                                    {
                                        backgroundColor: colors.background,
                                        borderColor: regErr ? colors.error : regFocused === 'temp' ? colors.primary : fieldBorder,
                                    },
                                ]}
                            >
                                <TextInput
                                    value={tempReg}
                                    onChangeText={(t) => setTempReg(t.toUpperCase())}
                                    onFocus={() => {
                                        setOpenMenu(null);
                                        setRegFocused('temp');
                                    }}
                                    onBlur={() => {
                                        setRegFocused((f) => (f === 'temp' ? null : f));
                                        setRegTouched(true);
                                    }}
                                    placeholder="e.g. 24 BH 1234 AB"
                                    placeholderTextColor={platePlaceholderColor}
                                    autoCapitalize="characters"
                                    returnKeyType="done"
                                    onSubmitEditing={() => Keyboard.dismiss()}
                                    inputAccessoryViewID={Platform.OS === 'ios' ? tempAccessoryId : undefined}
                                    style={[styles.tempInput, { color: colors.text }]}
                                    accessibilityLabel="Temporary registration number"
                                />
                                {tempReg.length > 0 ? (
                                    <AuthClearButton label="Clear registration number" onPress={() => setTempReg('')} />
                                ) : null}
                            </View>
                            <AuthKeyboardAccessory
                                key={tempAccessoryId}
                                nativeID={tempAccessoryId}
                                label="Done entering registration"
                            />
                        </>
                    ) : (
                        <>
                            <View
                                style={[
                                    styles.plate,
                                    {
                                        backgroundColor: colors.background,
                                        borderColor: regErr
                                            ? colors.error
                                            : typeof regFocused === 'number'
                                              ? colors.primary
                                              : fieldBorder,
                                    },
                                ]}
                            >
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
                                        onFocus={() => {
                                            setOpenMenu(null);
                                            setRegFocused(i);
                                        }}
                                        onBlur={() => {
                                            setRegFocused((f) => (f === i ? null : f));
                                            if (i === PARTS.length - 1 || hasAnyRegInput) setRegTouched(true);
                                        }}
                                        onKeyPress={({ nativeEvent }) => {
                                            if (nativeEvent.key === 'Backspace' && parts[p.key].length === 0 && i > 0) refs.current[i - 1]?.focus();
                                        }}
                                        placeholder={p.placeholder}
                                        placeholderTextColor={platePlaceholderColor}
                                        autoCapitalize="characters"
                                        keyboardType={p.letters ? 'default' : 'number-pad'}
                                        returnKeyType={i === PARTS.length - 1 ? 'done' : 'next'}
                                        onSubmitEditing={() => {
                                            if (i < PARTS.length - 1) refs.current[i + 1]?.focus();
                                            else Keyboard.dismiss();
                                        }}
                                        inputAccessoryViewID={Platform.OS === 'ios' ? partAccessoryId(i) : undefined}
                                        maxLength={i === 0 ? 12 : p.len}
                                        textAlign="center"
                                        style={[styles.plateInput, { flex: p.len === 4 ? 1.6 : 1, color: colors.text }]}
                                        accessibilityLabel={`Registration part ${i + 1}`}
                                    />
                                ))}
                            </View>
                            {PARTS.map((p, i) => (
                                <AuthKeyboardAccessory
                                    key={partAccessoryId(i)}
                                    nativeID={partAccessoryId(i)}
                                    label="Done entering registration"
                                />
                            ))}
                        </>
                    )}
                    {regErr ? (
                        <AuthError message={regErr} />
                    ) : (
                        <ThemedText style={[styles.regHelper, { color: colors.textMuted }]}>
                            {temp ? 'Enter BH series or temporary plate' : 'Format: TN 38 BZ 7927'}
                        </ThemedText>
                    )}
                    <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: temp }}
                        onPress={() => {
                            tap();
                            setOpenMenu(null);
                            setRegTouched(false);
                            setTemp((t) => !t);
                        }}
                        style={({ pressed }) => [styles.tempRow, pressed && { opacity: 0.7 }]}
                    >
                        <View style={[styles.box, { borderColor: temp ? colors.primary : colors.border, backgroundColor: temp ? colors.primary : 'transparent' }]}>
                            {temp ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
                        </View>
                        <ThemedText style={[styles.tempText, { color: colors.textMuted }]}>Temporary or Bharat (BH) registration</ThemedText>
                    </Pressable>
                </Tile>
            </View>

            {/* Default car Bento tile */}
            <Tile
                tone="white"
                style={[styles.defaultTile, styles.cardFrame, { borderColor: colors.border }]}
                onPress={() => {
                    tap();
                    const next = !isDefault;
                    if (onRequestDefaultChange) onRequestDefaultChange(next);
                    else setIsDefault(next);
                }}
                label="Make this my default car"
            >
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
        </View>
    );
}

const styles = StyleSheet.create({
    stack: { gap: 16 },
    hero: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    ghost: { position: 'absolute', top: 10, left: 12, right: 12, textAlign: 'center', fontFamily: FONT_FAMILIES.extraBold, letterSpacing: -3 },
    heroStage: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        alignItems: 'center',
        justifyContent: 'center',
    },
    heroStageWhite: {
        backgroundColor: '#FFFFFF',
    },
    heroLabel: { position: 'absolute', left: 10, bottom: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    heroMake: { fontFamily: FONT_FAMILIES.bold, fontSize: 12 },
    heroModel: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 18, letterSpacing: -0.4 },
    specs: { flexDirection: 'row', gap: 8 },
    spec: { flex: 1, padding: 12 },
    specHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
    specV: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 16, marginTop: 4 },
    formTile: { padding: 16 },
    cardFrame: {
        borderWidth: 1,
        shadowColor: '#273A92',
        shadowOpacity: 0.06,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 3,
    },
    fieldLabel: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5, marginTop: 12, marginBottom: 6 },
    select: { height: 50, borderRadius: 16, borderWidth: 1.2, paddingLeft: 14, paddingRight: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
    selectInput: { flex: 1, fontFamily: FONT_FAMILIES.semiBold, fontSize: 15, paddingVertical: 0 },
    dropToggle: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
    menu: { marginTop: 6, borderRadius: 16, borderWidth: 1, overflow: 'hidden', shadowColor: '#000', shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
    noMatch: { fontFamily: FONT_FAMILIES.medium, fontSize: 13.5, textAlign: 'center', paddingVertical: 16 },
    option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 46, paddingHorizontal: 14 },
    optionText: { fontFamily: FONT_FAMILIES.semiBold, fontSize: 15 },
    rangeWrap: { borderRadius: 16 },
    rangeHighlight: { borderRadius: 16, borderWidth: 2 },
    rangeHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    rangeBig: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 26, letterSpacing: -0.6, marginTop: 2 },
    stepperRow: { flexDirection: 'row', gap: 8 },
    stepBtn: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    rangeTrack: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 12 },
    rangeFill: { height: 8, borderRadius: 4 },
    presetRow: { flexDirection: 'row', gap: 6, marginTop: 10 },
    presetChip: { flex: 1, height: 40, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    presetText: { fontFamily: FONT_FAMILIES.bold, fontSize: 12.5 },
    tempWrap: { flexDirection: 'row', alignItems: 'center', height: 52, borderRadius: 16, borderWidth: 1.5, paddingLeft: 14, paddingRight: 6, gap: 4 },
    tempInput: { flex: 1, height: '100%', fontFamily: FONT_FAMILIES.semiBold, fontSize: 16 },
    plate: { flexDirection: 'row', alignItems: 'center', height: 54, borderRadius: 16, borderWidth: 1.5, overflow: 'hidden' },
    plateStripe: { width: 30, height: '100%', backgroundColor: '#1F3FBF', alignItems: 'center', justifyContent: 'center' },
    plateStripeText: { fontFamily: FONT_FAMILIES.extraBold, fontSize: 9, color: '#FFFFFF', transform: [{ rotate: '-90deg' }], width: 40, textAlign: 'center' },
    plateInput: { height: '100%', fontFamily: FONT_FAMILIES.extraBold, fontSize: 20, letterSpacing: 1, paddingHorizontal: 2.0 },
    regHelper: { fontFamily: FONT_FAMILIES.medium, fontSize: 12, marginTop: 6 },
    tempRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, minHeight: 44 },
    box: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
    tempText: { fontFamily: FONT_FAMILIES.medium, fontSize: 13, flex: 1 },
    defaultTile: { padding: 16 },
    defaultRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    defaultText: { fontFamily: FONT_FAMILIES.bold, fontSize: 15 },
    defaultSub: { fontFamily: FONT_FAMILIES.medium, fontSize: 12.5, marginTop: 2 },
    toggle: { width: 48, height: 28, borderRadius: 14, padding: 4, justifyContent: 'center' },
    knob: { width: 22, height: 22, borderRadius: 11 },
});
